
import SwiftUI
import WidgetKit

private struct Entry: TimelineEntry {
    let date = Date()
}

private struct Provider: TimelineProvider {
    func placeholder(in context: Context) -> Entry { Entry() }
    func getSnapshot(in context: Context, completion: @escaping (Entry) -> Void) { completion(Entry()) }
    func getTimeline(in context: Context, completion: @escaping (Timeline<Entry>) -> Void) {
        completion(Timeline(entries: [Entry()], policy: .never))
    }
}

private struct EntryLink: View {
    var label: some View {
        VStack(spacing: 10) {
            Image(systemName: "plus.circle.fill").font(.largeTitle)
                .foregroundStyle(LinearGradient(colors: [.indigo, .pink, .orange], startPoint: .topLeading, endPoint: .bottomTrailing))
            Text(Locale.preferredLanguages.first?.hasPrefix("ja") == true ? "記録を追加" : "Add entry")
                .font(.headline).multilineTextAlignment(.center)
        }
        .widgetURL(URL(string: "weightrainbow://entry"))
    }
    @ViewBuilder var body: some View {
        if #available(iOS 17.0, *) {
            label.containerBackground(.background, for: .widget)
        } else {
            label
        }
    }
}

@main
struct EntryWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "RainbowEntry", provider: Provider()) { _ in EntryLink() }
            .configurationDisplayName("レインボー体重管理")
            .description("記録画面を開く / Open entry")
            .supportedFamilies([.systemSmall])
    }
}
