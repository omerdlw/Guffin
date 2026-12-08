import SwiftUI

struct Avatar: View {
    let url: String?
    var size: CGFloat = 40

    var body: some View {
        FillImage(url: url.flatMap(URL.init(string:)))
            .background(.quaternary)
            .overlay {
                if url == nil {
                    Image(systemName: "person.fill")
                        .font(.system(size: size * 0.42))
                        .foregroundStyle(.secondary)
                }
            }
            .frame(width: size, height: size)
            .clipShape(.circle)
            .accessibilityHidden(true)
    }
}
