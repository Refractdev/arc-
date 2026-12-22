import SwiftUI

struct HomeScreen: View {
    @EnvironmentObject private var addons: AddonStore
    @EnvironmentObject private var app: AppStore
    @State private var retainedHero: [MetaPreview]?

    var body: some View {
        let feed = HomeFeed(rails: addons.rails, app: app, trending: addons.trendingMetadata)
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

                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(spacing: 10) {
                        NavigationLink { ExploreScreen(initialType: "series") } label: { homeFilter("Séries") }
                        NavigationLink { ExploreScreen(initialType: "movie") } label: { homeFilter("Filmes") }
                        NavigationLink { ExploreScreen() } label: { homeFilter("Explorar") }
                        NavigationLink { UniversesScreen() } label: { homeFilter("Universos") }
                    }
                    .padding(.horizontal, 20)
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

                if !feed.more.isEmpty {
                    SectionHeader(title: "Mais para explorar")
                    MediaGrid(items: feed.more)
                }

                if addons.hasMoreHome {
                    ProgressView()
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 12)
                        .task(id: addons.homePageVersion) { await addons.loadMoreHome() }
                }

                if addons.rails.isEmpty && !addons.isLoading {
                    ContentUnavailableView {
                        Label("Sem catálogos disponíveis", systemImage: "wifi.exclamationmark")
                    } description: {
                        Text("Verifica a ligação e tenta novamente.")
                    } actions: {
                        Button("Tentar novamente") { Task { await addons.load() } }
                        NavigationLink("Definições") { SettingsScreen() }
                    }
                }

            }
            .padding(.top, hero.isEmpty ? 8 : 0)
            .padding(.bottom, 8)
        }
        .floatingTabClearance()
        .ignoresSafeArea(.container, edges: hero.isEmpty ? [] : .top)
        .background(Theme.background)
        .toolbar(.hidden, for: .navigationBar)
        .overlay(alignment: .topLeading) {
            HStack(spacing: 5) {
                ArcMark(size: 28)
                Text("reelo").font(.system(size: 23, weight: .black, design: .rounded)).tracking(-1)
            }
            .foregroundStyle(.white)
            .shadow(color: .black.opacity(0.8), radius: 8)
            .padding(.leading, 20)
            .padding(.top, 8)
            .accessibilityElement(children: .ignore)
            .accessibilityLabel("Reelo")
        }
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
            let refreshed = HomeFeed(rails: addons.rails, app: app, trending: addons.trendingMetadata).hero
            if !refreshed.isEmpty { retainedHero = refreshed }
        }
    }

    private func homeFilter(_ title: String) -> some View {
        Text(title)
            .font(.subheadline.weight(.semibold))
            .foregroundStyle(.white)
            .padding(.horizontal, 17)
            .frame(minHeight: 44)
            .background(Theme.elevated, in: Capsule())
            .overlay(Capsule().stroke(.white.opacity(0.12), lineWidth: 1))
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
    var more: [MetaPreview] = []
    var becauseTitle: String?
    var because: [MetaPreview] = []
    var forYouTitle = "Para ti"
    var forYou: [MetaPreview] = []

    @MainActor
    init(rails source: [CatalogRail], app: AppStore, trending: [MetaPreview] = []) {
        let all = CatalogRanking.unique(source.flatMap(\.items)).map { TMDBMetadata.enrich($0, from: trending) }

        let popularRails = source.filter { rail in
            let identity = (rail.catalog.id + " " + rail.title).lowercased()
            return ["popular", "populares", "trending", "top10", "top_10"].contains { identity.contains($0) }
        }
        let popular = Set(popularRails.flatMap(\.items).map(\.key))
        let currentYear = Calendar.current.component(.year, from: .now)
        func current(_ item: MetaPreview) -> Bool {
            guard let year = Int(CatalogRanking.date(item).prefix(4)) else { return false }
            return (currentYear - 2...currentYear).contains(year)
        }
        let ranked = all.sorted { lhs, rhs in
            if current(lhs) != current(rhs) { return current(lhs) }
            if popular.contains(lhs.key) != popular.contains(rhs.key) { return popular.contains(lhs.key) }
            return CatalogRanking.earlier(lhs, rhs)
        }
        topMovies = Array(ranked.filter { !$0.isSeries && (popular.contains($0.key) || $0.popularity != nil) }.prefix(10))
        topSeries = Array(ranked.filter { $0.isSeries && (popular.contains($0.key) || $0.popularity != nil) }.prefix(10))

        var genreAffinity: [String: Double] = [:]
        for progress in app.progress.prefix(30) where progress.position >= 60 {
            let recency = max(0.6, 1.0 - Date().timeIntervalSince(progress.updatedAt) / (60 * 60 * 24 * 45))
            for genre in progress.genres { genreAffinity[genre.lowercased(), default: 0] += max(0.25, progress.fraction) * 2.2 * recency }
        }
        for saved in app.saved {
            for genre in saved.genres { genreAffinity[genre.lowercased(), default: 0] += 0.6 }
        }
        let preferredGenre = genreAffinity.max(by: { $0.value < $1.value })?.key
        if let preferredGenre, let display = all.flatMap({ $0.genres ?? [] }).first(where: { $0.caseInsensitiveCompare(preferredGenre) == .orderedSame }) {
            forYouTitle = "Mais de \(display.reeloGenreLabel) para ti"
        }
        let consumed = Set(app.progress.map(\.mediaId))
        let savedKeys = Set(app.saved.map(\.key))
        let watchedKeys = Set(app.history.prefix(15).map(\.key))
        let score: (MetaPreview) -> Double = { item in
            let genres = item.genres ?? []
            return genres.reduce(0.0) { $0 + (genreAffinity[$1.lowercased()] ?? 0) }
        }
        let discovery = ranked.filter { !consumed.contains($0.id) && !savedKeys.contains($0.key) && !watchedKeys.contains($0.key) }
        let rich = discovery.filter { $0.backdropURL != nil }
        hero = Array((rich.isEmpty ? discovery : rich).prefix(5))
        let heroKeys = Set(hero.map(\.key))
        topMovies.removeAll { heroKeys.contains($0.key) }
        topSeries.removeAll { heroKeys.contains($0.key) }
        let featured = heroKeys.union(topMovies.map(\.key)).union(topSeries.map(\.key))
        let recommendations = discovery.filter { !featured.contains($0.key) }
        forYou = Array(recommendations.sorted {
            let left = score($0), right = score($1)
            return left == right ? CatalogRanking.earlier($0, $1) : left > right
        }.prefix(16))
        if genreAffinity.isEmpty { forYouTitle = "Descobrir" }

        let used = featured.union(forYou.map(\.key))

        let last = app.progress.first ?? app.history.map {
            ProgressEntry(key: $0.key, mediaId: $0.mediaId, type: $0.type, name: $0.name, position: 0, duration: 0)
        }.first
        if let last {
            let genres = Set(app.progress.first(where: { $0.key == last.key })?.genres ?? [])
            let pool = genres.isEmpty ? [] : all.filter { !Set($0.genres ?? []).isDisjoint(with: genres) }
            var keys = Set<String>()
            because = pool.filter { $0.id != last.mediaId && keys.insert($0.key).inserted && !used.contains($0.key) }.prefix(12).map { $0 }
            becauseTitle = because.isEmpty ? nil : last.name
        }
        let shown = used.union(because.map(\.key))
        more = all.filter { !shown.contains($0.key) && !consumed.contains($0.id) }
    }
}

