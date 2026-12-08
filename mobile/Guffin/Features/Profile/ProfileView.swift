import SwiftUI

/// A tab that needs a member: the screen when signed in, the sign-in form otherwise.
struct MemberGate<Content: View>: View {
    @Environment(Session.self) private var session
    @ViewBuilder let content: () -> Content

    var body: some View {
        if session.restoring {
            ProgressView()
        } else if session.signedIn {
            content()
        } else {
            SignInView().toolbarVisibility(.hidden, for: .navigationBar)
        }
    }
}

struct ProfileView: View {
    var body: some View {
        MemberGate { ProfileScreen(username: nil) }
    }
}
