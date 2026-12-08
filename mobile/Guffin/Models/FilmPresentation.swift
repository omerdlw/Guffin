import Foundation

/// A film with everything a screen derives from it worked out once. The derived lists sort and
/// de-duplicate, so reading them straight off `Film` on every render would redo that each time.
@dynamicMemberLookup
struct FilmPresentation {
    let film: Film
    let orderedCast: [Film.Credit]
    let orderedCrew: [Film.CrewMember]
    let directors: [Film.Credit]
    let writers: [Film.Credit]
    let youtubeVideos: [Film.Video]
    let backdropGallery: [Film.Picture]
    let posterGallery: [Film.Picture]
    let logo: Film.Picture?
    let certification: String?

    init(_ film: Film) {
        self.film = film
        orderedCast = film.orderedCast
        orderedCrew = film.orderedCrew
        directors = film.directors
        writers = film.writers
        youtubeVideos = film.youtubeVideos
        backdropGallery = film.backdropGallery
        posterGallery = film.posterGallery
        logo = film.logo
        certification = film.certification
    }

    /// Everything that isn't derived is read straight off the film.
    subscript<Value>(dynamicMember keyPath: KeyPath<Film, Value>) -> Value {
        film[keyPath: keyPath]
    }
}
