import SwiftUI
import UIKit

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
    @State private var keyboardVisible = false
    var body: some View {
        ZStack {
            tabContent(.home) { NavigationStack { HomeScreen() } }
            tabContent(.cinema) { NavigationStack { CinemaScreen() } }
            tabContent(.search) { NavigationStack { SearchScreen() } }
            tabContent(.library) { NavigationStack { LibraryScreen() } }
        }
        .background(Theme.background)
        .environment(\.floatingTabClearance, keyboardVisible ? 0 : 76)
        .overlay(alignment: .bottom) {
            if !keyboardVisible { tabBar }
        }
        .environment(\.mediaNamespace, mediaNamespace)
        .environment(\.locale, Locale(identifier: app.preferences.interfaceLanguage))
        .tint(Theme.accent)
        .onReceive(NotificationCenter.default.publisher(for: UIResponder.keyboardWillShowNotification)) { _ in
            keyboardVisible = true
        }
        .onReceive(NotificationCenter.default.publisher(for: UIResponder.keyboardWillHideNotification)) { _ in
            keyboardVisible = false
        }
        .sensoryFeedback(.selection, trigger: app.selection)
        .fullScreenCover(item: $app.selectedTitle, onDismiss: app.titleDismissed) { media in
            NavigationStack { TitleScreen(media: media) }
                .modifier(MediaZoomDestination(sourceID: app.titleSource, namespace: mediaNamespace))
                .environment(\.mediaNamespace, mediaNamespace)
                .environment(\.locale, Locale(identifier: app.preferences.interfaceLanguage))
        }
        .fullScreenCover(item: $app.playback) { request in PlayerScreen(request: request).environment(\.locale, Locale(identifier: app.preferences.interfaceLanguage)) }
        .overlay(alignment: .bottom) {
            if let toast = app.toast {
                HStack {
                    Text(toast).font(.subheadline)
                    Spacer()
                    if app.removedItem != nil { Button("Desfazer") { app.undoRemove() } }
                }
                .padding().background(Theme.elevated, in: Capsule()).padding(.horizontal)
                .padding(.bottom, 64)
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

    private var tabBar: some View {
            HStack(spacing: 0) {
                ForEach(AppTab.allCases, id: \.self) { tab in
                    Button { app.selection = tab } label: {
                        VStack(spacing: 4) {
                            Image(systemName: tab.symbol).font(.system(size: 19, weight: .semibold))
                            Text(tab.title).font(.system(size: 10, weight: .semibold)).lineLimit(1)
                        }
                        .foregroundStyle(app.selection == tab ? Theme.accent : Color.white.opacity(0.74))
                        .frame(maxWidth: .infinity, minHeight: 52)
                        .background(app.selection == tab ? Color.white.opacity(0.08) : .clear, in: Capsule())
                        .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel(tab.title)
                    .accessibilityIdentifier("tab-\(tab.rawValue)")
                    .accessibilityAddTraits(app.selection == tab ? .isSelected : [])
                }
            }
            .padding(5)
            .background(.ultraThinMaterial, in: Capsule())
            .overlay(Capsule().stroke(.white.opacity(0.12), lineWidth: 1))
            .padding(.horizontal, 20)
            .padding(.bottom, 4)
    }

    private func tabContent<Content: View>(_ tab: AppTab, @ViewBuilder content: () -> Content) -> some View {
        content()
            .opacity(app.selection == tab ? 1 : 0)
            .allowsHitTesting(app.selection == tab)
            .accessibilityHidden(app.selection != tab)
    }
}

private struct FloatingTabClearanceKey: EnvironmentKey {
    static let defaultValue: CGFloat = 0
}

extension EnvironmentValues {
    var floatingTabClearance: CGFloat {
        get { self[FloatingTabClearanceKey.self] }
        set { self[FloatingTabClearanceKey.self] = newValue }
    }
}

private struct FloatingTabClearance: ViewModifier {
    @Environment(\.floatingTabClearance) private var clearance
    func body(content: Content) -> some View {
        content.contentMargins(.bottom, clearance, for: .scrollContent)
    }
}

extension View {
    func floatingTabClearance() -> some View { modifier(FloatingTabClearance()) }
}
