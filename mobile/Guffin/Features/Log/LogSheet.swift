import SwiftUI

struct LogSheet: View {
    let tint: Color
    let saved: (FilmLog) -> Void

    @Environment(\.dismiss) private var dismiss
    @State private var model: LogModel
    @FocusState private var writing: Bool

    init(film: FilmSummary, log: FilmLog, tint: Color, services: Services, saved: @escaping (FilmLog) -> Void) {
        self.tint = tint
        self.saved = saved
        _model = State(initialValue: LogModel(film: film, existing: log, library: services.library))
    }

    private var film: FilmSummary { model.film }
    private var log: FilmLog { model.existing }
    private var trimmed: String { model.trimmed }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(spacing: 28) {
                    header
                    StarRating(value: $model.rating, tint: tint)
                    likeButton
                    dayPicker
                    reviewField
                    if let failure = model.failure {
                        Text(failure)
                            .font(.footnote)
                            .foregroundStyle(.red)
                            .multilineTextAlignment(.center)
                    }
                }
                .padding(20)
            }
            .scrollDismissesKeyboard(.interactively)
            .background { background }
            .navigationTitle(log.watched ? "Your log" : "Log film")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel", systemImage: "xmark") { dismiss() }
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Save", systemImage: "checkmark") { Task { await save() } }
                        .buttonStyle(.glassProminent)
                        .disabled(!model.canSave)
                }
            }
        }
        .tint(tint.mix(with: .white, by: 0.45))
        .presentationDetents([.large])
        .presentationBackground(.clear)
        .interactiveDismissDisabled(model.saving)
    }

    private var background: some View {
        ZStack {
            Rectangle().fill(.black)
            LinearGradient(colors: [tint.mix(with: .black, by: 0.45), .black], startPoint: .top, endPoint: .bottom)
                .opacity(0.9)
        }
        .ignoresSafeArea()
    }

    private var header: some View {
        HStack(spacing: 14) {
            Poster(path: film.posterPath, width: "w154")
                .frame(width: 58)
                .shadow(color: .black.opacity(0.4), radius: 10, y: 6)
            VStack(alignment: .leading, spacing: 4) {
                Text(film.title)
                    .font(.title3.bold())
                    .lineLimit(2)
                if let year = film.releaseDate?.year, !year.isEmpty {
                    Text(year).foregroundStyle(.secondary)
                }
                if log.diaryCount > 0 {
                    Text(log.diaryCount == 1 ? "Logged once" : "Logged \(log.diaryCount) times")
                        .font(.caption)
                        .foregroundStyle(.secondary)
                }
            }
            Spacer(minLength: 0)
        }
    }

    private var likeButton: some View {
        Button {
            model.liked.toggle()
        } label: {
            Label(model.liked ? "Liked" : "Like", systemImage: model.liked ? "heart.fill" : "heart")
                .font(.headline)
                .foregroundStyle(model.liked ? Color.pink : .primary)
                .contentTransition(.symbolEffect(.replace))
                .padding(.horizontal, 22)
                .padding(.vertical, 12)
        }
        .buttonStyle(.plain)
        .glassEffect(.regular.interactive(), in: .capsule)
        .symbolEffect(.bounce, value: model.liked)
        .sensoryFeedback(.impact(weight: .light), trigger: model.liked)
    }

    private var dayPicker: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text(log.watched ? "Watched again?" : "When did you watch it?")
                .font(.headline)
            Picker("Day", selection: $model.when.animation(.smooth)) {
                Text("Today").tag(LogModel.When.today)
                Text("Another day").tag(LogModel.When.other)
                Text(log.watched ? "Just edit" : "No date").tag(LogModel.When.none)
            }
            .pickerStyle(.segmented)
            if model.when == .other {
                DatePicker("Day", selection: $model.day, in: model.earliest...Date.now, displayedComponents: .date)
                    .datePickerStyle(.graphical)
                    .padding(8)
                    .glassEffect(in: .rect(cornerRadius: 22))
                    .transition(.opacity.combined(with: .move(edge: .top)))
            }
        }
    }

    private var reviewField: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack {
                Text("Review").font(.headline)
                Spacer()
                Text("\(trimmed.count)/800")
                    .font(.caption.monospacedDigit())
                    .foregroundStyle(trimmed.count > 800 ? .red : .secondary)
            }
            TextField("What did you think?", text: $model.content, axis: .vertical)
                .lineLimit(5...14)
                .focused($writing)
                .padding(16)
                .glassEffect(in: .rect(cornerRadius: 22))
            if let problem = model.problem, !writing {
                Text(problem).font(.caption).foregroundStyle(.secondary)
            }
            if !trimmed.isEmpty {
                Toggle("Contains spoilers", isOn: $model.spoiler)
                    .font(.subheadline)
            }
        }
    }

    private func save() async {
        guard let saved = await model.save() else { return }
        self.saved(saved)
        dismiss()
    }
}
