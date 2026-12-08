import Foundation
import Testing
import os
@testable import Guffin

private final class MemoryStore: CredentialStore, Sendable {
    private let value: OSAllocatedUnfairLock<String?>
    init(_ initial: String? = nil) { value = OSAllocatedUnfairLock(initialState: initial) }
    func read() -> String? { value.withLock { $0 } }
    func write(_ new: String?) { value.withLock { $0 = new } }
}

private let meJSON = #"{"id":"u1","email":"a@b.c","name":"Ada","username":null,"display_name":null,"avatar_url":null,"passkeys":0}"#

@MainActor
private func makeSession(store: MemoryStore, routes: [String: (status: Int, body: String)]) -> (Session, TokenBox) {
    let tokens = TokenBox()
    let client = APIClient(baseURL: URL(string: "https://api.test")!, tokens: tokens, transport: RoutedTransport(routes))
    return (Session(client: client, tokens: tokens, store: store), tokens)
}

@MainActor
struct SessionTests {
    @Test func restoreSignsInWithTheSavedToken() async {
        let store = MemoryStore("saved")
        let (session, tokens) = makeSession(store: store, routes: ["GET /me": (200, meJSON)])
        await session.restore()
        #expect(session.signedIn)
        #expect(session.token == "saved")
        #expect(tokens.value == "saved")
        #expect(!session.restoring)
    }

    @Test func restoreWithoutATokenStaysSignedOut() async {
        let (session, _) = makeSession(store: MemoryStore(), routes: [:])
        await session.restore()
        #expect(!session.signedIn)
        #expect(!session.restoring)
    }