struct ContinueRail: View {
    @EnvironmentObject private var app: AppStore
    @EnvironmentObject private var addons: AddonStore
    var body: some View {
        let entries = app.progress.filter { $0.fraction < 0.95 && $0.position > 0 }
        if !entries.isEmpty {
            Rail(title: "Continuar a ver", actionTitle: "Ver tudo", action: {
                app.librarySection = "progress"
                app.selection = .library
            }) {
                ForEach(entries.prefix(12)) { entry in
                    Button {
                        if let request = entry.playbackRequest { app.startPlayback(request) }
                        else { app.presentTitle(entry.media, source: UUID()) }
                    } label: {
                        LandscapeCard(
                            title: entry.name,
                            subtitle: entry.episodeTitle ?? (entry.duration > 0 ? "\(Int(max(0, entry.duration - entry.position) / 60)) min restantes" : "Continuar a ver"),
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
    init(addonID: String? = nil, initialType: String = "all") {
        self.addonID = addonID
        _type = State(initialValue: initialType)
    }
    private var items: [MetaPreview] {
        let values = addons.rails
            .filter { addonID == nil || $0.addonURL.absoluteString == addonID }
            .flatMap(\.items)
            .filter { type == "all" || $0.type == type }
            .map { TMDBMetadata.enrich($0, from: addons.trendingMetadata) }
        return CatalogRanking.unique(values).sorted(by: CatalogRanking.earlier)
    }
    var body: some View {
        ScrollView {
            LazyVStack(alignment: .leading, spacing: 24) {
                VStack(alignment: .leading, spacing: 8) {
                    Text("Encontra a próxima história")
                        .font(.system(.title2, design: .rounded, weight: .bold))
                    Text("Filmes e séries para descobrir ao teu ritmo.")
                        .font(.subheadline).foregroundStyle(.secondary)
                }.padding(.horizontal, 20)
                MediaTypePicker(selection: $type).padding(.horizontal, 20)
                if items.isEmpty {
                    if addons.isLoading {
                        ProgressView("A carregar o catálogo…").frame(maxWidth: .infinity).padding(40)
                    } else {
                        ContentUnavailableView("Sem títulos", systemImage: "film", description: Text("Experimenta outro filtro ou tenta novamente."))
                        Button("Atualizar catálogo") { Task { await addons.load() } }
                            .padding(.horizontal, 20)
                    }
                } else {
                    SectionHeader(title: type == "series" ? "Séries para descobrir" : type == "movie" ? "Filmes para descobrir" : "Para descobrir")
                    MediaGrid(items: items)
                }
                if addons.hasMoreHome {
                    ProgressView().frame(maxWidth: .infinity).padding(.vertical, 12)
                        .task(id: addons.homePageVersion) { await addons.loadMoreHome() }
                }
            }.padding(.vertical, 20)
        }
        .floatingTabClearance()
        .navigationTitle("Explorar")
        .background(Theme.background)
    }
}

struct MediaTypePicker: View {
    @Binding var selection: String
    var body: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 10) {
                ForEach(["all", "movie", "series", "anime"], id: \.self) { value in
                    Button { selection = value } label: {
                        Text(value == "movie" ? "Filmes" : value == "series" ? "Séries" : value == "anime" ? "Anime" : "Tudo")
                            .font(.subheadline.weight(.semibold))
                            .foregroundStyle(selection == value ? Color.black : Color.white)
                            .padding(.horizontal, 18).frame(minHeight: 44)
                            .background(selection == value ? Color.white : Theme.elevated, in: Capsule())
                    }
                    .buttonStyle(.plain)
                    .accessibilityAddTraits(selection == value ? .isSelected : [])
                }
            }
        }
        .accessibilityLabel("Tipo de conteúdo")
    }
}

struct CatalogScreen: View {
    let rail: CatalogRail
    @State private var items: [MetaPreview] = []
    @State private var genre = ""
    @State private var loading = false
    @State private var hasMore = true
    @State private var error: String?
    @State private var cursor = 0
    @State private var requestID = UUID()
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
                if !loading, items.isEmpty, error == nil {
                    ContentUnavailableView("Sem títulos", systemImage: "film")
                }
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
        .floatingTabClearance()
        .navigationTitle(rail.catalog.displayName)
        .navigationBarTitleDisplayMode(.inline)
        .task(id: genre) { await load(reset: true) }
    }
    private func load(reset: Bool) async {
        guard reset || (!loading && hasMore) else { return }
        let id = UUID()
        requestID = id
        loading = true; error = nil
        if reset { cursor = 0; items = []; hasMore = true }
        defer { if requestID == id { loading = false } }
        do {
            var extra: [String: String] = [:]
            if !reset { extra["skip"] = String(cursor) }
            if !genre.isEmpty { extra["genre"] = genre }
            let result = try await AddonClient(transportURL: rail.addonURL).catalogPage(type: rail.catalog.type, id: rail.catalog.id, extra: extra)
            guard !Task.isCancelled, requestID == id else { return }
            let combined = CatalogRanking.unique(items + result)
            hasMore = rail.catalog.supportsSkip && combined.count > items.count
            cursor += result.count
            items = combined
        } catch {
            if !Task.isCancelled, requestID == id { self.error = "Não foi possível carregar o catálogo." }
        }
    }
}
