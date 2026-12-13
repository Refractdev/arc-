import Foundation

enum AddonError: LocalizedError {
    case invalidURL, badStatus(Int), unavailable
    var errorDescription: String? {
        switch self {
        case .invalidURL: return "Usa um endereço HTTPS de manifest.json válido."
        case .badStatus(let code): return "O addon respondeu com o código \(code)."
        case .unavailable: return "Não foi possível carregar este conteúdo. Tenta novamente."
        }
    }
}
struct AddonClient: Sendable {
    let transportURL: URL
    static let session: URLSession = {
        let c = URLSessionConfiguration.default
        c.timeoutIntervalForRequest = 10; c.timeoutIntervalForResource = 18
        c.urlCache = URLCache(memoryCapacity: 20_000_000, diskCapacity: 100_000_000)
        return URLSession(configuration: c)
    }()
    static func normalizedURL(_ raw: String) throws -> URL {
        let normalized = raw.trimmingCharacters(in: .whitespacesAndNewlines).replacingOccurrences(of: "stremio://", with: "https://")
        guard let url = URL(string: normalized), url.scheme == "https", url.host != nil, url.user == nil, url.password == nil else { throw AddonError.invalidURL }
        return url.lastPathComponent == "manifest.json" ? url : url.appendingPathComponent("manifest.json")
    }
    func fetchManifest() async throws -> AddonManifest { try await fetch(AddonManifest.self, url: transportURL) }
    func resourceURL(_ components: [String], extra: [String: String] = [:]) throws -> URL {
        let allowed = CharacterSet.alphanumerics.union(CharacterSet(charactersIn: "-._~:"))
        var segments = components.map { $0.addingPercentEncoding(withAllowedCharacters: allowed) ?? "" }
        if !extra.isEmpty {
            segments.append(extra.keys.sorted().map { key in
                let value = (extra[key] ?? "").addingPercentEncoding(withAllowedCharacters: .alphanumerics) ?? ""
                return "\(key)=\(value)"
            }.joined(separator: "&"))
        }
        guard var base = URLComponents(url: transportURL, resolvingAgainstBaseURL: false),
              let slash = base.percentEncodedPath.lastIndex(of: "/") else { throw AddonError.invalidURL }
        base.percentEncodedPath = String(base.percentEncodedPath[...slash]) + segments.joined(separator: "/") + ".json"
        guard let url = base.url else { throw AddonError.invalidURL }
        return url
    }
    func catalog(type: String, id: String, extra: [String: String] = [:]) async throws -> [MetaPreview] {
        let items = try await catalogPage(type: type, id: id, extra: extra)
        var seen = Set<String>()
        return items.filter { seen.insert($0.key).inserted }
    }
    func catalogPage(type: String, id: String, extra: [String: String] = [:]) async throws -> [MetaPreview] {
        try await fetch(CatalogResponse.self, url: resourceURL(["catalog", type, id], extra: extra)).metas
    }
    func meta(type: String, id: String) async throws -> MetaPreview {
        try await fetch(MetaResponse.self, url: resourceURL(["meta", type, id])).meta
    }
    func streams(type: String, id: String, reload: Bool = false) async throws -> [StreamSource] {
        try await fetch(StreamsResponse.self, url: resourceURL(["stream", type, id]), reload: reload).streams
    }
    func subtitles(type: String, id: String, extra: [String: String] = [:]) async throws -> [SubtitleSource] {
        try await fetch(SubtitlesResponse.self, url: resourceURL(["subtitles", type, id], extra: extra)).subtitles
    }
    private func fetch<T: Decodable>(_ type: T.Type, url: URL, reload: Bool = false) async throws -> T {
        var request = URLRequest(url: url); request.setValue("application/json", forHTTPHeaderField: "Accept")
        if reload { request.cachePolicy = .reloadIgnoringLocalCacheData }
        let (data, response) = try await Self.session.data(for: request)
        guard let http = response as? HTTPURLResponse, (200..<300).contains(http.statusCode) else { throw AddonError.badStatus((response as? HTTPURLResponse)?.statusCode ?? 0) }
        return try JSONDecoder().decode(type, from: data)
    }
}
