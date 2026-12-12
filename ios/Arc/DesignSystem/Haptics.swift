import SwiftUI

enum Haptic {
    case selection
    case light
    case medium
    case rigid
    case success
    case warning
    case error

    var feedback: SensoryFeedback {
        switch self {
        case .selection: return .selection
        case .light: return .impact(weight: .light)
        case .medium: return .impact(weight: .medium)
        case .rigid: return .impact(weight: .heavy)
        case .success: return .success
        case .warning: return .warning
        case .error: return .error
        }
    }
}

extension View {
    func haptic<T: Equatable>(_ haptic: Haptic, trigger: T) -> some View {
        sensoryFeedback(haptic.feedback, trigger: trigger)
    }
}

/// Marks the tactile language of the app in one place, so every screen
/// uses the same weights for the same kind of action.
enum HapticRule {
    static let cardPress: Haptic = .light
    static let primaryAction: Haptic = .medium
    static let tabChange: Haptic = .selection
    static let save: Haptic = .success
    static let remove: Haptic = .warning
    static let failure: Haptic = .error
    static let lock: Haptic = .rigid
}
