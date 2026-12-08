import Foundation

struct Neighbours {
    struct Row {
        let title: String
        let films: [FilmSummary]
    }

    var collection: Row?
    var director: Row?
    var star: Row?
    var similar: [FilmSummary] = []

    static func load(for film: FilmPresentation, catalog: any FilmCatalog) async -> Neighbours {
        let directors = Array(film.directors.prefix(2))
        let directorIDs = Set(directors.map(\.id))
        let lead = film.orderedCast.first { !directorIDs.contains($0.id) }

        let collectionID = film.belongsToCollection?.id
        async let collection: FilmCollection? = {
            guard let id = collectionID else { return nil }
            return try? await catalog.collection(id: id)
        }()
        async let directorCredits: [CareerFilm] = withTaskGroup(of: [CareerFilm].self) { group in
            for director in directors {
                let id = director.id
                group.addTask { (try? await catalog.credits(person: id))?.crew.filter { $0.job == "Director" } ?? [] }
            }
            var all: [CareerFilm] = []
            for await films in group { all += films }
            return all
        }
        async let leadCredits: PersonCredits? = {
            guard let id = lead?.id else { return nil }
            return try? await catalog.credits(person: id)
        }()

        var result = Neighbours()
        var shown: Set<Int> = [film.id]

        if let collection = await collection {
            let parts = collection.parts
                .filter { $0.id != film.id }
                .sorted { ($0.releaseDate ?? "9999") < ($1.releaseDate ?? "9999") }
            if !parts.isEmpty {
                result.collection = Row(title: collection.name, films: parts)
                shown.formUnion(parts.map(\.id))
            }
        }

        let directorFilms = rankCareer(await directorCredits, excluding: shown)
        if directorFilms.count >= 2 {
            result.director = Row(title: "More from \(directors.map(\.name).joined(separator: " & "))", films: directorFilms.map(\.summary))
            shown.formUnion(directorFilms.map(\.id))
        }

        if let lead, let credits = await leadCredits {
            let starFilms = rankCareer(credits.cast.filter { ($0.order ?? 99) <= 3 }, excluding: shown)
            if starFilms.count >= 2 {
                result.star = Row(title: "More with \(lead.name)", films: starFilms.map(\.summary))
                shown.formUnion(starFilms.map(\.id))
            }
        }

        result.similar = Array((film.recommendations?.results ?? []).filter { !shown.contains($0.id) && $0.posterPath != nil }.prefix(12))
        return result
    }
}
