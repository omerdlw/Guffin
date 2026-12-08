import Foundation
import Testing
import os
@testable import Guffin

/// Answers requests from a table of "METHOD /path" routes and remembers what was asked.
final class RoutedTransport: HTTPTransport, Sendable {
    private let routes: [String: (status: Int, body: String)]
    private let log = OSAllocatedUnfairLock<[String]>(initialState: [])

    init(_ routes: [String: (status: Int, body: String)]) {
        self.routes = routes
    }

    var requests: [String] { log.withLock { $0 } }

    func data(for request: URLRequest) async throws -> (Data, URLResponse) {
        let key = "\(request.httpMethod ?? "GET") \(request.url?.path ?? "")"
        log.withLock { $0.append(key) }
        let route = routes[key] ?? (404, #"{"error":"not found"}"#)
        let response = HTTPURLResponse(url: request.url!, statusCode: route.status, httpVersion: nil, headerFields: nil)!
        return (Data(route.body.utf8), response)
    }
}

private func summary(id: Int = 1, release: String? = "2000-01-01") -> FilmSummary {
    FilmSummary(id: id, title: "T\(id)", posterPath: nil, backdropPath: nil, releaseDate: release)
}

private func page(_ number: Int, of total: Int, ids: [Int]) -> TMDBPage<FilmSummary> {
    TMDBPage(page: number, totalPages: total, results: ids.map { summary(id: $0) })
}

// MARK: PagedFilms

@MainActor
struct PagedFilmsTests {
    @Test func appendsPagesWithoutDuplicatesAndStopsAtTheEnd() async {
        let paged = PagedFilms { number in
            number == 1 ? page(1, of: 2, ids: [1, 2]) : page(2, of: 2, ids: [2, 3])
        }
        await paged.loadMore()
        await paged.loadMore()
        await paged.loadMore()
        #expect(paged.films.map(\.id) == [1, 2, 3])
        #expect(paged.reachedEnd)
    }

    @Test func failureIsReportedAndRetryPicksUpTheSamePage() async {
        let attempts = OSAllocatedUnfairLock(initialState: 0)
        let paged = PagedFilms { number in
            let attempt = attempts.withLock { count -> Int in count += 1; return count }
            if attempt == 1 { throw URLError(.notConnectedToInternet) }
            return page(number, of: 1, ids: [7])
        }
        await paged.loadMore()
        #expect(paged.failure != nil)
        #expect(paged.films.isEmpty)
        await paged.loadMore()
        #expect(paged.failure == nil)
        #expect(paged.films.map(\.id) == [7])
    }

    @Test func cancellationIsNotAFailure() async {
        let paged = PagedFilms { _ in throw CancellationError() }
        await paged.loadMore()
        #expect(paged.failure == nil)
    }

    @Test func reloadStartsOver() async {
        let paged = PagedFilms { number in page(number, of: 3, ids: [number]) }
        await paged.loadMore()
        await paged.loadMore()
        await paged.reload()
        #expect(paged.films.map(\.id) == [1])
    }

    @Test func onlyTheLastRowTriggersTheNextPage() async {
        let paged = PagedFilms { number in page(number, of: 3, ids: [number * 10, number * 10 + 1]) }
        await paged.loadMore()
        await paged.loadMore(whenShowing: paged.films[0])
        #expect(paged.films.count == 2)
        await paged.loadMore(whenShowing: paged.films[1])
        #expect(paged.films.count == 4)
    }
}

// MARK: FilmModel

@MainActor
struct FilmModelTests {
    private static let stats = #"{"watchedCount":3,"likedCount":1,"watchlistCount":0,"reviewsCount":0,"listedCount":0}"#
    private static let film = #"{"id":1,"title":"T1","genres":[]}"#
    private static func log(watchlist: Bool) -> String {
        #"{"watched":false,"watchlist":\#(watchlist),"liked":false,"diaryCount":0}"#
    }

    private func model(
        _ routes: [String: (status: Int, body: String)],
        release: String? = "2000-01-01",
        signedIn: Bool = true
    ) -> (FilmModel, RoutedTransport) {
        let transport = RoutedTransport(routes)
        let tokens = TokenBox()
        tokens.value = signedIn ? "token" : nil
        let client = APIClient(baseURL: URL(string: "https://api.test")!, tokens: tokens, transport: transport)
        let model = FilmModel(summary: summary(release: release), services: Services(client: client), isSignedIn: { signedIn })
        return (model, transport)
    }

