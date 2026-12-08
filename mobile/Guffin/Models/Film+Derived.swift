import Foundation

extension Array where Element == Film.Credit {
    func uniqued() -> [Film.Credit] {
        var seen = Set<Int>()
        return filter { seen.insert($0.id).inserted }
    }
}

extension OutsideRating {
    var brandAsset: String {
        switch source {
        case "tomatoes": "brand-tomatoes-\(tier ?? "fresh")"
        default: "brand-\(source)"
        }
    }
}

// MARK: Derived data

extension Film {
    var logo: Picture? {
        let usable = images?.logos.filter { $0.filePath.hasSuffix(".png") } ?? []
        return usable.first { $0.iso6391 == "en" } ?? usable.first { $0.iso6391 == nil } ?? usable.first
    }

    var backdropGallery: [Picture] {
        let all = images?.backdrops ?? []
        let byVotes: (Picture, Picture) -> Bool = { ($0.voteAverage ?? 0) > ($1.voteAverage ?? 0) }
        return Array((all.filter { $0.iso6391 == nil }.sorted(by: byVotes) + all.filter { $0.iso6391 != nil }.sorted(by: byVotes)).prefix(30))
    }

    var posterGallery: [Picture] {
        Array((images?.posters ?? []).sorted { ($0.voteAverage ?? 0) > ($1.voteAverage ?? 0) }.prefix(30))
    }

    var youtubeVideos: [Video] {
        videos?.results.filter { $0.site == "YouTube" } ?? []
    }

    var certification: String? {
        let countries = releaseDates?.results ?? []
        let priority = [3, 2, 4, 5, 6, 1]
        guard let country = countries.first(where: { $0.iso31661 == "US" }) else { return nil }
        return country.releaseDates
            .filter { !$0.certification.isEmpty }
            .sorted { (priority.firstIndex(of: $0.type) ?? 9) < (priority.firstIndex(of: $1.type) ?? 9) }
            .first?.certification
    }

    var directors: [Credit] {
        (credits?.crew ?? []).filter { $0.job == "Director" }.uniqued()
    }

    var writers: [Credit] {
        let jobs: Set<String> = ["Screenplay", "Writer", "Story", "Novel", "Author"]
        return (credits?.crew ?? []).filter { $0.department == "Writing" && jobs.contains($0.job ?? "") }.uniqued()
    }

    var orderedCast: [Credit] {
        (credits?.cast ?? []).sorted { ($0.order ?? .max) < ($1.order ?? .max) }.uniqued()
    }

    struct CrewMember: Identifiable {
        let id: Int
        let name: String
        let profilePath: String?
        let jobs: [String]
    }

    var orderedCrew: [CrewMember] {
        let priority = ["Director", "Screenplay", "Writer", "Story", "Producer", "Executive Producer", "Director of Photography", "Original Music Composer", "Editor", "Production Design", "Costume Design"]
        var members: [Int: (member: CrewMember, rank: Int)] = [:]
        var order: [Int] = []
        for credit in credits?.crew ?? [] {
            guard let job = credit.job else { continue }
            let rank = priority.firstIndex(of: job) ?? priority.count
            if let existing = members[credit.id] {
                let jobs = existing.member.jobs.contains(job) ? existing.member.jobs : existing.member.jobs + [job]
                members[credit.id] = (CrewMember(id: credit.id, name: credit.name, profilePath: credit.profilePath, jobs: jobs), min(existing.rank, rank))
            } else {
                members[credit.id] = (CrewMember(id: credit.id, name: credit.name, profilePath: credit.profilePath, jobs: [job]), rank)
                order.append(credit.id)
            }
        }
        let ranked = order.enumerated().compactMap { index, id in members[id].map { (index, $0) } }
        return ranked
            .sorted { ($0.1.rank, $0.0) < ($1.1.rank, $1.0) }
            .map(\.1.member)
    }
}
