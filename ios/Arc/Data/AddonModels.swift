import Foundation

struct ResourceEntry: Codable, Hashable {
    var name: String
    var types: [String]?
    var idPrefixes: [String]?
    init(from decoder: Decoder) throws {
        if let value = try? decoder.singleValueContainer().decode(String.self) { name = value }
        else {
            let fields = try decoder.container(keyedBy: Keys.self)
            name = try fields.decode(String.self, forKey: .name)
            types = try fields.decodeIfPresent([String].self, forKey: .types)
            idPrefixes = try fields.decodeIfPresent([String].self, forKey: .idPrefixes)
        }
    }
    enum Keys: String, CodingKey { case name, types, idPrefixes }
    func encode(to encoder: Encoder) throws {
        var c = encoder.container(keyedBy: Keys.self)
        try c.encode(name, forKey: .name)
        try c.encodeIfPresent(types, forKey: .types)
        try c.encodeIfPresent(idPrefixes, forKey: .idPrefixes)
    }
}

private struct DecodableRow<Value: Decodable>: Decodable {
    let value: Value?
    init(from decoder: Decoder) throws { value = try? Value(from: decoder) }
}

struct AddonManifest: Codable, Identifiable {
    let id: String
    let name: String
    var version: String = ""
    var description: String?
    var logo: String?
    var resources: [ResourceEntry] = []
    var types: [String] = []
    var catalogs: [AddonCatalog] = []
    var idPrefixes: [String]?
    enum CodingKeys: String, CodingKey { case id, name, version, description, logo, resources, types, catalogs, idPrefixes }
    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        id = try c.decode(String.self, forKey: .id); name = try c.decode(String.self, forKey: .name)
        version = (try? c.decode(String.self, forKey: .version)) ?? ""
        description = try? c.decode(String.self, forKey: .description); logo = try? c.decode(String.self, forKey: .logo)
        resources = (try? c.decode([DecodableRow<ResourceEntry>].self, forKey: .resources).compactMap(\.value)) ?? []
        types = (try? c.decode([String].self, forKey: .types)) ?? []
        catalogs = (try? c.decode([DecodableRow<AddonCatalog>].self, forKey: .catalogs).compactMap(\.value)) ?? []
        idPrefixes = try? c.decode([String].self, forKey: .idPrefixes)
    }
}
struct CatalogExtra: Codable, Hashable {
    var name: String
    var isRequired: Bool?
    var options: [String]?
}
struct AddonCatalog: Codable, Identifiable, Hashable {
    var type: String
    var id: String
    var name: String?
    var extraSupported: [String]?
    var extra: [CatalogExtra]?
    var displayName: String { name ?? id }
    var supportsSearch: Bool { extraSupported?.contains("search") == true || extra?.contains { $0.name == "search" } == true }
    var genres: [String] { extra?.first { $0.name == "genre" }?.options ?? [] }
    var requiresSearch: Bool { extra?.contains { $0.name == "search" && $0.isRequired == true } == true }
    var supportsSkip: Bool { extraSupported?.contains("skip") == true || extra?.contains { $0.name == "skip" } == true }
    var requiresInput: Bool { extra?.contains { $0.isRequired == true } == true }
}
struct Episode: Codable, Identifiable, Hashable {
    var id: String
    var title: String?
    var season: Int?
    var episode: Int?
    var overview: String?
    var thumbnail: String?
    var released: String?
    var runtime: Int?

    enum CodingKeys: String, CodingKey {
        case id, title, season, episode, overview, thumbnail, released, runtime
    }

    enum AliasKeys: String, CodingKey { case name, number, description }

    init(id: String, title: String?, season: Int, episode: Int) {
        self.id = id
        self.title = title
        self.season = season
        self.episode = episode
    }

