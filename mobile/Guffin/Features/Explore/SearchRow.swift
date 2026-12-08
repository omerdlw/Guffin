import SwiftUI

struct SearchRow: View {
    let film: FilmSummary

    var body: some View {
        HStack(spacing: 14) {
            Poster(path: film.posterPath, width: "w154")
                .frame(width: 52)
                .filmZoomSource(film.id)
            VStack(alignment: .leading, spacing: 4) {
                Text(film.title)
                    .font(.headline)
                    .lineLimit(2)
                if let year = film.releaseDate?.year, !year.isEmpty {
                    Text(year)
                        .font(.subheadline)
                        .foregroundStyle(.secondary)
                }
            }
        }
        .padding(.vertical, 2)
    }
}
