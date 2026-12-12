import SwiftUI
import WebKit

struct TitleScreen: View {
    let media: MetaPreview
    @EnvironmentObject private var app: AppStore
    @EnvironmentObject private var addons: AddonStore
    @Environment(\.dismiss) private var dismiss
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var detail: MetaPreview?
    @State private var section = "episodes"
    @State private var season = 1
    @State private var expanded = false
    @State private var trailer: String?
    @State private var drift = false

    private var item: MetaPreview { detail ?? media }
    private var seasons: [Int] { Array(Set((item.videos ?? []).compactMap(\.season))).filter { $0 > 0 }.sorted() }
    private var episodes: [Episode] {
        (item.videos ?? []).filter { $0.season == season }.sorted { ($0.episode ?? 0) < ($1.episode ?? 0) }
    }
    private var trailerID: String? {
        let trailers = item.trailers ?? []
        let preferred = trailers.first { ($0.type ?? "").localizedCaseInsensitiveContains("trailer") }
        return (preferred ?? trailers.first)?.source
    }
    private var related: [MetaPreview] {
        var seen = Set<String>()
        return Array(addons.rails.flatMap(\.items).filter { other in
            other.key != item.key && other.type == item.type
                && !Set(other.genres ?? []).isDisjoint(with: item.genres ?? [])
                && seen.insert(other.key).inserted
        }.prefix(12))
    }

