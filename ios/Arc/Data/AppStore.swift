import SwiftUI
import SwiftData
import Security

struct PlaybackRequest: Identifiable {
    let id = UUID()
    var media: MetaPreview
    var episode: Episode?
    var videoID: String { episode?.id ?? media.id }
}
struct Preferences: Codable, Equatable {
    var interfaceLanguage = "pt"
    var defaultQuality = "Auto"
    var autoPlayNext = true
    var subtitleSize = "medium"
    var subtitleStyle = "outline"
    var subtitleColor = "white"
    var videoFit = "contain"
    var defaultPlaybackSpeed = 1.0
    var audioLanguage = "pt"
    var torrentioLanguage = "portuguese"
    var debridProvider = "none"
    var streamingServerUrl = ""
}
@MainActor
final class AppStore: ObservableObject {
    @Published var selection: AppTab = .home
    @Published var selectedTitle: MetaPreview?
    var titleSource: UUID?
    @Published var playback: PlaybackRequest?
    var pendingPlayback: PlaybackRequest?
    @Published var roomTitle: MetaPreview?
    @Published var saved: [LibraryItem] = []
    @Published var progress: [ProgressEntry] = []
    @Published var history: [HistoryEntry] = []
    @Published var error: String?
    @Published var toast: String?
    @Published var removedItem: MetaPreview?
    @Published var preferences: Preferences {
        didSet { if let data = try? JSONEncoder().encode(preferences) { UserDefaults.standard.set(data, forKey: "arc.preferences") } }
    }
    @Published var searches: [String] = UserDefaults.standard.stringArray(forKey: "arc.searches") ?? []
    private var context: ModelContext?
    private var toastTask: Task<Void, Never>?
    init() {
        preferences = UserDefaults.standard.data(forKey: "arc.preferences").flatMap { try? JSONDecoder().decode(Preferences.self, from: $0) } ?? Preferences()
    }
    func presentTitle(_ item: MetaPreview, source: UUID) { titleSource = source; selectedTitle = item }
    func startPlayback(_ request: PlaybackRequest) {
        if selectedTitle != nil { pendingPlayback = request; selectedTitle = nil }
        else { playback = request }
    }
    func titleDismissed() {
        if let request = pendingPlayback { pendingPlayback = nil; playback = request }
    }
    func configure(_ context: ModelContext) { self.context = context; reload() }
    func reload() {
        guard let context else { return }
        do {
            saved = try context.fetch(FetchDescriptor<LibraryItem>(sortBy: [SortDescriptor(\.addedAt, order: .reverse)]))
            progress = try context.fetch(FetchDescriptor<ProgressEntry>(sortBy: [SortDescriptor(\.updatedAt, order: .reverse)]))
            history = try context.fetch(FetchDescriptor<HistoryEntry>(sortBy: [SortDescriptor(\.watchedAt, order: .reverse)]))
        } catch { self.error = error.localizedDescription }
    }
    func isSaved(_ item: MetaPreview) -> Bool { saved.contains { $0.key == item.key } }
    func toggleSave(_ item: MetaPreview) {
        guard let context else { return }
        if let existing = saved.first(where: { $0.key == item.key }) {
            context.delete(existing); removedItem = item; notify("Removido da lista")
        } else {
            context.insert(LibraryItem(key: item.key, mediaId: item.id, type: item.type, name: item.name, poster: item.poster, background: item.background, logo: item.logo, year: item.year, rating: item.imdbRating))
            removedItem = nil; notify("Adicionado à lista")
        }
        persist()
    }
    func undoRemove() { if let item = removedItem { removedItem = nil; toggleSave(item) } }
    func notify(_ message: String) {
        toastTask?.cancel(); toast = message
        toastTask = Task { try? await Task.sleep(for: .seconds(5)); guard !Task.isCancelled else { return }; toast = nil; removedItem = nil }
    }
    func recordSearch(_ text: String) {
        let q = text.trimmingCharacters(in: .whitespacesAndNewlines)
        guard q.count > 1 else { return }
        searches.removeAll { $0.caseInsensitiveCompare(q) == .orderedSame }; searches.insert(q, at: 0); searches = Array(searches.prefix(12))
        UserDefaults.standard.set(searches, forKey: "arc.searches")
    }
    func clearSearches() { searches = []; UserDefaults.standard.removeObject(forKey: "arc.searches") }
    func recordPlayback(_ request: PlaybackRequest, position: Double, duration: Double) {
        guard let context, position.isFinite, duration.isFinite, duration > 0, position >= 0 else { return }
        let key = request.media.key + ":" + request.videoID
        if let existing = progress.first(where: { $0.key == key }) {
            existing.position = min(position, duration); existing.duration = duration; existing.updatedAt = .now
        } else {
            context.insert(ProgressEntry(key: key, mediaId: request.media.id, type: request.media.type, name: request.media.name, poster: request.media.poster, position: min(position, duration), duration: duration, season: request.episode?.season, episode: request.episode?.episode))
        }
        if let entry = history.first(where: { $0.key == request.media.key }) { entry.watchedAt = .now }
        else { context.insert(HistoryEntry(key: request.media.key, mediaId: request.media.id, type: request.media.type, name: request.media.name, poster: request.media.poster)) }
        persist()
    }
    func removeProgress(_ item: ProgressEntry) { context?.delete(item); persist() }
    func removeHistory(_ item: HistoryEntry) { context?.delete(item); persist() }
    func persist() {
        do { try context?.save(); reload() } catch { self.error = "Não foi possível guardar: \(error.localizedDescription)" }
    }
}
extension LibraryItem {
    var media: MetaPreview { MetaPreview(id: mediaId, type: type, name: name, poster: poster, background: background, year: year, rating: rating) }
}
extension ProgressEntry {
    var media: MetaPreview { MetaPreview(id: mediaId, type: type, name: name, poster: poster) }
}
extension HistoryEntry {
    var media: MetaPreview { MetaPreview(id: mediaId, type: type, name: name, poster: poster) }
}
enum SecureStore {
    static func read(_ key: String) -> String {
        let query: [String: Any] = [kSecClass as String: kSecClassGenericPassword, kSecAttrService as String: "dev.refract.arc", kSecAttrAccount as String: key, kSecReturnData as String: true, kSecMatchLimit as String: kSecMatchLimitOne]
        var result: CFTypeRef?
        guard SecItemCopyMatching(query as CFDictionary, &result) == errSecSuccess, let data = result as? Data else { return "" }
        return String(data: data, encoding: .utf8) ?? ""
    }
    static func write(_ value: String, key: String) throws {
        let query: [String: Any] = [kSecClass as String: kSecClassGenericPassword, kSecAttrService as String: "dev.refract.arc", kSecAttrAccount as String: key]
        if value.isEmpty { SecItemDelete(query as CFDictionary); return }
        let attributes: [String: Any] = [kSecValueData as String: Data(value.utf8), kSecAttrAccessible as String: kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly]
        let status = SecItemUpdate(query as CFDictionary, attributes as CFDictionary)
        if status == errSecItemNotFound {
            let result = SecItemAdd(query.merging(attributes) { _, new in new } as CFDictionary, nil)
            guard result == errSecSuccess else { throw NSError(domain: NSOSStatusErrorDomain, code: Int(result)) }
        } else if status != errSecSuccess { throw NSError(domain: NSOSStatusErrorDomain, code: Int(status)) }
    }
}
