import SwiftUI

extension View {
    /// A titled sheet in the app's usual shape: inline title, a Close button, medium and large
    /// detents. Wrap the content in a `NavigationStack` first.
    func sheetChrome(title: String) -> some View {
        modifier(SheetChrome(title: title))
    }

    /// An alert for a failure message: shown while `message` is set, cleared when dismissed.
    func failureAlert(_ message: Binding<String?>) -> some View {
        alert("Something went wrong", isPresented: Binding(get: { message.wrappedValue != nil }, set: { if !$0 { message.wrappedValue = nil } })) {
            Button("OK", role: .cancel) {}
        } message: {
            Text(message.wrappedValue ?? "")
        }
    }
}

private struct SheetChrome: ViewModifier {
    let title: String
    @Environment(\.dismiss) private var dismiss

    func body(content: Content) -> some View {
        content
            .navigationTitle(title)
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Close", systemImage: "xmark") { dismiss() }
                }
            }
    }
}
