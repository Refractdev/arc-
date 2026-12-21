import SwiftUI
import AVKit
import CoreMedia
import MobileVLCKit
import OSLog

struct TrackOption: Identifiable, Hashable {
    let id: Int
    let name: String
    let language: String?
}

enum PlaybackStartupPolicy {
    static func shouldOfferRecovery(wantsPlayback: Bool, hasAdvanced: Bool, hasError: Bool) -> Bool {
        wantsPlayback && !hasAdvanced && !hasError
    }
}

@MainActor
final class PlayerEngine: NSObject, ObservableObject, @preconcurrency AVPictureInPictureControllerDelegate, @preconcurrency AVPictureInPictureSampleBufferPlaybackDelegate, VLCMediaPlayerDelegate {
    enum Backend { case native, vlc }

    let player = AVPlayer()
    let vlc = VLCMediaPlayer()

    @Published var backend: Backend = .native
    @Published var playing = false
    @Published var wantsPlayback = true
    @Published var notice: String?
    @Published var position = 0.0
    @Published var duration = 0.0
    @Published var loading = false
    @Published private(set) var startupStalled = false
    @Published var error: String?
    @Published var sources: [StreamSource] = []
    @Published var selectedSource: String?
    @Published var audioOptions: [TrackOption] = []
    @Published var subtitleOptions: [TrackOption] = []
    @Published var externalSubtitles: [SubtitleSource] = []
    @Published var subtitleText = ""
    @Published var selectedSubtitle = "off"
    @Published var selectedAudio = ""
    @Published var speed: Float = 1
    @Published var fill = false
    @Published var pipAvailable = false
    @Published var pipActive = false
    @Published var torrentPeers = 0
    @Published var torrentRate = 0

    var pip: AVPictureInPictureController?
    var canRequestPiP: Bool {
        guard pip != nil, AVPictureInPictureController.isPictureInPictureSupported() else { return false }
        if backend == .vlc { return vlcSurface != nil && playbackStarted }
        return pipAvailable
    }
    var onTick: ((Double, Double) -> Void)?
    var onEnd: (() -> Void)?
    var onTransport: ((Double, Bool, Float) -> Void)?

    private var observer: Any?
    private var status: NSKeyValueObservation?
    private var pipObservation: NSKeyValueObservation?
    private var frameObservation: NSKeyValueObservation?
    private weak var nativeLayer: AVPlayerLayer?
    private var playingObservation: NSKeyValueObservation?
    private var endObserver: NSObjectProtocol?
    private var failureObserver: NSObjectProtocol?
    private var audioGroup: AVMediaSelectionGroup?
    private var subtitleGroup: AVMediaSelectionGroup?
    private var cues: [SubtitleCue] = []
    private var previousTick = -1
    private var loadTask: Task<Void, Never>?
    private var subtitleTask: Task<Void, Never>?
    private var subtitleCatalogTask: Task<Void, Never>?
    private var addonSubtitles: [SubtitleSource] = []
    private var sourceSubtitles: [SubtitleSource] = []
    private var subtitleChoiceMade = false
    private var subtitleBackendReady = false
    private var selectTask: Task<Void, Never>?
    private var selectSourceTask: Task<Void, Never>?
    private var initialOffset = 0.0
    private var vlcResumeIssued = false
    private var failed = Set<String>()
    private var attempts = 0
    private var resolvingSources = false
    private var fallbackTask: Task<Void, Never>?
    private var fallbackTaskID = UUID()
    private var fallbackPending = false
    private var playbackStarted = false
    private let sourceMemory = SourceMemory()
    private var sourceMemoryKey = ""
    private var rememberedSource: RememberedSource?
    private var memoryPreviousPosition: Double?
    private var sourceRemembered = false
    private var preferences: Preferences?
    private var startedAt = Date()
    private let playbackLog = Logger(subsystem: "dev.refract.arc", category: "Playback")
    private var requestGeneration = UUID()
    private var attemptGeneration = UUID()
    private var receivedPlaybackTime = false
    private var pendingNativeSeek: UUID?
    private var noticeTask: Task<Void, Never>?
    private var startupWatchdogTask: Task<Void, Never>?
    private var vlcSeekTask: Task<Void, Never>?
    private var pendingVLCSeek: Double?
    private var vlcPiPTask: Task<Void, Never>?
    private weak var vlcSurface: VLCVideoSurface?
    private var pipRequested = false
    private var pipStartSent = false

    override init() {
        super.init()
        vlc.delegate = self
        observer = player.addPeriodicTimeObserver(forInterval: CMTime(seconds: 0.5, preferredTimescale: 600), queue: .main) { [weak self] _ in
            Task { @MainActor in
                guard let self, self.backend == .native else { return }
                self.tick(self.player.currentTime())
            }
        }
        playingObservation = player.observe(\.timeControlStatus, options: [.initial, .new]) { [weak self] player, _ in
            Task { @MainActor in
                guard let self, self.backend == .native, player.currentItem != nil else { return }
                switch player.timeControlStatus {
                case .playing:
                    guard self.wantsPlayback else { player.pause(); self.playing = false; self.loading = false; return }
                    self.showPlayingVideo()
                case .waitingToPlayAtSpecifiedRate:
                    self.loading = self.wantsPlayback
                case .paused:
                    if self.playbackStarted { self.playing = false; self.loading = false }
                @unknown default: break
                }
            }
        }
        endObserver = NotificationCenter.default.addObserver(forName: .AVPlayerItemDidPlayToEndTime, object: nil, queue: .main) { [weak self] notification in
            Task { @MainActor in
                guard let self, self.backend == .native, let item = notification.object as? AVPlayerItem, item === self.player.currentItem else { return }
                self.onEnd?()
            }
        }
        failureObserver = NotificationCenter.default.addObserver(forName: .AVPlayerItemFailedToPlayToEndTime, object: nil, queue: .main) { [weak self] notification in
            Task { @MainActor in
                guard let self, self.backend == .native, let item = notification.object as? AVPlayerItem,
                      item === self.player.currentItem else { return }
                self.failSelectedSource()
            }
        }
    }

    func attach(_ layer: AVPlayerLayer) {
        if nativeLayer !== layer {
            nativeLayer = layer
            observeFirstNativeFrame()
        }
        guard AVPictureInPictureController.isPictureInPictureSupported() else { return }
        if pip?.contentSource?.playerLayer === layer { return }
        vlcPiPTask?.cancel(); vlcPiPTask = nil
        vlcSurface = nil
        installPiP(AVPictureInPictureController.ContentSource(playerLayer: layer))
    }

