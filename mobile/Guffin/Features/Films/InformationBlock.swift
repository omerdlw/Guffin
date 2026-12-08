import SwiftUI

struct InformationBlock: View {
    struct Fact: Hashable {
        let label: String
        let value: String
    }

    let facts: [Fact]
    let companies: [Film.Company]

    var body: some View {
        VStack(alignment: .leading, spacing: 22) {
            Grid(alignment: .topLeading, horizontalSpacing: 20, verticalSpacing: 18) {
                ForEach(Array(stride(from: 0, to: facts.count, by: 2)), id: \.self) { index in
                    GridRow {
                        cell(facts[index])
                        if index + 1 < facts.count {
                            cell(facts[index + 1])
                        } else {
                            Color.clear.gridCellUnsizedAxes([.horizontal, .vertical])
                        }
                    }
                }
            }

            if !companies.isEmpty {
                VStack(alignment: .leading, spacing: 12) {
                    Text("Production")
                        .font(.subheadline.weight(.semibold))
                        .foregroundStyle(Ink(0.95))
                    FlowLogos(companies: companies)
                }
            }
        }
    }

    private func cell(_ fact: Fact) -> some View {
        VStack(alignment: .leading, spacing: 3) {
            Text(fact.label)
                .font(.subheadline.weight(.semibold))
                .foregroundStyle(Ink(0.95))
            Text(fact.value)
                .font(.subheadline)
                .foregroundStyle(Ink(0.6))
                .fixedSize(horizontal: false, vertical: true)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

private struct FlowLogos: View {
    let companies: [Film.Company]

    var body: some View {
        ScrollView(.horizontal) {
            HStack(spacing: 10) {
                ForEach(companies) { company in
                    Group {
                        if let logo = company.logoPath {
                            AsyncImage(url: TMDB.image(logo, width: "w300")) { image in
                                image
                                    .renderingMode(.template)
                                    .resizable()
                                    .scaledToFit()
                                    .foregroundStyle(Ink(0.85))
                            } placeholder: {
                                Color.clear
                            }
                            .frame(width: 84, height: 26)
                        } else {
                            Text(company.name)
                                .font(.footnote.weight(.semibold))
                                .foregroundStyle(Ink(0.8))
                                .lineLimit(1)
                                .fixedSize()
                        }
                    }
                    .padding(.horizontal, 16)
                    .frame(height: 56)
                    .background(Ink(0.06), in: .rect(cornerRadius: 16))
                    .accessibilityLabel(company.name)
                }
            }
        }
        .scrollIndicators(.hidden)
        .scrollClipDisabled()
    }
}
