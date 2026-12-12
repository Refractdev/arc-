import SwiftUI

struct PosterCard: View {
    let title: String
    var subtitle: String? = nil
    var badge: String? = nil
    var progress: Double? = nil
    var symbol: String = "film"
    var posterURL: URL? = nil
    var width: CGFloat = 132
    var showsText = true

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            ZStack(alignment: .topTrailing) {
                AsyncPoster(url: posterURL, symbol: symbol, width: width * 3)
                    .aspectRatio(2 / 3, contentMode: .fit)
                    .clipShape(RoundedRectangle(cornerRadius: Theme.radiusMedium, style: .continuous))
                    .overlay(
                        RoundedRectangle(cornerRadius: Theme.radiusMedium, style: .continuous)
                            .stroke(Color.white.opacity(0.06), lineWidth: 1)
                    )
                    .shadow(color: .black.opacity(0.45), radius: 12, y: 8)

                if let badge {
                    Badge(text: badge).padding(7)
                }

                if let progress {
                    ProgressBar(progress: progress, height: 4)
                        .padding(.horizontal, 8)
                        .padding(.bottom, 8)
                        .frame(maxHeight: .infinity, alignment: .bottom)
                }
            }
            .frame(width: width, height: width * 1.5)

            if showsText {
                VStack(alignment: .leading, spacing: 2) {
                    Text(title)
                        .font(.footnote.weight(.semibold))
                        .foregroundStyle(Theme.textPrimary)
                        .lineLimit(1)
                    if let subtitle {
                        Text(subtitle)
                            .font(.caption2)
                            .foregroundStyle(Theme.textSecondary)
                            .lineLimit(1)
                    }
                }
                .frame(width: width, alignment: .leading)
            }
        }
        .frame(width: width, alignment: .leading)
        .contentShape(Rectangle())
        .accessibilityElement(children: .combine)
    }
}

struct LandscapeCard: View {
    let title: String
    var subtitle: String? = nil
    var progress: Double? = nil
    var symbol: String = "play.rectangle"
    var imageURL: URL? = nil
    var fallbackURL: URL? = nil
    var width: CGFloat = 248
    var showsText = true

    private var isLetterboxed: Bool { imageURL == nil && fallbackURL != nil }

    var body: some View {
        ZStack(alignment: .bottomLeading) {
            AsyncPoster(
                url: imageURL ?? fallbackURL,
                symbol: symbol,
                blurredFill: isLetterboxed,
                width: width * 2
            )
            .frame(width: width, height: width * 9 / 16)
            .clipShape(RoundedRectangle(cornerRadius: Theme.radiusMedium, style: .continuous))

            LinearGradient(
                colors: [.clear, .black.opacity(0.15), .black.opacity(0.86)],
                startPoint: .top,
                endPoint: .bottom
            )
            .clipShape(RoundedRectangle(cornerRadius: Theme.radiusMedium, style: .continuous))

            if showsText {
                VStack(alignment: .leading, spacing: 5) {
                    Spacer(minLength: 0)
                    Text(title)
                        .font(.subheadline.weight(.semibold))
                        .foregroundStyle(Theme.textPrimary)
                        .lineLimit(1)
                    if let subtitle {
                        Text(subtitle)
                            .font(.caption)
                            .foregroundStyle(Theme.textSecondary)
                            .lineLimit(1)
                    }
                    if let progress {
                        ProgressBar(progress: progress, height: 3)
                            .padding(.top, 2)
                    }
                }
                .padding(12)
                .frame(width: width, height: width * 9 / 16, alignment: .bottomLeading)
            }
        }
        .frame(width: width, height: width * 9 / 16)
        .overlay(
            RoundedRectangle(cornerRadius: Theme.radiusMedium, style: .continuous)
                .stroke(Color.white.opacity(0.06), lineWidth: 1)
        )
        .shadow(color: .black.opacity(0.4), radius: 14, y: 8)
        .contentShape(Rectangle())
        .accessibilityElement(children: .combine)
    }
}

struct TopTenCard: View {
    let rank: Int
    let title: String
    var posterURL: URL? = nil
    var width: CGFloat = 150

