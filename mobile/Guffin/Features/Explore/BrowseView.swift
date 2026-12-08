import SwiftUI

struct BrowseView: View {
    @State private var model: BrowseModel

    init(catalog: any FilmCatalog) {
        self.catalog = catalog
        _model = State(initialValue: BrowseModel(catalog: catalog))
    }

    private let catalog: any FilmCatalog
    private let columns = Array(repeating: GridItem(.flexible(), spacing: 10), count: 2)

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 28) {
                shelf("Popular", model.popular, .popular)
                shelf("Top rated", model.topRated, .topRated)
                shelf("Coming soon", model.upcoming, .upcoming)

                if !model.genres.isEmpty {
                    VStack(alignment: .leading, spacing: 12) {
                        Text("Genres")
                            .font(.title3.bold())
                            .padding(.horizontal)
                        GlassEffectContainer {
                            LazyVGrid(columns: columns, spacing: 10) {
                                ForEach(model.genres) { genre in
                                    NavigationLink(value: genre) {
                                        GenreTile(genre: genre)
                                    }
                                    .buttonStyle(.plain)
                                }
                            }
                        }
                        .padding(.horizontal)
                    }
                }
            }
            .padding(.vertical)
            // Empty content would otherwise shrink the scroll view, and the error overlay with it.
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .scrollDismissesKeyboard(.immediately)
        .overlay {
            if let failure = model.failure, model.isEmpty {
                ContentUnavailableView {
                    Label("Couldn't load films", systemImage: "wifi.exclamationmark")
                } description: {
                    Text(failure)
                } actions: {
                    Button("Try again") { Task { await model.load() } }
                        .buttonStyle(.glass)
                }
            }
        }
        .task { if model.isEmpty { await model.load() } }
        .refreshable { await model.load() }
    }

    @ViewBuilder
    private func shelf(
        _ title: String,
        _ films: [FilmSummary],
        _ list: CatalogList
    ) -> some View {
        if !films.isEmpty {
            VStack(alignment: .leading, spacing: 12) {
                NavigationLink {
                    FilmsView(title: title) { try await catalog.list(list, page: $0) }
                } label: {
                    HStack(spacing: 4) {
                        Text(title).font(.title3.bold())
                        Image(systemName: "chevron.right")
                            .font(.subheadline.bold())
                            .foregroundStyle(.secondary)
                    }
                }
                .buttonStyle(.plain)
                .padding(.horizontal)

                ScrollView(.horizontal) {
                    LazyHStack(spacing: 10) {
                        ForEach(films) { film in
                            NavigationLink(value: film) {
                                Poster(path: film.posterPath)
                                    .frame(width: 112)
                                    .filmZoomSource(film.id)
                            }
                            .buttonStyle(.plain)
                            .shelfItem()
                        }
                    }
                    .scrollTargetLayout()
                }
                .contentMargins(.horizontal, 16, for: .scrollContent)
                .scrollTargetBehavior(.viewAligned)
                .scrollIndicators(.hidden)
                .defaultScrollAnchor(.leading)
            }
        }
    }
}
