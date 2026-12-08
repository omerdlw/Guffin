import SwiftUI

/// What the Explore tab shows before anyone searches: three shelves and the genre list. Each
/// part loads on its own, so one failing leaves the others on screen.
@Observable
final class BrowseModel {
    private(set) var popular: [FilmSummary] = []
    private(set) var topRated: [FilmSummary] = []
    private(set) var upcoming: [FilmSummary] = []
    private(set) var genres: [Film.Genre] = []
    private(set) var failure: String?

    @ObservationIgnored private let catalog: any FilmCatalog

    init(catalog: any FilmCatalog) {
        self.catalog = catalog
    }

    var isEmpty: Bool { popular.isEmpty && topRated.isEmpty && upcoming.isEmpty && genres.isEmpty }

    func load() async {
        let catalog = catalog
        async let popular = Self.attempt { try await catalog.list(.popular, page: 1).results }
        async let topRated = Self.attempt { try await catalog.list(.topRated, page: 1).results }
        async let upcoming = Self.attempt { try await catalog.list(.upcoming, page: 1).results }
        async let genres = Self.attempt { try await catalog.genres() }
        let results = await (popular, topRated, upcoming, genres)

        // A refresh that fails keeps what is already shown.
        if case .success(let films) = results.0 { self.popular = films }
        if case .success(let films) = results.1 { self.topRated = films }
        if case .success(let films) = results.2 { self.upcoming = films }
        if case .success(let loaded) = results.3 { self.genres = loaded }

        let errors = [results.0.error, results.1.error, results.2.error, results.3.error].compactMap { $0 }
        failure = errors.count == 4 ? errors[0].friendlyMessage : nil
    }

    private nonisolated static func attempt<Value: Sendable>(_ work: @Sendable () async throws -> Value) async -> Result<Value, Error> {
        do { return .success(try await work()) } catch { return .failure(error) }
    }
}

private extension Result {
    var error: Failure? {
        if case .failure(let error) = self { return error }
        return nil
    }
}
