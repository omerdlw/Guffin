import os

/// The session token the API client attaches to authenticated requests. `Session` owns when it
/// changes; the client only reads it, from whatever thread a request runs on.
nonisolated final class TokenBox: Sendable {
    private let state = OSAllocatedUnfairLock<String?>(initialState: nil)

    var value: String? {
        get { state.withLock { $0 } }
        set { state.withLock { $0 = newValue } }
    }
}
