import SwiftUI

struct HeroTitle: View {
    let title: String
    let color: Color
    let ready: Bool

    var body: some View {
        Text(title)
            .font(.system(size: 46, weight: .heavy))
            .fontWidth(.condensed)
            .kerning(ready ? -0.5 : 6)
            .foregroundStyle(color)
            .multilineTextAlignment(.center)
            .minimumScaleFactor(0.55)
            .lineLimit(2)
            .shadow(color: .black.opacity(0.5), radius: 18, y: 6)
            .blur(radius: ready ? 0 : 28)
            .scaleEffect(ready ? 1 : 1.2)
            .opacity(ready ? 1 : 0)
            .animation(.spring(duration: 0.9, bounce: 0.04).delay(0.1), value: ready)
    }
}