    @Test func anExpiredTokenIsForgotten() async {
        let store = MemoryStore("old")
        let (session, tokens) = makeSession(store: store, routes: ["GET /me": (401, #"{"error":"unauthorized"}"#)])
        await session.restore()
        #expect(session.token == nil)
        #expect(tokens.value == nil)
        #expect(store.read() == nil)
    }

    @Test func aServerHiccupKeepsTheToken() async {
        let store = MemoryStore("keep")
        let (session, _) = makeSession(store: store, routes: ["GET /me": (500, #"{"error":"boom"}"#)])
        await session.restore()
        #expect(session.token == "keep")
        #expect(store.read() == "keep")
        #expect(!session.signedIn)
    }

    @Test func verifyingACodeStoresTheSession() async throws {
        let store = MemoryStore()
        let body = #"{"token":"fresh","user":\#(meJSON)}"#
        let (session, tokens) = makeSession(store: store, routes: ["POST /auth/email/verify": (200, body)])
        try await session.verify(email: "a@b.c", code: "123456")
        #expect(session.me?.title == "Ada")
        #expect(tokens.value == "fresh")
        #expect(store.read() == "fresh")
    }

    @Test func signOutClearsEverythingEvenWhenTheServerIsUnreachable() async {
        let store = MemoryStore("t")
        let (session, tokens) = makeSession(store: store, routes: ["GET /me": (200, meJSON)])
        await session.restore()
        await session.signOut()
        #expect(!session.signedIn)
        #expect(tokens.value == nil)
        #expect(store.read() == nil)
    }
}

@MainActor
struct BrowseModelTests {
    private func model(_ routes: [String: (status: Int, body: String)]) -> BrowseModel {
        let client = APIClient(baseURL: URL(string: "https://api.test")!, tokens: TokenBox(), transport: RoutedTransport(routes))
        return BrowseModel(catalog: APIFilmCatalog(client: client))
    }

    private let page = #"{"page":1,"total_pages":1,"results":[{"id":1,"title":"A","poster_path":null,"backdrop_path":null,"release_date":"2000-01-01"}]}"#

    @Test func oneFailingPartDoesNotHideTheOthers() async {
        let browse = model([
            "GET /tmdb/lists/popular": (200, page),
            "GET /tmdb/lists/top-rated": (500, #"{"error":"x"}"#),
            "GET /tmdb/genres": (200, #"{"genres":[{"id":28,"name":"Action"}]}"#),
        ])
        await browse.load()
        #expect(browse.popular.count == 1)
        #expect(browse.topRated.isEmpty)
        #expect(browse.genres.count == 1)
        #expect(browse.failure == nil)
    }

    @Test func failureIsReportedOnlyWhenEverythingFails() async {
        let browse = model([:])
        await browse.load()
        #expect(browse.isEmpty)
        #expect(browse.failure != nil)
    }
}

@MainActor
struct RecentSearchesTests {
    private func defaults() -> UserDefaults {
        let suite = "test.\(UUID().uuidString)"
        return UserDefaults(suiteName: suite)!
    }

    @Test func newestFirstWithoutCaseInsensitiveDuplicates() {
        let recents = RecentSearches(defaults: defaults())
        recents.remember("alien")
        recents.remember("heat")
        recents.remember("  ALIEN ")
        #expect(recents.terms == ["ALIEN", "heat"])
    }

    @Test func keepsOnlyTheLatestEightAndIgnoresBlanks() {
        let recents = RecentSearches(defaults: defaults())
        for index in 1...10 { recents.remember("t\(index)") }
        recents.remember("   ")
        #expect(recents.terms.count == 8)
        #expect(recents.terms.first == "t10")
    }

    @Test func survivesRelaunchAndCanBeCleared() {
        let store = defaults()
        RecentSearches(defaults: store).remember("zodiac")
        let again = RecentSearches(defaults: store)
        #expect(again.terms == ["zodiac"])
        again.clear()
        #expect(RecentSearches(defaults: store).terms.isEmpty)
    }
}

struct SignInInputTests {
    @Test func emailIsTrimmedAndLowercased() {
        #expect(SignInInput.email("  Ada@Example.COM \n") == "ada@example.com")
    }

    @Test func codeKeepsOnlyTheFirstSixDigits() {
        #expect(SignInInput.code("12a3-45 6789") == "123456")
        #expect(SignInInput.code("abc") == "")
        #expect(SignInInput.isComplete(code: "123456"))
        #expect(!SignInInput.isComplete(code: "12345"))
    }
}

private struct StubPasskeys: PasskeyAuthenticator {
    func assert(relyingParty: String, challenge: Data) async throws -> PasskeyAssertion {
        PasskeyAssertion(credentialID: Data([1]), authenticatorData: Data([2]), clientDataJSON: Data([3]), signature: Data([4]))
    }

    func register(relyingParty: String, challenge: Data, name: String, userID: Data) async throws -> PasskeyRegistration {
        PasskeyRegistration(credentialID: Data([1]), attestationObject: Data([2]), clientDataJSON: Data([3]))
    }
}

@MainActor
struct OAuthCallbackTests {
    @Test func aTokenMeansSignedIn() {
        #expect(OAuthCallback(url: URL(string: "guffin://auth?token=abc")!) == .token("abc"))
    }

    @Test func cancellingIsNotAnError() {
        #expect(OAuthCallback(url: URL(string: "guffin://auth?error=cancelled")!) == .cancelled)
    }

    @Test func providerErrorsReadAsFailed() {
        #expect(OAuthCallback(url: URL(string: "guffin://auth?error=provider")!) == .failed("failed"))
        #expect(OAuthCallback(url: URL(string: "guffin://auth?error=denied")!) == .failed("denied"))
        #expect(OAuthCallback(url: URL(string: "guffin://auth")!) == .failed("failed"))
    }
}

@MainActor
struct SessionFlowTests {
    private func session(routes: [String: (status: Int, body: String)], store: MemoryStore = MemoryStore()) -> Session {
        let tokens = TokenBox()
        let client = APIClient(baseURL: URL(string: "https://api.test")!, tokens: tokens, transport: RoutedTransport(routes))
        return Session(client: client, tokens: tokens, store: store, passkeys: StubPasskeys())
    }

    private let challenge = #"{"challenge_id":"c1","challenge":"AAEC","rp_id":"guffin.fun","user_id":"AAEC","user_name":"ada"}"#

    @Test func passkeySignInStoresTheSession() async throws {
        let store = MemoryStore()
        let flow = session(routes: [
            "POST /auth/passkey/options": (200, challenge),
            "POST /auth/passkey/verify": (200, #"{"token":"pk","user":\#(meJSON)}"#),
        ], store: store)
        try await flow.signInWithPasskey()
        #expect(flow.signedIn)
        #expect(store.read() == "pk")
    }

    @Test func oauthSignInUsesTheTokenFromTheCallback() async throws {
        let flow = session(routes: ["GET /me": (200, meJSON)])
        try await flow.signIn(with: .github) { _ in URL(string: "guffin://auth?token=gh")! }
        #expect(flow.token == "gh")
        #expect(flow.signedIn)
    }

    @Test func oauthCancelLeavesTheSessionAlone() async throws {
        let flow = session(routes: [:])
        try await flow.signIn(with: .google) { _ in URL(string: "guffin://auth?error=cancelled")! }
        #expect(!flow.signedIn)
    }

    @Test func oauthFailureNamesTheProvider() async {
        let flow = session(routes: [:])
        await #expect(throws: APIError.self) {
            try await flow.signIn(with: .google) { _ in URL(string: "guffin://auth?error=provider")! }
        }
    }
}
