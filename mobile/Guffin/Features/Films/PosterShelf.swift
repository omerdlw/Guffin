import SwiftUI

struct PosterShelf: View {
    let films: [FilmSummary]

    var body: some View {
        ScrollView(.horizontal) {
            LazyHStack(alignment: .top, spacing: 12) {
                ForEach(films) { film in
                    NavigationLink(value: film) {
                        VStack(alignment: .leading, spacing: 8) {
                            Poster(path: film.posterPath)
                                .shadow(color: .black.opacity(0.35), radius: 10, y: 6)
                                .filmZoomSource(film.id)
                            VStack(alignment: .leading, spacing: 2) {
                                Text(film.title)
                                    .font(.footnote.weight(.semibold))
                                    .foregroundStyle(Ink(0.92))
                                    .lineLimit(2)
                                Text(film.releaseDate?.year ?? " ")
                                    .font(.caption)
                                    .foregroundStyle(Ink(0.5))
                            }
                        }
                        .frame(width: 128)
                        .shelfItem()
                    }
                    .buttonStyle(.plain)
                }
            }
            .scrollTargetLayout()
        }
        .contentMargins(.horizontal, 20, for: .scrollContent)
        .scrollTargetBehavior(.viewAligned)
        .scrollIndicators(.hidden)
        .defaultScrollAnchor(.leading)
    }
}
