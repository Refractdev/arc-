import SwiftUI
import WebKit

struct TitleScreen: View {
    let media: MetaPreview
    @EnvironmentObject private var app: AppStore
    @EnvironmentObject private var addons: AddonStore
    @Environment(\.dismiss) private var dismiss
    @State private var detail: MetaPreview?
    @State private var season = 1
    @State private var expanded = false
    @State private var selectedTrailer: String?
    @State private var trailerUnavailable = false
    @State private var castCredits: [SeriesCredits.Credit] = []
    @State private var tmdbCredits: [TMDBCredits.Credit] = []
    @State private var tmdbRelated: [MetaPreview] = []
    @State private var showingCast = false
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    private var item: MetaPreview { detail ?? media }
    private var seasons: [Int] { Array(Set((item.videos ?? []).compactMap(\.season))).filter { $0 > 0 }.sorted() }
    private var episodes: [Episode] {
        (item.videos ?? []).filter { $0.season == season }.sorted { ($0.episode ?? 0) < ($1.episode ?? 0) }
    }
    private var related: [MetaPreview] {
        if !tmdbRelated.isEmpty { return Array(tmdbRelated.prefix(12)) }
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
                if item.isSeries && !seasons.isEmpty { episodeList }
                if !item.youtubeTrailerIDs.isEmpty { trailerSection }

                if !related.isEmpty {
                    Rail(title: "Mais como este") {
                        ForEach(related, id: \.key) { other in
                            NavigationLink { TitleScreen(media: other) } label: {
                                PosterCard(
                                    title: other.name,
                                    subtitle: other.year,
                                    posterURL: other.posterURL,
                                    width: 112
                                )
                            }.buttonStyle(.pressableCard)
                        }
                    }
                }
                if !tmdbCredits.isEmpty || !castCredits.isEmpty || !(item.cast ?? []).isEmpty || !(item.director ?? []).isEmpty {
                    Rail(title: "Elenco e equipa", actionTitle: "Ver todos", action: { showingCast = true }) {
                        ForEach(Array(tmdbCredits.enumerated()), id: \.offset) { _, credit in
                            CastCircle(name: credit.name, role: credit.character, imageURL: credit.imageURL)
                        }
                        ForEach(castCredits.filter { credit in
                            !tmdbCredits.contains { $0.name.localizedCaseInsensitiveCompare(credit.person.name) == .orderedSame }
                        }) { credit in
                            CastCircle(name: credit.person.name, role: credit.character.name, imageURL: credit.person.image?.medium)
                        }
                        ForEach((item.cast ?? []).filter { name in
                            !castCredits.contains { $0.person.name.localizedCaseInsensitiveCompare(name) == .orderedSame }
                                && !tmdbCredits.contains { $0.name.localizedCaseInsensitiveCompare(name) == .orderedSame }
                        }, id: \.self) { name in
                            CastCircle(name: name)
                        }
                        ForEach(item.director ?? [], id: \.self) { name in
                            CastCircle(name: name, role: "Realização")
                        }
                    }
                    if !castCredits.isEmpty, let tvmaze = URL(string: "https://www.tvmaze.com/") {
                        Link("Elenco de séries via TVmaze", destination: tvmaze)
                            .font(.caption)
                            .foregroundStyle(.secondary)
                            .padding(.horizontal, 20)
                    }
                }
            }.padding(.bottom, 28)
        }
        .background(Theme.background)
        .ignoresSafeArea(.container, edges: .top)
        .navigationBarTitleDisplayMode(.inline)
        .navigationBarBackButtonHidden()
        .toolbarBackground(.hidden, for: .navigationBar)
        .toolbar {
            ToolbarItem(placement: .topBarLeading) {
                Button("Voltar", systemImage: "chevron.left") { dismiss() }
                .labelStyle(.iconOnly)
                .tint(.white)
                .accessibilityLabel("Voltar")
            }
            ToolbarItem(placement: .topBarTrailing) {
                ShareLink(item: item.shareURL) {
                    Image(systemName: "square.and.arrow.up")
                }
                .tint(.white)
                .accessibilityLabel("Partilhar título")
            }
        }
        .sheet(isPresented: $showingCast) {
            NavigationStack {
                ScrollView {
                    LazyVGrid(columns: [GridItem(.adaptive(minimum: 92), spacing: 16)], spacing: 24) {
                        ForEach(Array(tmdbCredits.enumerated()), id: \.offset) { _, credit in
                            CastCircle(name: credit.name, role: credit.character, imageURL: credit.imageURL)
                        }
                        ForEach(castCredits.filter { credit in
                            !tmdbCredits.contains { $0.name.localizedCaseInsensitiveCompare(credit.person.name) == .orderedSame }
                        }) { credit in
                            CastCircle(name: credit.person.name, role: credit.character.name, imageURL: credit.person.image?.medium)
                        }
                        ForEach((item.cast ?? []).filter { name in
                            !castCredits.contains { $0.person.name.localizedCaseInsensitiveCompare(name) == .orderedSame }
                                && !tmdbCredits.contains { $0.name.localizedCaseInsensitiveCompare(name) == .orderedSame }
                        }, id: \.self) { name in
                            CastCircle(name: name)
                        }
                        ForEach(item.director ?? [], id: \.self) { name in
                            CastCircle(name: name, role: "Realização")
                        }
                    }
                    .padding(20)
                }
                .background(Theme.background)
                .navigationTitle("Elenco e equipa")
                .navigationBarTitleDisplayMode(.inline)
                .toolbar { Button("Fechar") { showingCast = false } }
            }
        }
        .task(id: media.key) {
            let previewEpisode = (media.videos ?? [])
                .filter { ($0.season ?? 0) > 0 }
                .sorted { ($0.season ?? 0, $0.episode ?? 0) < ($1.season ?? 0, $1.episode ?? 0) }
                .first
            addons.prewarm(media, videoID: previewEpisode?.id ?? media.id)
            let hydrated = await addons.detail(media)
            guard !Task.isCancelled else { return }
            detail = hydrated
            if !seasons.contains(season) { season = seasons.first ?? 1 }
            let first = (self.item.videos ?? [])
                .filter { ($0.season ?? 0) > 0 }
                .sorted { ($0.season ?? 0, $0.episode ?? 0) < ($1.season ?? 0, $1.episode ?? 0) }
                .first
            if first?.id != previewEpisode?.id { addons.prewarm(self.item, videoID: first?.id ?? self.item.id) }
        }
        .task(id: media.key) {
            let token = TMDBMetadata.token
            async let creditsResult = TMDBCredits.fetch(for: media, token: token)
            async let relatedResult = TMDBCredits.recommendations(for: media, token: token)
            let (credits, suggestions) = await (creditsResult, relatedResult)
            guard !Task.isCancelled else { return }
            tmdbCredits = credits
            tmdbRelated = suggestions
            if credits.isEmpty && media.isSeries {
                let fallback = await SeriesCredits.fetch(imdbID: media.imdbID ?? media.id)
                if !Task.isCancelled { castCredits = fallback }
            }
        }
    }

    private var hero: some View {
        let poster = media.posterURL ?? item.posterURL
        let artwork = poster ?? media.backdropURL ?? item.backdropURL
        return VStack(alignment: .leading, spacing: 12) {
            ZStack(alignment: .bottomLeading) {
                AsyncPoster(url: artwork, width: 1200)
                LinearGradient(colors: [.clear, .clear, Theme.background], startPoint: .top, endPoint: .bottom)
                    .allowsHitTesting(false)
                VStack(alignment: .leading, spacing: 8) {
                    AsyncLogo(url: item.logoURL, fallback: item.name, height: 52)
                    Text(([item.isSeries ? "Série" : "Filme"] + (item.genres ?? []).prefix(2).map(\.reeloGenreLabel)).joined(separator: " · "))
                        .font(.subheadline.weight(.medium))
                        .foregroundStyle(.secondary)
                }
                .padding(.horizontal, 20)
                .padding(.bottom, 4)
            }
            .aspectRatio(poster == nil ? 1.0 : 2.0 / 3.0, contentMode: .fit)

            VStack(alignment: .leading, spacing: 12) {
                HStack(spacing: 12) {
                    AppleTVActions(item: item, play: play, save: { app.toggleSave(item) }, compact: true)
                    Button("Sala", systemImage: "person.2") {
                        app.roomTitle = item
                        app.selection = .cinema
                        dismiss()
                    }
                    .labelStyle(.iconOnly)
                    .buttonStyle(.bordered)
                    .buttonBorderShape(.circle)
                    .frame(minWidth: 44, minHeight: 44)
                }
                if let description = item.description, !description.isEmpty {
                    Text(description)
                        .font(.callout)
                        .foregroundStyle(.secondary)
                        .lineLimit(expanded ? nil : 3)
                    Button(expanded ? "Menos" : "Mais") {
                        withAnimation(reduceMotion ? nil : .easeInOut(duration: 0.2)) { expanded.toggle() }
                    }
                    .font(.subheadline.weight(.semibold))
                    .tint(.white)
                }
                if !item.subtitle.isEmpty {
                    Text(item.subtitle)
                        .font(.subheadline.weight(.medium))
                        .foregroundStyle(.secondary)
                }
            }
            .padding(.horizontal, 20)
        }
    }

    private var trailerSection: some View {
        VStack(alignment: .leading, spacing: 12) {
            Rail(title: "Trailers") {
                ForEach(Array(item.youtubeTrailerIDs.enumerated()), id: \.element) { index, videoID in
                    Button {
                        trailerUnavailable = false
                        selectedTrailer = videoID
                    } label: {
                        LandscapeCard(
                            title: item.youtubeTrailerIDs.count == 1 ? "Trailer" : "Trailer \(index + 1)",
                            subtitle: item.name,
                            imageURL: URL(string: "https://i.ytimg.com/vi/\(videoID)/hqdefault.jpg"),
                            fallbackURL: item.backdropURL
                        )
                    }
                    .buttonStyle(.pressableCard)
                }
            }
            if let selectedTrailer {
                Group {
                    if trailerUnavailable {
                        if let url = URL(string: "https://www.youtube.com/watch?v=\(selectedTrailer)") {
                            Link("Abrir trailer no YouTube", destination: url)
                                .frame(maxWidth: .infinity, minHeight: 50)
                        }
                    } else {
                        TrailerWebView(videoID: selectedTrailer, autoplay: true) { trailerUnavailable = true }
                            .id(selectedTrailer)
                            .frame(height: 220)
                    }
                }
                .padding(.horizontal, 20)
            }
        }
        .onChange(of: app.playback?.id) { _, request in
            if request != nil { selectedTrailer = nil }
        }
    }

    private var episodeList: some View {
        VStack(alignment: .leading, spacing: 12) {
            SectionHeader(title: "Episódios")
            Menu {
                Picker("Temporada", selection: $season) {
                    ForEach(seasons, id: \.self) { Text("Temporada \($0)").tag($0) }
                }
            } label: {
                Label("Temporada \(season)", systemImage: "chevron.up.chevron.down")
                    .font(.title3.bold())
                    .foregroundStyle(.primary)
            }
            .padding(.horizontal, 20)

            ScrollView(.horizontal) {
                LazyHStack(alignment: .top, spacing: 12) {
                    ForEach(episodes) { episode in
                        Button {
                            app.startPlayback(PlaybackRequest(media: item, episode: episode))
                        } label: {
                            VStack(alignment: .leading, spacing: 8) {
                                AsyncPoster(url: episode.thumbnail.flatMap(URL.init(string:)) ?? item.backdropURL ?? item.posterURL, width: 600)
                                    .frame(height: 124)
                                VStack(alignment: .leading, spacing: 5) {
                                    if let number = episode.episode {
                                        Text("Episódio \(number)").font(.caption.weight(.semibold)).foregroundStyle(.secondary)
                                    }
                                    Text(episode.title ?? "Episódio").font(.headline).lineLimit(2)
                                    if let synopsis = episode.overview, !synopsis.isEmpty {
                                        Text(synopsis).font(.subheadline).foregroundStyle(.secondary).lineLimit(3)
                                    }
                                    if let runtime = episode.runtime {
                                        Text("\(runtime) min").font(.caption).foregroundStyle(.secondary)
                                    }
                                    if let progress = episodeProgress(episode), progress > 0 {
                                        ProgressView(value: min(progress, 1)).tint(.white)
                                    }
                                }
                                .padding([.horizontal, .bottom], 12)
                            }
                            .foregroundStyle(.primary)
                            .frame(width: 224, alignment: .leading)
                            .background(Theme.elevated, in: RoundedRectangle(cornerRadius: 16))
                            .clipShape(RoundedRectangle(cornerRadius: 16))
                        }
                        .buttonStyle(.pressableCard)
                    }
                }
                .scrollTargetLayout()
            }
            .scrollIndicators(.hidden)
            .scrollTargetBehavior(.viewAligned)
            .contentMargins(.horizontal, 20, for: .scrollContent)
            .id(season)
        }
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
    var autoplay = false
    var muted = false
    var onFailure: () -> Void = {}

    func makeUIView(context: Context) -> WKWebView {
        let configuration = WKWebViewConfiguration()
        configuration.allowsInlineMediaPlayback = true
        configuration.mediaTypesRequiringUserActionForPlayback = autoplay ? [] : .all

        let coordinator = context.coordinator
        configuration.userContentController.add(coordinator, name: "trailerError")
        let web = WKWebView(frame: .zero, configuration: configuration)
        web.navigationDelegate = coordinator
        web.isOpaque = false
        web.backgroundColor = .black
        web.scrollView.backgroundColor = .black
        web.scrollView.isScrollEnabled = false

        context.coordinator.muted = muted
        let origin = "https://dev.refract.arc"
        let auto = autoplay ? "true" : "false"
        let initialMute = muted ? "true" : "false"
        let html = """
        <!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="strict-origin-when-cross-origin"><style>html,body,#player{margin:0;width:100%;height:100%;background:#000;overflow:hidden}</style></head><body><div id="player"></div><script>
        let player, ready = false, muted = \(initialMute);
        function setTrailerMute(value) {
            muted = value;
            if (ready) muted ? player.mute() : player.unMute();
        }
        function onYouTubeIframeAPIReady() {
            player = new YT.Player('player', {
                height: '100%', width: '100%', videoId: '\(videoID)',
                playerVars: {playsinline: 1, controls: 1, rel: 0, origin: '\(origin)'},
                events: {
                    onReady: () => { ready = true; setTrailerMute(muted); if (\(auto)) player.playVideo(); },
                    onError: e => window.webkit.messageHandlers.trailerError.postMessage(String(e.data))
                }
            });
        }
        const api = document.createElement('script');
        api.src = 'https://www.youtube.com/iframe_api';
        api.onerror = () => window.webkit.messageHandlers.trailerError.postMessage('network');
        document.head.appendChild(api);
        </script></body></html>
        """
        web.loadHTMLString(html, baseURL: URL(string: origin))
        return web
    }

    func updateUIView(_ uiView: WKWebView, context: Context) {
        guard context.coordinator.muted != muted else { return }
        context.coordinator.muted = muted
        uiView.evaluateJavaScript("setTrailerMute(\(muted ? "true" : "false"))", completionHandler: nil)
    }

    static func dismantleUIView(_ uiView: WKWebView, coordinator: Coordinator) {
        uiView.navigationDelegate = nil
        uiView.configuration.userContentController.removeScriptMessageHandler(forName: "trailerError")
        uiView.loadHTMLString("", baseURL: nil)
    }
    func makeCoordinator() -> Coordinator { Coordinator(onFailure: onFailure) }

    final class Coordinator: NSObject, WKNavigationDelegate, WKScriptMessageHandler {
        let onFailure: () -> Void
        var muted = false
        init(onFailure: @escaping () -> Void) { self.onFailure = onFailure }
        func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) { onFailure() }
        func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) { onFailure() }
        func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) { onFailure() }
    }
}

