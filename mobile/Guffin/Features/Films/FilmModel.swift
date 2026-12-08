import SwiftUI

/// Everything a film page knows and does that isn't layout: what has loaded, the viewer's diary
/// state, and the actions that change it. The view keeps only presentation state.
@Observable
final class FilmModel {
    let summary: FilmSummary

    private(set) var film: FilmPresentation?
    private(set) var failure: String?
    private(set) var stats: FilmStats?
    private(set) var ratings: [OutsideRating] = []
    private(set) var popularReviews: [MemberReview] = []
    private(set) var recentReviews: [MemberReview] = []
    private(set) var reviewTotal = 0
    private(set) var lists: [PopularList] = []
    private(set) var neighbours = Neighbours()
    private(set) var log: FilmLog?
    private(set) var busy = false
    var actionFailure: String?

    @ObservationIgnored private let services: Services
    @ObservationIgnored private let signedIn: () -> Bool

    init(summary: FilmSummary, services: Services, isSignedIn: @escaping () -> Bool) {
        self.summary = summary
        self.services = services
        self.signedIn = isSignedIn
    }

    var isReleased: Bool { summary.isReleased() }
    var isSignedIn: Bool { signedIn() }

    // MARK: Loading

    /// Loads the film and everything around it. `onDetail` runs the moment the film itself
    /// arrives, so the view can start its hero while stats and community data are still coming.
    /// Returns early, with `failure` set, when the film can't be loaded.
    func load(onDetail: (FilmPresentation) -> Void) async {
        let id = summary.id
        let release = summary.releaseDate
        let released = isReleased
        let services = services

        async let detail = services.catalog.film(id: id)
        async let stats = try? services.community.stats(film: id)
        // Unreleased films have no outside ratings, so don't spend a provider request on them.
        async let ratings: [OutsideRating]? = released ? try? await services.community.ratings(film: id, release: release) : nil

        let presentation: FilmPresentation
        do {
            presentation = FilmPresentation(try await detail)
        } catch {
            failure = error.friendlyMessage
            return
        }
        onDetail(presentation)

        let loadedStats = await stats
        withAnimation(Motion.swap) { self.stats = loadedStats }
        withAnimation(Motion.reveal) { self.film = presentation }
        let loadedRatings = await ratings ?? []
        withAnimation(Motion.swap) { self.ratings = loadedRatings }

        async let community: Void = loadCommunity()
        async let neighbours = Neighbours.load(for: presentation, catalog: services.catalog)
        let loadedNeighbours = await neighbours
        withAnimation(Motion.reveal) { self.neighbours = loadedNeighbours }
        await community
    }

    private func loadCommunity() async {
        let id = summary.id
        let community = services.community
        async let popular = try? community.reviews(film: id, sort: .popular, limit: 3)
        async let recent = try? community.reviews(film: id, sort: .recent, limit: 3)
        async let lists = try? community.popularLists(film: id)
        let (popularPage, recentPage, loadedLists) = await (popular, recent, lists)
        let shown = Set(popularPage?.reviews.map(\.id) ?? [])
        withAnimation(Motion.reveal) {
            popularReviews = popularPage?.reviews ?? []
            recentReviews = (recentPage?.reviews ?? []).filter { !shown.contains($0.id) }
            reviewTotal = popularPage?.total ?? 0
            self.lists = loadedLists ?? []
        }
    }

    /// The viewer's own diary state; clears it when signed out.
    func loadMine() async {
        if let fake = DebugOverrides.fakeLog {
            log = FilmLog(watched: fake == "watched", watchlist: fake == "watchlist")
            return
        }
        guard isSignedIn else {
            log = nil
            return
        }
        log = try? await services.library.log(film: summary.id)
    }

    func refreshStats() async {
        if let fresh = try? await services.community.stats(film: summary.id) {
            withAnimation(Motion.swap) { stats = fresh }
        }
    }

    // MARK: Actions

    /// Optimistic: flips the watchlist state at once and puts it back if the server refuses.
    func toggleWatchlist() async {
        guard isSignedIn else { return }
        let previous = log ?? FilmLog()
        var next = previous
        next.watchlist.toggle()
        log = next
        busy = true
        defer { busy = false }
        do {
            log = try await services.library.setWatchlist(film: summary.id, active: next.watchlist)
            await refreshStats()
        } catch {
            log = previous
            actionFailure = error.friendlyMessage
        }
    }

    func removeFromWatched() async {
        guard isSignedIn else { return }
        busy = true
        defer { busy = false }
        do {
            log = try await services.library.remove(film: summary.id)
            await refreshStats()
        } catch {
            actionFailure = error.friendlyMessage
        }
    }

    /// Called by the log sheet once the server has saved the entry.
    func logSaved(_ saved: FilmLog) async {
        withAnimation(Motion.swap) { log = saved }
        await refreshStats()
    }
}
