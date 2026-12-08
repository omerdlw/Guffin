import Foundation

/// Runs `Endpoint`s against the Guffin API. Nothing here touches the main actor, so large
/// responses are decoded off it.
nonisolated struct APIClient: Sendable {
    let baseURL: URL
    let tokens: TokenBox
    var transport: any HTTPTransport = URLSession.shared

    func send<Response>(_ endpoint: Endpoint<Response>) async throws -> Response {
        let (data, response) = try await transport.data(for: try request(for: endpoint))
        guard let http = response as? HTTPURLResponse else {
            throw URLError(.badServerResponse)
        }
        guard (200..<300).contains(http.statusCode) else {
            throw APIError(status: http.statusCode, message: Self.message(in: data))
        }
        if Response.self == Empty.self, let empty = Empty() as? Response {
            return empty
        }
        let decoder = JSONDecoder()
        decoder.keyDecodingStrategy = .convertFromSnakeCase
        return try decoder.decode(Response.self, from: data)
    }

    func request<Response>(for endpoint: Endpoint<Response>) throws -> URLRequest {
        var components = URLComponents(url: baseURL.appending(path: endpoint.path), resolvingAgainstBaseURL: false)
        if !endpoint.query.isEmpty {
            components?.queryItems = endpoint.query
            // URLComponents leaves "+" alone, which servers read back as a space.
            let encoded = components?.percentEncodedQuery
            components?.percentEncodedQuery = encoded?.replacingOccurrences(of: "+", with: "%2B")
        }
        guard let url = components?.url else { throw URLError(.badURL) }

        var request = URLRequest(url: url)
        request.httpMethod = endpoint.method.rawValue
        switch endpoint.auth {
        case .none:
            break
        case .optional:
            if let token = tokens.value { authorize(&request, token) }
        case .required:
            guard let token = tokens.value else { throw APIError.unauthorized }
            authorize(&request, token)
        case .bearer(let token):
            authorize(&request, token)
        }
        if let body = endpoint.body {
            request.setValue("application/json", forHTTPHeaderField: "Content-Type")
            request.httpBody = try JSONEncoder().encode(body)
        }
        return request
    }

    private func authorize(_ request: inout URLRequest, _ token: String) {
        request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
    }

    private static func message(in data: Data) -> String {
        struct Body: Decodable { let error: String }
        return (try? JSONDecoder().decode(Body.self, from: data))?.error ?? "something went wrong"
    }
}
