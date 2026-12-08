import Foundation

nonisolated struct FilmLog: Codable, Equatable, Sendable {
    struct Review: Codable, Equatable, Sendable {
        var content: String
        var rating: Double?
        var isSpoiler: Bool
    }

    var watched = false
    var watchlist = false
    var liked = false
    var diaryCount = 0
    var lastWatchedOn: String?
    var review: Review?
}

nonisolated struct LogEntry: Encodable, Sendable {
    var watchedOn: String?
    var liked: Bool
    var rating: Double?
    var content: String
    var isSpoiler: Bool
}

extension String {
    var day: Date? {
        let parts = split(separator: "-").compactMap { Int($0) }
        guard parts.count == 3 else { return nil }
        return Calendar.current.date(from: DateComponents(year: parts[0], month: parts[1], day: parts[2]))
    }
}

extension Date {
    var day: String {
        let parts = Calendar.current.dateComponents([.year, .month, .day], from: self)
        return String(format: "%04d-%02d-%02d", parts.year ?? 0, parts.month ?? 0, parts.day ?? 0)
    }
}
