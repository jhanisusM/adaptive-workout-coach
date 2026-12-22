import Foundation

/// What the shared code reports after every call (AdultApp.view() in
/// docs/app.js, via Bridge.snapshot()). Field names match the web code.
struct Snapshot: Decodable, Equatable {
    var status: String
    var moves: [Move]
    var cycles: Int
    var cycleGoal: Int
    var targetMinutes: Int
    var canShuffle: Bool
    var canStart: Bool
    var plan: String
    var plans: [Plan]
    var choices: [Choice]
    var weightLb: Int?
    var weightStep: Int
    var startedAt: Double?
    var pausedAt: Double?
    var pausedMs: Double
    var last: LastWorkout?
    var week: [Day]
    var trainedThisWeek: Int
    var history: History
    var notice: String?

    var isIdle: Bool { status == "idle" }
    var isPaused: Bool { status == "paused" }
    var isActive: Bool { !isIdle }

    /// Workout time at `date`, worked out from the saved timestamps, so it
    /// keeps counting while the app is closed and holds while paused.
    func elapsedMs(at date: Date) -> Double {
        guard let startedAt else { return 0 }
        let end = pausedAt ?? date.timeIntervalSince1970 * 1000
        return max(0, end - startedAt - pausedMs)
    }
}

struct Move: Decodable, Equatable, Identifiable {
    var id: String
    var name: String
    var reps: String
    var cue: String
    var demoUrl: String
    var kneeLoad: Bool

    /// The YouTube id of the demo. The shared code only passes
    /// https://www.youtube.com/watch?v=<id> links.
    var videoID: String? {
        guard let items = URLComponents(string: demoUrl)?.queryItems,
              let id = items.first(where: { $0.name == "v" })?.value,
              id.range(of: "^[A-Za-z0-9_-]{11}$", options: .regularExpression) != nil else { return nil }
        return id
    }
}

struct LastWorkout: Decodable, Equatable {
    var day: String
    var cycles: Int
    var minutes: Int
    var weightLb: Int?
}

/// Saved workouts on this device: totals, then each one, newest first.
struct History: Decodable, Equatable {
    var workouts: Int
    var totalCycles: Int
    var totalMinutes: Int
    var thisMonth: Int
    var weekText: String
    var items: [HistoryItem]
}

struct HistoryItem: Decodable, Equatable, Identifiable {
    var id: String
    var day: String
    var label: String
    var cycles: Int
    var minutes: Int
    var weightLb: Int?
    var moves: [String]
}

/// A plan on the start screen: My 4, Random 5, or Pick.
struct Plan: Decodable, Equatable, Identifiable {
    var id: String
    var name: String
    var selected: Bool
}

/// One move in the Pick list.
struct Choice: Decodable, Equatable, Identifiable {
    var id: String
    var name: String
    var picked: Bool
}

struct Day: Decodable, Equatable, Identifiable {
    var key: String
    var weekday: String
    var day: Int
    var today: Bool
    var done: Bool
    var mark: String
    var id: String { key }
}