    func attachVLC(_ surface: VLCVideoSurface) {
        guard AVPictureInPictureController.isPictureInPictureSupported() else { return }
        vlcSurface = surface
        if pip?.contentSource?.sampleBufferDisplayLayer === surface.sampleLayer {
            if pipRequested { startVLCFrameBridge() }
            return
        }
        surface.sampleLayer.videoGravity = .resizeAspect
        surface.sampleLayer.backgroundColor = UIColor.clear.cgColor
        // VLC keeps rendering the visible picture. The sample layer feeds the
        // system PiP window from occasional decoded VLC snapshots.
        surface.sampleLayer.opacity = 0.01
        installPiP(AVPictureInPictureController.ContentSource(sampleBufferDisplayLayer: surface.sampleLayer, playbackDelegate: self))
        if pipRequested || pipActive { startVLCFrameBridge() }
    }

    func startPictureInPicture() {
        guard AVPictureInPictureController.isPictureInPictureSupported(), let pip else { return }
        if backend == .native {
            guard player.currentItem != nil else { return }
            pip.startPictureInPicture()
        } else {
            guard vlcSurface != nil, playbackStarted else { return }
            pipRequested = true
            pipStartSent = false
            startVLCFrameBridge()
        }
    }

    private func installPiP(_ source: AVPictureInPictureController.ContentSource) {
        pipObservation?.invalidate()
        if pipAvailable { pipAvailable = false }
        pip = AVPictureInPictureController(contentSource: source)
        pip?.delegate = self
        pip?.canStartPictureInPictureAutomaticallyFromInline = true
        pipObservation = pip?.observe(\.isPictureInPicturePossible, options: [.initial, .new]) { [weak self] controller, _ in
            Task { @MainActor in
                guard let self, self.pip === controller else { return }
                let possible = controller.isPictureInPicturePossible
                if self.pipAvailable != possible { self.pipAvailable = possible }
            }
        }
    }

    private func startVLCFrameBridge() {
        guard vlcPiPTask == nil else { return }
        vlcPiPTask = Task { [weak self] in
            var captureFailures = 0
            while !Task.isCancelled {
                guard let self, self.backend == .vlc else { return }
                guard self.playbackStarted,
                      (self.vlc.state == .playing || self.vlc.state == .paused),
                      let surface = self.vlcSurface,
                      self.vlc.videoSize.width > 0, self.vlc.videoSize.height > 0 else {
                    try? await Task.sleep(for: .milliseconds(350))
                    continue
                }
                let path = (NSTemporaryDirectory() as NSString).appendingPathComponent("arc-pip-\(UUID().uuidString).jpg")
                self.vlc.saveVideoSnapshot(at: path, withWidth: 960, andHeight: 540)
                var image: UIImage?
                for _ in 0..<12 {
                    if FileManager.default.fileExists(atPath: path) {
                        image = UIImage(contentsOfFile: path)
                        break
                    }
                    try? await Task.sleep(for: .milliseconds(10))
                }
                try? FileManager.default.removeItem(atPath: path)
                guard !Task.isCancelled, surface === self.vlcSurface else { return }
                if let image, let sample = Self.sampleBuffer(from: self.captionedSnapshot(image)) {
                    captureFailures = 0
                    surface.sampleLayer.enqueue(sample)
                    if self.pip?.isPictureInPicturePossible == true {
                        if !self.pipAvailable { self.pipAvailable = true }
                        if self.pipRequested && !self.pipStartSent {
                            self.pipStartSent = true
                            self.pip?.startPictureInPicture()
                        }
                    }
                } else {
                    captureFailures += 1
                    if captureFailures >= 24 && self.pipRequested {
                        self.playbackLog.info("Could not capture VLC frames for Picture in Picture")
                        self.pipRequested = false
                        self.pipStartSent = false
                        self.vlcPiPTask = nil
                        return
                    }
                }
                try? await Task.sleep(for: .milliseconds(90))
            }
        }
    }

    private func captionedSnapshot(_ image: UIImage) -> UIImage {
        guard (pipActive || pipRequested), !subtitleText.isEmpty else { return image }
        let width = image.size.width
        let height = image.size.height
        let font = UIFont.systemFont(ofSize: height * 0.055, weight: .semibold)
        let paragraph = NSMutableParagraphStyle()
        paragraph.alignment = .center
        let text = NSAttributedString(string: subtitleText, attributes: [
            .font: font, .paragraphStyle: paragraph,
            .foregroundColor: preferences?.subtitleColor == "yellow" ? UIColor.yellow : UIColor.white,
            .backgroundColor: UIColor.black.withAlphaComponent(0.72)
        ])
        let size = text.boundingRect(with: CGSize(width: width * 0.9, height: height),
                                     options: .usesLineFragmentOrigin, context: nil)
        return UIGraphicsImageRenderer(size: image.size).image { _ in
            image.draw(at: .zero)
            text.draw(with: CGRect(x: width * 0.05, y: max(0, height * 0.94 - ceil(size.height)),
                                   width: width * 0.9, height: ceil(size.height)),
                      options: .usesLineFragmentOrigin, context: nil)
        }
    }

