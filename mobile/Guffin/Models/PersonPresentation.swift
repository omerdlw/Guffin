import Foundation

struct PersonFilmographyYear: Identifiable {
    let year: String
    let entries: [PersonFilmography]

    var id: String { year }
}

extension PersonFilmography {
    static let upcoming = "Upcoming"

    /// Newest year first, with unreleased films ahead of everything; newest film first within a year.
    static func groupedByYear(_ entries: [PersonFilmography]) -> [PersonFilmographyYear] {
        let dated = Dictionary(grouping: entries) { entry -> String in
            let year = entry.film.releaseDate?.year ?? ""
            return year.isEmpty ? upcoming : year
        }
        let years = dated.keys.sorted { lhs, rhs in
            if lhs == upcoming { return true }
            if rhs == upcoming { return false }
            return lhs > rhs
        }
        return years.map { year in
            PersonFilmographyYear(
                year: year,
                entries: (dated[year] ?? []).sorted { ($0.film.releaseDate ?? "9999") > ($1.film.releaseDate ?? "9999") }
            )
        }
    }
}

/// A person with everything a screen derives from them worked out once, instead of on every render.
@dynamicMemberLookup
struct PersonPresentation {
    struct Fact: Identifiable {
        let label: String
        let value: String

        var id: String { label }
    }

    let person: PersonDetails
    let knownFor: [FilmSummary]
    let acting: [PersonFilmography]
    let crew: [PersonFilmography]
    let actingByYear: [PersonFilmographyYear]
    let crewByYear: [PersonFilmographyYear]
    let socialLinks: [PersonDetails.SocialLink]
    let facts: [Fact]
    let paragraphs: [String]
    let subtitle: String?

    init(_ person: PersonDetails) {
        self.person = person
        knownFor = person.knownFor
        acting = person.filmography(crew: false)
        crew = person.filmography(crew: true)
        actingByYear = PersonFilmography.groupedByYear(acting)
        crewByYear = PersonFilmography.groupedByYear(crew)
        socialLinks = person.socialLinks
        facts = Self.facts(of: person)
        paragraphs = (person.biography ?? "")
            .split(whereSeparator: \.isNewline)
            .map { $0.trimmingCharacters(in: .whitespaces) }
            .filter { !$0.isEmpty }

        let count = acting.count + crew.count
        let parts = [person.role, person.lifeSpan, count > 0 ? "\(count) credits" : nil].compactMap { $0 }
        subtitle = parts.isEmpty ? nil : parts.joined(separator: " · ")
    }

    /// Everything that isn't derived is read straight off the person.
    subscript<Value>(dynamicMember keyPath: KeyPath<PersonDetails, Value>) -> Value {
        person[keyPath: keyPath]
    }

    private static func facts(of person: PersonDetails) -> [Fact] {
        var rows: [Fact] = []
        if let date = person.birthday?.day {
            let born = date.formatted(date: .long, time: .omitted)
            rows.append(Fact(label: "Born", value: person.deathday == nil && person.age != nil ? "\(born) (\(person.age ?? 0))" : born))
        }
        if let date = person.deathday?.day {
            let died = date.formatted(date: .long, time: .omitted)
            rows.append(Fact(label: "Died", value: person.age.map { "\(died) (\($0))" } ?? died))
        }
        if let place = person.placeOfBirth, !place.isEmpty {
            rows.append(Fact(label: "Birthplace", value: place))
        }
        return rows
    }
}
