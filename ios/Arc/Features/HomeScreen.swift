import SwiftUI

struct HomeScreen: View {
    @EnvironmentObject private var addons: AddonStore
    @EnvironmentObject private var app: AppStore
    @State private var retainedHero: [MetaPreview]?

    var body: some View {
        let feed = HomeFeed(rails: addons.rails, app: app)
        let hero = retainedHero ?? feed.hero
        ScrollView {
            LazyVStack(alignment: .leading, spacing: 30) {
                if addons.isLoading && addons.rails.isEmpty {
                    LoadingCatalog()
                }

                if !hero.isEmpty {
                    HeroPager(items: hero, onSave: { item in
                        retainedHero = hero
                        app.toggleSave(item)
                    })
                }

                ContinueRail()

                if !feed.topMovies.isEmpty { TopTenRail(title: feed.topMoviesTitle, items: feed.topMovies) }
                if !feed.topSeries.isEmpty { TopTenRail(title: feed.topSeriesTitle, items: feed.topSeries) }

                if !feed.forYou.isEmpty {
                    Rail(title: feed.forYouTitle, actionTitle: "Explorar", action: { app.selection = .search }) {
                        ForEach(feed.forYou, id: \.key) { MediaCard(item: $0) }
                    }
                }

                UniverseRail()

                if let because = feed.becauseTitle, !feed.because.isEmpty {
                    Rail(title: "Porque viste \(because)", actionTitle: "Ver tudo", action: { app.selection = .search }) {
                        ForEach(feed.because, id: \.key) { item in
                            MediaCard(item: item)
                        }
                    }
                }

                ForEach(feed.rails) { CatalogRailView(rail: $0) }

                if addons.rails.isEmpty && !addons.isLoading {
                    ContentUnavailableView {
                        Label("Sem catálogos disponíveis", systemImage: "wifi.exclamationmark")
                    } description: {
                        Text("Verifica a ligação ou adiciona um addon nas Definições.")
                    } actions: {
                        Button("Tentar novamente") { Task { await addons.load() } }
                        NavigationLink("Definições") { SettingsScreen() }
                    }
                }

                if let error = addons.lastError {
                    Text(error).font(.footnote).foregroundStyle(.secondary).padding(.horizontal, 20)
                }
            }
            .padding(.top, hero.isEmpty ? 8 : 0)
            .padding(.bottom, 8)
        }
        .ignoresSafeArea(.container, edges: hero.isEmpty ? [] : .top)
        .background(Theme.background)
        .safeAreaPadding(.bottom, 78)
        .toolbar(.hidden, for: .navigationBar)
        .navigationTitle("")
        .navigationBarTitleDisplayMode(.inline)
        .onChange(of: feed.hero.map(\.key), initial: true) {
            let existing = retainedHero ?? []
            guard existing.count < 5, !feed.hero.isEmpty else { return }
            let known = Set(existing.map(\.key))
            retainedHero = Array((existing + feed.hero.filter { !known.contains($0.key) }).prefix(5))
        }
        .refreshable {
            await addons.load()
            let refreshed = HomeFeed(rails: addons.rails, app: app).hero
            if !refreshed.isEmpty { retainedHero = refreshed }
        }
    }
}

/// Curation for the home screen: one hero set, one top ten, a personal rail and
/// a short, deduplicated list of catalogue rails.
struct HomeFeed {
    var hero: [MetaPreview] = []
    var topMovies: [MetaPreview] = []
    var topSeries: [MetaPreview] = []
    var topMoviesTitle = "Populares no catálogo"
    var topSeriesTitle = "Populares no catálogo"
    var rails: [CatalogRail] = []
    var becauseTitle: String?
    var because: [MetaPreview] = []
    var forYouTitle = "Para ti"
    var forYou: [MetaPreview] = []

