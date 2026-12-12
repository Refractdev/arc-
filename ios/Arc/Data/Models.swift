import Foundation
import SwiftData

@Model
final class LibraryItem {
    @Attribute(.unique) var key: String
    var mediaId: String
    var type: String
    var name: String
    var poster: String?
    var background: String?
    var logo: String?
    var year: String?
    var rating: String?
    var favorite: Bool = false
    var genres: [String] = []
    var addedAt: Date
    var updatedAt: Date

    init(
        key: String,
        mediaId: String,
        type: String,
        name: String,
        poster: String? = nil,
        background: String? = nil,
        logo: String? = nil,
        year: String? = nil,
        rating: String? = nil,
        addedAt: Date = .now
    ) {
        self.key = key
        self.mediaId = mediaId
        self.type = type
        self.name = name
        self.poster = poster
        self.background = background
        self.logo = logo
        self.year = year
        self.rating = rating
        self.addedAt = addedAt
        self.updatedAt = addedAt
    }
}

@Model
final class ProgressEntry {
    @Attribute(.unique) var key: String
    var mediaId: String
    var type: String
    var name: String
    var poster: String?
    var background: String?
    var episodeTitle: String?
    var genres: [String] = []
    var position: Double
    var duration: Double
    var season: Int?
    var episode: Int?
    var updatedAt: Date

    init(
        key: String,
        mediaId: String,
        type: String,
        name: String,
        poster: String? = nil,
        position: Double,
        duration: Double,
        season: Int? = nil,
        episode: Int? = nil,
        updatedAt: Date = .now
    ) {
        self.key = key
        self.mediaId = mediaId
        self.type = type
        self.name = name
        self.poster = poster
        self.position = position
        self.duration = duration
        self.season = season
        self.episode = episode
        self.updatedAt = updatedAt
    }

    var fraction: Double {
        guard duration > 0 else { return 0 }
        return max(0, min(1, position / duration))
    }
}

@Model
final class HistoryEntry {
    @Attribute(.unique) var key: String
    var mediaId: String
    var type: String
    var name: String
    var poster: String?
    var watchedAt: Date

    init(
        key: String,
        mediaId: String,
        type: String,
        name: String,
        poster: String? = nil,
        watchedAt: Date = .now
    ) {
        self.key = key
        self.mediaId = mediaId
        self.type = type
        self.name = name
        self.poster = poster
        self.watchedAt = watchedAt
    }
}

@Model
final class AddonRecord {
    @Attribute(.unique) var transportURL: String
    var manifestData: Data
    var isEnabled: Bool
    var addedAt: Date

    init(transportURL: String, manifestData: Data, isEnabled: Bool = true, addedAt: Date = .now) {
        self.transportURL = transportURL
        self.manifestData = manifestData
        self.isEnabled = isEnabled
        self.addedAt = addedAt
    }
}
