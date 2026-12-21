import Foundation

/// Optional TMDB enrichment. Playback identifiers and addon metadata remain authoritative.
enum TMDBCredits {
    struct Credit: Decodable, Identifiable {
        let id: Int
        let name: String
        let character: String?
        let profile_path: String?
        var imageURL: URL? {
            guard let path = profile_path else { return nil }
            return URL(string: "https://image.tmdb.org/t/p/w185" + path)
        }
    }
    private struct Match: Decodable { let id: Int }
    private struct FindResponse: Decodable {
        let movie_results: [Match]?
        let tv_results: [Match]?
    }
    private struct CreditsResponse: Decodable { let cast: [Credit] }
    private struct RecommendationsResponse: Decodable { let results: [TMDBMetadata.Entry] }

    static func fetch(for media: MetaPreview, token: String) async -> [Credit] {
        let kind = media.isSeries ? "tv" : "movie"
        guard let id = await resolveID(media, token: token) else { return [] }
        let response: CreditsResponse? = await request("/3/\(kind)/\(id)/credits", token: token,
              query: [URLQueryItem(name: "language", value: "pt-PT")])
        return response?.cast ?? []
    }

    static func recommendations(for media: MetaPreview, token: String) async -> [MetaPreview] {
        let kind = media.isSeries ? "tv" : "movie"
        guard let id = await resolveID(media, token: token) else { return [] }
        let response: RecommendationsResponse? = await request("/3/\(kind)/\(id)/recommendations", token: token,
              query: [URLQueryItem(name: "language", value: "pt-PT")])
        return response?.results.compactMap { $0.media(fallbackKind: kind) }.filter { $0.id != media.id } ?? []
    }

    private static func resolveID(_ media: MetaPreview, token: String) async -> Int? {
        guard !token.isEmpty else { return nil }
        let parts = media.id.split(separator: ":")
        if parts.count == 3, parts[0] == "tmdb", let direct = Int(parts[2]) {
            return direct
        }
        guard let imdb = media.imdbID,
              let lookup: FindResponse = await request("/3/find/\(imdb)", token: token,
              query: [URLQueryItem(name: "external_source", value: "imdb_id")]) else { return nil }
        return (media.isSeries ? lookup.tv_results : lookup.movie_results)?.first?.id
    }

    private static func request<T: Decodable>(_ path: String, token: String, query: [URLQueryItem]) async -> T? {
        var components = URLComponents()
        components.scheme = "https"
        components.host = "api.themoviedb.org"
        components.path = path
        components.queryItems = query
        if !token.contains(".") { components.queryItems?.append(URLQueryItem(name: "api_key", value: token)) }
        guard let url = components.url else { return nil }
        var request = URLRequest(url: url, timeoutInterval: 5)
        if token.contains(".") { request.setValue("Bearer " + token, forHTTPHeaderField: "Authorization") }
        do {
            let (data, response) = try await AddonClient.session.data(for: request)
            guard !Task.isCancelled, (response as? HTTPURLResponse)?.statusCode == 200 else { return nil }
            return try JSONDecoder().decode(T.self, from: data)
        } catch { return nil }
    }
}
