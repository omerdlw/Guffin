import Foundation

/// How the sign-in form cleans what the viewer types.
nonisolated enum SignInInput {
    static let codeLength = 6

    /// The address as the server expects it: no surrounding spaces, lowercase.
    static func email(_ raw: String) -> String {
        raw.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
    }

    /// Digits only, cut to the code length; pasting "123 456" or a code with a dash works.
    static func code(_ raw: String) -> String {
        String(raw.filter(\.isNumber).prefix(codeLength))
    }

    static func isComplete(code: String) -> Bool {
        code.count == codeLength
    }
}
