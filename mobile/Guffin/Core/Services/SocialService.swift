import Foundation

/// Members, their showcase and the follow graph. A `nil` username means the signed-in member.
nonisolated protocol SocialService: Sendable {
    func profile(_ username: String?) async throws -> AccountProfile
    func items(_ username: String?, kind: ShowcaseKind, page: Int) async throws -> [ShowcaseItem]
    func favorites(_ username: String?) async throws -> [ShowcaseItem]
    func lists(_ username: String?) async throws -> [ListSummary]
    func follows(_ username: String, followers: Bool) async throws -> [PersonRow]
    func setFollowing(_ username: String, following: Bool) async throws
    func search(_ query: String) async throws -> [PersonRow]
    func requests() async throws -> [PersonRow]
    func answer(request follower: String, accept: Bool) async throws
    func feed(page: Int) async throws -> [ActivityItem]
    func update(_ edit: ProfileEdit) async throws -> Me
}

nonisolated struct ProfileEdit: Encodable, Sendable {
    var username: String?
    var displayName: String?
    var bio: String?
    var isPrivate: Bool?
}

nonisolated struct APISocialService: SocialService {
    let client: APIClient

    /// `me/<tail>` for the signed-in member, `accounts/<username>/<tail>` for anyone else.
    private func path(_ username: String?, _ tail: String) -> String {
        username.map { "accounts/\($0)/\(tail)" } ?? "me/\(tail)"
    }

    func profile(_ username: String?) async throws -> AccountProfile {
        try await client.send(Endpoint(
            path: username.map { "accounts/\($0)" } ?? "me/profile",
            auth: username == nil ? .required : .optional
        ))
    }

    func items(_ username: String?, kind: ShowcaseKind, page: Int) async throws -> [ShowcaseItem] {
        try await client.send(Endpoint(
            path: path(username, "library/\(kind.rawValue)"),
            query: [URLQueryItem(name: "page", value: "\(page)")],
            auth: username == nil ? .required : .optional
        ))
    }

    func favorites(_ username: String?) async throws -> [ShowcaseItem] {
        try await client.send(Endpoint(path: path(username, "favorites"), auth: username == nil ? .required : .optional))
    }

    func lists(_ username: String?) async throws -> [ListSummary] {
        try await client.send(Endpoint(path: path(username, "lists"), auth: username == nil ? .required : .optional))
    }

    func follows(_ username: String, followers: Bool) async throws -> [PersonRow] {
        try await client.send(Endpoint(path: "accounts/\(username)/\(followers ? "followers" : "following")", auth: .optional))
    }

    func setFollowing(_ username: String, following: Bool) async throws {
        struct Result: Decodable, Sendable { let relationship: String }
        let _: Result = try await client.send(Endpoint(
            path: "accounts/\(username)/follow",
            method: following ? .put : .delete,
            auth: .required
        ))
    }

    func search(_ query: String) async throws -> [PersonRow] {
        try await client.send(Endpoint(path: "people", query: [URLQueryItem(name: "q", value: query)], auth: .optional))
    }

    func requests() async throws -> [PersonRow] {
        try await client.send(Endpoint(path: "me/follow-requests", auth: .required))
    }

    func answer(request follower: String, accept: Bool) async throws {
        let _: Empty = try await client.send(Endpoint(
            path: "me/follow-requests/\(follower)",
            method: .put,
            body: ["accept": accept],
            auth: .required
        ))
    }

    func feed(page: Int) async throws -> [ActivityItem] {
        try await client.send(Endpoint(path: "feed", query: [URLQueryItem(name: "page", value: "\(page)")], auth: .required))
    }

    func update(_ edit: ProfileEdit) async throws -> Me {
        try await client.send(Endpoint(path: "me", method: .patch, body: edit, auth: .required))
    }
}
