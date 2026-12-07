import SwiftUI

struct StartView: View {
    @Environment(CoachCore.self) private var core
    let snapshot: Snapshot
    @State private var showMoves = false

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                Text("Adaptive Workout Coach")
                    .font(.largeTitle.bold())
                    .foregroundStyle(Theme.ink)
                Text("Pick what you want to work on, press Start, and follow along.")
                    .foregroundStyle(Theme.muted)

                if let notice = snapshot.notice {
                    Text(notice)
                        .font(.footnote)
                        .padding(12)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .background(Theme.cautionSoft, in: RoundedRectangle(cornerRadius: 12))
                }

                focusPicker
                planCard
                WeekView(days: snapshot.week, trained: snapshot.trainedThisWeek)

                Text("Not medical advice. Train within a comfortable range and stop for sharp pain. Demo videos load from YouTube's privacy-enhanced domain.")
                    .font(.footnote)
                    .foregroundStyle(Theme.muted)
            }
            .padding()
        }
    }

    private var focusPicker: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text("WHAT DO YOU WANT TO WORK ON?")
                .font(.caption.weight(.bold))
                .foregroundStyle(Theme.muted)
            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 8) {
                    ForEach(snapshot.focusOptions) { option in
                        let selected = option.id == snapshot.focus
                        Button { core.setFocus(option.id) } label: {
                            Text(shortName(option))
                                .font(.subheadline.weight(.semibold))
                                .padding(.horizontal, 14)
                                .frame(minHeight: 40)
                                .foregroundStyle(selected ? .white : Theme.ink)
                                .background(selected ? Theme.accent : Theme.card, in: Capsule())
                                .overlay(Capsule().stroke(selected ? .clear : Theme.line))
                        }
                        .accessibilityAddTraits(selected ? .isSelected : [])
                        .accessibilityIdentifier("focus-\(option.id)")
                    }
                }
            }
            if let option = snapshot.focusOptions.first(where: { $0.id == snapshot.focus }), option.name != shortName(option) {
                Text(option.name).font(.footnote).foregroundStyle(Theme.muted)
            }
        }
    }

    /// "Kettlebell (swing, halo, ...)" -> "Kettlebell" for the chip.
    private func shortName(_ option: FocusOption) -> String {
        option.name.components(separatedBy: " (").first ?? option.name
    }

    private var planCard: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text(snapshot.title)
                .font(.title2.bold())
                .foregroundStyle(Theme.ink)
                .accessibilityIdentifier("session-title")
            Text("About \(snapshot.estimateMinutes) minutes · \(snapshot.total) exercises")
                .font(.headline)
                .foregroundStyle(Theme.ink)
            HStack(spacing: 6) {
                ForEach(["warmup", "main", "cooldown"], id: \.self) { phase in
                    if let n = snapshot.phaseCounts[phase], n > 0 {
                        Text("\(Phase.label(phase)): \(n)")
                            .font(.caption.weight(.semibold))
                            .padding(.horizontal, 10).padding(.vertical, 5)
                            .background(Theme.accentSoft, in: Capsule())
                    }
                }
            }
            HStack(spacing: 10) {
                Button("Start") { core.start() }
                    .buttonStyle(PrimaryButtonStyle())
                    .accessibilityIdentifier("btn-start")
                Button { core.newPlan() } label: {
                    Image(systemName: "shuffle").font(.title3.bold())
                }
                .buttonStyle(SecondaryButtonStyle())
                .frame(width: 64)
                .accessibilityLabel("New set of moves")
            }
            DisclosureGroup("See the moves", isExpanded: $showMoves) {
                VStack(alignment: .leading, spacing: 10) {
                    ForEach(snapshot.moveList) { group in
                        Text(Phase.label(group.phase)).font(.subheadline.bold()).padding(.top, 4)
                        ForEach(Array(group.moves.enumerated()), id: \.offset) { i, move in
                            Text("\(i + 1). \(move)").font(.subheadline)
                        }
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(.top, 6)
            }
            .font(.headline)
            if !snapshot.notes.isEmpty {
                VStack(alignment: .leading, spacing: 6) {
                    ForEach(snapshot.notes, id: \.self) { note in
                        Label(note, systemImage: "exclamationmark.shield").font(.footnote)
                    }
                }
                .padding(12)
                .background(Theme.cautionSoft, in: RoundedRectangle(cornerRadius: 12))
            }
        }
        .card()
    }
}

struct WeekView: View {
    let days: [Day]
    let trained: Int

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text("This week").font(.title3.bold()).foregroundStyle(Theme.ink)
            Text(trained == 1 ? "1 day trained this week" : "\(trained) days trained this week")
                .font(.footnote).foregroundStyle(Theme.muted)
            HStack(spacing: 4) {
                ForEach(days) { day in
                    VStack(spacing: 2) {
                        Text(day.weekday.uppercased()).font(.system(size: 10, weight: .bold)).foregroundStyle(Theme.muted)
                        Text("\(day.day)").font(.headline)
                        Text(day.done ? "✓" : " ").font(.caption2.bold()).foregroundStyle(Theme.accent)
                    }
                    .frame(maxWidth: .infinity, minHeight: 64)
                    .background(day.done ? Theme.accentSoft : Theme.card.opacity(0.6), in: RoundedRectangle(cornerRadius: 10))
                    .overlay(RoundedRectangle(cornerRadius: 10).stroke(day.today ? Theme.today : (day.done ? Theme.accent : Theme.line), lineWidth: day.today ? 2 : 1))
                    .accessibilityElement(children: .ignore)
                    .accessibilityLabel("\(day.weekday) \(day.day)\(day.done ? ", trained: \(day.mark)" : "")")
                }
            }
        }
        .card()
    }
}
