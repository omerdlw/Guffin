import SwiftUI

/// Pushed onto a navigation stack; hands the page its dependencies from the environment.
struct FilmView: View {
    let summary: FilmSummary
    @Environment(Session.self) private var session
    @Environment(\.services) private var services

    var body: some View {
        FilmScreen(summary: summary, services: services, session: session)
    }
}

private struct FilmScreen: View {
    let summary: FilmSummary
    @Environment(Session.self) private var session
    @Environment(\.dismiss) private var dismiss

    @State private var model: FilmModel
    private let services: Services

    @State private var artwork = HeroArtwork()
    @State private var pickingBackdrop = false
    @State private var titleInBar = false
    @State private var overviewOpen = false
    @State private var settled = false
    @State private var heroReady = false
    @State private var logging = false
    @State private var listing = false
    @State private var listAfterLog = false
    @State private var listPending = false
    @State private var detailArrived = false
    @State private var confirmingRemoval = false
    @State private var askingToSignIn = false
    @State private var people: PeopleSheet.Tab?
    @State private var position = ScrollPosition(edge: .top)
    @Namespace private var actionGlass

    private nonisolated static let heroShare: CGFloat = 0.72
    private static let actionSpring = Animation.spring(duration: 0.55, bounce: 0.15)

    init(summary: FilmSummary, services: Services, session: Session) {
        self.summary = summary
        self.services = services
        _model = State(initialValue: FilmModel(summary: summary, services: services, isSignedIn: { [session] in session.token != nil }))
    }

