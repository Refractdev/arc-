import SwiftUI

struct MediaCard: View {
    @EnvironmentObject private var app: AppStore
    let item: MetaPreview
    @State private var sourceID = UUID()
    var width: CGFloat = 138
    var body: some View {
        Button { app.presentTitle(item, source: sourceID) } label: {
            PosterCard(
                title: item.name,
                subtitle: item.subtitle,
                badge: item.imdbRating.map { "★ \($0)" },
                posterURL: item.posterURL,
                width: width
            )
        }
        .buttonStyle(.pressableCard)
        .accessibilityLabel("\(item.name), \(item.subtitle)")
        .modifier(MediaZoomSource(sourceID: sourceID))
        .contextMenu {
            Button(app.isSaved(item) ? "Remover da lista" : "Adicionar à lista", systemImage: app.isSaved(item) ? "bookmark.slash" : "bookmark") { app.toggleSave(item) }
            Button("Reproduzir", systemImage: "play") { app.startPlayback(PlaybackRequest(media: item)) }
            Button("Favorito", systemImage: "star") { app.toggleFavorite(item) }
            ShareLink(item: item.shareURL)
        } preview: { AsyncPoster(url: item.posterURL, width: 700).frame(width: 220, height: 330).clipped() }
    }
}

extension MetaPreview {
    var shareURL: URL {
        var c = URLComponents(); c.scheme = "arc"; c.host = "title"
        c.queryItems = [URLQueryItem(name: "id", value: id), URLQueryItem(name: "type", value: type)]
        return c.url!
    }
}

struct MediaGrid: View {
    let items: [MetaPreview]
    var minimum: CGFloat = 118
    var onOpen: ((MetaPreview) -> Void)? = nil
    @Environment(\.dynamicTypeSize) private var typeSize
    var body: some View {
        LazyVGrid(columns: [GridItem(.adaptive(minimum: typeSize.isAccessibilitySize ? max(minimum, 230) : minimum), spacing: 12, alignment: .top)], alignment: .leading, spacing: 20) {
            ForEach(items, id: \.key) { item in
                GridMediaCard(item: item, onOpen: onOpen)
            }
        }.padding(.horizontal, Theme.screenPadding)
    }
}

/// Full-bleed hero with artwork, logo, metadata and actions, in the spirit of
/// the Apple TV app. A vertical poster is never stretched: it sits inside a
/// blurred backdrop.
struct HeroPager: View {
    @EnvironmentObject private var app: AppStore
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    var items: [MetaPreview]
    var onSave: ((MetaPreview) -> Void)? = nil
    @State private var position: String?
    @State private var heroVisible = false

    var body: some View {
        VStack(spacing: 10) {
            GeometryReader { proxy in
                ScrollView(.horizontal, showsIndicators: false) {
                    LazyHStack(spacing: 0) {
                        ForEach(items.prefix(5), id: \.key) { item in
                            HeroPage(
                                item: item,
                                size: proxy.size,
                                onSave: onSave,
                                trailerActive: onSave != nil && heroVisible && (position ?? items.first?.key) == item.key
                            )
                                .containerRelativeFrame(.horizontal)
                                .id(item.key)
                        }
                    }
                    .scrollTargetLayout()
                }
                .scrollTargetBehavior(.paging)
                .scrollPosition(id: $position)
            }
            .frame(height: min(max(UIScreen.main.bounds.height * 0.70, 520), 700))
            .onScrollVisibilityChange(threshold: 0.75) { heroVisible = $0 }

            HStack(spacing: 7) {
                ForEach(Array(items.prefix(5).enumerated()), id: \.element.key) { index, item in
                    Button {
                        withAnimation(reduceMotion ? nil : .snappy) { position = item.key }
                    } label: {
                        Capsule()
                            .fill((position == item.key || (position == nil && index == 0)) ? Color.white : Color.white.opacity(0.28))
                            .frame(width: (position == item.key || (position == nil && index == 0)) ? 18 : 6, height: 6)
                            .padding(.vertical, 8)
                    }
                    .accessibilityLabel("Destaque \(index + 1): \(item.name)")
                }
            }
            .animation(reduceMotion ? nil : .snappy, value: position)
        }
    }
}

