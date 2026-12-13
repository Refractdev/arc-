import SwiftUI
import SwiftData
import OSLog

struct CatalogRail: Identifiable {
    var id: String { addonURL.absoluteString + ":" + catalog.type + ":" + catalog.id }
    var title: String
    var addonURL: URL
    var catalog: AddonCatalog
    var items: [MetaPreview] = []
    var error: String?
}
@MainActor
final class AddonStore: ObservableObject {
    struct LoadedAddon: Identifiable {
        let id: String
        let transportURL: URL
        let manifest: AddonManifest
        var enabled: Bool
        var client: AddonClient { AddonClient(transportURL: transportURL) }
    }
    @Published var addons: [LoadedAddon] = []
    @Published var rails: [CatalogRail] = []
    @Published var isLoading = false
    @Published var lastError: String?
    @Published var unavailableURLs: [String] = []
    @Published private(set) var trendingMetadata: [MetaPreview] = []
    private var context: ModelContext?
    private var didLoad = false
    private var retryTask: Task<Void, Never>?
    private var retryDelay = 10
    private var streamCache: [String: (date: Date, items: [StreamSource])] = [:]
    private var railGeneration = 0
    private var streamTasks: [String: Task<[StreamSource], Never>] = [:]
    private var streamObservers: [String: [UUID: @MainActor ([StreamSource]) -> Void]] = [:]
    private var streamPartials: [String: [StreamSource]] = [:]
    private let playbackLog = Logger(subsystem: "dev.refract.arc", category: "Sources")
    func configure(_ context: ModelContext) { self.context = context }
    func refreshTrending() async {
        let token = SecureStore.read(TMDBMetadata.credential)
        let results = await TMDBMetadata.fetch(token: token)
        guard !Task.isCancelled, SecureStore.read(TMDBMetadata.credential) == token else { return }
        trendingMetadata = results
    }
    func loadIfNeeded() async { if !didLoad { await load() } }
    func load() async {
        guard !isLoading, let context else { return }
        isLoading = true; lastError = nil
        defer { isLoading = false; didLoad = true }
        do {
            var records = try context.fetch(FetchDescriptor<AddonRecord>(sortBy: [SortDescriptor(\.addedAt)]))
            for url in AddonRegistry.defaultURLs where !records.contains(where: { $0.transportURL == url.absoluteString }) {
                let record = AddonRecord(transportURL: url.absoluteString, manifestData: Data())
                context.insert(record); records.append(record)
            }
            UserDefaults.standard.set(true, forKey: "arc.addons.seeded")
            publish(records: records, manifests: [:])
            let targets: [(String, URL)] = records.compactMap { record in
                guard record.isEnabled else { return nil }
                let raw = record.transportURL == AddonRegistry.frostStream
                    ? SecureStore.read("froststream.manifest") : record.transportURL
                guard let url = URL(string: raw), url.host != nil else { return nil }
                return (record.transportURL, url)
            }
            let log = playbackLog
            var failed = false
            await withTaskGroup(of: (String, AddonManifest?).self) { group in
                for (id, url) in targets {
                    group.addTask {
                        let manifest = await Deadline.race(seconds: 9) {
                            await Self.measure(url, operation: "manifest", log: log, count: { $0.resources.count }) {
                                try await AddonClient(transportURL: url).fetchManifest()
                            }
                        }
                        if manifest == nil { log.info("manifest incomplete: \(url.host ?? "", privacy: .public)") }
                        return (id, manifest)
                    }
                }
                for await (id, manifest) in group {
                    guard let manifest else { failed = true; continue }
                    // Re-read records so a toggle/removal while refreshing is respected.
                    let current = (try? context.fetch(FetchDescriptor<AddonRecord>(sortBy: [SortDescriptor(\.addedAt)]))) ?? []
                    guard let record = current.first(where: { $0.transportURL == id }),
                          let data = try? JSONEncoder().encode(manifest) else { continue }
                    record.manifestData = data
                    publish(records: current, manifests: [:])
                }
            }
            try context.save()
            unavailableURLs = targets.map { $0.0 }.filter { id in !addons.contains { $0.id == id } }
            await loadRails()
            if failed { scheduleManifestRetry() } else { retryDelay = 10 }
        } catch { lastError = error.localizedDescription }
    }

    private func scheduleManifestRetry() {
        guard retryTask == nil else { return }
        let delay = retryDelay
        retryDelay = min(delay * 2, 300)
        retryTask = Task { [weak self] in
            try? await Task.sleep(for: .seconds(delay))
            guard let self, !Task.isCancelled else { return }
            self.retryTask = nil
            await self.load()
        }
    }