    private static func sampleBuffer(from image: UIImage) -> CMSampleBuffer? {
        guard let cgImage = image.cgImage else { return nil }
        let width = 960, height = 540
        var pixelBuffer: CVPixelBuffer?
        let attributes: [String: Any] = [
            kCVPixelBufferCGImageCompatibilityKey as String: true,
            kCVPixelBufferCGBitmapContextCompatibilityKey as String: true,
            kCVPixelBufferIOSurfacePropertiesKey as String: [:]
        ]
        guard CVPixelBufferCreate(kCFAllocatorDefault, width, height, kCVPixelFormatType_32BGRA, attributes as CFDictionary, &pixelBuffer) == kCVReturnSuccess,
              let pixelBuffer else { return nil }
        CVPixelBufferLockBaseAddress(pixelBuffer, [])
        defer { CVPixelBufferUnlockBaseAddress(pixelBuffer, []) }
        guard let context = CGContext(
            data: CVPixelBufferGetBaseAddress(pixelBuffer), width: width, height: height,
            bitsPerComponent: 8, bytesPerRow: CVPixelBufferGetBytesPerRow(pixelBuffer),
            space: CGColorSpaceCreateDeviceRGB(),
            bitmapInfo: CGImageAlphaInfo.premultipliedFirst.rawValue | CGBitmapInfo.byteOrder32Little.rawValue
        ) else { return nil }
        context.draw(cgImage, in: CGRect(x: 0, y: 0, width: width, height: height))
        var format: CMVideoFormatDescription?
        guard CMVideoFormatDescriptionCreateForImageBuffer(allocator: kCFAllocatorDefault, imageBuffer: pixelBuffer, formatDescriptionOut: &format) == noErr,
              let format else { return nil }
        var timing = CMSampleTimingInfo(
            duration: CMTime(value: 1, timescale: 10),
            presentationTimeStamp: CMTime(seconds: CACurrentMediaTime(), preferredTimescale: 600),
            decodeTimeStamp: .invalid
        )
        var sample: CMSampleBuffer?
        guard CMSampleBufferCreateReadyWithImageBuffer(allocator: kCFAllocatorDefault, imageBuffer: pixelBuffer, formatDescription: format, sampleTiming: &timing, sampleBufferOut: &sample) == noErr else { return nil }
        return sample
    }

    func prepare(request: PlaybackRequest, addons: AddonStore, preferences: Preferences, resume: Double, reloadSources: Bool = false) async {
        wantsPlayback = true
        sourceMemoryKey = request.media.key
        rememberedSource = sourceMemory.preference(for: sourceMemoryKey)
        notice = nil
        let generation = UUID()
        requestGeneration = generation
        armStartupWatchdog(generation: generation)
        attemptGeneration = UUID()
        selectTask?.cancel()
        selectTask = nil
        selectSourceTask?.cancel()
        fallbackTask?.cancel()
        fallbackTask = nil
        fallbackTaskID = UUID()
        fallbackPending = false
        stopPlayback(keepSourceList: false)
        subtitleCatalogTask?.cancel()
        addonSubtitles = []
        sourceSubtitles = []
        externalSubtitles = []
        selectedSubtitle = "off"
        subtitleChoiceMade = false
        self.preferences = preferences
        error = nil
        do {
            try AVAudioSession.sharedInstance().setCategory(.playback, mode: .moviePlayback)
            try AVAudioSession.sharedInstance().setActive(true)
        } catch {
            playbackLog.error("Could not activate the playback audio session: \((error as NSError).code, privacy: .public)")
        }
        loading = true
        selectedSource = nil
        receivedPlaybackTime = false
        playbackStarted = false
        initialOffset = max(0, resume)
        position = initialOffset
        duration = 0
        previousTick = -1
        speed = Float(preferences.defaultPlaybackSpeed)
        fill = preferences.videoFit == "cover"
        failed.removeAll()
        attempts = 0
        resolvingSources = true
        sources = []
        subtitleCatalogTask = Task { [weak self] in
            await self?.loadSubtitles(request: request, addons: addons, generation: generation)
        }
        let found = await addons.streams(request.media, videoID: request.videoID, reload: reloadSources) { [weak self] partial in
            guard let self, self.requestGeneration == generation, !Task.isCancelled else { return }
            self.sources = StreamResolver.rank(partial, preferences: preferences, remembered: self.rememberedSource)
            if self.attempts == 0, self.selectTask == nil,
               self.sources.contains(where: self.canPlay) {
                self.selectTask = Task { [weak self] in
                    let wait = self?.rememberedSource == nil ? 180 : 900
                    try? await Task.sleep(for: .milliseconds(wait))
                    guard let self, self.requestGeneration == generation, !Task.isCancelled, self.attempts == 0 else { return }
                    await self.playNext()
                }
            } else if let selected = self.selectedSource, self.failed.contains(selected) {
                self.attemptFallback()
            }
        }
        guard !Task.isCancelled, requestGeneration == generation else { return }
        sources = StreamResolver.rank(found, preferences: preferences, remembered: rememberedSource)
        resolvingSources = false
        if attempts == 0 { await playNext() }
        else if selectedSource.map(failed.contains) == true { attemptFallback() }
    }

    func canPlay(_ source: StreamSource) -> Bool {
        guard source.playbackKind != .unavailable else { return false }
        guard source.directURL != nil else { return true }
        return source.playbackURL(streamingServer: preferences?.streamingServerUrl ?? "") != nil
    }

    func hasFailed(_ source: StreamSource) -> Bool { failed.contains(source.id) }

    private func playNext() async {
        guard attempts < max(3, sources.count) else {
            if resolvingSources { loading = true; return }
            loading = false
            if sources.allSatisfy({ $0.playbackKind == .unavailable }) {
                error = "Estas fontes não são reproduzíveis neste iPhone."
            } else {
                error = "Nenhuma fonte respondeu. Tenta novamente ou escolhe uma fonte manualmente."
            }
            return
        }
        guard let next = sources.first(where: { !failed.contains($0.id) && canPlay($0) }) else {
            if resolvingSources {
                loading = true
                return
            }
            loading = false
            if sources.isEmpty {
                error = "Nenhuma fonte disponível. Verifica os addons nas Definições."
            } else if !sources.contains(where: canPlay) {
                error = sources.contains(where: \.requiresProxy)
                    ? "Há fontes que precisam de um servidor de streaming compatível. Configura-o nas Definições."
                    : "Não há vídeo para abrir no Reelo. Consulta as ligações disponíveis em Fontes."
            } else {
                error = "Nenhuma fonte respondeu. Tenta novamente ou escolhe uma fonte manualmente."
            }
            return
        }
        attempts += 1
        await play(next)
    }

    private func attemptFallback() {
        guard fallbackTask == nil else { fallbackPending = true; return }
        selectTask?.cancel()
        let generation = requestGeneration
        let taskID = UUID()
        fallbackTaskID = taskID
        fallbackTask = Task { [weak self] in
            guard let self else { return }
            defer {
                if self.fallbackTaskID == taskID { self.fallbackTask = nil }
            }
            guard !Task.isCancelled, self.requestGeneration == generation,
                  self.selectedSource.map(self.failed.contains) == true else { return }
            await self.playNext()
            guard !Task.isCancelled, self.requestGeneration == generation else { return }
            self.fallbackTask = nil
            if self.fallbackPending {
                self.fallbackPending = false
                self.attemptFallback()
            }
        }
    }

