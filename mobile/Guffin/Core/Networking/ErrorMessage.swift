import Foundation

extension Error {
    /// A sentence fit to show a person, instead of the system's "NSURLErrorDomain error -1004".
    nonisolated var friendlyMessage: String {
        if let error = self as? URLError {
            switch error.code {
            case .notConnectedToInternet, .networkConnectionLost, .dataNotAllowed:
                return "You're offline. Check your connection and try again."
            case .cannotConnectToHost, .cannotFindHost, .dnsLookupFailed, .timedOut:
                return "Guffin can't be reached right now. Try again in a moment."
            default:
                break
            }
        }
        return localizedDescription
    }
}
