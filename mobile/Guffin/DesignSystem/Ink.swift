import SwiftUI

nonisolated extension EnvironmentValues {
    @Entry var ambient: Color = .white
}

nonisolated struct Ink: ShapeStyle {
    let level: Double

    init(_ level: Double) {
        self.level = level
    }

    func resolve(in environment: EnvironmentValues) -> Color.Resolved {
        let tint = environment.ambient
        let color = level < 0.3
            ? tint.mix(with: .white, by: 0.55).opacity(min(1, level * 1.6))
            : tint.mix(with: .white, by: 0.3 + 0.62 * level).opacity(0.4 + 0.6 * level)
        return color.resolve(in: environment)
    }
}