    private func failSelectedSource() {
        guard let selectedSource, failed.insert(selectedSource).inserted else { return }
        if playbackStarted, position.isFinite, position > 0 {
            initialOffset = max(initialOffset, position)
        }
        playing = false
        loading = true
        attemptFallback()
    }

    private func loadSubtitles(request: PlaybackRequest, addons: AddonStore, generation: UUID) async {
        if addons.addons(withResource: "subtitles").isEmpty { await addons.waitForManifests() }
        guard !Task.isCancelled, generation == requestGeneration else { return }
        let type = request.episode == nil ? request.media.type : "series"
        var ids = [request.videoID]
        if request.media.id.hasPrefix("tmdb:"), let imdb = await addons.imdbForPlayback(request.media) {
            if let episode = request.episode, let season = episode.season, let number = episode.episode {
                ids.insert("\(imdb):\(season):\(number)", at: 0)
            } else { ids.insert(imdb, at: 0) }
        }
        if let imdbID = request.media.imdbID {
            if let episode = request.episode, let season = episode.season, let number = episode.episode {
                ids.insert("\(imdbID):\(season):\(number)", at: 0)
            } else if !request.media.isSeries {
                ids.insert(imdbID, at: 0)
            }
        }
        let providers = addons.addons(withResource: "subtitles").compactMap { addon -> (AddonStore.LoadedAddon, String)? in
            guard let id = addons.resourceID("subtitles", type: type, candidates: ids, for: addon) else { return nil }
            return (addon, id)
        }
        let fetched = await withTaskGroup(of: [SubtitleSource].self) { group in
            for (addon, id) in providers {
                group.addTask {
                    await Deadline.race(seconds: 5) {
                        try? await addon.client.subtitles(type: type, id: id)
                    } ?? []
                }
            }
            var result: [SubtitleSource] = []
            for await tracks in group { result += tracks }
            return result
        }
        guard !Task.isCancelled, generation == requestGeneration else { return }
        addonSubtitles = fetched
        refreshSubtitleChoices()
    }

    private func refreshSubtitleChoices() {
        var seen = Set<String>()
        externalSubtitles = (sourceSubtitles + addonSubtitles).filter {
            guard let url = URL(string: $0.url), url.host != nil,
                  ["http", "https"].contains(url.scheme ?? "") else { return false }
            return seen.insert($0.url).inserted
        }
        if subtitleBackendReady, !subtitleChoiceMade, selectedSubtitle == "off",
           let preferred = preferences?.subtitleLanguage, preferred != "off" {
            if let match = externalSubtitles.first(where: { $0.lang.subtitleLanguageCode == preferred }) {
                selectExternal(match, userInitiated: false)
            }
        }
    }

    private func play(_ source: StreamSource) async {
        guard let preferences else { return }
        let attempt = UUID()
        attemptGeneration = attempt
        startedAt = Date()
        selectedSource = source.id
        memoryPreviousPosition = nil
        sourceRemembered = false
        loading = wantsPlayback
        playing = false
        receivedPlaybackTime = false
        playbackStarted = false
        vlcResumeIssued = false
        error = nil
        stopPlayback(keepSourceList: true)
        armStartupWatchdog(generation: requestGeneration)
        sourceSubtitles = source.subtitles ?? []
        let previousSubtitle = selectedSubtitle
        selectedSubtitle = "off"
        refreshSubtitleChoices()
        do {
            let url: URL
            switch source.playbackKind {
            case .native, .vlc:
                guard let direct = source.playbackURL(streamingServer: preferences.streamingServerUrl) else { throw AddonError.unavailable }
                url = direct
            case .torrent:
                if !preferences.streamingServerUrl.isEmpty,
                   let server = URL(string: preferences.streamingServerUrl),
                   let hash = source.infoHash {
                    let base = server.appendingPathComponent(hash).appendingPathComponent(String(source.fileIdx ?? -1))
                    var components = URLComponents(url: base, resolvingAgainstBaseURL: false)
                    if !source.suppliedTrackers.isEmpty {
                        components?.queryItems = source.suppliedTrackers.map { URLQueryItem(name: "tr", value: $0) }
                    }
                    url = components?.url ?? base
                } else {
                    url = try await TorrentStreamer.shared.stream(for: source)
                }
            case .unavailable:
                throw TorrentError.invalidHash
            }

            guard !Task.isCancelled, attemptGeneration == attempt else { return }
            var useVLC = source.playbackKind == .vlc || (source.playbackKind == .torrent && !["mp4", "m4v", "mov"].contains(source.pathExtensionHint))
            if source.playbackKind == .vlc, source.pathExtensionHint.isEmpty {
                useVLC = !(await Self.isNativeMedia(url))
            }
            guard !Task.isCancelled, attemptGeneration == attempt else { return }
            playbackLog.info("Source prepared in \(Date().timeIntervalSince(self.startedAt), privacy: .public)s; VLC=\(useVLC, privacy: .public)")
            if useVLC {
                startVLC(url: url, options: source)
            } else {
                startNative(url: url)
            }
            subtitleBackendReady = true
            if subtitleChoiceMade, let match = externalSubtitles.first(where: { $0.url == previousSubtitle }) {
                selectExternal(match, userInitiated: false)
            } else {
                refreshSubtitleChoices()
            }
        } catch {
            guard !Task.isCancelled, attemptGeneration == attempt else { return }
            failed.insert(source.id)
            loading = true
            await playNext()
        }
    }

    private static func isNativeMedia(_ url: URL) async -> Bool {
        await Deadline.race(seconds: 0.6) {
            var request = URLRequest(url: url, timeoutInterval: 0.6)
            request.httpMethod = "HEAD"
            guard let (_, response) = try? await URLSession.shared.data(for: request),
                  let http = response as? HTTPURLResponse, (200..<300).contains(http.statusCode),
                  let mime = http.mimeType?.lowercased() else { return false }
            return ["video/mp4", "video/quicktime", "application/vnd.apple.mpegurl", "application/x-mpegurl"].contains(mime)
        } ?? false
    }

