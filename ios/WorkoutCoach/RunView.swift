import SwiftUI

struct RunView: View {
    @Environment(CoachCore.self) private var core
    let snapshot: Snapshot

    private var shown: Slot? { snapshot.isRest ? (snapshot.next ?? snapshot.current) : snapshot.current }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 14) {
                header
                if snapshot.isRest { restBody } else { exerciseBody }
                if let id = shown?.videoID {
                    DemoVideoView(videoID: id, title: shown?.name ?? "Demo")
                        .id(id)
                }
                controls
            }
            .padding()
        }
        .task(id: snapshot.isActive) {
            while !Task.isCancelled {
                core.tick()
                try? await Task.sleep(for: .milliseconds(250))
            }
        }
    }

    private var header: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack {
                Text(phaseText).font(.subheadline.weight(.bold)).foregroundStyle(Theme.accent)
                Spacer()
                if snapshot.isPaused {
                    Text("PAUSED").font(.caption.bold()).padding(.horizontal, 8).padding(.vertical, 3)
                        .background(Theme.cautionSoft, in: Capsule()).foregroundStyle(Theme.caution)
                }
                Text("Total \(Clock.elapsed(snapshot.elapsedMs))").font(.subheadline.monospacedDigit()).foregroundStyle(Theme.muted)
            }
            ProgressView(value: snapshot.progress)
                .accessibilityValue("\(snapshot.doneCount) of \(snapshot.total) done")
            Text(snapshot.isRest ? "Next: exercise \(snapshot.index + 2) of \(snapshot.total)" : "Exercise \(snapshot.index + 1) of \(snapshot.total)")
                .font(.footnote).foregroundStyle(Theme.muted)
        }
    }

    private var phaseText: String {
        guard let slot = shown else { return "" }
        let phase = Phase.label(slot.phase)
        return slot.phase == "main" && !slot.focus.isEmpty ? "\(phase) · \(slot.focus)" : phase
    }

    private var countdown: some View {
        Text(Clock.countdown(snapshot.remainingMs ?? 0))
            .font(.system(size: 72, weight: .heavy, design: .rounded).monospacedDigit())
            .foregroundStyle(Theme.ink)
            .contentTransition(.numericText(countsDown: true))
            .frame(maxWidth: .infinity)
    }

    private var restBody: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text("Rest").font(.largeTitle.bold()).foregroundStyle(Theme.ink)
            countdown
            if let next = snapshot.next {
                Text("Up next: \(next.name) · \(next.dose.label)")
                    .font(.headline).foregroundStyle(Theme.ink)
            }
        }
        .card()
    }

    private var exerciseBody: some View {
        VStack(alignment: .leading, spacing: 10) {
            if let slot = snapshot.current {
                Text(slot.name).font(.largeTitle.bold()).foregroundStyle(Theme.ink)
                    .accessibilityIdentifier("exercise-name")
                Text(slot.dose.label).font(.title3.weight(.semibold)).foregroundStyle(Theme.accent)
                if slot.isTimed { countdown }
                if !slot.note.isEmpty { Text(slot.note).foregroundStyle(Theme.ink) }
                if !slot.caution.isEmpty {
                    Label(slot.caution, systemImage: "exclamationmark.triangle.fill")
                        .font(.subheadline.weight(.semibold)).foregroundStyle(Theme.caution)
                }
                if !slot.equipment.isEmpty {
                    Text("Equipment: " + slot.equipment.joined(separator: ", "))
                        .font(.footnote).foregroundStyle(Theme.muted)
                }
            }
        }
        .card()
    }

    private var controls: some View {
        VStack(spacing: 10) {
            if snapshot.isConfirmingEnd { endConfirm } else { runButtons }
        }
    }

    private var endConfirm: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text("End this workout?").font(.headline)
            Text("It will not be marked on your calendar.").font(.subheadline).foregroundStyle(Theme.muted)
            HStack(spacing: 10) {
                Button("Keep going") { core.cancelEnd() }.buttonStyle(PrimaryButtonStyle(tall: false))
                Button("End workout") { core.confirmEnd() }.buttonStyle(SecondaryButtonStyle(tint: Theme.caution))
            }
        }
        .card()
    }

    @ViewBuilder private var runButtons: some View {
        VStack(spacing: 10) {
            if !snapshot.isPaused {
                if snapshot.isRest {
                    Button("Skip rest") { core.skipRest() }.buttonStyle(PrimaryButtonStyle())
                } else {
                    Button("Done") { core.done() }.buttonStyle(PrimaryButtonStyle())
                        .accessibilityIdentifier("btn-done")
                }
            }
            HStack(spacing: 10) {
                if snapshot.isPaused {
                    Button("Resume") { core.resume() }.buttonStyle(PrimaryButtonStyle(tall: false))
                } else {
                    Button("Pause") { core.pause() }.buttonStyle(SecondaryButtonStyle())
                }
                if !snapshot.isRest && !snapshot.isPaused {
                    Button("Skip") { core.skip() }.buttonStyle(SecondaryButtonStyle())
                }
                Button("End") { core.requestEnd() }.buttonStyle(SecondaryButtonStyle(tint: Theme.caution))
            }
        }
    }
}

struct FinishView: View {
    @Environment(CoachCore.self) private var core
    let snapshot: Snapshot

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                VStack(alignment: .leading, spacing: 10) {
                    Image(systemName: "checkmark.seal.fill").font(.system(size: 48)).foregroundStyle(Theme.accent)
                    Text("Workout complete").font(.largeTitle.bold()).foregroundStyle(Theme.ink)
                    if let s = snapshot.summary {
                        Text("Exercises completed: \(s.completed) of \(s.total)")
                        Text("Skipped: \(s.skipped)")
                        Text("Total time: \(Int(s.elapsedMs / 60000)) min")
                    }
                    Button("Done") { core.newPlan() }.buttonStyle(PrimaryButtonStyle()).padding(.top, 8)
                }
                .card()
                WeekView(days: snapshot.week, trained: snapshot.trainedThisWeek)
            }
            .padding()
        }
    }
}
