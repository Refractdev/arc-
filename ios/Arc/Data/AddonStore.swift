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
    private var context: ModelContext?
    private var didLoad = false
    private var streamCache: [String: (date: Date, items: [StreamSource])] = [:]
    private var railGeneration = 0
    private var streamTasks: [String: Task<[StreamSource], Never>] = [:]
    private var streamObservers: [String: [UUID: @MainActor ([StreamSource]) -> Void]] = [:]
    private var streamPartials: [String: [StreamSource]] = [:]
    private let playbackLog = Logger(subsystem: "dev.refract.arc", category: "Sources")
    func configure(_ context: ModelContext) { self.context = context }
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
            let urls = records.compactMap { URL(string: $0.transportURL) }
            let results = await withTaskGroup(of: (URL, AddonManifest?).self) { group in
                for url in urls { group.addTask { (url, await Deadline.race(seconds: 6) { try? await AddonClient(transportURL: url).fetchManifest() }) } }
                var result: [URL: AddonManifest] = [:]
                for await (url, manifest) in group {
                    result[url] = manifest
                }
                return result
            }
            for record in records {
                guard let url = URL(string: record.transportURL), let manifest = results[url], let data = try? JSONEncoder().encode(manifest) else { continue }
                record.manifestData = data
            }
            publish(records: records, manifests: results.compactMapValues { $0 })
            try context.save()
            let failed = urls.filter { results[$0] == nil }
            unavailableURLs = records.filter { record in !addons.contains { $0.id == record.transportURL } }.map(\.transportURL)
            if !failed.isEmpty { lastError = "\(failed.count) addon(s) indisponíveis. Os restantes continuam disponíveis." }
            await loadRails()
        } catch { lastError = error.localizedDescription }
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
        let providers = addons(withResource: "stream").filter { addon in
            addon.manifest.resources.contains { resource in
                guard resource.name == "stream" else { return false }
                let types = resource.types ?? addon.manifest.types
                let prefixes = resource.types != nil || resource.idPrefixes != nil
                    ? resource.idPrefixes : addon.manifest.idPrefixes
                return (types.isEmpty || types.contains(item.type)) &&
                    (prefixes?.contains(where: { videoID.hasPrefix($0) }) ?? true)
            }
        }
        let signature = providers.map { $0.transportURL.absoluteString }.sorted().joined(separator: "|")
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

    private func resolveStreams(_ item: MetaPreview, videoID: String, key: String, providers: [LoadedAddon], reload: Bool) async -> [StreamSource] {
        let log = playbackLog
        let result = await withTaskGroup(of: [StreamSource].self) { group in
            for addon in providers {
                group.addTask {
                    let started = Date()
                    let sources: [StreamSource] = await Deadline.race(seconds: 5) {
                        do {
                            let streams = try await addon.client.streams(type: item.type, id: videoID, reload: reload)
                            log.info("Addon responded: \(streams.count, privacy: .public) sources in \(Date().timeIntervalSince(started), privacy: .public)s")
                            return streams
                        } catch AddonError.badStatus(let status) {
                            log.info("Addon HTTP status: \(status, privacy: .public)")
                            return nil
                        } catch {
                            log.info("Addon request failed or was cancelled")
                            return nil
                        }
                    } ?? []
                    return sources.map { var s = $0; s.addonName = addon.manifest.name; return s }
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
        let providers = addons.filter(\.enabled)
        return await withTaskGroup(of: [MetaPreview].self) { group in
            for addon in providers {
                for catalog in addon.manifest.catalogs where catalog.supportsSearch && (type == "all" || type == catalog.type) {
                    group.addTask { (try? await addon.client.catalog(type: catalog.type, id: catalog.id, extra: ["search": query])) ?? [] }
                }
            }
            var result: [MetaPreview] = []
            for await items in group { result += items }
            var keys = Set<String>()
            return result.filter { keys.insert($0.key).inserted }.sorted { $0.name.localizedStandardCompare($1.name) == .orderedAscending }
        }
    }
}

enum Deadline {
    /// Returns the first value produced within `seconds`, or nil. Keeps a slow
    /// provider from blocking a catalogue or a stream list.
    static func race<T: Sendable>(seconds: Double, _ operation: @escaping @Sendable () async -> T?) async -> T? {
        await withTaskGroup(of: T?.self) { group in
            group.addTask { await operation() }
            group.addTask {
                try? await Task.sleep(for: .seconds(seconds))
                return nil
            }
            let first = await group.next() ?? nil
            group.cancelAll()
            return first
        }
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
