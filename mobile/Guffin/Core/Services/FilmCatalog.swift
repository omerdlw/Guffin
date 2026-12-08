import Foundation

nonisolated enum CatalogList: String, Sendable {
    case trending
    case popular
    case topRated = "top-rated"
    case upcoming
}

/// Film and person data. The Guffin API fronts TMDB, so the TMDB token never ships in the app.
nonisolated protocol FilmCatalog: Sendable {
    func list(_ kind: CatalogList, page: Int) async throws -> TMDBPage<FilmSummary>
    func discover(genre: Int, page: Int) async throws -> TMDBPage<FilmSummary>
    func search(_ query: String, year: Int?, page: Int) async throws -> TMDBPage<FilmSummary>
    func genres() async throws -> [Film.Genre]
    func film(id: Int) async throws -> Film
    func person(id: Int) async throws -> PersonDetails
    func credits(person: Int) async throws -> PersonCredits
    func collection(id: Int) async throws -> FilmCollection
}

nonisolated struct APIFilmCatalog: FilmCatalog {
    let client: APIClient

    func list(_ kind: CatalogList, page: Int) async throws -> TMDBPage<FilmSummary> {
        try await client.send(Endpoint(path: "tmdb/lists/\(kind.rawValue)", query: [Self.page(page)]))
    }

    func discover(genre: Int, page: Int) async throws -> TMDBPage<FilmSummary> {
        try await client.send(Endpoint(
            path: "tmdb/discover",
            query: [URLQueryItem(name: "genre", value: String(genre)), Self.page(page)]
        ))
    }

    func search(_ query: String, year: Int?, page: Int) async throws -> TMDBPage<FilmSummary> {
        var items = [URLQueryItem(name: "query", value: query), Self.page(page)]
        if let year { items.append(URLQueryItem(name: "year", value: String(year))) }
        return try await client.send(Endpoint(path: "tmdb/search", query: items))
    }

    func genres() async throws -> [Film.Genre] {
        struct Genres: Decodable, Sendable { let genres: [Film.Genre] }
        let response: Genres = try await client.send(Endpoint(path: "tmdb/genres"))
        return response.genres
    }

    func film(id: Int) async throws -> Film {
        try await client.send(Endpoint(path: "tmdb/films/\(id)"))
    }

    func person(id: Int) async throws -> PersonDetails {
        try await client.send(Endpoint(path: "tmdb/people/\(id)"))
    }

    func credits(person: Int) async throws -> PersonCredits {
        try await client.send(Endpoint(path: "tmdb/people/\(person)/credits"))
    }

    func collection(id: Int) async throws -> FilmCollection {
        try await client.send(Endpoint(path: "tmdb/collections/\(id)"))
    }

    private static func page(_ number: Int) -> URLQueryItem {
        URLQueryItem(name: "page", value: String(number))
    }
}

/// Where TMDB serves artwork from. Images are public CDN files, so they don't go through the API.
enum TMDB {
    static func image(_ path: String?, width: String) -> URL? {
        guard let path else { return nil }
        return URL(string: "https://image.tmdb.org/t/p/\(width)\(path)")
    }
}
