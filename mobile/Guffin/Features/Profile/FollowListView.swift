import SwiftUI

/// A tappable row for a member: avatar, name and handle.
struct PersonLabel: View {
    let person: PersonRow

    var body: some View {
        HStack(spacing: 12) {
            Avatar(url: person.avatarUrl, size: 44)
            VStack(alignment: .leading, spacing: 2) {
                Text(person.title).font(.body.weight(.medium))
                if let username = person.username {
                    Text("@\(username)").font(.footnote).foregroundStyle(.secondary)
                }
            }
        }
    }
}

struct FollowListView: View {
    @Environment(\.services) private var services

    let username: String
    let followers: Bool

    @State private var people: [PersonRow]?

    var body: some View {
        Group {
            if let people {
                if people.isEmpty {
                    ContentUnavailableView(followers ? "No followers yet" : "Not following anyone", systemImage: "person.2")
                } else {
                    List(people) { person in
                        if let name = person.username {
                            NavigationLink(value: ProfileRoute(username: name)) { PersonLabel(person: person) }
                        }
                    }
                }
            } else {
                ProgressView()
            }
        }
        .navigationTitle(followers ? "Followers" : "Following")
        .navigationBarTitleDisplayMode(.inline)
        .task { people = (try? await services.social.follows(username, followers: followers)) ?? [] }
    }
}
