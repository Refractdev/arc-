import SwiftUI

/// The arc logo, drawn with the same geometry as `public/icon.svg`
/// (512 x 512 viewBox) so the app mark matches the web brand exactly.
struct ArcMark: View {
    var size: CGFloat = 88

    var body: some View {
        ZStack {
            Circle()
                .trim(from: 0.1266, to: 0.8734)
                .stroke(Color.white, style: StrokeStyle(lineWidth: size * 0.09375, lineCap: .round))
                .frame(width: size * 0.5469, height: size * 0.5469)

            ArcTriangle()
                .fill(Theme.logoBlue)
                .frame(width: size, height: size)
        }
        .frame(width: size, height: size)
        .accessibilityHidden(true)
    }
}

struct ArcTriangle: Shape {
    func path(in rect: CGRect) -> Path {
        var path = Path()
        path.move(to: CGPoint(x: rect.minX + rect.width * 0.4453, y: rect.minY + rect.height * 0.3809))
        path.addLine(to: CGPoint(x: rect.minX + rect.width * 0.6563, y: rect.minY + rect.height * 0.5000))
        path.addLine(to: CGPoint(x: rect.minX + rect.width * 0.4453, y: rect.minY + rect.height * 0.6191))
        path.closeSubpath()
        return path
    }
}

#Preview {
    ZStack {
        Theme.background.ignoresSafeArea()
        ArcMark(size: 160)
    }
}
