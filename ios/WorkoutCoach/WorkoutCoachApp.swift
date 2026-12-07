import SwiftUI

@main
struct WorkoutCoachApp: App {
    @State private var core = CoachCore()

    var body: some Scene {
        WindowGroup {
            ContentView()
                .environment(core)
        }
    }
}
