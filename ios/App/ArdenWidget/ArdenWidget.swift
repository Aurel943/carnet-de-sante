import WidgetKit
import SwiftUI

// Widget d'Arden : les trois jauges du jour (Dépense, Énergie, Sommeil) en arcs ouverts de 270°,
// avec le titre du jour. Écran d'accueil (petit et moyen) et écran verrouillé (rectangulaire).
//
// Cible « ArdenWidget » (voir docs/WIDGET.md). L'appli écrit les chiffres du jour dans le
// groupe d'applis partagé (HealthSync.widgetUpdate), le widget les relit ici.

private let appGroup = "group.com.aurel943.arden"

struct DayGauges: TimelineEntry {
    let date: Date
    let day: String
    let title: String
    let e: Int?
    let r: Int?
    let s: Int?
    /// bilan calorique du moment (mangé − dépensé), et l'heure à laquelle l'appli l'a calculé
    var b: Int? = nil
    var bt: String = ""
}

private func readGauges() -> DayGauges {
    let d = UserDefaults(suiteName: appGroup)
    func n(_ k: String) -> Int? { d?.object(forKey: k) as? Int }
    return DayGauges(date: Date(),
                     day: d?.string(forKey: "day") ?? "",
                     title: d?.string(forKey: "title") ?? "Ouvre Arden",
                     e: n("e"), r: n("r"), s: n("s"), b: n("b"), bt: d?.string(forKey: "bt") ?? "")
}

struct Provider: TimelineProvider {
    func placeholder(in context: Context) -> DayGauges {
        DayGauges(date: Date(), day: "", title: "Journée de force", e: 68, r: 84, s: 91, b: -420, bt: "14:05")
    }
    func getSnapshot(in context: Context, completion: @escaping (DayGauges) -> Void) {
        completion(context.isPreview ? placeholder(in: context) : readGauges())
    }
    func getTimeline(in context: Context, completion: @escaping (Timeline<DayGauges>) -> Void) {
        // L'appli demande une mise à jour à chaque changement ; sinon, relecture toutes les 30 min.
        completion(Timeline(entries: [readGauges()], policy: .after(Date().addingTimeInterval(1800))))
    }
}

/// Couleurs fixes d'Arden (corail, turquoise, bleu nuit), plus lumineuses en sombre.
private struct Ink {
    static func eff(_ dark: Bool) -> Color { dark ? Color(red: 1, green: 0.431, blue: 0.341) : Color(red: 0.949, green: 0.333, blue: 0.239) }
    static func rec(_ dark: Bool) -> Color { dark ? Color(red: 0.184, green: 0.827, blue: 0.757) : Color(red: 0.039, green: 0.659, blue: 0.596) }
    static func slp(_ dark: Bool) -> Color { dark ? Color(red: 0.42, green: 0.518, blue: 1) : Color(red: 0.212, green: 0.318, blue: 0.831) }
}

/// Arc ouvert de 270° (ouverture en bas), bouts ronds, comme les jauges de l'appli.
struct ArcGauge: View {
    let value: Int?
    let color: Color
    let unit: String
    var line: CGFloat = 7
    /// taille du chiffre ; sans valeur, celle du style « title3 » (format moyen)
    var num: CGFloat? = nil
    var body: some View {
        let p = CGFloat(min(max(Double(value ?? 0) / 100, 0), 1))
        ZStack {
            Circle().trim(from: 0, to: 0.75)
                .stroke(color.opacity(0.18), style: StrokeStyle(lineWidth: line, lineCap: .round))
                .rotationEffect(.degrees(135))
            if value != nil {
                Circle().trim(from: 0, to: 0.75 * p)
                    .stroke(color, style: StrokeStyle(lineWidth: line, lineCap: .round))
                    .rotationEffect(.degrees(135))
            }
            VStack(spacing: 0) {
                Text(value.map { String($0) } ?? "–")
                    .font(num.map { .system(size: $0, weight: .semibold, design: .rounded) } ?? .system(.title3, design: .rounded).weight(.semibold))
                    .lineLimit(1).minimumScaleFactor(0.6)
                if !unit.isEmpty {
                    Text(unit).font(.system(size: 8, weight: .medium, design: .rounded)).foregroundStyle(.secondary)
                }
            }
            .padding(.horizontal, line + 1)
        }
        .aspectRatio(1, contentMode: .fit)
        .padding(line / 2)
    }
}

