import SwiftUI

struct ArcMark: View {
    var size: CGFloat = 88

    var body: some View {
        Image("LaunchLogo")
            .resizable()
            .scaledToFit()
            .frame(width: size, height: size)
            .accessibilityHidden(true)
    }
}
