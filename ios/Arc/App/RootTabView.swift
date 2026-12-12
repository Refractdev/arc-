import SwiftUI

enum AppTab: String, CaseIterable, Hashable {
    case home, cinema, search, library
    var title: String {
        switch self { case .home: "Início"; case .cinema: "Sala"; case .search: "Pesquisar"; case .library: "Lista" }
    }
    var symbol: String {
        switch self { case .home: "house.fill"; case .cinema: "film.fill"; case .search: "magnifyingglass"; case .library: "bookmark.fill" }
    }
}
struct RootTabView: View {
    @EnvironmentObject private var app: AppStore
    @Namespace private var mediaNamespace
    @EnvironmentObject private var room: CinemaSession
    var body: some View {
        TabView(selection: $app.selection) {
            Tab("Início", systemImage: "house.fill", value: AppTab.home) { NavigationStack { HomeScreen() } }
            Tab("Sala", systemImage: "film.fill", value: AppTab.cinema) { NavigationStack { CinemaScreen() } }
            Tab("Pesquisar", systemImage: "magnifyingglass", value: AppTab.search) { NavigationStack { SearchScreen() } }
            Tab("Lista", systemImage: "bookmark.fill", value: AppTab.library) { NavigationStack { LibraryScreen() } }
        }
        .environment(\.mediaNamespace, mediaNamespace)
        .environment(\.locale, Locale(identifier: app.preferences.interfaceLanguage))
        .tint(Theme.accent)
        .toolbarBackground(Color.black, for: .tabBar)
        .toolbarBackground(.visible, for: .tabBar)
        .sensoryFeedback(.selection, trigger: app.selection)
        .sheet(item: $app.selectedTitle, onDismiss: app.titleDismissed) { media in
            NavigationStack { TitleScreen(media: media) }
                .modifier(MediaZoomDestination(sourceID: app.titleSource, namespace: mediaNamespace))
                .environment(\.mediaNamespace, mediaNamespace)
                .environment(\.locale, Locale(identifier: app.preferences.interfaceLanguage))
                .presentationDetents([.large]).presentationDragIndicator(.visible)
        }
        .fullScreenCover(item: $app.playback) { request in PlayerScreen(request: request).environment(\.locale, Locale(identifier: app.preferences.interfaceLanguage)) }
        .safeAreaInset(edge: .bottom) {
            if let toast = app.toast {
                HStack {
                    Text(toast).font(.subheadline)
                    Spacer()
                    if app.removedItem != nil { Button("Desfazer") { app.undoRemove() } }
                }
                .padding().background(.regularMaterial, in: Capsule()).padding(.horizontal)
                .accessibilityElement(children: .contain)
            }
        }
        .alert("Não foi possível concluir", isPresented: Binding(get: { app.error != nil }, set: { if !$0 { app.error = nil } })) { Button("OK") { app.error = nil } } message: { Text(app.error ?? "") }
        .onOpenURL { url in
            guard url.scheme == "arc" else { return }
            if url.host == "cinema", let code = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems?.first(where: { $0.name == "code" })?.value {
                app.selection = .cinema; room.joinCode = code
            } else if url.host == "title", let c = URLComponents(url: url, resolvingAgainstBaseURL: false) {
                let id = c.queryItems?.first { $0.name == "id" }?.value ?? ""
                let type = c.queryItems?.first { $0.name == "type" }?.value ?? "movie"
                if !id.isEmpty { app.selectedTitle = MetaPreview(id: id, type: type, name: "Título") }
            }
        }
    }
}
