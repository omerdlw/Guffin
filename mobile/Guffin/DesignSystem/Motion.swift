import SwiftUI

enum Motion {
    static let reveal = Animation.spring(duration: 0.75, bounce: 0.04)
    static let settle = Animation.spring(duration: 0.6, bounce: 0.06)
    static let swap = Animation.spring(duration: 0.45, bounce: 0.05)
    static let hero = Animation.spring(duration: 1.4, bounce: 0)
}

struct BlurRise: ViewModifier {
    let amount: Double

    func body(content: Content) -> some View {
        content
            .blur(radius: 14 * amount)
            .opacity(1 - amount)
            .offset(y: 22 * amount)
            .scaleEffect(1 - 0.03 * amount)
    }
}

extension AnyTransition {
    static var blurRise: AnyTransition {
        .modifier(active: BlurRise(amount: 1), identity: BlurRise(amount: 0))
    }

    static var blurFade: AnyTransition {
        .modifier(active: BlurFade(on: true), identity: BlurFade(on: false))
    }
}

private struct BlurFade: ViewModifier {
    let on: Bool

    func body(content: Content) -> some View {
        content
            .blur(radius: on ? 12 : 0)
            .opacity(on ? 0 : 1)
            .scaleEffect(on ? 1.04 : 1)
    }
}

extension View {
    func reveal(_ shown: Bool, delay: Double) -> some View {
        modifier(BlurRise(amount: shown ? 0 : 1))
            .animation(Motion.reveal.delay(delay), value: shown)
    }

    func arrives() -> some View {
        scrollTransition(.animated(Motion.reveal), axis: .vertical) { content, phase in
            content
                .blur(radius: phase == .bottomTrailing ? 14 : 0)
                .opacity(phase == .bottomTrailing ? 0 : 1)
                .offset(y: phase == .bottomTrailing ? 44 : 0)
                .scaleEffect(phase == .bottomTrailing ? 0.96 : 1, anchor: .top)
        }
    }

    func shelfItem() -> some View {
        scrollTransition(.interactive, axis: .horizontal) { content, phase in
            content
                .blur(radius: phase.isIdentity ? 0 : 5)
                .scaleEffect(phase.isIdentity ? 1 : 0.9)
                .opacity(phase.isIdentity ? 1 : 0.55)
        }
    }

    func gridItem() -> some View {
        scrollTransition(.animated(Motion.settle), axis: .vertical) { content, phase in
            content
                .blur(radius: phase.isIdentity ? 0 : 10)
                .opacity(phase.isIdentity ? 1 : 0)
                .scaleEffect(phase.isIdentity ? 1 : 0.92)
                .offset(y: phase == .bottomTrailing ? 24 : 0)
        }
    }
}
