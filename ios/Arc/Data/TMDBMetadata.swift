import Foundation

enum TMDBMetadata {
    static let credential = "tmdb.read-token"

    struct Entry: Decodable {
        let id: Int
        let media_type: String?
        let title: String?
        let name: String?
        let original_title: String?
        let original_name: String?
        let original_language: String?
        let release_date: String?
        let first_air_date: String?
        let popularity: Double?
        let poster_path: String?
        let backdrop_path: String?
        let overview: String?

        var media: MetaPreview? {
            guard let title = title ?? name, let kind = media_type, ["movie", "tv"].contains(kind) else { return nil }
            var item = MetaPreview(id: String(id), type: kind == "tv" ? "series" : "movie", name: title)
            item.originalTitle = original_title ?? original_name
            item.originalLanguage = original_language
            item.released = release_date ?? first_air_date
            item.popularity = popularity
            item.poster = poster_path.map { "https://image.tmdb.org/t/p/w780" + $0 }
            item.background = backdrop_path.map { "https://image.tmdb.org/t/p/w1280" + $0 }
            item.description = overview
            return item
        }
    }

    private struct Response: Decodable { let results: [Entry] }

    static func fetch(token: String, query: String? = nil) async -> [MetaPreview] {
        guard !token.isEmpty else { return [] }
        async let portuguese = request(token: token, query: query, language: "pt-BR")
        async let english = request(token: token, query: query, language: "en-US")
        let localized = await portuguese
        let original = await english
        return CatalogRanking.unique(localized + original)
    }

    private static func request(token: String, query: String?, language: String) async -> [MetaPreview] {
        await Deadline.race(seconds: 3) {
            var components = URLComponents()
            components.scheme = "https"
            components.host = "api.themoviedb.org"
            components.path = query == nil ? "/3/trending/all/week" : "/3/search/multi"
            components.queryItems = [URLQueryItem(name: "language", value: language)]
            if !token.contains(".") {
                components.queryItems?.append(URLQueryItem(name: "api_key", value: token))
            }
            if let query {
                components.queryItems?.append(URLQueryItem(name: "query", value: query))
                components.queryItems?.append(URLQueryItem(name: "include_adult", value: "false"))
            }
            guard let url = components.url else { return [] }
            var request = URLRequest(url: url)
            if token.contains(".") { request.setValue("Bearer " + token, forHTTPHeaderField: "Authorization") }
            guard let (data, response) = try? await AddonClient.session.data(for: request),
                  (response as? HTTPURLResponse)?.statusCode == 200 else { return [] }
            return (try? JSONDecoder().decode(Response.self, from: data).results.compactMap(\.media)) ?? []
        } ?? []
    }

    static func enrich(_ item: MetaPreview, from metadata: [MetaPreview]) -> MetaPreview {
        let aliases = Set(CatalogRanking.titles(item))
        let year = CatalogRanking.date(item).prefix(4)
        guard !year.isEmpty else { return item }
        let matches = metadata.filter {
            $0.type == item.type && CatalogRanking.date($0).prefix(4) == year
                && !aliases.isDisjoint(with: CatalogRanking.titles($0))
        }
        guard matches.count == 1, let match = matches.first else { return item }
        var enriched = item
        enriched.mergeRankingMetadata(from: match)
        return enriched
    }
}
