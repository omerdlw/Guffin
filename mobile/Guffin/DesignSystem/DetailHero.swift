import SwiftUI

/// The backdrop a detail page shows and the tint taken from it. Showing a new backdrop starts
/// fading the old one out at once and re-tints once the new image's colour is known; a newer
/// request cancels a tint that is still being worked out.
@Observable
final class HeroArtwork {
    private(set) var path: String?
    private(set) var tint = Color(white: 0.18)
    @ObservationIgnored private var tinting: Task<Void, Never>?

    /// `swatch` is a small image to sample the tint from, so the colour doesn't wait for the full backdrop.
    func show(_ path: String?, swatch: URL?) {
        withAnimation(.easeInOut(duration: 0.8)) { self.path = path }
        tinting?.cancel()
        tinting = Task {
            guard let color = await Palette.tint(of: swatch), !Task.isCancelled, self.path == path else { return }
            withAnimation(.easeInOut(duration: 1.0)) { tint = color }
        }
    }
}

/// The tall image-and-title header shared by the film and person pages: a parallax backdrop that
/// stretches when pulled down, with the masthead fading out as it scrolls under the bar.
struct HeroSection<Masthead: View>: View {
    let artwork: HeroArtwork
    /// How much of the screen's height the hero takes.
    let share: CGFloat
    let imageWidth: String
    /// Where the clear window in the backdrop's darkening gradient ends.
    var clearUntil: CGFloat = 0.42
    let onImageReady: () -> Void
    @ViewBuilder let masthead: Masthead

    var body: some View {
        ZStack(alignment: .bottom) {
            backdrop
            masthead
                .padding(.horizontal, 24)
                .padding(.bottom, 6)
                .visualEffect { content, proxy in
                    let y = proxy.frame(in: .scrollView(axis: .vertical)).minY
                    let fade = min(max((y - 60) / 160, 0), 1)
                    return content
                        .opacity(fade)
                        .blur(radius: (1 - fade) * 14)
                        .scaleEffect(0.92 + 0.08 * fade, anchor: .bottom)
                }
        }
        .frame(maxWidth: .infinity)
        .containerRelativeFrame(.vertical) { height, _ in height * share }
    }

    private var backdrop: some View {
        let tint = artwork.tint
        return ZStack {
            if let path = artwork.path {
                HeroBackdrop(url: TMDB.image(path, width: imageWidth), onReady: onImageReady)
                    .id(path)
                    .transition(.blurFade)
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .clipped()
        .overlay {
            LinearGradient(
                stops: [
                    .init(color: .black.opacity(0.45), location: 0),
                    .init(color: .clear, location: 0.2),
                    .init(color: .clear, location: clearUntil),
                    .init(color: tint.mix(with: .black, by: 0.4).opacity(0.7), location: 0.82),
                    .init(color: tint.mix(with: .black, by: 0.3), location: 1),
                ],
                startPoint: .top,
                endPoint: .bottom
            )
        }
        .mask {
            LinearGradient(
                stops: [
                    .init(color: .black, location: 0),
                    .init(color: .black, location: 0.62),
                    .init(color: .black.opacity(0.4), location: 0.88),
                    .init(color: .clear, location: 1),
                ],
                startPoint: .top,
                endPoint: .bottom
            )
        }
        .visualEffect { content, proxy in
            let y = proxy.frame(in: .scrollView(axis: .vertical)).minY
            let height = proxy.size.height
            return content
                .scaleEffect(y > 0 ? (height + y) / height : 1, anchor: .top)
                .offset(y: y > 0 ? -y : -y * 0.45)
                .blur(radius: y < 0 ? min(-y / 22, 18) : 0)
        }
        .allowsHitTesting(false)
    }
}

extension View {
    /// The navigation chrome both detail pages share: a transparent bar with a back button, a
    /// title that arrives once the hero has scrolled away, share, and the backdrop picker.
    func detailPage(
        title: String,
        shareURL: URL?,
        heroShare: CGFloat,
        tint: Color,
        titleInBar: Binding<Bool>,
        canPickBackdrop: Bool,
        pickBackdrop: @escaping () -> Void
    ) -> some View {
        modifier(DetailPage(
            title: title,
            shareURL: shareURL,
            heroShare: heroShare,
            tint: tint,
            titleInBar: titleInBar,
            canPickBackdrop: canPickBackdrop,
            pickBackdrop: pickBackdrop
        ))
    }
}

private struct DetailPage: ViewModifier {
    let title: String
    let shareURL: URL?
    let heroShare: CGFloat
    let tint: Color
    @Binding var titleInBar: Bool
    let canPickBackdrop: Bool
    let pickBackdrop: () -> Void
    @Environment(\.dismiss) private var dismiss

    func body(content: Content) -> some View {
        content
            .scrollIndicators(.hidden)
            .ignoresSafeArea(edges: .top)
            .onScrollGeometryChange(for: Bool.self) { geometry in
                geometry.contentOffset.y + geometry.contentInsets.top > geometry.containerSize.height * heroShare - 70
            } action: { _, past in
                withAnimation(Motion.settle) { titleInBar = past }
            }
            .navigationBarTitleDisplayMode(.inline)
            .navigationBarBackButtonHidden()
            .toolbarBackgroundVisibility(.hidden, for: .navigationBar)
            .scrollEdgeEffectHidden(!titleInBar, for: .top)
            .scrollEdgeEffectStyle(.soft, for: .top)
            .toolbar {
                ToolbarItem(placement: .topBarLeading) {
                    Button("Back", systemImage: "chevron.left") { dismiss() }
                }
                ToolbarItem(placement: .principal) {
                    Text(title)
                        .font(.headline)
                        .lineLimit(1)
                        .opacity(titleInBar ? 1 : 0)
                        .blur(radius: titleInBar ? 0 : 6)
                        .offset(y: titleInBar ? 0 : 8)
                }
                ToolbarItemGroup(placement: .topBarTrailing) {
                    if let shareURL {
                        ShareLink(item: shareURL, subject: Text(title)) {
                            Label("Share", systemImage: "square.and.arrow.up")
                        }
                    }
                    Button("Backdrop", systemImage: "photo.on.rectangle.angled", action: pickBackdrop)
                        .disabled(!canPickBackdrop)
                }
            }
            .tint(tint.mix(with: .white, by: 0.55))
            .foregroundStyle(Ink(0.96))
            .environment(\.ambient, tint)
    }
}
