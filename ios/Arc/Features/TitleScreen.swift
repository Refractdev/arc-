import SwiftUI
import WebKit

struct TitleScreen: View {
    let media: MetaPreview
    @EnvironmentObject private var app: AppStore
    @EnvironmentObject private var addons: AddonStore
    @Environment(\.dismiss) private var dismiss
    @State private var detail: MetaPreview?
    @State private var section = "episodes"
    @State private var season = 1
    @State private var expanded = false
    @State private var trailerPlaying = false
    @State private var trailerUnavailable = false

    private var item: MetaPreview { detail ?? media }
    private var seasons: [Int] { Array(Set((item.videos ?? []).compactMap(\.season))).filter { $0 > 0 }.sorted() }
    private var episodes: [Episode] {
        (item.videos ?? []).filter { $0.season == season }.sorted { ($0.episode ?? 0) < ($1.episode ?? 0) }
    }
    private var trailerID: String? {
        let trailers = item.trailers ?? []
        let preferred = trailers.first { ($0.type ?? "").localizedCaseInsensitiveContains("trailer") }
        return Self.youtubeID((preferred ?? trailers.first)?.source)
    }

    private static func youtubeID(_ source: String?) -> String? {
        guard let source, !source.isEmpty else { return nil }
        if let components = URLComponents(string: source), let host = components.host?.lowercased() {
            if host == "youtu.be" || host.hasSuffix(".youtu.be") {
                return components.path.split(separator: "/").first.map(String.init).flatMap(validYouTubeID)
            }
            if host.contains("youtube.com") {
                let path = components.path.split(separator: "/").map(String.init)
                let candidate = components.queryItems?.first(where: { $0.name == "v" })?.value
                    ?? (path.firstIndex(of: "embed").flatMap { path.indices.contains($0 + 1) ? path[$0 + 1] : nil })
                    ?? (path.firstIndex(of: "shorts").flatMap { path.indices.contains($0 + 1) ? path[$0 + 1] : nil })
                return validYouTubeID(candidate)
            }
        }
        return validYouTubeID(source.trimmingCharacters(in: .whitespacesAndNewlines))
    }

