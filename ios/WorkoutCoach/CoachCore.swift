import Foundation
import JavaScriptCore
import Observation

/// Runs the website's own workout code (session-engine.js, program.js,
/// app.js) in JavaScriptCore, so the app and the site share one exercise
/// list, one session builder, and one session engine. SwiftUI only draws
/// the snapshot and sends button presses back.
@MainActor
@Observable
final class CoachCore {
    /// The URL stand-in, the files copied from docs/ at build time, then the
    /// app's glue, in load order.
    static let scripts = ["url-shim", "session-engine", "program", "app", "bridge"]

    private(set) var snapshot: Snapshot?
    private(set) var loadError: String?

    @ObservationIgnored private let context: JSContext
    @ObservationIgnored private let bridge: JSValue?

    init(defaults: UserDefaults = .standard, bundle: Bundle = .main) {
        let context = JSContext()!
        var firstError: String?
        context.exceptionHandler = { _, exception in
            let message = exception?.toString() ?? "unknown error"
            if firstError == nil { firstError = message }
            NSLog("WorkoutCoach JS error: %@", message)
        }
        context.setObject(NativeStorage.make(in: context, defaults: defaults), forKeyedSubscript: "NativeStorage" as NSString)
        context.setObject(NativeURL.parse, forKeyedSubscript: "NativeParseURL" as NSString)
        for name in Self.scripts {
            guard let url = bundle.url(forResource: name, withExtension: "js"),
                  let source = try? String(contentsOf: url, encoding: .utf8) else {
                firstError = firstError ?? "Missing \(name).js in the app bundle"
                continue
            }
            context.evaluateScript(source, withSourceURL: url)
        }
        let bridge = context.objectForKeyedSubscript("Bridge")
        self.context = context
        self.bridge = (bridge?.isObject ?? false) ? bridge : nil
        _ = self.bridge?.invokeMethod("boot", withArguments: [])
        self.loadError = firstError
        refresh()
    }

    // MARK: Actions

    func start() { act("start") }
    func done() { act("done") }
    func skip() { act("skip") }
    func skipRest() { act("skipRest") }
    func pause() { act("pause") }
    func resume() { act("resume") }
    func requestEnd() { act("requestEnd") }
    func cancelEnd() { act("cancelEnd") }
    func confirmEnd() { act("confirmEnd") }

    /// Called a few times a second while a session runs. Applies a
    /// finished countdown and refreshes the clock.
    func tick() { act("tick") }

    func setFocus(_ id: String) {
        _ = bridge?.invokeMethod("setFocus", withArguments: [id])
        refresh()
    }

    func newPlan() {
        _ = bridge?.invokeMethod("newPlan", withArguments: [])
        refresh()
    }

    private func act(_ name: String) {
        _ = bridge?.invokeMethod("act", withArguments: [name])
        refresh()
    }

    private func refresh() {
        guard let json = bridge?.invokeMethod("snapshot", withArguments: [])?.toString(),
              let data = json.data(using: .utf8) else { return }
        do {
            let next = try JSONDecoder().decode(Snapshot.self, from: data)
            if next != snapshot { snapshot = next }
        } catch {
            loadError = "Could not read the session: \(error)"
        }
    }
}

/// localStorage-like object for the shared code, backed by UserDefaults
/// under a "web." prefix.
enum NativeStorage {
    static let prefix = "web."

    static func make(in context: JSContext, defaults: UserDefaults) -> JSValue {
        let storage = JSValue(newObjectIn: context)!
        let getItem: @convention(block) (String) -> Any = { key in
            defaults.string(forKey: prefix + key) ?? NSNull()
        }
        let setItem: @convention(block) (String, String) -> Void = { key, value in
            defaults.set(value, forKey: prefix + key)
        }
        let removeItem: @convention(block) (String) -> Void = { key in
            defaults.removeObject(forKey: prefix + key)
        }
        storage.setObject(getItem, forKeyedSubscript: "getItem" as NSString)
        storage.setObject(setItem, forKeyedSubscript: "setItem" as NSString)
        storage.setObject(removeItem, forKeyedSubscript: "removeItem" as NSString)
        return storage
    }
}

/// Backs url-shim.js: splits an absolute URL into the parts the shared
/// engine reads, or returns null when it is not an absolute URL.
enum NativeURL {
    static let parse: @convention(block) (String) -> Any = { string in
        guard let parts = URLComponents(string: string.trimmingCharacters(in: .whitespaces)),
              let scheme = parts.scheme, let host = parts.host, !host.isEmpty else { return NSNull() }
        var query: [String: String] = [:]
        for item in parts.queryItems ?? [] where query[item.name] == nil {
            query[item.name] = item.value ?? ""
        }
        return ["scheme": scheme.lowercased(), "host": host, "path": parts.path, "query": query] as [String: Any]
    }
}
