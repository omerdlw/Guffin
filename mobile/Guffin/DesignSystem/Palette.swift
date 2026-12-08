import SwiftUI
import UIKit

enum Palette {
    static func tint(of url: URL?) async -> Color? {
        guard let url,
              let (data, _) = try? await URLSession.shared.data(from: url),
              let image = UIImage(data: data)?.cgImage
        else { return nil }
        return dominant(in: image)
    }

    private nonisolated static func dominant(in image: CGImage) -> Color? {
        let width = 16, height = 24
        var pixels = [UInt8](repeating: 0, count: width * height * 4)
        guard let context = CGContext(
            data: &pixels,
            width: width,
            height: height,
            bitsPerComponent: 8,
            bytesPerRow: width * 4,
            space: CGColorSpaceCreateDeviceRGB(),
            bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
        ) else { return nil }
        context.interpolationQuality = .medium
        context.draw(image, in: CGRect(x: 0, y: 0, width: width, height: height))

        let bins = 24
        var weight = [Double](repeating: 0, count: bins)
        var sums = [(h: Double, s: Double, b: Double)](repeating: (0, 0, 0), count: bins)
        var average = (r: 0.0, g: 0.0, b: 0.0)

        for index in stride(from: 0, to: pixels.count, by: 4) {
            let r = Double(pixels[index]) / 255
            let g = Double(pixels[index + 1]) / 255
            let b = Double(pixels[index + 2]) / 255
            average.r += r; average.g += g; average.b += b

            var hue: CGFloat = 0, saturation: CGFloat = 0, brightness: CGFloat = 0
            UIColor(red: r, green: g, blue: b, alpha: 1).getHue(&hue, saturation: &saturation, brightness: &brightness, alpha: nil)
            guard saturation > 0.2, brightness > 0.18 else { continue }
            let bin = min(Int(hue * Double(bins)), bins - 1)
            let score = saturation * saturation * brightness
            weight[bin] += score
            sums[bin].h += hue * score
            sums[bin].s += saturation * score
            sums[bin].b += brightness * score
        }

        let count = Double(width * height)
        if let best = weight.indices.max(by: { weight[$0] < weight[$1] }), weight[best] > 0.6 {
            let w = weight[best]
            return shaped(hue: sums[best].h / w, saturation: sums[best].s / w, brightness: sums[best].b / w)
        }
        var hue: CGFloat = 0, saturation: CGFloat = 0, brightness: CGFloat = 0
        UIColor(red: average.r / count, green: average.g / count, blue: average.b / count, alpha: 1)
            .getHue(&hue, saturation: &saturation, brightness: &brightness, alpha: nil)
        return shaped(hue: hue, saturation: saturation, brightness: brightness)
    }

    private nonisolated static func shaped(hue: Double, saturation: Double, brightness: Double) -> Color {
        Color(
            hue: hue,
            saturation: min(max(saturation * 1.2, 0.45), 0.9),
            brightness: min(max(brightness, 0.45), 0.7)
        )
    }
}
