import SwiftUI

struct GenreTile: View {
    let genre: Film.Genre

    var body: some View {
        HStack(spacing: 10) {
            Image(systemName: symbol)
                .font(.title3)
                .foregroundStyle(.secondary)
                .frame(width: 28)
            Text(genre.name)
                .font(.headline)
                .lineLimit(1)
                .minimumScaleFactor(0.8)
            Spacer(minLength: 0)
        }
        .padding(.horizontal, 14)
        .frame(height: 60)
        .contentShape(.rect(cornerRadius: 18))
        .glassEffect(.regular.interactive(), in: .rect(cornerRadius: 18))
    }

    private var symbol: String {
        switch genre.id {
        case 28: "flame"
        case 12: "map"
        case 16: "paintbrush"
        case 35: "theatermasks"
        case 80: "exclamationmark.shield"
        case 99: "video"
        case 18: "cloud.rain"
        case 10751: "figure.2.and.child.holdinghands"
        case 14: "sparkles"
        case 36: "building.columns"
        case 27: "eye"
        case 10402: "music.note"
        case 9648: "questionmark.circle"
        case 10749: "heart"
        case 878: "atom"
        case 10770: "tv"
        case 53: "bolt"
        case 10752: "shield"
        case 37: "sun.dust"
        default: "film"
        }
    }
}
