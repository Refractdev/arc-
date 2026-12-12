import SwiftUI
import UIKit

@MainActor
enum ArtworkCache {
    static let images = NSCache<NSURL, UIImage>()
    static let session: URLSession = {
        let c = URLSessionConfiguration.default
        c.urlCache = URLCache(memoryCapacity: 30_000_000, diskCapacity: 180_000_000)
        c.requestCachePolicy = .returnCacheDataElseLoad
        c.timeoutIntervalForRequest = 20
        images.totalCostLimit = 50_000_000
        return URLSession(configuration: c)
    }()
    static func image(_ url: URL) async throws -> UIImage {
        if let image = images.object(forKey: url as NSURL) { return image }
        let (data, response) = try await session.data(from: url)
        guard (response as? HTTPURLResponse)?.statusCode == 200, let image = UIImage(data: data) else { throw AddonError.unavailable }
        let thumbnail = await image.byPreparingThumbnail(ofSize: CGSize(width: 1000, height: 1000)) ?? image
        images.setObject(thumbnail, forKey: url as NSURL, cost: Int(thumbnail.size.width * thumbnail.size.height * 4))
        return thumbnail
    }
    static func clear() { images.removeAllObjects(); session.configuration.urlCache?.removeAllCachedResponses() }
}
struct AsyncPoster: View {
    let url: URL?
    var symbol: String = "film"
    @State private var image: UIImage?
    @State private var loading = false
    var body: some View {
        Rectangle().fill(Theme.elevated)
            .overlay {
                GeometryReader { proxy in
                    if let image {
                        Image(uiImage: image).resizable().scaledToFill().frame(width: proxy.size.width, height: proxy.size.height).clipped()
                    } else {
                        ZStack {
                            Theme.elevated
                            Image(systemName: symbol).font(.title).foregroundStyle(.tertiary)
                            if loading { ProgressView().tint(.secondary) }
                        }.frame(width: proxy.size.width, height: proxy.size.height)
                    }
                }
            }
            .clipped().accessibilityHidden(true)
            .task(id: url) {
                image = nil; guard let url else { loading = false; return }; loading = true
                let loaded = try? await ArtworkCache.image(url)
                guard !Task.isCancelled else { return }; image = loaded; loading = false
            }
    }
}
