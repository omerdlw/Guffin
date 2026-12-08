import SwiftUI

struct AccountView: View {
    @Environment(Session.self) private var session
    @State private var action = AuthAction()
    @State private var confirmingSignOut = false

    let me: Me

    var body: some View {
        List {
            Section {
                header
                    .frame(maxWidth: .infinity)
                    .listRowBackground(Color.clear)
                    .listRowInsets(EdgeInsets(top: 8, leading: 0, bottom: 8, trailing: 0))
            }

            Section("Account") {
                LabeledContent("Email", value: me.email)
                LabeledContent("Username", value: me.username.map { "@\($0)" } ?? "Not set")
            }

            Section {
                Button {
                    action.run { try await session.addPasskey() }
                } label: {
                    LabeledContent {
                        Text(me.passkeys == 0 ? "None" : "\(me.passkeys)")
                    } label: {
                        Label("Add a passkey", systemImage: "person.badge.key")
                    }
                }
                .disabled(action.working)
            } header: {
                Text("Security")
            } footer: {
                if let failure = action.failure {
                    Text(failure).foregroundStyle(.red)
                } else {
                    Text("Sign in with Face ID next time, no code needed.")
                }
            }

            Section {
                Button("Sign out", role: .destructive) { confirmingSignOut = true }
            }
        }
        .confirmationDialog("Sign out of Guffin?", isPresented: $confirmingSignOut, titleVisibility: .visible) {
            Button("Sign out", role: .destructive) {
                Task { await session.signOut() }
            }
        }
    }

    private var header: some View {
        VStack(spacing: 12) {
            AsyncImage(url: me.avatarUrl.flatMap(URL.init(string:))) { image in
                image.resizable().scaledToFill()
            } placeholder: {
                Image(systemName: "person.fill")
                    .font(.system(size: 40))
                    .foregroundStyle(.secondary)
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                    .background(.quaternary)
            }
            .frame(width: 96, height: 96)
            .clipShape(.circle)

            VStack(spacing: 4) {
                Text(me.title).font(.title2.bold())
                if let username = me.username {
                    Text("@\(username)").foregroundStyle(.secondary)
                }
            }
        }
    }
}
