import AuthenticationServices
import SwiftUI

struct SignInView: View {
    @Environment(Session.self) private var session
    @Environment(\.webAuthenticationSession) private var webAuthentication

    @State private var email = ""
    @State private var code = ""
    @State private var codeSentTo: String?
    @State private var action = AuthAction()
    @FocusState private var focused: Field?

    private enum Field { case email, code }

    private let controlHeight: CGFloat = 52

    var body: some View {
        ScrollView {
            VStack(spacing: 12) {
                header
                    .padding(.bottom, 28)

                if let codeSentTo {
                    codeStep(codeSentTo)
                } else {
                    providers
                    divider
                    emailStep
                    passkey
                }

                if let failure = action.failure {
                    Text(failure)
                        .font(.footnote)
                        .foregroundStyle(.red)
                        .multilineTextAlignment(.center)
                        .padding(.top, 4)
                }
            }
            .padding(.horizontal, 24)
            .padding(.top, 72)
            .padding(.bottom, 96)
            .disabled(action.working)
        }
        .scrollDismissesKeyboard(.interactively)
        .animation(.smooth, value: codeSentTo)
    }

    private var header: some View {
        VStack(spacing: 12) {
            Image("guffin-logo")
                .resizable()
                .scaledToFit()
                .frame(width: 52, height: 52)
                .foregroundStyle(.white)
            Text("Your film diary")
                .font(.subheadline)
                .foregroundStyle(.secondary)
        }
    }

    private var providers: some View {
        ForEach(OAuthProvider.allCases) { provider in
            Button {
                action.run { try await session.signIn(with: provider) { start in
                    try await webAuthentication.authenticate(
                        using: start,
                        callback: .customScheme("guffin"),
                        preferredBrowserSession: .ephemeral,
                        additionalHeaderFields: [:]
                    )
                } }
            } label: {
                HStack(spacing: 10) {
                    ProviderMark(provider: provider)
                    Text("Continue with \(provider.title)")
                        .font(.body.weight(.medium))
                }
                .foregroundStyle(.white)
                .frame(maxWidth: .infinity)
                .frame(height: controlHeight)
                .glassEffect(.regular.interactive(), in: .capsule)
            }
            .buttonStyle(.plain)
        }
    }

    private var divider: some View {
        HStack(spacing: 12) {
            Rectangle().fill(.quaternary).frame(height: 1)
            Text("or").font(.footnote).foregroundStyle(.tertiary)
            Rectangle().fill(.quaternary).frame(height: 1)
        }
        .padding(.vertical, 8)
    }

    private var emailStep: some View {
        VStack(spacing: 12) {
            TextField("Email", text: $email)
                .textContentType(.emailAddress)
                .keyboardType(.emailAddress)
                .textInputAutocapitalization(.never)
                .autocorrectionDisabled()
                .focused($focused, equals: .email)
                .submitLabel(.continue)
                .onSubmit(sendCode)
                .padding(.horizontal, 20)
                .frame(height: controlHeight)
                .glassEffect(.regular, in: .capsule)

            primary("Continue", enabled: !SignInInput.email(email).isEmpty, action: sendCode)
        }
    }

    private var passkey: some View {
        Button {
            action.run { try await session.signInWithPasskey() }
        } label: {
            Label("Use a passkey", systemImage: "person.badge.key")
                .font(.footnote.weight(.medium))
                .foregroundStyle(.secondary)
                .frame(height: 44)
        }
        .buttonStyle(.plain)
    }

    private func codeStep(_ address: String) -> some View {
        VStack(spacing: 12) {
            Text("Enter the 6-digit code sent to **\(address)**.")
                .font(.subheadline)
                .foregroundStyle(.secondary)
                .multilineTextAlignment(.center)
                .padding(.bottom, 8)

            TextField("000000", text: $code)
                .textContentType(.oneTimeCode)
                .keyboardType(.numberPad)
                .font(.title2.monospacedDigit())
                .multilineTextAlignment(.center)
                .focused($focused, equals: .code)
                .frame(height: controlHeight)
                .glassEffect(.regular, in: .capsule)
                .onChange(of: code) { _, value in
                    code = SignInInput.code(value)
                    if SignInInput.isComplete(code: code) { verify() }
                }

            primary("Sign in", enabled: SignInInput.isComplete(code: code), action: verify)

            HStack(spacing: 24) {
                Button("Change email") {
                    codeSentTo = nil
                    code = ""
                    action.failure = nil
                }
                Button("Send again", action: sendCode)
            }
            .font(.footnote)
            .foregroundStyle(.secondary)
            .buttonStyle(.plain)
            .padding(.top, 4)
        }
    }

    /// The one filled button on the screen.
    private func primary(_ title: String, enabled: Bool, action run: @escaping () -> Void) -> some View {
        Button(action: run) {
            ZStack {
                Text(title).opacity(action.working ? 0 : 1)
                if action.working { ProgressView().tint(.black) }
            }
            .font(.body.weight(.semibold))
            .foregroundStyle(enabled ? Color.black : Color.white.opacity(0.55))
            .frame(maxWidth: .infinity)
            .frame(height: controlHeight)
            .background(enabled ? Color.white : Color.white.opacity(0.16), in: .capsule)
        }
        .buttonStyle(.plain)
        .disabled(!enabled)
    }

    private func sendCode() {
        let address = SignInInput.email(email)
        guard !address.isEmpty else { return }
        if Session.isTestAccount(address) {
            action.run { try await session.verify(email: address, code: "000000") }
            return
        }
        action.run {
            try await session.sendCode(to: address)
            codeSentTo = address
            code = ""
            focused = .code
        }
    }

    private func verify() {
        guard let codeSentTo, SignInInput.isComplete(code: code) else { return }
        action.run { try await session.verify(email: codeSentTo, code: code) }
    }
}

#Preview {
    let tokens = TokenBox()
    SignInView()
        .environment(Session(client: APIClient(baseURL: AppConfig.apiBaseURL, tokens: tokens), tokens: tokens))
        .preferredColorScheme(.dark)
}
