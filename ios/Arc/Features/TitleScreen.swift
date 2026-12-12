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
        HStack(alignment: .center, spacing: 18) {
            if item.posterURL != nil {
                AsyncPoster(url: item.posterURL, contentMode: .fit, width: 900)
                    .frame(width: 142, height: 214)
                    .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
                    .overlay(RoundedRectangle(cornerRadius: 16, style: .continuous).stroke(.white.opacity(0.12), lineWidth: 1))
                    .shadow(color: .black.opacity(0.35), radius: 18, y: 8)
                    .accessibilityLabel("Poster de \(item.name)")
            }
            VStack(alignment: .leading, spacing: 10) {
                AsyncLogo(url: item.logoURL, fallback: item.name, height: 44)
                    .frame(maxWidth: .infinity, alignment: .leading)
                HStack(spacing: 7) {
                    if let year = item.year { Text(year) }
                    if let rating = item.imdbRating { Text("★ \(rating)") }
                    if let runtime = item.runtime { Text(runtime) }
                    if !seasons.isEmpty { Text("\(seasons.count) temporada\(seasons.count == 1 ? "" : "s")") }
                }
                .font(.caption.weight(.medium))
                .foregroundStyle(Theme.textSecondary)
                if let genres = item.genres, !genres.isEmpty {
                    Text(genres.prefix(3).joined(separator: " · "))
                        .font(.caption)
                        .foregroundStyle(Theme.textTertiary)
                        .lineLimit(2)
                }
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(.horizontal, 20)
        .padding(.top, 14)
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
                Button { app.toggleSave(item) } label: {
                    Image(systemName: app.isSaved(item) ? "checkmark" : "plus")
                        .font(.title3.weight(.semibold))
                        .frame(width: 46, height: 46)
                        .foregroundStyle(.white)
                        .background(Theme.elevated, in: Circle())
                }
                .buttonStyle(.plain)
                .accessibilityLabel(app.isSaved(item) ? "Remover da lista" : "Adicionar à lista")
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

    @ViewBuilder private func trailerSection(videoID: String) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            Text("Trailer")
                .font(.title3.weight(.bold))
                .padding(.horizontal, 20)
            ZStack {
                if trailerPlaying {
                    TrailerWebView(videoID: videoID)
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

/// Load YouTube's privacy-enhanced embed directly. The player owns its controls;
/// no API key is needed for an ordinary public trailer.
struct TrailerWebView: UIViewRepresentable {
    var videoID: String

    func makeUIView(context: Context) -> WKWebView {
        let configuration = WKWebViewConfiguration()
        configuration.allowsInlineMediaPlayback = true
        configuration.mediaTypesRequiringUserActionForPlayback = [.audio, .video]

        let web = WKWebView(frame: .zero, configuration: configuration)
        web.isOpaque = true
        web.backgroundColor = .black
        web.scrollView.isScrollEnabled = false

        let clean = videoID.filter { $0.isLetter || $0.isNumber || $0 == "-" || $0 == "_" }
        var components = URLComponents(string: "https://www.youtube-nocookie.com/embed/\(clean)")
        components?.queryItems = [
            URLQueryItem(name: "playsinline", value: "1"),
            URLQueryItem(name: "autoplay", value: "0"),
            URLQueryItem(name: "controls", value: "1"),
            URLQueryItem(name: "rel", value: "0")
        ]
        if let url = components?.url { web.load(URLRequest(url: url)) }
        return web
    }

    func updateUIView(_ uiView: WKWebView, context: Context) {}
}
