import Foundation

/// What the shared engine reports after every call (Bridge.snapshot() in
/// bridge.js). Field names match the web code.
struct Snapshot: Decodable, Equatable {
    var status: String
    var mode: String
    var title: String
    var index: Int
    var total: Int
    var doneCount: Int
    var current: Slot?
    var next: Slot?
    var remainingMs: Double?
    var elapsedMs: Double
    var estimateMinutes: Int
    var phaseCounts: [String: Int]
    var moveList: [MoveGroup]
    var notes: [String]
    var summary: Summary?
    var focus: String
    var focusOptions: [FocusOption]
    var week: [Day]
    var notice: String?

    var isIdle: Bool { status == "idle" }
    var isFinished: Bool { status == "finished" }
    var isPaused: Bool { status == "paused" }
    var isConfirmingEnd: Bool { status == "confirmEnd" }
    var isActive: Bool { !isIdle && !isFinished }
    var isRest: Bool { mode == "rest" }
    var progress: Double { total > 0 ? Double(doneCount) / Double(total) : 0 }
    var trainedThisWeek: Int { week.filter(\.done).count }
}

struct Slot: Decodable, Equatable {
    var id: String
    var name: String
    var phase: String
    var dose: Dose
    var demoUrl: String
    var focus: String
    var equipment: [String]
    var note: String
    var caution: String

    var isTimed: Bool { dose.kind == "time" }

    /// The YouTube id of the demo, if any. The engine only passes
    /// https://www.youtube.com/watch?v=<id> links.
    var videoID: String? {
        guard let items = URLComponents(string: demoUrl)?.queryItems,
              let id = items.first(where: { $0.name == "v" })?.value,
              id.range(of: "^[A-Za-z0-9_-]{11}$", options: .regularExpression) != nil else { return nil }
        return id
    }
}

struct Dose: Decodable, Equatable {
    var kind: String
    var label: String
    var perSide: Bool?
}

struct MoveGroup: Decodable, Equatable, Identifiable {
    var phase: String
    var moves: [String]
    var id: String { phase }
}

struct Summary: Decodable, Equatable {
    var total: Int
    var completed: Int
    var skipped: Int
    var elapsedMs: Double
}

struct FocusOption: Decodable, Equatable, Identifiable {
    var id: String
    var name: String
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

enum Phase {
    static func label(_ phase: String) -> String {
        switch phase {
        case "warmup": return "Warm-up"
        case "main": return "Main"
        case "cooldown": return "Cool-down"
        default: return phase
        }
    }
}
