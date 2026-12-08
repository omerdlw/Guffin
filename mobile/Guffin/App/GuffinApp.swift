import SwiftUI

@main
struct GuffinApp: App {
    @State private var session: Session
    @State private var filmsPath = NavigationPath()
    private let services: Services

    init() {
        URLCache.shared = URLCache(memoryCapacity: 64 << 20, diskCapacity: 512 << 20)
        let tokens = TokenBox()
        let client = APIClient(baseURL: AppConfig.apiBaseURL, tokens: tokens)
        services = Services(client: client)
        _session = State(initialValue: Session(client: client, tokens: tokens))
    }

    var body: some Scene {
        WindowGroup {
            TabView {
                Tab("Films", systemImage: "film.stack") {
                    NavigationStack(path: $filmsPath) {
                        FilmsView(title: "Trending") { try await services.catalog.list(.trending, page: $0) }
                            .filmDestinations()
                            .profileDestinations()
                    }
                }
                Tab("Friends", systemImage: "person.2") {
                    NavigationStack {
                        MemberGate { FriendsView() }
                            .filmDestinations()
                            .profileDestinations()
                    }
                }
                Tab("Explore", systemImage: "magnifyingglass", role: .search) {
                    ExploreView()
                }
                Tab("Library", systemImage: "rectangle.stack.person.crop") {
                    NavigationStack {
                        ProfileView()
                            .filmDestinations()
                            .profileDestinations()
                    }
                }
            }
            .tabBarMinimizeBehavior(.onScrollDown)
            .environment(session)
            .environment(\.services, services)
            .preferredColorScheme(.dark)
            .task { await session.restore() }
            #if DEBUG
            .task {
                if let id = DebugOverrides.openFilmID, filmsPath.isEmpty, let film = try? await services.catalog.film(id: id), filmsPath.isEmpty {
                    filmsPath.append(FilmSummary(id: film.id, title: film.title, posterPath: film.posterPath, backdropPath: film.backdropPath, releaseDate: film.releaseDate))
                }
            }
            #endif
        }
    }
}

extension UINavigationController: @retroactive UIGestureRecognizerDelegate {
    override open func viewDidLoad() {
        super.viewDidLoad()
        interactivePopGestureRecognizer?.delegate = self
    }

    public func gestureRecognizerShouldBegin(_ gestureRecognizer: UIGestureRecognizer) -> Bool {
        viewControllers.count > 1
    }
}
    