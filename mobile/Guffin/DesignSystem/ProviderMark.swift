import SwiftUI

/// The sign-in provider's official logo from the asset catalog (`google-logo`, `github-logo`).
struct ProviderMark: View {
    let provider: OAuthProvider
    var size: CGFloat = 20

    var body: some View {
        Image("\(provider.rawValue)-logo")
            .resizable()
            .scaledToFit()
            .frame(width: size, height: size)
            .accessibilityHidden(true)
    }
}