    private func observeFirstNativeFrame() {
        frameObservation?.invalidate()
        guard let layer = nativeLayer, player.currentItem != nil else { return }
        let attempt = attemptGeneration
        frameObservation = layer.observe(\.isReadyForDisplay, options: [.initial, .new]) { [weak self] layer, _ in
            guard layer.isReadyForDisplay else { return }
            Task { @MainActor in
                guard let self, self.backend == .native, self.attemptGeneration == attempt,
                      self.frameObservation != nil else { return }
                self.frameObservation?.invalidate()
                self.frameObservation = nil
                if self.player.timeControlStatus == .playing { self.showPlayingVideo() }
                self.playbackLog.info("AVPlayer layer displayed video after \(Date().timeIntervalSince(self.startedAt), privacy: .public)s")
            }
        }
    }

    private func startNative(url: URL) {
        backend = .native
        vlc.stop()
        player.pause()
        loadTask?.cancel()
        status?.invalidate()
        let item = AVPlayerItem(url: url)
        let edge: CFString = preferences?.subtitleStyle == "outline" ? kCMTextMarkupCharacterEdgeStyle_Uniform : preferences?.subtitleStyle == "raised" ? kCMTextMarkupCharacterEdgeStyle_Raised : preferences?.subtitleStyle == "depressed" ? kCMTextMarkupCharacterEdgeStyle_Depressed : kCMTextMarkupCharacterEdgeStyle_None
        let color = CGColor(srgbRed: 1, green: 1, blue: preferences?.subtitleColor == "yellow" ? 0 : 1, alpha: 1)
        let attributes: [String: Any] = [
            kCMTextMarkupAttribute_ForegroundColorARGB as String: color,
            kCMTextMarkupAttribute_RelativeFontSize as String: subtitleFontSize(preferences?.subtitleSize ?? "medium") * 5,
            kCMTextMarkupAttribute_CharacterEdgeStyle as String: edge
        ]
        if let rule = AVTextStyleRule(textMarkupAttributes: attributes) { item.textStyleRules = [rule] }
        player.replaceCurrentItem(with: item)
        observeFirstNativeFrame()
        status = item.observe(\.status, options: [.initial, .new]) { [weak self] item, _ in
            Task { @MainActor in
                guard let self, self.backend == .native, item === self.player.currentItem else { return }
                if item.status == .failed {
                    self.failSelectedSource()
                }
                if item.status == .readyToPlay {
                    if self.initialOffset > 0, self.pendingNativeSeek == nil {
                        let seekID = UUID()
                        self.pendingNativeSeek = seekID
                        let target = CMTime(seconds: self.initialOffset, preferredTimescale: 600)
                        let restored = await self.player.seek(to: target, toleranceBefore: CMTime(seconds: 0.25, preferredTimescale: 600), toleranceAfter: .zero)
                        guard self.pendingNativeSeek == seekID, item === self.player.currentItem,
                              self.selectedSource.map(self.failed.contains) != true else { return }
                        self.pendingNativeSeek = nil
                        if !restored {
                            self.initialOffset = 0
                            self.playbackLog.info("AVPlayer could not restore the saved position")
                        }
                    } else if self.pendingNativeSeek != nil {
                        return
                    }
                    if self.wantsPlayback { self.player.playImmediately(atRate: self.speed) }
                }
            }
        }
        loadTask = Task {
            do {
                audioGroup = try await item.asset.loadMediaSelectionGroup(for: .audible)
                subtitleGroup = try await item.asset.loadMediaSelectionGroup(for: .legible)
                guard !Task.isCancelled, item === player.currentItem else { return }
                audioOptions = audioGroup?.options.trackOptions ?? []
                subtitleOptions = subtitleGroup?.options.trackOptions ?? []
                if let preferred = preferences?.audioLanguage, preferred != "all",
                   let audioGroup, let option = audioGroup.options.first(where: { $0.locale?.language.languageCode?.identifier == preferred }) {
                    item.select(option, in: audioGroup)
                    selectedAudio = option.displayName
                }
                if let subtitleGroup {
                    let preferred = preferences?.subtitleLanguage
                    let option = !subtitleChoiceMade && selectedSubtitle == "off"
                        ? subtitleGroup.options.first { $0.locale?.language.languageCode?.identifier == preferred && preferred != nil }
                        : nil
                    item.select(option, in: subtitleGroup)
                    if let option { selectedSubtitle = option.displayName }
                }
            } catch { }
        }
    }

    private func startVLC(url: URL, options: StreamSource) {
        backend = .vlc
        player.pause()
        status?.invalidate()
        cues = []
        subtitleText = ""
        vlc.stop()
        let media = VLCMedia(url: url)
        media.addOptions([
            "network-caching": 1500,
            "clock-jitter": 0,
            "clock-synchro": 0
        ])
        vlc.media = media
        vlc.rate = speed
        if wantsPlayback { vlc.play() }
        selectedAudio = "Original"
        _ = options
    }

    private func loadVLCTracks(preferredAudio: String, preferredSubtitle: String) {
        guard backend == .vlc else { return }
        audioOptions = vlc.audioTrackIndexes.enumerated().map { index, value in
            let number = (value as? NSNumber)?.intValue ?? index
            let name = index < vlc.audioTrackNames.count ? (vlc.audioTrackNames[index] as? String ?? "Áudio \(index + 1)") : "Áudio \(index + 1)"
            return TrackOption(id: number, name: name, language: nil)
        }
        subtitleOptions = vlc.videoSubTitlesIndexes.enumerated().map { index, value in
            let number = (value as? NSNumber)?.intValue ?? index
            let name = index < vlc.videoSubTitlesNames.count ? (vlc.videoSubTitlesNames[index] as? String ?? "Legenda \(index + 1)") : "Legenda \(index + 1)"
            return TrackOption(id: number, name: name, language: Self.trackLanguage(name))
        }
        for option in audioOptions where option.name.subtitleLanguageCode == preferredAudio || option.name.localizedCaseInsensitiveContains(languageName(preferredAudio)) {
            vlc.currentAudioTrackIndex = Int32(option.id)
            selectedAudio = option.name
            break
        }
        vlc.currentVideoSubTitleIndex = -1
        if !subtitleChoiceMade, selectedSubtitle == "off", preferredSubtitle != "off" {
            for option in subtitleOptions where option.name.subtitleLanguageCode == preferredSubtitle || option.name.localizedCaseInsensitiveContains(languageName(preferredSubtitle)) {
                vlc.currentVideoSubTitleIndex = Int32(option.id)
                selectedSubtitle = option.name
                break
            }
        }
    }

