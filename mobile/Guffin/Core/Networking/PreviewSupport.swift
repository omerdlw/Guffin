#if DEBUG
import Foundation

/// A transport that never reaches the server, for previews of failure states.
nonisolated struct OfflineTransport: HTTPTransport {
    func data(for request: URLRequest) async throws -> (Data, URLResponse) {
        throw URLError(.cannotConnectToHost)
    }
}

extension Services {
    static let offline = Services(client: APIClient(
        baseURL: AppConfig.apiBaseURL,
        tokens: TokenBox(),
        transport: OfflineTransport()
    ))
}
#endif
