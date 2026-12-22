import SwiftUI

struct LibraryScreen: View {
    @EnvironmentObject private var app: AppStore
    @State private var type = "all"
    @State private var sort = "recent"
    @State private var search = ""
    @State private var favoritesOnly = false

    private var items: [MetaPreview] {
        let values = app.saved.filter { !favoritesOnly || $0.favorite }.map(\.media)
            .filter { type == "all" || $0.type == type }
            .filter { search.isEmpty || $0.name.localizedCaseInsensitiveContains(search) }
        return sort == "name" ? values.sorted { $0.name.localizedStandardCompare($1.name) == .orderedAscending } : values
    }
    private var continuing: [ProgressEntry] {
        app.progress.filter { $0.fraction < 0.95 && $0.position > 0 }
    }

    var body: some View {
        ScrollView {
            LazyVStack(alignment: .leading, spacing: 22) {
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(spacing: 10) {
                        filterButton("Guardados", selected: app.librarySection == "saved") { app.librarySection = "saved" }
                        filterButton("Continuar", selected: app.librarySection == "progress") { app.librarySection = "progress" }
                        filterButton("Histórico", selected: app.librarySection == "history") { app.librarySection = "history" }
                    }
                    .padding(.horizontal, 20)
                }
                .accessibilityIdentifier("library-section")

                switch app.librarySection {
                case "progress": progressContent
                case "history": historyContent
                default: savedContent
                }
            }
            .padding(.top, 12)
            .padding(.bottom, 28)
        }
        .floatingTabClearance()
        .navigationTitle("A minha lista")
        .background(Theme.background)
        .toolbar {
            ToolbarItem(placement: .topBarTrailing) {
                NavigationLink { SettingsScreen() } label: { Label("Definições", systemImage: "gearshape") }
            }
        }
    }

    @ViewBuilder private var savedContent: some View {
        if app.saved.isEmpty {
            emptyState(symbol: "bookmark", title: "A tua lista começa aqui",
                       detail: "Guarda filmes e séries para os encontrares facilmente.", action: "Explorar o catálogo")
        } else {
            HStack(spacing: 10) {
                Image(systemName: "magnifyingglass").foregroundStyle(.secondary)
                TextField("Pesquisar na minha lista", text: $search).autocorrectionDisabled()
                if !search.isEmpty {
                    Button { search = "" } label: { Image(systemName: "xmark.circle.fill") }
                        .accessibilityLabel("Limpar pesquisa")
                }
            }
            .padding(14)
            .background(Theme.elevated, in: RoundedRectangle(cornerRadius: 14))
            .padding(.horizontal, 20)

            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 10) {
                    filterButton("Tudo", selected: type == "all") { type = "all" }
                    filterButton("Filmes", selected: type == "movie") { type = "movie" }
                    filterButton("Séries", selected: type == "series") { type = "series" }
                    filterButton("Anime", selected: type == "anime") { type = "anime" }
                    filterButton("Favoritos", selected: favoritesOnly) { favoritesOnly.toggle() }
                }.padding(.horizontal, 20)
            }
            HStack {
                Text("\(items.count) títulos").foregroundStyle(.secondary)
                Spacer()
                Picker("Ordenar", selection: $sort) {
                    Text("Recentes").tag("recent")
                    Text("Nome").tag("name")
                }.pickerStyle(.menu)
            }.font(.subheadline).padding(.horizontal, 20)

            if items.isEmpty {
                VStack(alignment: .leading, spacing: 10) {
                    Text("Sem resultados").font(.headline)
                    Text("Experimenta outra pesquisa ou altera os filtros.").foregroundStyle(.secondary)
                    Button("Limpar filtros") { search = ""; type = "all"; favoritesOnly = false }
                }.padding(.horizontal, 20).padding(.vertical, 16)
            } else {
                MediaGrid(items: items)
            }
        }
    }

    @ViewBuilder private var progressContent: some View {
        if continuing.isEmpty {
            emptyState(symbol: "play.rectangle", title: "Ainda não começaste a ver",
                       detail: "Os filmes e episódios iniciados aparecem aqui.", action: "Explorar o catálogo")
        } else {
            VStack(spacing: 12) {
                ForEach(continuing) { entry in
                    Button {
                        if let request = entry.playbackRequest { app.startPlayback(request) }
                        else { app.selectedTitle = entry.media }
                    } label: {
                        HStack(spacing: 14) {
                            AsyncPoster(url: entry.background.flatMap(URL.init(string:)) ?? entry.poster.flatMap(URL.init(string:)), width: 400)
                                .frame(width: 126, height: 76)
                                .clipShape(RoundedRectangle(cornerRadius: 10))
                            VStack(alignment: .leading, spacing: 7) {
                                Text(entry.name).font(.headline).lineLimit(2)
                                if let episode = entry.episodeTitle { Text(episode).font(.caption).foregroundStyle(.secondary).lineLimit(1) }
                                if entry.duration > 0 {
                                    ProgressBar(progress: entry.fraction, height: 3).frame(height: 3)
                                    Text("\(Int(max(0, entry.duration - entry.position) / 60)) min restantes")
                                        .font(.caption).foregroundStyle(.secondary)
                                } else {
                                    Text("Continuar a ver").font(.caption).foregroundStyle(.secondary)
                                }
                            }
                            Spacer(minLength: 0)
                            Image(systemName: "play.fill").foregroundStyle(.white)
                        }
                        .foregroundStyle(.primary)
                        .padding(10)
                        .background(Theme.surface, in: RoundedRectangle(cornerRadius: 14))
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel("Continuar \(entry.name)")
                    .contextMenu {
                        Button("Ver informação", systemImage: "info.circle") { app.selectedTitle = entry.media }
                        Button("Remover de continuar a ver", systemImage: "trash", role: .destructive) { app.removeProgress(entry) }
                    }
                }
            }.padding(.horizontal, 20)
        }
    }

    @ViewBuilder private var historyContent: some View {
        if app.history.isEmpty {
            emptyState(symbol: "clock.arrow.circlepath", title: "Ainda não há histórico",
                       detail: "Os títulos que vires aparecem aqui.", action: "Explorar o catálogo")
        } else {
            VStack(spacing: 12) {
                ForEach(app.history) { entry in
                    Button { app.selectedTitle = entry.media } label: {
                        HStack(spacing: 14) {
                            AsyncPoster(url: entry.poster.flatMap(URL.init(string:)), width: 240)
                                .frame(width: 66, height: 94).clipShape(RoundedRectangle(cornerRadius: 8))
                            VStack(alignment: .leading, spacing: 6) {
                                Text(entry.name).font(.headline).lineLimit(2)
                                Text(entry.watchedAt, style: .date).font(.caption).foregroundStyle(.secondary)
                            }
                            Spacer()
                            Image(systemName: "chevron.right").font(.caption.weight(.semibold)).foregroundStyle(.secondary)
                        }.foregroundStyle(.primary).padding(10)
                            .background(Theme.surface, in: RoundedRectangle(cornerRadius: 14))
                    }
                    .buttonStyle(.plain)
                    .contextMenu {
                        Button("Remover do histórico", systemImage: "trash", role: .destructive) { app.removeHistory(entry) }
                    }
                }
            }.padding(.horizontal, 20)
        }
    }

    private func filterButton(_ label: String, selected: Bool, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Text(label).font(.subheadline.weight(.semibold))
                .foregroundStyle(selected ? Color.black : Color.white)
                .padding(.horizontal, 16).frame(minHeight: 44)
                .background(selected ? Color.white : Theme.elevated, in: Capsule())
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(selected ? .isSelected : [])
    }

    private func emptyState(symbol: String, title: String, detail: String, action: String) -> some View {
        VStack(spacing: 14) {
            Image(systemName: symbol).font(.system(size: 35)).foregroundStyle(.secondary)
            Text(title).font(.title3.weight(.bold)).multilineTextAlignment(.center)
            Text(detail).font(.subheadline).foregroundStyle(.secondary).multilineTextAlignment(.center)
            Button(action) { app.selection = .home }
                .font(.subheadline.weight(.semibold)).foregroundStyle(.white)
                .padding(.horizontal, 20).frame(minHeight: 44)
                .background(Theme.elevated, in: Capsule())
        }
        .frame(maxWidth: .infinity)
        .padding(.horizontal, 28).padding(.vertical, 48)
        .accessibilityElement(children: .contain)
    }
}
