import Foundation

/// Launch-argument hooks for driving the app into a state while developing
/// (e.g. `-film 550`). Every value is nil in release builds, so call sites need no `#if`.
enum DebugOverrides {
    /// A film to open straight away.
    static var openFilmID: Int? { integer("film") }

    /// A scroll offset to jump to once a film page has loaded.
    static var filmScrollOffset: Double? { double("scroll") }

    /// Pretends the viewer's diary state for a film: "watched" or "watchlist".
    static var fakeLog: String? {
        #if DEBUG
        UserDefaults.standard.string(forKey: "fakeLog")
        #else
        nil
        #endif
    }

    private static func integer(_ key: String) -> Int? {
        #if DEBUG
        let value = UserDefaults.standard.integer(forKey: key)
        return value > 0 ? value : nil
        #else
        nil
        #endif
    }

    private static func double(_ key: String) -> Double? {
        #if DEBUG
        let value = UserDefaults.standard.double(forKey: key)
        return value > 0 ? value : nil
        #else
        nil
        #endif
    }
}