private struct HeroPage: View {
    @EnvironmentObject private var app: AppStore
    @EnvironmentObject private var addons: AddonStore
    @Environment(\.scenePhase) private var scenePhase
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    let item: MetaPreview
    let size: CGSize
    let onSave: ((MetaPreview) -> Void)?
    let trailerActive: Bool
    @State private var trailerID: String?
    @State private var showTrailer = false
    @State private var muted = true

    private var canPreview: Bool {
        trailerActive && scenePhase == .active && app.selection == .home && app.playback == nil && app.selectedTitle == nil
    }

    var body: some View {
        ZStack(alignment: .bottomLeading) {
            if let poster = item.posterURL, onSave != nil {
                AsyncPoster(url: poster, blurredFill: true, width: 1400)
                    .frame(width: size.width, height: size.height)
            } else if let backdrop = item.backdropURL {
                AsyncPoster(url: backdrop, contentMode: .fill, width: 1800)
                    .frame(width: size.width, height: size.height).clipped()
            } else if let poster = item.posterURL {
                AsyncPoster(url: poster, blurredFill: true, width: 1400)
                    .frame(width: size.width, height: size.height)
            } else {
                LinearGradient(colors: [Theme.elevated, .black], startPoint: .top, endPoint: .bottom)
            }

            LinearGradient(
                stops: [
                    .init(color: .black.opacity(0.06), location: 0),
                    .init(color: .black.opacity(0.12), location: 0.30),
                    .init(color: .black.opacity(0.72), location: 0.68),
                    .init(color: Theme.background, location: 1)
                ],
                startPoint: .top,
                endPoint: .bottom
            )

            if canPreview, showTrailer, let trailerID {
                TrailerWebView(videoID: trailerID, autoplay: true, muted: muted) {
                    showTrailer = false
                    self.trailerID = nil
                }
                .id(trailerID)
                .frame(height: min(size.height - 300, 320))
                .frame(maxHeight: .infinity, alignment: .top)
                .padding(.top, 58)
                .transition(.opacity)
            }

            VStack(alignment: .leading, spacing: 12) {
                Spacer(minLength: 0)

                AsyncLogo(url: item.logoURL, fallback: item.name, height: 58)
                    .frame(maxWidth: size.width * 0.88, alignment: .leading)
                    .contentShape(Rectangle())
                    .onTapGesture { app.selectedTitle = item }

                HStack(spacing: 8) {
                    if let year = item.year { Text(year) }
                    if let rating = item.imdbRating { Text("★ \(rating)") }
                    Text(item.isSeries ? "Série" : "Filme")
                    if let genres = item.genres?.prefix(2), !genres.isEmpty {
                        Text(genres.joined(separator: " · "))
                    }
                }
                .font(.caption.weight(.medium))
                .foregroundStyle(.white.opacity(0.78))
                .lineLimit(1)

                AppleTVActions(item: item, play: {
                    guard app.playback == nil else { return }
                    app.startPlayback(PlaybackRequest(media: item))
                }, save: {
                    if let onSave { onSave(item) }
                    else { app.toggleSave(item) }
                }, compact: onSave != nil)
                .padding(.top, 4)

                if canPreview, trailerID != nil {
                    HStack(spacing: 12) {
                        Button {
                            withAnimation(reduceMotion ? nil : .easeInOut(duration: 0.18)) { showTrailer.toggle() }
                        } label: {
                            Label(showTrailer ? "Fechar trailer" : "Ver trailer", systemImage: showTrailer ? "xmark" : "play.rectangle")
                        }
                        if showTrailer {
                            Button {
                                muted.toggle()
                            } label: {
                                Label(muted ? "Ativar som" : "Silenciar", systemImage: muted ? "speaker.slash" : "speaker.wave.2")
                            }
                            .labelStyle(.iconOnly)
                        }
                    }
                    .font(.caption.weight(.semibold))
                    .buttonStyle(.plain)
                    .frame(minHeight: 44)
                }
            }
            .padding(.leading, 20)
            .padding(.trailing, 20)
            .padding(.bottom, 34)
            .frame(width: size.width, height: size.height, alignment: .bottomLeading)
        }
        .frame(width: size.width, height: size.height)
        .clipShape(Rectangle())
        .contentShape(Rectangle())
        .accessibilityElement(children: .contain)
        .task(id: canPreview) {
            showTrailer = false
            guard canPreview else { return }
            muted = true
            try? await Task.sleep(for: .milliseconds(650))
            guard !Task.isCancelled else { return }
            if trailerID == nil {
                let preview = item.youtubeTrailerIDs.first
                if let preview { trailerID = preview }
                else {
                    let detail = await addons.detail(item)
                    guard !Task.isCancelled else { return }
                    trailerID = detail.youtubeTrailerIDs.first
                }
            }
            if !reduceMotion, trailerID != nil {
                withAnimation(.easeInOut(duration: 0.22)) { showTrailer = true }
            }
        }
    }
}

