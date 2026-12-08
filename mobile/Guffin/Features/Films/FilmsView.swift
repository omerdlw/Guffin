import SwiftUI

struct FilmsView: View {
    let title: String
    @State private var paged: PagedFilms

    private let columns = Array(repeating: GridItem(.flexible(), spacing: 10), count: 3)

    init(title: String, load: @escaping (Int) async throws -> TMDBPage<FilmSummary>) {
        self.title = title
        _paged = State(initialValue: PagedFilms(fetch: load))
    }

    var body: some View {
        ScrollView {
            LazyVGrid(columns: columns, spacing: 10) {
                ForEach(paged.films) { film in
                    NavigationLink(value: film) {
                        Poster(path: film.posterPath)
                            .filmZoomSource(film.id)
                    }
                    .buttonStyle(.plain)
                    .gridItem()
                    .onAppear { Task { await paged.loadMore(whenShowing: film) } }
                }
            }
            .padding(.horizontal)

            if paged.isLoading {
                ProgressView().padding()
            }
        }
        .overlay {
            if let failure = paged.failure, paged.films.isEmpty {
                ContentUnavailableView {
                    Label("Couldn't load films", systemImage: "wifi.exclamationmark")
                } description: {
                    Text(failure)
                } actions: {
                    Button("Try again") { Task { await paged.loadMore() } }
                        .buttonStyle(.glass)
                }
            }
        }
        .navigationTitle(title)
        .task { if paged.films.isEmpty { await paged.loadMore() } }
        .refreshable { await paged.reload() }
    }
}

extension EnvironmentValues {
    @Entry var filmZoom: Namespace.ID?
}

extension View {
    func filmDestinations() -> some View {
        modifier(FilmDestinations())
    }

    func filmZoomSource(_ id: Int) -> some View {
        modifier(FilmZoomSource(id: id))
    }
}

private struct FilmDestinations: ViewModifier {
    @Environment(\.services) private var services
    @Namespace private var zoom

    func body(content: Content) -> some View {
        content
            .environment(\.filmZoom, zoom)
            .navigationDestination(for: FilmSummary.self) { film in
                FilmView(summary: film)
                    .navigationTransition(.zoom(sourceID: film.id, in: zoom))
                    .environment(\.filmZoom, zoom)
            }
            .navigationDestination(for: PersonRoute.self) { person in
                PersonView(route: person)
                    .environment(\.filmZoom, zoom)
            }
            .navigationDestination(for: Film.Genre.self) { genre in
                FilmsView(title: genre.name) { try await services.catalog.discover(genre: genre.id, page: $0) }
                    .environment(\.filmZoom, zoom)
            }
    }
}

private struct FilmZoomSource: ViewModifier {
    @Environment(\.filmZoom) private var zoom
    let id: Int

    func body(content: Content) -> some View {
        if let zoom {
            content.matchedTransitionSource(id: id, in: zoom)
        } else {
            content
        }
    }
}