    private var happyRoutes: [String: (status: Int, body: String)] {
        [
            "GET /tmdb/films/1": (200, Self.film),
            "GET /films/1/stats": (200, Self.stats),
            "GET /films/1/ratings": (200, #"[{"source":"imdb","value":"7.5"}]"#),
            "GET /films/1/reviews": (200, #"{"total":0,"reviews":[]}"#),
            "GET /films/1/lists": (200, "[]"),
        ]
    }

    @Test func loadPublishesTheFilmStatsAndRatings() async {
        let (model, _) = model(happyRoutes)
        var announced: Int?
        await model.load { announced = $0.id }
        #expect(announced == 1)
        #expect(model.film?.title == "T1")
        #expect(model.stats?.watchedCount == 3)
        #expect(model.ratings.map(\.source) == ["imdb"])
        #expect(model.failure == nil)
    }

    @Test func unreleasedFilmsNeverAskForOutsideRatings() async {
        let (model, transport) = model(happyRoutes, release: "2999-01-01")
        await model.load { _ in }
        #expect(!transport.requests.contains("GET /films/1/ratings"))
        #expect(model.ratings.isEmpty)
    }

    @Test func aFilmThatFailsToLoadReportsWhyAndNeverAnnounces() async {
        var routes = happyRoutes
        routes["GET /tmdb/films/1"] = (500, #"{"error":"internal error"}"#)
        let (model, _) = model(routes)
        var announced = false
        await model.load { _ in announced = true }
        #expect(!announced)
        #expect(model.film == nil)
        #expect(model.failure == "Internal error.")
    }

    @Test func watchlistTakesTheServersAnswer() async {
        var routes = happyRoutes
        routes["PUT /films/1/watchlist"] = (200, Self.log(watchlist: true))
        let (model, _) = model(routes)
        await model.toggleWatchlist()
        #expect(model.log?.watchlist == true)
        #expect(model.actionFailure == nil)
        #expect(!model.busy)
    }

    @Test func watchlistRollsBackWhenTheServerRefuses() async {
        var routes = happyRoutes
        routes["PUT /films/1/watchlist"] = (500, #"{"error":"internal error"}"#)
        let (model, _) = model(routes)
        await model.loadMine()
        await model.toggleWatchlist()
        #expect(model.log?.watchlist != true)
        #expect(model.actionFailure != nil)
    }

    @Test func signedOutViewersCannotChangeTheirLibrary() async {
        let (model, transport) = model(happyRoutes, signedIn: false)
        await model.toggleWatchlist()
        await model.removeFromWatched()
        await model.loadMine()
        #expect(model.log == nil)
        #expect(transport.requests.isEmpty)
    }
}

// MARK: PersonPresentation

@MainActor
struct PersonPresentationTests {
    private func person(_ json: String) throws -> PersonPresentation {
        let decoder = JSONDecoder()
        decoder.keyDecodingStrategy = .convertFromSnakeCase
        return PersonPresentation(try decoder.decode(PersonDetails.self, from: Data(json.utf8)))
    }

    private static let json = """
    {"id":1,"name":"N","biography":"First.\\n\\n  Second.  \\n","birthday":"1950-05-01","deathday":"2020-01-01",
     "place_of_birth":"Rome","known_for_department":"Directing",
     "movie_credits":{
       "cast":[{"id":10,"title":"Old","release_date":"1999-03-01","character":"A","poster_path":"/o.jpg","vote_count":900,"vote_average":8},
               {"id":11,"title":"Next","release_date":"","character":"B","poster_path":"/n.jpg","vote_count":900,"vote_average":7},
               {"id":10,"title":"Old","release_date":"1999-03-01","character":"C","poster_path":"/o.jpg","vote_count":900,"vote_average":8}],
       "crew":[{"id":12,"title":"Made","release_date":"2010-06-01","job":"Director","poster_path":"/m.jpg","vote_count":900,"vote_average":8}]}}
    """

    @Test func filmsAreGroupedNewestYearFirstWithUnreleasedAhead() throws {
        let person = try person(Self.json)
        #expect(person.actingByYear.map(\.year) == ["Upcoming", "1999"])
    }

    @Test func aFilmCreditedTwiceBecomesOneRowWithBothCharacters() throws {
        let person = try person(Self.json)
        let old = try #require(person.acting.first { $0.id == 10 })
        #expect(old.detail == "A, C")
        #expect(person.acting.count == 2)
    }

    @Test func subtitleSummarisesRoleLifespanAndCredits() throws {
        #expect(try person(Self.json).subtitle == "Director · 1950–2020 · 3 credits")
    }

    @Test func biographyIsSplitIntoTrimmedParagraphs() throws {
        #expect(try person(Self.json).paragraphs == ["First.", "Second."])
    }

    @Test func factsListBirthDeathAndPlace() throws {
        let labels = try person(Self.json).facts.map(\.label)
        #expect(labels == ["Born", "Died", "Birthplace"])
    }
}
