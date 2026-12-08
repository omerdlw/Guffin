import SwiftUI

struct GalleryBlock: View {
    enum Kind: String, CaseIterable, Identifiable {
        case backdrops = "Backdrops"
        case posters = "Posters"
        var id: String { rawValue }
    }

    let film: FilmPresentation
    let namespace: Namespace.ID
    let setBackdrop: (String) -> Void
    let open: (GalleryViewer.Selection) -> Void
    @State private var kind: Kind = .backdrops

    private var pictures: [Film.Picture] {
        kind == .backdrops ? film.backdropGallery : film.posterGallery
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            HStack(alignment: .center) {
                SectionHeading(title: "Gallery", note: "\(pictures.count)")
                    .padding(.trailing, -20)
                    .contentTransition(.numericText())
                if !film.posterGallery.isEmpty && !film.backdropGallery.isEmpty {
                    Picker("Kind", selection: $kind.animation(Motion.swap)) {
                        ForEach(Kind.allCases) { Text($0.rawValue).tag($0) }
                    }
                    .pickerStyle(.segmented)
                    .fixedSize()
                    .padding(.leading, 12)
                    .padding(.trailing, 20)
                }
            }

            ScrollView(.horizontal) {
                LazyHStack(spacing: 10) {
                    ForEach(pictures) { picture in
                        Button { open(.init(pictures: pictures, start: picture)) } label: {
                            FillImage(url: TMDB.image(picture.filePath, width: kind == .backdrops ? "w780" : "w342"))
                                .background(Ink(0.06))
                                .aspectRatio(kind == .backdrops ? 16 / 9 : 2 / 3, contentMode: .fit)
                                .containerRelativeFrame(.horizontal) { width, _ in kind == .backdrops ? width * 0.86 : width * 0.4 }
                                .clipShape(.rect(cornerRadius: 20))
                                .matchedTransitionSource(id: picture.id, in: namespace)
                                .shelfItem()
                        }
                        .buttonStyle(.plain)
                        .contextMenu {
                            if kind == .backdrops {
                                Button("Use as Backdrop", systemImage: "photo.on.rectangle.angled") { setBackdrop(picture.filePath) }
                            }
                        }
                    }
                }
                .scrollTargetLayout()
            }
            .id(kind)
            .transition(.blurFade)
            .contentMargins(.horizontal, 20, for: .scrollContent)
            .scrollTargetBehavior(.viewAligned)
            .scrollIndicators(.hidden)
            .defaultScrollAnchor(.leading)
        }
    }
}

struct GalleryViewer: View {
    struct Selection: Identifiable {
        let pictures: [Film.Picture]
        let start: Film.Picture
        var id: String { start.id }
    }

    let selection: Selection
    @State private var current: String
    @Environment(\.dismiss) private var dismiss

    init(selection: Selection) {
        self.selection = selection
        _current = State(initialValue: selection.start.id)
    }

    var body: some View {
        TabView(selection: $current) {
            ForEach(selection.pictures) { picture in
                AsyncImage(url: TMDB.image(picture.filePath, width: "original")) { image in
                    image.resizable().scaledToFit()
                } placeholder: {
                    AsyncImage(url: TMDB.image(picture.filePath, width: "w780")) { image in
                        image.resizable().scaledToFit()
                    } placeholder: {
                        ProgressView()
                    }
                }
                .tag(picture.id)
            }
        }
        .tabViewStyle(.page(indexDisplayMode: .never))
        .background(.black)
        .ignoresSafeArea()
        .overlay(alignment: .topTrailing) {
            Button { dismiss() } label: {
                Image(systemName: "xmark")
                    .font(.headline)
                    .frame(width: 44, height: 44)
            }
            .buttonStyle(.glass)
            .buttonBorderShape(.circle)
            .padding()
        }
        .overlay(alignment: .bottom) {
            if let index = selection.pictures.firstIndex(where: { $0.id == current }) {
                Text("\(index + 1) / \(selection.pictures.count)")
                    .font(.footnote.weight(.semibold).monospacedDigit())
                    .padding(.horizontal, 14)
                    .padding(.vertical, 8)
                    .glassEffect(in: .capsule)
                    .padding(.bottom, 24)
            }
        }
        .statusBarHidden()
    }
}
