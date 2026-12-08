import SwiftUI

/// Everything a screen may ask the backend for. Views read it from the environment instead of
/// reaching for globals, so previews and tests can substitute their own.
nonisolated struct Services: Sendable {
    let catalog: any FilmCatalog
    let library: any LibraryService
    let community: any CommunityService
    let social: any SocialService

    init(catalog: any FilmCatalog, library: any LibraryService, community: any CommunityService, social: any SocialService) {
        self.catalog = catalog
        self.library = library
        self.community = community
        self.social = social
    }

    init(client: APIClient) {
        self.init(
            catalog: APIFilmCatalog(client: client),
            library: APILibraryService(client: client),
            community: APICommunityService(client: client),
            social: APISocialService(client: client)
        )
    }
}

extension EnvironmentValues {
    @Entry var services = Services(client: APIClient(baseURL: AppConfig.apiBaseURL, tokens: TokenBox()))
}
