import SwiftUI

struct SectionHeading: View {
    let title: String
    var note: String?
    var action: (() -> Void)?

    var body: some View {
        let row = HStack(alignment: .firstTextBaseline, spacing: 6) {
            Text(title)
                .font(.title3.weight(.bold))
                .foregroundStyle(Ink(0.97))
                .lineLimit(1)
                .minimumScaleFactor(0.75)
            if action != nil {
                Image(systemName: "chevron.right")
                    .font(.subheadline.weight(.bold))
                    .foregroundStyle(Ink(0.45))
            }
            Spacer(minLength: 12)
            if let note {
                Text(note)
                    .font(.subheadline.monospacedDigit())
                    .foregroundStyle(Ink(0.5))
            }
        }
        .padding(.horizontal, 20)
        .contentShape(.rect)

        if let action {
            Button(action: action) { row }
                .buttonStyle(.plain)
        } else {
            row
        }
    }
}
