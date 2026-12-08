import Foundation
import Testing
@testable import Guffin

// MARK: Networking

struct StubTransport: HTTPTransport {
    let status: Int
    let body: Data

    init(status: Int = 200, body: String = "{}") {
        self.status = status
        self.body = Data(body.utf8)
    }

    func data(for request: URLRequest) async throws -> (Data, URLResponse) {
        let response = HTTPURLResponse(url: request.url!, statusCode: status, httpVersion: nil, headerFields: nil)!
        return (body, response)
    }
}

struct APIClientTests {
    private func client(token: String? = nil, transport: StubTransport = StubTransport()) -> APIClient {
        let tokens = TokenBox()
        tokens.value = token
        return APIClient(baseURL: URL(string: "https://api.test")!, tokens: tokens, transport: transport)
    }

    @Test func requiredAuthAttachesTheSessionToken() throws {
        let request = try client(token: "abc").request(for: Endpoint<Empty>(path: "me", auth: .required))
        #expect(request.value(forHTTPHeaderField: "Authorization") == "Bearer abc")
    }

    @Test func requiredAuthFailsBeforeAnyRequestWhenSignedOut() {
        #expect(throws: APIError.self) {
            try client().request(for: Endpoint<Empty>(path: "me", auth: .required))
        }
    }

    @Test func optionalAuthStaysAnonymousWhenSignedOut() throws {
        let request = try client().request(for: Endpoint<Empty>(path: "films/1/lists", auth: .optional))
        #expect(request.value(forHTTPHeaderField: "Authorization") == nil)
    }

    @Test func noneNeverSendsTheToken() throws {
        let request = try client(token: "abc").request(for: Endpoint<Empty>(path: "tmdb/genres"))
        #expect(request.value(forHTTPHeaderField: "Authorization") == nil)
    }

    @Test func explicitBearerWinsOverTheSessionToken() throws {
        let request = try client(token: "old").request(for: Endpoint<Empty>(path: "me", auth: .bearer("new")))
        #expect(request.value(forHTTPHeaderField: "Authorization") == "Bearer new")
    }

    @Test func queryKeepsPlusSignsAndSpaces() throws {
        let endpoint = Endpoint<Empty>(path: "tmdb/search", query: [URLQueryItem(name: "query", value: "c++ a")])
        let query = try #require(try client().request(for: endpoint).url?.query)
        #expect(query == "query=c%2B%2B%20a")
    }

    @Test func bodyIsSentAsJSON() throws {
        let endpoint = Endpoint<Empty>(path: "x", method: .post, body: ["active": true])
        let request = try client().request(for: endpoint)
        #expect(request.httpMethod == "POST")
        #expect(request.value(forHTTPHeaderField: "Content-Type") == "application/json")
        #expect(request.httpBody == Data(#"{"active":true}"#.utf8))
    }

    @Test func decodesSnakeCaseKeys() async throws {
        struct Sample: Decodable, Sendable { let posterPath: String }
        let transport = StubTransport(body: #"{"poster_path":"/a.jpg"}"#)
        let sample: Sample = try await client(transport: transport).send(Endpoint(path: "x"))
        #expect(sample.posterPath == "/a.jpg")
    }

    @Test func errorStatusCarriesTheServerMessage() async {
        let transport = StubTransport(status: 400, body: #"{"error":"invalid code"}"#)
        await #expect(throws: APIError.self) {
            let _: Empty = try await client(transport: transport).send(Endpoint(path: "x"))
        }
        let error = APIError(status: 400, message: "invalid code")
        #expect(error.errorDescription == "That code isn't right.")
    }

    @Test func unknownServerMessagesAreSentenceCased() {
        #expect(APIError(status: 500, message: "internal error").errorDescription == "Internal error.")
    }

    @Test func successWithoutABodyDecodesAsEmpty() async throws {
        let transport = StubTransport(status: 204, body: "")
        let _: Empty = try await client(transport: transport).send(Endpoint(path: "x"))
    }
}

// MARK: Pure logic

@MainActor
struct Base64URLTests {
    @Test func roundTripsBytesThatUseUnsafeCharacters() throws {
        let data = Data([0xFB, 0xFF, 0xBE, 0x3E, 0x3F, 0x00])
        let encoded = Base64URL.encode(data)
        #expect(!encoded.contains("+") && !encoded.contains("/") && !encoded.contains("="))
        #expect(try Base64URL.decode(encoded) == data)
    }

    @Test func rejectsGarbage() {
        #expect(throws: URLError.self) { try Base64URL.decode("%%%") }
    }
}

@MainActor
struct DayTests {
    @Test func stringAndDateRoundTrip() throws {
        let date = try #require("2024-03-09".day)
        #expect(date.day == "2024-03-09")
    }

    @Test func malformedDaysAreNil() {
        #expect("2024-03".day == nil)
        #expect("".day == nil)
    }
}

@MainActor
struct RankCareerTests {
    private func film(_ id: Int, votes: Int, average: Double, poster: String? = "/p.jpg") -> CareerFilm {
        CareerFilm(
            id: id, title: "F\(id)", posterPath: poster, backdropPath: nil, releaseDate: nil,
            voteAverage: average, voteCount: votes, order: nil, job: nil, character: nil
        )
    }

    @Test func dropsFilmsBelowTheVoteFloorAndWithoutPosters() {
        let ranked = rankCareer([
            film(1, votes: 5000, average: 8),
            film(2, votes: 3, average: 10),
            film(3, votes: 5000, average: 9, poster: nil),
        ], excluding: [])
        #expect(ranked.map(\.id) == [1])
    }

    @Test func excludesFilmsAlreadyShown() {
        let ranked = rankCareer([film(1, votes: 1000, average: 8), film(2, votes: 1000, average: 7)], excluding: [1])
        #expect(ranked.map(\.id) == [2])
    }

    @Test func fewVotesCannotOutrankAClassic() {
        let ranked = rankCareer([
            film(1, votes: 60, average: 9.5),
            film(2, votes: 20000, average: 8.0),
        ], excluding: [])
        #expect(ranked.first?.id == 2)
    }

    @Test func respectsTheLimit() {
        let films = (1...20).map { film($0, votes: 1000, average: 7) }
        #expect(rankCareer(films, excluding: [], limit: 5).count == 5)
    }
}

// MARK: Error messages

struct FriendlyMessageTests {
    @Test func offlineAndUnreachableErrorsGetPlainSentences() {
        #expect(URLError(.notConnectedToInternet).friendlyMessage.hasPrefix("You're offline"))
        #expect(URLError(.cannotConnectToHost).friendlyMessage.hasPrefix("Guffin can't be reached"))
    }

    @Test func apiErrorsKeepTheirOwnWording() {
        #expect(APIError(status: 400, message: "invalid email").friendlyMessage == "Enter a valid email address.")
    }
}

// MARK: Release dates

@MainActor
struct ReleaseTests {
    private func summary(_ release: String?) -> FilmSummary {
        FilmSummary(id: 1, title: "T", posterPath: nil, backdropPath: nil, releaseDate: release)
    }

    @Test func filmsWithoutADateCountAsReleased() {
        #expect(summary(nil).isReleased())
        #expect(summary("").isReleased())
    }

    @Test func pastAndFutureDates() {
        let now = Date(timeIntervalSince1970: 1_700_000_000)
        #expect(summary("2000-01-01").isReleased(asOf: now))
        #expect(!summary("2999-01-01").isReleased(asOf: now))
    }
}
