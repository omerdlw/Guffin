import Foundation
import Testing
import os
@testable import Guffin

/// A library that answers from closures, so each test says only what it cares about.
private final class StubLibrary: LibraryService, Sendable {
    let onLists: @Sendable () async throws -> [MyList]
    let onSetList: @Sendable (String, Bool) async throws -> MyList
    let onCreate: @Sendable (String, Bool) async throws -> MyList
    let onSave: @Sendable (LogEntry) async throws -> FilmLog

    init(
        lists: @escaping @Sendable () async throws -> [MyList] = { [] },
        setList: @escaping @Sendable (String, Bool) async throws -> MyList = { _, _ in throw URLError(.badURL) },
        create: @escaping @Sendable (String, Bool) async throws -> MyList = { _, _ in throw URLError(.badURL) },
        save: @escaping @Sendable (LogEntry) async throws -> FilmLog = { _ in FilmLog() }
    ) {
        onLists = lists
        onSetList = setList
        onCreate = create
        onSave = save
    }

    func log(film: Int) async throws -> FilmLog { FilmLog() }
    func setWatchlist(film: Int, active: Bool) async throws -> FilmLog { FilmLog() }
    func save(film: Int, entry: LogEntry) async throws -> FilmLog { try await onSave(entry) }
    func remove(film: Int) async throws -> FilmLog { FilmLog() }
    func lists(film: Int) async throws -> [MyList] { try await onLists() }
    func setList(_ list: String, film: Int, active: Bool) async throws -> MyList { try await onSetList(list, active) }
    func createList(title: String, isPrivate: Bool, film: Int) async throws -> MyList { try await onCreate(title, isPrivate) }
}

private func list(_ id: String, contains: Bool = false, count: Int = 0) -> MyList {
    MyList(id: id, title: id, itemsCount: count, isPrivate: false, contains: contains, posters: [])
}

private let film = FilmSummary(id: 1, title: "T", posterPath: nil, backdropPath: nil, releaseDate: "2000-01-01")

@MainActor
struct ListsModelTests {
    @Test func loadPublishesListsAndAsksForTheComposerWhenThereAreNone() async {
        let empty = ListsModel(film: 1, library: StubLibrary())
        await empty.load()
        #expect(empty.lists == [])
        #expect(empty.startsWithComposer)

        let some = ListsModel(film: 1, library: StubLibrary(lists: { [list("a", contains: true), list("b")] }))
        await some.load()
        #expect(some.containingCount == 1)
        #expect(!some.startsWithComposer)
    }

    @Test func aFailedLoadShowsNoListsAndWhy() async {
        let model = ListsModel(film: 1, library: StubLibrary(lists: { throw URLError(.notConnectedToInternet) }))
        await model.load()
        #expect(model.lists == [])
        #expect(model.failure != nil)
    }

    @Test func toggleTakesTheServersAnswer() async {
        let model = ListsModel(film: 1, library: StubLibrary(
            lists: { [list("a", count: 2)] },
            setList: { id, active in list(id, contains: active, count: 3) }
        ))
        await model.load()
        await model.toggle(model.lists![0])
        #expect(model.lists?[0].contains == true)
        #expect(model.lists?[0].itemsCount == 3)
        #expect(model.pending.isEmpty)
    }

    @Test func toggleRollsBackWhenTheServerRefuses() async {
        let original = list("a", contains: true, count: 5)
        let model = ListsModel(film: 1, library: StubLibrary(lists: { [original] }, setList: { _, _ in throw URLError(.timedOut) }))
        await model.load()
        await model.toggle(original)
        #expect(model.lists == [original])
        #expect(model.failure != nil)
        #expect(model.pending.isEmpty)
    }

    @Test func createTrimsPutsTheNewListFirstAndReportsSuccess() async {
        let seen = OSAllocatedUnfairLock<[String]>(initialState: [])
        let model = ListsModel(film: 1, library: StubLibrary(
            lists: { [list("old")] },
            create: { title, _ in
                seen.withLock { $0.append(title) }
                return list(title, contains: true, count: 1)
            }
        ))
        await model.load()
        #expect(await model.create(title: "  Noir  ", isPrivate: false))
        #expect(seen.withLock { $0 } == ["Noir"])
        #expect(model.lists?.map(\.id) == ["Noir", "old"])
    }

    @Test func blankTitlesAreNeverSent() async {
        let model = ListsModel(film: 1, library: StubLibrary())
        #expect(await model.create(title: "   ", isPrivate: false) == false)
        #expect(model.failure == nil)
    }

    @Test func aFailedCreateKeepsTheComposerOpen() async {
        let model = ListsModel(film: 1, library: StubLibrary())
        #expect(await model.create(title: "X", isPrivate: false) == false)
        #expect(model.failure != nil)
    }
}

@MainActor
struct LogModelTests {
    private func model(_ log: FilmLog = FilmLog(), save: @escaping @Sendable (LogEntry) async throws -> FilmLog = { _ in FilmLog() }) -> LogModel {
        LogModel(film: film, existing: log, library: StubLibrary(save: save))
    }

    @Test func aNewLogDefaultsToToday() {
        #expect(model().when == .today)
    }

    @Test func reviewLengthIsValidatedOnTrimmedText() {
        let draft = model()
        #expect(draft.problem == nil)
        draft.content = "   short   "
        #expect(draft.problem != nil)
        #expect(!draft.canSave)
        draft.content = String(repeating: "a", count: 10)
        #expect(draft.problem == nil)
        draft.content = String(repeating: "a", count: 801)
        #expect(draft.problem != nil)
    }

    @Test func entryOnlyFlagsSpoilersWhenThereIsAReview() {
        let draft = model()
        draft.spoiler = true
        #expect(draft.entry.isSpoiler == false)
        draft.content = "A long enough review."
        #expect(draft.entry.isSpoiler)
    }

    @Test func noDateSendsNoDay() {
        let draft = model()
        draft.when = .none
        #expect(draft.entry.watchedOn == nil)
    }

    @Test func saveReturnsTheServersLog() async {
        var saved = FilmLog()
        saved.watched = true
        let result = saved
        let draft = model(save: { _ in result })
        let log = await draft.save()
        #expect(log?.watched == true)
        #expect(!draft.saving)
    }

    @Test func aFailedSaveReportsWhyAndReturnsNothing() async {
        let draft = model(save: { _ in throw URLError(.notConnectedToInternet) })
        #expect(await draft.save() == nil)
        #expect(draft.failure != nil)
    }

    @Test func aDraftWithAProblemIsNotSent() async {
        let draft = model(save: { _ in Issue.record("should not be called"); return FilmLog() })
        draft.content = "tiny"
        #expect(await draft.save() == nil)
    }
}
