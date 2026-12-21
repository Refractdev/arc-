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
        let candidates = ["mkv", "mp4", "avi", "webm", "mov", "m4v", "ts", "m3u8"]
        if let filename = behaviorHints?.filename {
            let ext = (filename as NSString).pathExtension.lowercased()
            if candidates.contains(ext) { return ext }
        }
        if let ext = directURL?.pathExtension.lowercased(), candidates.contains(ext) { return ext }
        let text = [title, description, name].compactMap { $0 }.joined(separator: " ")
        return candidates.first { text.localizedCaseInsensitiveContains("." + $0) } ?? ""
    }

    var requiresProxy: Bool {
        guard let headers = behaviorHints?.proxyHeaders else { return false }
        return !(headers.request ?? [:]).isEmpty || !(headers.response ?? [:]).isEmpty
    }

    var externalPage: URL? {
        guard let externalUrl, let url = URL(string: externalUrl), url.scheme == "https", url.host != nil,
              url.user == nil, url.password == nil else { return nil }
        return url
    }

    func playbackURL(streamingServer: String) -> URL? {
        guard let directURL else { return nil }
        guard requiresProxy, let headers = behaviorHints?.proxyHeaders else { return directURL }
        guard let server = URL(string: streamingServer),
              ["http", "https"].contains(server.scheme ?? ""), server.host != nil,
              server.user == nil, server.password == nil,
              let target = URLComponents(url: directURL, resolvingAgainstBaseURL: false),
              let host = target.host, let scheme = target.scheme,
              target.user == nil, target.password == nil else { return nil }

        var origin = URLComponents()
        origin.scheme = scheme
        origin.host = host
        origin.port = target.port
        guard let originURL = origin.url else { return nil }
        var query = [URLQueryItem(name: "d", value: originURL.absoluteString)]
        for (parameter, values) in [("h", headers.request ?? [:]), ("r", headers.response ?? [:])] {
            for name in values.keys.sorted() {
                guard let value = values[name], !name.isEmpty, !name.contains(":"),
                      !name.contains(where: \.isNewline), !value.contains(where: \.isNewline) else { return nil }
                query.append(URLQueryItem(name: parameter, value: "\(name):\(value)"))
            }
        }
        let formCharacters = CharacterSet(charactersIn: "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._*")
        let fields = query.compactMap { field -> String? in
            guard let value = field.value?.addingPercentEncoding(withAllowedCharacters: formCharacters) else { return nil }
            return field.name + "=" + value
        }
        guard fields.count == query.count,
              var result = URLComponents(url: server.appendingPathComponent("proxy"), resolvingAgainstBaseURL: false) else { return nil }
        let path = target.percentEncodedPath.isEmpty ? "/" : target.percentEncodedPath
        result.percentEncodedPath += "/" + fields.joined(separator: "&") + path
        result.percentEncodedQuery = target.percentEncodedQuery
        return result.url
    }

    var suppliedTrackers: [String] {
        let declared = (sources ?? []).compactMap { source in
            source.hasPrefix("tracker:") ? String(source.dropFirst("tracker:".count)) : nil
        }
        return (declared + (announce ?? [])).compactMap { tracker in
            guard let url = URL(string: tracker), ["https", "http", "udp"].contains(url.scheme ?? ""),
                  url.host != nil else { return nil }
            return tracker
        }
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
    static func merge(_ batches: [[StreamSource]]) -> [StreamSource] {
        var seen = Set<String>()
        return batches.flatMap { $0 }.filter { seen.insert($0.id).inserted }
    }
    private enum SourceKey: Hashable {
        case direct(URL, StreamSource.BehaviorHints.ProxyHeaders?)
        case torrent(String, Int?, [String])
        case other(String)
    }

    static let providerOrder = ["cotonet", "fênix", "fenix", "kydra", "torrentio"]

    static func rank(_ sources: [StreamSource], preferences: Preferences) -> [StreamSource] {
        var seen = Set<SourceKey>()
        let unique = sources.filter { source in
            let key: SourceKey
            if let url = source.directURL {
                key = .direct(url, source.behaviorHints?.proxyHeaders)
            } else if let hash = source.infoHash {
                key = .torrent(hash.lowercased(), source.fileIdx, source.suppliedTrackers.sorted())
            } else {
                key = .other(source.id)
            }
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
