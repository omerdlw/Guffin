import SwiftUI

/// What the people you follow have been up to, plus a way to find people and answer requests.
struct FriendsView: View {
    @Environment(\.services) private var services

    @State private var activity: [ActivityItem]?
    @State private var requests: [PersonRow] = []
    @State private var query = ""
    @State private var results: [PersonRow] = []

    var body: some View {
        List {
            if query.isEmpty {
                if !requests.isEmpty {
                    Section {
                        NavigationLink {
                            RequestsView(requests: $requests)
                        } label: {
                            LabeledContent("Follow requests", value: "\(requests.count)")
                        }
                    }
                }
                if let activity {
                    if activity.isEmpty {
                        ContentUnavailableView(
                            "Nothing yet",
                            systemImage: "person.2",
                            description: Text("Follow people to see what they watch.")
                        )
                        .listRowBackground(Color.clear)
                    } else {
                        ForEach(activity) { row($0) }
                    }
                } else {
                    ProgressView().frame(maxWidth: .infinity).listRowBackground(Color.clear)
                }
            } else {
                ForEach(results) { person in
                    if let name = person.username {
                        NavigationLink(value: ProfileRoute(username: name)) { PersonLabel(person: person) }
                    }
                }
            }
        }
        .listStyle(.plain)
        .navigationTitle("Friends")
        .searchable(text: $query, prompt: "Find people")
        .task(id: query) {
            guard !query.isEmpty else { return }
            try? await Task.sleep(for: .milliseconds(250))
            guard !Task.isCancelled else { return }
            results = (try? await services.social.search(query)) ?? []
        }
        .task { await load() }
        .refreshable { await load() }
    }

    private func row(_ item: ActivityItem) -> some View {
        HStack(spacing: 12) {
            if let name = item.username {
                NavigationLink(value: ProfileRoute(username: name)) { Avatar(url: item.avatarUrl, size: 40) }
                    .buttonStyle(.plain)
                    .fixedSize()
            } else {
                Avatar(url: item.avatarUrl, size: 40)
            }
            VStack(alignment: .leading, spacing: 3) {
                Text("**\(item.actor)** \(item.verb)" + (item.subject.map { " \($0)" } ?? ""))
                    .font(.subheadline)
                if let date = item.date {
                    Text(date, style: .relative).font(.caption).foregroundStyle(.secondary)
                }
            }
            Spacer(minLength: 0)
            if let id = item.tmdbId, item.posterPath != nil {
                NavigationLink(value: FilmSummary(id: id, title: item.title ?? "", posterPath: item.posterPath, backdropPath: nil, releaseDate: nil)) {
                    Poster(path: item.posterPath, width: "w154").frame(width: 38)
                }
                .buttonStyle(.plain)
                .fixedSize()
            }
        }
    }

    private func load() async {
        async let feed = services.social.feed(page: 0)
        async let pending = services.social.requests()
        activity = (try? await feed) ?? activity ?? []
        requests = (try? await pending) ?? requests
    }
}

struct RequestsView: View {
    @Environment(\.services) private var services
    @Binding var requests: [PersonRow]

    var body: some View {
        List(requests) { person in
            HStack {
                PersonLabel(person: person)
                Spacer()
                Button("Accept") { answer(person, true) }.buttonStyle(.borderedProminent)
                Button("Decline") { answer(person, false) }.buttonStyle(.bordered)
            }
            .buttonStyle(.borderless)
            .controlSize(.small)
        }
        .navigationTitle("Follow requests")
        .navigationBarTitleDisplayMode(.inline)
    }

    private func answer(_ person: PersonRow, _ accept: Bool) {
        Task {
            try? await services.social.answer(request: person.id, accept: accept)
            requests.removeAll { $0.id == person.id }
        }
    }
}
