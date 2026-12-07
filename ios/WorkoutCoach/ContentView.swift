import SwiftUI

struct ContentView: View {
    @Environment(CoachCore.self) private var core
    @Environment(\.scenePhase) private var scenePhase

    var body: some View {
        ZStack {
            Theme.background
            if let snapshot = core.snapshot {
                switch snapshot.status {
                case "idle": StartView(snapshot: snapshot)
                case "finished": FinishView(snapshot: snapshot)
                default: RunView(snapshot: snapshot)
                }
            } else {
                ContentUnavailableView("The workout could not load",
                                       systemImage: "exclamationmark.triangle",
                                       description: Text(core.loadError ?? "Unknown error"))
            }
        }
        .tint(Theme.accent)
        .onChange(of: scenePhase) { _, phase in
            if phase == .active { core.tick() }
        }
        .onChange(of: core.snapshot?.isActive ?? false, initial: true) { _, active in
            UIApplication.shared.isIdleTimerDisabled = active
        }
    }
}
