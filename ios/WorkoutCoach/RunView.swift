import SwiftUI

/// The running workout: a clock that keeps going, the cycle count, a big
/// +1 Cycle button, and today's moves with a short demo for each.
struct RunView: View {
    @Environment(CoachCore.self) private var core
    let snapshot: Snapshot
    @State private var openMove: String?
    @State private var confirmFinish = false
    @State private var confirmReset = false

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                counters
                Button("+1 Cycle") { core.addCycle() }
                    .buttonStyle(PrimaryButtonStyle())
                    .accessibilityIdentifier("btn-cycle")
                moveList
                controls
            }
            .padding()
        }
    }

    private var finishTitle: String {
        let minutes = Int((snapshot.elapsedMs(at: .now) / 60000).rounded())
        return snapshot.cycles > 0
            ? "Finish and save \(snapshot.cycles) \(snapshot.cycles == 1 ? "cycle" : "cycles") in \(minutes) min?"
            : "No cycles counted yet. End without saving?"
    }

    private var counters: some View {
        HStack(alignment: .bottom, spacing: 12) {
            VStack(alignment: .leading, spacing: 4) {
                TimelineView(.periodic(from: .now, by: 1)) { context in
                    Text(Clock.elapsed(snapshot.elapsedMs(at: context.date)))
                        .font(.system(size: 76, weight: .heavy, design: .rounded).monospacedDigit())
                        .foregroundStyle(Theme.ink)
                        .minimumScaleFactor(0.5)
                        .lineLimit(1)
                        .accessibilityIdentifier("clock")
                }
                Text((snapshot.isPaused ? "Paused" : "of about \(snapshot.targetMinutes) min") + (snapshot.weightLb.map { " · \($0) lb" } ?? ""))
                    .font(.subheadline.weight(.bold))
                    .foregroundStyle(snapshot.isPaused ? Theme.caution : Theme.muted)
            }
            Spacer(minLength: 0)
            VStack(spacing: 2) {
                Text("\(snapshot.cycles)")
                    .font(.system(size: 64, weight: .black, design: .rounded).monospacedDigit())
                    .foregroundStyle(Theme.accent)
                    .contentTransition(.numericText())
                    .accessibilityIdentifier("cycle-count")
                Text("cycles of \(snapshot.cycleGoal)")
                    .font(.caption.weight(.bold))
                    .foregroundStyle(Theme.muted)
            }
            .padding(.horizontal, 14).padding(.vertical, 10)
            .background(Theme.accentSoft, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
            .accessibilityElement(children: .ignore)
            .accessibilityLabel("Cycle \(snapshot.cycles) of \(snapshot.cycleGoal)")
        }
        .card()
    }

    private var moveList: some View {
        VStack(spacing: 0) {
            ForEach(Array(snapshot.moves.enumerated()), id: \.element.id) { i, move in
                VStack(alignment: .leading, spacing: 10) {
                    Button {
                        withAnimation(.snappy) { openMove = openMove == move.id ? nil : move.id }
                    } label: {
                        HStack(spacing: 10) {
                            Text("\(i + 1)")
                                .font(.subheadline.bold())
                                .frame(width: 28, height: 28)
                                .background(Theme.accentSoft, in: Circle())
                                .foregroundStyle(Theme.accent)
                            Text(move.name).font(.headline).foregroundStyle(Theme.ink)
                            Spacer()
                            Text(move.reps).font(.subheadline.weight(.semibold)).foregroundStyle(Theme.muted)
                            Image(systemName: openMove == move.id ? "chevron.down" : "play.fill")
                                .font(.footnote).foregroundStyle(Theme.accent).frame(width: 18)
                        }
                        .frame(minHeight: 52)
                        .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                    .accessibilityHint(openMove == move.id ? "Hides the demo" : "Shows the demo")
                    if openMove == move.id {
                        Text(move.cue).font(.subheadline).foregroundStyle(Theme.ink)
                        if let id = move.videoID {
                            DemoVideoView(videoID: id, title: move.name).id(id)
                        }
                    }
                }
                .padding(.vertical, 4)
                if i < snapshot.moves.count - 1 { Divider() }
            }
        }
        .card()
    }

    private var controls: some View {
        HStack(spacing: 8) {
            if snapshot.isPaused {
                Button("Resume") { core.resume() }.buttonStyle(SecondaryButtonStyle())
            } else {
                Button("Pause") { core.pause() }.buttonStyle(SecondaryButtonStyle())
            }
            if snapshot.cycles > 0 {
                Button("Undo") { core.undoCycle() }.buttonStyle(SecondaryButtonStyle())
                    .accessibilityLabel("Undo cycle")
            }
            if snapshot.canShuffle {
                Button {
                    openMove = nil
                    core.shuffle()
                } label: { Image(systemName: "shuffle") }
                    .buttonStyle(SecondaryButtonStyle())
                    .accessibilityLabel("Shuffle moves")
            }
            // Each dialog sits on its own button: two on one view and SwiftUI shows only one.
            Button { confirmReset = true } label: { Image(systemName: "arrow.counterclockwise") }
                .buttonStyle(SecondaryButtonStyle())
                .accessibilityLabel("Reset")
                .accessibilityIdentifier("btn-reset")
                .confirmationDialog("Reset the clock and cycles to 0? This workout is not saved.", isPresented: $confirmReset, titleVisibility: .visible) {
                    Button("Reset", role: .destructive) { core.reset() }
                    Button("Keep going", role: .cancel) {}
                }
            Button("Finish") { confirmFinish = true }
                .buttonStyle(SecondaryButtonStyle(tint: Theme.caution))
                .accessibilityIdentifier("btn-finish")
                .confirmationDialog(finishTitle, isPresented: $confirmFinish, titleVisibility: .visible) {
                    Button(snapshot.cycles > 0 ? "Save workout" : "End without saving", role: snapshot.cycles > 0 ? ButtonRole?.none : .destructive) {
                        openMove = nil
                        core.finish()
                    }
                    Button("Keep going", role: .cancel) {}
                }
        }
    }
}
