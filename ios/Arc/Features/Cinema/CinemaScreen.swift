import SwiftUI

struct CinemaScreen: View {
    @EnvironmentObject private var room: CinemaSession
    @EnvironmentObject private var app: AppStore
    @State private var whisper = ""
    @State private var reactions = false
    @State private var whispers = false
    @State private var leaving = false
    var body: some View {
        List {
            if room.code.isEmpty {
                Section {
                    VStack(alignment: .leading, spacing: 14) {
                        Image(systemName: "ticket").font(.largeTitle).foregroundStyle(Theme.accent)
                        Text("Uma sala. A mesma história.").font(.title2.bold())
                        Text("Liga dois iPhones na mesma rede local. Cada pessoa reproduz a sua fonte, com pausa e progresso sincronizados.").foregroundStyle(.secondary)
                        Button("Criar sala", systemImage: "plus") { room.host(media: app.roomTitle) }.buttonStyle(.borderedProminent)
                    }.padding(.vertical, 12)
                }
                Section("Entrar com código") {
                    TextField("XXXX-XXXX-XXXX", text: $room.joinCode).textInputAutocapitalization(.characters).autocorrectionDisabled().font(.body.monospaced())
                    Button("Entrar") { room.join() }
                }
            } else {
                Section("Bilhete") {
                    VStack(alignment: .leading, spacing: 16) {
                        HStack { Label("arc cinema", systemImage: "ticket.fill").font(.headline); Spacer(); Text(room.isHost ? "ANFITRIÃO" : "CONVIDADO").font(.caption) }
                        Divider()
                        Text(room.code).font(.title2.monospaced().bold()).textSelection(.enabled).minimumScaleFactor(0.7)
                        HStack {
                            Button("Copiar", systemImage: "doc.on.doc") { UIPasteboard.general.string = room.code; app.notify("Código copiado") }
                            ShareLink(item: URL(string: "arc://cinema?code=\(room.code)")!) { Label("Partilhar", systemImage: "square.and.arrow.up") }
                        }.buttonStyle(.bordered)
                        if let media = room.media {
                            HStack { AsyncPoster(url: media.posterURL).frame(width: 64, height: 96).clipShape(RoundedRectangle(cornerRadius: 8)); Text(media.name).font(.headline) }
                        } else { Text("Escolhe um título e usa “Ver em conjunto”.").foregroundStyle(.secondary) }
                    }.padding(.vertical, 12)
                }
                Section("Lugares") {
                    Toggle("Tu · pronto", isOn: Binding(get: { room.ready }, set: { room.setReady($0) }))
                    Label(room.connected ? (room.peerReady ? "Convidado · pronto" : "Convidado · online") : "À espera do outro lugar", systemImage: room.connected ? "person.fill.checkmark" : "person")
                    if room.connecting { ProgressView("A procurar a sala…") }
                }
                Section {
                    Button("Reproduzir em conjunto", systemImage: "play.fill") { if let media = room.media { app.startPlayback(PlaybackRequest(media: media)) } }.disabled(room.media == nil)
                    Button("Reações", systemImage: "face.smiling") { reactions = true }
                    Button("Sussurros", systemImage: "bubble") { whispers = true }
                    if room.isHost { Button(room.intermission ? "Terminar intervalo" : "Intervalo", systemImage: "pause") { room.toggleIntermission() } }
                    if !room.isHost { Stepper("Ajuste: \(room.offset.formatted()) s", value: $room.offset, in: -10...10, step: 0.5) }
                }
                Section("Momentos") {
                    if room.moments.isEmpty { Text("As reações e sussurros aparecem aqui.").foregroundStyle(.secondary) }
                    ForEach(room.moments.reversed()) { moment in
                        VStack(alignment: .leading, spacing: 4) { Text(moment.text); Text("\(moment.author) · \(moment.date.formatted(date: .omitted, time: .shortened))").font(.caption).foregroundStyle(.secondary) }
                    }
                }
                Section { Button("Sair da sala", role: .destructive) { leaving = true } }
            }
            if let error = room.error { Section { Text(error).foregroundStyle(.secondary); if !room.isHost { Button("Tentar novamente") { room.join() } } } }
            if !room.archives.isEmpty {
                Section("Sessões anteriores") {
                    ForEach(room.archives) { archive in
                        NavigationLink {
                            List(archive.moments) { moment in VStack(alignment: .leading) { Text(moment.text); Text(moment.author).font(.caption).foregroundStyle(.secondary) } }.navigationTitle(archive.title)
                        } label: { VStack(alignment: .leading) { Text(archive.title); Text(archive.date, style: .date).font(.caption).foregroundStyle(.secondary) } }
                    }
                }
            }
        }.navigationTitle("Sala de Cinema")
        .onChange(of: app.roomTitle) { _, media in if room.isHost, let media { room.select(media) } }
        .sheet(isPresented: $reactions) {
            NavigationStack {
                LazyVGrid(columns: [GridItem(.adaptive(minimum: 80))], spacing: 24) {
                    ForEach(["😂", "❤️", "👏", "😮", "😢", "🔥"], id: \.self) { emoji in Button { room.react(emoji); reactions = false } label: { Text(emoji).font(.largeTitle).padding() }.sensoryFeedback(.impact(weight: .light), trigger: room.moments.count) }
                }.padding().navigationTitle("Reações").toolbar { Button("Fechar") { reactions = false } }
            }.presentationDetents([.medium])
        }
        .sheet(isPresented: $whispers) {
            NavigationStack {
                Form { TextField("Sussurra uma mensagem", text: $whisper, axis: .vertical).lineLimit(3...6); Button("Enviar") { room.message(whisper); whisper = ""; whispers = false }.disabled(whisper.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty || !room.connected) }
                    .navigationTitle("Sussurros").toolbar { Button("Cancelar") { whispers = false } }
            }.presentationDetents([.medium])
        }
        .confirmationDialog("Sair da sala?", isPresented: $leaving, titleVisibility: .visible) { Button("Sair", role: .destructive) { room.leave() } }
    }
}
