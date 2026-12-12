import SwiftUI
import AVKit
import CoreMedia

@MainActor
final class PlayerEngine: NSObject, ObservableObject, @preconcurrency AVPictureInPictureControllerDelegate {
    let player = AVPlayer()
    @Published var playing = false
    @Published var position = 0.0
    @Published var duration = 0.0
    @Published var loading = false
    @Published var error: String?
    @Published var sources: [StreamSource] = []
    @Published var selectedSource: String?
    @Published var audioOptions: [AVMediaSelectionOption] = []
    @Published var subtitleOptions: [AVMediaSelectionOption] = []
    @Published var externalSubtitles: [SubtitleSource] = []
    @Published var subtitleText = ""
    @Published var selectedSubtitle = "embedded"
    @Published var selectedAudio = ""
    @Published var speed: Float = 1
    @Published var fill = false
    @Published var pipAvailable = false
    @Published var pipActive = false
    var pip: AVPictureInPictureController?
    var onTick: ((Double, Double) -> Void)?
    var onEnd: (() -> Void)?
    var onTransport: ((Double, Bool, Float) -> Void)?
    private var observer: Any?
    private var status: NSKeyValueObservation?
    private var pipObservation: NSKeyValueObservation?
    private var playingObservation: NSKeyValueObservation?
    private var endObserver: NSObjectProtocol?
    private var audioGroup: AVMediaSelectionGroup?
    private var subtitleGroup: AVMediaSelectionGroup?
    private var cues: [SubtitleCue] = []
    private var previousTick = -1
    private var loadTask: Task<Void, Never>?
    private var subtitleTask: Task<Void, Never>?
    private var initialOffset = 0.0
    override init() {
        super.init()
        observer = player.addPeriodicTimeObserver(forInterval: CMTime(seconds: 0.5, preferredTimescale: 600), queue: .main) { [weak self] time in
            Task { @MainActor in self?.tick(time) }
        }
        playingObservation = player.observe(\.timeControlStatus, options: [.initial, .new]) { [weak self] player, _ in
            Task { @MainActor in self?.playing = player.timeControlStatus == .playing; self?.loading = player.timeControlStatus == .waitingToPlayAtSpecifiedRate }
        }
        endObserver = NotificationCenter.default.addObserver(forName: .AVPlayerItemDidPlayToEndTime, object: nil, queue: .main) { [weak self] notification in
            Task { @MainActor in
                guard let self, let item = notification.object as? AVPlayerItem, item === self.player.currentItem else { return }
                self.onEnd?()
            }
        }
    }
    func attach(_ layer: AVPlayerLayer) {
        guard pip == nil, AVPictureInPictureController.isPictureInPictureSupported() else { return }
        pip = AVPictureInPictureController(playerLayer: layer); pip?.delegate = self
        pip?.canStartPictureInPictureAutomaticallyFromInline = true
        pipObservation = pip?.observe(\.isPictureInPicturePossible, options: [.initial, .new]) { [weak self] controller, _ in
            Task { @MainActor in self?.pipAvailable = controller.isPictureInPicturePossible }
        }
    }
    func prepare(request: PlaybackRequest, addons: AddonStore, preferences: Preferences, resume: Double) async {
        do { try AVAudioSession.sharedInstance().setCategory(.playback, mode: .moviePlayback); try AVAudioSession.sharedInstance().setActive(true) }
        catch { self.error = "Não foi possível iniciar o áudio." }
        loading = true; error = nil; initialOffset = max(0, resume)
        speed = Float(preferences.defaultPlaybackSpeed); fill = preferences.videoFit == "cover"
        sources = await addons.streams(request.media, videoID: request.videoID)
        guard !Task.isCancelled else { return }
        position = 0; duration = 0; selectedSource = nil; cues = []; subtitleText = ""
        let preferred = sources.first { $0.playableURL != nil && (preferences.defaultQuality == "Auto" || ($0.displayName + ($0.name ?? "")).localizedCaseInsensitiveContains(preferences.defaultQuality)) }
        if let first = preferred ?? sources.first(where: { $0.playableURL != nil }) { select(first, preferences: preferences) }
        else if !preferences.streamingServerUrl.isEmpty, let torrent = sources.first(where: { $0.infoHash != nil }) { select(torrent, preferences: preferences) }
        else { loading = false; error = sources.isEmpty ? "Nenhuma fonte disponível. Adiciona ou configura um addon nas Definições." : "Estas fontes precisam de um servidor Stremio ou de uma ligação HLS/MP4. AVPlayer não abre magnet ou MKV diretamente." }
        externalSubtitles = sources.flatMap { $0.subtitles ?? [] }
        for addon in addons.addons(withResource: "subtitles") {
            guard !Task.isCancelled else { return }
            externalSubtitles += (try? await addon.client.subtitles(type: request.media.type, id: request.videoID)) ?? []
        }
        var seen = Set<String>(); externalSubtitles = externalSubtitles.filter { seen.insert($0.url).inserted }
    }
    func select(_ source: StreamSource, preferences: Preferences) {
        var url = source.playableURL
        if url == nil, let hash = source.infoHash, hash.range(of: "^[a-fA-F0-9]{40}$", options: .regularExpression) != nil,
           let server = URL(string: preferences.streamingServerUrl), ["http", "https"].contains(server.scheme ?? ""), server.host != nil {
            url = server.appendingPathComponent(hash).appendingPathComponent(String(source.fileIdx ?? 0))
        }
        guard let url else { error = "Fonte incompatível com AVPlayer. Escolhe HLS/MP4 ou configura um servidor Stremio."; return }
        initialOffset = max(initialOffset, position); selectedSource = source.id; loading = true; error = nil
        loadTask?.cancel(); status?.invalidate(); player.pause()
        let item = AVPlayerItem(url: url)
        let edge: CFString = preferences.subtitleStyle == "outline" ? kCMTextMarkupCharacterEdgeStyle_Uniform : preferences.subtitleStyle == "raised" ? kCMTextMarkupCharacterEdgeStyle_Raised : preferences.subtitleStyle == "depressed" ? kCMTextMarkupCharacterEdgeStyle_Depressed : kCMTextMarkupCharacterEdgeStyle_None
        let color = CGColor(srgbRed: 1, green: 1, blue: preferences.subtitleColor == "yellow" ? 0 : 1, alpha: 1)
        let attributes: [String: Any] = [
            kCMTextMarkupAttribute_ForegroundColorARGB as String: color,
            kCMTextMarkupAttribute_RelativeFontSize as String: subtitleFontSize(preferences.subtitleSize) * 5,
            kCMTextMarkupAttribute_CharacterEdgeStyle as String: edge
        ]
        if let rule = AVTextStyleRule(textMarkupAttributes: attributes) { item.textStyleRules = [rule] }
        player.replaceCurrentItem(with: item)
        status = item.observe(\.status, options: [.initial, .new]) { [weak self] item, _ in
            Task { @MainActor in
                guard let self, item === self.player.currentItem else { return }
                if item.status == .failed { self.error = "A fonte não pôde ser reproduzida. Escolhe outra fonte."; self.loading = false }
                if item.status == .readyToPlay {
                    self.loading = false
                    if self.initialOffset > 0 { self.player.seek(to: CMTime(seconds: self.initialOffset, preferredTimescale: 600)) }
                    self.initialOffset = 0; self.player.playImmediately(atRate: self.speed)
                }
            }
        }
        loadTask = Task {
            do {
                audioGroup = try await item.asset.loadMediaSelectionGroup(for: .audible)
                subtitleGroup = try await item.asset.loadMediaSelectionGroup(for: .legible)
                guard !Task.isCancelled, item === player.currentItem else { return }
                audioOptions = audioGroup?.options ?? []; subtitleOptions = subtitleGroup?.options ?? []
                if preferences.audioLanguage != "all", let audioGroup, let option = audioOptions.first(where: { $0.locale?.language.languageCode?.identifier == preferences.audioLanguage }) { item.select(option, in: audioGroup); selectedAudio = option.displayName }
                if let subtitleGroup {
                    let preferred = subtitleOptions.first { $0.locale?.language.languageCode?.identifier == preferences.subtitleLanguage }
                    item.select(preferred, in: subtitleGroup); selectedSubtitle = preferred?.displayName ?? "off"
                }
            } catch { /* Track selection is optional; playback errors are observed on the item. */ }
        }
    }
    func selectAudio(_ option: AVMediaSelectionOption) { if let audioGroup { player.currentItem?.select(option, in: audioGroup); selectedAudio = option.displayName } }
    func selectEmbedded(_ option: AVMediaSelectionOption?) {
        subtitleTask?.cancel(); cues = []; subtitleText = ""; selectedSubtitle = option?.displayName ?? "off"
        if let subtitleGroup { player.currentItem?.select(option, in: subtitleGroup) }
    }
    func selectExternal(_ source: SubtitleSource) {
        selectEmbedded(nil); selectedSubtitle = source.id
        subtitleTask = Task {
            do {
                guard let url = URL(string: source.url), ["http", "https"].contains(url.scheme ?? "") else { throw AddonError.invalidURL }
                let (data, response) = try await AddonClient.session.data(from: url)
                guard (response as? HTTPURLResponse)?.statusCode == 200, data.count < 5_000_000, let text = String(data: data, encoding: .utf8) ?? String(data: data, encoding: .isoLatin1) else { throw AddonError.unavailable }
                guard !Task.isCancelled else { return }
                cues = SubtitleParser.parse(text)
                if cues.isEmpty { error = "Legendas inválidas. Escolhe um ficheiro SRT ou WebVTT." }
            } catch { if !Task.isCancelled { self.error = "Não foi possível carregar as legendas." } }
        }
    }
    func toggle() {
        let shouldPlay = !playing
        if shouldPlay { player.playImmediately(atRate: speed) } else { player.pause() }
        onTransport?(position, shouldPlay, speed)
    }
    func seek(_ value: Double, notify: Bool = true) {
        let target = max(0, duration > 0 ? min(value, duration) : value)
        player.seek(to: CMTime(seconds: target, preferredTimescale: 600), toleranceBefore: .zero, toleranceAfter: .zero)
        position = target
        if notify { onTransport?(target, playing, speed) }
    }
    func setSpeed(_ value: Float) { speed = value; if playing { player.rate = value }; onTransport?(position, playing, value) }
    func sync(position: Double, playing: Bool, rate: Float) {
        if abs(self.position - position) > 1.2 { seek(position, notify: false) }
        speed = rate
        if playing { player.playImmediately(atRate: rate) } else { player.pause() }
    }
    private func tick(_ time: CMTime) {
        let current = time.seconds; guard current.isFinite else { return }; position = current
        if let value = player.currentItem?.duration.seconds, value.isFinite { duration = max(0, value) }
        subtitleText = cues.last { $0.start <= current && $0.end >= current }?.text ?? ""
        let tick = Int(current)
        if tick != previousTick { previousTick = tick; onTick?(position, duration) }
    }
    func stop() {
        player.pause(); onTick?(position, duration)
        loadTask?.cancel(); subtitleTask?.cancel(); status?.invalidate(); pipObservation?.invalidate(); playingObservation?.invalidate()
        if let observer { player.removeTimeObserver(observer); self.observer = nil }
        if let endObserver { NotificationCenter.default.removeObserver(endObserver); self.endObserver = nil }
        player.replaceCurrentItem(with: nil); pip?.delegate = nil; pip = nil
        onTick = nil; onEnd = nil; onTransport = nil
    }
    func pictureInPictureControllerDidStartPictureInPicture(_ pictureInPictureController: AVPictureInPictureController) { pipActive = true }
    func pictureInPictureControllerDidStopPictureInPicture(_ pictureInPictureController: AVPictureInPictureController) { pipActive = false }
    func pictureInPictureController(_ pictureInPictureController: AVPictureInPictureController, failedToStartPictureInPictureWithError error: Error) { self.error = "Picture in Picture indisponível neste momento." }
    func pictureInPictureController(_ pictureInPictureController: AVPictureInPictureController, restoreUserInterfaceForPictureInPictureStopWithCompletionHandler completionHandler: @escaping (Bool) -> Void) { completionHandler(true) }
}
final class PlayerSurface: UIView {
    override class var layerClass: AnyClass { AVPlayerLayer.self }
    var videoLayer: AVPlayerLayer { layer as! AVPlayerLayer }
}
struct NativeVideoSurface: UIViewRepresentable {
    @ObservedObject var engine: PlayerEngine
    func makeUIView(context: Context) -> PlayerSurface {
        let view = PlayerSurface(); view.backgroundColor = .black; view.videoLayer.player = engine.player
        engine.attach(view.videoLayer); return view
    }
    func updateUIView(_ view: PlayerSurface, context: Context) { view.videoLayer.videoGravity = engine.fill ? .resizeAspectFill : .resizeAspect }
}
struct AirPlayButton: UIViewRepresentable {
    func makeUIView(context: Context) -> AVRoutePickerView { let view = AVRoutePickerView(); view.tintColor = .white; view.activeTintColor = .systemRed; view.prioritizesVideoDevices = true; return view }
    func updateUIView(_ view: AVRoutePickerView, context: Context) {}
}