    private var tint: Color { artwork.tint }
    private var film: FilmPresentation? { model.film }
    private var failure: String? { model.failure }
    private var stats: FilmStats? { model.stats }
    private var ratings: [OutsideRating] { model.ratings }
    private var log: FilmLog? { model.log }
    private var busy: Bool { model.busy }
    private var isReleased: Bool { model.isReleased }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 0) {
                hero
                if let film {
                    lead(film)
                    FilmSections(
                        film: film,
                        tint: tint,
                        popularReviews: model.popularReviews,
                        recentReviews: model.recentReviews,
                        reviewTotal: model.reviewTotal,
                        lists: model.lists,
                        neighbours: model.neighbours,
                        showPeople: { people = $0 },
                        setBackdrop: { choose($0) }
                    )
                    .padding(.top, 44)
                    .transition(.blurRise)
                } else if let failure {
                    Text(failure)
                        .font(.callout)
                        .foregroundStyle(Ink(0.6))
                        .frame(maxWidth: .infinity)
                        .padding(32)
                } else {
                    ProgressView()
                        .frame(maxWidth: .infinity)
                        .padding(48)
                }
            }
            .padding(.bottom, 64)
        }
        .scrollPosition($position)
        .background { ambient }
        .detailPage(
            title: summary.title,
            shareURL: URL(string: "https://guffin.fun/movie/\(summary.id)"),
            heroShare: Self.heroShare,
            tint: tint,
            titleInBar: $titleInBar,
            canPickBackdrop: !(film?.backdropGallery.isEmpty ?? true)
        ) { pickingBackdrop = true }
        .sheet(isPresented: $pickingBackdrop) {
            if let film {
                PicturePicker(style: .backdrop, pictures: film.backdropGallery, current: artwork.path, isDefault: Artwork.backdrop(film: summary.id) == nil) { choose($0) }
            }
        }
        .sheet(isPresented: $logging) {
            LogSheet(film: summary, log: log ?? FilmLog(), tint: tint, services: services) { saved in
                Task { await model.logSaved(saved) }
            }
        }
        .onChange(of: logging) { _, open in
            guard !open, listAfterLog else { return }
            listAfterLog = false
            listPending = log?.watched == true
        }
        // Waits for the log sheet to finish dismissing before the lists sheet comes up; leaving
        // the page cancels the wait.
        .task(id: listPending) {
            guard listPending else { return }
            try? await Task.sleep(for: .milliseconds(450))
            guard !Task.isCancelled else { return }
            listPending = false
            listing = true
        }
        // The hero reveals on its own if the backdrop never reports in.
        .task(id: detailArrived) {
            guard detailArrived else { return }
            try? await Task.sleep(for: .seconds(2.5))
            guard !Task.isCancelled else { return }
            heroReady = true
            guard let y = DebugOverrides.filmScrollOffset else { return }
            try? await Task.sleep(for: .milliseconds(3500))
            guard !Task.isCancelled else { return }
            position.scrollTo(y: y)
        }
        .sheet(isPresented: $listing) {
            ListsSheet(film: summary, tint: tint, services: services)
        }
        .sheet(item: $people) { tab in
            if let film {
                PeopleSheet(film: film, tab: tab)
            }
        }
        .confirmationDialog("Remove from Watched?", isPresented: $confirmingRemoval, titleVisibility: .visible) {
            Button("Remove", role: .destructive) { Task { await model.removeFromWatched() } }
        } message: {
            Text("Your diary entries, like and review for this film go too.")
        }
        .alert("Sign in to keep track of films", isPresented: $askingToSignIn) {
            Button("OK", role: .cancel) {}
        } message: {
            Text("Open the Profile tab to sign in, then your watchlist and diary follow you to the web too.")
        }
        .failureAlert($model.actionFailure)
        .task { await load() }
        .task(id: session.token) { await model.loadMine() }
    }

    private var ambient: some View {
        ZStack {
            LinearGradient(
                stops: [
                    .init(color: tint.mix(with: .black, by: 0.3), location: 0),
                    .init(color: tint.mix(with: .black, by: 0.45), location: 0.4),
                    .init(color: tint.mix(with: .black, by: 0.72), location: 1),
                ],
                startPoint: .top,
                endPoint: .bottom
            )
            RadialGradient(
                colors: [tint.mix(with: .white, by: 0.12).opacity(0.5), .clear],
                center: UnitPoint(x: 0.5, y: 0.66),
                startRadius: 0,
                endRadius: 460
            )
            RadialGradient(
                colors: [tint.mix(with: .white, by: 0.05).opacity(0.3), .clear],
                center: UnitPoint(x: 0.1, y: 1),
                startRadius: 0,
                endRadius: 380
            )
        }
        .ignoresSafeArea()
    }

    // MARK: Hero

    private var hero: some View {
        HeroSection(artwork: artwork, share: Self.heroShare, imageWidth: "w1280", onImageReady: { heroReady = true }) {
            masthead
        }
    }

    private var masthead: some View {
        VStack(spacing: 16) {
            wordmark
            meta
                .reveal(film != nil && heroReady, delay: 0.3)
        }
        .frame(maxWidth: .infinity)
    }

    @ViewBuilder
    private var wordmark: some View {
        if let logo = film?.logo {
            let width: CGFloat = logo.aspectRatio > 3 ? 300 : (logo.aspectRatio > 1.8 ? 260 : 200)
            HeroLogo(
                url: TMDB.image(logo.filePath, width: "w500"),
                color: tint.mix(with: .white, by: 0.82),
                size: CGSize(width: width, height: min(118, width / logo.aspectRatio)),
                ready: heroReady
            )
            .accessibilityLabel(summary.title)
        } else if film != nil || failure != nil {
            HeroTitle(title: summary.title, color: tint.mix(with: .white, by: 0.85), ready: heroReady)
        } else {
            Color.clear.frame(height: 90)
        }
    }


    private var meta: some View {
        VStack(spacing: 8) {
            HStack(spacing: 7) {
                ForEach(Array(metaFacts.enumerated()), id: \.offset) { index, fact in
                    if index > 0 {
                        Circle().fill(Ink(0.4)).frame(width: 3, height: 3)
                    }
                    Text(fact)
                }
                if let rating = film?.certification {
                    Text(rating)
                        .font(.caption2.weight(.bold))
                        .padding(.horizontal, 5)
                        .padding(.vertical, 2)
                        .overlay { RoundedRectangle(cornerRadius: 4).strokeBorder(Ink(0.5), lineWidth: 1) }
                        .padding(.leading, 3)
                }
            }
            .font(.subheadline.weight(.semibold))
            .foregroundStyle(Ink(0.85))

            if let genres = film?.genres, !genres.isEmpty {
                ViewThatFits(in: .horizontal) {
                    genreLine(genres.prefix(4))
                    genreLine(genres.prefix(3))
                    genreLine(genres.prefix(2))
                }
            }
        }
        .lineLimit(1)
    }

    private func genreLine(_ genres: ArraySlice<Film.Genre>) -> some View {
        HStack(spacing: 7) {
            ForEach(Array(genres.enumerated()), id: \.element.id) { index, genre in
                if index > 0 {
                    Circle().fill(Ink(0.3)).frame(width: 3, height: 3)
                }
                NavigationLink(value: genre) {
                    Text(genre.name)
                }
                .buttonStyle(.plain)
            }
        }
        .font(.subheadline)
        .foregroundStyle(Ink(0.6))
        .fixedSize()
    }

    private var metaFacts: [String] {
        var facts: [String] = []
        if let release = summary.releaseDate ?? film?.releaseDate, let date = release.day {
            let year = Calendar.current.component(.year, from: date)
            if year >= Calendar.current.component(.year, from: .now) {
                facts.append(date.formatted(.dateTime.day().month(.abbreviated).year()))
            } else {
                facts.append(String(year))
            }
        }
        if let minutes = film?.runtime, minutes > 0 {
            facts.append(minutes >= 60 ? (minutes % 60 == 0 ? "\(minutes / 60)h" : "\(minutes / 60)h \(minutes % 60)m") : "\(minutes)m")
        }
        if let code = film?.originalLanguage, code != "en", let language = Locale(identifier: "en").localizedString(forLanguageCode: code) {
            facts.append(language)
        }
        return facts
    }

    // MARK: Lead

    private func lead(_ film: FilmPresentation) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            actions
                .padding(.horizontal, 20)
                .padding(.top, 22)
                .reveal(settled && heroReady, delay: 0.4)

            if let line = logLine {
                Button { openLog() } label: {
                    HStack(spacing: 6) {
                        Text(line)
                        Image(systemName: "chevron.right").font(.caption2.bold())
                    }
                    .font(.footnote.weight(.medium))
                    .foregroundStyle(Ink(0.65))
                    .frame(maxWidth: .infinity)
                }
                .buttonStyle(.plain)
                .padding(.top, 12)
                .reveal(settled && heroReady, delay: 0.4)
                .transition(.blurRise)
            }

            if !scoreColumns.isEmpty {
                ScoreStrip(columns: scoreColumns, ready: settled && heroReady)
                    .padding(.top, 26)
                    .reveal(settled && heroReady, delay: 0.5)
            }

            overview(film)
                .padding(.horizontal, 20)
                .padding(.top, 26)
                .reveal(settled && heroReady, delay: 0.6)

            credits(film)
                .padding(.horizontal, 20)
                .padding(.top, 18)
                .reveal(settled && heroReady, delay: 0.7)
        }
        .animation(Self.actionSpring, value: log)
        .onAppear { settled = true }
    }

    @ViewBuilder
    private func overview(_ film: FilmPresentation) -> some View {
        let text = film.overview ?? ""
        VStack(alignment: .leading, spacing: 8) {
            if let tagline = film.tagline, !tagline.isEmpty {
                Text(tagline)
                    .font(.headline)
                    .foregroundStyle(Ink(0.96))
            }
            if !text.isEmpty {
                Text(text)
                    .font(.callout)
                    .foregroundStyle(Ink(0.72))
                    .lineSpacing(3)
                    .lineLimit(overviewOpen ? nil : 4)
                    .fixedSize(horizontal: false, vertical: true)
                    .contentTransition(.opacity)
                if text.count > 220 {
                    Button(overviewOpen ? "Less" : "More") {
                        withAnimation(Motion.swap) { overviewOpen.toggle() }
                    }
                    .font(.footnote.weight(.bold))
                    .foregroundStyle(Ink(0.95))
                    .sensoryFeedback(.selection, trigger: overviewOpen)
                }
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private func credits(_ film: FilmPresentation) -> some View {
        let directors = film.directors.prefix(2).map(\.name)
        let stars = film.orderedCast.prefix(3).map(\.name)
        return VStack(alignment: .leading, spacing: 5) {
            if !directors.isEmpty {
                creditLine(directors.count > 1 ? "Directors" : "Director", directors.joined(separator: ", "))
            }
            if !stars.isEmpty {
                ViewThatFits(in: .horizontal) {
                    creditLine("Starring", stars.joined(separator: ", ")).fixedSize()
                    creditLine("Starring", stars.prefix(2).joined(separator: ", ")).fixedSize()
                    creditLine("Starring", stars.joined(separator: ", "))
                }
            }
        }
        .font(.footnote)
    }

    private func creditLine(_ label: String, _ value: String) -> some View {
        Text("\(Text(label).fontWeight(.semibold).foregroundStyle(Ink(0.95)))  \(Text(value).foregroundStyle(Ink(0.6)))")
            .lineLimit(2)
    }

    private var scoreColumns: [ScoreStrip.Column] {
        var columns: [ScoreStrip.Column] = []
        let number = FloatingPointFormatStyle<Double>.number.precision(.fractionLength(1)).locale(Locale(identifier: "en_US"))
        if let average = stats?.ratingAverage, (stats?.reviewsCount ?? 0) + (stats?.watchedCount ?? 0) > 0 {
            columns.append(.init(id: "guffin", value: average.formatted(number), mark: .guffin))
        }
        for rating in ratings {
            columns.append(.init(id: rating.source, value: rating.value, mark: .brand(rating.brandAsset)))
        }
        if let vote = film?.voteAverage, vote > 0, (film?.voteCount ?? 0) > 0 {
            columns.append(.init(id: "tmdb", value: vote.formatted(number), mark: .wordmark("brand-tmdb")))
        }
        if let stats {
            let compact = IntegerFormatStyle<Int>.number.notation(.compactName)
            if stats.watchedCount > 0 {
                columns.append(.init(id: "watched", value: stats.watchedCount.formatted(compact), mark: .symbol("eye.fill", "Watched")))
            }
            if stats.likedCount > 0 {
                columns.append(.init(id: "likes", value: stats.likedCount.formatted(compact), mark: .symbol("heart.fill", "Likes")))
            }
            if let listed = stats.listedCount, listed > 0 {
                columns.append(.init(id: "lists", value: listed.formatted(compact), mark: .symbol("list.bullet", "Lists")))
            }
        }
        return columns
    }

    // MARK: Actions

    private var actions: some View {
        let watched = log?.watched == true
        let listed = log?.watchlist == true
        return GlassEffectContainer(spacing: 10) {
            HStack(spacing: 10) {
                if isReleased {
                    roundButton("Add to Lists", symbol: "text.badge.plus", on: false) { openLists() }
                        .glassEffectID("lists", in: actionGlass)
                }

                if watched {
                    watchedPill
                } else if listed {
                    Button { Task { await toggleWatchlist() } } label: {
                        actionLabel("In Watchlist", symbol: "bookmark.fill")
                    }
                    .buttonStyle(.plain)
                    .glassEffect(.regular.tint(onTint).interactive(), in: .capsule)
                    .glassEffectID("watchlist", in: actionGlass)
                    .transition(.blurFade)
                } else if isReleased {
                    Button { openLog() } label: {
                        actionLabel("Watched…", symbol: "eye")
                    }
                    .buttonStyle(.plain)
                    .glassEffect(.regular.tint(primaryTint).interactive(), in: .capsule)
                    .glassEffectID("primary", in: actionGlass)
                    .transition(.blurFade)

                    roundButton("Add to Watchlist", symbol: "bookmark", on: false) {
                        Task { await toggleWatchlist() }
                    }
                    .glassEffectID("watchlist", in: actionGlass)
                    .transition(.blurFade)
                } else {
                    Button { Task { await toggleWatchlist() } } label: {
                        actionLabel("Add to Watchlist", symbol: "bookmark")
                    }
                    .buttonStyle(.plain)
                    .glassEffect(.regular.tint(primaryTint).interactive(), in: .capsule)
                    .glassEffectID("watchlist", in: actionGlass)
                    .transition(.blurFade)
                }
            }
            .disabled(busy)
            .sensoryFeedback(.success, trigger: listed) { old, new in !old && new }
            .sensoryFeedback(.impact(weight: .light), trigger: listed) { old, new in old && !new }
        }
        .animation(Self.actionSpring, value: listed)
        .animation(Self.actionSpring, value: watched)
    }

    private var primaryTint: Color {
        tint.mix(with: .white, by: 0.2).opacity(0.55)
    }

    private var onTint: Color {
        tint.mix(with: .white, by: 0.15).opacity(0.75)
    }

    private func actionLabel(_ title: String, symbol: String) -> some View {
        Label(title, systemImage: symbol)
            .font(.headline)
            .lineLimit(1)
            .minimumScaleFactor(0.85)
            .contentTransition(.symbolEffect(.replace))
            .id(title)
            .transition(.blurFade)
            .frame(maxWidth: .infinity)
            .frame(height: 54)
            .contentShape(.capsule)
    }

    private func roundButton(_ label: String, symbol: String, on: Bool, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Image(systemName: symbol)
                .font(.system(size: 19, weight: .semibold))
                .contentTransition(.symbolEffect(.replace.magic(fallback: .downUp)))
                .symbolEffect(.bounce, value: on)
                .frame(width: 54, height: 54)
                .contentShape(.circle)
        }
        .buttonStyle(.plain)
        .glassEffect(on ? .regular.tint(onTint).interactive() : .regular.interactive(), in: .circle)
        .accessibilityLabel(label)
    }

    private var watchedPill: some View {
        Button { openLog() } label: {
            actionLabel("Watched", symbol: "checkmark.circle.fill")
        }
        .buttonStyle(.plain)
        .overlay(alignment: .trailing) {
            Menu {
                Button("Log again", systemImage: "arrow.counterclockwise") { openLog() }
                Button("Remove from Watched", systemImage: "trash", role: .destructive) {
                    confirmingRemoval = true
                }
            } label: {
                Image(systemName: "ellipsis")
                    .font(.headline)
                    .frame(width: 60, height: 54)
                    .contentShape(.rect)
            }
        }
        .glassEffect(.regular.tint(onTint).interactive(), in: .capsule)
        .glassEffectID("primary", in: actionGlass)
        .sensoryFeedback(.success, trigger: log?.watched)
    }

    private var logLine: String? {
        guard let log, log.watched else { return nil }
        var parts: [String] = []
        if let rating = log.review?.rating {
            parts.append("★ " + rating.formatted(.number.precision(.fractionLength(0...1))))
        }
        if log.liked { parts.append("♥") }
        if let last = log.lastWatchedOn?.day {
            parts.append(last.formatted(date: .abbreviated, time: .omitted))
        }
        if log.diaryCount > 1 { parts.append("\(log.diaryCount)×") }
        if let review = log.review, !review.content.isEmpty { parts.append("Reviewed") }
        return parts.isEmpty ? "Add a rating or review" : parts.joined(separator: " · ")
    }

    private func openLists() {
        if session.token == nil {
            askingToSignIn = true
        } else if log?.watched == true {
            listing = true
        } else {
            listAfterLog = true
            logging = true
        }
    }

    private func openLog() {
        if session.token == nil {
            askingToSignIn = true
        } else {
            logging = true
        }
    }

    private func toggleWatchlist() async {
        guard model.isSignedIn else {
            askingToSignIn = true
            return
        }
        await model.toggleWatchlist()
    }

    // MARK: Loading

    private func load() async {
        let chosen = Artwork.backdrop(film: summary.id)
        if let chosen { show(backdrop: chosen) }

        await model.load { film in
            if chosen == nil { show(backdrop: Artwork.randomBackdrop(of: film) ?? summary.backdropPath) }
            detailArrived = true
        }
        if model.film == nil {
            if chosen == nil { show(backdrop: summary.backdropPath) }
            heroReady = true
        }
    }

    private func show(backdrop path: String?) {
        artwork.show(path, swatch: TMDB.image(path, width: "w300") ?? TMDB.image(summary.posterPath, width: "w154"))
    }

    private func choose(_ path: String?) {
        Artwork.setBackdrop(path, film: summary.id)
        if let path {
            show(backdrop: path)
        } else if let film {
            show(backdrop: Artwork.randomBackdrop(of: film))
        }
    }
}
