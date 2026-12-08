import SwiftUI

/// The viewer's lists as they relate to one film: which contain it, toggling membership, and
/// making a new list with the film already in it.
@Observable
final class ListsModel {
    private(set) var lists: [MyList]?
    private(set) var pending: Set<String> = []
    private(set) var saving = false
    var failure: String?

    /// Set once the lists have loaded and there are none, so the sheet can open the composer.
    private(set) var startsWithComposer = false

    @ObservationIgnored private let filmID: Int
    @ObservationIgnored private let library: any LibraryService

    init(film: Int, library: any LibraryService) {
        self.filmID = film
        self.library = library
    }

    var containingCount: Int { lists?.filter(\.contains).count ?? 0 }

    static func trimmed(_ title: String) -> String {
        title.trimmingCharacters(in: .whitespaces)
    }

    func load() async {
        do {
            let loaded = try await library.lists(film: filmID)
            withAnimation(Motion.reveal) { lists = loaded }
            startsWithComposer = loaded.isEmpty
        } catch is CancellationError {
            return
        } catch {
            withAnimation(Motion.reveal) { lists = [] }
            failure = error.friendlyMessage
        }
    }

    /// Optimistic: flips membership at once and restores the list if the server refuses.
    func toggle(_ list: MyList) async {
        guard !pending.contains(list.id), let index = lists?.firstIndex(where: { $0.id == list.id }) else { return }
        let active = !list.contains
        withAnimation(Motion.swap) {
            lists?[index].contains = active
            lists?[index].itemsCount += active ? 1 : -1
            pending.insert(list.id)
        }
        defer { withAnimation(Motion.swap) { _ = pending.remove(list.id) } }
        do {
            replace(list.id, with: try await library.setList(list.id, film: filmID, active: active))
        } catch {
            replace(list.id, with: list)
            failure = error.friendlyMessage
        }
    }

    /// Returns whether the list was made, so the composer knows to close.
    func create(title: String, isPrivate: Bool) async -> Bool {
        let title = Self.trimmed(title)
        guard !title.isEmpty, !saving else { return false }
        saving = true
        defer { saving = false }
        do {
            let made = try await library.createList(title: title, isPrivate: isPrivate, film: filmID)
            withAnimation(Motion.reveal) { lists = [made] + (lists ?? []) }
            return true
        } catch {
            failure = error.friendlyMessage
            return false
        }
    }

    private func replace(_ id: String, with list: MyList) {
        guard let at = lists?.firstIndex(where: { $0.id == id }) else { return }
        withAnimation(Motion.swap) { lists?[at] = list }
    }
}
