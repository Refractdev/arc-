import SwiftUI

struct HomeScreen: View {
    @EnvironmentObject private var addons: AddonStore
    @EnvironmentObject private var app: AppStore
    private var featured: [MetaPreview] { Array(addons.rails.first(where: { !$0.items.isEmpty })?.items.prefix(5) ?? []) }
    var body: some View {
        ScrollView {
            LazyVStack(alignment: .leading, spacing: 28) {
                if addons.isLoading && addons.rails.isEmpty { LoadingCatalog() }
                if !featured.isEmpty { HeroPager(items: featured) }
                ContinueRail()
                HStack {
                    NavigationLink { ExploreScreen() } label: { Label("Explorar", systemImage: "square.grid.2x2") }
                    Spacer()
                    NavigationLink { UniversesScreen() } label: { Label("Universos", systemImage: "sparkles") }
                }.buttonStyle(.bordered).padding(.horizontal, 20)
                if !addons.addons.isEmpty {
                    Rail(title: "Serviços") {
                        ForEach(addons.addons.filter(\.enabled)) { addon in
                            NavigationLink { ExploreScreen(addonID: addon.id) } label: {
                                VStack(spacing: 8) {
                                    AsyncPoster(url: addon.manifest.logo.flatMap(URL.init(string:)), symbol: "puzzlepiece.extension")
                                        .frame(width: 72, height: 72).clipShape(RoundedRectangle(cornerRadius: 16))
                                    Text(addon.manifest.name).font(.caption).lineLimit(2).frame(width: 90)
                                }
                            }.buttonStyle(.pressableCard)
                        }
                    }
                }
                ForEach(addons.rails.prefix(8)) { CatalogRailView(rail: $0) }
                if addons.rails.isEmpty && !addons.isLoading {
                    ContentUnavailableView {
                        Label("Sem catálogos disponíveis", systemImage: "wifi.exclamationmark")
                    } description: { Text("Verifica a ligação ou adiciona um addon nas Definições.") } actions: {
                        Button("Tentar novamente") { Task { await addons.load() } }
                        NavigationLink("Definições") { SettingsScreen() }
                    }
                }
                if let error = addons.lastError { Text(error).font(.footnote).foregroundStyle(.secondary).padding(.horizontal, 20) }
            }.padding(.vertical, 16)
        }
        .background(Theme.background).navigationTitle("Início")
        .toolbar {
            ToolbarItem(placement: .topBarLeading) { ArcMark(size: 36).accessibilityLabel("arc") }.sharedBackgroundVisibility(.hidden)
            ToolbarItem(placement: .topBarTrailing) { NavigationLink { SettingsScreen() } label: { Label("Definições", systemImage: "gearshape") } }
        }
        .refreshable { await addons.load() }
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
                        LandscapeCard(title: entry.name, subtitle: "\(Int(max(0, entry.duration - entry.position) / 60)) min restantes", progress: entry.fraction, imageURL: (entry.background ?? entry.poster).flatMap(URL.init(string:)))
                    }.buttonStyle(.pressableCard)
                }
            }
        }
    }
}
struct ExploreScreen: View {
    @EnvironmentObject private var addons: AddonStore
    var addonID: String? = nil
    @State private var type = "all"
    private var rails: [CatalogRail] { addons.rails.filter { (addonID == nil || $0.addonURL.absoluteString == addonID) && (type == "all" || $0.catalog.type == type) } }
    var body: some View {
        ScrollView {
            LazyVStack(spacing: 28) {
                MediaTypePicker(selection: $type).padding(.horizontal, 20)
                if let first = rails.first { HeroPager(items: Array(first.items.prefix(3))) }
                ForEach(rails) { CatalogRailView(rail: $0) }
                if rails.isEmpty { ContentUnavailableView("Sem títulos", systemImage: "film", description: Text("Este serviço não oferece catálogos para o filtro escolhido.")) }
            }.padding(.vertical, 16)
        }.navigationTitle("Explorar").background(Theme.background)
    }
}
struct MediaTypePicker: View {
    @Binding var selection: String
    var body: some View {
        Picker("Tipo", selection: $selection) {
            Text("Tudo").tag("all"); Text("Filmes").tag("movie"); Text("Séries").tag("series"); Text("Anime").tag("anime")
        }.pickerStyle(.segmented)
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
                    Picker("Género", selection: $genre) { Text("Todos").tag(""); ForEach(rail.catalog.genres, id: \.self) { Text($0).tag($0) } }.pickerStyle(.menu)
                }
                MediaGrid(items: items)
                if loading { ProgressView() }
                if let error { Text(error).foregroundStyle(.secondary); Button("Tentar novamente") { Task { await load(reset: items.isEmpty) } } }
                if !loading && hasMore { Button("Carregar mais") { Task { await load(reset: false) } }.buttonStyle(.bordered) }
            }.padding(.vertical, 16)
        }.navigationTitle(rail.catalog.displayName).navigationBarTitleDisplayMode(.inline)
        .task(id: genre) { await load(reset: true) }
    }
    private func load(reset: Bool) async {
        guard !loading else { return }; loading = true; error = nil
        defer { loading = false }
        do {
            var extra: [String: String] = [:]
            if !reset { extra["skip"] = String(items.count) }
            if !genre.isEmpty { extra["genre"] = genre }
            let result = try await AddonClient(transportURL: rail.addonURL).catalog(type: rail.catalog.type, id: rail.catalog.id, extra: extra)
            if Task.isCancelled { return }
            var seen = Set(reset ? [] : items.map(\.key)); let fresh = result.filter { seen.insert($0.key).inserted }
            if reset { items = fresh } else { items += fresh }
            hasMore = !fresh.isEmpty && !result.isEmpty
        } catch { if !Task.isCancelled { self.error = "Não foi possível carregar o catálogo." } }
    }
}
