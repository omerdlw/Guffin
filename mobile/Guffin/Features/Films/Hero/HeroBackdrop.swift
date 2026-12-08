import SwiftUI

struct HeroBackdrop: View {
    let url: URL?
    let onReady: () -> Void
    @State private var loader = LoadedImage()
    @State private var shown = false

    var body: some View {
        Color.clear
            .overlay {
                if let image = loader.image {
                    Image(uiImage: image)
                        .resizable()
                        .scaledToFill()
                        .phaseAnimator([false, true]) { content, far in
                            content.scaleEffect(far ? 1.1 : 1.0)
                        } animation: { _ in .easeInOut(duration: 26) }
                }
            }
            .clipped()
            .scaleEffect(shown ? 1 : 1.25)
            .blur(radius: shown ? 0 : 40)
            .brightness(shown ? 0 : -0.3)
            .opacity(shown ? 1 : 0)
            .task {
                await loader.load(url)
                onReady()
                withAnimation(Motion.hero) { shown = true }
            }
    }
}
