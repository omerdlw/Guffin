import SwiftUI

struct ReviewCarousel: View {
    let reviews: [MemberReview]
    let tint: Color
    let open: (MemberReview) -> Void

    var body: some View {
        ScrollView(.horizontal) {
            LazyHStack(spacing: 10) {
                ForEach(reviews) { review in
                    ReviewCard(review: review, tint: tint) { open(review) }
                        .containerRelativeFrame(.horizontal) { width, _ in width * 0.86 }
                        .frame(height: 216)
                        .shelfItem()
                }
            }
            .scrollTargetLayout()
        }
        .contentMargins(.horizontal, 20, for: .scrollContent)
        .scrollTargetBehavior(.viewAligned)
        .scrollIndicators(.hidden)
        .defaultScrollAnchor(.leading)
    }
}

private struct ReviewAuthor: View {
    let review: MemberReview
    let tint: Color
    var size: CGFloat = 38

    var body: some View {
        HStack(spacing: 12) {
            Portrait(path: nil, name: review.author)
                .overlay {
                    AsyncImage(url: review.avatarUrl.flatMap(URL.init(string:))) { image in
                        image.resizable().scaledToFill()
                    } placeholder: {
                        Color.clear
                    }
                    .clipShape(.circle)
                }
                .frame(width: size, height: size)
            VStack(alignment: .leading, spacing: 4) {
                HStack(spacing: 5) {
                    Text(review.author)
                        .font(.subheadline.weight(.semibold))
                        .foregroundStyle(Ink(0.96))
                        .lineLimit(1)
                    if review.authorLiked {
                        Image(systemName: "heart.fill")
                            .font(.caption2)
                            .foregroundStyle(.pink)
                    }
                }
                if let rating = review.rating {
                    Stars(value: rating, tint: tint)
                }
            }
            Spacer(minLength: 0)
        }
    }
}

private struct ReviewFooter: View {
    let review: MemberReview

    var body: some View {
        HStack(spacing: 14) {
            if let date = review.date {
                Text(date.formatted(.dateTime.day().month(.abbreviated).year()))
            }
            Spacer(minLength: 0)
            Label("\(review.likesCount)", systemImage: "heart")
                .monospacedDigit()
        }
        .font(.caption.weight(.medium))
        .foregroundStyle(Ink(0.5))
    }
}

private struct ReviewCard: View {
    let review: MemberReview
    let tint: Color
    let open: () -> Void
    @State private var revealed = false

    private var hidden: Bool { review.isSpoiler && !revealed }

    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            ReviewAuthor(review: review, tint: tint)
            ZStack(alignment: .topLeading) {
                Text(review.content)
                    .font(.callout)
                    .foregroundStyle(Ink(0.8))
                    .lineSpacing(2)
                    .lineLimit(4)
                    .frame(maxWidth: .infinity, alignment: .topLeading)
                    .blur(radius: hidden ? 9 : 0)
                    .opacity(hidden ? 0.55 : 1)
                    .scaleEffect(hidden ? 0.98 : 1, anchor: .topLeading)
                if hidden {
                    Label("Contains spoilers", systemImage: "eye.slash")
                        .font(.footnote.weight(.semibold))
                        .foregroundStyle(Ink(0.95))
                        .padding(.horizontal, 14)
                        .frame(height: 36)
                        .glassEffect(.regular.interactive(), in: .capsule)
                        .frame(maxWidth: .infinity, maxHeight: .infinity)
                        .transition(.blurFade.combined(with: .scale(scale: 1.2)))
                }
            }
            Spacer(minLength: 0)
            ReviewFooter(review: review)
        }
        .padding(18)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .background(Ink(0.07), in: .rect(cornerRadius: 24))
        .overlay { RoundedRectangle(cornerRadius: 24).strokeBorder(Ink(0.08), lineWidth: 0.5) }
        .contentShape(.rect(cornerRadius: 24))
        .onTapGesture {
            if hidden {
                withAnimation(Motion.reveal) { revealed = true }
            } else if review.content.count > 170 {
                open()
            }
        }
        .sensoryFeedback(.impact(weight: .light), trigger: revealed)
    }
}

struct ReviewSheet: View {
    let review: MemberReview
    let film: String
    let tint: Color

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 20) {
                    ReviewAuthor(review: review, tint: tint, size: 46)
                    Text(review.content)
                        .font(.body)
                        .foregroundStyle(Ink(0.88))
                        .lineSpacing(4)
                        .textSelection(.enabled)
                    ReviewFooter(review: review)
                }
                .padding(.horizontal, 22)
                .padding(.vertical, 8)
            }
            .sheetChrome(title: film)
        }
        .environment(\.ambient, tint)
        .presentationDetents([.medium, .large])
        .presentationDragIndicator(.visible)
    }
}

extension MemberReview {
    var date: Date? {
        try? Date(updatedAt, strategy: .iso8601)
    }
}

struct Stars: View {
    let value: Double
    let tint: Color

    var body: some View {
        HStack(spacing: 1.5) {
            ForEach(1...5, id: \.self) { index in
                Image(systemName: value >= Double(index) ? "star.fill" : (value >= Double(index) - 0.5 ? "star.leadinghalf.filled" : "star.fill"))
                    .font(.system(size: 11))
                    .foregroundStyle(value >= Double(index) - 0.5 ? AnyShapeStyle(tint.mix(with: .white, by: 0.55)) : AnyShapeStyle(Ink(0.16)))
            }
        }
        .accessibilityLabel("\(value.formatted()) stars")
    }
}
