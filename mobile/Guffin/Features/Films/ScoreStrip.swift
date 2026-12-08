import SwiftUI

struct ScoreStrip: View {
    enum Mark {
        case guffin
        case brand(String)
        case wordmark(String)
        case symbol(String, String)
    }

    struct Column: Identifiable {
        let id: String
        let value: String
        let mark: Mark
    }

    let columns: [Column]
    var ready = true
    @State private var rolled = false

    static func zeroed(_ value: String) -> String {
        String(value.map { $0.isNumber ? "0" : $0 })
    }

    var body: some View {
        ScrollView(.horizontal) {
            HStack(spacing: 0) {
                ForEach(Array(columns.enumerated()), id: \.element.id) { index, column in
                    if index > 0 {
                        Rectangle()
                            .fill(Ink(0.14))
                            .frame(width: 0.5, height: 34)
                    }
                    VStack(spacing: 7) {
                        mark(column.mark)
                            .frame(height: 18)
                        Text(rolled ? column.value : Self.zeroed(column.value))
                            .font(.system(.title3, design: .rounded).weight(.bold).monospacedDigit())
                            .foregroundStyle(Ink(0.97))
                            .contentTransition(.numericText())
                    }
                    .frame(minWidth: 70)
                    .padding(.horizontal, 8)
                    .transition(.blurRise)
                }
            }
            .animation(Motion.reveal, value: columns.map(\.id))
        }
        .contentMargins(.horizontal, 12, for: .scrollContent)
        .scrollIndicators(.hidden)
        .scrollBounceBehavior(.basedOnSize, axes: .horizontal)
        .defaultScrollAnchor(.leading)
        .onChange(of: ready, initial: true) { _, now in
            guard now, !rolled else { return }
            withAnimation(.spring(duration: 0.9, bounce: 0).delay(0.8)) { rolled = true }
        }
    }

    @ViewBuilder
    private func mark(_ mark: Mark) -> some View {
        switch mark {
        case .guffin:
            Image("guffin-logo")
                .resizable()
                .scaledToFit()
                .foregroundStyle(Ink(1))
                .frame(width: 18, height: 18)
        case .brand(let asset):
            Image(asset)
                .resizable()
                .scaledToFit()
                .frame(maxWidth: asset == "brand-imdb" ? 36 : (asset == "brand-letterboxd" ? 32 : 18), maxHeight: asset == "brand-letterboxd" ? 12 : 18)
        case .wordmark(let asset):
            Image(asset)
                .resizable()
                .scaledToFit()
                .frame(width: 52, height: 9)
        case .symbol(let name, let label):
            HStack(spacing: 4) {
                Image(systemName: name)
                    .font(.system(size: 11, weight: .bold))
                Text(label.uppercased())
                    .font(.system(size: 10, weight: .bold))
                    .tracking(0.6)
            }
            .foregroundStyle(Ink(0.55))
        }
    }
}
