import SwiftUI

struct PlaceholderScreen: View {
    let tab: AppTab

    var body: some View {
        NavigationStack {
            ZStack {
                Theme.background.ignoresSafeArea()

                VStack(spacing: 18) {
                    ArcMark(size: 92)

                    VStack(spacing: 6) {
                        Text(tab.title)
                            .font(.largeTitle.weight(.bold))
                            .tracking(-0.5)
                            .foregroundStyle(Theme.textPrimary)

                        Text("Ecrã em construção")
                            .font(.subheadline)
                            .foregroundStyle(Theme.textSecondary)
                    }

                    Text("Fase \(tab.phase) de 10")
                        .font(.footnote.weight(.semibold))
                        .foregroundStyle(Theme.textSecondary)
                        .padding(.horizontal, 14)
                        .padding(.vertical, 7)
                        .background(Theme.surface, in: Capsule())
                        .overlay(
                            Capsule().stroke(Theme.separator, lineWidth: 1)
                        )
                }
                .padding(Theme.screenPadding)
            }
            .navigationTitle(tab.title)
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    if tab == .home {
                        NavigationLink {
                            KitCatalogScreen()
                        } label: {
                            Image(systemName: "square.grid.2x2")
                        }
                        .accessibilityLabel("Kit de componentes")
                    }
                }
            }
        }
    }
}

#Preview {
    PlaceholderScreen(tab: .home)
        .preferredColorScheme(.dark)
}
