import SwiftUI

enum AppTab: String, CaseIterable, Hashable {
    case home
    case cinema
    case search
    case library

    var title: String {
        switch self {
        case .home: return "Início"
        case .cinema: return "Sala"
        case .search: return "Pesquisar"
        case .library: return "Lista"
        }
    }

    var symbol: String {
        switch self {
        case .home: return "house.fill"
        case .cinema: return "film.fill"
        case .search: return "magnifyingglass"
        case .library: return "bookmark.fill"
        }
    }

    var phase: Int {
        switch self {
        case .home: return 4
        case .cinema: return 9
        case .search: return 6
        case .library: return 6
        }
    }
}

struct RootTabView: View {
    @State private var selection: AppTab = .home

    var body: some View {
        TabView(selection: $selection) {
            Tab(AppTab.home.title, systemImage: AppTab.home.symbol, value: AppTab.home) {
                PlaceholderScreen(tab: .home)
            }
            Tab(AppTab.cinema.title, systemImage: AppTab.cinema.symbol, value: AppTab.cinema) {
                PlaceholderScreen(tab: .cinema)
            }
            Tab(AppTab.search.title, systemImage: AppTab.search.symbol, value: AppTab.search) {
                PlaceholderScreen(tab: .search)
            }
            Tab(AppTab.library.title, systemImage: AppTab.library.symbol, value: AppTab.library) {
                PlaceholderScreen(tab: .library)
            }
        }
        .tint(Theme.accent)
    }
}

#Preview {
    RootTabView()
        .preferredColorScheme(.dark)
}
