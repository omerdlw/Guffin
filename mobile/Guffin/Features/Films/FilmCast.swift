import SwiftUI

struct CastStrip: View {
    struct Person: Identifiable {
        let id: String
        let personID: Int
        let name: String
        let role: String
        let path: String?
    }

    let people: [Person]
    let tint: Color

    var body: some View {
        ScrollView(.horizontal) {
            LazyHStack(alignment: .top, spacing: 8) {
                ForEach(people) { person in
                    NavigationLink(value: PersonRoute(id: person.personID, name: person.name, profilePath: person.path)) {
                        VStack(spacing: 8) {
                            Portrait(path: person.path, name: person.name)
                                .frame(width: 86, height: 86)
                                .shadow(color: .black.opacity(0.35), radius: 10, y: 5)
                            VStack(spacing: 2) {
                                Text(person.name)
                                    .font(.caption.weight(.semibold))
                                    .foregroundStyle(Ink(0.95))
                                    .lineLimit(1)
                                    .minimumScaleFactor(0.75)
                                Text(person.role)
                                    .font(.caption)
                                    .foregroundStyle(Ink(0.5))
                                    .lineLimit(1)
                            }
                            .multilineTextAlignment(.center)
                        }
                        .frame(width: 104)
                        .shelfItem()
                    }
                    .buttonStyle(.plain)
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

struct Portrait: View {
    let path: String?
    let name: String

    var body: some View {
        FillImage(url: TMDB.image(path, width: "w185"))
            .background {
                Text(Self.initials(name))
                    .font(.headline)
                    .foregroundStyle(.secondary)
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                    .background(Ink(0.08))
            }
            .clipShape(.circle)
            .overlay { Circle().strokeBorder(Ink(0.12), lineWidth: 0.5) }
    }

    static func initials(_ name: String) -> String {
        name.split(separator: " ").prefix(2).compactMap(\.first).map(String.init).joined()
    }
}

struct PeopleSheet: View {
    enum Tab: String, Identifiable, CaseIterable {
        case cast = "Cast"
        case crew = "Crew"
        var id: String { rawValue }
    }

    let film: FilmPresentation
    @State var tab: Tab

    var body: some View {
        NavigationStack {
            List {
                switch tab {
                case .cast:
                    ForEach(film.orderedCast) { person in
                        row(person.profilePath, person.name, person.character ?? "")
                    }
                case .crew:
                    ForEach(film.orderedCrew) { person in
                        row(person.profilePath, person.name, person.jobs.joined(separator: ", "))
                    }
                }
            }
            .listStyle(.plain)
            .scrollContentBackground(.hidden)
            .safeAreaInset(edge: .top) {
                Picker("People", selection: $tab) {
                    ForEach(Tab.allCases) { Text($0.rawValue).tag($0) }
                }
                .pickerStyle(.segmented)
                .padding(.horizontal, 20)
                .padding(.bottom, 8)
            }
            .sheetChrome(title: film.title)
        }
        .presentationDetents([.medium, .large])
        .presentationDragIndicator(.visible)
    }

    private func row(_ path: String?, _ name: String, _ subtitle: String) -> some View {
        HStack(spacing: 14) {
            Portrait(path: path, name: name)
                .frame(width: 44, height: 44)
            VStack(alignment: .leading, spacing: 2) {
                Text(name).font(.body.weight(.semibold))
                if !subtitle.isEmpty {
                    Text(subtitle).font(.subheadline).foregroundStyle(.secondary)
                }
            }
            .lineLimit(1)
        }
        .listRowBackground(Color.clear)
    }
}

