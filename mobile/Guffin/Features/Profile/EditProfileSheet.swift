import SwiftUI

struct EditProfileSheet: View {
    @Environment(\.services) private var services
    @Environment(Session.self) private var session
    @Environment(\.dismiss) private var dismiss

    let me: Me
    let saved: () -> Void

    @State private var displayName: String
    @State private var username: String
    @State private var bio: String
    @State private var isPrivate: Bool
    @State private var action = AuthAction()

    init(me: Me, saved: @escaping () -> Void) {
        self.me = me
        self.saved = saved
        _displayName = State(initialValue: me.displayName ?? "")
        _username = State(initialValue: me.username ?? "")
        _bio = State(initialValue: me.bio ?? "")
        _isPrivate = State(initialValue: me.isPrivate ?? false)
    }

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    TextField("Name", text: $displayName)
                    TextField("Username", text: $username)
                        .textInputAutocapitalization(.never)
                        .autocorrectionDisabled()
                    TextField("Bio", text: $bio, axis: .vertical)
                        .lineLimit(3...6)
                }
                Section {
                    Toggle("Private account", isOn: $isPrivate)
                } footer: {
                    Text("Only people you approve can follow you and see your library.")
                }
                if let failure = action.failure {
                    Section { Text(failure).foregroundStyle(.red) }
                }
            }
            .navigationTitle("Edit profile")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Cancel") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Save", action: save).disabled(action.working)
                }
            }
        }
    }

    private func save() {
        let name = username.trimmingCharacters(in: .whitespaces).lowercased()
        let edit = ProfileEdit(
            username: name.isEmpty || name == me.username ? nil : name,
            displayName: displayName,
            bio: bio,
            isPrivate: isPrivate
        )
        action.run {
            session.apply(try await services.social.update(edit))
            saved()
            dismiss()
        }
    }
}