    nonisolated private static func measure<T>(
        _ url: URL, operation name: String, log: Logger,
        count: (T) -> Int, request: () async throws -> T
    ) async -> T? {
        let host = url.host ?? "unknown"
        let start = Date()
        do {
            let value = try await request()
            log.info("\(host, privacy: .public) \(name, privacy: .public) OK count=\(count(value), privacy: .public) seconds=\(Date().timeIntervalSince(start), privacy: .public)")
            return value
        } catch {
            let status: String
            if case AddonError.badStatus(let code) = error { status = "HTTP \(code)" }
            else { status = String(reflecting: type(of: error)) + ":" + String((error as NSError).code) }
            log.info("\(host, privacy: .public) \(name, privacy: .public) failed \(status, privacy: .public) count=0 seconds=\(Date().timeIntervalSince(start), privacy: .public)")
            return nil
        }
    }
    private func publish(records: [AddonRecord], manifests: [URL: AddonManifest]) {
        addons = records.compactMap { record in
            guard let storedURL = URL(string: record.transportURL) else { return nil }
            let cached = try? JSONDecoder().decode(AddonManifest.self, from: record.manifestData)
            let isFrost = record.transportURL == AddonRegistry.frostStream
            let authenticatedURL = isFrost ? URL(string: SecureStore.read("froststream.manifest")) : storedURL
            guard let url = authenticatedURL, let manifest = manifests[storedURL] ?? cached, !isFrost || record.isEnabled else { return nil }
            return LoadedAddon(id: storedURL.absoluteString, transportURL: url, manifest: manifest, enabled: record.isEnabled)
        }
    }
    func authenticateFrostStream(_ rawURL: String) async throws {
        guard let context else { throw AddonError.unavailable }
        let url = try AddonClient.normalizedURL(rawURL)
        guard url.host == "froststream.cc" else { throw AddonError.invalidURL }
        let manifest = try await AddonClient(transportURL: url).fetchManifest()
        let encoded = try JSONEncoder().encode(manifest)
        let records = try context.fetch(FetchDescriptor<AddonRecord>())
        if let record = records.first(where: { $0.transportURL == AddonRegistry.frostStream }) { record.manifestData = encoded; record.isEnabled = true }
        else { context.insert(AddonRecord(transportURL: AddonRegistry.frostStream, manifestData: encoded, isEnabled: true)) }
        try SecureStore.write(url.absoluteString, key: "froststream.manifest")
        try context.save(); didLoad = false; await load()
    }
    func loadRails() async {
        railGeneration += 1
        let generation = railGeneration
        let descriptors = addons.filter(\.enabled).flatMap { addon in
            addon.manifest.catalogs.filter { !$0.requiresSearch }.prefix(4).map {
                CatalogRail(title: $0.displayName, addonURL: addon.transportURL, catalog: $0)
            }
        }
        let requested = Set(descriptors.map(\.id))
        var rows = Dictionary(rails.filter { requested.contains($0.id) }.map { ($0.id, $0) }, uniquingKeysWith: { first, _ in first })
        rails = descriptors.compactMap { rows[$0.id] }
        await withTaskGroup(of: (Int, CatalogRail).self) { group in
            for (index, rail) in descriptors.enumerated() {
                group.addTask {
                    var row = rail
                    do { row.items = try await AddonClient(transportURL: row.addonURL).catalog(type: row.catalog.type, id: row.catalog.id) }
                    catch { row.error = "Catálogo indisponível" }
                    return (index, row)
                }
            }
            for await (_, row) in group {
                if generation == railGeneration {
                    if row.error == nil || rows[row.id]?.items.isEmpty != false {
                        rows[row.id] = row
                    }
                    rails = descriptors.compactMap { rows[$0.id] }
                }
            }
        }
    }
    func install(_ raw: String) async throws {
        guard let context else { throw AddonError.unavailable }
        let url = try AddonClient.normalizedURL(raw)
        let manifest = try await AddonClient(transportURL: url).fetchManifest()
        let records = try context.fetch(FetchDescriptor<AddonRecord>())
        if let record = records.first(where: { $0.transportURL == url.absoluteString }) {
            record.manifestData = try JSONEncoder().encode(manifest); record.isEnabled = true
        } else { context.insert(AddonRecord(transportURL: url.absoluteString, manifestData: try JSONEncoder().encode(manifest))) }
        try context.save(); await load()
    }
    func setEnabled(_ id: String, enabled: Bool) {
        do {
            guard let context else { return }
            let records = try context.fetch(FetchDescriptor<AddonRecord>())
            records.first { $0.transportURL == id }?.isEnabled = enabled
            try context.save()
            if let index = addons.firstIndex(where: { $0.id == id }) { addons[index].enabled = enabled }
            Task { await loadRails() }
        } catch { lastError = error.localizedDescription }
    }
    func remove(_ id: String) {
        do {
            guard let context else { return }
            let records = try context.fetch(FetchDescriptor<AddonRecord>())
            for record in records where record.transportURL == id { context.delete(record) }
            try context.save(); unavailableURLs.removeAll { $0 == id }; addons.removeAll { $0.id == id }; rails.removeAll { $0.addonURL.absoluteString == id }
        } catch { lastError = error.localizedDescription }
    }
    func addons(withResource resource: String) -> [LoadedAddon] {
        addons.filter { $0.enabled && $0.manifest.resources.contains { $0.name == resource } }
    }
    func resourceID(_ resource: String, type: String, candidates: [String], for addon: LoadedAddon) -> String? {
        candidates.first { id in
            addon.manifest.resources.contains { entry in
                guard entry.name == resource else { return false }
                let types = entry.types ?? addon.manifest.types
                let prefixes = entry.idPrefixes ?? addon.manifest.idPrefixes
                return (types.isEmpty || types.contains(type)) &&
                    (prefixes?.isEmpty != false || prefixes?.contains(where: { id.hasPrefix($0) }) == true)
            }
        }
    }
    func detail(_ item: MetaPreview) async -> MetaPreview {
        await withTaskGroup(of: MetaPreview?.self) { group in
            for addon in addons(withResource: "meta") {
                group.addTask {
                    await Deadline.race(seconds: 5) {
                        try? await addon.client.meta(type: item.type, id: item.id)
                    }
                }
            }
            for await meta in group {
                if let meta { group.cancelAll(); return meta }
            }
            return item
        }
    }
    func prewarm(_ item: MetaPreview, videoID: String) {
        Task { _ = await streams(item, videoID: videoID) }
    }