    @MainActor
    init(rails source: [CatalogRail], app: AppStore) {
        var seen = Set<String>()
        let all = source.flatMap(\.items).filter { seen.insert($0.key).inserted }

        let popularRails = source.filter { rail in
            let identity = (rail.catalog.id + " " + rail.title).lowercased()
            return ["popular", "populares", "trending", "top10", "top_10"].contains { identity.contains($0) }
        }
        if popularRails.contains(where: { let identity = ($0.catalog.id + $0.title).lowercased(); return identity.contains("top10") || identity.contains("top_10") }) {
            topMoviesTitle = "Top 10 filmes"
            topSeriesTitle = "Top 10 séries"
        }
        topMovies = Array(popularRails.filter { $0.catalog.type != "series" }.flatMap(\.items).uniqued(by: \.key).filter { !$0.isSeries }.prefix(10))
        topSeries = Array(popularRails.filter { $0.catalog.type == "series" }.flatMap(\.items).uniqued(by: \.key).filter(\.isSeries).prefix(10))

        let recent = Array(app.progress.prefix(12).map(\.media) + app.history.prefix(12).map(\.media))
        var genreAffinity: [String: Double] = [:]
        for saved in app.saved {
            let weight = saved.favorite ? 6.0 : 3.0
            for genre in saved.genres { genreAffinity[genre.lowercased(), default: 0] += weight }
        }
        for progress in app.progress.prefix(20) {
            let recency = max(0.6, 1.0 - Date().timeIntervalSince(progress.updatedAt) / (60 * 60 * 24 * 45))
            for genre in progress.genres { genreAffinity[genre.lowercased(), default: 0] += max(0.25, progress.fraction) * 2.2 * recency }
        }
        for item in recent { for genre in item.genres ?? [] { genreAffinity[genre.lowercased(), default: 0] += 1.2 } }
        for query in app.searches.prefix(12) {
            let q = query.folding(options: [.diacriticInsensitive, .caseInsensitive], locale: .current)
            for item in all where item.name.folding(options: [.diacriticInsensitive, .caseInsensitive], locale: .current).contains(q) {
                for genre in item.genres ?? [] { genreAffinity[genre.lowercased(), default: 0] += 1.6 }
            }
            for genre in Set(all.flatMap { $0.genres ?? [] }) where q.contains(genre.folding(options: [.diacriticInsensitive, .caseInsensitive], locale: .current)) {
                genreAffinity[genre.lowercased(), default: 0] += 4.0
            }
        }
        let preferredGenre = genreAffinity.max(by: { $0.value < $1.value })?.key
        if let preferredGenre, let display = all.flatMap({ $0.genres ?? [] }).first(where: { $0.caseInsensitiveCompare(preferredGenre) == .orderedSame }) {
            forYouTitle = "Mais de \(display) para ti"
        }
        let consumed = Set(app.progress.map(\.mediaId))
        let savedKeys = Set(app.saved.map(\.key))
        let watchedKeys = Set(app.history.prefix(15).map(\.key))
        let score: (MetaPreview) -> Double = { item in
            let genres = item.genres ?? []
            let affinity = genres.reduce(0.0) { $0 + (genreAffinity[$1.lowercased()] ?? 0) }
            let recentlyViewed = recent.contains { $0.key == item.key } ? 0.5 : 0
            let artwork = item.backdropURL != nil ? 0.18 : 0
            return affinity + recentlyViewed + artwork
        }
        let discovery = all.filter { !consumed.contains($0.id) && !savedKeys.contains($0.key) && !watchedKeys.contains($0.key) }
            .sorted { lhs, rhs in score(lhs) == score(rhs) ? lhs.name.localizedStandardCompare(rhs.name) == .orderedAscending : score(lhs) > score(rhs) }
        let rich = discovery.filter { $0.backdropURL != nil }
        let ranked = rich.isEmpty ? discovery : rich
        // Rotate the lead title by local search affinity and calendar day so the same
        // highest-rated catalogue entry does not dominate every launch.
        let day = Calendar.current.ordinality(of: .day, in: .era, for: .now) ?? 0
        let offset = ranked.isEmpty ? 0 : day % min(ranked.count, 5)
        hero = Array((Array(ranked.dropFirst(offset)) + Array(ranked.prefix(offset))).prefix(5))
        let heroKeys = Set(hero.map(\.key))
        forYou = Array(discovery.filter { !heroKeys.contains($0.key) }.prefix(16))

        var used = heroKeys.union(topMovies.map(\.key)).union(topSeries.map(\.key)).union(forYou.map(\.key))
        rails = source
            .filter { $0.items.count >= 5 }
            .map { rail in
                var copy = rail
                copy.items = rail.items.filter { used.insert($0.key).inserted }
                return copy
            }
            .filter { $0.items.count >= 4 }
            .prefix(6)
            .map { $0 }

        let last = app.progress.first ?? app.history.map {
            ProgressEntry(key: $0.key, mediaId: $0.mediaId, type: $0.type, name: $0.name, position: 0, duration: 0)
        }.first
        if let last {
            let genres = Set(app.progress.first(where: { $0.key == last.key })?.genres ?? [])
            let pool = genres.isEmpty ? all : all.filter { !Set($0.genres ?? []).isDisjoint(with: genres) }
            var keys = Set<String>()
            because = pool.filter { $0.id != last.mediaId && keys.insert($0.key).inserted && !used.contains($0.key) }.prefix(12).map { $0 }
            becauseTitle = because.isEmpty ? nil : last.name
        }
    }
}

