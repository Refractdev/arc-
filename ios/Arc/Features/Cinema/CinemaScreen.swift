import SwiftUI
import CoreImage.CIFilterBuiltins
import UIKit

struct CinemaScreen: View {
    @EnvironmentObject private var room: CinemaSession
    @EnvironmentObject private var addons: AddonStore
    @EnvironmentObject private var app: AppStore
    @State private var whisper = ""
    @State private var reactions = false
    @State private var whispers = false
    @State private var leaving = false
    @State private var pick: MetaPreview?
    @State private var picker = false
    @State private var launched = false

    private var catalogue: [MetaPreview] {
        var seen = Set<String>()
        return addons.rails.flatMap(\.items).filter { seen.insert($0.key).inserted }
    }

    var body: some View {
        ZStack {
            List {
                if room.code.isEmpty {
                    welcome
                    joinSection
                } else {
                    roomSections
                }
            }
            .floatingTabClearance()
            .scrollContentBackground(.hidden)

            if room.countdown > 0 {
                countdownOverlay
            }
        }
        .background(Theme.background)
        .navigationTitle("Sala de Cinema")
        .navigationBarTitleDisplayMode(.inline)
        .sheet(isPresented: $picker) {
            NavigationStack {
                MoviePicker(items: catalogue) { item in
                    pick = item
                    picker = false
                }
                .navigationTitle("Escolher filme")
                .toolbar { Button("Fechar") { picker = false } }
            }
        }
        .onChange(of: room.started) { _, value in
            guard value, !launched, let media = room.media else { return }
            launched = true
            app.startPlayback(PlaybackRequest(media: media))
        }
        .onChange(of: room.code) { _, value in
            if value.isEmpty { launched = false; pick = nil }
        }
        .sheet(isPresented: $reactions) {
            NavigationStack {
                LazyVGrid(columns: [GridItem(.adaptive(minimum: 80))], spacing: 24) {
                    ForEach(["😂", "❤️", "👏", "😮", "😢", "🔥"], id: \.self) { emoji in
                        Button { room.react(emoji); reactions = false } label: {
                            Text(emoji).font(.largeTitle).padding()
                        }
                        .sensoryFeedback(.impact(weight: .light), trigger: room.moments.count)
                    }
                }
                .padding()
                .navigationTitle("Reações")
                .toolbar { Button("Fechar") { reactions = false } }
            }
            .presentationDetents([.medium])
        }
        .sheet(isPresented: $whispers) {
            NavigationStack {
                Form {
                    TextField("Sussurra uma mensagem", text: $whisper, axis: .vertical).lineLimit(3...6)
                    Button("Enviar") { room.message(whisper); whisper = ""; whispers = false }
                        .disabled(whisper.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty || !room.connected)
                }
                .navigationTitle("Sussurros")
                .toolbar { Button("Cancelar") { whispers = false } }
            }
            .presentationDetents([.medium])
        }
        .confirmationDialog("Sair da sala?", isPresented: $leaving, titleVisibility: .visible) {
            Button("Sair", role: .destructive) { room.leave() }
        }
    }

    // MARK: Welcome — pick a film before creating the room

    private var welcome: some View {
        Group {
            Section {
                VStack(alignment: .leading, spacing: 14) {
                    Image(systemName: "ticket")
                        .font(.largeTitle)
                        .foregroundStyle(.white)
                    Text("Uma sala. A mesma história.")
                        .font(.title2.bold())
                    Text("Escolhe o filme, cria a sala e espera que entrem. Cada pessoa vê a sua fonte, com pausa e progresso sincronizados.")
                        .foregroundStyle(.secondary)
                }
                .padding(.vertical, 12)
            }

            Section("O filme desta sessão") {
                Button { picker = true } label: {
                    HStack(spacing: 14) {
                        if let pick {
                            AsyncPoster(url: pick.posterURL, width: 300)
                                .frame(width: 58, height: 87)
                                .clipShape(RoundedRectangle(cornerRadius: 8, style: .continuous))
                            VStack(alignment: .leading, spacing: 4) {
                                Text(pick.name).font(.headline).foregroundStyle(.primary)
                                Text(pick.subtitle).font(.caption).foregroundStyle(.secondary)
                            }
                        } else {
                            ZStack {
                                RoundedRectangle(cornerRadius: 10, style: .continuous)
                                    .fill(Theme.surface)
                                Image(systemName: "plus").font(.title3)
                            }
                            .frame(width: 58, height: 87)
                            VStack(alignment: .leading, spacing: 4) {
                                Text("Escolher filme").font(.headline).foregroundStyle(.primary)
                                Text("A sala só abre depois da escolha.").font(.caption).foregroundStyle(.secondary)
                            }
                        }
                        Spacer()
                        Image(systemName: "chevron.right").font(.caption.weight(.bold)).foregroundStyle(.tertiary)
                    }
                }
                Button("Criar sala", systemImage: "plus") {
                    if let pick { room.host(media: pick) }
                }
                .buttonStyle(.borderedProminent)
                .tint(.white)
                .foregroundStyle(.black)
                .disabled(pick == nil)
            }
        }
    }

