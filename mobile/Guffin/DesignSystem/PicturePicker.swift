import SwiftUI

/// Lets the viewer choose which picture a detail page uses as its backdrop, or go back to the
/// default. The film page picks from wide backdrops, the person page from portraits.
struct PicturePicker: View {
    struct Style {
        let defaultSymbol: String
        let defaultTitle: String
        let defaultNote: String
        let columns: Int
        let aspectRatio: CGFloat
        let cornerRadius: CGFloat
        let fullWidth: String
        let previewWidth: String

        static let backdrop = Style(
            defaultSymbol: "shuffle",
            defaultTitle: "Random each visit",
            defaultNote: "A different backdrop every time you open the film",
            columns: 2,
            aspectRatio: 16 / 9,
            cornerRadius: 14,
            fullWidth: "w780",
            previewWidth: "w300"
        )

        static let portrait = Style(
            defaultSymbol: "person.crop.square",
            defaultTitle: "Main portrait",
            defaultNote: "The photo most people know them by",
            columns: 3,
            aspectRatio: 2 / 3,
            cornerRadius: 12,
            fullWidth: "w342",
            previewWidth: "w185"
        )
    }

    let style: Style
    let pictures: [Film.Picture]
    let current: String?
    /// Whether the page is on its default backdrop, which the first row stands for.
    let isDefault: Bool
    let pick: (String?) -> Void
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(spacing: 14) {
                    defaultRow
                    LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 10), count: style.columns), spacing: 10) {
                        ForEach(pictures) { picture in
                            thumbnail(picture)
                        }
                    }
                }
                .padding(20)
            }
            .sheetChrome(title: "Backdrop")
        }
        .presentationDetents([.medium, .large])
        .presentationDragIndicator(.visible)
    }

    private var defaultRow: some View {
        Button {
            pick(nil)
            dismiss()
        } label: {
            HStack(spacing: 12) {
                Image(systemName: style.defaultSymbol)
                    .font(.headline)
                VStack(alignment: .leading, spacing: 2) {
                    Text(style.defaultTitle).font(.headline)
                    Text(style.defaultNote)
                        .font(.caption)
                        .foregroundStyle(Ink(0.55))
                }
                Spacer(minLength: 0)
                if isDefault {
                    Image(systemName: "checkmark.circle.fill").font(.title3)
                }
            }
            .padding(16)
            .contentShape(.rect)
        }
        .buttonStyle(.plain)
        .glassEffect(.regular.interactive(), in: .rect(cornerRadius: 22))
    }

    private func thumbnail(_ picture: Film.Picture) -> some View {
        let chosen = !isDefault && picture.filePath == current
        let shape = RoundedRectangle(cornerRadius: style.cornerRadius)
        return Button {
            pick(picture.filePath)
            dismiss()
        } label: {
            FillImage(url: TMDB.image(picture.filePath, width: style.fullWidth), preview: TMDB.image(picture.filePath, width: style.previewWidth))
                .aspectRatio(style.aspectRatio, contentMode: .fit)
                .background(Ink(0.08))
                .clipShape(shape)
                .overlay {
                    shape.strokeBorder(chosen ? AnyShapeStyle(Ink(1)) : AnyShapeStyle(.clear), lineWidth: 2.5)
                }
                .overlay(alignment: .topTrailing) {
                    if chosen {
                        Image(systemName: "checkmark.circle.fill")
                            .font(.title3)
                            .foregroundStyle(.white, .black.opacity(0.4))
                            .padding(8)
                    }
                }
        }
        .buttonStyle(.plain)
    }
}
