import SwiftUI

/// Pushed onto a navigation stack; hands the page its dependencies from the environment.
struct PersonView: View {
    let route: PersonRoute
    @Environment(\.services) private var services

    var body: some View {
        PersonScreen(route: route, catalog: services.catalog)
    }
}

private struct PersonScreen: View {
    let route: PersonRoute
    @Environment(\.dismiss) private var dismiss

    @State private var model: PersonModel
    @State private var artwork = HeroArtwork()
    @State private var pickingBackdrop = false
    @State private var titleInBar = false
    @State private var heroReady = false
    @State private var bioOpen = false
    @State private var crew = false

    private nonisolated static let heroShare: CGFloat = 0.66

    init(route: PersonRoute, catalog: any FilmCatalog) {
        self.route = route
        _model = State(initialValue: PersonModel(route: route, catalog: catalog))
    }

    private var tint: Color { artwork.tint }
    private var person: PersonPresentation? { model.person }
    private var failure: String? { model.failure }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 0) {
                hero
                if let person {
                    VStack(alignment: .leading, spacing: 40) {
                        facts(person)
                        biography(person)
                        knownFor(person)
                        filmography(person)
                    }
                    .padding(.top, 28)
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
        .background { ambient }
        .detailPage(
            title: route.name,
            shareURL: URL(string: "https://guffin.fun/person/\(route.id)"),
            heroShare: Self.heroShare,
            tint: tint,
            titleInBar: $titleInBar,
            canPickBackdrop: !(person?.portraitGallery.isEmpty ?? true)
        ) { pickingBackdrop = true }
        .sheet(isPresented: $pickingBackdrop) {
            if let person {
                PicturePicker(style: .portrait, pictures: person.portraitGallery, current: artwork.path, isDefault: Artwork.backdrop(person: route.id) == nil) { choose($0) }
            }
        }
        .task { await load() }
    }

    private var ambient: some View {
        LinearGradient(
            stops: [
                .init(color: tint.mix(with: .black, by: 0.3), location: 0),
                .init(color: tint.mix(with: .black, by: 0.5), location: 0.45),
                .init(color: tint.mix(with: .black, by: 0.75), location: 1),
            ],
            startPoint: .top,
            endPoint: .bottom
        )
        .ignoresSafeArea()
    }

    // MARK: Hero

    private var hero: some View {
        HeroSection(artwork: artwork, share: Self.heroShare, imageWidth: "original", clearUntil: 0.45, onImageReady: { heroReady = true }) {
            masthead
        }
    }

    private var masthead: some View {
        VStack(spacing: 8) {
            Text(route.name)
                .font(.system(size: 44, weight: .heavy))
                .fontWidth(.condensed)
                .multilineTextAlignment(.center)
                .minimumScaleFactor(0.55)
                .lineLimit(2)
                .foregroundStyle(tint.mix(with: .white, by: 0.85))
                .shadow(color: .black.opacity(0.5), radius: 18, y: 6)
            if let line = subtitle {
                Text(line)
                    .font(.subheadline.weight(.semibold))
                    .foregroundStyle(Ink(0.85))
                    .lineLimit(1)
                    .reveal(heroReady, delay: 0.3)
            }
        }
        .frame(maxWidth: .infinity)
    }

    private var subtitle: String? { person?.subtitle }

    // MARK: Facts

    @ViewBuilder
    private func facts(_ person: PersonPresentation) -> some View {
        let rows = person.facts
        let links = person.socialLinks
        if !rows.isEmpty || !links.isEmpty {
            VStack(alignment: .leading, spacing: 20) {
                if !rows.isEmpty {
                    VStack(alignment: .leading, spacing: 18) {
                        ForEach(rows) { row in
                            VStack(alignment: .leading, spacing: 3) {
                                Text(row.label)
                                    .font(.subheadline.weight(.semibold))
                                    .foregroundStyle(Ink(0.95))
                                Text(row.value)
                                    .font(.subheadline)
                                    .foregroundStyle(Ink(0.6))
                            }
                        }
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(.horizontal, 20)
                }
                if !links.isEmpty {
                    SocialRow(links: links)
                }
            }
            .arrives()
        }
    }

    // MARK: Biography

    @ViewBuilder
    private func biography(_ person: PersonPresentation) -> some View {
        let paragraphs = person.paragraphs
        if !paragraphs.isEmpty {
            VStack(alignment: .leading, spacing: 14) {
                SectionHeading(title: "Biography")
                VStack(alignment: .leading, spacing: 10) {
                    JustifiedText(text: paragraphs.joined(separator: "\n"), lines: bioOpen ? 0 : 7)
                    if paragraphs.joined().count > 380 {
                        Button(bioOpen ? "Less" : "More") {
                            withAnimation(Motion.swap) { bioOpen.toggle() }
                        }
                        .font(.footnote.weight(.bold))
                        .foregroundStyle(Ink(0.95))
                        .sensoryFeedback(.selection, trigger: bioOpen)
                    }
                }
                .padding(.horizontal, 20)
            }
            .arrives()
        }
    }

    // MARK: Known for

    @ViewBuilder
    private func knownFor(_ person: PersonPresentation) -> some View {
        let films = person.knownFor
        if !films.isEmpty {
            VStack(alignment: .leading, spacing: 14) {
                SectionHeading(title: "Known For")
                PosterShelf(films: films)
            }
            .arrives()
        }
    }

    // MARK: Filmography

    @ViewBuilder
    private func filmography(_ person: PersonPresentation) -> some View {
        let acting = person.acting
        let behind = person.crew
        let showCrew = crew && !behind.isEmpty || acting.isEmpty
        let entries = showCrew ? behind : acting
        if !entries.isEmpty {
            VStack(alignment: .leading, spacing: 14) {
                HStack(alignment: .center) {
                    SectionHeading(title: "Filmography", note: "\(entries.count)")
                        .padding(.trailing, -20)
                        .contentTransition(.numericText())
                    if !acting.isEmpty && !behind.isEmpty {
                        Picker("Capacity", selection: $crew.animation(Motion.swap)) {
                            Text("Acting").tag(false)
                            Text("Crew").tag(true)
                        }
                        .pickerStyle(.segmented)
                        .fixedSize()
                        .padding(.leading, 12)
                        .padding(.trailing, 20)
                    }
                }

                LazyVStack(alignment: .leading, spacing: 22) {
                    ForEach(showCrew ? person.crewByYear : person.actingByYear) { group in
                        VStack(alignment: .leading, spacing: 10) {
                            Text(group.year)
                                .font(.subheadline.weight(.bold).monospacedDigit())
                                .foregroundStyle(Ink(0.5))
                            ForEach(group.entries) { entry in
                                row(entry)
                            }
                        }
                    }
                }
                .padding(.horizontal, 20)
                .id(showCrew)
                .transition(.blurFade)
            }
        }
    }

    private func row(_ entry: PersonFilmography) -> some View {
        NavigationLink(value: entry.film) {
            HStack(spacing: 14) {
                Poster(path: entry.film.posterPath, width: "w185")
                    .frame(width: 46)
                    .filmZoomSource(entry.film.id)
                VStack(alignment: .leading, spacing: 2) {
                    Text(entry.film.title)
                        .font(.subheadline.weight(.semibold))
                        .foregroundStyle(Ink(0.95))
                        .lineLimit(2)
                    if let detail = entry.detail {
                        Text(detail)
                            .font(.footnote)
                            .foregroundStyle(Ink(0.5))
                            .lineLimit(1)
                    }
                }
                Spacer(minLength: 0)
                Image(systemName: "chevron.right")
                    .font(.caption.weight(.bold))
                    .foregroundStyle(Ink(0.3))
            }
            .contentShape(.rect)
        }
        .buttonStyle(.plain)
    }

    // MARK: Loading

    private func load() async {
        let chosen = Artwork.backdrop(person: route.id)
        show(backdrop: chosen ?? route.profilePath)
        await model.load { loaded in
            if chosen == nil, artwork.path == nil { show(backdrop: loaded.profilePath) }
        }
        if model.person == nil { heroReady = true }
    }

    private func show(backdrop path: String?) {
        artwork.show(path, swatch: TMDB.image(path, width: "w185"))
    }

    private func choose(_ path: String?) {
        Artwork.setBackdrop(path, person: route.id)
        show(backdrop: path ?? person?.profilePath ?? route.profilePath)
    }
}

// MARK: Social

private struct SocialRow: View {
    let links: [PersonDetails.SocialLink]

    var body: some View {
        ScrollView(.horizontal) {
            GlassEffectContainer(spacing: 8) {
                HStack(spacing: 8) {
                    ForEach(links) { link in
                        Link(destination: link.url) {
                            HStack(spacing: 5) {
                                Text(link.label)
                                Image(systemName: "arrow.up.right")
                                    .font(.caption2.weight(.bold))
                                    .foregroundStyle(Ink(0.55))
                            }
                            .font(.footnote.weight(.semibold))
                            .foregroundStyle(Ink(0.95))
                            .padding(.horizontal, 14)
                            .frame(height: 36)
                            .contentShape(.capsule)
                        }
                        .buttonStyle(.plain)
                        .glassEffect(.regular.interactive(), in: .capsule)
                    }
                }
            }
        }
        .contentMargins(.horizontal, 20, for: .scrollContent)
        .scrollIndicators(.hidden)
        .scrollBounceBehavior(.basedOnSize, axes: .horizontal)
    }
}

// MARK: Biography text

/// SwiftUI's Text has no justified alignment, so the biography is set in a UILabel to keep both
/// edges of the column straight.
private struct JustifiedText: UIViewRepresentable {
    let text: String
    let lines: Int
    @Environment(\.self) private var environment

    func makeUIView(context: Context) -> UILabel {
        let label = UILabel()
        label.adjustsFontForContentSizeCategory = true
        label.setContentCompressionResistancePriority(.defaultLow, for: .horizontal)
        return label
    }

    func updateUIView(_ label: UILabel, context: Context) {
        let style = NSMutableParagraphStyle()
        style.alignment = .justified
        style.lineSpacing = 4
        style.paragraphSpacing = 12
        style.hyphenationFactor = 1
        style.lineBreakMode = .byTruncatingTail
        label.numberOfLines = lines
        label.attributedText = NSAttributedString(string: text, attributes: [
            .font: UIFont.preferredFont(forTextStyle: .callout),
            .foregroundColor: UIColor(Color(Ink(0.72).resolve(in: environment))),
            .paragraphStyle: style,
        ])
    }

    func sizeThatFits(_ proposal: ProposedViewSize, uiView label: UILabel, context: Context) -> CGSize? {
        let width = proposal.width ?? 320
        let fitted = label.sizeThatFits(CGSize(width: width, height: .greatestFiniteMagnitude))
        return CGSize(width: width, height: fitted.height)
    }
}
