import SwiftUI

/// Just Start and the week, centered on the screen. Today's moves show
/// once the workout starts.
struct StartView: View {
    @Environment(CoachCore.self) private var core
    let snapshot: Snapshot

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
                            .accessibilityIdentifier("btn-start")
                        if let last = snapshot.last {
                            Text("Last workout: \(last.cycles) \(last.cycles == 1 ? "cycle" : "cycles") in \(last.minutes) min")
                                .font(.footnote).foregroundStyle(Theme.muted)
                                .accessibilityIdentifier("last-workout")
                        }
                    }
                    .card()

                    WeekView(days: snapshot.week, trained: snapshot.trainedThisWeek)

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