    private static func trackLanguage(_ label: String) -> String? {
        let words = label.lowercased().split { !$0.isLetter && $0 != "-" }
        let codes = ["pt", "en", "es", "fr", "de", "it", "ja", "ko", "zh", "ru", "ar", "hi", "tr", "pl", "nl", "sv", "da", "fi", "el", "he", "uk", "ro", "vi", "id", "th"]
        return codes.first { code in
            words.contains { String($0).subtitleLanguageCode == code }
                || ["pt", "en", code].contains { locale in
                    guard let name = Locale(identifier: locale).localizedString(forLanguageCode: code) else { return false }
                    return label.localizedCaseInsensitiveContains(name)
                }
        }
    }

    func selectSource(_ source: StreamSource, preferences: Preferences) {
        guard canPlay(source) else { return }
        self.preferences = preferences
        // Invalidate an older async preparation before scheduling the user's choice.
        attemptGeneration = UUID()
        failed.removeAll()
        attempts = 0
        error = nil
        selectTask?.cancel()
        selectSourceTask?.cancel()
        fallbackTask?.cancel(); fallbackTask = nil; fallbackTaskID = UUID(); fallbackPending = false
        if playbackStarted { initialOffset = position }
        selectSourceTask = Task { [weak self] in
            guard let self else { return }
            self.attempts = 1
            await self.play(source)
        }
    }

    func selectAudio(_ option: TrackOption) {
        if backend == .vlc {
            vlc.currentAudioTrackIndex = Int32(option.id)
        } else if let audioGroup {
            let options = Array(audioGroup.options)
            if option.id < options.count { player.currentItem?.select(options[option.id], in: audioGroup) }
        }
        selectedAudio = option.name
    }

    func selectEmbedded(_ option: TrackOption?, userInitiated: Bool = true) {
        if userInitiated { subtitleChoiceMade = true }
        subtitleTask?.cancel()
        cues = []
        subtitleText = ""
        selectedSubtitle = option?.name ?? "off"
        if backend == .vlc {
            vlc.currentVideoSubTitleIndex = Int32(option?.id ?? -1)
        } else if let subtitleGroup {
            let options = Array(subtitleGroup.options)
            if let option, option.id < options.count {
                player.currentItem?.select(options[option.id], in: subtitleGroup)
            } else {
                player.currentItem?.select(nil, in: subtitleGroup)
            }
        }
    }

    func selectExternal(_ source: SubtitleSource, userInitiated: Bool = true) {
        selectEmbedded(nil, userInitiated: userInitiated)
        selectedSubtitle = source.url
        guard let url = URL(string: source.url), ["http", "https"].contains(url.scheme ?? "") else { return }
        subtitleTask = Task {
            do {
                let (data, response) = try await AddonClient.session.data(from: url)
                guard (response as? HTTPURLResponse)?.statusCode == 200, data.count < 5_000_000,
                      let text = SubtitleParser.decode(data) else {
                    throw AddonError.unavailable
                }
                guard !Task.isCancelled, selectedSubtitle == source.url else { return }
                cues = SubtitleParser.parse(text)
                if cues.isEmpty { selectedSubtitle = "off"; playbackLog.info("Subtitle had no readable cues") }
            } catch {
                if !Task.isCancelled, selectedSubtitle == source.url {
                    selectedSubtitle = "off"
                    playbackLog.info("Subtitle request failed")
                }
            }
        }
    }

    func toggle() {
        let shouldPlay = !wantsPlayback
        wantsPlayback = shouldPlay
        if shouldPlay && !receivedPlaybackTime { loading = true; armStartupWatchdog(generation: requestGeneration) }
        if !shouldPlay { startupWatchdogTask?.cancel(); startupStalled = false }
        if !shouldPlay { loading = false; playing = false }
        if backend == .vlc {
            if shouldPlay { if !vlc.isPlaying { vlc.play() } }
            else if vlc.isPlaying { vlc.pause() }
        } else {
            if shouldPlay { player.playImmediately(atRate: speed) } else { player.pause() }
        }
        onTransport?(position, shouldPlay, speed)
    }

    func seek(_ value: Double, notify: Bool = true) {
        guard value.isFinite else { return }
        if backend == .vlc && !vlc.isSeekable {
            showNotice("Esta fonte não permite avançar o vídeo.")
            return
        }
        noticeTask?.cancel()
        notice = nil
        if playbackStarted { initialOffset = 0 }
        let target = max(0, duration > 0 ? min(value, duration) : value)
        position = target
        if backend == .vlc {
            pendingVLCSeek = target
            loading = true
            vlcSeekTask?.cancel()
            vlcSeekTask = Task { [weak self] in
                try? await Task.sleep(for: .seconds(8))
                guard let self, !Task.isCancelled, self.pendingVLCSeek != nil else { return }
                self.pendingVLCSeek = nil
                self.position = max(0, Double(self.vlc.time.intValue) / 1000)
                self.loading = false
                self.showNotice("Não foi possível avançar nesta fonte.")
            }
            if duration > 0 { vlc.position = Float(target / duration) }
            else { vlc.time = VLCTime(int: Int32(target * 1000)) }
        } else {
            let seekID = UUID()
            pendingNativeSeek = seekID
            loading = true
            let tolerance = CMTime(seconds: 0.25, preferredTimescale: 600)
            player.seek(to: CMTime(seconds: target, preferredTimescale: 600), toleranceBefore: tolerance, toleranceAfter: tolerance) { [weak self] _ in
                Task { @MainActor in
                    guard let self, self.pendingNativeSeek == seekID else { return }
                    self.pendingNativeSeek = nil
                    let current = self.player.currentTime().seconds
                    if current.isFinite { self.position = current }
                    self.loading = self.player.timeControlStatus == .waitingToPlayAtSpecifiedRate
                }
            }
        }
        if notify { onTransport?(target, playing, speed) }
    }

    private func showNotice(_ message: String) {
        notice = message
        noticeTask?.cancel()
        noticeTask = Task { [weak self] in
            try? await Task.sleep(for: .seconds(3))
            guard !Task.isCancelled else { return }
            self?.notice = nil
        }
    }

    func setSpeed(_ value: Float) {
        speed = value
        if backend == .vlc { vlc.rate = value } else if playing { player.rate = value }
        onTransport?(position, playing, value)
    }

