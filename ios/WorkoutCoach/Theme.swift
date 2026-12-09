import SwiftUI

/// Colors from docs/styles.css, so the app and the site look like one product.
enum Theme {
    static let accent = Color(light: 0x6D28D9, dark: 0xA78BFA)
    static let accentSoft = Color(light: 0xEDE9FE, dark: 0x23202E)
    static let ink = Color(light: 0x1E1B4B, dark: 0xF1F5F9)
    static let muted = Color(light: 0x5B6478, dark: 0xA5ADCF)
    static let card = Color(light: 0xFFFFFF, dark: 0x17171D)
    static let line = Color(light: 0xDDD6FE, dark: 0x2B2B35)
    static let caution = Color(light: 0xBE123C, dark: 0xFB7185)
    static let cautionSoft = Color(light: 0xFFF1F2, dark: 0x2B1A20)
    static let today = Color(light: 0x1D4ED8, dark: 0x93A5FB)

    static var background: some View {
        LinearGradient(colors: [Color(light: 0xEEF2FF, dark: 0x0B0B0F),
                                Color(light: 0xECFEFF, dark: 0x0B0B0F),
                                Color(light: 0xFFF1F2, dark: 0x0B0B0F)],
                       startPoint: .topLeading, endPoint: .bottomTrailing)
            .ignoresSafeArea()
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
            .foregroundStyle(.white)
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
