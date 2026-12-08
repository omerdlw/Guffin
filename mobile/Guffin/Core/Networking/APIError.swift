import Foundation

nonisolated struct APIError: LocalizedError, Sendable {
    let status: Int
    let message: String

    var errorDescription: String? {
        switch message {
        case "invalid code": "That code isn't right."
        case "code expired": "That code has expired. Ask for a new one."
        case "too many attempts": "Too many tries. Ask for a new code."
        case "too many requests": "Wait a moment before asking for another code."
        case "invalid email": "Enter a valid email address."
        case "unknown passkey": "This passkey isn't linked to a Guffin account."
        case "unauthorized": "Sign in to keep track of films."
        default: message.prefix(1).uppercased() + message.dropFirst() + "."
        }
    }

    static let unauthorized = APIError(status: 401, message: "unauthorized")
}
