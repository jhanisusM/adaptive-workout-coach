import SwiftUI

/// Colors from docs/styles.css, so the app and the site look like one product.
enum Theme {
    static let accent = Color(light: 0x6D28D9, dark: 0xA78BFA)
    /// Text on an accent fill. Dark text in dark mode, like the site's
    /// buttons: white on the light violet is too faint to read.
    static let onAccent = Color(light: 0xFFFFFF, dark: 0x0B0B0F)
    static let accentSoft = Color(light: 0xEDE9FE, dark: 0x23202E)
    static let ink = Color(light: 0x1E1B4B, dark: 0xF1F5F9)
    static let muted = Color(light: 0x5B6478, dark: 0xA5ADCF)
    static let card = Color(light: 0xFFFFFF, dark: 0x17171D)
    static let line = Color(light: 0xDDD6FE, dark: 0x2B2B35)
    static let caution = Color(light: 0xBE123C, dark: 0xFB7185)
    static let cautionSoft = Color(light: 0xFFF1F2, dark: 0x2B1A20)
    static let today = Color(light: 0x1D4ED8, dark: 0x93A5FB)

    static var background: some View { AnimatedBackground() }
}

/// The same moving gradient as the website (docs/styles.css, glow-loop): a
/// 45-degree gradient whose light travels bottom-right, top-right,
/// top-left, and back to bottom-right every 24 seconds, easing between
/// corners. It holds still with Reduce Motion on, and stops redrawing
/// while the app is in the background.
struct AnimatedBackground: View {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.scenePhase) private var scenePhase

    static let loopSeconds = 24.0
    /// The light's path, one corner per third of the loop.
    static let corners: [UnitPoint] = [.bottomTrailing, .topTrailing, .topLeading, .bottomTrailing]

    private let colors = [Color(light: 0xEEF2FF, dark: 0x0B0B0F),
                          Color(light: 0xE4DCFF, dark: 0x221A42),
                          Color(light: 0xECFEFF, dark: 0x0B0B0F),
                          Color(light: 0xFFF1F2, dark: 0x121C38),
                          Color(light: 0xEEF2FF, dark: 0x0B0B0F)]

    var body: some View {
        TimelineView(.animation(minimumInterval: 1 / 30, paused: reduceMotion || scenePhase != .active)) { context in
            let light = reduceMotion ? Self.corners[0] : Self.point(at: context.date.timeIntervalSinceReferenceDate)
            LinearGradient(colors: colors,
                           startPoint: UnitPoint(x: 1 - light.x, y: 1 - light.y),
                           endPoint: light)
        }
        .ignoresSafeArea()
        .accessibilityHidden(true)
    }

    /// Where the light is `seconds` into the loop.
    static func point(at seconds: Double) -> UnitPoint {
        let phase = seconds.truncatingRemainder(dividingBy: loopSeconds) / loopSeconds * 3
        let leg = min(Int(phase), 2)
        let t = phase - Double(leg)
        let eased = t * t * (3 - 2 * t)
        let a = corners[leg], b = corners[leg + 1]
        return UnitPoint(x: a.x + (b.x - a.x) * eased, y: a.y + (b.y - a.y) * eased)
    }
}

extension Color {
    init(light: UInt32, dark: UInt32) {
        self.init(uiColor: UIColor { traits in
            let hex = traits.userInterfaceStyle == .dark ? dark : light
            return UIColor(red: CGFloat((hex >> 16) & 0xFF) / 255,
                           green: CGFloat((hex >> 8) & 0xFF) / 255,
                           blue: CGFloat(hex & 0xFF) / 255, alpha: 1)
        })
    }
}

struct CardStyle: ViewModifier {
    func body(content: Content) -> some View {
        content
            .padding(18)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(Theme.card, in: RoundedRectangle(cornerRadius: 18, style: .continuous))
            .overlay(RoundedRectangle(cornerRadius: 18, style: .continuous).stroke(Theme.line))
            .shadow(color: Theme.accent.opacity(0.12), radius: 16, y: 8)
    }
}

extension View {
    func card() -> some View { modifier(CardStyle()) }
}

struct PrimaryButtonStyle: ButtonStyle {
    var tall = true
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.title3.bold())
            .foregroundStyle(Theme.onAccent)
            .frame(maxWidth: .infinity, minHeight: tall ? 64 : 52)
            .background(Theme.accent.opacity(configuration.isPressed ? 0.8 : 1),
                        in: RoundedRectangle(cornerRadius: 14, style: .continuous))
    }
}

struct SecondaryButtonStyle: ButtonStyle {
    var tint: Color = Theme.ink
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.body.weight(.semibold))
            .foregroundStyle(tint)
            .frame(maxWidth: .infinity, minHeight: 48)
            .background(Theme.accentSoft.opacity(configuration.isPressed ? 0.7 : 1),
                        in: RoundedRectangle(cornerRadius: 12, style: .continuous))
    }
}

enum Clock {
    /// m:ss, rounding a countdown up so it never shows 0:00 early.
    static func countdown(_ ms: Double) -> String {
        let total = Int((ms / 1000).rounded(.up))
        return String(format: "%d:%02d", total / 60, total % 60)
    }

    /// m:ss, or h:mm:ss past an hour.
    static func elapsed(_ ms: Double) -> String {
        let total = max(0, Int(ms / 1000))
        let h = total / 3600, m = (total % 3600) / 60, s = total % 60
        return h > 0 ? String(format: "%d:%02d:%02d", h, m, s) : String(format: "%d:%02d", m, s)
    }
}