/// Shared Apple TV inspired Play and list controls for the Home hero and title page.
struct AppleTVActions: View {
    let item: MetaPreview
    let play: () -> Void
    let save: () -> Void
    var compact = false
    @EnvironmentObject private var app: AppStore
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        let saved = app.isSaved(item)
        HStack(spacing: 12) {
            Button(action: play) {
                Label("Reproduzir", systemImage: "play.fill")
                    .font(.headline.weight(.bold))
                    .foregroundStyle(.black)
                    .lineLimit(1)
                    .minimumScaleFactor(0.8)
                    .frame(maxWidth: compact ? 154 : min(250, UIScreen.main.bounds.width - 150), minHeight: compact ? 46 : 54)
                    .padding(.horizontal, compact ? 10 : 20)
                    .background(.white, in: Capsule())
            }
            .buttonStyle(.plain)
            .accessibilityLabel("Reproduzir \(item.name)")

            Button(action: save) {
                Image(systemName: saved ? "checkmark" : "plus")
                    .font(compact ? .system(size: 19, weight: .semibold) : .title2.weight(.medium))
                    .contentTransition(compact && !reduceMotion ? .symbolEffect(.replace) : .identity)
                    .animation(compact && !reduceMotion ? .easeInOut(duration: 0.2) : nil, value: saved)
                    .foregroundStyle(.white)
                    .frame(width: compact ? 46 : 54, height: compact ? 46 : 54)
                    .background(.white.opacity(0.20), in: Circle())
                    .overlay(Circle().stroke(.white.opacity(0.20), lineWidth: 1))
            }
            .buttonStyle(.plain)
            .sensoryFeedback(.selection, trigger: saved) { _, _ in compact }
            .accessibilityLabel(saved ? "Remover da lista" : "Adicionar à lista")
        }
        .fixedSize(horizontal: false, vertical: true)
    }
}

struct CatalogRailView: View {
    let rail: CatalogRail
    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            NavigationLink { CatalogScreen(rail: rail) } label: {
                HStack(alignment: .firstTextBaseline, spacing: 8) {
                    Text(rail.title)
                        .font(.title3.weight(.bold))
                        .tracking(-0.3)
                    Spacer()
                    Text("Ver tudo")
                        .font(.caption.weight(.semibold))
                        .foregroundStyle(.secondary)
                    Image(systemName: "chevron.right")
                        .font(.caption.weight(.bold))
                        .foregroundStyle(.tertiary)
                }
                .foregroundStyle(.primary)
            }
            .padding(.horizontal, Theme.screenPadding)

