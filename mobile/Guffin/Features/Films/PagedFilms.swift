import Foundation

/// A growing list of films fetched a page at a time, shared by every screen that scrolls TMDB
/// results. Pages that repeat a film are folded in without duplicates.
@Observable
final class PagedFilms {
    private(set) var films: [FilmSummary] = []
    private(set) var isLoading = false
    private(set) var reachedEnd = false
    private(set) var failure: String?

    @ObservationIgnored private var nextPage = 1
    @ObservationIgnored private var seen: Set<Int> = []
    @ObservationIgnored private let fetch: (Int) async throws -> TMDBPage<FilmSummary>

    init(fetch: @escaping (Int) async throws -> TMDBPage<FilmSummary>) {
        self.fetch = fetch
    }

    func loadMore() async {
        guard !isLoading, !reachedEnd else { return }
        isLoading = true
        defer { isLoading = false }
        do {
            let page = try await fetch(nextPage)
            films += page.results.filter { seen.insert($0.id).inserted }
            nextPage = page.page + 1
            reachedEnd = page.page >= page.totalPages
            failure = nil
        } catch is CancellationError {
        } catch let error as URLError where error.code == .cancelled {
        } catch {
            failure = error.friendlyMessage
        }
    }

    /// Call as rows appear; fetches the next page once the last film scrolls into view.
    func loadMore(whenShowing film: FilmSummary) async {
        guard film.id == films.last?.id else { return }
        await loadMore()
    }

    func reload() async {
        films = []
        seen = []
        nextPage = 1
        reachedEnd = false
        failure = nil
        await loadMore()
    }
}