    private var joinSection: some View {
        Group {
            Section("Entrar com código") {
                TextField("XXXX-XXXX-XXXX", text: $room.joinCode)
                    .textInputAutocapitalization(.characters)
                    .autocorrectionDisabled()
                    .font(.body.monospaced())
                Button("Entrar") { room.join() }
            }
            if !room.archives.isEmpty {
                Section("Sessões anteriores") {
                    ForEach(room.archives) { archive in
                        NavigationLink {
                            List(archive.moments) { moment in
                                VStack(alignment: .leading) {
                                    Text(moment.text)
                                    Text(moment.author).font(.caption).foregroundStyle(.secondary)
                                }
                            }
                            .navigationTitle(archive.title)
                        } label: {
                            VStack(alignment: .leading) {
                                Text(archive.title)
                                Text(archive.date, style: .date).font(.caption).foregroundStyle(.secondary)
                            }
                        }
                    }
                }
            }
        }
    }

    // MARK: Waiting room

    private var roomSections: some View {
        Group {
            Section {
                VStack(alignment: .leading, spacing: 16) {
                    HStack {
                        Label("Reelo Cinema", systemImage: "ticket.fill").font(.headline)
                        Spacer()
                        Text(room.isHost ? "ANFITRIÃO" : "CONVIDADO").font(.caption.weight(.bold))
                            .foregroundStyle(.secondary)
                    }
                    if let media = room.media {
                        HStack(spacing: 12) {
                            AsyncPoster(url: media.posterURL, width: 300)
                                .frame(width: 68, height: 102)
                                .clipShape(RoundedRectangle(cornerRadius: 10, style: .continuous))
                            VStack(alignment: .leading, spacing: 4) {
                                Text(media.name).font(.headline)
                                Text(media.subtitle).font(.caption).foregroundStyle(.secondary)
                            }
                        }
                    }
                    Divider()
                    Text(room.code)
                        .font(.title2.monospaced().bold())
                        .textSelection(.enabled)
                        .minimumScaleFactor(0.7)
                    HStack(spacing: 12) {
                        QRCodeView(text: "arc://cinema?code=\(room.code)")
                            .frame(width: 104, height: 104)
                            .padding(8)
                            .background(.white, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
                        VStack(alignment: .leading, spacing: 10) {
                            Button("Copiar", systemImage: "doc.on.doc") {
                                UIPasteboard.general.string = room.code
                                app.notify("Código copiado")
                            }
                            ShareLink(item: URL(string: "arc://cinema?code=\(room.code)")!) {
                                Label("Partilhar", systemImage: "square.and.arrow.up")
                            }
                        }
                        .buttonStyle(.bordered)
                        .tint(.white)
                    }
                }
                .padding(.vertical, 8)
            }

            Section("Lugares") {
                Toggle("Tu · pronto", isOn: Binding(get: { room.ready }, set: { room.setReady($0) }))
                    .tint(.white)
                Label(
                    room.connected
                        ? (room.peerReady ? "Convidado · pronto" : "Convidado · online")
                        : "À espera que alguém entre",
                    systemImage: room.connected ? "person.fill.checkmark" : "person"
                )
                .foregroundStyle(.secondary)
                if room.connecting { ProgressView("A procurar a sala…") }
            }

            Section {
                if room.isHost {
                    Button("Começar sessão", systemImage: "play.fill") {
                        room.beginSession()
                    }
                    .buttonStyle(.borderedProminent)
                    .tint(.white)
                    .foregroundStyle(.black)
                    .disabled(room.media == nil || room.countdown > 0)
                    Text(room.connected && room.peerReady
                         ? "Todos a postos. A sessão começa em 3 segundos."
                         : "A sala espera por ti. Podes começar sozinho a qualquer momento.")
                        .font(.footnote)
                        .foregroundStyle(.secondary)
                } else {
                    if room.started {
                        Button("Entrar na sessão", systemImage: "play.fill") {
                            if let media = room.media { app.startPlayback(PlaybackRequest(media: media)) }
                        }
                        .buttonStyle(.borderedProminent)
                        .tint(.white)
                        .foregroundStyle(.black)
                    } else {
                        Text("O anfitrião começa a sessão quando estiverem todos prontos.")
                            .font(.footnote)
                            .foregroundStyle(.secondary)
                    }
                }
            }

            Section {
                Button("Reações", systemImage: "face.smiling") { reactions = true }
                Button("Sussurros", systemImage: "bubble") { whispers = true }
                if room.isHost {
                    Button(room.intermission ? "Terminar intervalo" : "Intervalo", systemImage: "pause") {
                        room.toggleIntermission()
                    }
                } else {
                    Stepper("Ajuste: \(room.offset.formatted()) s", value: $room.offset, in: -10...10, step: 0.5)
                }
            }

            if !room.moments.isEmpty {
                Section("Momentos") {
                    ForEach(room.moments.reversed()) { moment in
                        VStack(alignment: .leading, spacing: 4) {
                            Text(moment.text)
                            Text("\(moment.author) · \(moment.date.formatted(date: .omitted, time: .shortened))")
                                .font(.caption)
                                .foregroundStyle(.secondary)
                        }
                    }
                }
            }

            if let error = room.error {
                Section {
                    Text(error).foregroundStyle(.secondary)
                    if !room.isHost { Button("Tentar novamente") { room.join() } }
                }
            }

            Section {
                Button("Sair da sala", role: .destructive) { leaving = true }
            }
        }
    }

    private var countdownOverlay: some View {
        ZStack {
            Color.black.opacity(0.82).ignoresSafeArea()
            VStack(spacing: 14) {
                Text("\(room.countdown)")
                    .font(.system(size: 120, weight: .heavy, design: .rounded))
                    .foregroundStyle(.white)
                    .contentTransition(.numericText(countsDown: true))
                    .animation(.snappy, value: room.countdown)
                Text(room.media?.name ?? "A começar")
                    .font(.headline)
                    .foregroundStyle(.white.opacity(0.8))
                    .lineLimit(1)
            }
        }
        .allowsHitTesting(false)
    }
}

/// A grid of real titles, used to choose the film for a room before creating it.
struct MoviePicker: View {
    let items: [MetaPreview]
    let choose: (MetaPreview) -> Void
    @State private var query = ""

