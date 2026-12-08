import ImageIO
import UIKit

/// Loads an image once and plays its own entrance, so a hero can choreograph around the moment the
/// pixels actually arrive instead of popping in whenever AsyncImage gets them.
///
/// Images are decoded at no more than `maxPixel` on their long side, off the main thread. The
/// "original" TMDB backdrops are several thousand pixels wide, which would cost tens of
/// megabytes each to hold decoded for no visible gain. Decoded images are kept in a small cache
/// so coming back to a page doesn't decode again.
@Observable
final class LoadedImage {
    private(set) var image: UIImage?

    func load(_ url: URL?, maxPixel: CGFloat = 2000) async {
        guard let url else { return }
        let key = ImageCache.key(url, maxPixel)
        if let cached = ImageCache.shared.object(forKey: key) {
            image = cached
            return
        }
        let request = URLRequest(url: url, cachePolicy: .returnCacheDataElseLoad)
        guard let (data, _) = try? await URLSession.shared.data(for: request), !Task.isCancelled else { return }
        let decoded = await Task.detached(priority: .userInitiated) {
            ImageDecoding.downsampled(data, maxPixel: maxPixel)
        }.value
        guard let decoded, !Task.isCancelled else { return }
        ImageCache.shared.setObject(decoded, forKey: key, cost: ImageDecoding.byteCost(of: decoded))
        image = decoded
    }
}

private enum ImageCache {
    /// NSCache is thread-safe; it just isn't marked Sendable.
    nonisolated(unsafe) static let shared: NSCache<NSString, UIImage> = {
        let cache = NSCache<NSString, UIImage>()
        cache.totalCostLimit = 96 << 20
        return cache
    }()

    static func key(_ url: URL, _ maxPixel: CGFloat) -> NSString {
        "\(url.absoluteString)@\(Int(maxPixel))" as NSString
    }
}

nonisolated enum ImageDecoding {
    /// Decodes straight to a bitmap no larger than `maxPixel` on its long side, without ever
    /// holding the full-size image in memory. Alpha is kept, so logos stay transparent.
    static func downsampled(_ data: Data, maxPixel: CGFloat) -> UIImage? {
        let sourceOptions = [kCGImageSourceShouldCache: false] as CFDictionary
        guard let source = CGImageSourceCreateWithData(data as CFData, sourceOptions) else { return nil }
        let options = [
            kCGImageSourceCreateThumbnailFromImageAlways: true,
            kCGImageSourceCreateThumbnailWithTransform: true,
            kCGImageSourceShouldCacheImmediately: true,
            kCGImageSourceThumbnailMaxPixelSize: maxPixel,
        ] as CFDictionary
        guard let cgImage = CGImageSourceCreateThumbnailAtIndex(source, 0, options) else { return nil }
        return UIImage(cgImage: cgImage)
    }

    static func byteCost(of image: UIImage) -> Int {
        guard let cgImage = image.cgImage else { return 0 }
        return cgImage.bytesPerRow * cgImage.height
    }
}
