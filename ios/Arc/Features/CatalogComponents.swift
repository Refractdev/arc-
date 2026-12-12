import SwiftUI

struct MediaCard: View {
    @EnvironmentObject private var app: AppStore
    let item: MetaPreview
    @State private var sourceID = UUID()
    var width: CGFloat = 140
    var body: some View {
        Button { app.presentTitle(item, source: sourceID) } label: {
            PosterCard(title: item.name, subtitle: item.subtitle, imageURL: item.posterURL, width: width)
        }
        .buttonStyle(.pressableCard)
        .modifier(MediaZoomSource(sourceID: sourceID))
        .contextMenu {
            Button(app.isSaved(item) ? "Remover da lista" : "Adicionar à lista", systemImage: app.isSaved(item) ? "bookmark.slash" : "bookmark") { app.toggleSave(item) }
            Button("Reproduzir", systemImage: "play") { app.startPlayback(PlaybackRequest(media: item)) }
            Button("Favorito", systemImage: "star") { app.toggleFavorite(item) }
            ShareLink(item: item.shareURL)
        } preview: { AsyncPoster(url: item.posterURL).frame(width: 220, height: 330).clipped() }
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
    var minimum: CGFloat = 145
    @Environment(\.dynamicTypeSize) private var typeSize
    var body: some View {
        LazyVGrid(columns: [GridItem(.adaptive(minimum: typeSize.isAccessibilitySize ? max(minimum, 240) : minimum), spacing: 12)], alignment: .leading, spacing: 22) {
            ForEach(items, id: \.key) { item in
                GridMediaCard(item: item)
            }
        }.padding(.horizontal, Theme.screenPadding)
    }
}
struct HeroPager: View {
    @EnvironmentObject private var app: AppStore
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    var items: [MetaPreview]
    @State private var position: String?
    var body: some View {
        VStack(spacing: 12) {
            ScrollView(.horizontal, showsIndicators: false) {
                LazyHStack(spacing: 0) {
                    ForEach(items.prefix(5), id: \.key) { item in
                        VStack(alignment: .leading, spacing: 12) {
                            Button { app.selectedTitle = item } label: {
                                AsyncPoster(url: item.backdropURL)
                                    .aspectRatio(16 / 9, contentMode: .fit)
                                    .clipped()
                            }.buttonStyle(.pressableCard).accessibilityLabel(item.name)
                            VStack(alignment: .leading, spacing: 12) {
                                Text(item.name).font(.title.bold()).lineLimit(2)
                                Text(item.subtitle).font(.subheadline).foregroundStyle(.secondary)
                                HStack {
                                    Button("Reproduzir", systemImage: "play.fill") { app.startPlayback(PlaybackRequest(media: item)) }
                                        .buttonStyle(.borderedProminent).tint(.white).foregroundStyle(.black).buttonBorderShape(.capsule)
                                    Button("Detalhes", systemImage: "info") { app.selectedTitle = item }
                                        .labelStyle(.iconOnly).buttonStyle(.bordered).buttonBorderShape(.circle)
                                }
                            }.padding(.horizontal, Theme.screenPadding)
                        }
                        .containerRelativeFrame(.horizontal)
                        .id(item.key)
                        .scrollTransition { [reduceMotion] view, phase in view.scaleEffect(reduceMotion ? 1 : (phase.isIdentity ? 1 : 0.97)) }
                    }
                }.scrollTargetLayout()
            }
            .scrollTargetBehavior(.paging).scrollPosition(id: $position)
            HStack(spacing: 7) {
                ForEach(Array(items.prefix(5).enumerated()), id: \.element.key) { index, item in
                    Button { withAnimation(reduceMotion ? nil : .snappy) { position = item.key } } label: {
                        Circle().fill((position == item.key || position == nil && index == 0) ? Color.white : Color.gray).frame(width: 6, height: 6).padding(6)
                    }.accessibilityLabel("Destaque \(index + 1): \(item.name)")
                }
            }
        }
    }
}
struct CatalogRailView: View {
    let rail: CatalogRail
    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            NavigationLink { CatalogScreen(rail: rail) } label: {
                HStack { Text(rail.title).font(.title3.bold()); Spacer(); Image(systemName: "chevron.right") }.foregroundStyle(.primary)
            }.padding(.horizontal, Theme.screenPadding)
            if rail.items.isEmpty {
                Text(rail.error ?? "Ainda não há títulos neste catálogo.").font(.subheadline).foregroundStyle(.secondary).padding(.horizontal, Theme.screenPadding)
            } else {
                ScrollView(.horizontal, showsIndicators: false) {
                    LazyHStack(alignment: .top, spacing: 12) {
                        ForEach(rail.items.prefix(20), id: \.key) { MediaCard(item: $0) }
                    }.scrollTargetLayout()
                }.contentMargins(.horizontal, Theme.screenPadding, for: .scrollContent).scrollTargetBehavior(.viewAligned)
            }
        }
    }
}
struct LoadingCatalog: View {
    var body: some View {
        VStack(alignment: .leading, spacing: 24) {
            RoundedRectangle(cornerRadius: 22).fill(Theme.elevated).aspectRatio(16 / 9, contentMode: .fit)
            ProgressView("A carregar os catálogos…").frame(maxWidth: .infinity)
            HStack { ForEach(0..<3) { _ in RoundedRectangle(cornerRadius: 12).fill(Theme.surface).aspectRatio(2 / 3, contentMode: .fit) } }
        }.padding(20).accessibilityElement(children: .combine)
    }
}

struct GridMediaCard: View {
    @EnvironmentObject private var app: AppStore
    let item: MetaPreview
    @State private var sourceID = UUID()
    var body: some View {
        Button { app.presentTitle(item, source: sourceID) } label: {
            VStack(alignment: .leading, spacing: 8) {
                AsyncPoster(url: item.posterURL).aspectRatio(2 / 3, contentMode: .fit).clipShape(RoundedRectangle(cornerRadius: 12))
                Text(item.name).font(.subheadline.weight(.semibold)).lineLimit(2).frame(maxWidth: .infinity, alignment: .leading)
                Text(item.subtitle).font(.caption).foregroundStyle(.secondary).lineLimit(2)
            }.foregroundStyle(.primary)
        }.buttonStyle(.pressableCard)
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
