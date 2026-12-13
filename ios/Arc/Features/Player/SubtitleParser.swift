import Foundation

struct SubtitleCue: Equatable {
    var start: Double
    var end: Double
    var text: String
}
enum SubtitleParser {
    static func decode(_ data: Data) -> String? {
        if data.starts(with: [0xFF, 0xFE]) || data.starts(with: [0xFE, 0xFF]) {
            return String(data: data, encoding: .utf16)
        }
        return String(data: data, encoding: .utf8)
            ?? String(data: data, encoding: .windowsCP1252)
            ?? String(data: data, encoding: .isoLatin1)
    }
    static func time(_ raw: String) -> Double? {
        let fields = raw.trimmingCharacters(in: .whitespaces).replacingOccurrences(of: ",", with: ".").split(separator: ":", omittingEmptySubsequences: false)
        let chunks = fields.compactMap { Double($0) }
        guard chunks.count == fields.count, (2...3).contains(chunks.count),
              chunks.allSatisfy({ $0.isFinite && $0 >= 0 }) else { return nil }
        return chunks.reduce(0) { $0 * 60 + $1 }
    }
    static func parse(_ source: String) -> [SubtitleCue] {
        let normalized = source.replacingOccurrences(of: "\r\n", with: "\n").replacingOccurrences(of: "\r", with: "\n")
        let separated = normalized.replacingOccurrences(of: "\\n[\\t ]*\\n", with: "\n\n", options: .regularExpression)
        return separated.components(separatedBy: "\n\n").compactMap { block in
            let lines = block.components(separatedBy: "\n")
            guard !block.hasPrefix("NOTE"), !block.hasPrefix("STYLE"), !block.hasPrefix("REGION") else { return nil }
            guard let index = lines.firstIndex(where: { $0.contains("-->") }) else { return nil }
            let parts = lines[index].components(separatedBy: "-->")
            guard parts.count == 2, let start = time(parts[0]), let end = time(String(parts[1].trimmingCharacters(in: .whitespaces).split(separator: " ").first ?? "")), end > start else { return nil }
            let text = lines.dropFirst(index + 1).joined(separator: "\n").replacingOccurrences(of: "<[^>]+>", with: "", options: .regularExpression).replacingOccurrences(of: "&amp;", with: "&").replacingOccurrences(of: "&lt;", with: "<").replacingOccurrences(of: "&gt;", with: ">")
            return SubtitleCue(start: start, end: end, text: text)
        }.sorted { $0.start < $1.start }
    }
}
