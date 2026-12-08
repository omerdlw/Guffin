import Foundation

nonisolated struct AccountStats: Decodable, Sendable {
    let watched, diary, reviews, watchlist, likes, lists, followers, following: Int
}

nonisolated struct AccountProfile: Decodable, Identifiable, Sendable {
    let id: String
    let username: String?
    let displayName: String?
    let avatarUrl: String?
    let bio: String?
    let isPrivate: Bool
    let isMe: Bool
    /// `none`, `pending` or `accepted`: how the viewer follows this account.
    let relationship: String
    let followsMe: Bool
    let locked: Bool
    let stats: AccountStats

    var title: String { displayName ?? username.map { "@\($0)" } ?? "Member" }
}

nonisolated struct PersonRow: Decodable, Identifiable, Hashable, Sendable {
    let id: String
    let username: String?
    let displayName: String?
    let avatarUrl: String?
    let relationship: String

    var title: String { displayName ?? username ?? "Member" }
}

nonisolated struct ShowcaseItem: Decodable, Identifiable, Hashable, Sendable {
    let tmdbId: Int
    let title: String
    let posterPath: String?
    let backdropPath: String?
    let releaseDate: String?

    var id: Int { tmdbId }
    var summary: FilmSummary {
        FilmSummary(id: tmdbId, title: title, posterPath: posterPath, backdropPath: backdropPath, releaseDate: releaseDate)
    }
}

nonisolated struct ListSummary: Decodable, Identifiable, Sendable {
    let id: String
    let title: String
    let itemsCount: Int
    let likesCount: Int
    let isPrivate: Bool
    let posters: [String?]
}

nonisolated struct ActivityItem: Decodable, Identifiable, Sendable {
    let id: String
    let kind: String
    let accountId: String
    let username: String?
    let displayName: String?
    let avatarUrl: String?
    let tmdbId: Int?
    let title: String?
    let posterPath: String?
    let targetUsername: String?
    let createdAt: String

    var actor: String { displayName ?? username ?? "Someone" }

    var verb: String {
        switch kind {
        case "WATCHED_ADDED", "WATCH_DIARY_LOGGED": "watched"
        case "WATCH_DIARY_REWATCHED": "rewatched"
        case "LIKED_ADDED": "liked"
        case "WATCHLIST_ADDED": "wants to watch"
        case "REVIEW_PUBLISHED": "reviewed"
        case "RATING_LOGGED": "rated"
        case "FOLLOW_CREATED": "followed"
        default: "updated"
        }
    }

    var subject: String? { kind == "FOLLOW_CREATED" ? targetUsername.map { "@\($0)" } : title }
    var date: Date? { ISO8601DateFormatter().date(from: createdAt) }
}

enum ShowcaseKind: String, CaseIterable, Identifiable {
    case watched, watchlist, likes
    var id: String { rawValue }
    var title: String {
        switch self {
        case .watched: "Watched"
        case .watchlist: "Watchlist"
        case .likes: "Likes"
        }
    }
}

/// Where a tap on a member leads. The destination is registered by `profileDestinations()`.
struct ProfileRoute: Hashable {
    let username: String
}

struct FollowListRoute: Hashable {
    let username: String
    let followers: Bool
}
