import SwiftUI

struct FilmSections: View {
    let film: FilmPresentation
    let tint: Color
    let popularReviews: [MemberReview]
    let recentReviews: [MemberReview]
    let reviewTotal: Int
    let lists: [PopularList]
    let neighbours: Neighbours
    let showPeople: (PeopleSheet.Tab) -> Void
    let setBackdrop: (String) -> Void

    @State private var viewing: GalleryViewer.Selection?
    @State private var reading: MemberReview?
    @Namespace private var gallery

    var body: some View {
        VStack(alignment: .leading, spacing: 44) {
            if !film.orderedCast.isEmpty || !film.directors.isEmpty {
                section("Cast & Crew", action: { showPeople(.cast) }) {
                    CastStrip(people: castAndCrew, tint: tint)
                }
            }

            if !film.youtubeVideos.isEmpty {
                VideosBlock(videos: film.youtubeVideos)
                    .arrives()
            }

            if !film.backdropGallery.isEmpty || !film.posterGallery.isEmpty {
                GalleryBlock(film: film, namespace: gallery, setBackdrop: setBackdrop) { viewing = $0 }
                    .arrives()
            }

            if !popularReviews.isEmpty {
                section("Popular Reviews", note: reviewTotal > 0 ? "\(reviewTotal)" : nil) {
                    ReviewCarousel(reviews: popularReviews, tint: tint) { reading = $0 }
                }
            }
            if !recentReviews.isEmpty {
                section("Recent Reviews") {
                    ReviewCarousel(reviews: recentReviews, tint: tint) { reading = $0 }
                }
            }

            if let collection = neighbours.collection {
                section(collection.title) { PosterShelf(films: collection.films) }
            }

            if !lists.isEmpty {
                section("Popular Lists") { ListShelf(lists: lists) }
            }

            if let director = neighbours.director {
                section(director.title) { PosterShelf(films: director.films) }
            }
            if let star = neighbours.star {
                section(star.title) { PosterShelf(films: star.films) }
            }
            if !neighbours.similar.isEmpty {
                section("More Like This") { PosterShelf(films: neighbours.similar) }
            }

            if !facts.isEmpty {
                section("Information") {
                    InformationBlock(facts: facts, companies: Array((film.productionCompanies ?? []).prefix(6)))
                        .padding(.horizontal, 20)
                }
            }
        }
        .fullScreenCover(item: $viewing) { selection in
            GalleryViewer(selection: selection)
                .navigationTransition(.zoom(sourceID: selection.start.id, in: gallery))
        }
        .sheet(item: $reading) { review in
            ReviewSheet(review: review, film: film.title, tint: tint)
        }
    }

    private func section<Content: View>(
        _ title: String,
        note: String? = nil,
        action: (() -> Void)? = nil,
        @ViewBuilder content: () -> Content
    ) -> some View {
        VStack(alignment: .leading, spacing: 14) {
            SectionHeading(title: title, note: note, action: action)
            content()
        }
        .arrives()
    }

    private var castAndCrew: [CastStrip.Person] {
        var people: [CastStrip.Person] = film.directors.prefix(2).map {
            .init(id: "d\($0.id)", personID: $0.id, name: $0.name, role: "Director", path: $0.profilePath)
        }
        people += film.orderedCast.prefix(16).map {
            .init(id: "c\($0.id)", personID: $0.id, name: $0.name, role: $0.character ?? "", path: $0.profilePath)
        }
        return people
    }

    private var facts: [InformationBlock.Fact] {
        var facts: [InformationBlock.Fact] = []
        let directors = film.directors
        if !directors.isEmpty {
            facts.append(.init(label: directors.count > 1 ? "Directors" : "Director", value: directors.prefix(3).map(\.name).joined(separator: "\n")))
        }
        let writers = film.writers
        if !writers.isEmpty {
            facts.append(.init(label: writers.count > 1 ? "Writers" : "Writer", value: writers.prefix(3).map(\.name).joined(separator: "\n")))
        }
        if let date = film.releaseDate?.day {
            facts.append(.init(label: "Released", value: date.formatted(date: .long, time: .omitted)))
        }
        if let minutes = film.runtime, minutes > 0 {
            facts.append(.init(label: "Runtime", value: "\(minutes) minutes"))
        }
        if let code = film.originalLanguage, let language = Locale(identifier: "en").localizedString(forLanguageCode: code) {
            facts.append(.init(label: "Language", value: language))
        }
        if let original = film.originalTitle, original != film.title, !original.isEmpty {
            facts.append(.init(label: "Original Title", value: original))
        }
        if let status = film.status, status != "Released", status != "Unknown" {
            facts.append(.init(label: "Status", value: status))
        }
        if let budget = film.budget, budget > 0 {
            facts.append(.init(label: "Budget", value: Self.money(budget)))
        }
        if let revenue = film.revenue, revenue > 0 {
            facts.append(.init(label: "Box Office", value: Self.money(revenue)))
        }
        return facts
    }

    private static func money(_ value: Int) -> String {
        "$" + Double(value).formatted(.number.notation(.compactName).precision(.fractionLength(0...1)).locale(Locale(identifier: "en_US")))
    }
}
