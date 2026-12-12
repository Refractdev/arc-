import SwiftUI

struct KitCatalogScreen: View {
    @State private var tapCount = 0
    @State private var primaryCount = 0
    @State private var saveCount = 0
    @State private var isSaved = false
    @State private var selectedChip = 0
    @State private var toast: String?

    private let chips = ["Tudo", "Filmes", "Séries", "Anime"]
    private let genres = [
        ("Ação", "flame.fill"),
        ("Drama", "theatermasks.fill"),
        ("Ficção", "sparkles"),
        ("Terror", "moon.stars.fill"),
    ]

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 30) {
                hero
                cards
                controls
                feedback
                emptyState
            }
            .padding(.vertical, 20)
        }
        .background(Theme.background.ignoresSafeArea())
        .navigationTitle("Kit")
        .navigationBarTitleDisplayMode(.inline)
        .overlay(alignment: .bottom) {
            if let toast {
                ToastView(text: toast)
                    .padding(.bottom, 24)
                    .transition(.move(edge: .bottom).combined(with: .opacity))
            }
        }
        .animation(.spring(response: 0.35, dampingFraction: 0.85), value: toast)
        .haptic(.light, trigger: tapCount)
        .haptic(.medium, trigger: primaryCount)
        .haptic(.success, trigger: saveCount)
    }

    private func showToast(_ text: String) {
        toast = text
        Task {
            try? await Task.sleep(nanoseconds: 1_600_000_000)
            if toast == text {
                toast = nil
            }
        }
    }

    private var hero: some View {
        ZStack(alignment: .bottomLeading) {
            LinearGradient(
                colors: [Theme.accent.opacity(0.5), Theme.surface, Theme.background],
                startPoint: .topTrailing,
                endPoint: .bottomLeading
            )

            Image(systemName: "film.stack")
                .font(.system(size: 96, weight: .ultraLight))
                .foregroundStyle(Color.white.opacity(0.08))
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topTrailing)
                .padding(20)

            VStack(alignment: .leading, spacing: 10) {
                Text("Kit nativo arc")
                    .font(.caption.weight(.semibold))
                    .tracking(1.2)
                    .foregroundStyle(Theme.textSecondary)

                Text("Dune: Parte Dois")
                    .font(.system(size: 30, weight: .heavy))
                    .tracking(-0.8)
                    .foregroundStyle(Theme.textPrimary)

                Text("2024 · 2h46 · 4K · 16+")
                    .font(.subheadline)
                    .foregroundStyle(Theme.textSecondary)

                PrimaryPill(title: "Reproduzir") {
                    primaryCount += 1
                    showToast("Reproduzir")
                }
                .padding(.top, 4)

                HStack(spacing: 12) {
                    GlassCircleButton(systemImage: "plus", accessibilityLabel: "Guardar") {
                        tapCount += 1
                        isSaved.toggle()
                        if isSaved { saveCount += 1 }
                        showToast(isSaved ? "Guardado na lista" : "Removido da lista")
                    }
                    GlassCircleButton(systemImage: "square.and.arrow.up", accessibilityLabel: "Partilhar") {
                        tapCount += 1
                        showToast("Partilhar")
                    }
                    GlassCircleButton(systemImage: "ellipsis", accessibilityLabel: "Mais opções") {
                        tapCount += 1
                        showToast("Mais opções")
                    }
                }
            }
            .padding(20)
        }
        .frame(minHeight: 340)
        .clipShape(RoundedRectangle(cornerRadius: Theme.radiusLarge, style: .continuous))
        .overlay(
            RoundedRectangle(cornerRadius: Theme.radiusLarge, style: .continuous)
                .stroke(Theme.separator, lineWidth: 1)
        )
        .padding(.horizontal, Theme.screenPadding)
    }

    private var cards: some View {
        VStack(alignment: .leading, spacing: 24) {
            Rail(title: "Cartazes 2:3", actionTitle: "Ver tudo", action: { showToast("Estas são as variantes disponíveis no kit.") }) {
                PosterCard(title: "Severance", subtitle: "2022 · ★ 8,7", badge: "4K", symbol: "person.crop.rectangle.stack")
                PosterCard(title: "Arcane", subtitle: "2021 · ★ 9,0", symbol: "wand.and.stars")
                PosterCard(title: "Shogun", subtitle: "2024 · ★ 8,6", badge: "NOVO", symbol: "torii.gate")
                PosterCard(title: "The Bear", subtitle: "2022 · ★ 8,6", symbol: "fork.knife")
            }

            Rail(title: "Continuar a ver", actionTitle: "Ver tudo", action: { showToast("Estas são as variantes disponíveis no kit.") }) {
                LandscapeCard(title: "Dune: Parte Dois", subtitle: "Restam 1h12", progress: 0.46)
                LandscapeCard(title: "Severance", subtitle: "T2 E3 · Restam 28 min", progress: 0.72)
            }

            VStack(alignment: .leading, spacing: 12) {
                SectionHeader(title: "Episódios")
                VStack(spacing: 16) {
                    EpisodeCard(season: 2, episode: 3, title: "Who Is Alive?", duration: "48 min", synopsis: "Mark e Helly procuram a Ms. Casey nos corredores.", progress: 0.4)
                    EpisodeCard(season: 2, episode: 4, title: "Woe's Hollow", duration: "52 min", synopsis: "A equipa acorda num cenário diferente.")
                }
                .padding(.horizontal, Theme.screenPadding)
            }

            Rail(title: "Elenco") {
                CastCircle(name: "Timothée Chalamet", role: "Paul")
                CastCircle(name: "Zendaya", role: "Chani")
                CastCircle(name: "Rebecca Ferguson", role: "Jessica")
                CastCircle(name: "Austin Butler", role: "Feyd")
            }

            VStack(alignment: .leading, spacing: 12) {
                SectionHeader(title: "Géneros")
                LazyVGrid(columns: [GridItem(.flexible(), spacing: 12), GridItem(.flexible(), spacing: 12)], spacing: 12) {
                    ForEach(Array(genres.enumerated()), id: \.offset) { _, genre in
                        Button {
                            tapCount += 1
                            showToast(genre.0)
                        } label: {
                            GenreTile(name: genre.0, symbol: genre.1)
                        }
                        .buttonStyle(.pressableCard)
                    }
                }
                .padding(.horizontal, Theme.screenPadding)
            }

            Rail(title: "Serviços") {
                ServiceTile(name: "Netflix", symbol: "play.tv")
                ServiceTile(name: "Max", symbol: "sparkles")
                ServiceTile(name: "Prime", symbol: "shippingbox")
                ServiceTile(name: "Disney+", symbol: "castle")
                ServiceTile(name: "Apple TV", symbol: "appletv")
            }
        }
    }

    private var controls: some View {
        VStack(alignment: .leading, spacing: 16) {
            SectionHeader(title: "Controlos")

            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 8) {
                    ForEach(Array(chips.enumerated()), id: \.offset) { index, chip in
                        Chip(title: chip, isSelected: selectedChip == index) {
                            selectedChip = index
                            tapCount += 1
                        }
                    }
                }
                .padding(.horizontal, Theme.screenPadding)
            }

            HStack(spacing: 10) {
                Badge(text: "4K")
                Badge(text: "HDR")
                Badge(text: "16+")
                Spacer()
                ProgressBar(progress: 0.66).frame(width: 120)
            }
            .padding(.horizontal, Theme.screenPadding)
        }
    }

    private var feedback: some View {
        VStack(alignment: .leading, spacing: 14) {
            SectionHeader(title: "Toque e haptics")

            Button {
                tapCount += 1
                showToast("Toque leve")
            } label: {
                HStack {
                    Image(systemName: "hand.tap.fill")
                    Text("Premir cartão")
                    Spacer()
                    Text("impacto leve")
                        .font(.caption)
                        .foregroundStyle(Theme.textSecondary)
                }
                .padding(16)
                .background(Theme.surface, in: RoundedRectangle(cornerRadius: Theme.radiusMedium, style: .continuous))
                .overlay(
                    RoundedRectangle(cornerRadius: Theme.radiusMedium, style: .continuous)
                        .stroke(Theme.separator, lineWidth: 1)
                )
            }
            .buttonStyle(.pressableCard)
            .padding(.horizontal, Theme.screenPadding)

            Button {
                isSaved.toggle()
                saveCount += 1
                showToast(isSaved ? "Guardado" : "Removido")
            } label: {
                HStack {
                    Image(systemName: isSaved ? "checkmark" : "plus")
                    Text(isSaved ? "Na lista" : "Guardar")
                    Spacer()
                    Text("sucesso")
                        .font(.caption)
                        .foregroundStyle(Theme.textSecondary)
                }
                .padding(16)
                .background(Theme.surface, in: RoundedRectangle(cornerRadius: Theme.radiusMedium, style: .continuous))
                .overlay(
                    RoundedRectangle(cornerRadius: Theme.radiusMedium, style: .continuous)
                        .stroke(Theme.separator, lineWidth: 1)
                )
            }
            .buttonStyle(.pressableCard)
            .padding(.horizontal, Theme.screenPadding)
        }
    }

    private var emptyState: some View {
        VStack(alignment: .leading, spacing: 12) {
            SectionHeader(title: "Estados")
            ContentUnavailableView {
                Label("Nada guardado ainda", systemImage: "bookmark")
            } description: {
                Text("Explora o catálogo e guarda o que quiseres ver depois.")
            } actions: {
                Button("Explorar") {
                    tapCount += 1
                    showToast("Explorar")
                }
                .buttonStyle(.borderedProminent)
                .tint(Theme.accent)
            }
            .padding(.vertical, 8)
        }
    }
}

struct ToastView: View {
    let text: String

    var body: some View {
        Text(text)
            .font(.subheadline.weight(.medium))
            .foregroundStyle(Theme.textPrimary)
            .padding(.horizontal, 16)
            .padding(.vertical, 11)
            .background(.ultraThinMaterial, in: Capsule())
            .overlay(Capsule().stroke(Color.white.opacity(0.12), lineWidth: 1))
            .accessibilityAddTraits(.isStaticText)
    }
}

#Preview {
    NavigationStack {
        KitCatalogScreen()
    }
    .preferredColorScheme(.dark)
}
