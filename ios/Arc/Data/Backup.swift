import Foundation
import SwiftData
import SwiftUI
import UniformTypeIdentifiers

struct BackupDocument: FileDocument {
    static var readableContentTypes: [UTType] { [.json] }
    var data: Data
    init(data: Data) { self.data = data }
    init(configuration: ReadConfiguration) throws { data = configuration.file.regularFileContents ?? Data() }
    func fileWrapper(configuration: WriteConfiguration) throws -> FileWrapper { FileWrapper(regularFileWithContents: data) }
}
struct ArcBackup {
    var library: [[String: Any]]
    var history: [[String: Any]]
    var addons: [[String: Any]]
    var settings: [String: Any]
    init(data: Data) throws {
        guard data.count < 25_000_000,
              let root = try JSONSerialization.jsonObject(with: data) as? [String: Any],
              root["format"] as? String == "arc-backup",
              root["version"] as? Int == 1,
              let library = root["library"] as? [[String: Any]],
              let history = root["history"] as? [[String: Any]],
              let addons = root["addons"] as? [[String: Any]],
              let settings = root["settings"] as? [String: Any],
              library.count + history.count < 100_000, addons.count < 1000 else { throw BackupError.invalid }
        self.library = library; self.history = history; self.addons = addons; self.settings = settings
        for row in library + history {
            guard let id = row["mediaId"] as? String, !id.isEmpty, let name = row["title"] as? String, !name.isEmpty, let type = row["mediaType"] as? String, ["movie", "series", "anime"].contains(type) else { throw BackupError.invalid }
        }
    }
    enum BackupError: LocalizedError { case invalid; var errorDescription: String? { "Este ficheiro não é um backup arc válido (versão 1)." } }
    @MainActor
    func apply(container: ModelContainer, app: AppStore) throws {
        let context = ModelContext(container)
        context.autosaveEnabled = false
        let existing = try context.fetch(FetchDescriptor<LibraryItem>())
        var saved = Dictionary(uniqueKeysWithValues: existing.map { ($0.key, $0) })
        let progressItems = try context.fetch(FetchDescriptor<ProgressEntry>())
        var progress = Dictionary(uniqueKeysWithValues: progressItems.map { ($0.key, $0) })
        var watched = Dictionary(uniqueKeysWithValues: try context.fetch(FetchDescriptor<HistoryEntry>()).map { ($0.key, $0) })
        func date(_ row: [String: Any], _ field: String) -> Date { Date(timeIntervalSince1970: (row[field] as? Double ?? 0) / 1000) }
        for row in library {
            let id = row["mediaId"] as! String, type = row["mediaType"] as! String, key = type + ":" + id
            let added = date(row, "savedAt")
            if let old = saved[key], old.updatedAt >= added { continue }
            let item = saved[key] ?? LibraryItem(key: key, mediaId: id, type: type, name: row["title"] as! String)
            if saved[key] == nil { context.insert(item); saved[key] = item }
            item.name = row["title"] as! String; item.poster = row["poster"] as? String; item.background = row["background"] as? String
            item.year = (row["year"] as? Int).map { String($0) }; item.rating = (row["rating"] as? Double).map { String($0) }
            item.addedAt = added; item.updatedAt = added
            item.favorite = row["favorite"] as? Bool ?? false; item.genres = row["genres"] as? [String] ?? []
        }
        for row in history {
            let id = row["mediaId"] as! String, type = row["mediaType"] as! String, mediaKey = type + ":" + id
            let season = row["season"] as? Int, episode = row["episode"] as? Int
            let video = season != nil && episode != nil ? "\(id):\(season!):\(episode!)" : id
            let key = mediaKey + ":" + video, updated = date(row, "updatedAt")
            let duration = max(0, row["duration"] as? Double ?? 0)
            let position = min(duration, max(0, row["currentTime"] as? Double ?? 0))
            if progress[key] == nil || progress[key]!.updatedAt < updated {
                let p = progress[key] ?? ProgressEntry(key: key, mediaId: id, type: type, name: row["title"] as! String, position: position, duration: duration)
                if progress[key] == nil { context.insert(p); progress[key] = p }
                p.position = position; p.duration = duration; p.updatedAt = updated; p.season = season; p.episode = episode; p.poster = row["poster"] as? String
                p.background = row["background"] as? String; p.episodeTitle = row["episodeTitle"] as? String; p.genres = row["genres"] as? [String] ?? []
            }
            if watched[mediaKey] == nil || watched[mediaKey]!.watchedAt < updated {
                let h = watched[mediaKey] ?? HistoryEntry(key: mediaKey, mediaId: id, type: type, name: row["title"] as! String)
                if watched[mediaKey] == nil { context.insert(h); watched[mediaKey] = h }
                h.watchedAt = updated; h.poster = row["poster"] as? String
            }
        }
        var records = Dictionary(uniqueKeysWithValues: try context.fetch(FetchDescriptor<AddonRecord>()).map { ($0.transportURL, $0) })
        for row in addons {
            guard let raw = row["transportUrl"] as? String, let url = try? AddonClient.normalizedURL(raw), !Self.hasCredential(raw) else { continue }
            if records[url.absoluteString] != nil { continue }
            let record = AddonRecord(transportURL: url.absoluteString, manifestData: Data(), isEnabled: row["enabled"] as? Bool ?? true)
            context.insert(record); records[url.absoluteString] = record
        }
        try context.save()
        var merged = (try JSONSerialization.jsonObject(with: JSONEncoder().encode(app.preferences))) as! [String: Any]
        for (key, value) in settings where merged[key] != nil { merged[key] = value }
        if let preferences = try? JSONDecoder().decode(Preferences.self, from: JSONSerialization.data(withJSONObject: merged)) { app.preferences = preferences }
        app.configure(ModelContext(container))
    }
    static func hasCredential(_ url: String) -> Bool {
        let lower = (url.removingPercentEncoding ?? url).lowercased()
        return ["realdebrid=", "torbox=", "alldebrid=", "premiumize=", "apikey=", "api_key=", "token=", "password="].contains { lower.contains($0) }
    }
}
