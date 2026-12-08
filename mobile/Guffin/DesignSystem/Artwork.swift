import SwiftUI

enum Artwork {
    private static let key = "artwork"
    private static let limit = 200

    static func backdrop(film: Int) -> String? {
        entries()["movie:\(film)"]?["backdrop"] as? String
    }

    static func backdrop(person: Int) -> String? {
        entries()["person:\(person)"]?["backdrop"] as? String
    }

    static func setBackdrop(_ path: String?, film: Int) {
        store(path, id: "movie:\(film)")
    }

    static func setBackdrop(_ path: String?, person: Int) {
        store(path, id: "person:\(person)")
    }

    private static func store(_ path: String?, id: String) {
        var all = entries()
        if let path {
            all[id] = ["backdrop": path, "updatedAt": Date.now.timeIntervalSince1970]
        } else {
            all[id] = nil
        }
        let kept = all
            .sorted { ($0.value["updatedAt"] as? Double ?? 0) > ($1.value["updatedAt"] as? Double ?? 0) }
            .prefix(limit)
        UserDefaults.standard.set(Dictionary(uniqueKeysWithValues: kept.map { ($0.key, $0.value) }), forKey: key)
    }

    static func randomBackdrop(of film: FilmPresentation) -> String? {
        let clean = film.images?.backdrops.filter { $0.iso6391 == nil } ?? []
        return clean.randomElement()?.filePath ?? film.backdropPath
    }

    private static func entries() -> [String: [String: Any]] {
        UserDefaults.standard.dictionary(forKey: key) as? [String: [String: Any]] ?? [:]
    }
}