    func sync(position: Double, playing: Bool, rate: Float) {
        wantsPlayback = playing
        if abs(self.position - position) > 1.2 { seek(position, notify: false) }
        speed = rate
        if backend == .vlc {
            vlc.rate = rate
            if playing { if !vlc.isPlaying { vlc.play() } } else if vlc.isPlaying { vlc.pause() }
        } else {
            if playing { player.playImmediately(atRate: rate) } else { player.pause() }
        }
    }

    private func tick(_ time: CMTime) {
        let current = time.seconds
        guard player.currentItem != nil, pendingNativeSeek == nil, current.isFinite else { return }
        if initialOffset > 0, current + 1 < initialOffset { return }
        markPlaybackProgress(at: current)
        rememberSourceAfterProgress(current)
        position = current
        if let value = player.currentItem?.duration.seconds, value.isFinite { duration = max(0, value) }
        subtitleText = cues.last { $0.start <= current && $0.end >= current }?.text ?? ""
        let tick = Int(current)
        if tick != previousTick { previousTick = tick; onTick?(position, duration) }
    }

    private func update(position current: Double, duration known: Double) {
        guard current.isFinite else { return }
        if let target = pendingVLCSeek {
            guard abs(current - target) <= 3 else { return }
            pendingVLCSeek = nil
            vlcSeekTask?.cancel()
            loading = vlc.state == .buffering
        }
        if initialOffset > 0, current + 1 < initialOffset {
            resumeVLCIfSeekable()
            if !vlcResumeIssued, current >= 3 {
                initialOffset = 0
                playbackLog.info("VLC source does not expose seeking at playback start")
            } else if vlcResumeIssued, current >= 5, Date().timeIntervalSince(startedAt) > 8 {
                initialOffset = 0
                playbackLog.info("VLC did not reach the saved position")
            } else {
                return
            }
        }
        markPlaybackProgress(at: current)
        rememberSourceAfterProgress(current)
        position = current
        subtitleText = cues.last { $0.start <= current && $0.end >= current }?.text ?? ""
        if known.isFinite, known > 0 { duration = known }
        let tick = Int(current)
        if tick != previousTick { previousTick = tick; onTick?(position, duration) }
    }

    private func markPlaybackProgress(at time: Double) {
        guard playing, time > 0, !receivedPlaybackTime else { return }
        initialOffset = 0
        receivedPlaybackTime = true
        startupWatchdogTask?.cancel()
        startupStalled = false
        playbackLog.info("Playback clock advanced after \(Date().timeIntervalSince(self.startedAt), privacy: .public)s")
        loading = false
    }

    private func rememberSourceAfterProgress(_ time: Double) {
        guard playing, !sourceRemembered, !sourceMemoryKey.isEmpty else { return }
        defer { memoryPreviousPosition = time }
        guard let previous = memoryPreviousPosition, time > previous + 0.2,
              let selectedSource, let source = sources.first(where: { $0.id == selectedSource }) else { return }
        sourceMemory.remember(source, for: sourceMemoryKey)
        rememberedSource = sourceMemory.preference(for: sourceMemoryKey)
        sourceRemembered = true
    }

    private func showPlayingVideo() {
        playbackStarted = true
        playing = true
        if pendingNativeSeek == nil && pendingVLCSeek == nil { loading = false }
    }

    func stop() {
        startupWatchdogTask?.cancel()
        startupStalled = false
        noticeTask?.cancel()
        vlcSeekTask?.cancel()
        pendingVLCSeek = nil
        requestGeneration = UUID()
        attemptGeneration = UUID()
        selectTask?.cancel()
        selectSourceTask?.cancel()
        fallbackTask?.cancel()
        fallbackTask = nil
        fallbackTaskID = UUID()
        fallbackPending = false
        subtitleCatalogTask?.cancel()
        stopPlayback(keepSourceList: false)
        onTick?(position, duration)
        if let observer { player.removeTimeObserver(observer); self.observer = nil }
        if let endObserver { NotificationCenter.default.removeObserver(endObserver); self.endObserver = nil }
        if let failureObserver { NotificationCenter.default.removeObserver(failureObserver); self.failureObserver = nil }
        pipObservation?.invalidate()
        pipRequested = false; pipStartSent = false
        vlcPiPTask?.cancel(); vlcPiPTask = nil
        playingObservation?.invalidate()
        pip?.delegate = nil
        pip = nil
        onTick = nil
        onEnd = nil
        onTransport = nil
        TorrentStreamer.shared.stop()
    }

    private func armStartupWatchdog(generation: UUID) {
        startupWatchdogTask?.cancel()
        startupStalled = false
        startupWatchdogTask = Task { [weak self] in
            do { try await Task.sleep(for: .seconds(25)) } catch { return }
            guard let self, !Task.isCancelled, self.requestGeneration == generation,
                  PlaybackStartupPolicy.shouldOfferRecovery(
                    wantsPlayback: self.wantsPlayback,
                    hasAdvanced: self.receivedPlaybackTime,
                    hasError: self.error != nil
                  ) else { return }
            // Offer recovery, but do not change sources on a slow connection.
            self.startupStalled = true
        }
    }

    private func stopPlayback(keepSourceList: Bool) {
        vlcSeekTask?.cancel()
        pendingVLCSeek = nil
        pendingNativeSeek = nil
        frameObservation?.invalidate(); frameObservation = nil
        loadTask?.cancel(); subtitleTask?.cancel()
        cues = []; subtitleText = ""
        subtitleBackendReady = false
        audioGroup = nil; subtitleGroup = nil
        status?.invalidate(); status = nil
        if backend == .vlc { vlc.stop() } else { player.pause() }
        player.replaceCurrentItem(with: nil)
        if !keepSourceList { sources = [] }
        audioOptions = []; subtitleOptions = []
    }

    nonisolated func mediaPlayerStateChanged(_ aNotification: Notification) {
        Task { @MainActor in
            guard backend == .vlc, subtitleBackendReady else { return }
            let state = vlc.state
            switch state {
            case .buffering:
                loading = wantsPlayback
            case .playing:
                guard wantsPlayback else {
                    if vlc.isPlaying { vlc.pause() }
                    playing = false; loading = false
                    return
                }
                if !playbackStarted {
                    resumeVLCIfSeekable()
                    if audioOptions.isEmpty, let preferences {
                        loadVLCTracks(
                            preferredAudio: preferences.audioLanguage,
                            preferredSubtitle: preferences.subtitleLanguage
                        )
                    }
                }
                showPlayingVideo()
                if vlcSurface != nil && (pipRequested || pipActive) { startVLCFrameBridge() }
                duration = Double(vlc.media?.length.intValue ?? 0) / 1000
            case .paused:
                playing = false
                loading = false
            case .ended:
                playing = false
                onEnd?()
            case .error:
                failSelectedSource()
            case .stopped:
                playing = false
            default:
                break
            }
        }
    }

