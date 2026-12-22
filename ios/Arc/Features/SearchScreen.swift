import SwiftUI

struct SearchScreen: View {
    @EnvironmentObject private var addons: AddonStore
    @EnvironmentObject private var app: AppStore
    @State private var query = ""
    @State private var scope = "all"
    @State private var results: [MetaPreview] = []
    @State private var searching = false
    @FocusState private var searchFocused: Bool

    private var showcase: [GenreShowcase] { GenreShowcase.build(from: addons.rails) }
    private var recent: [SearchMemory] { SearchMemory.build(queries: app.searches, rails: addons.rails, app: app) }

    var body: some View {
        ScrollView {
            LazyVStack(alignment: .leading, spacing: 26) {
                HStack(spacing: 12) {
                    Image(systemName: "magnifyingglass").foregroundStyle(.secondary)
                    TextField("Filmes, séries, anime", text: $query)
                        .focused($searchFocused)
                        .submitLabel(.search)
                        .autocorrectionDisabled()
                        .onSubmit { app.recordSearch(query); searchFocused = false }
                    if !query.isEmpty {
                        Button { query = "" } label: { Image(systemName: "xmark.circle.fill") }
                            .accessibilityLabel("Limpar pesquisa")
                    }
                }
                .padding(.horizontal, 16).frame(minHeight: 50)
                .background(Theme.elevated, in: RoundedRectangle(cornerRadius: 16))
                .padding(.horizontal, 20)
                if !query.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
                    MediaTypePicker(selection: $scope).padding(.horizontal, 20)
                }
                if query.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
                    if !recent.isEmpty {
                        SectionHeader(title: "Pesquisas recentes", actionTitle: "Limpar", action: app.clearSearches)
                        ScrollView(.horizontal, showsIndicators: false) {
                            LazyHStack(alignment: .top, spacing: 12) {
                                ForEach(recent) { entry in
                                    Button { query = entry.query } label: {
                                        PosterCard(
                                            title: entry.query,
                                            subtitle: entry.subtitle,
                                            posterURL: entry.posterURL,
                                            width: 104
                                        )
                                    }
                                    .buttonStyle(.pressableCard)
                                    .contextMenu {
                                        Button("Remover pesquisa", systemImage: "xmark.circle", role: .destructive) {
                                            app.removeSearch(entry.query)
                                        }
                                    }
                                }
                            }
                            .padding(.horizontal, 20)
                        }
                    }

                    SectionHeader(title: "Géneros")
                    if showcase.isEmpty {
                        Text("Os géneros aparecem quando o catálogo estiver disponível.")
                            .font(.subheadline)
                            .foregroundStyle(.secondary)
                            .padding(.horizontal, 20)
                    }
                    LazyVGrid(columns: [GridItem(.adaptive(minimum: 155), spacing: 12)], spacing: 12) {
                        ForEach(showcase) { genre in
                            NavigationLink {
                                GenreScreen(genre: genre.english, title: genre.portuguese)
                            } label: {
                                GenreTile(
                                    name: genre.portuguese,
                                    symbol: genre.symbol,
                                    imageURL: genre.posterURL
                                )
                            }
                            .buttonStyle(.pressableCard)
                        }
                    }
                    .padding(.horizontal, 20)

                } else if searching {
                    ProgressView("A pesquisar…").frame(maxWidth: .infinity).padding(40)
                } else if results.isEmpty {
                    ContentUnavailableView.search(text: query)
                } else {
                    MediaGrid(items: results) { item in
                        app.recordSearch(query)
                        app.recordSearch(item.name)
                    }
                    Text("\(results.count) resultados")
                        .font(.footnote)
                        .foregroundStyle(.secondary)
                        .padding(.horizontal, 20)
                }
            }.padding(.vertical, 20)
        }
        .floatingTabClearance()
        .navigationTitle("Pesquisar")
        .background(Theme.background)
        .scrollDismissesKeyboard(.interactively)
        .task(id: query + ":" + scope) {
            let value = query.trimmingCharacters(in: .whitespacesAndNewlines)
            guard !value.isEmpty else { searching = false; results = []; return }
            searching = true
            do { try await Task.sleep(for: .milliseconds(350)) } catch { return }
            let found = await addons.search(value, type: scope)
            guard !Task.isCancelled else { return }
            results = found
            searching = false
            if !found.isEmpty { app.recordSearch(value) }
        }
    }
}

