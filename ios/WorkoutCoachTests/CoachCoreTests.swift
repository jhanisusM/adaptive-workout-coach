import SwiftUI
import XCTest
@testable import WorkoutCoach

/// Drives the shared web code through the Swift host, the way the buttons
/// do. Each test gets its own empty UserDefaults suite.
@MainActor
final class CoachCoreTests: XCTestCase {
    private var suiteName = ""
    private var defaults: UserDefaults!

    override func setUp() async throws {
        suiteName = "CoachCoreTests-\(UUID().uuidString)"
        defaults = UserDefaults(suiteName: suiteName)
    }

    override func tearDown() async throws {
        defaults.removePersistentDomain(forName: suiteName)
    }

    private func makeCore() -> CoachCore {
        CoachCore(defaults: defaults, bundle: Bundle(for: CoachCore.self))
    }

    func testMyFourIsTheDefaultAt35Pounds() throws {
        let core = makeCore()
        var s = try XCTUnwrap(core.snapshot)
        XCTAssertEqual(s.plan, "preset")
        XCTAssertEqual(s.moves.map(\.name), ["Goblet Squat to a Box", "Plank", "Kettlebell Hip Thrust", "Overhead Goblet Squat"])
        XCTAssertEqual(s.weightLb, 35)
        XCTAssertFalse(s.canShuffle)
        core.setWeight(40)
        core.setPlan("custom")
        XCTAssertEqual(core.snapshot?.canStart, false)
        core.toggleMove("kettlebell-halo")
        core.start()
        s = try XCTUnwrap(core.snapshot)
        XCTAssertEqual(s.moves.map(\.id), ["kettlebell-halo"])
        XCTAssertEqual(s.weightLb, 40)
        core.addCycle()
        core.finish()
        XCTAssertEqual(makeCore().snapshot?.last?.weightLb, 40, "kept after a relaunch")
    }

    func testResetStartsTheClockAndCyclesOver() throws {
        let core = makeCore()
        core.start()
        let moves = core.snapshot?.moves
        core.addCycle()
        core.pause()
        let before = try XCTUnwrap(core.snapshot?.startedAt)
        core.reset()
        let s = try XCTUnwrap(core.snapshot)
        XCTAssertEqual(s.status, "running")
        XCTAssertEqual(s.cycles, 0)
        XCTAssertEqual(s.pausedMs, 0)
        XCTAssertGreaterThanOrEqual(try XCTUnwrap(s.startedAt), before)
        XCTAssertEqual(s.moves, moves)
        XCTAssertEqual(s.history.workouts, 0)
    }

    func testFinishedWorkoutsGoIntoTheHistory() throws {
        let core = makeCore()
        XCTAssertEqual(core.snapshot?.history.workouts, 0)
        core.start()
        core.addCycle()
        core.addCycle()
        core.finish()
        let h = try XCTUnwrap(makeCore().snapshot?.history)
        XCTAssertEqual(h.workouts, 1)
        XCTAssertEqual(h.totalCycles, 2)
        XCTAssertEqual(h.items.first?.weightLb, 35)
        XCTAssertEqual(h.items.first?.moves.count, 4)
        XCTAssertTrue(core.exportData().contains("\"workouts\""))
        XCTAssertTrue(h.weekText.hasPrefix("Bell Tolls · week of "))
        XCTAssertTrue(h.weekText.contains("1 workout · 2 cycles"))
        XCTAssertTrue(h.weekText.contains("Kettlebell Hip Thrust"))
    }

    func testLoadsTheSharedCodeAndDrawsFiveMovesForToday() throws {
        let core = makeCore()
        XCTAssertNil(core.loadError)
        core.setPlan("random")
        let s = try XCTUnwrap(core.snapshot)
        XCTAssertEqual(s.status, "idle")
        XCTAssertEqual(s.moves.count, 5)
        XCTAssertEqual(Set(s.moves.map(\.id)).count, 5)
        XCTAssertEqual(s.cycleGoal, 4)
        XCTAssertEqual(s.targetMinutes, 30)
        s.moves.forEach { XCTAssertNotNil($0.videoID, $0.id) }
        XCTAssertEqual(s.week.count, 7)
        XCTAssertEqual(makeCore().snapshot?.moves, s.moves, "the same moves all day")
    }

    func testStartCountsCyclesAndTheClockRuns() throws {
        let core = makeCore()
        core.setPlan("random")
        core.start()
        var s = try XCTUnwrap(core.snapshot)
        XCTAssertEqual(s.status, "running")
        let started = try XCTUnwrap(s.startedAt)
        XCTAssertEqual(s.elapsedMs(at: Date(timeIntervalSince1970: (started + 90_000) / 1000)), 90_000, accuracy: 1)
        core.shuffle()
        core.addCycle()
        core.addCycle()
        s = try XCTUnwrap(core.snapshot)
        XCTAssertEqual(s.cycles, 2)
        XCTAssertFalse(s.canShuffle)
        core.undoCycle()
        XCTAssertEqual(core.snapshot?.cycles, 1)
    }

    func testPauseHoldsTheClock() throws {
        let core = makeCore()
        core.start()
        core.pause()
        let s = try XCTUnwrap(core.snapshot)
        XCTAssertEqual(s.status, "paused")
        let held = s.elapsedMs(at: .now)
        XCTAssertEqual(s.elapsedMs(at: .now.addingTimeInterval(600)), held, accuracy: 1)
        core.resume()
        XCTAssertEqual(core.snapshot?.status, "running")
    }

    func testFinishWithCyclesMarksTodayAndWithoutDoesNot() throws {
        let core = makeCore()
        core.start()
        core.finish()
        XCTAssertEqual(core.snapshot?.status, "idle")
        XCTAssertEqual(core.snapshot?.trainedThisWeek, 0)
        core.start()
        for _ in 0..<4 { core.addCycle() }
        core.finish()
        let s = try XCTUnwrap(core.snapshot)
        XCTAssertEqual(s.status, "idle")
        XCTAssertEqual(s.trainedThisWeek, 1)
        XCTAssertEqual(s.last?.cycles, 4)
        XCTAssertEqual(s.week.first(where: \.today)?.mark, "Kettlebell")
    }

    func testAWorkoutInProgressResumesAfterRelaunch() throws {
        let first = makeCore()
        first.start()
        first.addCycle()
        let moves = first.snapshot?.moves
        let again = makeCore()
        XCTAssertEqual(again.snapshot?.status, "running")
        XCTAssertEqual(again.snapshot?.cycles, 1)
        XCTAssertEqual(again.snapshot?.moves, moves)
        XCTAssertEqual(again.snapshot?.startedAt, first.snapshot?.startedAt)
    }

    func testTheBackgroundLightLoopsThroughTheCorners() {
        let third = AnimatedBackground.loopSeconds / 3
        let expected: [(Double, UnitPoint)] = [(0, .bottomTrailing), (third, .topTrailing), (third * 2, .topLeading),
                                              (AnimatedBackground.loopSeconds, .bottomTrailing)]
        for (seconds, corner) in expected {
            let p = AnimatedBackground.point(at: seconds)
            XCTAssertEqual(p.x, corner.x, accuracy: 0.001, "x at \(seconds)s")
            XCTAssertEqual(p.y, corner.y, accuracy: 0.001, "y at \(seconds)s")
        }
        let halfway = AnimatedBackground.point(at: third / 2)
        XCTAssertEqual(halfway.x, 1, accuracy: 0.001)
        XCTAssertEqual(halfway.y, 0.5, accuracy: 0.001, "eases from bottom-right up to top-right")
    }
}