struct ArdenWidgetView: View {
    var entry: DayGauges
    @Environment(\.widgetFamily) var family
    @Environment(\.colorScheme) var scheme

    var body: some View {
        let dark = scheme == .dark
        switch family {
        case .accessoryRectangular:
            VStack(alignment: .leading, spacing: 2) {
                Text(entry.title).font(.headline).lineLimit(1)
                Text("Dépense \(entry.e.map { String($0) } ?? "–") · Énergie \(entry.r.map { "\($0) %" } ?? "–") · Sommeil \(entry.s.map { String($0) } ?? "–")")
                    .font(.caption).lineLimit(2)
            }
        case .systemSmall:
            // petit format : le titre en haut, puis trois arcs égaux, chacun avec son nom dessous
            // (le chiffre seul, sans unité : la place manque, et le nom dit déjà de quelle jauge il s'agit)
            VStack(alignment: .leading, spacing: 0) {
                Text(entry.title).font(.system(size: 15, weight: .semibold)).lineLimit(2).minimumScaleFactor(0.8)
                Spacer(minLength: 4)
                // bilan calorique : un mot neutre (déficit, excédent), jamais de rouge ni de jugement
                if let b = entry.b {
                    VStack(alignment: .leading, spacing: 0) {
                        Text(abs(b) < 50 ? "Équilibre" : b < 0 ? "Déficit" : "Excédent")
                            + Text(entry.bt.isEmpty ? "" : " · \(entry.bt)")
                        Text(abs(b) < 50 ? "mangé ≈ dépensé" : "\(abs(b).formatted(.number.locale(Locale(identifier: "fr_FR")))) kcal")
                            .font(.system(size: 17, weight: .semibold, design: .rounded))
                            .foregroundStyle(.primary)
                            .lineLimit(1).minimumScaleFactor(0.7)
                    }
                    .font(.system(size: 11, weight: .medium))
                    .foregroundStyle(.secondary)
                    Spacer(minLength: 4)
                }
                HStack(alignment: .top, spacing: 6) {
                    mini(entry.e, Ink.eff(dark), "Dépense")
                    mini(entry.r, Ink.rec(dark), "Énergie")
                    mini(entry.s, Ink.slp(dark), "Sommeil")
                }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        default:
            VStack(alignment: .leading, spacing: 8) {
                HStack {
                    Text(entry.title).font(.system(.headline)).lineLimit(1)
                    Spacer()
                    Text(entry.day).font(.caption).foregroundStyle(.secondary)
                }
                HStack(spacing: 14) {
                    labeled(ArcGauge(value: entry.e, color: Ink.eff(dark), unit: "/100"), "Dépense")
                    labeled(ArcGauge(value: entry.r, color: Ink.rec(dark), unit: "%"), "Énergie")
                    labeled(ArcGauge(value: entry.s, color: Ink.slp(dark), unit: "/100"), "Sommeil")
                }
            }
        }
    }

    private func mini(_ v: Int?, _ c: Color, _ label: String) -> some View {
        VStack(spacing: 3) {
            ArcGauge(value: v, color: c, unit: "", line: 4.5, num: 15)
            Text(label).font(.system(size: 9, weight: .medium)).foregroundStyle(.secondary).lineLimit(1).minimumScaleFactor(0.7)
        }
        .frame(maxWidth: .infinity)
    }

    private func labeled(_ g: ArcGauge, _ label: String) -> some View {
        VStack(spacing: 2) { g; Text(label).font(.caption2.weight(.medium)) }
    }
}

@main
struct ArdenWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "ArdenWidget", provider: Provider()) { entry in
            ArdenWidgetView(entry: entry)
                // fond d'Arden : ivoire chaud le jour, nuit bleutée en sombre (jamais le gris d'iOS)
                .containerBackground(for: .widget) {
                    Color(light: Color(red: 0.957, green: 0.945, blue: 0.922), dark: Color(red: 0.043, green: 0.051, blue: 0.071))
                }
        }
        .configurationDisplayName("Ta journée")
        .description("Tes trois jauges du jour : dépense, énergie, sommeil.")
        .supportedFamilies([.systemSmall, .systemMedium, .accessoryRectangular])
    }
}

private extension Color {
    /// Une couleur pour le thème clair, une autre pour le sombre.
    init(light: Color, dark: Color) {
        self = Color(UIColor { $0.userInterfaceStyle == .dark ? UIColor(dark) : UIColor(light) })
    }
}