            if rail.items.isEmpty {
                Text(rail.error ?? "Ainda não há títulos neste catálogo.")
                    .font(.subheadline)
                    .foregroundStyle(.secondary)
                    .padding(.horizontal, Theme.screenPadding)
            } else {
                ScrollView(.horizontal, showsIndicators: false) {
                    LazyHStack(alignment: .top, spacing: 12) {
                        ForEach(rail.items.prefix(20), id: \.key) { MediaCard(item: $0) }
                    }
                    .scrollTargetLayout()
                }
                .contentMargins(.horizontal, Theme.screenPadding, for: .scrollContent)
                .scrollTargetBehavior(.viewAligned)
            }
        }
    }
}

struct LoadingCatalog: View {
    var body: some View {
        VStack(alignment: .leading, spacing: 24) {
            RoundedRectangle(cornerRadius: 22).fill(Theme.elevated).frame(height: 460)
            ProgressView("A carregar os catálogos…").frame(maxWidth: .infinity)
            HStack(spacing: 12) {
                ForEach(0..<3) { _ in
                    RoundedRectangle(cornerRadius: 16).fill(Theme.surface).aspectRatio(2 / 3, contentMode: .fit)
                }
            }
        }.padding(20).accessibilityElement(children: .combine)
    }
}

struct GridMediaCard: View {
    @EnvironmentObject private var app: AppStore
    let item: MetaPreview
    var onOpen: ((MetaPreview) -> Void)? = nil
    @State private var sourceID = UUID()
    var body: some View {
        Button {
            onOpen?(item)
            app.presentTitle(item, source: sourceID)
        } label: {
            VStack(alignment: .leading, spacing: 8) {
                AsyncPoster(url: item.posterURL, width: 900)
                    .aspectRatio(2 / 3, contentMode: .fit)
                    .clipShape(RoundedRectangle(cornerRadius: Theme.radiusMedium, style: .continuous))
                    .overlay(
                        RoundedRectangle(cornerRadius: Theme.radiusMedium, style: .continuous)
                            .stroke(Color.white.opacity(0.06), lineWidth: 1)
                    )
                    .shadow(color: .black.opacity(0.35), radius: 10, y: 6)
                Text(item.name)
                    .font(.footnote.weight(.semibold))
                    .lineLimit(2)
                    .frame(maxWidth: .infinity, alignment: .leading)
                Text(item.subtitle)
                    .font(.caption2)
                    .foregroundStyle(.secondary)
                    .lineLimit(1)
            }
            .foregroundStyle(.primary)
        }
        .buttonStyle(.pressableCard)
        .accessibilityLabel("\(item.name), \(item.subtitle)")
        .modifier(MediaZoomSource(sourceID: sourceID))
        .contextMenu {
            Button(app.isSaved(item) ? "Remover da lista" : "Guardar", systemImage: "bookmark") { app.toggleSave(item) }
            Button("Favorito", systemImage: "star") { app.toggleFavorite(item) }
            ShareLink(item: item.shareURL)
        }
    }
}

private struct MediaNamespaceKey: EnvironmentKey { static let defaultValue: Namespace.ID? = nil }
extension EnvironmentValues {
    var mediaNamespace: Namespace.ID? {
        get { self[MediaNamespaceKey.self] }
        set { self[MediaNamespaceKey.self] = newValue }
    }
}
struct MediaZoomSource: ViewModifier {
    let sourceID: UUID
    @Environment(\.mediaNamespace) private var namespace
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @ViewBuilder func body(content: Content) -> some View {
        if let namespace, !reduceMotion { content.matchedTransitionSource(id: sourceID, in: namespace) }
        else { content }
    }
}
struct MediaZoomDestination: ViewModifier {
    let sourceID: UUID?
    let namespace: Namespace.ID
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @ViewBuilder func body(content: Content) -> some View {
        if let sourceID, !reduceMotion { content.navigationTransition(.zoom(sourceID: sourceID, in: namespace)) }
        else { content }
    }
}
