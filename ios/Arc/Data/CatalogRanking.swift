import Foundation

enum CatalogRanking {
    static func normalized(_ value: String) -> String {
        value.folding(options: [.caseInsensitive, .diacriticInsensitive, .widthInsensitive], locale: Locale(identifier: "pt"))
            .split { !$0.isLetter && !$0.isNumber }.joined(separator: " ")
    }

    static func titleMatch(_ item: MetaPreview, query: String) -> Int {
        let search = normalized(query)
        guard !search.isEmpty else { return 0 }
        let terms = search.split(separator: " ")
        return titles(item).map { title in
            if title == search { return 3 }
            if title.hasPrefix(search) { return 2 }
            let words = title.split(separator: " ")
            return terms.allSatisfy { term in words.contains { $0 == term } } ? 1 : 0
        }.max() ?? 0
    }

    static func titles(_ item: MetaPreview) -> [String] {
        ([item.name, item.originalTitle].compactMap { $0 } + (item.alternateTitles ?? [])).map(normalized)
    }

    static func date(_ item: MetaPreview) -> String {
        let value = item.released ?? item.year ?? ""
        guard let year = Int(value.prefix(4)), (1870...2200).contains(year) else { return "" }
        return String(value.prefix(10))
    }

    /// Reuse an IMDb ID only when type, year and a full title agree uniquely.
    static func matchingIMDb(_ item: MetaPreview, in candidates: [MetaPreview]) -> String? {
        let year = String(date(item).prefix(4))
        let names = Set(titles(item).filter { !$0.isEmpty })
        guard !year.isEmpty, !names.isEmpty else { return nil }
        let matches = Set(candidates.compactMap { candidate -> String? in
            guard candidate.isSeries == item.isSeries,
                  String(date(candidate).prefix(4)) == year,
                  !names.isDisjoint(with: titles(candidate)) else { return nil }
            return candidate.imdbID
        })
        return matches.count == 1 ? matches.first : nil
    }

    static func earlier(_ lhs: MetaPreview, _ rhs: MetaPreview) -> Bool {
        if lhs.popularity != rhs.popularity { return (lhs.popularity ?? -.infinity) > (rhs.popularity ?? -.infinity) }
        if date(lhs) != date(rhs) { return date(lhs) > date(rhs) }
        return lhs.key < rhs.key
    }

    static func unique(_ items: [MetaPreview]) -> [MetaPreview] {
        var positions: [String: Int] = [:]
        var result: [MetaPreview] = []
        for item in items {
            let key = item.imdbID.map { item.type + ":" + $0 } ?? item.key
            if let index = positions[key] {
                result[index].mergeRankingMetadata(from: item)
            } else {
                positions[key] = result.count
                result.append(item)
            }
        }
        return result
    }
}

extension MetaPreview {
    mutating func mergeRankingMetadata(from other: MetaPreview) {
        alternateTitles = Array(Set((alternateTitles ?? []) + [other.name] + (other.alternateTitles ?? [])))
        originalTitle = originalTitle ?? other.originalTitle
        originalLanguage = originalLanguage ?? other.originalLanguage
        released = released ?? other.released
        popularity = popularity ?? other.popularity
        year = year ?? other.year
        // Preserve the highest-quality artwork when one result is backed by TMDB.
        if let artwork = other.poster, artwork.contains("image.tmdb.org/t/p/") { poster = artwork }
        else { poster = poster ?? other.poster }
        if let artwork = other.background, artwork.contains("image.tmdb.org/t/p/") { background = artwork }
        else { background = background ?? other.background }
        logo = logo ?? other.logo
        genres = genres ?? other.genres
        description = description ?? other.description
    }
}
