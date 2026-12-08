import AuthenticationServices
import SwiftUI

nonisolated struct Me: Decodable, Sendable {
    let id: String
    let email: String
    let name: String
    let username: String?
    let displayName: String?
    let avatarUrl: String?
    let passkeys: Int
    var bio: String? = nil
    var isPrivate: Bool? = nil

    var title: String {
        [displayName, name.isEmpty ? nil : name, username].compactMap { $0 }.first ?? email
    }
}

private nonisolated struct SessionResponse: Decodable, Sendable {
    let token: String
    let user: Me
}

private nonisolated struct PasskeyChallenge: Decodable, Sendable {
    let challengeId: String
    let challenge: String
    let rpId: String
    let userId: String?
    let userName: String?
}

/// Where the provider's web sheet ended up: signed in with a token, backed out of, or refused.
enum OAuthCallback: Equatable {
    case token(String)
    case cancelled
    case failed(String)

    init(url: URL) {
        let items = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems ?? []
        if let token = items.first(where: { $0.name == "token" })?.value {
            self = .token(token)
            return
        }
        let reason = items.first(where: { $0.name == "error" })?.value ?? "failed"
        self = reason == "cancelled" ? .cancelled : .failed(reason == "provider" ? "failed" : reason)
    }
}

enum OAuthProvider: String, CaseIterable, Identifiable {
    case google, github
    var id: String { rawValue }
    var title: String { self == .google ? "Google" : "GitHub" }
}

@Observable
final class Session {
    private(set) var me: Me?
    private(set) var token: String?
    private(set) var restoring = true

    @ObservationIgnored private let client: APIClient
    @ObservationIgnored private let tokens: TokenBox
    @ObservationIgnored private let store: any CredentialStore
    @ObservationIgnored private let passkeys: any PasskeyAuthenticator

    var signedIn: Bool { me != nil }

    init(
        client: APIClient,
        tokens: TokenBox,
        store: any CredentialStore = KeychainStore(),
        passkeys: any PasskeyAuthenticator = SystemPasskeys()
    ) {
        self.client = client
        self.tokens = tokens
        self.store = store
        self.passkeys = passkeys
    }

    func restore() async {
        defer { restoring = false }
        guard let saved = store.read() else { return }
        setToken(saved)
        do {
            me = try await client.send(.me)
        } catch let error as APIError where error.status == 401 {
            clear()
        } catch {
            // Offline or a server hiccup: keep the token and try again on the next launch.
        }
    }

    /// Seeded `@guffin.test` accounts skip the email code; the API signs them straight in.
    static func isTestAccount(_ email: String) -> Bool {
        email.lowercased().hasSuffix("@guffin.test")
    }

    func sendCode(to email: String) async throws {
        let _: Empty = try await client.send(Endpoint(path: "auth/email/send", method: .post, body: ["email": email]))
    }

    func verify(email: String, code: String) async throws {
        accept(try await client.send(Endpoint(
            path: "auth/email/verify",
            method: .post,
            body: ["email": email, "code": code]
        )))
    }

    /// `authenticate` opens the provider's page in a web sheet and returns the URL it ends on.
    func signIn(with provider: OAuthProvider, authenticate: (URL) async throws -> URL) async throws {
        let start = client.baseURL.appending(path: "auth/oauth/\(provider.rawValue)/start")
        let callback = try await authenticate(start)
        switch OAuthCallback(url: callback) {
        case .token(let token):
            let user: Me = try await client.send(Endpoint(path: "me", auth: .bearer(token)))
            accept(SessionResponse(token: token, user: user))
        case .cancelled:
            return
        case .failed(let reason):
            throw APIError(status: 400, message: "\(provider.title) sign-in \(reason)")
        }
    }

    func signInWithPasskey() async throws {
        let challenge: PasskeyChallenge = try await client.send(Endpoint(path: "auth/passkey/options", method: .post, body: [String: String]()))
        let assertion = try await passkeys.assert(relyingParty: challenge.rpId, challenge: try Base64URL.decode(challenge.challenge))
        accept(try await client.send(Endpoint(path: "auth/passkey/verify", method: .post, body: [
            "challengeId": challenge.challengeId,
            "credentialId": Base64URL.encode(assertion.credentialID),
            "authenticatorData": Base64URL.encode(assertion.authenticatorData),
            "clientDataJson": Base64URL.encode(assertion.clientDataJSON),
            "signature": Base64URL.encode(assertion.signature),
        ])))
    }

    func addPasskey() async throws {
        guard token != nil else { return }
        let challenge: PasskeyChallenge = try await client.send(Endpoint(
            path: "me/passkeys/options",
            method: .post,
            body: [String: String](),
            auth: .required
        ))
        let registration = try await passkeys.register(
            relyingParty: challenge.rpId,
            challenge: try Base64URL.decode(challenge.challenge),
            name: challenge.userName ?? "Guffin",
            userID: try Base64URL.decode(challenge.userId ?? "")
        )
        let _: Empty = try await client.send(Endpoint(path: "me/passkeys", method: .post, body: [
            "challengeId": challenge.challengeId,
            "credentialId": Base64URL.encode(registration.credentialID),
            "attestationObject": Base64URL.encode(registration.attestationObject),
            "clientDataJson": Base64URL.encode(registration.clientDataJSON),
        ], auth: .required))
        me = try await client.send(.me)
    }

    /// Takes the account the API returned after a profile edit.
    func apply(_ updated: Me) {
        me = updated
    }

    func signOut() async {
        if token != nil {
            let _: Empty? = try? await client.send(Endpoint(path: "auth/sign-out", method: .post, body: [String: String](), auth: .required))
        }
        clear()
    }

    private func accept(_ response: SessionResponse) {
        store.write(response.token)
        setToken(response.token)
        me = response.user
    }

    private func clear() {
        store.write(nil)
        setToken(nil)
        me = nil
    }

    /// The API client reads the token from `tokens`; views observe `token`. Keep both in step.
    private func setToken(_ value: String?) {
        token = value
        tokens.value = value
    }
}

extension Endpoint where Response == Me {
    static var me: Endpoint { Endpoint(path: "me", auth: .required) }
}
