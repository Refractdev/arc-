import Foundation

enum AddonRegistry {
    static let cinemeta = "https://v3-cinemeta.strem.io/manifest.json"
    static let cotonet = "https://cotonetnet-cotonet.hf.space/manifest.json"
    static let torrentio = "https://torrentio.strem.fun/manifest.json"
    static let fenixFlix = "https://fenixflix.fenixhub.online/qualities=4k,1080p,720p,sd%7Caudio=dublado,legendado%7Ccatalogs=populares_movie,populares_series,sazonal_movie,episodios_novos%7Cfallback=1/manifest.json"
    static let frostStream = "https://froststream.cc/manifest.json"
    static let vidKing = "https://stemio.mrzed0.com/manifest.json"
    static let streamingCatalogs = "https://7a82163c306e-stremio-netflix-catalog-addon.baby-beamup.club/manifest.json"
    static let openSubtitles = "https://opensubtitles-v3.strem.io/manifest.json"
    static let streamingCatalogsPlus = "https://scplus.duckdns.org/manifest.json"
    static let kydra = "https://kydra-web-addon-242i.onrender.com/manifest.json"

    /// Mirrors the web defaults, with Cotonet added as a first-class addon.
    static let defaultURLs: [URL] = [
        cinemeta,
        cotonet,
        torrentio,
        fenixFlix,
        vidKing,
        streamingCatalogs,
        openSubtitles,
        streamingCatalogsPlus,
        kydra,
    ].compactMap(URL.init(string:))
}
