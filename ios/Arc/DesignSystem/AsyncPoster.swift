import SwiftUI
import UIKit

@MainActor
enum ArtworkCache {
    static let images = NSCache<NSString, UIImage>()
    static let session: URLSession = {
        let c = URLSessionConfiguration.default
        c.urlCache = URLCache(memoryCapacity: 64_000_000, diskCapacity: 320_000_000)
        c.requestCachePolicy = .returnCacheDataElseLoad
        c.timeoutIntervalForRequest = 20
        images.totalCostLimit = 120_000_000
        return URLSession(configuration: c)
    }()
    static func image(_ url: URL, width: CGFloat = 1600) async throws -> UIImage {
        let key = (url.absoluteString + "#\(Int(width))") as NSString
        if let image = images.object(forKey: key) { return image }
        let (data, response) = try await session.data(from: url)
        guard (response as? HTTPURLResponse)?.statusCode == 200, let image = UIImage(data: data) else { throw AddonError.unavailable }
        let thumbnail = await image.byPreparingThumbnail(ofSize: CGSize(width: width, height: width * 1.6)) ?? image
        images.setObject(thumbnail, forKey: key, cost: Int(thumbnail.size.width * thumbnail.size.height * 4))
        return thumbnail
    }
    static func clear() { images.removeAllObjects(); session.configuration.urlCache?.removeAllCachedResponses() }
}

/// A bitmap that fills its frame, with an optional blurred copy behind
/// letterboxed artwork so a vertical poster never looks stretched or cropped.
struct AsyncPoster: View {
    let url: URL?
    var symbol: String = "film"
    var contentMode: ContentMode = .fill
    var blurredFill = false
    var width: CGFloat = 1400

    @State private var image: UIImage?
    @State private var loading = false

    var body: some View {
        GeometryReader { proxy in
            ZStack {
                Theme.elevated
                if let image {
                    if blurredFill {
                        Image(uiImage: image)
                            .resizable()
                            .scaledToFill()
                            .frame(width: proxy.size.width, height: proxy.size.height)
                            .clipped()
                            .blur(radius: 28)
                            .opacity(0.55)
                        Image(uiImage: image)
                            .resizable()
                            .scaledToFit()
                            .frame(width: proxy.size.width, height: proxy.size.height)
                    } else {
                        Image(uiImage: image)
                            .resizable()
                            .aspectRatio(contentMode: contentMode)
                            .frame(width: proxy.size.width, height: proxy.size.height)
                            .clipped()
                    }
                } else {
                    ZStack {
                        LinearGradient(
                            colors: [Theme.elevated, Theme.surface],
                            startPoint: .top,
                            endPoint: .bottom
                        )
                        Image(systemName: symbol)
                            .font(.title)
                            .foregroundStyle(.tertiary)
                        if loading { ProgressView().tint(.secondary) }
                    }
                    .frame(width: proxy.size.width, height: proxy.size.height)
                }
            }
            .frame(width: proxy.size.width, height: proxy.size.height)
        }
        .clipped()
        .accessibilityHidden(true)
        .task(id: url) {
            image = nil
            guard let url else { loading = false; return }
            loading = true
            let loaded = try? await ArtworkCache.image(url, width: width)
            guard !Task.isCancelled else { return }
            image = loaded
            loading = false
        }
    }
}

/// Wordmark artwork from the addon catalogue. Transparent PNGs stay sharp.
struct AsyncLogo: View {
    let url: URL?
    var fallback: String
    var height: CGFloat = 64

    @State private var image: UIImage?

    var body: some View {
        Group {
            if let image {
                Image(uiImage: image)
                    .resizable()
                    .scaledToFit()
                    .frame(maxHeight: height)
                    .shadow(color: .black.opacity(0.45), radius: 12, y: 4)
            } else {
                Text(fallback)
                    .font(.system(size: height * 0.68, weight: .bold, design: .default))
                    .tracking(-1)
                    .foregroundStyle(.white)
                    .lineLimit(1)
                    .minimumScaleFactor(0.5)
                    .shadow(color: .black.opacity(0.5), radius: 10, y: 4)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .task(id: url) {
            image = nil
            guard let url else { return }
            image = try? await ArtworkCache.image(url, width: 1000)
        }
        .accessibilityHidden(true)
    }
}
