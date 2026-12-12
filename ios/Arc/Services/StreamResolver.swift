import Foundation

enum PlaybackKind: Int, Comparable {
    case unavailable = 0
    case torrent = 1
    case vlc = 2
    case native = 3

    static func < (lhs: PlaybackKind, rhs: PlaybackKind) -> Bool { lhs.rawValue < rhs.rawValue }
}

extension StreamSource {
    var directURL: URL? {
        guard let url, let value = URL(string: url), ["http", "https"].contains(value.scheme?.lowercased() ?? ""), value.host != nil else { return nil }
        return value
    }

    var pathExtensionHint: String {
        if let url, let ext = URL(string: url)?.pathExtension.lowercased(), !ext.isEmpty { return ext }
        let text = [title, description, name].compactMap { $0 }.joined(separator: " ")
        let candidates = ["mkv", "mp4", "avi", "webm", "mov", "m4v", "ts", "m3u8"]
        return candidates.first { text.localizedCaseInsensitiveContains("." + $0) } ?? ""
    }

    var qualityLabel: String {
        let text = [title, description, name].compactMap { $0 }.joined(separator: " ").uppercased()
        if text.contains("2160") || text.contains("4K") { return "4K" }
        if text.contains("1080") { return "1080p" }
        if text.contains("720") { return "720p" }
        if text.contains("480") { return "480p" }
        return "Auto"
    }

    var isHLS: Bool {
        pathExtensionHint == "m3u8" || (url ?? "").localizedCaseInsensitiveContains(".m3u8")
    }

    var playbackKind: PlaybackKind {
        if directURL != nil {
            if isHLS || ["mp4", "m4v", "mov"].contains(pathExtensionHint) { return .native }
            return .vlc
        }
        if let infoHash, !infoHash.isEmpty { return .torrent }
        return .unavailable
    }
}

/// Ranks every source returned by the addons. The user never sees this list:
/// the player takes the first entry, and only falls back when it fails.
enum StreamResolver {
    static let providerOrder = ["cotonet", "fenix", "torrentio"]

    static func rank(_ sources: [StreamSource], preferences: Preferences) -> [StreamSource] {
        var seen = Set<String>()
        let unique = sources.filter { source in
            let torrentKey = source.infoHash?.lowercased().appending(":\(source.fileIdx ?? -1)")
            let key = source.directURL?.absoluteString ?? torrentKey ?? source.id
            return seen.insert(key).inserted
        }

        return unique.sorted { lhs, rhs in
            if lhs.playbackKind != rhs.playbackKind { return lhs.playbackKind > rhs.playbackKind }

            let preferredLanguage = preferences.audioLanguage
            if preferredLanguage != "all" {
                let leftLanguage = languageScore(lhs, preferred: preferredLanguage)
                let rightLanguage = languageScore(rhs, preferred: preferredLanguage)
                if leftLanguage != rightLanguage { return leftLanguage > rightLanguage }
            }

            if preferences.defaultQuality != "Auto" {
                let lq = lhs.qualityLabel == preferences.defaultQuality ? 1 : 0
                let rq = rhs.qualityLabel == preferences.defaultQuality ? 1 : 0
                if lq != rq { return lq > rq }
            }

            if lhs.playbackKind == .torrent, lhs.seeders != rhs.seeders {
                return (lhs.seeders ?? 0) > (rhs.seeders ?? 0)
            }

            let lp = providerWeight(lhs), rp = providerWeight(rhs)
            if lp != rp { return lp < rp }

            let lQuality = qualityWeight(lhs.qualityLabel), rQuality = qualityWeight(rhs.qualityLabel)
            if lQuality != rQuality { return lQuality > rQuality }

            return (lhs.displayName.count < rhs.displayName.count)
        }
    }

    private static func languageScore(_ source: StreamSource, preferred: String) -> Int {
        let text = [source.title, source.description, source.name].compactMap { $0 }.joined(separator: " ").lowercased()
        switch preferred {
        case "pt": return ["portugu", "dublado", "dubbed", "pt-br", "pob"].contains { text.contains($0) } ? 1 : 0
        case "en": return ["english", "eng", "en-us"].contains { text.contains($0) } ? 1 : 0
        case "es": return ["español", "spanish", "castellano"].contains { text.contains($0) } ? 1 : 0
        default: return text.contains(preferred.lowercased()) ? 1 : 0
        }
    }

    private static func providerWeight(_ source: StreamSource) -> Int {
        let name = (source.addonName ?? "").lowercased()
        if let index = providerOrder.firstIndex(where: { name.contains($0) }) { return index }
        return providerOrder.count
    }

    private static func qualityWeight(_ value: String) -> Int {
        switch value {
        case "4K": 4
        case "1080p": 3
        case "720p": 2
        case "480p": 1
        default: 0
        }
    }
}

extension String {
    /// Normalises two- and three-letter language codes used by subtitle addons.
    var subtitleLanguageCode: String {
        let value = lowercased().trimmingCharacters(in: .whitespacesAndNewlines)
        let map: [String: String] = [
            "por": "pt", "pt-br": "pt", "pob": "pt", "pb": "pt",
            "eng": "en", "spa": "es", "fre": "fr", "fra": "fr",
            "ger": "de", "deu": "de", "ita": "it", "jpn": "ja",
            "kor": "ko", "chi": "zh", "zho": "zh", "rus": "ru",
            "ara": "ar", "hin": "hi", "tur": "tr", "pol": "pl",
            "nld": "nl", "dut": "nl", "swe": "sv", "dan": "da",
            "nor": "no", "fin": "fi", "cze": "cs", "ces": "cs",
            "gre": "el", "ell": "el", "heb": "he", "ukr": "uk",
            "ron": "ro", "rum": "ro", "hun": "hu", "ind": "id",
            "tha": "th", "vie": "vi"
        ]
        let base = value.split(separator: "-").first.map(String.init) ?? value
        return map[value] ?? map[base] ?? base
    }

    /// Human readable language for a subtitle track, e.g. "por" -> "Português".
    var subtitleLanguageName: String {
        let code = subtitleLanguageCode
        let name = Locale(identifier: "pt").localizedString(forLanguageCode: code) ?? code
        return name.prefix(1).uppercased() + name.dropFirst()
    }
}
