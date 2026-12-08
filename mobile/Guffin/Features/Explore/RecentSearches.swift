import Foundation

/// The last few searches, newest first, remembered between launches.
@Observable
final class RecentSearches {
    private static let limit = 8

    private(set) var terms: [String]

    @ObservationIgnored private let defaults: UserDefaults
    @ObservationIgnored private let key: String

    init(defaults: UserDefaults = .standard, key: String = "recentSearches") {
        self.defaults = defaults
        self.key = key
        terms = defaults.stringArray(forKey: key) ?? []
    }

    func remember(_ term: String) {
        let term = term.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !term.isEmpty else { return }
        terms.removeAll { $0.localizedCaseInsensitiveCompare(term) == .orderedSame }
        terms.insert(term, at: 0)
        terms = Array(terms.prefix(Self.limit))
        defaults.set(terms, forKey: key)
    }

    func clear() {
        terms = []
        defaults.removeObject(forKey: key)
    }
}
