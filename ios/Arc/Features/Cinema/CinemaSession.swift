import Foundation
import MultipeerConnectivity
import SwiftUI

struct RoomPlayback: Codable {
    var position: Double
    var playing: Bool
    var rate: Float
    var videoID: String
    var sentAt: Double
}
struct RoomMoment: Codable, Identifiable {
    var id = UUID()
    var text: String
    var author: String
    var date = Date()
}
struct RoomArchive: Codable, Identifiable {
    var id = UUID()
    var title: String
    var date = Date()
    var moments: [RoomMoment]
}
private struct RoomPacket: Codable {
    var kind: String
    var text: String?
    var media: MetaPreview?
    var playback: RoomPlayback?
    var ready: Bool?
}
@MainActor
final class CinemaSession: NSObject, ObservableObject {
    @Published var code = ""
    @Published var joinCode = ""
    @Published var isHost = false
    @Published var connecting = false
    @Published var connected = false
    @Published var peerReady = false
    @Published var ready = false
    @Published var media: MetaPreview?
    @Published var moments: [RoomMoment] = []
    @Published var error: String?
    @Published var intermission = false
    @Published var offset = 0.0
    @Published var archives: [RoomArchive] = []
    @Published var countdown = 0
    @Published var started = false
    var onPlayback: ((RoomPlayback) -> Void)?
    private var advertiser: MCNearbyServiceAdvertiser?
    private var browser: MCNearbyServiceBrowser?
    private var session: MCSession?
    private var peer: MCPeerID?
    private var invited = Set<MCPeerID>()
    private var timeout: Task<Void, Never>?
    private var lastPlayback: RoomPlayback?
    private let service = "arc-cinema"
    override init() {
        super.init()
        if let data = UserDefaults.standard.data(forKey: "arc.room.archives"), let values = try? JSONDecoder().decode([RoomArchive].self, from: data) { archives = values }
    }
    private func configure() {
        let peer = MCPeerID(displayName: "arc · " + String(UUID().uuidString.prefix(4)))
        self.peer = peer
        let session = MCSession(peer: peer, securityIdentity: nil, encryptionPreference: .required)
        self.session = session; session.delegate = self
    }
    func host(media: MetaPreview?) {
        leave(); configure(); isHost = true; self.media = media
        let alphabet = Array("ABCDEFGHJKLMNPQRSTUVWXYZ23456789")
        let raw = String((0..<12).compactMap { _ in alphabet.randomElement() })
        code = stride(from: 0, to: 12, by: 4).map { start in String(Array(raw)[start..<start + 4]) }.joined(separator: "-")
        guard let peer else { return }
        advertiser = MCNearbyServiceAdvertiser(peer: peer, discoveryInfo: ["room": code], serviceType: service)
        advertiser?.delegate = self; advertiser?.startAdvertisingPeer()
    }
    func join() {
        let clean = joinCode.uppercased().filter { $0.isLetter || $0.isNumber }
        guard clean.count == 12 else { error = "Introduz os 12 caracteres do código da sala."; return }
        let formatted = stride(from: 0, to: 12, by: 4).map { start in String(Array(clean)[start..<start + 4]) }.joined(separator: "-")
        leave(); configure(); code = formatted; connecting = true
        guard let peer else { return }
        browser = MCNearbyServiceBrowser(peer: peer, serviceType: service); browser?.delegate = self; browser?.startBrowsingForPeers()
        timeout = Task { try? await Task.sleep(for: .seconds(25)); guard !Task.isCancelled, !connected else { return }; connecting = false; browser?.stopBrowsingForPeers(); error = "Sala não encontrada. Confirma o código, a rede local e a permissão de Rede local nos dois iPhones." }
    }
    func select(_ media: MetaPreview) { guard isHost else { return }; self.media = media; send(RoomPacket(kind: "title", media: media)) }
    /// The host is the only one who can start. Everyone sees a 3-2-1 countdown,
    /// then each device opens its own stream at the same moment.
    func beginSession() {
        guard isHost, media != nil else { return }
        send(RoomPacket(kind: "countdown"))
        runCountdown()
    }
    private func runCountdown() {
        countdown = 3
        Task {
            for value in stride(from: 3, through: 1, by: -1) {
                countdown = value
                try? await Task.sleep(for: .seconds(1))
            }
            countdown = 0
            started = true
            if isHost { send(RoomPacket(kind: "start")) }
        }
    }
    func resetStart() { started = false; countdown = 0 }
    func setReady(_ value: Bool) { ready = value; send(RoomPacket(kind: "ready", ready: value)) }
    func react(_ text: String) { guard ["😂", "❤️", "👏", "😮", "😢", "🔥"].contains(text) else { return }; message(text, kind: "reaction") }
    func message(_ text: String, kind: String = "whisper") {
        let clean = String(text.trimmingCharacters(in: .whitespacesAndNewlines).prefix(500)); guard !clean.isEmpty else { return }
        moments.append(RoomMoment(text: clean, author: "Tu")); capMoments(); send(RoomPacket(kind: kind, text: clean))
    }
    func toggleIntermission() {
        guard isHost else { return }; intermission.toggle()
        if var state = lastPlayback { state.playing = !intermission; state.sentAt = Date().timeIntervalSince1970; onPlayback?(state); send(RoomPacket(kind: "playback", playback: state)) }
        send(RoomPacket(kind: "intermission", ready: intermission))
    }
    func broadcastPlayback(position: Double, playing: Bool, rate: Float, videoID: String) {
        guard isHost, connected, position.isFinite else { return }
        let state = RoomPlayback(position: position, playing: playing, rate: rate, videoID: videoID, sentAt: Date().timeIntervalSince1970)
        lastPlayback = state; send(RoomPacket(kind: "playback", playback: state))
    }
    func leave() {
        if !code.isEmpty, media != nil || !moments.isEmpty {
            archives.insert(RoomArchive(title: media?.name ?? "Sala de Cinema", moments: moments), at: 0); archives = Array(archives.prefix(20))
            if let data = try? JSONEncoder().encode(archives) { UserDefaults.standard.set(data, forKey: "arc.room.archives") }
        }
        timeout?.cancel(); advertiser?.stopAdvertisingPeer(); browser?.stopBrowsingForPeers(); session?.disconnect()
        advertiser = nil; browser = nil; session = nil; peer = nil; code = ""; connected = false; connecting = false; isHost = false
        ready = false; peerReady = false; moments = []; media = nil; error = nil; intermission = false; invited = []; lastPlayback = nil; onPlayback = nil
        countdown = 0; started = false
    }
    private func capMoments() { if moments.count > 500 { moments.removeFirst(moments.count - 500) } }
    private func send(_ packet: RoomPacket) {
        guard let session, !session.connectedPeers.isEmpty else { return }
        do { try session.send(JSONEncoder().encode(packet), toPeers: session.connectedPeers, with: .reliable) }
        catch { self.error = "A ligação à sala foi interrompida." }
    }
    private func receive(_ data: Data, from sender: MCPeerID, session: MCSession) {
        guard self.session === session, session.connectedPeers.contains(sender), data.count <= 500_000, let packet = try? JSONDecoder().decode(RoomPacket.self, from: data) else { return }
        switch packet.kind {
        case "title": if !isHost { media = packet.media }
        case "ready": peerReady = packet.ready ?? false
        case "intermission": if !isHost { intermission = packet.ready ?? false }
        case "countdown": if !isHost { runCountdown() }
        case "start": if !isHost { countdown = 0; started = true }
        case "playback":
            guard !isHost, let state = packet.playback, state.position.isFinite, state.position >= 0, state.sentAt.isFinite, (0.25...2).contains(state.rate) else { return }
            lastPlayback = state; onPlayback?(state)
        case "reaction", "whisper":
            guard let text = packet.text, text.count <= 500 else { return }
            moments.append(RoomMoment(text: text, author: isHost ? "Convidado" : "Anfitrião")); capMoments()
        default: break
        }
    }
}
extension CinemaSession: MCNearbyServiceAdvertiserDelegate, MCNearbyServiceBrowserDelegate, MCSessionDelegate {
    nonisolated func advertiser(_ advertiser: MCNearbyServiceAdvertiser, didReceiveInvitationFromPeer peerID: MCPeerID, withContext context: Data?, invitationHandler: @escaping (Bool, MCSession?) -> Void) {
        Task { @MainActor in
            guard self.advertiser === advertiser, self.isHost, String(data: context ?? Data(), encoding: .utf8) == self.code, self.session?.connectedPeers.isEmpty == true else { invitationHandler(false, nil); return }
            invitationHandler(true, self.session)
        }
    }
    nonisolated func advertiser(_ advertiser: MCNearbyServiceAdvertiser, didNotStartAdvertisingPeer error: Error) { Task { @MainActor in self.error = "Não foi possível criar a sala. Verifica a permissão de Rede local." } }
    nonisolated func browser(_ browser: MCNearbyServiceBrowser, foundPeer peerID: MCPeerID, withDiscoveryInfo info: [String: String]?) {
        Task { @MainActor in
            guard self.browser === browser, info?["room"] == self.code, !self.invited.contains(peerID), let session = self.session else { return }
            self.invited.insert(peerID); browser.invitePeer(peerID, to: session, withContext: Data(self.code.utf8), timeout: 20)
        }
    }
    nonisolated func browser(_ browser: MCNearbyServiceBrowser, lostPeer peerID: MCPeerID) { Task { @MainActor in self.invited.remove(peerID) } }
    nonisolated func browser(_ browser: MCNearbyServiceBrowser, didNotStartBrowsingForPeers error: Error) { Task { @MainActor in self.connecting = false; self.error = "Não foi possível procurar a sala. Verifica a permissão de Rede local." } }
    nonisolated func session(_ session: MCSession, peer peerID: MCPeerID, didChange state: MCSessionState) {
        Task { @MainActor in
            guard self.session === session else { return }
            self.connected = state == .connected
            if state == .connected {
                self.connecting = false; self.timeout?.cancel(); self.browser?.stopBrowsingForPeers()
                self.send(RoomPacket(kind: "ready", ready: self.ready))
                if self.isHost, let media = self.media { self.send(RoomPacket(kind: "title", media: media)) }
            } else if state == .notConnected { self.peerReady = false; self.error = "O outro lugar ficou offline. Volta a entrar com o código para ligar novamente." }
        }
    }
    nonisolated func session(_ session: MCSession, didReceive data: Data, fromPeer peerID: MCPeerID) { Task { @MainActor in self.receive(data, from: peerID, session: session) } }
    nonisolated func session(_ session: MCSession, didReceive stream: InputStream, withName streamName: String, fromPeer peerID: MCPeerID) { stream.close() }
    nonisolated func session(_ session: MCSession, didStartReceivingResourceWithName resourceName: String, fromPeer peerID: MCPeerID, with progress: Progress) {}
    nonisolated func session(_ session: MCSession, didFinishReceivingResourceWithName resourceName: String, fromPeer peerID: MCPeerID, at localURL: URL?, withError error: Error?) {}
}
