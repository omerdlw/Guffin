import Foundation

nonisolated enum ReviewSort: String, Sendable {
    case popular
    case recent
}

/// What the Guffin community says about a film. Works signed out; signed in, it also respects
/// what the viewer is allowed to see.
nonisolated protocol CommunityService: Sendable {
    func stats(film: Int) async throws -> FilmStats
    func ratings(film: Int, release: String?) async throws -> [OutsideRating]
    func reviews(film: Int, sort: ReviewSort, limit: Int) async throws -> ReviewsPage
    func popularLists(film: Int) async throws -> [PopularList]
}

nonisolated struct APICommunityService: CommunityService {
    let client: APIClient

    func stats(film: Int) async throws -> FilmStats {
        try await client.send(Endpoint(path: "films/\(film)/stats"))
    }

    func ratings(film: Int, release: String?) async throws -> [OutsideRating] {
        let query = release.map { [URLQueryItem(name: "release", value: $0)] } ?? []
        return try await client.send(Endpoint(path: "films/\(film)/ratings", query: query))
    }

    func reviews(film: Int, sort: ReviewSort, limit: Int) async throws -> ReviewsPage {
        try await client.send(Endpoint(
            path: "films/\(film)/reviews",
            query: [URLQueryItem(name: "sort", value: sort.rawValue), URLQueryItem(name: "limit", value: String(limit))],
            auth: .optional
        ))
    }

    func popularLists(film: Int) async throws -> [PopularList] {
        try await client.send(Endpoint(path: "films/\(film)/lists", auth: .optional))
    }
}