    func streams(
        _ item: MetaPreview,
        videoID: String,
        reload: Bool = false,
        onUpdate: (@MainActor ([StreamSource]) -> Void)? = nil
    ) async -> [StreamSource] {
        let canonical = videoID.hasPrefix("cotonet:tt") ? String(videoID.dropFirst("cotonet:".count)) : videoID
        let log = playbackLog
        let providers: [(LoadedAddon, String)] = addons(withResource: "stream").compactMap { addon in
            guard let id = resourceID("stream", type: item.type, candidates: [videoID, canonical], for: addon) else {
                log.info("\(addon.transportURL.host ?? "", privacy: .public) stream skipped: unsupported type or ID")
                return nil
            }
            return (addon, id)
        }
        let signature = providers.map { $0.0.transportURL.absoluteString }.sorted().joined(separator: "|")
        let cacheKey = "\(item.type):\(videoID)|\(signature)"
        let key = reload ? cacheKey + "|retry" : cacheKey
        streamCache = streamCache.filter { Date().timeIntervalSince($0.value.date) < 120 }
        if reload { streamCache[cacheKey] = nil }
        if !reload, let cached = streamCache[cacheKey] {
            onUpdate?(cached.items)
            return cached.items
        }
        let observerID = UUID()
        if let onUpdate { streamObservers[key, default: [:]][observerID] = onUpdate }
        if let running = streamTasks[key] {
            onUpdate?(streamPartials[key] ?? [])
            let result = await running.value
            if onUpdate != nil { streamObservers[key]?[observerID] = nil }
            return result
        }
        let task = Task<[StreamSource], Never> { [weak self] in
            guard let self else { return [StreamSource]() }
            return await self.resolveStreams(item, videoID: videoID, key: key, providers: providers, reload: reload)
        }
        streamTasks[key] = task
        let result = await task.value
        if result.contains(where: { $0.playbackKind != .unavailable && !$0.requiresProxy }),
           reload || (streamTasks[cacheKey + "|retry"] == nil && streamCache[cacheKey] == nil) {
            streamCache[cacheKey] = (Date(), result)
        }
        streamTasks[key] = nil
        if onUpdate != nil { streamObservers[key]?[observerID] = nil }
        return result
    }

