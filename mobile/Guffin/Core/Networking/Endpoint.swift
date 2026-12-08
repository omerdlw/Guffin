import Foundation

/// A request and the type its response decodes to. Services build these; `APIClient` runs them.
nonisolated struct Endpoint<Response: Decodable & Sendable>: Sendable {
    enum Method: String, Sendable {
        case get = "GET", post = "POST", put = "PUT", patch = "PATCH", delete = "DELETE"
    }

    enum Auth: Sendable {
        /// Never sends the session token.
        case none
        /// Sends the session token when signed in, anonymous otherwise.
        case optional
        /// Fails with a 401 before any request when signed out.
        case required
        /// Authenticates with a token that isn't the session's yet, e.g. one just returned by OAuth.
        case bearer(String)
    }

    var path: String
    var method: Method = .get
    var query: [URLQueryItem] = []
    var body: (any Encodable & Sendable)?
    var auth: Auth = .none
}

/// A response with no body worth reading.
nonisolated struct Empty: Decodable, Sendable {
    init() {}
    init(from decoder: Decoder) throws {}
}
