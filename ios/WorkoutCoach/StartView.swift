import SwiftUI

/// Just Start and the week, centered on the screen. Today's moves show
/// once the workout starts.
struct StartView: View {
    @Environment(CoachCore.self) private var core
    let snapshot: Snapshot
    @State private var screen = "today"

    var body: some View {
        GeometryReader { geometry in
            ScrollView {
                VStack(spacing: 16) {
                    // Same drawing as docs/mascot.svg (ios/scripts/make-mascot.sh).
                    Image("Mascot")
                        .resizable()
                        .scaledToFit()
                        .frame(maxWidth: 150)
                        .padding(.bottom, -12)
                        .accessibilityLabel("Bell Tolls mascot: a kettlebell with a terminal prompt on its face")
                        .accessibilityIdentifier("mascot")
                    Text("Bell Tolls")
                        .font(.largeTitle.bold())
                        .foregroundStyle(Theme.ink)
                        .multilineTextAlignment(.center)

                    Picker("Screen", selection: $screen) {
                        Text("Today").tag("today")
                        Text("History").tag("history")
                    }
                    .pickerStyle(.segmented)
                    .frame(maxWidth: 320)
                    .accessibilityIdentifier("view-tabs")

                    if screen == "history" {
                        HistoryView(history: snapshot.history)
                    } else {

                    if let notice = snapshot.notice {
                        Text(notice)
                            .font(.footnote)
                            .padding(12)
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .background(Theme.cautionSoft, in: RoundedRectangle(cornerRadius: 12))
                    }

                    VStack(spacing: 10) {
                        Button("Start") { core.start() }
                            .buttonStyle(PrimaryButtonStyle())
                            .disabled(!snapshot.canStart)
                            .opacity(snapshot.canStart ? 1 : 0.45)
                            .accessibilityIdentifier("btn-start")
                        if let last = snapshot.last {
                            Text("Last workout: \(last.cycles) \(last.cycles == 1 ? "cycle" : "cycles") in \(last.minutes) min")
                                .font(.footnote).foregroundStyle(Theme.muted)
                                .accessibilityIdentifier("last-workout")
                        }
                        PlanPicker(snapshot: snapshot)
                    }
                    .card()

                    WeekView(days: snapshot.week, trained: snapshot.trainedThisWeek)
                    }

                    Text("Not medical advice. Stop for sharp pain.")
                        .font(.footnote)
                        .foregroundStyle(Theme.muted)
                }
                .frame(maxWidth: 640)
                .padding()
                // Centered both ways; still scrolls when the screen is short.
                .frame(maxWidth: .infinity, minHeight: geometry.size.height)
            }
        }
    }
}

/// My 4, Random 5, or Pick; the moves (a checklist for Pick); the bell weight.
struct PlanPicker: View {
    @Environment(CoachCore.self) private var core
    let snapshot: Snapshot

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            Picker("Plan", selection: Binding(get: { snapshot.plan }, set: { core.setPlan($0) })) {
                ForEach(snapshot.plans) { Text($0.name).tag($0.id) }
            }
            .pickerStyle(.segmented)
            .accessibilityIdentifier("plan-tabs")

            if snapshot.plan == "custom" {
                LazyVGrid(columns: [GridItem(.adaptive(minimum: 150), alignment: .leading)], alignment: .leading, spacing: 4) {
                    ForEach(snapshot.choices) { choice in
                        Button { core.toggleMove(choice.id) } label: {
                            Label(choice.name, systemImage: choice.picked ? "checkmark.square.fill" : "square")
                                .font(.subheadline)
                                .foregroundStyle(choice.picked ? Theme.accent : Theme.ink)
                                .frame(minHeight: 36, alignment: .leading)
                        }
                        .buttonStyle(.plain)
                        .accessibilityAddTraits(choice.picked ? .isSelected : [])
                    }
                }
                if !snapshot.canStart {
                    Text("Pick at least one move to start.").font(.footnote).foregroundStyle(Theme.muted)
                }
            } else {
                VStack(alignment: .leading, spacing: 2) {
                    ForEach(Array(snapshot.moves.enumerated()), id: \.element.id) { i, move in
                        Text("\(i + 1). \(move.name)").font(.subheadline).foregroundStyle(Theme.muted)
                    }
                }
            }