extension MetaPreview {
    var youtubeTrailerIDs: [String] {
        let entries = trailers ?? []
        let preferred = entries.filter { ($0.type ?? "").localizedCaseInsensitiveContains("trailer") }
        let other = entries.filter { !($0.type ?? "").localizedCaseInsensitiveContains("trailer") }
        var seen = Set<String>()
        return (preferred + other).compactMap { Self.youtubeID($0.source) }.filter { seen.insert($0).inserted }
    }

    private static func youtubeID(_ source: String?) -> String? {
        guard let raw = source?.trimmingCharacters(in: .whitespacesAndNewlines), !raw.isEmpty else { return nil }
        let source = raw.hasPrefix("//") ? "https:" + raw : raw
        if let components = URLComponents(string: source), let host = components.host?.lowercased() {
            if host == "youtu.be" || host.hasSuffix(".youtu.be") {
                return components.path.split(separator: "/").first.map(String.init).flatMap(validYouTubeID)
            }
            if host == "youtube.com" || host.hasSuffix(".youtube.com") || host == "www.youtube-nocookie.com" {
                let path = components.path.split(separator: "/").map(String.init)
                if let candidate = components.queryItems?.first(where: { $0.name == "v" })?.value {
                    return validYouTubeID(candidate)
                }
                if path.count >= 2, ["embed", "shorts", "live"].contains(path[0]) {
                    return validYouTubeID(path[1])
                }
                return nil
            }
        }
        return validYouTubeID(source.trimmingCharacters(in: .whitespacesAndNewlines))
    }

    private static func validYouTubeID(_ candidate: String?) -> String? {
        guard let candidate, candidate.count == 11, candidate.utf8.allSatisfy({ (65...90).contains($0) || (97...122).contains($0) || (48...57).contains($0) || $0 == 45 || $0 == 95 }) else { return nil }
        return candidate
    }
}
