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
    @State private var trailer = false
    @State private var ambientTrailer = false
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.scenePhase) private var scenePhase
    private var item: MetaPreview { detail ?? media }
    private var seasons: [Int] { Array(Set((item.videos ?? []).compactMap(\.season))).sorted() }
    private var episodes: [Episode] { (item.videos ?? []).filter { $0.season == season }.sorted { ($0.episode ?? 0) < ($1.episode ?? 0) } }
    private var related: [MetaPreview] {
        var seen = Set<String>()
        return Array(addons.rails.flatMap(\.items).filter { other in
            other.key != item.key && other.type == item.type && !(Set(other.genres ?? []).intersection(item.genres ?? []).isEmpty) && seen.insert(other.key).inserted
        }.prefix(12))
    }
    var body: some View {
        ScrollView {
            LazyVStack(alignment: .leading, spacing: 24) {
                ZStack(alignment: .bottom) {
                    AsyncPoster(url: item.backdropURL)
                    if ambientTrailer, scenePhase == .active, let source = item.trailers?.first?.source {
                        TrailerWebView(videoID: source, ambient: true).allowsHitTesting(false).accessibilityHidden(true)
                    }
                    LinearGradient(colors: [.clear, Theme.background], startPoint: .top, endPoint: .bottom).frame(height: 110).allowsHitTesting(false)
                }.aspectRatio(16 / 9, contentMode: .fit).clipped()
                VStack(alignment: .leading, spacing: 16) {
                    Text(item.name).font(.largeTitle.bold()).fixedSize(horizontal: false, vertical: true)
                    Text(item.subtitle).font(.subheadline).foregroundStyle(.secondary)
                    Button("Reproduzir", systemImage: "play.fill") { play() }
                        .frame(maxWidth: .infinity).buttonStyle(.borderedProminent).tint(.white).foregroundStyle(.black).controlSize(.large).buttonBorderShape(.capsule)
                    HStack(spacing: 20) {
                        Button(app.isSaved(item) ? "Guardado" : "Guardar", systemImage: app.isSaved(item) ? "checkmark" : "plus") { app.toggleSave(item) }
                        ShareLink(item: item.shareURL) { Label("Partilhar", systemImage: "square.and.arrow.up") }
                        Menu {
                            Button("Ver em conjunto", systemImage: "person.2") { app.roomTitle = item; app.selection = .cinema; dismiss() }
                            if item.trailers?.first != nil { Button("Trailer", systemImage: "play.rectangle") { trailer = true } }
                        } label: { Label("Mais", systemImage: "ellipsis") }
                    }.buttonStyle(.bordered).labelStyle(.iconOnly).controlSize(.large).buttonBorderShape(.circle)
                    if let description = item.description {
                        Text(description).font(.body).lineLimit(expanded ? nil : 4)
                        Button(expanded ? "Menos" : "Mais") { expanded.toggle() }.font(.subheadline)
                    }
                    if !seasons.isEmpty {
                        Picker("Secção", selection: $section) { Text("Episódios").tag("episodes"); Text("Detalhes").tag("details") }.pickerStyle(.segmented)
                        if section == "episodes" {
                            Picker("Temporada", selection: $season) { ForEach(seasons, id: \.self) { Text("Temporada \($0)").tag($0) } }.pickerStyle(.menu)
                            ForEach(episodes) { episode in
                                Button { app.startPlayback(PlaybackRequest(media: item, episode: episode)) } label: {
                                    EpisodeCard(season: episode.season ?? season, episode: episode.episode ?? 0, title: episode.title ?? "Episódio", synopsis: episode.overview, progress: episodeProgress(episode), imageURL: episode.thumbnail.flatMap(URL.init(string:)))
                                }.buttonStyle(.pressableCard)
                            }
                        }
                    }
                    if section == "details" || seasons.isEmpty {
                        if let genres = item.genres { LabeledContent("Géneros", value: genres.joined(separator: ", ")) }
                        if let director = item.director { LabeledContent("Realização", value: director.joined(separator: ", ")) }
                        LabeledContent("Tipo", value: item.type == "movie" ? "Filme" : "Série")
                    }
                }.padding(.horizontal, 20)
                if let cast = item.cast, !cast.isEmpty {
                    Rail(title: "Elenco") { ForEach(cast, id: \.self) { CastCircle(name: $0) } }
                }
                if !related.isEmpty {
                    Rail(title: "Mais como este") {
                        ForEach(related, id: \.key) { other in
                            NavigationLink { TitleScreen(media: other) } label: { LandscapeCard(title: other.name, subtitle: other.year, imageURL: other.backdropURL) }.buttonStyle(.pressableCard)
                        }
                    }
                }
            }.padding(.bottom, 24)
        }
        .background(Theme.background).navigationBarTitleDisplayMode(.inline)
        .toolbar { ToolbarItem(placement: .topBarTrailing) { Button("Fechar", systemImage: "xmark") { dismiss() } } }
        .task(id: media.key) { detail = await addons.detail(media); season = seasons.first(where: { $0 > 0 }) ?? seasons.first ?? 1 }
        .task(id: detail?.key) {
            guard detail != nil, !reduceMotion, !ProcessInfo.processInfo.isLowPowerModeEnabled else { return }
            do { try await Task.sleep(for: .seconds(2.8)); ambientTrailer = true } catch { return }
        }
        .sheet(isPresented: $trailer) {
            if let source = item.trailers?.first?.source { TrailerScreen(videoID: source) }
        }
    }
    private func episodeProgress(_ episode: Episode) -> Double? { app.progress.first { $0.mediaId == item.id && $0.season == episode.season && $0.episode == episode.episode }?.fraction }
    private func play() {
        let resume = app.progress.first { $0.mediaId == item.id && $0.fraction < 0.95 }
        let episode = item.videos?.first { $0.season == resume?.season && $0.episode == resume?.episode } ?? episodes.first
        app.startPlayback(PlaybackRequest(media: item, episode: episode))
    }
}
struct TrailerScreen: View {
    let videoID: String
    @Environment(\.dismiss) private var dismiss
    var body: some View {
        NavigationStack {
            TrailerWebView(videoID: videoID).navigationTitle("Trailer").navigationBarTitleDisplayMode(.inline)
                .toolbar { ToolbarItem(placement: .confirmationAction) { Button("Fechar") { dismiss() } } }
        }
    }
}
struct TrailerWebView: UIViewRepresentable {
    var videoID: String
    var ambient = false
    func makeUIView(context: Context) -> WKWebView {
        let configuration = WKWebViewConfiguration()
        configuration.allowsInlineMediaPlayback = true
        let web = WKWebView(frame: .zero, configuration: configuration); web.isOpaque = false
        let clean = videoID.filter { $0.isLetter || $0.isNumber || $0 == "-" || $0 == "_" }
        if let url = URL(string: "https://www.youtube-nocookie.com/embed/\(clean)?playsinline=1" + (ambient ? "&autoplay=1&mute=1&controls=0" : "")) { web.load(URLRequest(url: url)) }
        return web
    }
    func updateUIView(_ uiView: WKWebView, context: Context) {}
}
