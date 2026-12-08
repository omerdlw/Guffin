import SwiftUI

struct ListShelf: View {
    let lists: [PopularList]

    var body: some View {
        ScrollView(.horizontal) {
            LazyHStack(alignment: .top, spacing: 18) {
                ForEach(lists) { list in
                    VStack(alignment: .leading, spacing: 12) {
                        fan(list.posters)
                        VStack(alignment: .leading, spacing: 4) {
                            Text(list.title)
                                .font(.subheadline.weight(.semibold))
                                .foregroundStyle(Ink(0.96))
                                .lineLimit(2)
                            Text("\(list.displayName ?? list.username) · \(list.itemsCount) films")
                                .font(.caption)
                                .foregroundStyle(Ink(0.5))
                                .lineLimit(1)
                        }
                    }
                    .frame(width: 236, alignment: .leading)
                    .shelfItem()
                }
            }
            .scrollTargetLayout()
        }
        .contentMargins(.horizontal, 20, for: .scrollContent)
        .scrollTargetBehavior(.viewAligned)
        .scrollIndicators(.hidden)
        .defaultScrollAnchor(.leading)
    }

    private func fan(_ posters: [String?]) -> some View {
        ZStack(alignment: .leading) {
            ForEach(Array(posters.prefix(4).enumerated().reversed()), id: \.offset) { index, path in
                Poster(path: path, width: "w185")
                    .frame(width: 92)
                    .shadow(color: .black.opacity(0.5), radius: 10, x: 6)
                    .offset(x: CGFloat(index) * 48)
            }
        }
        .frame(width: 236, height: 138, alignment: .leading)
    }
}
