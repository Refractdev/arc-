import XCTest
import SwiftData
import AVKit
import Combine
@testable import Arc

final class ArcTests: XCTestCase {
    func testRememberedSourcePrioritisesExactMatchWithoutSavingURL() throws {
        let data = Data(#"[{"url":"https://video.example/stream.mp4?token=secret-value","addonName":"Fenix","title":"1080p"},{"url":"https://video.example/other.mp4","addonName":"Fenix","title":"1080p"},{"url":"https://other.example/video.mp4","addonName":"Outro","title":"1080p"}]"#.utf8)
        let sources = try JSONDecoder().decode([StreamSource].self, from: data)
        let suite = "reelo.test.sources.\(UUID().uuidString)"
        let defaults = try XCTUnwrap(UserDefaults(suiteName: suite))
        defer { defaults.removePersistentDomain(forName: suite) }
        let memory = SourceMemory(defaults: defaults)
        let now = Date()
        memory.remember(sources[0], for: "movie:tt123", now: now)
        let remembered = try XCTUnwrap(memory.preference(for: "movie:tt123", now: now))
        XCTAssertEqual(remembered.score(sources[0]), 2)
        XCTAssertEqual(remembered.score(sources[1]), 1)
        XCTAssertEqual(remembered.score(sources[2]), 0)
        XCTAssertEqual(StreamResolver.rank(sources.reversed().map { $0 }, preferences: Preferences(), remembered: remembered).first?.url, sources[0].url)
        let stored = try XCTUnwrap(defaults.data(forKey: "reelo.playback.sources.v1"))
        XCTAssertFalse(String(decoding: stored, as: UTF8.self).contains("secret-value"))
        XCTAssertNil(memory.preference(for: "movie:tt123", now: now.addingTimeInterval(31 * 24 * 60 * 60)))
    }
    func testSeriesSourceIDKeepsSeasonAndEpisodeAcrossMetadataProviders() {
        XCTAssertEqual(AddonStore.canonicalVideoID("tmdb:series:1396:2:3", imdb: "tt0903747", isSeries: true), "tt0903747:2:3")
        XCTAssertEqual(AddonStore.canonicalVideoID("tt0903747:2:3", imdb: "tt0903747", isSeries: true), "tt0903747:2:3")
        XCTAssertEqual(AddonStore.canonicalVideoID("tmdb:series:1396", imdb: "tt0903747", isSeries: true), "tt0903747")
        XCTAssertEqual(AddonStore.canonicalVideoID("tmdb:movie:123", imdb: "tt1234", isSeries: false), "tt1234")
    }
    @MainActor func testReattachingSameVLCSurfaceDoesNotRepublishPiPState() throws {
        guard AVPictureInPictureController.isPictureInPictureSupported() else {
            throw XCTSkip("Picture in Picture não está disponível neste simulador")
        }
        let engine = PlayerEngine()
        defer { engine.stop() }
        let surface = VLCVideoSurface(frame: .zero)
        engine.attachVLC(surface)
        guard let controller = engine.pip,
              controller.contentSource?.sampleBufferDisplayLayer === surface.sampleLayer else {
            throw XCTSkip("O simulador não criou a superfície de Picture in Picture")
        }
        engine.pipAvailable = true
        var updates = 0
        let subscription = engine.$pipAvailable.dropFirst().sink { _ in updates += 1 }
        engine.attachVLC(surface)
        XCTAssertTrue(engine.pip === controller)
        XCTAssertTrue(engine.pipAvailable)
        XCTAssertEqual(updates, 0, "A mesma vista VLC não deve voltar a publicar estado")
        withExtendedLifetime(subscription) {}
    }

    func testIMDbFallbackRequiresOneMatchingTitleYearAndMediaType() {
        let target = MetaPreview(id: "tmdb:movie:1", type: "movie", name: "A História", year: "2021")
        let same = MetaPreview(id: "tt1234", type: "movie", name: "A Historia", year: "2021")
        let wrongYear = MetaPreview(id: "tt2345", type: "movie", name: "A História", year: "2020")
        let wrongType = MetaPreview(id: "tt3456", type: "series", name: "A História", year: "2021")
        let ambiguous = MetaPreview(id: "tt4567", type: "movie", name: "A História", year: "2021")
        XCTAssertEqual(CatalogRanking.matchingIMDb(target, in: [wrongYear, same, wrongType, same]), "tt1234")
        XCTAssertNil(CatalogRanking.matchingIMDb(target, in: [same, ambiguous]))
        let unknownYear = MetaPreview(id: "tmdb:movie:2", type: "movie", name: "A História")
        XCTAssertNil(CatalogRanking.matchingIMDb(unknownYear, in: [same]))
    }
    func testStartupRecoveryDoesNotInterruptPlaybackPauseOrExistingError() {
        XCTAssertTrue(PlaybackStartupPolicy.shouldOfferRecovery(wantsPlayback: true, hasAdvanced: false, hasError: false))
        XCTAssertFalse(PlaybackStartupPolicy.shouldOfferRecovery(wantsPlayback: true, hasAdvanced: true, hasError: false))
        XCTAssertFalse(PlaybackStartupPolicy.shouldOfferRecovery(wantsPlayback: false, hasAdvanced: false, hasError: false))
        XCTAssertFalse(PlaybackStartupPolicy.shouldOfferRecovery(wantsPlayback: true, hasAdvanced: false, hasError: true))
    }
    func testDeadlineDoesNotWaitForUncooperativeOperation() async {
        let clock = ContinuousClock()
        let start = clock.now
        let result: Int? = await Deadline.race(seconds: 0.05) {
            await withCheckedContinuation { continuation in
                DispatchQueue.global().asyncAfter(deadline: .now() + 1) { continuation.resume(returning: 1) }
            }
        }
        XCTAssertNil(result)
        XCTAssertLessThan(start.duration(to: clock.now), .milliseconds(750))
    }

    func testSearchMatchesAliasesWithoutAdmittingUnrelatedTitles() {
        var item = MetaPreview(id: "tt1", type: "movie", name: "O Fabuloso Destino de Amélie Poulain")
        item.originalTitle = "Le Fabuleux Destin d’Amélie Poulain"
        item.alternateTitles = ["Amélie"]
        XCTAssertEqual(CatalogRanking.titleMatch(item, query: "amelie"), 3)
        XCTAssertEqual(CatalogRanking.titleMatch(item, query: "le fabuleux"), 2)
        XCTAssertEqual(CatalogRanking.titleMatch(item, query: "poulain fabuloso"), 1)
        XCTAssertEqual(CatalogRanking.titleMatch(item, query: "amélie em paris"), 0)
    }

    func testTMDBArtworkReplacesLowerResolutionArtworkDuringMerge() {
        var item = MetaPreview(id: "tt1", type: "movie", name: "Artwork")
        item.poster = "https://images.metahub.space/poster/small/tt1/img"
        item.background = "https://images.metahub.space/background/large/tt1/img"
        let tmdb = MetaPreview(
            id: "tmdb:movie:1", type: "movie", name: "Artwork",
            poster: "https://image.tmdb.org/t/p/original/poster.jpg",
            background: "https://image.tmdb.org/t/p/w1280/backdrop.jpg"
        )

        item.mergeRankingMetadata(from: tmdb)

        XCTAssertEqual(item.poster, tmdb.poster)
        XCTAssertEqual(item.background, tmdb.background)
    }

    func testYouTubeTrailerAddresses() throws {
        let data = Data(#"{"id":"tt1","type":"movie","name":"Arc","trailers":[{"source":" https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=5 ","type":"Trailer"},{"source":"https://youtu.be/dQw4w9WgXcQ"},{"source":"https://www.youtube.com/live/abcdefghijk"}]}"#.utf8)
        XCTAssertEqual(try JSONDecoder().decode(MetaPreview.self, from: data).youtubeTrailerIDs, ["dQw4w9WgXcQ", "abcdefghijk"])
    }

    func testTorrentEntriesKeepDifferentFileIndexes() throws {
        let data = Data(#"[{"infoHash":"ABC","fileIdx":0,"addonName":"Cotonet"},{"infoHash":"abc","fileIdx":0,"addonName":"Torrentio"},{"infoHash":"abc","fileIdx":1,"addonName":"Torrentio"}]"#.utf8)
        let sources = try JSONDecoder().decode([StreamSource].self, from: data)
        let ranked = StreamResolver.rank(sources, preferences: Preferences())
        XCTAssertEqual(ranked.count, 2)
        XCTAssertEqual(Set(ranked.compactMap(\.fileIdx)), Set([0, 1]))
    }

    func testLateProviderResultsPreserveEarlierSourcesAndRemoveDuplicates() throws {
        let data = Data(#"[{"url":"https://example.test/a.mp4"},{"url":"https://example.test/b.mp4"}]"#.utf8)
        let sources = try JSONDecoder().decode([StreamSource].self, from: data)
        let merged = StreamResolver.merge([[sources[0]], [sources[0], sources[1]]])
        XCTAssertEqual(merged.map(\.url), [sources[0].url, sources[1].url])
        XCTAssertEqual(StreamResolver.merge([[sources[0]], []]).map(\.url), [sources[0].url])
    }

    @MainActor func testProgressSurvivesUnknownDuration() throws {
        let container = try ModelContainer(for: Arc.LibraryItem.self, ProgressEntry.self, HistoryEntry.self, AddonRecord.self, configurations: ModelConfiguration(isStoredInMemoryOnly: true))
        let app = AppStore()
        app.configure(container.mainContext)
        let request = PlaybackRequest(media: MetaPreview(id: "tt123", type: "movie", name: "Teste"))
        app.recordPlayback(request, position: 120, duration: 0)
        XCTAssertEqual(app.progress.first?.position, 120)
        app.recordPlayback(request, position: 0, duration: 0)
        XCTAssertEqual(app.progress.first?.position, 120)
        app.recordPlayback(request, position: 130, duration: 3600)
        XCTAssertEqual(app.progress.first?.duration, 3600)
        XCTAssertEqual(app.progress.first?.position, 130)
    }

    func testSubtitleFormats() {
        let srt = "1\r\n00:00:01,200 --> 00:00:04,000\r\nOlá <i>arc</i>\r\n\r\n2\r\n00:00:05,000 --> 00:00:06,000\r\nA seguir"
        let cues = SubtitleParser.parse(srt)
        XCTAssertEqual(cues.count, 2); XCTAssertEqual(cues[0].start, 1.2); XCTAssertEqual(cues[0].text, "Olá arc")
        XCTAssertEqual(SubtitleParser.parse("WEBVTT\n\n00:01.500 --> 00:03.000 align:start\nHello").first?.start, 1.5)
        XCTAssertTrue(SubtitleParser.parse("broken").isEmpty)
    }
    func testAddonSearchEscapesPathDelimiters() throws {
        let client = AddonClient(transportURL: try AddonClient.normalizedURL("stremio://example.com/config/manifest.json"))
        let url = try client.resourceURL(["catalog", "movie", "top"], extra: ["search": "A&B / C?=D"])
        XCTAssertTrue(url.absoluteString.contains("A%26B%20%2F%20C%3F%3DD"))
        XCTAssertTrue(url.absoluteString.hasPrefix("https://example.com/config/catalog/movie/top/"))
        XCTAssertThrowsError(try AddonClient.normalizedURL("javascript:alert(1)"))
    }
    func testManifestSupportsModernExtra() throws {
        let data = Data(#"{"id":"test","name":"Test","resources":["catalog",{"name":"stream"}],"catalogs":[{"id":"search","type":"movie","extra":[{"name":"search","isRequired":true}]}]}"#.utf8)
        let manifest = try JSONDecoder().decode(AddonManifest.self, from: data)
        XCTAssertTrue(manifest.catalogs[0].supportsSearch); XCTAssertTrue(manifest.catalogs[0].requiresSearch)
        XCTAssertEqual(manifest.resources.map(\.name), ["catalog", "stream"])
    }
    func testRejectsInvalidBackupAndDetectsSecrets() {
        XCTAssertThrowsError(try ArcBackup(data: Data("{}".utf8)))
        XCTAssertTrue(ArcBackup.hasCredential("https://torrentio.strem.fun/realdebrid=secret/manifest.json"))
    }
    func testStreamHintsKeepSignedQueryAndTracker() throws {
        let data = Data(#"{"streams":[{"url":"https://media.example/stream?id=a%2Bb","behaviorHints":{"filename":"video.mp4","proxyHeaders":{"request":{"Referer":"https://example.example/watch?a=1&b=2"}}},"sources":["tracker:udp://tracker.example:1337/announce","dht:node"]}]}"#.utf8)
        let source = try XCTUnwrap(JSONDecoder().decode(StreamsResponse.self, from: data).streams.first)
        XCTAssertEqual(source.playbackKind, .native)
        XCTAssertNil(source.playbackURL(streamingServer: ""))
        let url = try XCTUnwrap(source.playbackURL(streamingServer: "https://server.example"))
        let parts = try XCTUnwrap(URLComponents(url: url, resolvingAgainstBaseURL: false))
        XCTAssertTrue(parts.percentEncodedPath.contains("/proxy/d=https%3A%2F%2Fmedia.example&h=Referer%3A"))
        XCTAssertTrue(parts.percentEncodedPath.contains("%26b%3D2"))
        XCTAssertEqual(parts.percentEncodedQuery, "id=a%2Bb")
        XCTAssertEqual(source.suppliedTrackers, ["udp://tracker.example:1337/announce"])
    }
    @MainActor func testImportKeepsNewestAndDoesNotDuplicate() throws {
        let container = try ModelContainer(for: Arc.LibraryItem.self, ProgressEntry.self, HistoryEntry.self, AddonRecord.self, configurations: ModelConfiguration(isStoredInMemoryOnly: true))
        let app = AppStore(); app.configure(container.mainContext)
        let row: [String: Any] = ["mediaId":"tt1", "mediaType":"movie", "title":"Test", "savedAt":1000, "favorite":true]
        let json: [String: Any] = ["format":"arc-backup", "version":1, "library":[row], "history":[], "addons":[], "settings":[:]]
        let backup = try ArcBackup(data: JSONSerialization.data(withJSONObject: json))
        try backup.apply(container: container, app: app); try backup.apply(container: container, app: app)
        let reader = ModelContext(container)
        let values = try reader.fetch(FetchDescriptor<Arc.LibraryItem>())
        XCTAssertEqual(values.count, 1); XCTAssertTrue(values[0].favorite)
    }
    func testUniverseCatalogMigrated() { XCTAssertEqual(Universe.all.count, 19); XCTAssertGreaterThan(Universe.all.flatMap(\.items).count, 180) }
}
