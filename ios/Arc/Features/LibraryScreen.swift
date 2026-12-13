import SwiftUI

struct LibraryScreen: View {
    @EnvironmentObject private var app: AppStore
    @State private var tab = "saved"
    @State private var type = "all"
    @State private var sort = "recent"
    @State private var search = ""
    private var items: [MetaPreview] {
        let values = app.saved.filter { sort != "favorites" || $0.favorite }.map(\.media)
            .filter { type == "all" || $0.type == type }
            .filter { search.isEmpty || $0.name.localizedCaseInsensitiveContains(search) }
        return sort == "name" ? values.sorted { $0.name.localizedStandardCompare($1.name) == .orderedAscending } : values
    }
    var body: some View {
        VStack(spacing: 0) {
            Picker("Biblioteca", selection: $tab) { Text("Guardados").tag("saved"); Text("Continuar").tag("progress"); Text("Histórico").tag("history") }.pickerStyle(.segmented).padding(.horizontal, 20).padding(.vertical, 12)
            if tab == "saved" {
                ScrollView {
                    LazyVStack(alignment: .leading, spacing: 20) {
                        HStack(spacing: 10) {
                            Image(systemName: "magnifyingglass").foregroundStyle(.secondary)
                            TextField("Pesquisar na minha lista", text: $search)
                                .autocorrectionDisabled()
                            if !search.isEmpty {
                                Button { search = "" } label: { Image(systemName: "xmark.circle.fill") }
                                    .accessibilityLabel("Limpar pesquisa")
                            }
                        }
                        .padding(14)
                        .background(.white.opacity(0.09), in: RoundedRectangle(cornerRadius: 14))
                        .padding(.horizontal, 20)
                        MediaTypePicker(selection: $type).padding(.horizontal, 20)
                        HStack {
                            Text("\(items.count) títulos").foregroundStyle(.secondary)
                            Spacer()
                            Picker("Ordenar", selection: $sort) { Text("Recentes").tag("recent"); Text("Nome").tag("name"); Text("Favoritos").tag("favorites") }.pickerStyle(.menu)
                        }.padding(.horizontal, 20)
                        if items.isEmpty { empty.frame(maxWidth: .infinity).padding(.top, 32) } else { MediaGrid(items: items) }
                    }.padding(.bottom, 20)
                }
            } else if tab == "progress" {
                List {
                    ForEach(app.progress.filter { $0.fraction < 0.95 }) { item in
                        Button { app.selectedTitle = item.media } label: {
                            HStack(spacing: 14) {
                                AsyncPoster(url: item.poster.flatMap(URL.init(string:)), width: 300)
                                    .frame(width: 70, height: 100).clipShape(RoundedRectangle(cornerRadius: 8))
                                VStack(alignment: .leading, spacing: 8) {
                                    Text(item.name).font(.headline).foregroundStyle(.primary)
                                    ProgressView(value: item.fraction).tint(.white)
                                    Text("\(Int(item.position / 60)) de \(Int(item.duration / 60)) min").font(.caption).foregroundStyle(.secondary)
                                }
                            }.padding(.vertical, 4)
                        }.swipeActions { Button("Remover", role: .destructive) { app.removeProgress(item) } }
                    }
                    if app.progress.filter({ $0.fraction < 0.95 }).isEmpty { empty }
                }.listStyle(.plain)
            } else {
                List {
                    ForEach(app.history) { item in
                        Button { app.selectedTitle = item.media } label: {
                            HStack {
                                AsyncPoster(url: item.poster.flatMap(URL.init(string:))).frame(width: 72, height: 44).clipShape(RoundedRectangle(cornerRadius: 8))
                                VStack(alignment: .leading) { Text(item.name).foregroundStyle(.primary); Text(item.watchedAt, style: .date).font(.caption).foregroundStyle(.secondary) }
                            }
                        }.swipeActions { Button("Remover", role: .destructive) { app.removeHistory(item) } }
                    }
                    if app.history.isEmpty { empty }
                }.listStyle(.plain)
            }
        }.navigationTitle("A minha lista").background(Theme.background)
        .toolbar { ToolbarItem(placement: .topBarTrailing) { NavigationLink { SettingsScreen() } label: { Label("Definições", systemImage: "gearshape") } } }
    }
    private var empty: some View {
        ContentUnavailableView { Label("Ainda não há títulos", systemImage: "bookmark") } description: { Text("Guarda um título ou começa a ver para o encontrares aqui.") } actions: { Button("Explorar o catálogo") { app.selection = .home } }
    }
}
