import SwiftUI

struct SearchScreen: View {
    @EnvironmentObject private var addons: AddonStore
    @EnvironmentObject private var app: AppStore
    @State private var query = ""
    @State private var scope = "all"
    @State private var results: [MetaPreview] = []
    @State private var searching = false
    private let genres = ["Action", "Adventure", "Comedy", "Drama", "Animation", "Documentary", "Fantasy", "Science Fiction", "Thriller", "Romance"]
    private let names = ["Ação", "Aventura", "Comédia", "Drama", "Animação", "Documentário", "Fantasia", "Ficção científica", "Suspense", "Romance"]
    var body: some View {
        ScrollView {
            LazyVStack(alignment: .leading, spacing: 24) {
                if query.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
                    if !app.searches.isEmpty {
                        SectionHeader(title: "Pesquisas recentes", actionTitle: "Limpar", action: app.clearSearches)
                        ForEach(app.searches, id: \.self) { text in Button(text, systemImage: "clock") { query = text }.padding(.horizontal, 20) }
                    }
                    SectionHeader(title: "Géneros")
                    LazyVGrid(columns: [GridItem(.adaptive(minimum: 145), spacing: 12)], spacing: 12) {
                        ForEach(Array(genres.enumerated()), id: \.element) { index, genre in
                            NavigationLink {
                                GenreScreen(genre: genre, title: names[index])
                            } label: { GenreTile(name: names[index], tint: index.isMultiple(of: 2) ? Theme.accent : Theme.logoBlue) }.buttonStyle(.pressableCard)
                        }
                    }.padding(.horizontal, 20)
                    SectionHeader(title: "Catálogos")
                    ForEach(addons.rails) { rail in NavigationLink { CatalogScreen(rail: rail) } label: { Label(rail.title, systemImage: "rectangle.stack").frame(maxWidth: .infinity, alignment: .leading).padding(.vertical, 8) }.padding(.horizontal, 20) }
                } else if searching { ProgressView("A pesquisar…").frame(maxWidth: .infinity).padding(40) }
                else if results.isEmpty { ContentUnavailableView.search(text: query) }
                else { MediaGrid(items: results); Text("\(results.count) resultados").font(.footnote).foregroundStyle(.secondary).padding(.horizontal, 20) }
            }.padding(.vertical, 20)
        }
        .navigationTitle("Pesquisar").background(Theme.background)
        .searchable(text: $query, prompt: "Filmes, séries, anime")
        .searchScopes($scope) { Text("Tudo").tag("all"); Text("Filmes").tag("movie"); Text("Séries").tag("series"); Text("Anime").tag("anime") }
        .searchSuggestions { if !query.isEmpty { ForEach(app.searches.filter { $0.localizedCaseInsensitiveContains(query) }, id: \.self) { Text($0).searchCompletion($0) } } }
        .onSubmit(of: .search) { app.recordSearch(query) }
        .task(id: query + ":" + scope) {
            let value = query.trimmingCharacters(in: .whitespacesAndNewlines)
            guard !value.isEmpty else { searching = false; results = []; return }
            searching = true
            do { try await Task.sleep(for: .milliseconds(350)) } catch { return }
            let found = await addons.search(value, type: scope)
            guard !Task.isCancelled else { return }
            results = found; searching = false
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
            if loading { ProgressView("A carregar…").padding(40) }
            else if items.isEmpty { ContentUnavailableView("Sem títulos", systemImage: "film") }
            else { MediaGrid(items: items).padding(.vertical, 20) }
        }.navigationTitle(title)
        .task {
            let rails = addons.rails.filter { $0.catalog.genres.contains(genre) }
            var found: [MetaPreview] = []
            for rail in rails.prefix(4) { found += (try? await AddonClient(transportURL: rail.addonURL).catalog(type: rail.catalog.type, id: rail.catalog.id, extra: ["genre": genre])) ?? [] }
            var keys = Set<String>(); items = found.filter { keys.insert($0.key).inserted }; loading = false
        }
    }
}
