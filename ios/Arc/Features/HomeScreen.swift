import SwiftUI

struct HomeScreen: View {
    @EnvironmentObject private var addons: AddonStore
    @EnvironmentObject private var app: AppStore

    private var feed: HomeFeed { HomeFeed(rails: addons.rails, app: app) }

    var body: some View {
        ScrollView {
            LazyVStack(alignment: .leading, spacing: 30) {
                if addons.isLoading && addons.rails.isEmpty {
                    LoadingCatalog()
                }

                if !feed.hero.isEmpty {
                    HeroPager(items: feed.hero)
                }

                ContinueRail()

                if !feed.topMovies.isEmpty {
                    TopTenRail(title: "Filmes mais bem avaliados", items: feed.topMovies)
                }
                if !feed.topSeries.isEmpty {
                    TopTenRail(title: "Séries mais bem avaliadas", items: feed.topSeries)
                }

                UniverseRail()

                if let because = feed.becauseTitle, !feed.because.isEmpty {
                    Rail(title: "Porque viste \(because)", actionTitle: "Ver tudo", action: { app.selection = .search }) {
                        ForEach(feed.because, id: \.key) { item in
                            MediaCard(item: item)
                        }
                    }
                }

                ForEach(feed.collections.indices, id: \.self) { index in
                    let collection = feed.collections[index]
                    Rail(title: collection.title) {
                        ForEach(collection.items, id: \.key) { item in MediaCard(item: item) }
                    }
                }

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
            .padding(.vertical, 8)
        }
        .background(Theme.background)
        .navigationTitle("")
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            ToolbarItem(placement: .topBarLeading) {
                ArcMark(size: 34).accessibilityLabel("arc")
            }
            .sharedBackgroundVisibility(.hidden)
            ToolbarItem(placement: .topBarTrailing) {
                HStack(spacing: 4) {
                    NavigationLink { ExploreScreen() } label: { Label("Explorar", systemImage: "square.grid.2x2") }
                        .labelStyle(.iconOnly)
                    NavigationLink { SettingsScreen() } label: { Label("Definições", systemImage: "gearshape") }
                        .labelStyle(.iconOnly)
                }
            }
        }
        .refreshable { await addons.load() }
    }
}

/// Curation for the home screen: one hero set, one top ten, a personal rail and
/// a short, deduplicated list of catalogue rails.
struct HomeFeed {
    var hero: [MetaPreview] = []
    var topMovies: [MetaPreview] = []
    var topSeries: [MetaPreview] = []
    var collections: [(title: String, items: [MetaPreview])] = []
    var becauseTitle: String?
    var because: [MetaPreview] = []

    @MainActor
    init(rails source: [CatalogRail], app: AppStore) {
        var seen = Set<String>()
        let all = source.flatMap(\.items).filter { seen.insert($0.key).inserted }

        let rich = all.filter { $0.posterURL != nil }
        let ranked = (rich.isEmpty ? all : rich).sorted { lhs, rhs in
            let l = (lhs.logo != nil ? 2 : 0) + (lhs.imdbRating.flatMap(Double.init).map { Int($0) } ?? 0)
            let r = (rhs.logo != nil ? 2 : 0) + (rhs.imdbRating.flatMap(Double.init).map { Int($0) } ?? 0)
            return l > r
        }
        var heroKeys = Set<String>()
        var heroes: [MetaPreview] = []
        for item in ranked where heroKeys.insert(item.key).inserted {
            heroes.append(item)
            if heroes.count == 5 { break }
        }
        hero = heroes

        let rated = all.filter { ($0.imdbRating.flatMap(Double.init) ?? 0) > 0 }
            .sorted { ($0.imdbRating.flatMap(Double.init) ?? 0) > ($1.imdbRating.flatMap(Double.init) ?? 0) }
        topMovies = Array(rated.filter { !$0.isSeries }.prefix(10))
        topSeries = Array(rated.filter(\.isSeries).prefix(10))

        let movies = all.filter { !$0.isSeries && $0.posterURL != nil }
        let series = all.filter { $0.isSeries && $0.posterURL != nil }
        if !movies.isEmpty { collections.append(("Filmes", Array(movies.prefix(20)))) }
        if !series.isEmpty { collections.append(("Séries", Array(series.prefix(20)))) }
        for genre in ["Action", "Drama", "Comedy", "Sci-Fi", "Thriller", "Animation"] {
            let items = all.filter { $0.posterURL != nil && ($0.genres ?? []).contains { $0.localizedCaseInsensitiveCompare(genre) == .orderedSame } }
            if items.count >= 4 { collections.append((genre, Array(items.prefix(20)))) }
        }
        let used = Set(hero.map(\.key))

        let last = app.progress.first ?? app.history.map {
            ProgressEntry(key: $0.key, mediaId: $0.mediaId, type: $0.type, name: $0.name, position: 0, duration: 0)
        }.first
        if let last {
            let genres = Set(app.progress.first(where: { $0.key == last.key })?.genres ?? [])
            let pool = genres.isEmpty ? all : all.filter { !Set($0.genres ?? []).isDisjoint(with: genres) }
            var keys = Set<String>()
            because = pool.filter { $0.key != last.mediaId && keys.insert($0.key).inserted && !used.contains($0.key) }.prefix(12).map { $0 }
            becauseTitle = because.isEmpty ? nil : last.name
        }
    }
}

struct ContinueRail: View {
    @EnvironmentObject private var app: AppStore
    var body: some View {
        let entries = app.progress.filter { $0.fraction < 0.95 && $0.position > 0 }
        if !entries.isEmpty {
            Rail(title: "Continuar a ver", actionTitle: "Ver tudo", action: { app.selection = .library }) {
                ForEach(entries.prefix(12)) { entry in
                    Button { app.selectedTitle = entry.media } label: {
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
                            TopTenCard(rank: index + 1, title: item.name, genre: item.genres?.first, posterURL: item.posterURL, width: 138)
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
