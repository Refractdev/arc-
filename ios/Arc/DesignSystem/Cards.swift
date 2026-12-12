import SwiftUI

struct PosterCard: View {
    let title: String
    var subtitle: String? = nil
    var badge: String? = nil
    var progress: Double? = nil
    var symbol: String = "film"
    var imageURL: URL? = nil
    var width: CGFloat = 132

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            ZStack(alignment: .topLeading) {
                AsyncPoster(url: imageURL, symbol: symbol)
                    .frame(width: width, height: width * 1.5)
                    .clipShape(RoundedRectangle(cornerRadius: Theme.radiusSmall, style: .continuous))

                if let badge {
                    Badge(text: badge).padding(6)
                }

                if let progress {
                    ProgressBar(progress: progress)
                        .padding(.horizontal, 6)
                        .padding(.bottom, 6)
                        .frame(maxHeight: .infinity, alignment: .bottom)
                }
            }

            VStack(alignment: .leading, spacing: 2) {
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
            }
            .frame(width: width, alignment: .leading)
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
    var width: CGFloat = 236

    var body: some View {
        ZStack(alignment: .bottomLeading) {
            AsyncPoster(url: imageURL, symbol: symbol)
                .frame(width: width, height: width * 9 / 16)
                .clipShape(RoundedRectangle(cornerRadius: Theme.radiusMedium, style: .continuous))

            LinearGradient(
                colors: [.clear, .black.opacity(0.82)],
                startPoint: .center,
                endPoint: .bottom
            )
            .clipShape(RoundedRectangle(cornerRadius: Theme.radiusMedium, style: .continuous))

            VStack(alignment: .leading, spacing: 6) {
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
            .padding(10)
            .frame(width: width, height: width * 9 / 16, alignment: .bottomLeading)
        }
        .frame(width: width, height: width * 9 / 16)
        .contentShape(Rectangle())
        .accessibilityElement(children: .combine)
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

    var body: some View {
        let layout = dynamicType.isAccessibilitySize ? AnyLayout(VStackLayout(alignment: .leading, spacing: 12)) : AnyLayout(HStackLayout(alignment: .top, spacing: 12))
        layout {
            AsyncPoster(url: imageURL, symbol: symbol)
                .frame(width: 132, height: 74)
                .clipShape(RoundedRectangle(cornerRadius: 10, style: .continuous))
                .overlay(alignment: .bottom) {
                    if let progress {
                        ProgressBar(progress: progress)
                            .padding(.horizontal, 6)
                            .padding(.bottom, 5)
                    }
                }

            VStack(alignment: .leading, spacing: 4) {
                Text("T\(season) E\(episode)")
                    .font(.caption2.weight(.semibold))
                    .foregroundStyle(Theme.textSecondary)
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
                if let imageURL {
                    AsyncImage(url: imageURL) { phase in
                        if case .success(let image) = phase {
                            image.resizable().scaledToFill()
                        } else {
                            Text(initials)
                                .font(.headline)
                                .foregroundStyle(Theme.textSecondary)
                        }
                    }
                    .clipShape(Circle())
                } else {
                    Text(initials)
                        .font(.headline)
                        .foregroundStyle(Theme.textSecondary)
                }
            }
            .frame(width: 64, height: 64)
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

struct GenreTile: View {
    @Environment(\.dynamicTypeSize) private var dynamicType
    let name: String
    var symbol: String = "sparkles"
    var tint: Color = Theme.accent

    var body: some View {
        ZStack(alignment: .bottomLeading) {
            LinearGradient(
                colors: [tint.opacity(0.55), tint.opacity(0.14)],
                startPoint: .topTrailing,
                endPoint: .bottomLeading
            )
            .background(Theme.surface)

            Image(systemName: symbol)
                .font(.system(size: 44, weight: .semibold))
                .foregroundStyle(Color.white.opacity(0.16))
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topTrailing)
                .padding(10)

            Text(name)
                .font(.headline.weight(.semibold))
                .foregroundStyle(Theme.textPrimary)
                .padding(12)
        }
        .frame(minHeight: dynamicType.isAccessibilitySize ? 180 : 100)
        .clipShape(RoundedRectangle(cornerRadius: Theme.radiusMedium, style: .continuous))
        .overlay(
            RoundedRectangle(cornerRadius: Theme.radiusMedium, style: .continuous)
                .stroke(Theme.separator, lineWidth: 1)
        )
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