struct SearchMemory: Identifiable {
    var id: String { query }
    let query: String
    let posterURL: URL?
    let subtitle: String?

    @MainActor
    static func build(queries: [String], rails: [CatalogRail], app: AppStore) -> [SearchMemory] {
        let all = rails.flatMap(\.items)
        return queries.prefix(10).map { text in
            let match = all.first { $0.name.localizedCaseInsensitiveContains(text) }
                ?? app.history.first { $0.name.localizedCaseInsensitiveContains(text) }?.media
            return SearchMemory(query: text, posterURL: match?.posterURL, subtitle: match?.year)
        }
    }
}

struct GenreShowcase: Identifiable {
    var id: String { english }
    let english: String
    let portuguese: String
    let symbol: String
    let posterURL: URL?

    static let catalogue: [(String, String, String)] = [
        ("Action", "Ação", "flame.fill"),
        ("Adventure", "Aventura", "map.fill"),
        ("Animation", "Animação", "paintbrush.fill"),
        ("Comedy", "Comédia", "face.smiling.fill"),
        ("Crime", "Crime", "lock.fill"),
        ("Documentary", "Documentário", "camera.fill"),
        ("Drama", "Drama", "theatermasks.fill"),
        ("Family", "Família", "figure.2.and.child.holdinghands"),
        ("Fantasy", "Fantasia", "crown.fill"),
        ("Horror", "Terror", "moon.fill"),
        ("Mystery", "Mistério", "magnifyingglass"),
        ("Romance", "Romance", "heart.fill"),
        ("Science Fiction", "Ficção científica", "atom"),
        ("Thriller", "Suspense", "bolt.fill"),
        ("War", "Guerra", "shield.lefthalf.filled"),
        ("Western", "Faroeste", "sun.dust.fill")
    ]

    static func build(from rails: [CatalogRail]) -> [GenreShowcase] {
        let all = rails.flatMap(\.items)
        var usedPosters = Set<String>()
        return catalogue.compactMap { english, portuguese, symbol in
            guard let match = all.first(where: { item in
                (item.genres ?? []).contains { $0.localizedCaseInsensitiveCompare(english) == .orderedSame }
                    && item.posterURL != nil
                    && !usedPosters.contains(item.key)
            }), let posterURL = match.posterURL else { return nil }
            usedPosters.insert(match.key)
            return GenreShowcase(english: english, portuguese: portuguese, symbol: symbol, posterURL: posterURL)
        }
    }
}

struct GenreScreen: View {
    @EnvironmentObject private var addons: AddonStore
    let genre: String
    let title: String
    @State private var items: [MetaPreview] = []
    @State private var loading = true
    var body: some View {
        ScrollView {
            if loading {
                ProgressView("A carregar…").padding(40)
            } else if items.isEmpty {
                ContentUnavailableView("Sem títulos", systemImage: "film")
            } else {
                MediaGrid(items: items).padding(.vertical, 20)
            }
        }
        .floatingTabClearance()
        .navigationTitle(title)
        .task {
            let aliases = Set([title, genre].map(CatalogRanking.normalized))
            let rails = addons.rails
            let local = rails.flatMap(\.items).filter { item in
                (item.genres ?? []).contains { aliases.contains(CatalogRanking.normalized($0)) }
            }
            let found = await withTaskGroup(of: [MetaPreview].self) { group in
                for rail in rails.filter({ $0.catalog.genres.contains { aliases.contains(CatalogRanking.normalized($0)) } }).prefix(4) {
                    guard let value = rail.catalog.genres.first(where: { aliases.contains(CatalogRanking.normalized($0)) }) else { continue }
                    group.addTask {
                        await Deadline.race(seconds: 5) {
                            try? await AddonClient(transportURL: rail.addonURL).catalog(
                                type: rail.catalog.type, id: rail.catalog.id, extra: ["genre": value]
                            )
                        } ?? []
                    }
                }
                var result: [MetaPreview] = []
                for await page in group { result += page }
                return result
            }
            guard !Task.isCancelled else { return }
            items = CatalogRanking.unique(local + found)
            loading = false
        }
    }
}
