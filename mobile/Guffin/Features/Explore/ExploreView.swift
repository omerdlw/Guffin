import SwiftUI

struct ExploreView: View {
    @Environment(\.services) private var services
    @State private var path = NavigationPath()
    @State private var query = ""
    @State private var year: Int?
    @State private var recents = RecentSearches()
    @State private var search: PagedFilms?

    private static let years = Array((1900...Calendar.current.component(.year, from: .now) + 1).reversed())

    private var trimmed: String {
        query.trimmingCharacters(in: .whitespacesAndNewlines)
    }

    private var searchKey: String {
        "\(trimmed)|\(year ?? 0)"
    }

    var body: some View {
        NavigationStack(path: $path) {
            Group {
                if trimmed.isEmpty {
                    BrowseView(catalog: services.catalog)
                } else {
                    resultsList
                }
            }
            .navigationTitle("Explore")
            .searchable(text: $query, prompt: "Films")
            .searchSuggestions { suggestions }
            .onSubmit(of: .search) { recents.remember(trimmed) }
            .toolbar {
                if !trimmed.isEmpty {
                    ToolbarItem(placement: .topBarTrailing) { filterMenu }
                }
            }
            .task(id: searchKey) { await runSearch() }
            .filmDestinations()
        }
    }

    @ViewBuilder
    private var suggestions: some View {
        if trimmed.isEmpty && !recents.terms.isEmpty {
            Section {
                ForEach(recents.terms, id: \.self) { term in
                    Label(term, systemImage: "clock.arrow.circlepath")
                        .searchCompletion(term)
                }
            } header: {
                HStack {
                    Text("Recent")
                    Spacer()
                    Button("Clear") { recents.clear() }
                        .font(.subheadline)
                }
            }
        }
    }

    private var filterMenu: some View {
        Menu {
            Picker("Release year", selection: $year) {
                Text("Any year").tag(Int?.none)
                ForEach(Self.years, id: \.self) { year in
                    Text(String(year)).tag(Int?.some(year))
                }
            }
            .pickerStyle(.menu)
        } label: {
            Label("Filter", systemImage: year == nil
                ? "line.3.horizontal.decrease"
                : "line.3.horizontal.decrease.circle.fill")
        }
    }

    private var resultsList: some View {
        let results = search?.films ?? []
        return List {
            if let year {
                HStack {
                    Text("Released in \(String(year))")
                        .foregroundStyle(.secondary)
                    Spacer()
                    Button("Any year") { self.year = nil }
                        .buttonStyle(.glass)
                        .controlSize(.small)
                }
                .listRowSeparator(.hidden)
            }
            ForEach(results) { film in
                Button {
                    recents.remember(trimmed)
                    path.append(film)
                } label: {
                    SearchRow(film: film)
                        .contentShape(.rect)
                }
                .buttonStyle(.plain)
                .onAppear { Task { await search?.loadMore(whenShowing: film) } }
            }
            if search?.isLoading == true {
                ProgressView()
                    .frame(maxWidth: .infinity)
                    .listRowBackground(Color.clear)
                    .listRowSeparator(.hidden)
            }
        }
        .listStyle(.plain)
        .scrollDismissesKeyboard(.immediately)
        .overlay {
            if let search, !search.isLoading, results.isEmpty {
                if let failure = search.failure {
                    ContentUnavailableView {
                        Label("Couldn't search", systemImage: "wifi.exclamationmark")
                    } description: {
                        Text(failure)
                    } actions: {
                        Button("Try again") { Task { await search.loadMore() } }
                            .buttonStyle(.glass)
                    }
                } else if search.reachedEnd {
                    ContentUnavailableView.search(text: trimmed)
                }
            }
        }
    }

    /// Debounces typing, then starts a fresh paged search; a new term replaces the old one outright.
    private func runSearch() async {
        search = nil
        guard !trimmed.isEmpty else { return }
        do {
            try await Task.sleep(for: .milliseconds(300))
        } catch {
            return
        }
        let term = trimmed
        let year = year
        let catalog = services.catalog
        let paged = PagedFilms { try await catalog.search(term, year: year, page: $0) }
        search = paged
        await paged.loadMore()
    }
}

#if DEBUG
#Preview("Offline") {
    ExploreView()
        .environment(\.services, .offline)
        .preferredColorScheme(.dark)
}
#endif
