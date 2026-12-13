import Foundation
import NuvioEngine

/// Wraps the bundled Nuvio torrent engine and turns an `infoHash` into a local
/// HTTP stream that the player can open. One engine per app, torrents cached.
@MainActor
final class TorrentStreamer: ObservableObject {
    static let shared = TorrentStreamer()

    @Published private(set) var activeHash: String?
    @Published private(set) var downloadRate: Int = 0
    @Published private(set) var peers: Int = 0

    private var engine: NuvioEngine?
    private var engineTask: Task<NuvioEngine, Error>?
    private var streams: [String: NuvioStream] = [:]
    private var inFlight: [String: (id: UUID, task: Task<URL, Error>)] = [:]
    private var statsTask: Task<Void, Never>?

    private static let trackers = [
        "https://tracker.opentrackr.org:443/announce",
        "https://open.demonii.com:443/announce",
        "https://tracker.torrent.eu.org:443/announce",
        "https://exodus.desync.com:6969/announce",
        "udp://tracker.opentrackr.org:1337/announce",
        "udp://open.stealth.si:80/announce",
        "udp://tracker.torrent.eu.org:451/announce"
    ]

    private init() {}

    func stream(for source: StreamSource) async throws -> URL {
        guard let hash = source.infoHash?.lowercased(), hash.range(of: "^[a-f0-9]{40}$", options: .regularExpression) != nil else {
            throw TorrentError.invalidHash
        }
        let key = [hash, String(source.fileIdx ?? -1)] + source.suppliedTrackers.sorted()
        let cacheKey = key.joined(separator: "|")
        if let cached = streams[cacheKey] { return cached.url }
        if let existing = inFlight[cacheKey] { return try await existing.task.value }

        let requestID = UUID()
        let task = Task<URL, Error> { [weak self] in
            guard let self else { throw TorrentError.unavailable }
            let engine = try await self.loadEngine()
            self.activeHash = hash
            self.startStats(engine)

            let magnet = buildMagnet(hash: hash, name: source.displayName, trackers: source.suppliedTrackers)
            let torrentID: String
            do {
                torrentID = try await engine.addMagnet(magnet)
            } catch {
                throw TorrentError.metadata
            }

            let files = (try? await engine.files(for: torrentID)) ?? []
            let index = chooseFile(source: source, files: files)
            guard let index else { throw TorrentError.noVideoFile }

            let stream = try await engine.prepareStream(torrentID: torrentID, fileIndex: index)
            try Task.checkCancellation()
            self.streams[cacheKey] = stream
            return stream.url
        }
        inFlight[cacheKey] = (requestID, task)
        defer {
            if inFlight[cacheKey]?.id == requestID { inFlight[cacheKey] = nil }
        }
        return try await task.value
    }

    private func loadEngine() async throws -> NuvioEngine {
        if let engine { return engine }
        if let engineTask { return try await engineTask.value }
        let task = Task<NuvioEngine, Error> {
            let base = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask)[0]
                .appendingPathComponent("arc-playback", isDirectory: true)
            let data = base.appendingPathComponent("data", isDirectory: true)
            let cache = base.appendingPathComponent("cache", isDirectory: true)
            try? FileManager.default.createDirectory(at: data, withIntermediateDirectories: true)
            try? FileManager.default.createDirectory(at: cache, withIntermediateDirectories: true)
            let configuration = NuvioEngineConfiguration(
                dataDirectory: data,
                cacheDirectory: cache,
                memoryCacheCapacityBytes: 96 * 1024 * 1024,
                diskCacheCapacityBytes: 3 * 1024 * 1024 * 1024,
                torrentProfile: .fast,
                storageMode: .disk,
                memoryStorageCapacityBytes: 256 * 1024 * 1024,
                listenPort: 0,
                uploadMode: .limited(bytesPerSecond: 512 * 1024),
                streamInactivityTimeoutMilliseconds: 45_000,
                warmTorrentTimeoutMilliseconds: 90_000
            )
            return try await NuvioEngine.create(configuration: configuration)
        }
        engineTask = task
        do {
            let value = try await task.value
            engine = value
            return value
        } catch {
            engineTask = nil
            throw TorrentError.engine
        }
    }

    private func chooseFile(source: StreamSource, files: [NuvioTorrentFile]) -> UInt32? {
        let video = files.filter { file in
            let ext = (file.path as NSString).pathExtension.lowercased()
            return ["mp4", "mkv", "avi", "webm", "mov", "m4v", "ts", "mpg", "mpeg"].contains(ext)
        }
        if let index = source.fileIdx, let fileIndex = UInt32(exactly: index) {
            return video.first { $0.index == fileIndex }?.index
        }
        return video.max(by: { $0.size < $1.size })?.index
    }

    private func buildMagnet(hash: String, name: String, trackers: [String]) -> String {
        var components = URLComponents()
        components.scheme = "magnet"
        var items = [URLQueryItem(name: "xt", value: "urn:btih:" + hash)]
        let clean = name.replacingOccurrences(of: "\n", with: " ").prefix(120)
        if !clean.isEmpty { items.append(URLQueryItem(name: "dn", value: String(clean))) }
        var seen = Set<String>()
        items += (trackers + Self.trackers).filter { seen.insert($0).inserted }.map { URLQueryItem(name: "tr", value: $0) }
        components.queryItems = items
        return components.string ?? "magnet:?xt=urn:btih:\(hash)"
    }

    private func startStats(_ engine: NuvioEngine) {
        guard statsTask == nil else { return }
        statsTask = Task { [weak self] in
            guard let stream = try? await engine.statsStream() else { return }
            for await stats in stream {
                guard let self else { return }
                self.downloadRate = Int(stats.downloadRateBytesPerSecond)
                self.peers = Int(stats.connectedPeers)
            }
        }
    }

    func stop() {
        statsTask?.cancel(); statsTask = nil
        for request in inFlight.values { request.task.cancel() }
        streams.removeAll(); inFlight.removeAll()
        activeHash = nil
    }
}

enum TorrentError: LocalizedError {
    case invalidHash, unavailable, engine, metadata, noVideoFile

    var errorDescription: String? {
        switch self {
        case .invalidHash: return "Esta fonte não tem um identificador de torrent válido."
        case .unavailable: return "O motor de torrents não está disponível."
        case .engine: return "Não foi possível iniciar o motor de torrents."
        case .metadata: return "Não foi possível obter os dados do torrent. A tentar outra fonte."
        case .noVideoFile: return "O torrent não tem nenhum ficheiro de vídeo."
        }
    }
}