private extension Array {
    func uniqued<Key: Hashable>(by keyPath: KeyPath<Element, Key>) -> [Element] {
        var seen = Set<Key>()
        return filter { seen.insert($0[keyPath: keyPath]).inserted }
    }
}

struct ContinueRail: View {
    @EnvironmentObject private var app: AppStore
    @EnvironmentObject private var addons: AddonStore
    var body: some View {
        let entries = app.progress.filter { $0.fraction < 0.95 && $0.position > 0 }
        if !entries.isEmpty {
            Rail(title: "Continuar a ver", actionTitle: "Ver tudo", action: { app.selection = .library }) {
                ForEach(entries.prefix(12)) { entry in
                    Button {
                        if let request = entry.playbackRequest { app.startPlayback(request) }
                        else { app.presentTitle(entry.media, source: UUID()) }
                    } label: {
                        LandscapeCard(
                            title: entry.name,
                            subtitle: entry.episodeTitle ?? "\(Int(max(0, entry.duration - entry.position) / 60)) min restantes",
                            progress: entry.fraction,
                            imageURL: entry.background.flatMap(URL.init(string:)),
                            fallbackURL: entry.poster.flatMap(URL.init(string:))
                        )
                    }
                    .buttonStyle(.pressableCard)
                }
            }
            .task(id: Array(entries.prefix(2).map(\.key))) {
                for entry in entries.prefix(2) {
                    if let request = entry.playbackRequest { addons.prewarm(request.media, videoID: request.videoID) }
                }
            }
        }
    }
}

struct TopTenRail: View {
    let title: String
    let items: [MetaPreview]
    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            SectionHeader(title: title)
            ScrollView(.horizontal, showsIndicators: false) {
                LazyHStack(alignment: .bottom, spacing: 10) {
                    ForEach(Array(items.enumerated()), id: \.element.key) { index, item in
                        Button { app.presentTitle(item, source: UUID()) } label: {
                            TopTenCard(rank: index + 1, title: item.name, posterURL: item.posterURL, width: 138)
                        }
                        .buttonStyle(.pressableCard)
                    }
                }
                .scrollTargetLayout()
            }
            .contentMargins(.horizontal, 20, for: .scrollContent)
            .scrollTargetBehavior(.viewAligned)
        }
    }
    @EnvironmentObject private var app: AppStore
}

