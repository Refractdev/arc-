import SwiftUI
import SwiftData
import UniformTypeIdentifiers

struct SettingsScreen: View {
    @EnvironmentObject private var app: AppStore
    @EnvironmentObject private var addons: AddonStore
    @Environment(\.modelContext) private var context
    @State private var addonURL = ""
    @State private var installing = false
    @State private var importing = false
    @State private var backup: ArcBackup?
    @State private var preview = false
    @State private var error: String?
    @State private var clearCache = false
    @State private var apiKey = ""
    @State private var tmdbToken = ""
    @State private var frostURL = ""
    @State private var frostStatus: String?
    var body: some View {
        Form {
            Section("Geral") {
                Picker("Idioma da app", selection: $app.preferences.interfaceLanguage) { Text("Português").tag("pt"); Text("English").tag("en") }
            }
            Section("Dados do catálogo") {
                SecureField("Chave API ou token de leitura TMDB", text: $tmdbToken).textInputAutocapitalization(.never).autocorrectionDisabled()
                Button("Guardar token") {
                    do {
                        try SecureStore.write(tmdbToken.trimmingCharacters(in: .whitespacesAndNewlines), key: TMDBMetadata.credential)
                        Task { await addons.refreshTrending() }
                    } catch { self.error = error.localizedDescription }
                }
                Link("Dados de The Movie Database", destination: URL(string: "https://www.themoviedb.org/")!)
            }
            Section("Reprodução") {
                Picker("Qualidade", selection: $app.preferences.defaultQuality) { ForEach(["Auto", "4K", "1080p", "720p"], id: \.self) { Text($0) } }
                Toggle("Reproduzir episódio seguinte", isOn: $app.preferences.autoPlayNext)
                Picker("Enquadramento", selection: $app.preferences.videoFit) { Text("Ajustar").tag("contain"); Text("Preencher").tag("cover") }
                Picker("Velocidade", selection: $app.preferences.defaultPlaybackSpeed) { ForEach([0.5, 0.75, 1, 1.25, 1.5, 2], id: \.self) { Text("\($0.formatted())×").tag($0) } }
                Picker("Áudio preferido", selection: $app.preferences.audioLanguage) { Text("Original").tag("all"); Text("Português").tag("pt"); Text("English").tag("en"); Text("Español").tag("es") }
            }
            Section("Estilo de legendas") {
                Picker("Idioma preferido", selection: $app.preferences.subtitleLanguage) { Text("Desativar").tag("off"); Text("Português").tag("pt"); Text("English").tag("en"); Text("Español").tag("es") }
                Picker("Tamanho", selection: $app.preferences.subtitleSize) { Text("Pequeno").tag("small"); Text("Médio").tag("medium"); Text("Grande").tag("large"); Text("Muito grande").tag("xlarge") }
                Picker("Cor", selection: $app.preferences.subtitleColor) { Text("Branco").tag("white"); Text("Amarelo").tag("yellow") }
                Picker("Estilo", selection: $app.preferences.subtitleStyle) { Text("Normal").tag("default"); Text("Contorno").tag("outline"); Text("Elevado").tag("raised"); Text("Rebaixado").tag("depressed") }
                Text("Uma boa história começa aqui.")
                    .font(.system(size: subtitleFontSize(app.preferences.subtitleSize), weight: .semibold))
                    .foregroundStyle(app.preferences.subtitleColor == "yellow" ? .yellow : .white)
                    .padding().frame(maxWidth: .infinity).background(.black, in: RoundedRectangle(cornerRadius: 12))
            }
            Section("Serviços") {
                NavigationLink {
                    ExploreScreen()
                } label: {
                    Label("Explorar catálogos", systemImage: "square.grid.2x2")
                }
                NavigationLink {
                    UniversesScreen()
                } label: {
                    Label("Universos", systemImage: "globe.europe.africa")
                }
                Text("Os serviços e catálogos vivem aqui, para a Home ficar limpa.")
                    .font(.footnote)
                    .foregroundStyle(.secondary)
            }
            Section("Addons instalados") {
                ForEach(addons.addons) { addon in
                    Toggle(isOn: Binding(get: { addon.enabled }, set: { addons.setEnabled(addon.id, enabled: $0) })) {
                        HStack {
                            AsyncPoster(url: addon.manifest.logo.flatMap(URL.init(string:)), symbol: "puzzlepiece.extension").frame(width: 32, height: 32).clipShape(RoundedRectangle(cornerRadius: 6))
                            VStack(alignment: .leading) { Text(addon.manifest.name); Text(addon.manifest.version).font(.caption).foregroundStyle(.secondary) }
                        }
                    }.swipeActions { Button("Remover", role: .destructive) { addons.remove(addon.id) } }
                }
                ForEach(addons.unavailableURLs, id: \.self) { url in
                    Label(URL(string: url)?.host ?? "Addon", systemImage: "exclamationmark.triangle")
                        .foregroundStyle(.secondary)
                        .swipeActions { Button("Remover", role: .destructive) { addons.remove(url) } }
                }
                TextField("https://addon/manifest.json", text: $addonURL).textInputAutocapitalization(.never).autocorrectionDisabled().keyboardType(.URL)
                Button { Task { await install() } } label: { if installing { ProgressView() } else { Label("Adicionar addon", systemImage: "plus") } }.disabled(installing || addonURL.isEmpty)
                Button("Atualizar addons") { Task { await addons.load() } }.disabled(addons.isLoading)
                if let message = addons.lastError { Text(message).font(.footnote).foregroundStyle(.secondary) }
            }
            Section("FrostStream") {
                SecureField("URL de acesso do manifest", text: $frostURL)
                    .textInputAutocapitalization(.never).autocorrectionDisabled().keyboardType(.URL)
                Button("Validar e ativar FrostStream", systemImage: "checkmark.shield") { Task { await authenticateFrostStream() } }
                    .disabled(installing || frostURL.isEmpty)
                if let frostStatus { Text(frostStatus).font(.footnote).foregroundStyle(.secondary) }
                Text("O URL de acesso é guardado no Porta-chaves e não é incluído no backup.")
                    .font(.footnote).foregroundStyle(.secondary)
            }
            Section("Debrid e servidor") {
                Picker("Fornecedor", selection: $app.preferences.debridProvider) { Text("Nenhum").tag("none"); Text("Real-Debrid").tag("realdebrid"); Text("TorBox").tag("torbox"); Text("AllDebrid").tag("alldebrid"); Text("Premiumize").tag("premiumize") }
                SecureField("Chave API", text: $apiKey).textInputAutocapitalization(.never).autocorrectionDisabled()
                Picker("Idioma das fontes", selection: $app.preferences.torrentioLanguage) { Text("Todos").tag("all"); Text("Português").tag("portuguese"); Text("English").tag("english"); Text("Español").tag("spanish") }
                Button("Aplicar ao Torrentio") { Task { await configureTorrentio() } }.disabled(installing)
                TextField("Servidor Stremio (http://…)", text: $app.preferences.streamingServerUrl).keyboardType(.URL).textInputAutocapitalization(.never).autocorrectionDisabled()
            }
            Section("Dados") {
                Button("Importar dados do PWA", systemImage: "square.and.arrow.down") { importing = true }
                Button("Limpar cache de imagens e catálogos", role: .destructive) { clearCache = true }
            }
            Section("Reelo") {
                LabeledContent("Versão", value: "1.0.0")
                NavigationLink("Catálogo de componentes") { KitCatalogScreen() }
            }
        }.navigationTitle("Definições").navigationBarTitleDisplayMode(.inline)
        .onAppear {
            apiKey = SecureStore.read("debrid")
            frostURL = SecureStore.read("froststream.manifest")
            tmdbToken = SecureStore.read(TMDBMetadata.credential)
        }
        .fileImporter(isPresented: $importing, allowedContentTypes: [.json]) { result in
            do {
                let url = try result.get(); let access = url.startAccessingSecurityScopedResource(); defer { if access { url.stopAccessingSecurityScopedResource() } }
                backup = try ArcBackup(data: Data(contentsOf: url)); preview = true
            } catch { self.error = error.localizedDescription }
        }
        .scrollContentBackground(.hidden)
        .background(Theme.background)
        .tint(Theme.accent)
        .sheet(isPresented: $preview) {
            NavigationStack {
                Form {
                    if let backup {
                        Section("Conteúdo do backup") {
                            LabeledContent("Guardados", value: String(backup.library.count))
                            LabeledContent("Progresso e histórico", value: String(backup.history.count))
                            LabeledContent("Addons", value: String(backup.addons.count))
                            Text("Os registos mais recentes são mantidos, sem duplicados. Chaves API e endereços com credenciais não são importados.").font(.footnote)
                        }
                        Button("Importar") {
                            do { try backup.apply(container: context.container, app: app); preview = false; app.notify("Importação concluída"); Task { await addons.load() } }
                            catch { self.error = error.localizedDescription }
                        }
                    }
                }.navigationTitle("Importar dados").toolbar { Button("Cancelar") { preview = false } }
            }
        }
        .confirmationDialog("Limpar apenas a cache?", isPresented: $clearCache, titleVisibility: .visible) {
            Button("Limpar cache", role: .destructive) { URLCache.shared.removeAllCachedResponses(); AddonClient.session.configuration.urlCache?.removeAllCachedResponses(); ArtworkCache.clear(); app.notify("Cache limpa") }
        }
        .alert("Não foi possível concluir", isPresented: Binding(get: { error != nil }, set: { if !$0 { error = nil } })) { Button("OK") { error = nil } } message: { Text(error ?? "") }
    }
    private func install() async {
        installing = true; defer { installing = false }
        do { try await addons.install(addonURL); addonURL = "" } catch { self.error = error.localizedDescription }
    }
    private func configureTorrentio() async {
        installing = true; defer { installing = false }
        do {
            try SecureStore.write(apiKey, key: "debrid")
            var parts: [String] = []
            if app.preferences.torrentioLanguage != "all" { parts.append("language=" + app.preferences.torrentioLanguage) }
            if app.preferences.debridProvider != "none" && !apiKey.isEmpty {
                parts.append(app.preferences.debridProvider + "=" + (apiKey.addingPercentEncoding(withAllowedCharacters: .alphanumerics) ?? ""))
            }
            let segment = parts.isEmpty ? "" : "/" + parts.joined(separator: "|")
            let raw = "https://torrentio.strem.fun" + segment.replacingOccurrences(of: "|", with: "%7C") + "/manifest.json"
            try await addons.install(raw)
            for addon in addons.addons where addon.manifest.id.lowercased().contains("torrentio") && addon.id != raw { addons.setEnabled(addon.id, enabled: false) }
            app.notify("Torrentio atualizado")
        } catch { self.error = "Não foi possível configurar o Torrentio. Verifica a chave e a ligação." }
    }
    private func authenticateFrostStream() async {
        installing = true; defer { installing = false }
        do {
            try await addons.authenticateFrostStream(frostURL)
            frostStatus = "Autenticação verificada. FrostStream está ativo."
        } catch {
            frostStatus = "Não foi possível validar o acesso. FrostStream continua desativado."
        }
    }
}
func subtitleFontSize(_ size: String) -> CGFloat {
    switch size { case "small": 16; case "large": 26; case "xlarge": 32; default: 20 }
}
