import SwiftUI

struct HeroLogo: View {
    let url: URL?
    let color: Color
    let size: CGSize
    let ready: Bool
    @State private var loader = LoadedImage()
    @State private var style: LogoStyle?
    @State private var shine = false

    private var shown: Bool { ready && style != nil }

    /// TMDB logos are a mix of white wordmarks, black wordmarks and full-colour artwork. Flattening
    /// them to one silhouette (template rendering) destroys any logo with interior detail, so only
    /// near-monochrome ones are recoloured; coloured artwork keeps its own pixels.
    struct LogoStyle: Sendable {
        let dark: Bool
        let mono: Bool

        nonisolated static func analyze(_ image: UIImage) -> LogoStyle {
            let side = 32
            var pixels = [UInt8](repeating: 0, count: side * side * 4)
            guard let cgImage = image.cgImage,
                  let context = CGContext(
                      data: &pixels,
                      width: side,
                      height: side,
                      bitsPerComponent: 8,
                      bytesPerRow: side * 4,
                      space: CGColorSpaceCreateDeviceRGB(),
                      bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
                  )
            else { return LogoStyle(dark: false, mono: true) }
            context.interpolationQuality = .medium
            context.draw(cgImage, in: CGRect(x: 0, y: 0, width: side, height: side))

            var weight = 0.0, luminance = 0.0, saturation = 0.0
            for index in stride(from: 0, to: pixels.count, by: 4) {
                let alpha = Double(pixels[index + 3]) / 255
                guard alpha > 0.15 else { continue }
                let r = Double(pixels[index]) / 255 / alpha
                let g = Double(pixels[index + 1]) / 255 / alpha
                let b = Double(pixels[index + 2]) / 255 / alpha
                let top = max(r, g, b), bottom = min(r, g, b)
                weight += alpha
                luminance += alpha * (0.2126 * r + 0.7152 * g + 0.0722 * b)
                saturation += alpha * (top > 0 ? (top - bottom) / top : 0)
            }
            guard weight > 0 else { return LogoStyle(dark: false, mono: true) }
            return LogoStyle(dark: luminance / weight < 0.35, mono: saturation / weight < 0.22)
        }
    }

    var body: some View {
        ZStack {
            if let image = loader.image, let style {
                let logo = Image(uiImage: image).resizable().scaledToFit()
                artwork(logo, style: style)
                    .overlay {
                        GeometryReader { proxy in
                            LinearGradient(colors: [.clear, .white.opacity(0.55), .clear], startPoint: .leading, endPoint: .trailing)
                                .frame(width: proxy.size.width * 0.35, height: proxy.size.height * 3)
                                .rotationEffect(.degrees(20))
                                .offset(x: shine ? proxy.size.width * 0.9 : -proxy.size.width * 0.9, y: -proxy.size.height)
                                .frame(width: proxy.size.width, height: proxy.size.height)
                        }
                        .mask(logo)
                        .blendMode(.plusLighter)
                        .allowsHitTesting(false)
                    }
                    .shadow(color: .black.opacity(0.45), radius: 16, y: 6)
            }
        }
        .frame(width: size.width, height: size.height)
        .blur(radius: shown ? 0 : 28)
        .scaleEffect(shown ? 1 : 1.25)
        .opacity(shown ? 1 : 0)
        .animation(.spring(duration: 0.9, bounce: 0.04).delay(0.1), value: shown)
        .task {
            await loader.load(url)
            guard let image = loader.image else { return }
            style = await Task.detached { LogoStyle.analyze(image) }.value
        }
        .onChange(of: shown, initial: true) { _, now in
            guard now else { return }
            withAnimation(.easeInOut(duration: 1.2).delay(0.9)) { shine = true }
        }
    }

    @ViewBuilder
    private func artwork(_ logo: some View, style: LogoStyle) -> some View {
        if !style.mono {
            logo
        } else if style.dark {
            logo.colorInvert().colorMultiply(color)
        } else {
            logo.colorMultiply(color)
        }
    }
}
