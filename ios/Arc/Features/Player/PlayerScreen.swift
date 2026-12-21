import SwiftUI
import AVKit
import UIKit

enum PlayerPanel: String, Identifiable { case sources, tracks, episodes, speed; var id: String { rawValue } }

struct PlayerScreen: View {
    let request: PlaybackRequest
    @EnvironmentObject private var app: AppStore
    @EnvironmentObject private var addons: AddonStore
    @EnvironmentObject private var room: CinemaSession
    @Environment(\.dismiss) private var dismiss
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.scenePhase) private var scenePhase
    @StateObject private var engine = PlayerEngine()
    @State private var controls = true
    @State private var panel: PlayerPanel?
    @State private var hideTask: Task<Void, Never>?
    @State private var retryTask: Task<Void, Never>?
    @State private var current: PlaybackRequest?
    @State private var resolvedMedia: MetaPreview?
    @State private var scrub = 0.0
    @State private var scrubbing = false
    @State private var lastSaved = -10
    @State private var previousSpeed: Float = 1
    @State private var landscape = false

    private var active: PlaybackRequest {
        current ?? PlaybackRequest(media: resolvedMedia ?? request.media, episode: request.episode)
    }
    private var isSeries: Bool { active.media.isSeries || active.episode != nil }

    var body: some View {
        GeometryReader { geometry in
            ZStack {
                Color.black.ignoresSafeArea()
                PlayerVideoSurface(engine: engine).ignoresSafeArea()

                HStack(spacing: 0) {
                    gestureZone(forward: false)
                    gestureZone(forward: true)
                }
                .gesture(MagnifyGesture().onEnded { value in engine.fill = value.magnification > 1 })
                .gesture(DragGesture(minimumDistance: 70).onEnded { value in
                    if value.translation.height > 120 && abs(value.translation.width) < 80 { dismiss() }
                })

                if !engine.subtitleText.isEmpty {
                    VStack {
                        Spacer()
                        Text(engine.subtitleText)
                            .font(.system(size: subtitleFontSize(app.preferences.subtitleSize), weight: .semibold))
                            .foregroundStyle(app.preferences.subtitleColor == "yellow" ? .yellow : .white)
                            .multilineTextAlignment(.center)
                            .shadow(color: .black, radius: app.preferences.subtitleStyle == "outline" ? 1 : 0,
                                    x: app.preferences.subtitleStyle == "depressed" ? -1 : 1,
                                    y: app.preferences.subtitleStyle == "raised" ? 1 : -1)
                            .padding(8)
                            .background(.black.opacity(0.65), in: RoundedRectangle(cornerRadius: 6))
                            .padding(.horizontal, 20)
                            .padding(.bottom, controls ? 120 : 24)
                    }
                    .allowsHitTesting(false)
                }

                if controls {
                    VStack(spacing: 0) {
                        topBar
                        Spacer(minLength: 8)
                        HStack(spacing: 26) {
                            playerButton("gobackward.10", label: "Recuar 10 segundos") { engine.seek(engine.position - 10) }
                            playerButton(engine.wantsPlayback ? "pause.fill" : "play.fill", label: engine.wantsPlayback ? "Pausar" : "Reproduzir", emphasized: true) { engine.toggle() }
                            playerButton("goforward.10", label: "Avançar 10 segundos") { engine.seek(engine.position + 10) }
                        }
                        Spacer(minLength: 8)
                        VStack(spacing: 10) {
                            Slider(
                                value: Binding(get: { min(max(0, scrubbing ? scrub : engine.position), max(1, engine.duration)) }, set: { value in
                                    scrub = value
                                    if !scrubbing { engine.seek(value) }
                                }),
                                in: 0...max(1, engine.duration)
                            ) { editing in
                                if editing {
                                    scrub = min(engine.position, max(1, engine.duration))
                                    scrubbing = true
                                    hideTask?.cancel()
                                } else if scrubbing {
                                    engine.seek(scrub)
                                    scrubbing = false
                                    scheduleHide()
                                }
                            }
                            .disabled(engine.duration <= 0)
                            .tint(Theme.accent)
                            .accessibilityLabel("Posição do vídeo")

                            HStack {
                                Text(time(scrubbing ? scrub : engine.position))
                                Spacer()
                                if engine.torrentRate > 0 {
                                    Label("\(engine.torrentRate / 1024) KB/s", systemImage: "arrow.down.circle")
                                        .font(.caption2.monospacedDigit())
                                        .foregroundStyle(.white.opacity(0.7))
                                }
                                Spacer()
                                Text(engine.duration > 0 ? "−" + time(max(0, engine.duration - (scrubbing ? scrub : engine.position))) : "--:--")
                            }
                            .font(.caption.monospacedDigit())
                            .foregroundStyle(.white.opacity(0.9))

                            quickActions
                        }
                        .padding(.horizontal, 8)
                        .padding(.top, 12)
                        .padding(.bottom, 8)
                        .background(LinearGradient(colors: [.clear, .black.opacity(0.78)], startPoint: .top, endPoint: .bottom))
                    }
                    .padding(.horizontal, geometry.size.width < 375 ? 12 : 20)
                    .padding(.vertical, 12)
                }

                if engine.loading && !engine.startupStalled {
                    VStack(spacing: 7) {
                        ProgressView().tint(.white)
                        Text("A preparar a reprodução…").font(.caption.weight(.medium))
                    }
                    .foregroundStyle(.white)
                    .padding(12)
                    .background(.black.opacity(0.75), in: RoundedRectangle(cornerRadius: 12))
                    .offset(y: 80)
                    .allowsHitTesting(false)
                }
                if let notice = engine.notice {
                    VStack {
                        Spacer()
                        Text(notice).font(.caption).padding(10)
                            .background(.black.opacity(0.8), in: Capsule())
                            .padding(.bottom, 160)
                    }.allowsHitTesting(false)
                }
                if engine.startupStalled && engine.error == nil {
                    VStack(spacing: 16) {
                        Text("A reprodução está a demorar mais do que o esperado.")
                            .multilineTextAlignment(.center)
                        Button("Tentar novamente") {
                            controls = true
                            retryPlayback()
                        }.buttonStyle(.borderedProminent)
                        if !engine.sources.isEmpty {
                            Button("Escolher outra fonte") { panel = .sources }
                        }
                        Button("Fechar") { dismiss() }
                    }
                    .padding(24)
                    .frame(maxWidth: 360)
                    .background(.regularMaterial, in: RoundedRectangle(cornerRadius: 24))
                    .padding(20)
                }
                if let error = engine.error {
                    VStack(spacing: 16) {
                        Text(error).multilineTextAlignment(.center)
                        Button("Tentar novamente") {
                            engine.error = nil
                            controls = true
                            retryPlayback()
                        }
                            .buttonStyle(.borderedProminent)
                        if !engine.sources.isEmpty {
                            Button("Ver fontes") { panel = .sources }
                        }
                        Button("Fechar") { dismiss() }
                    }
                    .padding(24)
                    .frame(maxWidth: 360)
                    .background(.regularMaterial, in: RoundedRectangle(cornerRadius: 24))
                    .padding(20)
                }
            }
        }
        .statusBarHidden(!controls)
        .persistentSystemOverlays(controls ? .automatic : .hidden)
        .sheet(item: $panel) { value in
            NavigationStack { panelView(value) }
                .presentationDetents([.medium, .large])
                .presentationDragIndicator(.visible)
        }
        .task(id: active.videoID) { await prepare() }
        .onChange(of: panel) { _, value in if value == nil { scheduleHide() } else { hideTask?.cancel() } }
        .onChange(of: engine.startupStalled) { _, stalled in
            if stalled { controls = true; hideTask?.cancel() }
        }
        .onChange(of: scenePhase) { _, phase in
            if phase != .active { app.recordPlayback(active, position: engine.position, duration: engine.duration) }
        }
        .onDisappear {
            hideTask?.cancel()
            retryTask?.cancel()
            app.recordPlayback(active, position: engine.position, duration: engine.duration)
            if room.isHost { room.broadcastPlayback(position: engine.position, playing: false, rate: engine.speed, videoID: active.videoID) }
            room.onPlayback = nil
            if !engine.pipActive { engine.stop() }
            setLandscape(false)
        }
    }

    private var topBar: some View {
        HStack(spacing: 10) {
            Button("Fechar", systemImage: "chevron.down") { dismiss() }
                .labelStyle(.iconOnly)
                .buttonStyle(.glass)
                .buttonBorderShape(.circle)
            Text(active.media.name)
                .font(.headline)
                .foregroundStyle(.white)
                .lineLimit(2)
                .frame(maxWidth: .infinity, alignment: .leading)
            AirPlayButton().frame(width: 44, height: 44).accessibilityLabel("AirPlay")
            Button(landscape ? "Restaurar ecrã" : "Rodar para ecrã inteiro", systemImage: landscape ? "rotate.left" : "rotate.right") {
                setLandscape(!landscape)
            }
            .labelStyle(.iconOnly)
            .buttonStyle(.glass)
            .buttonBorderShape(.circle)
            .accessibilityLabel(landscape ? "Restaurar ecrã vertical" : "Rodar para ecrã inteiro")
            Button(engine.fill ? "Ajustar ao ecrã" : "Preencher o vídeo", systemImage: engine.fill ? "arrow.down.right.and.arrow.up.left" : "arrow.up.left.and.arrow.down.right") { engine.fill.toggle() }
                .labelStyle(.iconOnly)
                .buttonStyle(.glass)
                .buttonBorderShape(.circle)
            .accessibilityLabel(engine.fill ? "Ajustar ao ecrã" : "Preencher o ecrã")
        }
    }

    private var quickActions: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 16) {
                quickAction("Fontes", "line.3.horizontal.decrease.circle") { panel = .sources }
                quickAction("Áudio e legendas", "captions.bubble") { panel = .tracks }
                if isSeries {
                    quickAction("Episódios", "rectangle.stack") { panel = .episodes }
                }
                quickAction("Velocidade", "speedometer") { panel = .speed }
                if engine.canRequestPiP {
                    quickAction("PiP", "pip.enter") { engine.startPictureInPicture() }
                }
            }
        }
        .contentMargins(.horizontal, 2, for: .scrollContent)
        .padding(.top, 2)
    }

    private func quickAction(_ title: String, _ symbol: String, _ action: @escaping () -> Void) -> some View {
        Button { action(); hideTask?.cancel() } label: {
            Label(title, systemImage: symbol)
                .font(.caption.weight(.medium))
                .lineLimit(1)
            .foregroundStyle(.white)
            .frame(minHeight: 44)
            .padding(.horizontal, 6)
        }
        .buttonStyle(.plain)
        .contentShape(Rectangle())
    }

    private func setLandscape(_ enabled: Bool) {
        landscape = enabled
        guard let scene = UIApplication.shared.connectedScenes.compactMap({ $0 as? UIWindowScene })
            .first(where: { $0.activationState == .foregroundActive }) else { landscape = false; return }
        let mask: UIInterfaceOrientationMask = enabled ? .landscape : .portrait
        scene.requestGeometryUpdate(.iOS(interfaceOrientations: mask)) { _ in
            guard enabled else { return }
            DispatchQueue.main.async {
                landscape = false
                app.notify("Não foi possível rodar o vídeo. Verifica o bloqueio de orientação.")
            }
        }
    }

    private func gestureZone(forward: Bool) -> some View {
        Color.clear
            .contentShape(Rectangle())
            .onTapGesture(count: 2) {
                engine.seek(engine.position + (forward ? 10 : -10))
                controls = true
                scheduleHide()
            }
            .onTapGesture {
                withAnimation(reduceMotion ? nil : .easeInOut(duration: 0.2)) { controls.toggle() }
                scheduleHide()
            }
            .onLongPressGesture(minimumDuration: 0.35, pressing: { pressed in
                if pressed { previousSpeed = engine.speed } else if engine.speed == 2 { engine.setSpeed(previousSpeed) }
            }, perform: { engine.setSpeed(2) })
            .accessibilityHidden(true)
    }

    private func playerButton(_ icon: String, label: String, emphasized: Bool = false, action: @escaping () -> Void) -> some View {
        Button { action(); scheduleHide() } label: {
            Image(systemName: icon)
                .font(.system(size: emphasized ? 25 : 20, weight: .semibold))
                .frame(width: emphasized ? 60 : 48, height: emphasized ? 60 : 48)
                .foregroundStyle(emphasized ? Color.black : Color.white)
                .background(emphasized ? Color.white : Color.black.opacity(0.35), in: Circle())
                .overlay(Circle().stroke(.white.opacity(emphasized ? 0 : 0.18), lineWidth: 1))
        }
        .buttonStyle(.plain)
        .accessibilityLabel(label)
    }

    @ViewBuilder private func panelView(_ value: PlayerPanel) -> some View {
        List {
            switch value {
            case .sources:
                if engine.sources.isEmpty { Text("Nenhuma fonte disponível para este título.") }
                ForEach(engine.sources) { source in
                    if engine.canPlay(source) {
                        Button {
                            engine.selectSource(source, preferences: app.preferences)
                            panel = nil
                        } label: {
                            sourceLabel(source, status: sourceStatus(source))
                        }
                    } else if let externalPage = source.externalPage {
                        Link(destination: externalPage) {
                            sourceLabel(source, status: "Abrir no navegador")
                        }
                    } else {
                        sourceLabel(source, status: source.requiresProxy ? "Requer servidor" : "Indisponível")
                    }
                }
            case .tracks:
                Section("Áudio") {
                    ForEach(engine.audioOptions) { option in
                        Button { engine.selectAudio(option) } label: {
                            HStack {
                                Text(option.name)
                                Spacer()
                                if engine.selectedAudio == option.name { Image(systemName: "checkmark") }
                            }
                        }
                    }
                }
                subtitleSection
            case .episodes:
                let videos = (active.media.videos ?? [])
                    .filter { ($0.season ?? 0) > 0 }
                    .sorted { ($0.season ?? 0, $0.episode ?? 0) < ($1.season ?? 0, $1.episode ?? 0) }
                if videos.isEmpty {
                    Text("Este título não tem episódios.")
                }
                ForEach(videos) { episode in
                    Button("T\(episode.season ?? 0) E\(episode.episode ?? 0) · \(episode.title ?? "Episódio")") {
                        switchEpisode(episode)
                        panel = nil
                    }
                }
            case .speed:
                ForEach([0.5, 0.75, 1.0, 1.25, 1.5, 2.0], id: \.self) { speed in
                    Button { engine.setSpeed(Float(speed)); panel = nil } label: {
                        HStack {
                            Text("\(speed.formatted())×")
                            Spacer()
                            if engine.speed == Float(speed) { Image(systemName: "checkmark") }
                        }
                    }
                }
            }
        }
        .navigationTitle(panelTitle(value))
        .navigationBarTitleDisplayMode(.inline)
        .toolbar { Button("Fechar") { panel = nil } }
    }

    private var subtitleSection: some View {
        return Section("Legendas") {
            Button { engine.selectEmbedded(nil) } label: {
                HStack {
                    Text("Desativadas")
                    Spacer()
                    if engine.selectedSubtitle == "off" { Image(systemName: "checkmark") }
                }
            }
            if engine.subtitleOptions.isEmpty && engine.externalSubtitles.isEmpty {
                Text("Sem idiomas disponíveis").foregroundStyle(.secondary)
            }
            ForEach(engine.subtitleOptions) { option in
                Button { engine.selectEmbedded(option) } label: {
                    HStack {
                        Text(option.name)
                        Spacer()
                        if engine.selectedSubtitle == option.name { Image(systemName: "checkmark") }
                    }
                }
            }
            ForEach(Array(engine.externalSubtitles.enumerated()), id: \.offset) { index, source in
                Button { engine.selectExternal(source) } label: {
                    HStack {
                        Text("\(subtitleLanguageLabel(source.lang)) · Externa \(index + 1)")
                        Spacer()
                        if engine.selectedSubtitle == source.url { Image(systemName: "checkmark") }
                    }
                }
            }
        }
    }

    private func subtitleLanguageLabel(_ language: String) -> String {
        switch language.lowercased() {
        case "pt-pt": return "Português (Portugal)"
        case "pt-br", "pob", "pb": return "Português (Brasil)"
        default: return language.subtitleLanguageName
        }
    }

    private func panelTitle(_ value: PlayerPanel) -> String {
        switch value {
        case .sources: "Fontes"
        case .tracks: "Áudio e legendas"
        case .episodes: "Episódios"
        case .speed: "Velocidade"
        }
    }

    private func sourceLabel(_ source: StreamSource, status: String) -> some View {
        HStack {
            VStack(alignment: .leading, spacing: 4) {
                Text(source.displayName)
                Text(source.addonName ?? source.name ?? "Addon")
                    .font(.caption)
                    .foregroundStyle(.secondary)
            }
            Spacer()
            Text(status).font(.caption2).foregroundStyle(.secondary)
            if engine.selectedSource == source.id { Image(systemName: "checkmark") }
        }
    }

    private func sourceStatus(_ source: StreamSource) -> String {
        if engine.hasFailed(source) { return "Falhou · tocar para tentar" }
        if engine.selectedSource == source.id {
            if engine.loading { return "A carregar · \(source.qualityLabel)" }
            return engine.playing ? "A reproduzir · \(source.qualityLabel)" : "Em pausa · \(source.qualityLabel)"
        }
        return source.qualityLabel
    }

    private func prepare(reloadSources: Bool = false) async {
        let playback = active
        let needsEpisodes = playback.episode == nil && playback.media.isSeries && (playback.media.videos ?? []).isEmpty
        if needsEpisodes { engine.error = nil; engine.loading = true }
        let detailTask = Task { await Deadline.race(seconds: needsEpisodes ? 8 : 3) { await addons.detail(playback.media) } ?? playback.media }
        var detailed = playback.media
        if playback.episode == nil, playback.media.isSeries, (playback.media.videos ?? []).isEmpty {
            detailed = await detailTask.value
        }
        guard !Task.isCancelled else { detailTask.cancel(); return }
        resolvedMedia = detailed
        if current == nil, request.episode == nil, let videos = detailed.videos, !videos.isEmpty {
            let resume = app.progress.first { $0.mediaId == detailed.id && $0.fraction < 0.95 }
            let episode = videos.first { $0.season == resume?.season && $0.episode == resume?.episode }
                ?? videos.filter { ($0.season ?? 0) > 0 }
                    .sorted { ($0.season ?? 0, $0.episode ?? 0) < ($1.season ?? 0, $1.episode ?? 0) }
                    .first
            if let episode {
                current = PlaybackRequest(media: detailed, episode: episode)
                return
            }
        }
        if needsEpisodes && current == nil {
            engine.loading = false
            engine.error = "Não foi possível carregar os episódios. Verifica a ligação e tenta novamente."
            detailTask.cancel()
            return
        }
        let entry = app.progress.first { $0.key == active.media.key + ":" + active.videoID }
        engine.onTick = { position, duration in
            if Int(position) - lastSaved >= 5 || Int(position) < lastSaved {
                lastSaved = Int(position)
                app.recordPlayback(active, position: position, duration: duration)
            }
            if room.isHost && Int(position).isMultiple(of: 2) {
                room.broadcastPlayback(position: position, playing: engine.playing, rate: engine.speed, videoID: active.videoID)
            }
        }
        engine.onTransport = { position, playing, speed in
            if room.isHost { room.broadcastPlayback(position: position, playing: playing, rate: speed, videoID: active.videoID) }
        }
        room.onPlayback = { state in
            guard state.videoID == active.videoID else {
                if !room.isHost, let episode = active.media.videos?.first(where: { $0.id == state.videoID }) {
                    switchEpisode(episode)
                }
                return
            }
            let elapsed = state.playing ? max(0, min(5, Date().timeIntervalSince1970 - state.sentAt)) * Double(state.rate) : 0
            engine.sync(position: state.position + elapsed + room.offset, playing: state.playing, rate: state.rate)
        }
        engine.onEnd = {
            app.recordPlayback(active, position: engine.duration, duration: engine.duration)
            guard app.preferences.autoPlayNext, let currentEpisode = active.episode else { return }
            let videos = (active.media.videos ?? [])
                .filter { ($0.season ?? 0) > 0 }
                .sorted { ($0.season ?? 0, $0.episode ?? 0) < ($1.season ?? 0, $1.episode ?? 0) }
            if let index = videos.firstIndex(where: { $0.id == currentEpisode.id }), index + 1 < videos.count {
                switchEpisode(videos[index + 1])
            }
        }
        await engine.prepare(
            request: active,
            addons: addons,
            preferences: app.preferences,
            resume: (entry?.fraction ?? 1) < 0.95 ? (entry?.position ?? 0) : 0,
            reloadSources: reloadSources
        )
        guard !Task.isCancelled else { detailTask.cancel(); return }
        if detailed.videos == nil || detailed.logo == nil || detailed.description == nil {
            Task { @MainActor in
                let enriched = await detailTask.value
                guard active.media.id == playback.media.id else { return }
                resolvedMedia = enriched
                if let selected = current, enriched.videos?.contains(where: { $0.id == selected.videoID }) == true {
                    current = PlaybackRequest(media: enriched, episode: selected.episode)
                }
            }
        }
        scheduleHide()
    }

    private func retryPlayback() {
        retryTask?.cancel()
        retryTask = Task { await prepare(reloadSources: true) }
    }

    private func switchEpisode(_ episode: Episode) {
        app.recordPlayback(active, position: engine.position, duration: engine.duration)
        engine.player.pause()
        engine.vlc.stop()
        current = PlaybackRequest(media: active.media, episode: episode)
        lastSaved = -10
    }

    private func scheduleHide() {
        hideTask?.cancel()
        guard controls, panel == nil else { return }
        hideTask = Task {
            try? await Task.sleep(for: .seconds(7))
            guard !Task.isCancelled, engine.playing, !engine.loading, !engine.startupStalled, !scrubbing else { return }
            controls = false
        }
    }

    private func time(_ seconds: Double) -> String {
        guard seconds.isFinite else { return "0:00" }
        let value = Int(max(0, seconds))
        return value >= 3600
            ? String(format: "%d:%02d:%02d", value / 3600, value / 60 % 60, value % 60)
            : String(format: "%d:%02d", value / 60, value % 60)
    }
}