    var body: some View {
        ZStack(alignment: .topLeading) {
            AsyncPoster(url: posterURL, width: width * 3)
                .frame(width: width, height: width * 1.5)
                .clipShape(RoundedRectangle(cornerRadius: Theme.radiusMedium, style: .continuous))
                .overlay(
                    LinearGradient(colors: [.black.opacity(0.18), .clear, .black.opacity(0.78)], startPoint: .top, endPoint: .bottom)
                        .clipShape(RoundedRectangle(cornerRadius: Theme.radiusMedium, style: .continuous))
                )
                .overlay(
                    RoundedRectangle(cornerRadius: Theme.radiusMedium, style: .continuous)
                        .stroke(Color.white.opacity(0.08), lineWidth: 1)
                )
            Text("\(rank)")
                .font(.system(size: 25, weight: .black, design: .rounded))
                .foregroundStyle(.white)
                .shadow(color: .black.opacity(0.8), radius: 5, y: 2)
                .padding(10)
            VStack(alignment: .leading, spacing: 4) {
                Spacer()
                Text(title)
                    .font(.caption.weight(.semibold))
                    .foregroundStyle(.white)
                    .lineLimit(2)
            }
            .padding(10)
            .frame(width: width, height: width * 1.5, alignment: .bottomLeading)
        }
        .frame(width: width, height: width * 1.5)
        .shadow(color: .black.opacity(0.42), radius: 12, y: 7)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Número \(rank), \(title)")
    }
}

struct EpisodeCard: View {
    @Environment(\.dynamicTypeSize) private var dynamicType
    var season: Int
    var episode: Int
    let title: String
    var duration: String? = nil
    var synopsis: String? = nil
    var progress: Double? = nil
    var symbol: String = "play.rectangle"
    var imageURL: URL? = nil
    var fallbackURL: URL? = nil

    var body: some View {
        let layout = dynamicType.isAccessibilitySize ? AnyLayout(VStackLayout(alignment: .leading, spacing: 12)) : AnyLayout(HStackLayout(alignment: .top, spacing: 14))
        layout {
            ZStack(alignment: .bottomLeading) {
                AsyncPoster(url: imageURL ?? fallbackURL, symbol: symbol, blurredFill: imageURL == nil, width: 700)
                    .frame(width: 148, height: 84)
                    .clipShape(RoundedRectangle(cornerRadius: 10, style: .continuous))
                LinearGradient(colors: [.clear, .black.opacity(0.75)], startPoint: .top, endPoint: .bottom)
                    .clipShape(RoundedRectangle(cornerRadius: 10, style: .continuous))
                Image(systemName: "play.fill")
                    .font(.caption2)
                    .foregroundStyle(.white)
                    .padding(6)
                    .background(.ultraThinMaterial, in: Circle())
                    .padding(6)
                if let progress {
                    ProgressBar(progress: progress, height: 3)
                        .padding(.horizontal, 8)
                        .padding(.bottom, 6)
                }
            }
            .frame(width: 148, height: 84)

            VStack(alignment: .leading, spacing: 4) {
                Text("T\(season) E\(episode)")
                    .font(.caption2.weight(.bold))
                    .foregroundStyle(Theme.textTertiary)
                    .tracking(0.6)
                Text(title)
                    .font(.subheadline.weight(.semibold))
                    .foregroundStyle(Theme.textPrimary)
                    .lineLimit(1)
                if let duration {
                    Text(duration)
                        .font(.caption)
                        .foregroundStyle(Theme.textSecondary)
                }
                if let synopsis {
                    Text(synopsis)
                        .font(.caption)
                        .foregroundStyle(Theme.textSecondary)
                        .lineLimit(2)
                        .padding(.top, 1)
                }
            }

            Spacer(minLength: 0)
        }
        .padding(.vertical, 4)
        .contentShape(Rectangle())
        .accessibilityElement(children: .combine)
    }
}

struct CastCircle: View {
    let name: String
    var role: String? = nil
    var imageURL: URL? = nil

    private var initials: String {
        name.split(separator: " ").prefix(2).compactMap(\.first).map(String.init).joined()
    }

