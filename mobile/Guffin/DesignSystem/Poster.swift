import SwiftUI

struct Poster: View {
    let path: String?
    var width = "w342"

    var body: some View {
        FillImage(url: TMDB.image(path, width: width))
            .aspectRatio(2 / 3, contentMode: .fit)
            .background(.quaternary)
            .clipShape(.rect(cornerRadius: 10))
    }
}

struct FillImage: View {
    let url: URL?
    var preview: URL?

    var body: some View {
        Color.clear
            .overlay {
                ZStack {
                    if let preview {
                        AsyncImage(url: preview) { image in
                            image.resizable().scaledToFill()
                        } placeholder: {
                            Color.clear
                        }
                    }
                    AsyncImage(url: url, transaction: .init(animation: .easeOut(duration: 0.7))) { phase in
                        if let image = phase.image {
                            image.resizable().scaledToFill()
                                .transition(.blurFade)
                        }
                    }
                }
            }
            .clipped()
    }
}
