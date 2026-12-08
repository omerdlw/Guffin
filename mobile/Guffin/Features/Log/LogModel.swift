import SwiftUI

/// The draft behind the log sheet: what the viewer has entered so far, whether it can be saved,
/// and the save itself.
@Observable
final class LogModel {
    enum When: Hashable {
        case today, other, none
    }

    static let reviewRange = 10...800

    let film: FilmSummary
    let existing: FilmLog

    var when: When
    var day = Date.now
    var rating: Double?
    var liked: Bool
    var content: String
    var spoiler: Bool
    private(set) var saving = false
    var failure: String?

    @ObservationIgnored private let library: any LibraryService

    init(film: FilmSummary, existing: FilmLog, library: any LibraryService) {
        self.film = film
        self.existing = existing
        self.library = library
        when = existing.watched ? .none : .today
        rating = existing.review?.rating
        liked = existing.liked
        content = existing.review?.content ?? ""
        spoiler = existing.review?.isSpoiler ?? false
    }

    var trimmed: String { content.trimmingCharacters(in: .whitespacesAndNewlines) }

    /// Why the review can't be saved yet; nil when it can, or when there isn't one.
    var problem: String? {
        let count = trimmed.count
        if count > 0 && count < Self.reviewRange.lowerBound { return "Reviews need at least \(Self.reviewRange.lowerBound) characters" }
        if count > Self.reviewRange.upperBound { return "Reviews can be up to \(Self.reviewRange.upperBound) characters" }
        return nil
    }

    var canSave: Bool { !saving && problem == nil }

    /// The earliest day the viewer can pick: the film's release.
    var earliest: Date { film.releaseDate?.day ?? .distantPast }

    var entry: LogEntry {
        let watchedOn: String? = switch when {
        case .today: Date.now.day
        case .other: day.day
        case .none: nil
        }
        return LogEntry(watchedOn: watchedOn, liked: liked, rating: rating, content: trimmed, isSpoiler: spoiler && !trimmed.isEmpty)
    }

    /// The saved log on success; nil, with `failure` set, otherwise.
    func save() async -> FilmLog? {
        guard canSave else { return nil }
        saving = true
        failure = nil
        defer { saving = false }
        do {
            return try await library.save(film: film.id, entry: entry)
        } catch {
            failure = error.friendlyMessage
            return nil
        }
    }
}
