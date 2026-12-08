import SwiftUI

struct VideosBlock: View {
    let videos: [Film.Video]
    @State private var type = ""
    @Environment(\.openURL) private var openURL

    private var types: [String] {
        let order = ["Trailer", "Teaser", "Clip", "Featurette", "Behind the Scenes"]
        let present = Set(videos.map(\.type))
        return order.filter(present.contains) + present.subtracting(order).sorted()
    }

    private var selected: String {
        type.isEmpty ? (types.first ?? "") : type
    }

    private var shown: [Film.Video] {
        videos.filter { $0.type == selected }
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            SectionHeading(title: "Videos", note: "\(videos.count)")
            if types.count > 1 {
                ScrollView(.horizontal) {
                    HStack(spacing: 8) {
                        ForEach(types, id: \.self) { option in
                            let on = option == selected
                            Button {
                                withAnimation(Motion.swap) { type = option }
                            } label: {
                                Text(option == "Behind the Scenes" ? "Behind the Scenes" : option + "s")
                                    .font(.subheadline.weight(.semibold))
                                    .foregroundStyle(on ? AnyShapeStyle(Color.black) : AnyShapeStyle(Ink(0.8)))
                                    .padding(.horizontal, 14)
                                    .frame(height: 34)
                                    .background {
                                        if on {
                                            Capsule().fill(Ink(1)).matchedGeometryEffect(id: "chip", in: chips)
                                        } else {
                                            Capsule().fill(Ink(0.08))
                                        }
                                    }
                            }
                            .buttonStyle(.plain)
                            .sensoryFeedback(.selection, trigger: on)
                        }
                    }
                }
                .contentMargins(.horizontal, 20, for: .scrollContent)
                .scrollIndicators(.hidden)
                .scrollClipDisabled()
            }
            ScrollView(.horizontal) {
                LazyHStack(spacing: 10) {
                    ForEach(shown, id: \.key) { video in
                        Button {
                            if let url = URL(string: "https://www.youtube.com/watch?v=\(video.key)") { openURL(url) }
                        } label: {
                            VStack(alignment: .leading, spacing: 8) {
                                FillImage(url: URL(string: "https://i.ytimg.com/vi/\(video.key)/hqdefault.jpg"))
                                    .aspectRatio(16 / 9, contentMode: .fit)
                                    .background(Ink(0.06))
                                    .overlay {
                                        Image(systemName: "play.fill")
                                            .font(.title3)
                                            .foregroundStyle(.white)
                                            .frame(width: 52, height: 52)
                                            .glassEffect(.regular.interactive(), in: .circle)
                                    }
                                    .clipShape(.rect(cornerRadius: 20))
                                Text(video.name)
                                    .font(.footnote.weight(.semibold))
                                    .foregroundStyle(Ink(0.9))
                                    .lineLimit(1)
                                    .padding(.horizontal, 4)
                            }
                            .containerRelativeFrame(.horizontal) { width, _ in width * 0.86 }
                            .shelfItem()
                        }
                        .buttonStyle(.plain)
                    }
                }
                .scrollTargetLayout()
            }
            .id(selected)
            .transition(.blurFade)
            .contentMargins(.horizontal, 20, for: .scrollContent)
            .scrollTargetBehavior(.viewAligned)
            .scrollIndicators(.hidden)
            .defaultScrollAnchor(.leading)
        }
    }

    @Namespace private var chips
}