    private static func validYouTubeID(_ candidate: String?) -> String? {
        guard let candidate, (6...20).contains(candidate.count), candidate.utf8.allSatisfy({ (65...90).contains($0) || (97...122).contains($0) || (48...57).contains($0) || $0 == 45 || $0 == 95 }) else { return nil }
        return candidate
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
                    actionButton("Sala", "person.2") {
                        app.roomTitle = item
                        app.selection = .cinema
                        dismiss()
                    }
                    if let description = item.description {
                        Text(description)
                            .font(.callout)
                            .foregroundStyle(.white.opacity(0.78))
                            .lineLimit(expanded ? nil : 4)
                        Button(expanded ? "Menos" : "Mais") { expanded.toggle() }
                            .font(.subheadline.weight(.semibold))
                            .tint(.white)
                    }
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

                if let trailerID { trailerSection(videoID: trailerID) }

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
        .safeAreaPadding(.bottom, 76)
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            ToolbarItem(placement: .topBarLeading) {
                Button("Voltar", systemImage: "chevron.left") { dismiss() }
                    .labelStyle(.iconOnly)
                    .buttonStyle(.glass)
                    .buttonBorderShape(.circle)
            }
            ToolbarItem(placement: .topBarTrailing) {
                ShareLink(item: item.shareURL) {
                    Image(systemName: "square.and.arrow.up")
                        .foregroundStyle(.white)
                        .padding(10)
                        .background(.ultraThinMaterial, in: Circle())
                }
                .accessibilityLabel("Partilhar título")
            }
        }
        .task(id: media.key) {
            let previewEpisode = (media.videos ?? [])
                .filter { ($0.season ?? 0) > 0 }
                .sorted { ($0.season ?? 0, $0.episode ?? 0) < ($1.season ?? 0, $1.episode ?? 0) }
                .first
            addons.prewarm(media, videoID: previewEpisode?.id ?? media.id)
            detail = await addons.detail(media)
            season = seasons.first ?? 1
            let first = (self.item.videos ?? [])
                .filter { ($0.season ?? 0) > 0 }
                .sorted { ($0.season ?? 0, $0.episode ?? 0) < ($1.season ?? 0, $1.episode ?? 0) }
                .first
            if first?.id != previewEpisode?.id { addons.prewarm(self.item, videoID: first?.id ?? self.item.id) }
        }
    }

    private var hero: some View {
        GeometryReader { proxy in
            ZStack(alignment: .bottomLeading) {
                if let backdrop = item.backdropURL {
                    AsyncPoster(url: backdrop, contentMode: .fill, width: 1800)
                        .frame(width: proxy.size.width, height: proxy.size.height)
                        .clipped()
                } else if let poster = item.posterURL {
                    AsyncPoster(url: poster, blurredFill: true, width: 1400)
                        .frame(width: proxy.size.width, height: proxy.size.height)
                } else {
                    LinearGradient(colors: [Theme.elevated, .black], startPoint: .top, endPoint: .bottom)
                }
                LinearGradient(stops: [
                    .init(color: .black.opacity(0.05), location: 0),
                    .init(color: .black.opacity(0.14), location: 0.38),
                    .init(color: .black.opacity(0.82), location: 0.76),
                    .init(color: Theme.background, location: 1)
                ], startPoint: .top, endPoint: .bottom)

                VStack(alignment: .leading, spacing: 12) {
                    Spacer()
                    AsyncLogo(url: item.logoURL, fallback: item.name, height: 58)
                        .frame(maxWidth: proxy.size.width * 0.9, alignment: .leading)
                    HStack(spacing: 8) {
                        if item.isSeries { Text("Série") } else { Text("Filme") }
                        if let year = item.year { Text(year) }
                        if let runtime = item.runtime { Text(runtime) }
                        if let rating = item.imdbRating { Text("★ \(rating)") }
                    }
                    .font(.subheadline.weight(.semibold))
                    .foregroundStyle(.white.opacity(0.86))
                    if let genres = item.genres, !genres.isEmpty {
                        Text(genres.prefix(3).joined(separator: " · "))
                            .font(.subheadline)
                            .foregroundStyle(.white.opacity(0.76))
                            .lineLimit(1)
                    }
                    AppleTVActions(item: item, play: play, save: { app.toggleSave(item) })
                        .padding(.top, 4)
                }
                .padding(.horizontal, 20)
                .padding(.bottom, 28)
            }
        }
        .frame(height: min(max(UIScreen.main.bounds.height * 0.72, 560), 760))
        .frame(maxWidth: .infinity)
        .clipped()
    }

    @ViewBuilder private func trailerSection(videoID: String) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            Text("Trailer")
                .font(.title3.weight(.bold))
                .padding(.horizontal, 20)
            ZStack {
                if trailerPlaying {
                    if trailerUnavailable {
                        VStack(spacing: 10) {
                            Image(systemName: "play.slash").font(.title2)
                            Text("Este trailer não está disponível agora.").font(.subheadline)
                            if let url = URL(string: "https://www.youtube.com/watch?v=\(videoID)") {
                                Link("Abrir no YouTube", destination: url).font(.subheadline.weight(.semibold))
                            }
                            Button("Tentar novamente") { trailerUnavailable = false }
                                .buttonStyle(.bordered)
                        }
                        .frame(maxWidth: .infinity, maxHeight: .infinity)
                        .background(Theme.surface)
                    } else {
                        TrailerWebView(videoID: videoID) { trailerUnavailable = true }
                    }
                } else {
                    AsyncPoster(url: item.backdropURL ?? item.posterURL, width: 1000)
                    LinearGradient(colors: [.clear, .black.opacity(0.3)], startPoint: .top, endPoint: .bottom)
                    Button { trailerPlaying = true } label: {
                        Label("Ver trailer", systemImage: "play.fill")
                            .font(.subheadline.weight(.semibold))
                            .padding(.horizontal, 16)
                            .padding(.vertical, 11)
                            .background(.ultraThinMaterial, in: Capsule())
                    }
                    .buttonStyle(.plain)
                    .foregroundStyle(.white)
                }
            }
            .frame(height: 196)
            .clipShape(RoundedRectangle(cornerRadius: 18, style: .continuous))
            .padding(.horizontal, 20)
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

/// Load YouTube's privacy-enhanced embed directly. The player owns its controls;
/// no API key is needed for an ordinary public trailer.
struct TrailerWebView: UIViewRepresentable {
    var videoID: String
    var onFailure: () -> Void = {}

    func makeUIView(context: Context) -> WKWebView {
        let configuration = WKWebViewConfiguration()
        configuration.allowsInlineMediaPlayback = true
        configuration.mediaTypesRequiringUserActionForPlayback = [.audio, .video]

        let coordinator = context.coordinator
        configuration.userContentController.add(coordinator, name: "trailerError")
        let web = WKWebView(frame: .zero, configuration: configuration)
        web.navigationDelegate = coordinator
        web.isOpaque = false
        web.backgroundColor = .black
        web.scrollView.backgroundColor = .black
        web.scrollView.isScrollEnabled = false

        context.coordinator.webView = web
        let html = """
        <!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1"><style>html,body,#player{margin:0;width:100%;height:100%;background:#000;overflow:hidden}</style></head><body><div id="player"></div><script src="https://www.youtube.com/iframe_api"></script><script>
        function onYouTubeIframeAPIReady(){new YT.Player('player',{height:'100%',width:'100%',videoId:'\(videoID)',playerVars:{playsinline:1,controls:1,rel:0,origin:'https://arc.app'},events:{onError:function(e){window.webkit.messageHandlers.trailerError.postMessage(String(e.data));}}});}
        </script></body></html>
        """
        web.loadHTMLString(html, baseURL: URL(string: "https://arc.app/"))
        return web
    }

    func updateUIView(_ uiView: WKWebView, context: Context) {}
    func makeCoordinator() -> Coordinator { Coordinator(onFailure: onFailure) }

    final class Coordinator: NSObject, WKNavigationDelegate, WKScriptMessageHandler {
        let onFailure: () -> Void
        weak var webView: WKWebView?
        init(onFailure: @escaping () -> Void) { self.onFailure = onFailure }
        func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) { onFailure() }
        func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) { onFailure() }
        func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) { onFailure() }
    }
}
