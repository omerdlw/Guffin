import AuthenticationServices
import Foundation

/// Runs one sign-in style action at a time and keeps what the screen shows about it: whether it
/// is in flight and the message if it failed. A cancelled prompt isn't a failure.
@Observable
final class AuthAction {
    private(set) var working = false
    var failure: String?

    func run(_ action: @escaping () async throws -> Void) {
        guard !working else { return }
        working = true
        failure = nil
        Task {
            defer { working = false }
            do { try await action() } catch {
                failure = Self.message(for: error)
            }
        }
    }

    static func message(for error: Error) -> String? {
        if let error = error as? ASAuthorizationError, error.code == .canceled { return nil }
        if let error = error as? ASWebAuthenticationSessionError, error.code == .canceledLogin { return nil }
        if error is CancellationError { return nil }
        return error.friendlyMessage
    }
}
