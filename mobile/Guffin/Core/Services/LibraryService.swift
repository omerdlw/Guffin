import Foundation

/// The signed-in member's own diary, watchlist and lists. Every call needs a session.
nonisolated protocol LibraryService: Sendable {
    func log(film: Int) async throws -> FilmLog
    func setWatchlist(film: Int, active: Bool) async throws -> FilmLog
    func save(film: Int, entry: LogEntry) async throws -> FilmLog
    func remove(film: Int) async throws -> FilmLog
    func lists(film: Int) async throws -> [MyList]
    func setList(_ list: String, film: Int, active: Bool) async throws -> MyList
    func createList(title: String, isPrivate: Bool, film: Int) async throws -> MyList
}

nonisolated struct APILibraryService: LibraryService {
    let client: APIClient

    func log(film: Int) async throws -> FilmLog {
        try await client.send(Endpoint(path: "films/\(film)/log", auth: .required))
    }

    func setWatchlist(film: Int, active: Bool) async throws -> FilmLog {
        try await client.send(Endpoint(path: "films/\(film)/watchlist", method: .put, body: ["active": active], auth: .required))
    }

    func save(film: Int, entry: LogEntry) async throws -> FilmLog {
        try await client.send(Endpoint(path: "films/\(film)/log", method: .post, body: entry, auth: .required))
    }

    func remove(film: Int) async throws -> FilmLog {
        try await client.send(Endpoint(path: "films/\(film)/log", method: .delete, auth: .required))
    }

    func lists(film: Int) async throws -> [MyList] {
        try await client.send(Endpoint(path: "films/\(film)/my-lists", auth: .required))
    }

    func setList(_ list: String, film: Int, active: Bool) async throws -> MyList {
        try await client.send(Endpoint(path: "films/\(film)/my-lists/\(list)", method: .put, body: ["active": active], auth: .required))
    }

    func createList(title: String, isPrivate: Bool, film: Int) async throws -> MyList {
        struct Body: Encodable, Sendable {
            let title: String
            let isPrivate: Bool
        }
        return try await client.send(Endpoint(
            path: "films/\(film)/my-lists",
            method: .post,
            body: Body(title: title, isPrivate: isPrivate),
            auth: .required
        ))
    }
}