    private var filtered: [MetaPreview] {
        let value = query.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !value.isEmpty else { return items }
        return items.filter { $0.name.localizedCaseInsensitiveContains(value) }
    }

    var body: some View {
        ScrollView {
            LazyVGrid(columns: [GridItem(.adaptive(minimum: 108), spacing: 12)], spacing: 18) {
                ForEach(filtered) { item in
                    Button { choose(item) } label: {
                        VStack(alignment: .leading, spacing: 6) {
                            AsyncPoster(url: item.posterURL, width: 600)
                                .aspectRatio(2 / 3, contentMode: .fit)
                                .clipShape(RoundedRectangle(cornerRadius: 10, style: .continuous))
                            Text(item.name)
                                .font(.caption.weight(.semibold))
                                .foregroundStyle(.primary)
                                .lineLimit(2)
                        }
                    }
                    .buttonStyle(.pressableCard)
                }
            }
            .padding(20)
        }
        .background(Theme.background)
        .searchable(text: $query, prompt: "Procurar um filme")
    }
}

struct QRCodeView: View {
    let text: String
    private static let context = CIContext()

    var body: some View {
        if let image = makeImage() {
            Image(uiImage: image)
                .interpolation(.none)
                .resizable()
                .scaledToFit()
                .accessibilityLabel("Código QR da sala")
        } else {
            Image(systemName: "qrcode")
                .resizable()
                .scaledToFit()
                .foregroundStyle(.black)
        }
    }

    private func makeImage() -> UIImage? {
        let filter = CIFilter.qrCodeGenerator()
        filter.message = Data(text.utf8)
        filter.correctionLevel = "M"
        guard let output = filter.outputImage?.transformed(by: CGAffineTransform(scaleX: 8, y: 8)),
              let cg = Self.context.createCGImage(output, from: output.extent) else { return nil }
        return UIImage(cgImage: cg)
    }
}
