import Foundation

enum AppConfig {
    #if targetEnvironment(simulator)
    static let apiBaseURL = URL(string: "http://localhost:8080")!
    #else
    static let apiBaseURL = URL(string: "http://Omers-MacBook-Air.local:8080")!
    #endif
}
