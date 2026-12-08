import SwiftUI

struct ListsSheet: View {
    let film: FilmSummary
    let tint: Color

    @State private var model: ListsModel
    @State private var creating = false
    @State private var newTitle = ""
    @State private var newPrivate = false
    @FocusState private var naming: Bool

    init(film: FilmSummary, tint: Color, services: Services) {
        self.film = film
        self.tint = tint
        _model = State(initialValue: ListsModel(film: film.id, library: services.library))
    }

    private var lists: [MyList]? { model.lists }
    private var pending: Set<String> { model.pending }
    private var saving: Bool { model.saving }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 18) {
                    header
                    composer
                    content
                }
                .padding(.horizontal, 20)
                .padding(.bottom, 32)
                .animation(Motion.swap, value: lists)
                .animation(Motion.swap, value: creating)
            }
            .scrollIndicators(.hidden)
            .sheetChrome(title: "Add to Lists")
            .failureAlert($model.failure)
        }
        .environment(\.ambient, tint)
        .tint(tint.mix(with: .white, by: 0.55))
        .presentationDetents([.medium, .large])
        .presentationDragIndicator(.visible)
        .task { await load() }
    }

    private var header: some View {
        HStack(spacing: 14) {
            Poster(path: film.posterPath, width: "w154")
                .frame(width: 44)
            VStack(alignment: .leading, spacing: 2) {
                Text(film.title)
                    .font(.headline)
                    .foregroundStyle(Ink(0.96))
                    .lineLimit(1)
                Text(summaryLine)
                    .font(.subheadline)
                    .foregroundStyle(Ink(0.55))
                    .contentTransition(.numericText())
            }
        }
        .padding(.top, 4)
    }

    private var summaryLine: String {
        guard lists != nil else { return "Loading your lists" }
        let count = model.containingCount
        switch count {
        case 0: return "Not in any of your lists"
        case 1: return "In 1 list"
        default: return "In \(count) lists"
        }
    }

    @ViewBuilder
    private var composer: some View {
        if creating {
            VStack(alignment: .leading, spacing: 14) {
                TextField("List name", text: $newTitle)
                    .font(.title3.weight(.semibold))
                    .focused($naming)
                    .submitLabel(.done)
                    .onSubmit { Task { await create() } }
                Toggle("Private", isOn: $newPrivate)
                    .font(.subheadline)
                HStack(spacing: 10) {
                    Button("Cancel") {
                        withAnimation(Motion.swap) { creating = false }
                        newTitle = ""
                    }
                    .frame(maxWidth: .infinity)
                    .frame(height: 46)
                    .glassEffect(.regular.interactive(), in: .capsule)
                    Button {
                        Task { await create() }
                    } label: {
                        Group {
                            if saving {
                                ProgressView()
                            } else {
                                Text("Create & Add")
                            }
                        }
                        .font(.headline)
                        .frame(maxWidth: .infinity)
                        .frame(height: 46)
                        .contentShape(.capsule)
                    }
                    .buttonStyle(.plain)
                    .glassEffect(.regular.tint(tint.mix(with: .white, by: 0.2).opacity(0.6)).interactive(), in: .capsule)
                    .disabled(ListsModel.trimmed(newTitle).isEmpty || saving)
                }
                .buttonStyle(.plain)
            }
            .padding(18)
            .background(Ink(0.07), in: .rect(cornerRadius: 24))
            .transition(.blurRise)
            .onAppear { naming = true }
        } else {
            Button {
                withAnimation(Motion.swap) { creating = true }
            } label: {
                Label("New List", systemImage: "plus")
                    .font(.headline)
                    .frame(maxWidth: .infinity)
                    .frame(height: 52)
                    .contentShape(.capsule)
            }
            .buttonStyle(.plain)
            .glassEffect(.regular.interactive(), in: .capsule)
            .transition(.blurFade)
        }
    }

    @ViewBuilder
    private var content: some View {
        if let lists {
            if lists.isEmpty {
                Text("You haven't made a list yet. Name one above and this film goes in first.")
                    .font(.callout)
                    .foregroundStyle(Ink(0.55))
                    .frame(maxWidth: .infinity)
                    .multilineTextAlignment(.center)
                    .padding(.top, 24)
                    .transition(.blurRise)
            } else {
                VStack(spacing: 4) {
                    ForEach(Array(lists.enumerated()), id: \.element.id) { index, list in
                        row(list)
                            .transition(.blurRise)
                        if index < lists.count - 1 {
                            Divider().opacity(0.35).padding(.leading, 74)
                        }
                    }
                }
            }
        } else {
            ProgressView()
                .frame(maxWidth: .infinity)
                .padding(.top, 32)
        }
    }

    private func row(_ list: MyList) -> some View {
        Button { Task { await model.toggle(list) } } label: {
            HStack(spacing: 14) {
                stack(list.posters)
                VStack(alignment: .leading, spacing: 3) {
                    Text(list.title)
                        .font(.body.weight(.semibold))
                        .foregroundStyle(Ink(0.96))
                        .lineLimit(1)
                    HStack(spacing: 6) {
                        Text("\(list.itemsCount) \(list.itemsCount == 1 ? "film" : "films")")
                            .contentTransition(.numericText())
                        if list.isPrivate {
                            Image(systemName: "lock.fill").font(.caption2)
                        }
                    }
                    .font(.footnote)
                    .foregroundStyle(Ink(0.5))
                }
                Spacer(minLength: 8)
                ZStack {
                    if pending.contains(list.id) {
                        ProgressView()
                            .transition(.blurFade)
                    } else {
                        Image(systemName: list.contains ? "checkmark.circle.fill" : "circle")
                            .font(.title2)
                            .foregroundStyle(list.contains ? AnyShapeStyle(tint.mix(with: .white, by: 0.6)) : AnyShapeStyle(Ink(0.3)))
                            .contentTransition(.symbolEffect(.replace))
                            .transition(.blurFade)
                    }
                }
                .frame(width: 30, height: 30)
            }
            .padding(.vertical, 10)
            .contentShape(.rect)
        }
        .buttonStyle(.plain)
        .disabled(pending.contains(list.id))
        .sensoryFeedback(.selection, trigger: list.contains)
    }

    private func stack(_ posters: [String?]) -> some View {
        ZStack(alignment: .leading) {
            if posters.isEmpty {
                RoundedRectangle(cornerRadius: 8)
                    .fill(Ink(0.08))
                    .frame(width: 40, height: 60)
                    .overlay { Image(systemName: "film.stack").foregroundStyle(Ink(0.35)) }
            }
            ForEach(Array(posters.prefix(3).enumerated().reversed()), id: \.offset) { index, path in
                Poster(path: path, width: "w92")
                    .frame(width: 40)
                    .shadow(color: .black.opacity(0.4), radius: 4, x: 2)
                    .offset(x: CGFloat(index) * 8)
            }
        }
        .frame(width: 60, height: 60, alignment: .leading)
    }

    private func load() async {
        await model.load()
        if model.startsWithComposer { withAnimation(Motion.swap) { creating = true } }
    }

    private func create() async {
        guard await model.create(title: newTitle, isPrivate: newPrivate) else { return }
        withAnimation(Motion.reveal) { creating = false }
        newTitle = ""
        newPrivate = false
    }
}