    var body: some View {
        ScrollView {
            LazyVStack(alignment: .leading, spacing: 24) {
                hero
                VStack(alignment: .leading, spacing: 16) {
                    actions
                    if let description = item.description {
                        Text(description)
                            .font(.callout)
                            .foregroundStyle(.white.opacity(0.78))
                            .lineLimit(expanded ? nil : 4)
                        Button(expanded ? "Menos" : "Mais") { expanded.toggle() }
                            .font(.subheadline.weight(.semibold))
                            .tint(.white)
                    }
                    trailerSection
                    if !item.isSeries {
                        details
                    } else {
                        Picker("Secção", selection: $section) {
                            Text("Episódios").tag("episodes"); Text("Detalhes").tag("details")
                        }
                        .pickerStyle(.segmented)
                        if section == "episodes" {
                            episodeList
                        } else {
                            details
                        }
                    }
                }
                .padding(.horizontal, 20)

                if let cast = item.cast, !cast.isEmpty {
                    Rail(title: "Elenco") {
                        ForEach(cast, id: \.self) { CastCircle(name: $0) }
                    }
                }
                if !related.isEmpty {
                    Rail(title: "Mais como este") {
                        ForEach(related, id: \.key) { other in
                            NavigationLink { TitleScreen(media: other) } label: {
                                LandscapeCard(
                                    title: other.name,
                                    subtitle: other.year,
                                    imageURL: other.backdropURL,
                                    fallbackURL: other.posterURL
                                )
                            }.buttonStyle(.pressableCard)
                        }
                    }
                }
            }.padding(.bottom, 28)
        }
        .background(Theme.background)
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            ToolbarItem(placement: .topBarTrailing) {
                Button("Fechar", systemImage: "xmark") { dismiss() }
                    .labelStyle(.iconOnly)
                    .buttonStyle(.glass)
                    .buttonBorderShape(.circle)
            }
        }
        .task(id: media.key) {
            detail = await addons.detail(media)
            season = seasons.first ?? 1
            let first = (self.item.videos ?? [])
                .filter { ($0.season ?? 0) > 0 }
                .sorted { ($0.season ?? 0, $0.episode ?? 0) < ($1.season ?? 0, $1.episode ?? 0) }
                .first
            addons.prewarm(self.item, videoID: first?.id ?? self.item.id)
        }
    }

    @ViewBuilder private var trailerSection: some View {
        if let trailerID {
            VStack(alignment: .leading, spacing: 10) {
                Text("Trailer").font(.title3.bold())
                if trailer == trailerID {
                    TrailerWebView(videoID: trailerID).frame(height: 220).clipShape(RoundedRectangle(cornerRadius: 16))
                } else {
                    Button { trailer = trailerID } label: {
                        ZStack {
                            AsyncPoster(url: item.backdropURL, width: 1200).frame(height: 160).clipped()
                            Label("Reproduzir trailer", systemImage: "play.fill").font(.headline).padding(.horizontal, 16).padding(.vertical, 10).background(.regularMaterial, in: Capsule())
                        }.clipShape(RoundedRectangle(cornerRadius: 16))
                    }.buttonStyle(.plain)
                }
            }
        }
    }

    private var hero: some View {
        ZStack(alignment: .bottomLeading) {
            Group {
                if let backdrop = item.backdropURL {
                    AsyncPoster(url: backdrop, width: 2000)
                        .scaleEffect(drift && !reduceMotion ? 1.06 : 1)
                } else if let poster = item.posterURL {
                    AsyncPoster(url: poster, blurredFill: true, width: 2000)
                        .scaleEffect(drift && !reduceMotion ? 1.05 : 1)
                } else {
                    LinearGradient(colors: [Theme.elevated, .black], startPoint: .top, endPoint: .bottom)
                }
            }
            .frame(height: 430)
            .clipped()

            LinearGradient(
                stops: [
                    .init(color: .clear, location: 0.2),
                    .init(color: .black.opacity(0.4), location: 0.55),
                    .init(color: Theme.background, location: 1)
                ],
                startPoint: .top,
                endPoint: .bottom
            )

            VStack(alignment: .leading, spacing: 10) {
                Spacer(minLength: 0)
                AsyncLogo(url: item.logoURL, fallback: item.name, height: 56)
                    .frame(maxWidth: 300, alignment: .leading)
                HStack(spacing: 8) {
                    if let year = item.year { Text(year) }
                    if let rating = item.imdbRating { Text("★ \(rating)") }
                    if let runtime = item.runtime { Text(runtime) }
                    if !seasons.isEmpty { Text("\(seasons.count) temporada\(seasons.count == 1 ? "" : "s")") }
                }
                .font(.caption.weight(.medium))
                .foregroundStyle(.white.opacity(0.78))
            }
            .padding(.horizontal, 20)
            .padding(.bottom, 18)
            .frame(height: 430, alignment: .bottomLeading)
        }
        .frame(height: 430)
        .onAppear {
            guard !reduceMotion else { return }
            withAnimation(.easeInOut(duration: 18).repeatForever(autoreverses: true)) { drift = true }
        }
    }

    private var actions: some View {
        VStack(spacing: 14) {
            Button { play() } label: {
                Label(playLabel, systemImage: "play.fill")
                    .font(.headline)
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, 6)
            }
            .buttonStyle(.borderedProminent)
            .tint(.white)
            .foregroundStyle(.black)
            .buttonBorderShape(.capsule)
            .controlSize(.large)

            HStack(spacing: 22) {
                actionButton(app.isSaved(item) ? "Guardado" : "Guardar", app.isSaved(item) ? "checkmark" : "plus") { app.toggleSave(item) }
                actionButton("Sala", "person.2") {
                    app.roomTitle = item
                    app.selection = .cinema
                    dismiss()
                }
                ShareLink(item: item.shareURL) {
                    VStack(spacing: 6) {
                        Image(systemName: "square.and.arrow.up").font(.title3)
                        Text("Partilhar").font(.caption2)
                    }
                    .foregroundStyle(.white)
                }
            }
        }
    }

    private func actionButton(_ title: String, _ symbol: String, _ action: @escaping () -> Void) -> some View {
        Button(action: action) {
            VStack(spacing: 6) {
                Image(systemName: symbol).font(.title3)
                Text(title).font(.caption2)
            }
            .foregroundStyle(.white)
            .frame(minWidth: 56)
        }
        .buttonStyle(.plain)
    }

    private var playLabel: String {
        guard item.isSeries else { return "Reproduzir" }
        let resume = app.progress.first { $0.mediaId == item.id && $0.fraction < 0.95 }
        if let season = resume?.season, let episode = resume?.episode {
            return "Continuar T\(season) E\(episode)"
        }
        return "Reproduzir T\(seasons.first ?? 1) E1"
    }

    private var episodeList: some View {
        VStack(alignment: .leading, spacing: 14) {
            if seasons.count > 1 {
                Picker("Temporada", selection: $season) {
                    ForEach(seasons, id: \.self) { Text("Temporada \($0)").tag($0) }
                }
                .pickerStyle(.menu)
                .tint(.white)
            }
            ForEach(episodes) { episode in
                Button { app.startPlayback(PlaybackRequest(media: item, episode: episode)) } label: {
                    EpisodeCard(
                        season: episode.season ?? season,
                        episode: episode.episode ?? 0,
                        title: episode.title ?? "Episódio",
                        synopsis: episode.overview,
                        progress: episodeProgress(episode),
                        imageURL: episode.thumbnail.flatMap(URL.init(string:)),
                        fallbackURL: item.posterURL
                    )
                }
                .buttonStyle(.pressableCard)
            }
        }
    }

    private var details: some View {
        VStack(alignment: .leading, spacing: 10) {
            if let genres = item.genres, !genres.isEmpty {
                LabeledContent("Géneros", value: genres.joined(separator: ", "))
            }
            if let director = item.director, !director.isEmpty {
                LabeledContent("Realização", value: director.joined(separator: ", "))
            }
            LabeledContent("Tipo", value: item.isSeries ? "Série" : "Filme")
        }
        .font(.subheadline)
        .tint(.white)
    }

    private func episodeProgress(_ episode: Episode) -> Double? {
        app.progress.first { $0.mediaId == item.id && $0.season == episode.season && $0.episode == episode.episode }?.fraction
    }

    private func play() {
        guard item.isSeries else {
            app.startPlayback(PlaybackRequest(media: item))
            return
        }
        let resume = app.progress.first { $0.mediaId == item.id && $0.fraction < 0.95 }
        let episode = item.videos?.first { $0.season == resume?.season && $0.episode == resume?.episode } ?? episodes.first
        app.startPlayback(PlaybackRequest(media: item, episode: episode))
    }
}

