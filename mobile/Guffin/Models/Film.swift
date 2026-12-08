import Foundation

nonisolated struct TMDBPage<Item: Decodable & Sendable>: Decodable, Sendable {
    let page: Int
    let totalPages: Int
    let results: [Item]
}

nonisolated struct FilmSummary: Decodable, Identifiable, Hashable, Sendable {
    let id: Int
    let title: String
    let posterPath: String?
    let backdropPath: String?
    let releaseDate: String?
}

nonisolated struct Film: Decodable, Identifiable, Sendable {
    struct Genre: Decodable, Identifiable, Hashable, Sendable {
        let id: Int
        let name: String
    }

    struct Credit: Decodable, Identifiable, Sendable {
        let id: Int
        let creditId: String
        let name: String
        let profilePath: String?
        let character: String?
        let job: String?
        let department: String?
        let order: Int?
    }

    struct Credits: Decodable, Sendable {
        let cast: [Credit]
        let crew: [Credit]
    }

    struct Video: Decodable, Sendable {
        let key: String
        let name: String
        let site: String
        let type: String
        let official: Bool?
    }

    struct Videos: Decodable, Sendable {
        let results: [Video]
    }

    struct Picture: Decodable, Hashable, Identifiable, Sendable {
        let filePath: String
        let aspectRatio: Double
        let iso6391: String?
        let voteAverage: Double?

        var id: String { filePath }
    }

    struct Pictures: Decodable, Sendable {
        let backdrops: [Picture]
        let logos: [Picture]
        let posters: [Picture]?
    }

    struct ReleaseDates: Decodable, Sendable {
        struct Country: Decodable, Sendable {
            struct Entry: Decodable, Sendable {
                let certification: String
                let type: Int
            }

            let iso31661: String
            let releaseDates: [Entry]
        }

        let results: [Country]
    }

    struct Company: Decodable, Identifiable, Sendable {
        let id: Int
        let name: String
        let logoPath: String?
    }

    struct Collection: Decodable, Identifiable, Sendable {
        let id: Int
        let name: String
    }

    let id: Int
    let title: String
    let originalTitle: String?
    let originalLanguage: String?
    let tagline: String?
    let overview: String?
    let posterPath: String?
    let backdropPath: String?
    let releaseDate: String?
    let runtime: Int?
    let status: String?
    let budget: Int?
    let revenue: Int?
    let genres: [Genre]
    let voteAverage: Double?
    let voteCount: Int?
    let productionCompanies: [Company]?
    let belongsToCollection: Collection?
    let credits: Credits?
    let videos: Videos?
    let images: Pictures?
    let releaseDates: ReleaseDates?
    let recommendations: TMDBPage<FilmSummary>?
}

nonisolated struct FilmStats: Decodable {
    let watchedCount: Int
    let likedCount: Int
    let listedCount: Int?
    let watchlistCount: Int
    let reviewsCount: Int
    let ratingAverage: Double?
}

extension String {
    var year: String { String(prefix(4)) }
}

nonisolated struct CareerFilm: Decodable, Identifiable, Sendable {
    let id: Int
    let title: String
    let posterPath: String?
    let backdropPath: String?
    let releaseDate: String?
    let voteAverage: Double?
    let voteCount: Int?
    let order: Int?
    let job: String?
    let character: String?

    var summary: FilmSummary {
        FilmSummary(id: id, title: title, posterPath: posterPath, backdropPath: backdropPath, releaseDate: releaseDate)
    }

    var careerRating: Double {
        let votes = Double(voteCount ?? 0)
        return (votes * (voteAverage ?? 0) + 200 * 6.5) / (votes + 200)
    }
}

nonisolated struct PersonCredits: Decodable, Sendable {
    let cast: [CareerFilm]
    let crew: [CareerFilm]
}

nonisolated struct FilmCollection: Decodable, Sendable {
    let id: Int
    let name: String
    let parts: [FilmSummary]
}

nonisolated struct OutsideRating: Decodable, Identifiable, Sendable {
    let source: String
    let value: String
    let tier: String?

    var id: String { source }
}

nonisolated struct ReviewsPage: Decodable, Sendable {
    let total: Int
    let reviews: [MemberReview]
}

nonisolated struct MemberReview: Decodable, Identifiable, Sendable {
    let id: String
    let username: String
    let displayName: String?
    let avatarUrl: String?
    let authorLiked: Bool
    let content: String
    let isSpoiler: Bool
    let likesCount: Int
    let rating: Double?
    let updatedAt: String

    var author: String {
        if let displayName, !displayName.isEmpty { return displayName }
        return username
    }
}

nonisolated struct PopularList: Decodable, Identifiable, Sendable {
    let id: String
    let slug: String
    let title: String
    let itemsCount: Int
    let likesCount: Int
    let reviewsCount: Int
    let username: String
    let displayName: String?
    let avatarUrl: String?
    let posters: [String?]
}

/// Ranks a person's films the way the web's rankCareerFilms does: a vote floor, then a
/// Bayesian rating so a handful of votes can't outrank a classic.
func rankCareer(_ films: [CareerFilm], excluding shown: Set<Int>, limit: Int = 12) -> [CareerFilm] {
    let most = films.map { $0.voteCount ?? 0 }.max() ?? 0
    let floor = max(20, Int(Double(most) * 0.03))
    var unique: [Int: CareerFilm] = [:]
    for film in films where film.posterPath != nil && (film.voteCount ?? 0) >= floor && !shown.contains(film.id) {
        unique[film.id] = film
    }
    return unique.values
        .sorted { ($0.careerRating, $0.voteCount ?? 0, -$0.id) > ($1.careerRating, $1.voteCount ?? 0, -$1.id) }
        .prefix(limit)
        .map { $0 }
}

extension FilmSummary {
    /// Whether the film is out. A day of slack covers time zones that are already past midnight
    /// on the release date; films with no date count as released.
    func isReleased(asOf now: Date = .now) -> Bool {
        guard let release = releaseDate, !release.isEmpty else { return true }
        return release <= now.addingTimeInterval(14 * 3600).day
    }
}
