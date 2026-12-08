import Foundation

nonisolated struct MyList: Decodable, Identifiable, Equatable, Sendable {
    let id: String
    var title: String
    var itemsCount: Int
    var isPrivate: Bool
    var contains: Bool
    var posters: [String?]
}
