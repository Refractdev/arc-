import Foundation

enum TMDBMetadata {
    static let credential = "tmdb.read-token"
    static let genres: [Int: String] = [28: "Action", 12: "Adventure", 16: "Animation", 35: "Comedy", 80: "Crime", 99: "Documentary", 18: "Drama", 10751: "Family", 14: "Fantasy", 27: "Horror", 9648: "Mystery", 10749: "Romance", 878: "Science Fiction", 53: "Thriller", 10759: "Action & Adventure", 10765: "Sci-Fi & Fantasy"]

    static var token: String {
        let stored = SecureStore.read(credential)
        if !stored.isEmpty { return stored }
        return Bundle.main.object(forInfoDictionaryKey: "TMDB_API_KEY") as? String ?? ""
    }

    private static func data(path: String, token: String, query: [URLQueryItem] = []) async -> Data? {
        guard !token.isEmpty else { return nil }
        var parts = URLComponents()
        parts.scheme = "https"; parts.host = "api.themoviedb.org"; parts.path = "/3/" + path
        parts.queryItems = [URLQueryItem(name: "language", value: "pt-PT")] + query
        if !token.contains(".") { parts.queryItems?.append(URLQueryItem(name: "api_key", value: token)) }
        guard let url = parts.url else { return nil }
        var request = URLRequest(url: url); request.timeoutInterval = 7
        if token.contains(".") { request.setValue("Bearer " + token, forHTTPHeaderField: "Authorization") }
        guard let (data, response) = try? await AddonClient.session.data(for: request),
              let http = response as? HTTPURLResponse, (200..<300).contains(http.statusCode) else { return nil }
        return data
    }

    private struct ExternalIDs: Decodable { let imdb_id: String? }
    static func externalIMDb(_ media: MetaPreview) async -> String? {
        if let imdb = media.imdbID { return imdb }
        let parts = media.id.split(separator: ":")
        guard parts.count >= 3, parts[0] == "tmdb", Int(parts[2]) != nil else { return nil }
        let kind = media.isSeries ? "tv" : "movie"
        guard let bytes = await data(path: "\(kind)/\(parts[2])/external_ids", token: token),
              let result = try? JSONDecoder().decode(ExternalIDs.self, from: bytes) else { return nil }
        return result.imdb_id
    }

    static func catalog(page: Int) async -> [MetaPreview] {
        let value = token
        guard let bytes = await data(path: "trending/all/week", token: value,
                                     query: [URLQueryItem(name: "page", value: String(max(1, page)))]) else { return [] }
        return (try? JSONDecoder().decode(Response.self, from: bytes).results.compactMap(\.media)) ?? []
    }

    private struct Detail: Decodable {
        struct Genre: Decodable { let name: String }
        struct Season: Decodable { let season_number: Int }
        struct Credits: Decodable { struct Person: Decodable { let name: String }; let cast: [Person]? }
        let overview: String?; let poster_path: String?; let backdrop_path: String?
        let genres: [Genre]?; let runtime: Int?; let credits: Credits?; let seasons: [Season]?
    }
    private struct SeasonDetail: Decodable {
        struct Item: Decodable { let episode_number: Int; let name: String?; let overview: String?; let still_path: String?; let air_date: String?; let runtime: Int? }
        let episodes: [Item]
    }
    static func detail(_ media: MetaPreview) async -> MetaPreview? {
        let parts = media.id.split(separator: ":")
        guard parts.count == 3, parts[0] == "tmdb", Int(parts[2]) != nil else { return nil }
        let id = String(parts[2]), kind = media.isSeries ? "tv" : "movie", value = token
        guard let bytes = await data(path: "\(kind)/\(id)", token: value, query: [URLQueryItem(name: "append_to_response", value: "credits")]),
              let detail = try? JSONDecoder().decode(Detail.self, from: bytes) else { return nil }
        var result = media
        result.description = detail.overview ?? result.description
        result.poster = detail.poster_path.map { "https://image.tmdb.org/t/p/original" + $0 } ?? result.poster
        result.background = detail.backdrop_path.map { "https://image.tmdb.org/t/p/w1280" + $0 } ?? result.background
        result.genres = detail.genres?.map(\.name) ?? result.genres
        result.cast = detail.credits?.cast?.map(\.name)
        if let runtime = detail.runtime { result.runtime = "\(runtime) min" }
        if media.isSeries, let seasons = detail.seasons {
            result.videos = await withTaskGroup(of: [Episode].self) { group in
                for season in seasons where season.season_number > 0 {
                    group.addTask {
                        guard let bytes = await data(path: "tv/\(id)/season/\(season.season_number)", token: value),
                              let data = try? JSONDecoder().decode(SeasonDetail.self, from: bytes) else { return [] }
                        return data.episodes.map { entry in
                            var episode = Episode(id: "\(media.id):\(season.season_number):\(entry.episode_number)", title: entry.name, season: season.season_number, episode: entry.episode_number)
                            episode.overview = entry.overview; episode.released = entry.air_date; episode.runtime = entry.runtime
                            episode.thumbnail = entry.still_path.map { "https://image.tmdb.org/t/p/w780" + $0 }
                            return episode
                        }
                    }
                }
                var all: [Episode] = []
                for await batch in group { all += batch }
                return all.sorted { ($0.season ?? 0, $0.episode ?? 0) < ($1.season ?? 0, $1.episode ?? 0) }
            }
        }
        return result
    }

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
        let genre_ids: [Int]?
        let vote_average: Double?

        var media: MetaPreview? { media(fallbackKind: nil) }

        func media(fallbackKind: String?) -> MetaPreview? {
            guard let title = title ?? name, let kind = media_type ?? fallbackKind, ["movie", "tv"].contains(kind) else { return nil }
            var item = MetaPreview(id: "tmdb:\(kind == "tv" ? "series" : "movie"):\(id)", type: kind == "tv" ? "series" : "movie", name: title)
            item.originalTitle = original_title ?? original_name
            item.originalLanguage = original_language
            item.released = release_date ?? first_air_date
            item.year = item.released.map { String($0.prefix(4)) }
            item.genres = genre_ids?.compactMap { TMDBMetadata.genres[$0] }
            item.imdbRating = vote_average.flatMap { $0 > 0 ? String(format: "%.1f", $0) : nil }
            item.popularity = popularity
            item.poster = poster_path.map { "https://image.tmdb.org/t/p/original" + $0 }
            item.background = backdrop_path.map { "https://image.tmdb.org/t/p/w1280" + $0 }
            item.description = overview
            return item
        }
    }

    private struct Response: Decodable { let results: [Entry] }

    static func fetch(token: String, query: String? = nil) async -> [MetaPreview] {
        guard !token.isEmpty else { return [] }
        async let portuguese = request(token: token, query: query, language: "pt-PT")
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