    private func resolveStreams(_ item: MetaPreview, videoID: String, key: String, providers: [(LoadedAddon, String)], reload: Bool) async -> [StreamSource] {
        let log = playbackLog
        let result = await withTaskGroup(of: [StreamSource].self) { group in
            for (addon, id) in providers {
                group.addTask {
                    let started = Date()
                    let sources = await Deadline.race(seconds: 8) {
                        await Self.measure(addon.transportURL, operation: "stream", log: log, count: { $0.count }) {
                            try await addon.client.streams(type: item.type, id: id, reload: reload)
                        }
                    }
                    if sources == nil {
                        log.info("\(addon.transportURL.host ?? "", privacy: .public) stream incomplete count=0 seconds=\(Date().timeIntervalSince(started), privacy: .public)")
                    }
                    return (sources ?? []).map { var s = $0; s.addonName = addon.manifest.name; return s }
                }
            }
            var collected: [StreamSource] = []
            for await sources in group {
                collected += sources
                var partialSeen = Set<String>()
                let partial = collected.filter { partialSeen.insert($0.id).inserted }
                if !partial.isEmpty {
                    streamPartials[key] = partial
                    if let observers = streamObservers[key]?.values {
                        for observer in observers { observer(partial) }
                    }
                }
            }
            var seen = Set<String>()
            return collected.filter { seen.insert($0.id).inserted }.sorted { $0.playbackKind > $1.playbackKind }
        }
        streamPartials[key] = nil
        streamObservers[key] = nil
        return result
    }
    func search(_ query: String, type: String = "all") async -> [MetaPreview] {
        let token = SecureStore.read(TMDBMetadata.credential)
        async let tmdb = TMDBMetadata.fetch(token: token, query: query)
        let local = rails.flatMap(\.items).filter { type == "all" || $0.type == type }
        let remote = await searchCatalogs(query, type: type)
        let metadata = await tmdb
        let translatedQueries = metadata.filter { CatalogRanking.titleMatch($0, query: query) == 3 }
            .compactMap(\.originalTitle).filter { CatalogRanking.normalized($0) != CatalogRanking.normalized(query) }
        var translated: [MetaPreview] = []
        if let original = translatedQueries.first, !Task.isCancelled {
            translated = await searchCatalogs(original, type: type)
        }
        let items = CatalogRanking.unique(remote + translated + local).map { TMDBMetadata.enrich($0, from: metadata) }
        return items.compactMap { item -> (MetaPreview, Int)? in
            let score = CatalogRanking.titleMatch(item, query: query)
            return score > 0 ? (item, score) : nil
        }.sorted {
            $0.1 == $1.1 ? CatalogRanking.earlier($0.0, $1.0) : $0.1 > $1.1
        }.map { $0.0 }
    }

    private func searchCatalogs(_ query: String, type: String) async -> [MetaPreview] {
        let providers = addons.filter(\.enabled)
        return await withTaskGroup(of: [MetaPreview].self) { group in
            for addon in providers {
                for catalog in addon.manifest.catalogs where catalog.supportsSearch && (type == "all" || type == catalog.type) {
                    group.addTask {
                        await Deadline.race(seconds: 4) {
                            try? await addon.client.catalog(type: catalog.type, id: catalog.id, extra: ["search": query])
                        } ?? []
                    }
                }
            }
            var result: [MetaPreview] = []
            for await items in group { result += items }
            return result
        }
    }
}

enum Deadline {
    /// Returns the first value produced within `seconds`, or nil. Keeps a slow
    /// provider from blocking a catalogue or a stream list.
    static func race<T: Sendable>(seconds: Double, _ operation: @escaping @Sendable () async -> T?) async -> T? {
        let (results, completion) = AsyncStream<T?>.makeStream(bufferingPolicy: .bufferingOldest(1))
        let work = Task { completion.yield(await operation()); completion.finish() }
        let timer = Task {
            do { try await Task.sleep(for: .seconds(seconds)) } catch { return }
            completion.finish()
        }
        defer { work.cancel(); timer.cancel(); completion.finish() }
        var iterator = results.makeAsyncIterator()
        return await iterator.next() ?? nil
    }
}

extension AddonStore {
    func seedPreviewCatalog() {
        #if DEBUG
        rails = Universe.all.prefix(6).map { universe in
            CatalogRail(title: universe.name, addonURL: URL(string: AddonRegistry.cinemeta)!, catalog: AddonCatalog(type: "movie", id: universe.id, name: universe.name), items: universe.items)
        }
        #endif
    }
}
