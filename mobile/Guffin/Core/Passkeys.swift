import AuthenticationServices
import SwiftUI

enum Base64URL {
    static func encode(_ data: Data) -> String {
        data.base64EncodedString()
            .replacingOccurrences(of: "+", with: "-")
            .replacingOccurrences(of: "/", with: "_")
            .replacingOccurrences(of: "=", with: "")
    }

    static func decode(_ string: String) throws -> Data {
        var base64 = string.replacingOccurrences(of: "-", with: "+").replacingOccurrences(of: "_", with: "/")
        base64 += String(repeating: "=", count: (4 - base64.count % 4) % 4)
        guard let data = Data(base64Encoded: base64) else { throw URLError(.cannotDecodeContentData) }
        return data
    }
}

/// What a passkey sign-in hands back, as plain bytes the server can check.
struct PasskeyAssertion {
    let credentialID: Data
    let authenticatorData: Data
    let clientDataJSON: Data
    let signature: Data
}

/// What creating a passkey hands back.
struct PasskeyRegistration {
    let credentialID: Data
    let attestationObject: Data
    let clientDataJSON: Data
}

/// Asks the person for a passkey. The system implementation shows the Face ID sheet; tests and
/// previews substitute their own, since the system types can't be built by hand.
protocol PasskeyAuthenticator {
    func assert(relyingParty: String, challenge: Data) async throws -> PasskeyAssertion
    func register(relyingParty: String, challenge: Data, name: String, userID: Data) async throws -> PasskeyRegistration
}

struct SystemPasskeys: PasskeyAuthenticator {
    func assert(relyingParty: String, challenge: Data) async throws -> PasskeyAssertion {
        let provider = ASAuthorizationPlatformPublicKeyCredentialProvider(relyingPartyIdentifier: relyingParty)
        let request = provider.createCredentialAssertionRequest(challenge: challenge)
        guard let assertion = try await Passkeys.perform(request) as? ASAuthorizationPlatformPublicKeyCredentialAssertion else {
            throw APIError(status: 400, message: "passkey sign-in failed")
        }
        return PasskeyAssertion(
            credentialID: assertion.credentialID,
            authenticatorData: assertion.rawAuthenticatorData,
            clientDataJSON: assertion.rawClientDataJSON,
            signature: assertion.signature
        )
    }

    func register(relyingParty: String, challenge: Data, name: String, userID: Data) async throws -> PasskeyRegistration {
        let provider = ASAuthorizationPlatformPublicKeyCredentialProvider(relyingPartyIdentifier: relyingParty)
        let request = provider.createCredentialRegistrationRequest(challenge: challenge, name: name, userID: userID)
        guard let registration = try await Passkeys.perform(request) as? ASAuthorizationPlatformPublicKeyCredentialRegistration,
              let attestation = registration.rawAttestationObject else {
            throw APIError(status: 400, message: "passkey wasn't created")
        }
        return PasskeyRegistration(
            credentialID: registration.credentialID,
            attestationObject: attestation,
            clientDataJSON: registration.rawClientDataJSON
        )
    }
}

/// The delegate that bridges the system's passkey sheet into async/await.
final class Passkeys: NSObject, ASAuthorizationControllerDelegate, ASAuthorizationControllerPresentationContextProviding {
    private var continuation: CheckedContinuation<ASAuthorizationCredential, Error>?
    private static var active: Passkeys?

    static func perform(_ request: ASAuthorizationRequest) async throws -> ASAuthorizationCredential {
        let delegate = Passkeys()
        active = delegate
        defer { active = nil }
        return try await withCheckedThrowingContinuation { continuation in
            delegate.continuation = continuation
            let controller = ASAuthorizationController(authorizationRequests: [request])
            controller.delegate = delegate
            controller.presentationContextProvider = delegate
            controller.performRequests()
        }
    }

    func authorizationController(controller: ASAuthorizationController, didCompleteWithAuthorization authorization: ASAuthorization) {
        continuation?.resume(returning: authorization.credential)
        continuation = nil
    }

    func authorizationController(controller: ASAuthorizationController, didCompleteWithError error: Error) {
        continuation?.resume(throwing: error)
        continuation = nil
    }

    func presentationAnchor(for controller: ASAuthorizationController) -> ASPresentationAnchor {
        let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
        if let window = scenes.flatMap(\.windows).first(where: \.isKeyWindow) { return window }
        return scenes.first.map(ASPresentationAnchor.init(windowScene:)) ?? ASPresentationAnchor()
    }
}