    var body: some View {
        VStack(spacing: 8) {
            ZStack {
                Circle().fill(Theme.elevated)
                AsyncPoster(url: imageURL, symbol: "person.fill", width: 200)
                    .clipShape(Circle())
            }
            .frame(width: 68, height: 68)
            .overlay(Circle().stroke(Theme.separator, lineWidth: 1))

            VStack(spacing: 1) {
                Text(name)
                    .font(.caption.weight(.semibold))
                    .foregroundStyle(Theme.textPrimary)
                    .lineLimit(1)
                if let role {
                    Text(role)
                        .font(.caption2)
                        .foregroundStyle(Theme.textSecondary)
                        .lineLimit(1)
                }
            }
            .frame(width: 86)
        }
        .accessibilityElement(children: .combine)
    }
}

/// A genre tile backed by a real title from that genre, so the search screen
/// shows film cards instead of empty gradients.
struct GenreTile: View {
    @Environment(\.dynamicTypeSize) private var dynamicType
    let name: String
    var symbol: String = "film"
    var tint: Color = Theme.surface
    var imageURL: URL? = nil

    var body: some View {
        ZStack(alignment: .bottomLeading) {
            AsyncPoster(url: imageURL, symbol: symbol, width: 900)
                .frame(maxWidth: .infinity, maxHeight: .infinity)

            LinearGradient(
                colors: [.black.opacity(0.05), .black.opacity(0.35), .black.opacity(0.9)],
                startPoint: .top,
                endPoint: .bottom
            )

            if imageURL == nil {
                LinearGradient(colors: [tint.opacity(0.9), .black], startPoint: .topLeading, endPoint: .bottomTrailing)
            }

            HStack(spacing: 6) {
                Image(systemName: symbol).font(.caption.weight(.semibold))
                Text(name)
                    .font(.headline.weight(.bold))
                    .lineLimit(1)
                    .minimumScaleFactor(0.7)
            }
            .foregroundStyle(.white)
            .padding(12)
        }
        .frame(height: dynamicType.isAccessibilitySize ? 190 : 112)
        .clipShape(RoundedRectangle(cornerRadius: Theme.radiusMedium, style: .continuous))
        .overlay(
            RoundedRectangle(cornerRadius: Theme.radiusMedium, style: .continuous)
                .stroke(Color.white.opacity(0.08), lineWidth: 1)
        )
        .contentShape(Rectangle())
        .accessibilityElement(children: .combine)
    }
}

struct UniverseCard: View {
    let name: String
    let count: Int
    var imageURL: URL?
    var width: CGFloat = 300

    var body: some View {
        ZStack(alignment: .bottomLeading) {
            AsyncPoster(url: imageURL, symbol: "globe.europe.africa", width: width * 2)
                .frame(width: width, height: width * 0.56)
            LinearGradient(
                colors: [.clear, .black.opacity(0.25), .black.opacity(0.9)],
                startPoint: .top,
                endPoint: .bottom
            )
            VStack(alignment: .leading, spacing: 4) {
                Text(name)
                    .font(.title3.weight(.bold))
                    .foregroundStyle(.white)
                    .lineLimit(1)
                Text("\(count) títulos")
                    .font(.caption)
                    .foregroundStyle(.white.opacity(0.7))
            }
            .padding(14)
        }
        .frame(width: width, height: width * 0.56)
        .clipShape(RoundedRectangle(cornerRadius: Theme.radiusLarge, style: .continuous))
        .overlay(
            RoundedRectangle(cornerRadius: Theme.radiusLarge, style: .continuous)
                .stroke(Color.white.opacity(0.08), lineWidth: 1)
        )
        .shadow(color: .black.opacity(0.45), radius: 16, y: 10)
        .contentShape(Rectangle())
        .accessibilityElement(children: .combine)
    }
}

struct ServiceTile: View {
    let name: String
    var symbol: String = "play.tv"

    var body: some View {
        VStack(spacing: 8) {
            ZStack {
                RoundedRectangle(cornerRadius: Theme.radiusMedium, style: .continuous)
                    .fill(Theme.surface)
                RoundedRectangle(cornerRadius: Theme.radiusMedium, style: .continuous)
                    .stroke(Theme.separator, lineWidth: 1)
                Image(systemName: symbol)
                    .font(.system(size: 26, weight: .semibold))
                    .foregroundStyle(Theme.textSecondary)
            }
            .frame(width: 72, height: 72)

            Text(name)
                .font(.caption)
                .foregroundStyle(Theme.textSecondary)
                .lineLimit(1)
                .frame(width: 80)
        }
        .accessibilityElement(children: .combine)
        .accessibilityLabel(name)
    }
}
