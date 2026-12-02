import WidgetKit
import SwiftUI
import HealthKit

// Widget d'Arden : les trois jauges du jour (Dépense, Énergie, Sommeil) en arcs ouverts de 270°,
// avec le titre du jour. Écran d'accueil (petit et moyen) et écran verrouillé (rectangulaire).
//
// Cible « ArdenWidget » (voir docs/WIDGET.md). L'appli écrit les chiffres du jour dans le
// groupe d'applis partagé (HealthSync.widgetUpdate), le widget les relit ici.
//
// Toutes les 5 minutes, même appli fermée, le widget recalcule seul le bilan calorique :
// mangé (envoyé par l'appli) − dépensé (métabolisme de base au prorata de l'heure + calories actives,
// relues dans Apple Santé quand l'iPhone est déverrouillé). Les jauges, elles, viennent de l'appli :
// elles se mettent à jour à l'ouverture d'Arden (et toutes les 5 min tant qu'elle est ouverte).

private let appGroup = "group.com.aurel943.arden"

struct DayGauges: TimelineEntry {
    let date: Date
    let day: String
    let title: String
    let e: Int?
    let r: Int?
    let s: Int?
    /// bilan calorique (mangé − dépensé) et l'heure à laquelle il est calculé
    var b: Int? = nil
    var bt: String = ""
}

/// Ce que l'appli a envoyé (groupe d'applis partagé).
private struct Stored {
    var day = "", title = "", dk = "", bt = ""
    var e: Int?, r: Int?, s: Int?, b: Int?
    var k: Int?, bd: Int?, ac: Int?
}

private func readStored() -> Stored {
    let d = UserDefaults(suiteName: appGroup)
    func n(_ k: String) -> Int? { d?.object(forKey: k) as? Int }
    var o = Stored()
    o.day = d?.string(forKey: "day") ?? ""
    o.title = d?.string(forKey: "title") ?? ""
    o.dk = d?.string(forKey: "dk") ?? ""
    o.bt = d?.string(forKey: "bt") ?? ""
    o.e = n("e"); o.r = n("r"); o.s = n("s"); o.b = n("b")
    o.k = n("k"); o.bd = n("bd"); o.ac = n("ac")
    return o
}

private func dayKey(_ t: Date) -> String {
    let c = Calendar.current.dateComponents([.year, .month, .day], from: t)
    return String(format: "%04d-%02d-%02d", c.year ?? 0, c.month ?? 0, c.day ?? 0)
}

private func hhmm(_ t: Date) -> String {
    let c = Calendar.current.dateComponents([.hour, .minute], from: t)
    return String(format: "%02d:%02d", c.hour ?? 0, c.minute ?? 0)
}

/// L'état du widget à l'heure `t`. Un nouveau jour (après minuit, appli pas encore rouverte) : jauges vides,
/// bilan reparti de zéro (rien de mangé, base au prorata depuis minuit).
private func entry(_ o: Stored, at t: Date, activeNow: Double?) -> DayGauges {
    let same = o.dk.isEmpty || o.dk == dayKey(t)
    var b = o.b, bt = o.bt
    if let bd = o.bd {
        let c = Calendar.current.dateComponents([.hour, .minute], from: t)
        let minutes = Double((c.hour ?? 0) * 60 + (c.minute ?? 0))
        var active = same ? Double(o.ac ?? 0) : 0
        if let a = activeNow, Calendar.current.isDate(t, inSameDayAs: Date()) { active = max(active, a) }
        let eaten = same ? Double(o.k ?? 0) : 0
        b = Int(((eaten - (Double(bd) * minutes / 1440 + active)) / 10).rounded()) * 10
        bt = hhmm(t)
    }
    return DayGauges(date: t,
                     day: same ? o.day : "",
                     title: o.title.isEmpty ? "Ouvre Arden" : same ? o.title : "Nouvelle journée",
                     e: same ? o.e : nil, r: same ? o.r : nil, s: same ? o.s : nil,
                     b: b, bt: bt)
}

/// Calories actives depuis minuit, lues dans Apple Santé (lecture seule). nil si Apple Santé ne répond pas
/// (iPhone verrouillé : les données de santé sont chiffrées) ; le widget garde alors le chiffre de l'appli.
private func readActiveToday(_ done: @escaping (Double?) -> Void) {
    guard HKHealthStore.isHealthDataAvailable(),
          let type = HKQuantityType.quantityType(forIdentifier: .activeEnergyBurned) else { done(nil); return }
    let store = HKHealthStore()
    let once = Once()
    let finish: (Double?) -> Void = { v in once.run { done(v) } }
    let now = Date()
    let pred = HKQuery.predicateForSamples(withStart: Calendar.current.startOfDay(for: now), end: now, options: .strictStartDate)
    let q = HKStatisticsQuery(quantityType: type, quantitySamplePredicate: pred, options: .cumulativeSum) { _, stats, _ in
        _ = store // garde le magasin en vie jusqu'à la réponse
        finish(stats?.sumQuantity()?.doubleValue(for: .kilocalorie()))
    }
    store.execute(q)
    // une réponse qui tarde ne bloque pas le widget
    DispatchQueue.global().asyncAfter(deadline: .now() + 4) { finish(nil) }
}

/// Exécute une seule fois (la réponse d'Apple Santé ou le délai d'attente, le premier arrivé).
private final class Once: @unchecked Sendable {
    private let lock = NSLock()
    private var done = false
    func run(_ f: () -> Void) {
        lock.lock(); let first = !done; done = true; lock.unlock()
        if first { f() }
    }
}

struct Provider: TimelineProvider {
    func placeholder(in context: Context) -> DayGauges {
        DayGauges(date: Date(), day: "", title: "Journée de force", e: 68, r: 84, s: 91, b: -420, bt: "14:05")
    }
    func getSnapshot(in context: Context, completion: @escaping (DayGauges) -> Void) {
        if context.isPreview { completion(placeholder(in: context)); return }
        readActiveToday { a in completion(entry(readStored(), at: Date(), activeNow: a)) }
    }
    func getTimeline(in context: Context, completion: @escaping (Timeline<DayGauges>) -> Void) {
        // Une étape toutes les 5 minutes pendant une heure (le bilan avance avec l'heure), et une nouvelle lecture
        // d'Apple Santé dans 15 min (iOS peut l'espacer davantage, selon son budget de mises à jour).
        readActiveToday { a in
            let o = readStored(), now = Date()
            let entries = (0..<12).map { i in entry(o, at: now.addingTimeInterval(Double(i) * 300), activeNow: a) }
            completion(Timeline(entries: entries, policy: .after(now.addingTimeInterval(900))))
        }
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
