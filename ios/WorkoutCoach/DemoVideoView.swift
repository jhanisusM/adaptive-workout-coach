import SwiftUI
import WebKit

/// One short YouTube demo (portrait) from the privacy-enhanced domain,
/// never autoplaying, played inline. The page is given the site's own address as its origin
/// because YouTube refuses embeds that send no referrer.
struct DemoVideoView: View {
    let videoID: String
    let title: String

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            YouTubeEmbed(videoID: videoID)
                .aspectRatio(9 / 16, contentMode: .fit)
                .frame(maxWidth: 300)
                .frame(maxWidth: .infinity)
                .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
                .accessibilityLabel("Demo: \(title)")
            if let url = URL(string: "https://www.youtube.com/watch?v=\(videoID)") {
                Link("Watch demo on YouTube", destination: url).font(.footnote.weight(.semibold))
            }
        }
    }
}

private struct YouTubeEmbed: UIViewRepresentable {
    let videoID: String
    static let origin = URL(string: "https://jhanisusm.github.io/adaptive-workout-coach/")

    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = .all
        config.websiteDataStore = .nonPersistent()
        let view = WKWebView(frame: .zero, configuration: config)
        view.isOpaque = false
        view.backgroundColor = .black
        view.scrollView.isScrollEnabled = false
        view.loadHTMLString(html, baseURL: Self.origin)
        return view
    }

    func updateUIView(_ view: WKWebView, context: Context) {}

    private var html: String {
        """
        <!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">
        <style>html,body{margin:0;height:100%;background:#000}iframe{position:absolute;inset:0;width:100%;height:100%;border:0}</style>
        </head><body><iframe src="https://www.youtube-nocookie.com/embed/\(videoID)?rel=0&playsinline=1"
        allow="encrypted-media; picture-in-picture; fullscreen" allowfullscreen
        referrerpolicy="strict-origin-when-cross-origin"></iframe></body></html>
        """
    }
}
