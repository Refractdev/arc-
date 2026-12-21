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
    private var loadingManifests = false
    private var retryTask: Task<Void, Never>?
    private var retryDelay = 10
    private var streamCache: [String: (date: Date, items: [StreamSource])] = [:]
    private var railGeneration = 0
    @Published private(set) var hasMoreHome = false
    @Published private(set) var loadingHomePage = false
    @Published private(set) var homePageVersion = 0
    private var catalogQueue: [CatalogPage] = []
    private var paginationQueue: [CatalogPage] = []
    private struct CatalogPage {
        let rail: CatalogRail
        let skip: Int
    }
    private var streamTasks: [String: Task<[StreamSource], Never>] = [:]
    private var streamObservers: [String: [UUID: @MainActor ([StreamSource]) -> Void]] = [:]
    private var streamPartials: [String: [StreamSource]] = [:]
    private var imdbByMedia: [String: String] = [:]
    private var imdbTasks: [String: Task<String?, Never>] = [:]
    private let playbackLog = Logger(subsystem: "dev.refract.arc", category: "Sources")
    func configure(_ context: ModelContext) { self.context = context }
    func refreshTrending() async {
        let token = TMDBMetadata.token
        let results = await TMDBMetadata.fetch(token: token)
        guard !Task.isCancelled, TMDBMetadata.token == token else { return }
        trendingMetadata = results
    }
    func loadIfNeeded() async { if !didLoad { await load() } }
    func load() async {
        guard !isLoading, let context else { return }
        isLoading = true; loadingManifests = true; lastError = nil
        defer { isLoading = false; loadingManifests = false; didLoad = true }
        do {
            var records = try context.fetch(FetchDescriptor<AddonRecord>(sortBy: [SortDescriptor(\.addedAt)]))
            // Restore Cinemeta once for existing installations that removed it in a previous release.
            if !UserDefaults.standard.bool(forKey: "reelo.cinemeta.restored"),
               !records.contains(where: { $0.transportURL.lowercased().contains("cinemeta") }) {
                let record = AddonRecord(transportURL: AddonRegistry.cinemeta, manifestData: Data())
                context.insert(record); records.append(record)
            }
            for url in AddonRegistry.defaultURLs where !records.contains(where: { $0.transportURL == url.absoluteString }) {
                let record = AddonRecord(transportURL: url.absoluteString, manifestData: Data())
                context.insert(record); records.append(record)
            }
            UserDefaults.standard.set(true, forKey: "arc.addons.seeded")
            publish(records: records, manifests: [:])
            // Show any cached catalogue while the manifests refresh in the background.
            Task { await self.loadRails() }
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
                    if id == AddonRegistry.cinemeta { Task { await self.loadRails() } }
                }
            }
            try context.save()
            UserDefaults.standard.set(true, forKey: "reelo.cinemeta.restored")
            loadingManifests = false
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
            let total = count(value)
            log.info("\(host, privacy: .public) \(name, privacy: .public) OK count=\(total, privacy: .public) seconds=\(Date().timeIntervalSince(start), privacy: .public)")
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
        var descriptors = [CatalogRail(title: "Em alta", addonURL: URL(string: "https://api.themoviedb.org")!, catalog: AddonCatalog(type: "movie", id: "trending", name: "Em alta", extraSupported: ["skip"]))]
        for addon in addons where addon.enabled && addon.transportURL.host == "v3-cinemeta.strem.io" {
            for catalog in addon.manifest.catalogs where catalog.id == "top" && !catalog.requiresInput && ["movie", "series"].contains(catalog.type) {
                descriptors.append(CatalogRail(title: catalog.type == "series" ? "Séries populares" : "Filmes populares", addonURL: addon.transportURL, catalog: catalog))
            }
        }
        // Keep other already-installed catalogues as fallbacks when either metadata service is unavailable.
        for addon in addons where addon.enabled && addon.transportURL.host != "v3-cinemeta.strem.io" {
            for kind in ["movie", "series"] {
                if let catalog = addon.manifest.catalogs.first(where: { $0.type == kind && !$0.requiresInput }) {
                    descriptors.append(CatalogRail(title: kind == "series" ? "Séries populares" : "Filmes populares", addonURL: addon.transportURL, catalog: catalog))
                }
            }
        }
        var seen = Set<String>()
        catalogQueue = descriptors.filter { seen.insert($0.id).inserted }.map { CatalogPage(rail: $0, skip: 0) }
        paginationQueue = []
        rails = rails.filter { seen.contains($0.id) }
        hasMoreHome = !catalogQueue.isEmpty
        loadingHomePage = false
        await loadMoreHome()
    }

    func loadMoreHome() async {
        guard !loadingHomePage, hasMoreHome else { return }
        let generation = railGeneration
        loadingHomePage = true
        let first = Array(catalogQueue.prefix(paginationQueue.isEmpty ? 6 : 4))
        let next = Array(paginationQueue.prefix(6 - first.count))
        catalogQueue.removeFirst(first.count)
        paginationQueue.removeFirst(next.count)
        let batch = first + next
        await withTaskGroup(of: (Int, [MetaPreview]?).self) { group in
            for (index, page) in batch.enumerated() {
                group.addTask {
                    let result = await Deadline.race(seconds: 7) {
                        let rail = page.rail
                        if rail.addonURL.host == "api.themoviedb.org" {
                            return await TMDBMetadata.catalog(page: page.skip / 20 + 1)
                        }
                        return try? await AddonClient(transportURL: rail.addonURL).catalogPage(
                            type: rail.catalog.type, id: rail.catalog.id,
                            extra: rail.catalog.supportsSkip ? ["skip": String(page.skip)] : [:]
                        )
                    }
                    return (index, result)
                }
            }
            for await (index, items) in group {
                guard generation == railGeneration, !Task.isCancelled else { group.cancelAll(); continue }
                let page = batch[index]
                guard let items else { continue }
                var updated = rails
                let previous = updated.firstIndex { $0.id == page.rail.id }
                let existing = page.skip == 0 ? [] : previous.map { updated[$0].items } ?? []
                let combined = CatalogRanking.unique(existing + items)
                var rail = page.rail
                rail.items = combined
                if let previous { updated[previous] = rail }
                else if !combined.isEmpty { updated.append(rail) }
                if page.rail.catalog.supportsSkip, combined.count > existing.count {
                    let nextOffset = page.rail.addonURL.host == "api.themoviedb.org" ? page.skip + 20 : page.skip + items.count
                    paginationQueue.append(CatalogPage(rail: page.rail, skip: nextOffset))
                }
                rails = updated
            }
        }
        guard generation == railGeneration else { return }
        if Task.isCancelled {
            catalogQueue.insert(contentsOf: first, at: 0)
            paginationQueue.insert(contentsOf: next, at: 0)
            loadingHomePage = false
            return
        }
        hasMoreHome = !catalogQueue.isEmpty || !paginationQueue.isEmpty
        loadingHomePage = false
        homePageVersion += 1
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
        if item.id.hasPrefix("tmdb:") {
            async let tmdb = TMDBMetadata.detail(item)
            async let cinemeta = cinemetaDetail(item)
            let (tmdbDetail, cinemetaDetail) = await (tmdb, cinemeta)
            var result = tmdbDetail ?? item
            if let supplement = cinemetaDetail {
                if (result.videos ?? []).isEmpty { result.videos = supplement.videos }
                if (result.cast ?? []).isEmpty { result.cast = supplement.cast }
                result.description = result.description ?? supplement.description
                result.logo = result.logo ?? supplement.logo
                result.background = result.background ?? supplement.background
            }
            return result
        }
        return await withTaskGroup(of: MetaPreview?.self) { group in
            for addon in addons(withResource: "meta") {
                guard let id = resourceID("meta", type: item.type, candidates: [item.id] + [item.imdbID].compactMap { $0 }, for: addon) else { continue }
                group.addTask {
                    await Deadline.race(seconds: 5) {
                        try? await addon.client.meta(type: item.type, id: id)
                    }
                }
            }
            var best = item
            for await meta in group {
                guard var meta else { continue }
                meta.id = item.id
                meta.type = item.type
                if !item.name.isEmpty && item.name != "Título" { meta.name = item.name }
                meta.mergeRankingMetadata(from: item)
                meta.background = meta.background ?? item.background
                meta.logo = meta.logo ?? item.logo
                meta.genres = meta.genres ?? item.genres
                if !item.isSeries || !(meta.videos ?? []).isEmpty {
                    group.cancelAll()
                    return meta
                }
                if best == item { best = meta }
            }
            return best
        }
    }
    private func cinemetaDetail(_ item: MetaPreview) async -> MetaPreview? {
        guard let imdb = await imdbForPlayback(item),
              let addon = addons(withResource: "meta").first(where: { $0.transportURL.host == "v3-cinemeta.strem.io" }) else { return nil }
        return await Deadline.race(seconds: 4) { try? await addon.client.meta(type: item.type, id: imdb) }
    }
    func prewarm(_ item: MetaPreview, videoID: String) {
        Task { _ = await streams(item, videoID: videoID) }
    }

    func imdbForPlayback(_ item: MetaPreview) async -> String? {
        if let id = item.imdbID { return id }
        guard item.id.hasPrefix("tmdb:") else { return nil }
        if let id = imdbByMedia[item.key] { return id }
        if let id = CatalogRanking.matchingIMDb(item, in: rails.flatMap(\.items)) {
            imdbByMedia[item.key] = id
            return id
        }
        if let pending = imdbTasks[item.key] { return await pending.value }
        let task = Task<String?, Never> {
            await withTaskGroup(of: String?.self, returning: String?.self) { group in
                group.addTask { await TMDBMetadata.externalIMDb(item) }
                group.addTask { [weak self] in
                    guard let self else { return nil }
                    let candidates = await self.searchCatalogs(item.originalTitle ?? item.name, type: item.type)
                    return CatalogRanking.matchingIMDb(item, in: candidates)
                }
                for await result in group {
                    if let result { group.cancelAll(); return result }
                }
                return nil
            }
        }
        imdbTasks[item.key] = task
        let id = await task.value
        imdbTasks[item.key] = nil
        if let id { imdbByMedia[item.key] = id }
        return id
    }

    func streams(
        _ item: MetaPreview,
        videoID: String,
        reload: Bool = false,
        onUpdate: (@MainActor ([StreamSource]) -> Void)? = nil
    ) async -> [StreamSource] {
        let before = Set(addons(withResource: "stream").map(\.id))
        let initial = await streamsFromLoadedAddons(item, videoID: videoID, reload: reload, onUpdate: onUpdate)
        await waitForManifests()
        let after = Set(addons(withResource: "stream").map(\.id))
        guard !Task.isCancelled, !after.isSubset(of: before) else { return initial }
        let later = await streamsFromLoadedAddons(item, videoID: videoID, reload: reload) { partial in
            onUpdate?(StreamResolver.merge([initial, partial]))
        }
        return StreamResolver.merge([initial, later])
    }

    func waitForManifests() async {
        while loadingManifests && !Task.isCancelled {
            try? await Task.sleep(for: .milliseconds(150))
        }
    }

    nonisolated static func canonicalVideoID(_ videoID: String, imdb: String, isSeries: Bool) -> String {
        let parts = videoID.split(separator: ":")
        if isSeries, parts.count >= 3,
           Int(parts[parts.count - 2]) != nil, Int(parts[parts.count - 1]) != nil {
            return "\(imdb):\(parts[parts.count - 2]):\(parts[parts.count - 1])"
        }
        return imdb
    }

    private func streamsFromLoadedAddons(
        _ item: MetaPreview, videoID: String, reload: Bool,
        onUpdate: (@MainActor ([StreamSource]) -> Void)?
    ) async -> [StreamSource] {
        var canonical = videoID.hasPrefix("cotonet:tt") ? String(videoID.dropFirst("cotonet:".count)) : videoID
        if item.id.hasPrefix("tmdb:"), let imdb = await imdbForPlayback(item) {
            canonical = Self.canonicalVideoID(videoID, imdb: imdb, isSeries: item.isSeries)
        }
        let log = playbackLog
        let providers: [(LoadedAddon, String)] = addons(withResource: "stream").compactMap { addon in
            guard let id = resourceID("stream", type: item.type, candidates: [canonical, videoID], for: addon) else {
                log.info("\(addon.transportURL.host ?? "", privacy: .public) stream skipped: unsupported type or ID")
                return nil
            }
            return (addon, id)
        }
        let signature = providers.map { $0.0.transportURL.absoluteString }.sorted().joined(separator: "|")
        let cacheKey = "\(item.type):\(videoID)|\(canonical)|\(signature)"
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
        async let metadata = TMDBMetadata.fetch(token: TMDBMetadata.token, query: query)
        async let catalog = searchCatalogs(query, type: type)
        let (tmdbResults, catalogResults) = await (metadata, catalog)
        return CatalogRanking.unique(tmdbResults + catalogResults + rails.flatMap(\.items))
            .filter { (type == "all" || $0.type == type) && CatalogRanking.titleMatch($0, query: query) > 0 }
            .sorted {
                let left = CatalogRanking.titleMatch($0, query: query), right = CatalogRanking.titleMatch($1, query: query)
                return left == right ? CatalogRanking.earlier($0, $1) : left > right
            }
    }

    private func searchCatalogs(_ query: String, type: String) async -> [MetaPreview] {
        let providers = addons.filter { $0.enabled && $0.transportURL.host == "v3-cinemeta.strem.io" }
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
            CatalogRail(title: universe.name, addonURL: URL(string: "https://api.themoviedb.org")!, catalog: AddonCatalog(type: "movie", id: universe.id, name: universe.name), items: universe.items)
        }
        #endif
    }
}
