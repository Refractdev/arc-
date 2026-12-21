import SwiftUI

enum Theme {
    static let background = Color(hex: 0x000000)
    static let surface = Color(hex: 0x0E0E10)
    static let elevated = Color(hex: 0x17171A)

    static let accent = Color(hex: 0xE50914)

    static let textPrimary = Color.white
    static let textSecondary = Color.white.opacity(0.62)
    static let textTertiary = Color.white.opacity(0.38)
    static let separator = Color.white.opacity(0.08)

    static let radiusSmall: CGFloat = 12
    static let radiusMedium: CGFloat = 16
    static let radiusLarge: CGFloat = 22

    static let screenPadding: CGFloat = 20
    static let railSpacing: CGFloat = 12
}

extension String {
    /// Translate catalogue genres for display without changing their identifiers.
    var reeloGenreLabel: String {
        let labels = [
            "action": "Ação", "adventure": "Aventura", "animation": "Animação",
            "comedy": "Comédia", "crime": "Crime", "documentary": "Documentário",
            "drama": "Drama", "family": "Família", "fantasy": "Fantasia",
            "horror": "Terror", "mystery": "Mistério", "romance": "Romance",
            "science fiction": "Ficção científica", "sci-fi": "Ficção científica",
            "thriller": "Suspense", "war & politics": "Guerra e política",
            "action & adventure": "Ação e aventura", "sci-fi & fantasy": "Ficção científica e fantasia"
        ]
        return labels[trimmingCharacters(in: .whitespacesAndNewlines).lowercased()] ?? self
    }
}

extension Color {
    init(hex: UInt32) {
        let red = Double((hex >> 16) & 0xFF) / 255
        let green = Double((hex >> 8) & 0xFF) / 255
        let blue = Double(hex & 0xFF) / 255
        self.init(.sRGB, red: red, green: green, blue: blue, opacity: 1)
    }
}
