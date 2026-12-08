import SwiftUI

/// Five stars rated by tapping or sliding across them, in half-star steps.
struct StarRating: View {
    @Binding var value: Double?
    let tint: Color
    private let size: CGFloat = 40
    private let spacing: CGFloat = 8

    var body: some View {
        VStack(spacing: 10) {
            HStack(spacing: spacing) {
                ForEach(1...5, id: \.self) { index in
                    Image(systemName: symbol(for: index))
                        .font(.system(size: size * 0.82))
                        .foregroundStyle(fill(for: index))
                        .frame(width: size, height: size)
                        .contentTransition(.symbolEffect(.replace))
                }
            }
            .contentShape(.rect)
            .gesture(
                DragGesture(minimumDistance: 0)
                    .onChanged { drag in
                        let width = size * 5 + spacing * 4
                        let x = min(max(drag.location.x, 0), width)
                        let raw = (x / width * 10).rounded(.up) / 2
                        value = max(raw, 0.5)
                    }
            )
            .sensoryFeedback(.selection, trigger: value)

            Group {
                if let value {
                    Button {
                        self.value = nil
                    } label: {
                        Text("\(value.formatted(.number.precision(.fractionLength(0...1)))) / 5 · Clear")
                    }
                } else {
                    Text("Tap or slide to rate")
                }
            }
            .font(.subheadline)
            .foregroundStyle(.secondary)
            .animation(nil, value: value)
        }
    }

    private func symbol(for index: Int) -> String {
        guard let value else { return "star" }
        if value >= Double(index) { return "star.fill" }
        if value >= Double(index) - 0.5 { return "star.leadinghalf.filled" }
        return "star"
    }

    private func fill(for index: Int) -> some ShapeStyle {
        guard let value, value >= Double(index) - 0.5 else { return AnyShapeStyle(.white.opacity(0.35)) }
        return AnyShapeStyle(tint.mix(with: .white, by: 0.35).gradient)
    }
}