private struct TrailerIdentity: Identifiable {
    let id: String
}

struct TrailerScreen: View {
    let videoID: String
    @Environment(\.dismiss) private var dismiss
    @Environment(\.openURL) private var openURL

    var body: some View {
        NavigationStack {
            TrailerWebView(videoID: videoID)
                .background(.black)
                .navigationTitle("Trailer")
                .navigationBarTitleDisplayMode(.inline)
                .toolbar {
                    ToolbarItem(placement: .topBarLeading) {
                        if let url = URL(string: "https://www.youtube.com/watch?v=\(videoID)") {
                            Button("YouTube", systemImage: "arrow.up.right.square") { openURL(url) }
                        }
                    }
                    ToolbarItem(placement: .confirmationAction) {
                        Button("Fechar") { dismiss() }
                    }
                }
        }
    }
}

/// YouTube blocks a bare `/embed/` request from a WebView with a configuration
/// error. The player is loaded from a real page on the app origin, with a
/// desktop Safari user agent and an explicit `origin`, which is the combination
/// the IFrame player accepts.
struct TrailerWebView: UIViewRepresentable {
    var videoID: String

    func makeUIView(context: Context) -> WKWebView {
        let configuration = WKWebViewConfiguration()
        configuration.allowsInlineMediaPlayback = true
        configuration.mediaTypesRequiringUserActionForPlayback = []
        configuration.defaultWebpagePreferences.allowsContentJavaScript = true

        let web = WKWebView(frame: .zero, configuration: configuration)
        web.isOpaque = true
        web.backgroundColor = .black
        web.scrollView.isScrollEnabled = false
        web.customUserAgent = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1"

        let clean = videoID.filter { $0.isLetter || $0.isNumber || $0 == "-" || $0 == "_" }
        let html = """
        <!doctype html>
        <html>
        <head>
          <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">
          <style>
            html,body{margin:0;padding:0;background:#000;height:100%;overflow:hidden}
            iframe{position:absolute;inset:0;width:100%;height:100%;border:0}
          </style>
        </head>
        <body>
          <iframe
            src="https://www.youtube.com/embed/\(clean)?playsinline=1&autoplay=1&rel=0&modestbranding=1&origin=https%3A%2F%2Farc.app"
            allow="autoplay; encrypted-media; picture-in-picture"
            allowfullscreen></iframe>
        </body>
        </html>
        """
        web.loadHTMLString(html, baseURL: URL(string: "https://arc.app"))
        return web
    }

    func updateUIView(_ uiView: WKWebView, context: Context) {}
}
