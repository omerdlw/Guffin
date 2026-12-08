import SwiftUI

/// What a person page has loaded. The view keeps only presentation state.
@Observable
final class PersonModel {
    let route: PersonRoute

    private(set) var person: PersonPresentation?
    private(set) var failure: String?

    @ObservationIgnored private let catalog: any FilmCatalog

    init(route: PersonRoute, catalog: any FilmCatalog) {
        self.route = route
        self.catalog = catalog
    }

    /// `onDetail` runs the moment the person arrives, before the page animates in. On failure,
    /// `failure` is set and `person` stays nil.
    func load(onDetail: (PersonDetails) -> Void) async {
        do {
            let loaded = try await catalog.person(id: route.id)
            onDetail(loaded)
            let presentation = PersonPresentation(loaded)
            withAnimation(Motion.reveal) { person = presentation }
        } catch {
            failure = error.friendlyMessage
        }
    }
}
