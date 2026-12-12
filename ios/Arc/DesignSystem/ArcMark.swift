import SwiftUI

/// Arc's new portal mark, shared by the app chrome and launch surface.
struct ArcMark: View {
    var size: CGFloat = 88

    var body: some View {
        PortalMark()
            .stroke(
                LinearGradient(colors: [Color.white, Color(hex: 0xC9AA78)], startPoint: .topLeading, endPoint: .bottomTrailing),
                style: StrokeStyle(lineWidth: size * 0.075, lineCap: .round, lineJoin: .round)
            )
            .frame(width: size, height: size)
            .accessibilityHidden(true)
    }
}

struct PortalMark: Shape {
    func path(in rect: CGRect) -> Path {
        var path = Path()
        path.move(to: CGPoint(x: rect.width * 0.2, y: rect.height * 0.82))
        path.addLine(to: CGPoint(x: rect.width * 0.2, y: rect.height * 0.43))
        path.addCurve(
            to: CGPoint(x: rect.width * 0.8, y: rect.height * 0.43),
            control1: CGPoint(x: rect.width * 0.2, y: rect.height * 0.04),
            control2: CGPoint(x: rect.width * 0.8, y: rect.height * 0.04)
        )
        path.addLine(to: CGPoint(x: rect.width * 0.8, y: rect.height * 0.82))
        path.move(to: CGPoint(x: rect.width * 0.35, y: rect.height * 0.82))
        path.addLine(to: CGPoint(x: rect.width * 0.5, y: rect.height * 0.5))
        path.addLine(to: CGPoint(x: rect.width * 0.65, y: rect.height * 0.82))
        path.move(to: CGPoint(x: rect.width * 0.42, y: rect.height * 0.68))
        path.addLine(to: CGPoint(x: rect.width * 0.58, y: rect.height * 0.68))
        return path
    }
}

#Preview {
    ZStack {
        Theme.background.ignoresSafeArea()
        ArcMark(size: 160)
    }
}