    init(from decoder: Decoder) throws {
        let fields = try decoder.container(keyedBy: CodingKeys.self)
        let aliases = try decoder.container(keyedBy: AliasKeys.self)
        id = try fields.decode(String.self, forKey: .id)
        title = (try? fields.decode(String.self, forKey: .title)) ?? (try? aliases.decode(String.self, forKey: .name))
        season = try? fields.decode(Int.self, forKey: .season)
        episode = (try? fields.decode(Int.self, forKey: .episode)) ?? (try? aliases.decode(Int.self, forKey: .number))
        overview = (try? fields.decode(String.self, forKey: .overview)) ?? (try? aliases.decode(String.self, forKey: .description))
        thumbnail = try? fields.decode(String.self, forKey: .thumbnail)
        released = try? fields.decode(String.self, forKey: .released)
        runtime = try? fields.decode(Int.self, forKey: .runtime)
    }
}
struct Trailer: Codable, Hashable { var source: String; var type: String? }
struct MetaPreview: Codable, Identifiable, Hashable {
    var id: String
    var type: String
    var name: String
    var poster: String?
    var background: String?
    var logo: String?
    var year: String?
    var imdbRating: String?
    var description: String?
    var runtime: String?
    var genres: [String]?
    var cast: [String]?
    var director: [String]?
    var videos: [Episode]?
    var trailers: [Trailer]?
    var originalTitle: String?
    var alternateTitles: [String]?
    var originalLanguage: String?
    var released: String?
    var popularity: Double?
    var key: String { "\(type):\(id)" }
    var imdbID: String? {
        let candidate = id.hasPrefix("cotonet:") ? String(id.dropFirst("cotonet:".count)) : id
        guard candidate.hasPrefix("tt"), candidate.count > 2,
              candidate.dropFirst(2).allSatisfy(\.isNumber) else { return nil }
        return candidate
    }
    var posterURL: URL? { poster.flatMap(URL.init(string:)) }
    /// Wide artwork only. Never a vertical poster, which would be cropped.
    var backdropURL: URL? { background.flatMap(URL.init(string:)) }
    var logoURL: URL? { logo.flatMap(URL.init(string:)) }
    var isSeries: Bool { type == "series" || type == "anime" || (videos ?? []).contains { ($0.season ?? 0) > 0 } }
    var subtitle: String { [year, runtime, imdbRating.map { "★ \($0)" }].compactMap { $0 }.joined(separator: " · ") }
    init(id: String, type: String, name: String, poster: String? = nil, background: String? = nil, year: String? = nil, rating: String? = nil) {
        self.id = id; self.type = type; self.name = name; self.poster = poster; self.background = background; self.year = year; self.imdbRating = rating
    }
    enum CodingKeys: String, CodingKey {
        case id, type, name, poster, background, logo, year, releaseInfo, imdbRating, description, runtime, genres, cast, director, videos, trailers
        case originalTitle, alternateTitles, originalLanguage, released, popularity
    }
    enum MetadataAliases: String, CodingKey {
        case originalTitle = "original_title", originalName = "original_name", originalLanguage = "original_language"
        case releaseDate = "release_date", firstAirDate = "first_air_date", aliases, language
    }
    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        func string(_ key: CodingKeys) -> String? {
            if let s = try? c.decode(String.self, forKey: key) { return s }
            if let n = try? c.decode(Double.self, forKey: key) { return n.formatted(.number.grouping(.never)) }
            return nil
        }
        id = try c.decode(String.self, forKey: .id); type = try c.decode(String.self, forKey: .type); name = try c.decode(String.self, forKey: .name)
        poster = string(.poster); background = string(.background); logo = string(.logo)
        year = string(.year) ?? string(.releaseInfo); imdbRating = string(.imdbRating)
        description = string(.description); runtime = string(.runtime)
        genres = try? c.decode([String].self, forKey: .genres); cast = try? c.decode([String].self, forKey: .cast)
        director = try? c.decode([String].self, forKey: .director); videos = try? c.decode([Episode].self, forKey: .videos)
        trailers = try? c.decode([Trailer].self, forKey: .trailers)
        let aliases = try decoder.container(keyedBy: MetadataAliases.self)
        originalTitle = string(.originalTitle)
            ?? (try? aliases.decode(String.self, forKey: .originalTitle))
            ?? (try? aliases.decode(String.self, forKey: .originalName))
        originalLanguage = string(.originalLanguage)
            ?? (try? aliases.decode(String.self, forKey: .originalLanguage))
            ?? (try? aliases.decode(String.self, forKey: .language))
        released = string(.released)
            ?? (try? aliases.decode(String.self, forKey: .releaseDate))
            ?? (try? aliases.decode(String.self, forKey: .firstAirDate))
        alternateTitles = (try? c.decode([String].self, forKey: .alternateTitles))
            ?? (try? aliases.decode([String].self, forKey: .aliases))
        let score = (try? c.decode(Double.self, forKey: .popularity))
            ?? (try? c.decode(String.self, forKey: .popularity)).flatMap { Double($0) }
        popularity = score.flatMap { $0.isFinite ? $0 : nil }
    }
    func encode(to encoder: Encoder) throws {
        var c = encoder.container(keyedBy: CodingKeys.self)
        try c.encode(id, forKey: .id); try c.encode(type, forKey: .type); try c.encode(name, forKey: .name)
        try c.encodeIfPresent(poster, forKey: .poster); try c.encodeIfPresent(background, forKey: .background); try c.encodeIfPresent(logo, forKey: .logo)
        try c.encodeIfPresent(year, forKey: .year); try c.encodeIfPresent(imdbRating, forKey: .imdbRating)
        try c.encodeIfPresent(description, forKey: .description); try c.encodeIfPresent(runtime, forKey: .runtime)
        try c.encodeIfPresent(genres, forKey: .genres); try c.encodeIfPresent(cast, forKey: .cast); try c.encodeIfPresent(director, forKey: .director)
        try c.encodeIfPresent(videos, forKey: .videos); try c.encodeIfPresent(trailers, forKey: .trailers)
        try c.encodeIfPresent(originalTitle, forKey: .originalTitle)
        try c.encodeIfPresent(alternateTitles, forKey: .alternateTitles)
        try c.encodeIfPresent(originalLanguage, forKey: .originalLanguage)
        try c.encodeIfPresent(released, forKey: .released)
        try c.encodeIfPresent(popularity, forKey: .popularity)
    }
}
struct CatalogResponse: Decodable { var metas: [MetaPreview] }
struct MetaResponse: Decodable { var meta: MetaPreview }
struct SubtitleSource: Codable, Identifiable, Hashable {
    var id: String
    var lang: String
    var url: String
}
struct StreamSource: Codable, Identifiable, Hashable {
    struct BehaviorHints: Codable, Hashable {
        struct ProxyHeaders: Codable, Hashable {
            var request: [String: String]?
            var response: [String: String]?
        }
        var proxyHeaders: ProxyHeaders?
        var filename: String?
        var bingeGroup: String?
        var notWebReady: Bool?
    }
    var name: String?
    var title: String?
    var description: String?
    var url: String?
    var ytId: String?
    var externalUrl: String?
    var infoHash: String?
    var fileIdx: Int?
    var seeders: Int?
    var size: Int64?
    var subtitles: [SubtitleSource]?
    var addonName: String?
    var behaviorHints: BehaviorHints?
    var sources: [String]?
    var announce: [String]?
    var id: String {
        let base = [addonName, url, externalUrl, ytId, infoHash, fileIdx.map(String.init), name, title].compactMap { $0 }.joined(separator: "|")
        var hash = Hasher()
        hash.combine(behaviorHints?.proxyHeaders)
        hash.combine(suppliedTrackers.sorted())
        return base + "|" + String(hash.finalize())
    }
    var displayName: String { title ?? description ?? name ?? "Fonte" }
    var playableURL: URL? {
        guard let url, let value = URL(string: url), ["http", "https"].contains(value.scheme?.lowercased() ?? ""), !["mkv", "avi", "webm"].contains(value.pathExtension.lowercased()) else { return nil }
        return value
    }
}
struct StreamsResponse: Decodable {
    var streams: [StreamSource]
    init(from decoder: Decoder) throws {
        let container = try decoder.container(keyedBy: Keys.self)
        let rows = try container.decode([DecodableRow<StreamSource>].self, forKey: .streams)
        streams = rows.compactMap(\.value)
        if !rows.isEmpty && streams.isEmpty { throw AddonError.unavailable }
    }
    private enum Keys: String, CodingKey { case streams }
}

struct SubtitlesResponse: Decodable {
    var subtitles: [SubtitleSource]
    init(from decoder: Decoder) throws {
        let container = try decoder.container(keyedBy: Keys.self)
        subtitles = try container.decode([DecodableRow<SubtitleSource>].self, forKey: .subtitles).compactMap(\.value)
    }
    private enum Keys: String, CodingKey { case subtitles }
}