    private func resumeVLCIfSeekable() {
        guard initialOffset > 0, !vlcResumeIssued, vlc.isSeekable else { return }
        vlcResumeIssued = true
        vlc.time = VLCTime(int: Int32(min(initialOffset * 1000, Double(Int32.max))))
    }

    nonisolated func mediaPlayerTimeChanged(_ aNotification: Notification) {
        Task { @MainActor in
            guard backend == .vlc, subtitleBackendReady else { return }
            update(position: Double(vlc.time.intValue) / 1000, duration: Double(vlc.media?.length.intValue ?? 0) / 1000)
            torrentPeers = TorrentStreamer.shared.peers
            torrentRate = TorrentStreamer.shared.downloadRate
        }
    }

    func pictureInPictureControllerDidStartPictureInPicture(_ pictureInPictureController: AVPictureInPictureController) { pipActive = true }
    func pictureInPictureControllerDidStopPictureInPicture(_ pictureInPictureController: AVPictureInPictureController) {
        pipActive = false; pipRequested = false; pipStartSent = false
        vlcPiPTask?.cancel(); vlcPiPTask = nil
    }
    func pictureInPictureController(_ pictureInPictureController: AVPictureInPictureController, failedToStartPictureInPictureWithError error: Error) {
        pipRequested = false; pipStartSent = false
        vlcPiPTask?.cancel(); vlcPiPTask = nil
        playbackLog.info("Picture in Picture could not start: \((error as NSError).code, privacy: .public)")
    }
    func pictureInPictureController(_ pictureInPictureController: AVPictureInPictureController, restoreUserInterfaceForPictureInPictureStopWithCompletionHandler completionHandler: @escaping (Bool) -> Void) { completionHandler(true) }

    func pictureInPictureController(_ pictureInPictureController: AVPictureInPictureController, setPlaying playing: Bool) {
        if playing != self.playing { toggle() }
    }
    func pictureInPictureControllerTimeRangeForPlayback(_ pictureInPictureController: AVPictureInPictureController) -> CMTimeRange {
        // VLC snapshots use host-clock timestamps in an ongoing sample-buffer
        // feed. The PiP transport delegates still seek the real VLC timeline.
        CMTimeRange(start: .zero, duration: .positiveInfinity)
    }
    func pictureInPictureControllerIsPlaybackPaused(_ pictureInPictureController: AVPictureInPictureController) -> Bool { !playing }
    func pictureInPictureController(_ pictureInPictureController: AVPictureInPictureController, didTransitionToRenderSize newRenderSize: CMVideoDimensions) {}
    func pictureInPictureController(_ pictureInPictureController: AVPictureInPictureController, skipByInterval skipInterval: CMTime, completion completionHandler: @escaping @Sendable () -> Void) {
        seek(position + skipInterval.seconds)
        completionHandler()
    }
    func pictureInPictureControllerShouldProhibitBackgroundAudioPlayback(_ pictureInPictureController: AVPictureInPictureController) -> Bool { false }

    private func languageName(_ code: String) -> String {
        Locale(identifier: "pt").localizedString(forLanguageCode: code) ?? code
    }
}

private extension Array where Element == AVMediaSelectionOption {
    var trackOptions: [TrackOption] {
        enumerated().map { index, option in
            TrackOption(id: index, name: option.displayName, language: option.locale?.language.languageCode?.identifier)
        }
    }
}

final class PlayerSurface: UIView {
    override class var layerClass: AnyClass { AVPlayerLayer.self }
    var videoLayer: AVPlayerLayer { layer as! AVPlayerLayer }
}

struct NativeVideoSurface: UIViewRepresentable {
    @ObservedObject var engine: PlayerEngine
    func makeUIView(context: Context) -> PlayerSurface {
        let view = PlayerSurface()
        view.backgroundColor = .black
        view.videoLayer.player = engine.player
        // Publishing player state synchronously during a SwiftUI view update can
        // trigger another update before this surface has finished mounting.
        DispatchQueue.main.async { [weak engine, weak view] in
            guard let engine, let view, engine.backend == .native else { return }
            engine.attach(view.videoLayer)
        }
        return view
    }
    func updateUIView(_ view: PlayerSurface, context: Context) {
        view.videoLayer.videoGravity = engine.fill ? .resizeAspectFill : .resizeAspect
    }
}

final class VLCVideoSurface: UIView {
    let sampleLayer = AVSampleBufferDisplayLayer()
    override init(frame: CGRect) {
        super.init(frame: frame)
        layer.addSublayer(sampleLayer)
    }
    required init?(coder: NSCoder) {
        super.init(coder: coder)
        layer.addSublayer(sampleLayer)
    }
    override func layoutSubviews() {
        super.layoutSubviews()
        sampleLayer.frame = bounds
    }
}

struct VLCVideoView: UIViewRepresentable {
    @ObservedObject var engine: PlayerEngine
    func makeUIView(context: Context) -> VLCVideoSurface {
        let view = VLCVideoSurface()
        view.backgroundColor = .black
        engine.vlc.drawable = view
        DispatchQueue.main.async { [weak engine, weak view] in
            guard let engine, let view, engine.backend == .vlc else { return }
            engine.attachVLC(view)
        }
        return view
    }
    func updateUIView(_ uiView: VLCVideoSurface, context: Context) {
        if engine.vlc.drawable as? UIView !== uiView { engine.vlc.drawable = uiView }
    }
}

struct PlayerVideoSurface: View {
    @ObservedObject var engine: PlayerEngine
    var body: some View {
        if engine.backend == .vlc {
            VLCVideoView(engine: engine)
        } else {
            NativeVideoSurface(engine: engine)
        }
    }
}

struct AirPlayButton: UIViewRepresentable {
    func makeUIView(context: Context) -> AVRoutePickerView {
        let view = AVRoutePickerView()
        view.tintColor = .white
        view.activeTintColor = UIColor(red: 0.48, green: 0.56, blue: 1.0, alpha: 1)
        view.prioritizesVideoDevices = true
        return view
    }
    func updateUIView(_ uiView: AVRoutePickerView, context: Context) {}
}