            if let lb = snapshot.weightLb {
                HStack(spacing: 12) {
                    Text("Bell").foregroundStyle(Theme.muted)
                    Button("−") { core.setWeight(lb - snapshot.weightStep) }
                        .buttonStyle(SecondaryButtonStyle()).frame(width: 56)
                        .accessibilityLabel("Lighter")
                    Text("\(lb) lb").font(.title3.bold()).monospacedDigit().foregroundStyle(Theme.ink)
                        .frame(minWidth: 70)
                        .accessibilityIdentifier("weight-value")
                    Button("+") { core.setWeight(lb + snapshot.weightStep) }
                        .buttonStyle(SecondaryButtonStyle()).frame(width: 56)
                        .accessibilityLabel("Heavier")
                }
                .frame(maxWidth: .infinity)
            }
        }
        .padding(.top, 6)
    }
}

/// Totals and saved workouts, kept only on this device, with a Share
/// button so the person can keep their own copy.
struct HistoryView: View {
    @Environment(CoachCore.self) private var core
    let history: History
    @State private var copied = false

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("History").font(.title3.bold()).foregroundStyle(Theme.ink)
            Text("Saved only on this device. No account, no server.")
                .font(.footnote).foregroundStyle(Theme.muted)
            HStack(spacing: 8) {
                total("Workouts", history.workouts)
                total("This month", history.thisMonth)
                total("Cycles", history.totalCycles)
                total("Minutes", history.totalMinutes)
            }
            if history.items.isEmpty {
                Text("No saved workouts yet. Finish a workout and it shows up here.")
                    .font(.subheadline).foregroundStyle(Theme.muted)
            } else {
                VStack(alignment: .leading, spacing: 0) {
                    ForEach(history.items) { item in
                        VStack(alignment: .leading, spacing: 4) {
                            HStack(alignment: .firstTextBaseline) {
                                Text(item.label).font(.subheadline.bold()).foregroundStyle(Theme.ink)
                                Spacer()
                                Text(facts(item)).font(.subheadline).foregroundStyle(Theme.muted)
                            }
                            Text(item.moves.joined(separator: ", ")).font(.footnote).foregroundStyle(Theme.muted)
                        }
                        .padding(.vertical, 10)
                        .accessibilityElement(children: .combine)
                        Divider()
                    }
                }
            }
            Text("This week as text").font(.headline).foregroundStyle(Theme.ink)
            Text(history.weekText)
                .font(.footnote.monospaced())
                .foregroundStyle(Theme.ink)
                .textSelection(.enabled)
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(10)
                .background(Theme.accentSoft.opacity(0.5), in: RoundedRectangle(cornerRadius: 12))
                .accessibilityIdentifier("week-text")
            HStack(spacing: 8) {
                Button(copied ? "Copied" : "Copy week") {
                    UIPasteboard.general.string = history.weekText
                    copied = true
                }
                .buttonStyle(PrimaryButtonStyle())
                .accessibilityIdentifier("btn-copy-week")
                ShareLink(item: history.weekText, subject: Text("Bell Tolls: this week")) {
                    Label("Share week", systemImage: "square.and.arrow.up").frame(maxWidth: .infinity)
                }
                .buttonStyle(SecondaryButtonStyle())
                .accessibilityIdentifier("btn-share-week")
            }
            .onChange(of: history.weekText) { copied = false }
            ShareLink(item: core.exportData(), preview: SharePreview("Bell Tolls history")) {
                Label("Share my data", systemImage: "square.and.arrow.up").frame(maxWidth: .infinity)
            }
            .buttonStyle(SecondaryButtonStyle())
            .accessibilityIdentifier("btn-export")
        }
        .card()
    }

    private func total(_ label: String, _ n: Int) -> some View {
        VStack(spacing: 2) {
            Text("\(n)").font(.title3.weight(.heavy)).monospacedDigit().foregroundStyle(Theme.ink)
            Text(label).font(.caption2.bold()).foregroundStyle(Theme.muted).lineLimit(1).minimumScaleFactor(0.7)
        }
        .frame(maxWidth: .infinity).padding(.vertical, 10)
        .background(Theme.accentSoft, in: RoundedRectangle(cornerRadius: 12))
        .accessibilityElement(children: .combine)
    }

    private func facts(_ item: HistoryItem) -> String {
        "\(item.cycles) \(item.cycles == 1 ? "cycle" : "cycles") · \(item.minutes) min" + (item.weightLb.map { " · \($0) lb" } ?? "")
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
                    .accessibilityLabel("\(day.weekday) \(day.day)\(day.done ? ", trained" : "")")
                }
            }
        }
        .card()
    }
}