struct UniverseRail: View {
    var body: some View {
        if !Universe.all.isEmpty {
            VStack(alignment: .leading, spacing: 12) {
                NavigationLink { UniversesScreen() } label: {
                    HStack(alignment: .firstTextBaseline) {
                        Text("Universos")
                            .font(.title3.weight(.bold))
                            .tracking(-0.3)
                        Spacer()
                        Text("Ver tudo").font(.caption.weight(.semibold)).foregroundStyle(.secondary)
                        Image(systemName: "chevron.right").font(.caption.weight(.bold)).foregroundStyle(.tertiary)
                    }
                    .foregroundStyle(.primary)
                }
                .padding(.horizontal, 20)
                .accessibilityLabel("Universos")

                ScrollView(.horizontal, showsIndicators: false) {
                    LazyHStack(spacing: 12) {
                        ForEach(Universe.all) { universe in
                            NavigationLink {
                                UniverseDetail(universe: universe)
                            } label: {
                                UniverseCard(
                                    name: universe.name,
                                    count: universe.items.count,
                                    imageURL: URL(string: universe.backdrop)
                                )
                            }
                            .buttonStyle(.pressableCard)
                        }
                    }
                }
                .contentMargins(.horizontal, 20, for: .scrollContent)
            }
        }
    }
}

struct ExploreScreen: View {
    @EnvironmentObject private var addons: AddonStore
    var addonID: String? = nil
    @State private var type = "all"
    private var rails: [CatalogRail] {
        addons.rails.filter { (addonID == nil || $0.addonURL.absoluteString == addonID) && (type == "all" || $0.catalog.type == type) }
    }
    var body: some View {
        ScrollView {
            LazyVStack(spacing: 28) {
                MediaTypePicker(selection: $type).padding(.horizontal, 20)
                if let first = rails.first { HeroPager(items: Array(first.items.prefix(4))) }
                ForEach(rails) { CatalogRailView(rail: $0) }
                if rails.isEmpty {
                    ContentUnavailableView("Sem títulos", systemImage: "film", description: Text("Este serviço não oferece catálogos para o filtro escolhido."))
                }
            }.padding(.vertical, 16)
        }
        .navigationTitle("Explorar")
        .background(Theme.background)
    }
}

struct MediaTypePicker: View {
    @Binding var selection: String
    var body: some View {
        Picker("Tipo", selection: $selection) {
            Text("Tudo").tag("all"); Text("Filmes").tag("movie"); Text("Séries").tag("series"); Text("Anime").tag("anime")
        }
        .pickerStyle(.segmented)
    }
}

struct CatalogScreen: View {
    let rail: CatalogRail
    @State private var items: [MetaPreview] = []
    @State private var genre = ""
    @State private var loading = false
    @State private var hasMore = true
    @State private var error: String?
    var body: some View {
        ScrollView {
            LazyVStack(spacing: 20) {
                if !rail.catalog.genres.isEmpty {
                    Picker("Género", selection: $genre) {
                        Text("Todos").tag("")
                        ForEach(rail.catalog.genres, id: \.self) { Text($0).tag($0) }
                    }
                    .pickerStyle(.menu)
                    .tint(.white)
                }
                MediaGrid(items: items)
                if loading { ProgressView() }
                if let error {
                    Text(error).foregroundStyle(.secondary)
                    Button("Tentar novamente") { Task { await load(reset: items.isEmpty) } }
                }
                if !loading && hasMore {
                    Button("Carregar mais") { Task { await load(reset: false) } }
                        .buttonStyle(.bordered)
                        .tint(.white)
                }
            }.padding(.vertical, 16)
        }
        .navigationTitle(rail.catalog.displayName)
        .navigationBarTitleDisplayMode(.inline)
        .task(id: genre) { await load(reset: true) }
    }
    private func load(reset: Bool) async {
        guard !loading else { return }
        loading = true; error = nil
        defer { loading = false }
        do {
            var extra: [String: String] = [:]
            if !reset { extra["skip"] = String(items.count) }
            if !genre.isEmpty { extra["genre"] = genre }
            let result = try await AddonClient(transportURL: rail.addonURL).catalog(type: rail.catalog.type, id: rail.catalog.id, extra: extra)
            if Task.isCancelled { return }
            var seen = Set(reset ? [] : items.map(\.key))
            let fresh = result.filter { seen.insert($0.key).inserted }
            if reset { items = fresh } else { items += fresh }
            hasMore = !fresh.isEmpty && !result.isEmpty
        } catch {
            if !Task.isCancelled { self.error = "Não foi possível carregar o catálogo." }
        }
    }
}
