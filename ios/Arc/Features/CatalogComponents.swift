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
    @State private var position: String?

    var body: some View {
        VStack(spacing: 10) {
            GeometryReader { proxy in
                ScrollView(.horizontal, showsIndicators: false) {
                    LazyHStack(spacing: 0) {
                        ForEach(items.prefix(5), id: \.key) { item in
                            HeroPage(item: item, size: proxy.size)
                                .containerRelativeFrame(.horizontal)
                                .id(item.key)
                                .scrollTransition { [reduceMotion] view, phase in
                                    view
                                        .scaleEffect(reduceMotion ? 1 : (phase.isIdentity ? 1 : 0.94))
                                        .opacity(phase.isIdentity ? 1 : 0.55)
                                }
                        }
                    }
                    .scrollTargetLayout()
                }
                .scrollTargetBehavior(.paging)
                .scrollPosition(id: $position)
            }
            .frame(height: 410)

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
    let item: MetaPreview
    let size: CGSize

    var body: some View {
        ZStack(alignment: .bottomLeading) {
            Group {
                if let backdrop = item.backdropURL {
                    AsyncPoster(url: backdrop, width: 2000)
                } else {
                    LinearGradient(colors: [Theme.elevated, .black], startPoint: .top, endPoint: .bottom)
                }
            }
            .frame(width: size.width, height: size.height)
            .clipped()
            .blur(radius: 12)
            .overlay(.black.opacity(0.38))

            HStack(spacing: 0) {
                Spacer(minLength: size.width * 0.43)
                if item.posterURL != nil {
                    AsyncPoster(url: item.posterURL, contentMode: .fit, width: 850)
                        .frame(width: size.width * 0.48, height: size.height - 28)
                        .clipShape(RoundedRectangle(cornerRadius: 18, style: .continuous))
                        .overlay(RoundedRectangle(cornerRadius: 18, style: .continuous).stroke(.white.opacity(0.14), lineWidth: 1))
                        .shadow(color: .black.opacity(0.45), radius: 22, y: 12)
                        .padding(.trailing, 18)
                }
            }

            // Cinema scrims: bottom for text, left for contrast on wide screens.
            LinearGradient(
                stops: [
                    .init(color: .black.opacity(0.25), location: 0),
                    .init(color: .black.opacity(0.68), location: 0.58),
                    .init(color: Theme.background, location: 1)
                ],
                startPoint: .top,
                endPoint: .bottom
            )

            LinearGradient(
                colors: [.black.opacity(0.55), .clear],
                startPoint: .leading,
                endPoint: .trailing
            )
            .frame(maxWidth: .infinity, alignment: .leading)

            VStack(alignment: .leading, spacing: 12) {
                Spacer(minLength: 0)

                AsyncLogo(url: item.logoURL, fallback: item.name, height: 58)
                    .frame(maxWidth: size.width * 0.56, alignment: .leading)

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

                HStack(spacing: 14) {
                    Button { app.startPlayback(PlaybackRequest(media: item)) } label: {
                        Label("Reproduzir", systemImage: "play.fill")
                            .font(.subheadline.weight(.semibold))
                            .padding(.horizontal, 16)
                            .padding(.vertical, 10)
                    }
                    .buttonStyle(.borderedProminent)
                    .tint(.white)
                    .foregroundStyle(.black)
                    .buttonBorderShape(.capsule)

                    Button { app.selectedTitle = item } label: {
                        Label("Detalhes", systemImage: "info.circle")
                            .font(.subheadline.weight(.medium))
                            .padding(.horizontal, 10)
                            .padding(.vertical, 10)
                    }
                    .buttonStyle(.plain)
                    .foregroundStyle(.white)
                    .accessibilityLabel("Detalhes de \(item.name)")
                }
                .padding(.top, 2)
            }
            .padding(.leading, 20)
            .padding(.trailing, size.width * 0.42)
            .padding(.bottom, 24)
            .frame(width: size.width, height: size.height, alignment: .bottomLeading)
        }
        .frame(width: size.width, height: size.height)
        .clipShape(Rectangle())
        .contentShape(Rectangle())
        .accessibilityElement(children: .contain)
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
