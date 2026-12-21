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
    var subtitleLanguage = "pt"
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
    @Published var librarySection = "saved"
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
            let savedItem = LibraryItem(key: item.key, mediaId: item.id, type: item.type, name: item.name, poster: item.poster, background: item.background, logo: item.logo, year: item.year, rating: item.imdbRating)
            savedItem.genres = item.genres ?? []
            context.insert(savedItem)
            removedItem = nil; notify("Adicionado à lista")
        }
        persist()
    }
    func toggleFavorite(_ item: MetaPreview) {
        if !isSaved(item) { toggleSave(item) }
        saved.first { $0.key == item.key }?.favorite.toggle()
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
    func removeSearch(_ text: String) {
        searches.removeAll { $0.caseInsensitiveCompare(text) == .orderedSame }
        UserDefaults.standard.set(searches, forKey: "arc.searches")
    }
    func recordPlayback(_ request: PlaybackRequest, position: Double, duration: Double) {
        guard let context, position.isFinite, duration.isFinite, duration >= 0, position >= 0 else { return }
        let key = request.media.key + ":" + request.videoID
        if let existing = progress.first(where: { $0.key == key }) {
            // A source can report no duration while it starts or buffers. Never
            // replace a saved position with a transient zero in that state.
            if duration == 0 && position == 0 { return }
            let knownDuration = duration > 0 ? duration : existing.duration
            existing.position = knownDuration > 0 ? min(position, knownDuration) : position
            existing.duration = knownDuration
            existing.updatedAt = .now
        } else {
            guard duration > 0 || position > 0 else { return }
            context.insert(ProgressEntry(key: key, mediaId: request.media.id, type: request.media.type, name: request.media.name, poster: request.media.poster, position: duration > 0 ? min(position, duration) : position, duration: duration, season: request.episode?.season, episode: request.episode?.episode))
        }
        if let entry = history.first(where: { $0.key == request.media.key }) { entry.watchedAt = .now }
        else { context.insert(HistoryEntry(key: request.media.key, mediaId: request.media.id, type: request.media.type, name: request.media.name, poster: request.media.poster)) }
        if let entry = (try? context.fetch(FetchDescriptor<ProgressEntry>()))?.first(where: { $0.key == key }) {
            entry.background = request.media.background; entry.episodeTitle = request.episode?.title; entry.genres = request.media.genres ?? []
        }
        persist()
    }
    func removeProgress(_ item: ProgressEntry) { context?.delete(item); persist() }
    func removeHistory(_ item: HistoryEntry) { context?.delete(item); persist() }
    func persist() {
        do { try context?.save(); reload() } catch { self.error = "Não foi possível guardar: \(error.localizedDescription)" }
    }
}
extension LibraryItem {
    var media: MetaPreview {
        var item = MetaPreview(id: mediaId, type: type, name: name, poster: poster, background: background, year: year, rating: rating)
        item.genres = genres
        return item
    }
}
extension ProgressEntry {
    var media: MetaPreview { MetaPreview(id: mediaId, type: type, name: name, poster: poster, background: background) }
    var playbackRequest: PlaybackRequest? {
        let prefix = media.key + ":"
        guard key.hasPrefix(prefix) else { return nil }
        if media.isSeries {
            guard let season, let episode else { return nil }
            let videoID = String(key.dropFirst(prefix.count))
            guard !videoID.isEmpty, videoID != mediaId else { return nil }
            return PlaybackRequest(media: media, episode: Episode(id: videoID, title: episodeTitle, season: season, episode: episode))
        }
        return PlaybackRequest(media: media)
    }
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

extension Preferences {
    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        self.init()
        interfaceLanguage = (try? c.decode(String.self, forKey: .interfaceLanguage)) ?? interfaceLanguage
        if !["pt", "en"].contains(interfaceLanguage) { interfaceLanguage = "pt" }
        defaultQuality = (try? c.decode(String.self, forKey: .defaultQuality)) ?? defaultQuality
        autoPlayNext = (try? c.decode(Bool.self, forKey: .autoPlayNext)) ?? autoPlayNext
        subtitleLanguage = (try? c.decode(String.self, forKey: .subtitleLanguage)) ?? subtitleLanguage
        subtitleSize = (try? c.decode(String.self, forKey: .subtitleSize)) ?? subtitleSize
        subtitleStyle = (try? c.decode(String.self, forKey: .subtitleStyle)) ?? subtitleStyle
        subtitleColor = (try? c.decode(String.self, forKey: .subtitleColor)) ?? subtitleColor
        videoFit = (try? c.decode(String.self, forKey: .videoFit)) ?? videoFit
        defaultPlaybackSpeed = min(2, max(0.5, (try? c.decode(Double.self, forKey: .defaultPlaybackSpeed)) ?? 1))
        audioLanguage = (try? c.decode(String.self, forKey: .audioLanguage)) ?? audioLanguage
        audioLanguage = ["portuguese": "pt", "english": "en", "spanish": "es"][audioLanguage] ?? audioLanguage
        torrentioLanguage = (try? c.decode(String.self, forKey: .torrentioLanguage)) ?? torrentioLanguage
        debridProvider = (try? c.decode(String.self, forKey: .debridProvider)) ?? debridProvider
        streamingServerUrl = (try? c.decode(String.self, forKey: .streamingServerUrl)) ?? streamingServerUrl
        if !streamingServerUrl.isEmpty {
            if let url = URL(string: streamingServerUrl), ["https", "http"].contains(url.scheme ?? ""), url.host != nil, url.user == nil, url.password == nil {} else { streamingServerUrl = "" }
        }
    }
}
