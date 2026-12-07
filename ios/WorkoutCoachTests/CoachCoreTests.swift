import XCTest
@testable import WorkoutCoach

/// Drives the shared web engine through the Swift host, the way the
/// buttons do. Each test gets its own empty UserDefaults suite.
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

    func testLoadsTheSharedCodeWithKettlebellFirstAndPicked() throws {
        let core = makeCore()
        XCTAssertNil(core.loadError)
        let s = try XCTUnwrap(core.snapshot)
        XCTAssertEqual(s.status, "idle")
        XCTAssertEqual(s.focus, "Kettlebell")
        XCTAssertEqual(s.focusOptions.first?.id, "Kettlebell")
        XCTAssertTrue(s.title.lowercased().contains("kettlebell"))
        let main = s.moveList.first { $0.phase == "main" }?.moves.joined(separator: "|") ?? ""
        for move in ["Kettlebell Halo", "Kettlebell Goblet Squat", "Two-Hand Kettlebell Swing"] {
            XCTAssertTrue(main.contains(move), move)
        }
        XCTAssertEqual(s.week.count, 7)
    }

    func testFocusChangeRebuildsThePlanAndIsRemembered() throws {
        let core = makeCore()
        core.setFocus("Upper")
        XCTAssertEqual(core.snapshot?.focus, "Upper")
        XCTAssertTrue(core.snapshot?.title.lowercased().contains("upper body") ?? false)
        XCTAssertEqual(makeCore().snapshot?.focus, "Upper")
    }

    func testStartDoneRestAndEveryMainSetKeepsItsDemo() throws {
        let core = makeCore()
        core.start()
        XCTAssertEqual(core.snapshot?.status, "exercise")
        XCTAssertEqual(core.snapshot?.current?.phase, "warmup")
        var mainVideos: [String: Set<String>] = [:]
        var steps = 0
        while core.snapshot?.isFinished == false, steps < 200 {
            steps += 1
            let s = try XCTUnwrap(core.snapshot)
            if s.isRest { core.skipRest(); continue }
            if let slot = s.current, slot.phase == "main" {
                XCTAssertNotNil(slot.videoID, slot.id)
                mainVideos[slot.name, default: []].insert(slot.videoID ?? "")
            }
            core.done()
        }
        XCTAssertEqual(core.snapshot?.status, "finished")
        XCTAssertFalse(mainVideos.isEmpty)
        mainVideos.forEach { XCTAssertEqual($0.value.count, 1, $0.key) }
        XCTAssertEqual(core.snapshot?.summary?.skipped, 0)
        XCTAssertEqual(core.snapshot?.trainedThisWeek, 1)
        XCTAssertEqual(core.snapshot?.week.first(where: \.today)?.mark, "Kettlebell")
        core.newPlan()
        XCTAssertEqual(core.snapshot?.status, "idle")
    }

    func testPauseAndEndWithConfirm() throws {
        let core = makeCore()
        core.start()
        core.pause()
        XCTAssertEqual(core.snapshot?.status, "paused")
        core.resume()
        core.requestEnd()
        XCTAssertEqual(core.snapshot?.status, "confirmEnd")
        core.cancelEnd()
        XCTAssertEqual(core.snapshot?.status, "exercise")
        core.requestEnd()
        core.confirmEnd()
        XCTAssertEqual(core.snapshot?.status, "idle")
        XCTAssertEqual(core.snapshot?.trainedThisWeek, 0)
    }

    func testAnUnfinishedSessionResumesAfterRelaunch() throws {
        let first = makeCore()
        first.start()
        first.done()
        first.skipRest()
        let name = first.snapshot?.current?.name
        let again = makeCore()
        XCTAssertEqual(again.snapshot?.status, "exercise")
        XCTAssertEqual(again.snapshot?.current?.name, name)
    }
}
