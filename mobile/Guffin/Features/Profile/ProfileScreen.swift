import SwiftUI

/// A member's showcase: who they are, their favourites, what they've watched and their lists.
/// `username == nil` is the signed-in member's own library.
struct ProfileScreen: View {
    @Environment(\.services) private var services
    @Environment(Session.self) private var session

    let username: String?

    @State private var profile: AccountProfile?
    @State private var favorites: [ShowcaseItem] = []
    @State private var lists: [ListSummary] = []
    @State private var items: [ShowcaseItem] = []
    @State private var kind = ShowcaseKind.watched
    @State private var failure: String?
    @State private var editing = false
    @State private var action = AuthAction()

    private let columns = [GridItem(.adaptive(minimum: 100), spacing: 10)]

    var body: some View {
        ScrollView {
            if let profile {
                VStack(spacing: 28) {
                    header(profile)
                    if profile.locked {
                        Label("This account is private", systemImage: "lock")
                            .font(.subheadline)
                            .foregroundStyle(.secondary)
                            .padding(.top, 24)
                    } else {
                        showcase
                    }
                }
                .padding(.horizontal, 20)
                .padding(.bottom, 96)
            } else if let failure {
                Text(failure).foregroundStyle(.secondary).padding(.top, 80)
            } else {
                ProgressView().padding(.top, 80)
            }
        }
        .navigationTitle(username.map { "@\($0)" } ?? "Library")
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            if username == nil, let me = session.me {
                ToolbarItem(placement: .topBarTrailing) {
                    NavigationLink {
                        AccountView(me: me).navigationTitle("Account").navigationBarTitleDisplayMode(.inline)
                    } label: {
                        Image(systemName: "gearshape")
                    }
                }
            }
        }
        .task { await load() }
        .task(id: kind) { await loadItems() }
        .refreshable { await load(); await loadItems() }
        .sheet(isPresented: $editing) {
            if let me = session.me {
                EditProfileSheet(me: me) { Task { await load() } }
            }
        }
    }

    // MARK: Header

    private func header(_ profile: AccountProfile) -> some View {
        VStack(spacing: 14) {
            Avatar(url: profile.avatarUrl, size: 92)
            VStack(spacing: 4) {
                Text(profile.title).font(.title2.bold())
                if let name = profile.username, profile.displayName != nil {
                    Text("@\(name)").font(.subheadline).foregroundStyle(.secondary)
                }
            }
            if let bio = profile.bio, !bio.isEmpty {
                Text(bio)
                    .font(.subheadline)
                    .foregroundStyle(.secondary)
                    .multilineTextAlignment(.center)
            }
            stats(profile)
            actionButton(profile)
        }
        .frame(maxWidth: .infinity)
        .padding(.top, 8)
    }

    private func stats(_ profile: AccountProfile) -> some View {
        HStack(spacing: 28) {
            stat(profile.stats.watched, "Films")
            if let name = profile.username, !profile.locked || profile.isMe || profile.relationship == "accepted" {
                NavigationLink(value: FollowListRoute(username: name, followers: true)) {
                    stat(profile.stats.followers, "Followers")
                }
                NavigationLink(value: FollowListRoute(username: name, followers: false)) {
                    stat(profile.stats.following, "Following")
                }
            } else {
                stat(profile.stats.followers, "Followers")
                stat(profile.stats.following, "Following")
            }
        }
        .buttonStyle(.plain)
    }

    private func stat(_ value: Int, _ label: String) -> some View {
        VStack(spacing: 2) {
            Text("\(value)").font(.headline.monospacedDigit())
            Text(label).font(.caption).foregroundStyle(.secondary)
        }
    }

    @ViewBuilder
    private func actionButton(_ profile: AccountProfile) -> some View {
        if profile.isMe {
            pill("Edit profile", filled: false) { editing = true }
        } else if let name = profile.username {
            switch profile.relationship {
            case "accepted": pill("Following", filled: false) { setFollowing(name, false) }
            case "pending": pill("Requested", filled: false) { setFollowing(name, false) }
            default: pill(profile.followsMe ? "Follow back" : "Follow", filled: true) { setFollowing(name, true) }
            }
        }
    }

    private func pill(_ title: String, filled: Bool, action run: @escaping () -> Void) -> some View {
        Button(action: run) {
            Text(title)
                .font(.subheadline.weight(.semibold))
                .foregroundStyle(filled ? Color.black : Color.white)
                .padding(.horizontal, 28)
                .frame(height: 40)
                .background {
                    if filled { Capsule().fill(.white) } else { Capsule().fill(.white.opacity(0.14)) }
                }
        }
        .buttonStyle(.plain)
        .disabled(action.working)
    }

    // MARK: Showcase

    @ViewBuilder
    private var showcase: some View {
        if !favorites.isEmpty {
            VStack(alignment: .leading, spacing: 10) {
                heading("Favorites")
                HStack(spacing: 8) {
                    ForEach(favorites) { item in
                        NavigationLink(value: item.summary) { Poster(path: item.posterPath) }
                            .buttonStyle(.plain)
                    }
                    ForEach(0..<max(0, 5 - favorites.count), id: \.self) { _ in
                        Color.clear.aspectRatio(2 / 3, contentMode: .fit)
                    }
                }
            }
        }

        VStack(alignment: .leading, spacing: 12) {
            Picker("Library", selection: $kind) {
                ForEach(ShowcaseKind.allCases) { Text($0.title).tag($0) }
            }
            .pickerStyle(.segmented)

            if items.isEmpty {
                Text("Nothing here yet.")
                    .font(.subheadline)
                    .foregroundStyle(.secondary)
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, 32)
            } else {
                LazyVGrid(columns: columns, spacing: 10) {
                    ForEach(items) { item in
                        NavigationLink(value: item.summary) { Poster(path: item.posterPath) }
                            .buttonStyle(.plain)
                    }
                }
            }
        }

        if !lists.isEmpty {
            VStack(alignment: .leading, spacing: 10) {
                heading("Lists")
                ForEach(lists) { list in
                    HStack(spacing: 12) {
                        HStack(spacing: -18) {
                            ForEach(Array(list.posters.prefix(3).enumerated()), id: \.offset) { _, path in
                                Poster(path: path, width: "w185").frame(width: 38)
                            }
                        }
                        .frame(width: 80, alignment: .leading)
                        VStack(alignment: .leading, spacing: 2) {
                            Text(list.title).font(.subheadline.weight(.medium))
                            Text("\(list.itemsCount) films" + (list.isPrivate ? " · Private" : ""))
                                .font(.caption)
                                .foregroundStyle(.secondary)
                        }
                        Spacer()
                    }
                }
            }
        }
    }

    private func heading(_ title: String) -> some View {
        Text(title).font(.footnote.weight(.semibold)).foregroundStyle(.secondary).textCase(.uppercase)
    }

    // MARK: Loading

    private func load() async {
        do {
            let loaded = try await services.social.profile(username)
            profile = loaded
            failure = nil
            guard !loaded.locked else { return }
            async let favorites = services.social.favorites(username)
            async let lists = services.social.lists(username)
            self.favorites = try await favorites
            self.lists = try await lists
        } catch {
            if profile == nil { failure = AuthAction.message(for: error) }
        }
    }

    private func loadItems() async {
        guard profile?.locked != true else { return }
        items = (try? await services.social.items(username, kind: kind, page: 0)) ?? items
    }

    private func setFollowing(_ name: String, _ following: Bool) {
        action.run {
            try await services.social.setFollowing(name, following: following)
            await load()
        }
    }
}

extension View {
    /// Registers the screens a member row can lead to.
    func profileDestinations() -> some View {
        navigationDestination(for: ProfileRoute.self) { ProfileScreen(username: $0.username) }
            .navigationDestination(for: FollowListRoute.self) { FollowListView(username: $0.username, followers: $0.followers) }
    }
}
