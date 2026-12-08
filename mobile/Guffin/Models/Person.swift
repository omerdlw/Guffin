import Foundation

/// What a screen needs to push a person page before the full record has loaded.
nonisolated struct PersonRoute: Hashable, Sendable {
    let id: Int
    let name: String
    let profilePath: String?
}

nonisolated struct PersonDetails: Decodable, Identifiable, Sendable {
    struct ExternalIDs: Decodable, Sendable {
        let imdbId: String?
        let instagramId: String?
        let twitterId: String?
        let facebookId: String?
        let tiktokId: String?
        let youtubeId: String?
        let wikidataId: String?
    }

    struct Pictures: Decodable, Sendable {
        let profiles: [Film.Picture]
    }

    struct SocialLink: Identifiable, Sendable {
        let label: String
        let url: URL

        var id: String { label }
    }

    let id: Int
    let name: String
    let biography: String?
    let birthday: String?
    let deathday: String?
    let placeOfBirth: String?
    let profilePath: String?
    let knownForDepartment: String?
    let movieCredits: PersonCredits?
    let externalIds: ExternalIDs?
    let images: Pictures?
}

nonisolated struct PersonFilmography: Identifiable, Sendable {
    let film: FilmSummary
    let detail: String?

    var id: Int { film.id }
}

extension PersonDetails {
    private static let roles = [
        "Acting": "Actor",
        "Directing": "Director",
        "Writing": "Writer",
        "Production": "Producer",
        "Editing": "Editor",
        "Camera": "Cinematographer",
    ]

    var role: String? {
        guard let department = knownForDepartment, !department.isEmpty else { return nil }
        return Self.roles[department] ?? department
    }

    /// Portraits the person can wear as a backdrop, best-voted first.
    var portraitGallery: [Film.Picture] {
        Array((images?.profiles ?? []).sorted { ($0.voteAverage ?? 0) > ($1.voteAverage ?? 0) }.prefix(30))
    }

    /// Social profiles, each id checked against the shape the service uses before it becomes a URL.
    var socialLinks: [SocialLink] {
        guard let ids = externalIds else { return [] }
        let sources: [(label: String, id: String?, pattern: String, url: (String) -> String)] = [
            ("IMDb", ids.imdbId, #"^nm\d+$"#, { "https://www.imdb.com/name/\($0)/" }),
            ("Instagram", ids.instagramId, #"^[A-Za-z0-9._]{1,30}$"#, { "https://www.instagram.com/\($0)/" }),
            ("X", ids.twitterId, #"^[A-Za-z0-9_]{1,15}$"#, { "https://twitter.com/\($0)" }),
            ("Facebook", ids.facebookId, #"^[A-Za-z0-9.]{1,50}$"#, { "https://www.facebook.com/\($0)" }),
            ("TikTok", ids.tiktokId, #"^[A-Za-z0-9._]{1,24}$"#, { "https://www.tiktok.com/@\($0)" }),
            ("YouTube", ids.youtubeId, #"^[A-Za-z0-9._-]{1,100}$"#, { "https://www.youtube.com/@\($0)" }),
            ("Wikidata", ids.wikidataId, #"^Q\d+$"#, { "https://www.wikidata.org/wiki/\($0)" }),
        ]
        return sources.compactMap { source in
            guard let id = source.id, id.range(of: source.pattern, options: .regularExpression) != nil,
                  let url = URL(string: source.url(id))
            else { return nil }
            return SocialLink(label: source.label, url: url)
        }
    }

    var age: Int? {
        guard let birth = birthday?.day else { return nil }
        let end = deathday?.day ?? .now
        let years = Calendar.current.dateComponents([.year], from: birth, to: end).year
        return years.flatMap { $0 >= 0 ? $0 : nil }
    }

    var lifeSpan: String? {
        switch (birthday?.year, deathday?.year) {
        case let (born?, died?) where !born.isEmpty && !died.isEmpty: "\(born)–\(died)"
        case let (born?, nil) where !born.isEmpty: "Born \(born)"
        case let (nil, died?) where !died.isEmpty: "Died \(died)"
        default: nil
        }
    }

    /// The films the person is best known for, ranked in whichever capacity they're known for.
    var knownFor: [FilmSummary] {
        guard let credits = movieCredits else { return [] }
        let source = knownForDepartment == "Acting" ? credits.cast : credits.crew
        let ranked = rankCareer(source.isEmpty ? credits.cast + credits.crew : source, excluding: [])
        return ranked.map(\.summary)
    }

    /// One row per film, acting and crew credits merged, with the characters and jobs joined.
    func filmography(crew: Bool) -> [PersonFilmography] {
        guard let credits = movieCredits else { return [] }
        var order: [Int] = []
        var films: [Int: (film: FilmSummary, details: [String])] = [:]
        for credit in crew ? credits.crew : credits.cast {
            let detail = crew ? credit.job : credit.character
            if var existing = films[credit.id] {
                if let detail, !detail.isEmpty, !existing.details.contains(detail) { existing.details.append(detail) }
                films[credit.id] = existing
            } else {
                order.append(credit.id)
                films[credit.id] = (credit.summary, [detail].compactMap { $0 }.filter { !$0.isEmpty })
            }
        }
        return order.compactMap { id in
            films[id].map { PersonFilmography(film: $0.film, detail: $0.details.isEmpty ? nil : $0.details.joined(separator: ", ")) }
        }
    }
}
