import SwiftUI

/// The arc mark: an eye with a red pupil, matching public/icon.svg.
struct ArcMark: View {
    var size: CGFloat = 88

    var body: some View {
        EyeShape()
            .stroke(Color.white, style: StrokeStyle(lineWidth: size * 0.066, lineCap: .round, lineJoin: .round))
            .overlay(Circle().fill(Theme.accent).frame(width: size * 0.156, height: size * 0.156))
            .frame(width: size, height: size * 0.62)
            .frame(width: size, height: size)
            .accessibilityHidden(true)
    }
}

struct EyeShape: Shape {
    func path(in rect: CGRect) -> Path {
        var path = Path()
        let left = CGPoint(x: rect.minX + rect.width * 0.03, y: rect.midY)
        let right = CGPoint(x: rect.maxX - rect.width * 0.03, y: rect.midY)
        path.move(to: left)
        path.addQuadCurve(
            to: right,
            control: CGPoint(x: rect.midX, y: rect.minY + rect.height * 0.12)
        )
        path.addQuadCurve(
            to: left,
            control: CGPoint(x: rect.midX, y: rect.maxY - rect.height * 0.12)
        )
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
