import Foundation
import Capacitor
import HealthKit
import UserNotifications
import UIKit
import WidgetKit

/// Lecture directe d'Apple Santé (HealthKit) pour Arden.
///
/// Côté JavaScript : `HealthSync.isAvailable()`, `HealthSync.requestAuthorization()`
/// et `HealthSync.query({ start, end })` (secondes depuis 1970).
/// `query` renvoie les mesures brutes de la période, dans les unités attendues par
/// l'analyseur de l'appli (src/healthkit.js les convertit au format de l'export Apple Santé) :
///
///     {
///       src: [noms des sources],
///       q:   { StepCount: { s: [début], d: [durée], v: [valeur], o: [index source] }, … },
///       hr:  { s: [début de minute], v: [FC moyenne de la minute] },
///       c:   { Sleep: { s, d, v: [code], o }, Mind: { s, d, v, o } },
///       w:   [ { ty, s, d, kcal, km, hr, mx, o } ]
///     }
///
/// Pendant une séance : `HealthSync.startLive({ since })` ouvre une requête qu'Apple Santé alimente toute seule
/// dès qu'une mesure arrive sur l'iPhone (fréquence cardiaque, calories actives) : pas de relecture en boucle.
/// Chaque arrivée est envoyée à l'appli par l'événement `live` : `{ k: "hr" | "kcal", samples: [{ t, e, v }] }`
/// (début et fin en secondes depuis 1970, valeur en bpm ou en kcal), et `{ k: "wk", samples: [{ t, e, ty }] }` quand
/// un entraînement se termine sur la montre (il n'arrive dans Apple Santé qu'une fois fini). `HealthSync.stopLive()` la referme.
///
/// L'appli ne fait que lire : rien n'est écrit dans Apple Santé.
///
/// Rappels (notifications locales, programmées sur l'iPhone, sans serveur) :
/// `HealthSync.notifyAuthorize()` → `{ granted }` (demande d'iOS, une seule fois),
/// `HealthSync.notifySchedule({ items: [{ id, title, body, at }] })` remplace tous les rappels d'Arden
/// (`at` en secondes depuis 1970, heure locale de l'appareil), `HealthSync.notifyCancel()` les retire tous.
///
/// Résumé pour le médecin : `HealthSync.printHtml({ html })`. Widget : `HealthSync.widgetUpdate({ day, title, e, r, s })`.
@objc(HealthSyncPlugin)
public class HealthSyncPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "HealthSyncPlugin"
    public let jsName = "HealthSync"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "isAvailable", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "requestAuthorization", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "query", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "startLive", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "stopLive", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "notifyAuthorize", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "notifySchedule", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "notifyCancel", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "printHtml", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "widgetUpdate", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "watchConfig", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "watchStatus", returnType: CAPPluginReturnPromise)
    ]

    /// Requêtes ouvertes pendant une séance (fermées par stopLive, ou à la séance suivante)
    private var liveQueries: [HKQuery] = []

    private let store = HKHealthStore()
    private let bpm = HKUnit.count().unitDivided(by: HKUnit.minute())

    /// Mesures lues : identifiant HealthKit, nom utilisé dans l'export Apple, unité attendue.
    private lazy var quantities: [(HKQuantityTypeIdentifier, String, HKUnit)] = [
        (.stepCount, "StepCount", .count()),
        (.activeEnergyBurned, "ActiveEnergyBurned", .kilocalorie()),
        (.basalEnergyBurned, "BasalEnergyBurned", .kilocalorie()),
        (.appleExerciseTime, "AppleExerciseTime", .minute()),
        (.distanceWalkingRunning, "DistanceWalkingRunning", .meterUnit(with: .kilo)),
        (.flightsClimbed, "FlightsClimbed", .count()),
        (.appleStandTime, "AppleStandTime", .minute()),
        (.dietaryWater, "DietaryWater", .literUnit(with: .milli)),
        (.restingHeartRate, "RestingHeartRate", bpm),
        (.walkingHeartRateAverage, "WalkingHeartRateAverage", bpm),
        (.heartRateRecoveryOneMinute, "HeartRateRecoveryOneMinute", bpm),
        (.heartRateVariabilitySDNN, "HeartRateVariabilitySDNN", .secondUnit(with: .milli)),
        (.respiratoryRate, "RespiratoryRate", bpm),
        (.oxygenSaturation, "OxygenSaturation", .percent()),
        (.appleSleepingWristTemperature, "AppleSleepingWristTemperature", .degreeCelsius()),
        (.vo2Max, "VO2Max", HKUnit(from: "ml/kg*min")),
        (.bodyMass, "BodyMass", .gramUnit(with: .kilo)),
        (.bodyFatPercentage, "BodyFatPercentage", .percent())
    ]

    private var readTypes: Set<HKObjectType> {
        var set = Set<HKObjectType>()
        for (id, _, _) in quantities {
            if let t = HKObjectType.quantityType(forIdentifier: id) { set.insert(t) }
        }
        if let hr = HKObjectType.quantityType(forIdentifier: .heartRate) { set.insert(hr) }
        if let sleep = HKObjectType.categoryType(forIdentifier: .sleepAnalysis) { set.insert(sleep) }
        if let mind = HKObjectType.categoryType(forIdentifier: .mindfulSession) { set.insert(mind) }
        set.insert(HKObjectType.workoutType())
        return set
    }

    // MARK: - Rappels (notifications locales)

    /// Préfixe des identifiants : Arden ne retire que ses propres rappels.
    private let notifyPrefix = "arden."

    @objc func notifyAuthorize(_ call: CAPPluginCall) {
        UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound]) { granted, error in
            if let error = error {
                call.reject(error.localizedDescription)
                return
            }
            call.resolve(["granted": granted])
        }
    }

    @objc func notifySchedule(_ call: CAPPluginCall) {
        let items = call.getArray("items", JSObject.self) ?? []
        let center = UNUserNotificationCenter.current()
        center.getPendingNotificationRequests { pending in
            let old = pending.map { $0.identifier }.filter { $0.hasPrefix(self.notifyPrefix) }
            center.removePendingNotificationRequests(withIdentifiers: old)
            let now = Date().timeIntervalSince1970
            var added = 0
            // iOS garde au plus 64 rappels en attente par appli
            for item in items.prefix(60) {
                // un nombre JavaScript arrive en Double (ou en Int s'il est entier)
                let atValue: Double? = (item["at"] as? Double) ?? (item["at"] as? Int).map { Double($0) } ?? (item["at"] as? NSNumber)?.doubleValue
                guard let id = item["id"] as? String, let title = item["title"] as? String,
                      let at = atValue, at > now else { continue }
                let content = UNMutableNotificationContent()
                content.title = title
                content.body = (item["body"] as? String) ?? ""
                content.sound = .default
                let date = Date(timeIntervalSince1970: at)
                let comps = Calendar.current.dateComponents([.year, .month, .day, .hour, .minute], from: date)
                let trigger = UNCalendarNotificationTrigger(dateMatching: comps, repeats: false)
                center.add(UNNotificationRequest(identifier: self.notifyPrefix + id, content: content, trigger: trigger))
                added += 1
            }
            call.resolve(["count": added])
        }
    }

    @objc func notifyCancel(_ call: CAPPluginCall) {
        let center = UNUserNotificationCenter.current()
        center.getPendingNotificationRequests { pending in
            center.removePendingNotificationRequests(withIdentifiers: pending.map { $0.identifier }.filter { $0.hasPrefix(self.notifyPrefix) })
            call.resolve()
        }
    }

    // MARK: - Impression (résumé pour le médecin)

    /// `HealthSync.printHtml({ html })` : la feuille d'impression d'iOS (imprimer, ou « Enregistrer dans Fichiers » en PDF, partager).
    @objc func printHtml(_ call: CAPPluginCall) {
        guard let html = call.getString("html") else {
            call.reject("Page vide.")
            return
        }
        DispatchQueue.main.async {
            let info = UIPrintInfo(dictionary: nil)
            info.outputType = .general
            info.jobName = "Résumé santé · Arden"
            let pc = UIPrintInteractionController.shared
            pc.printInfo = info
            let formatter = UIMarkupTextPrintFormatter(markupText: html)
            formatter.perPageContentInsets = UIEdgeInsets(top: 36, left: 36, bottom: 36, right: 36)
            pc.printFormatter = formatter
            pc.present(animated: true) { _, done, error in
                if let error = error {
                    call.reject(error.localizedDescription)
                } else {
                    call.resolve(["done": done])
                }
            }
        }
    }

    // MARK: - Entraînement en cours, appli fermée (voir WorkoutWatcher plus bas)

    /// `HealthSync.watchConfig({ on, cur, no })` : l'appli dit à la détection native si elle est allumée (`on`),
    /// si une séance Arden est déjà en cours (`cur` : rien à signaler) et jusqu'où l'utilisateur a dit « Pas maintenant »
    /// (`no`, secondes depuis 1970).
    @objc func watchConfig(_ call: CAPPluginCall) {
        let d = UserDefaults.standard
        if let on = call.getBool("on") { d.set(on, forKey: WorkoutWatcher.keyOn) }
        if let cur = call.getBool("cur") { d.set(cur, forKey: WorkoutWatcher.keyCur) }
        if let no = call.getDouble("no") { d.set(no, forKey: WorkoutWatcher.keyNo) }
        call.resolve()
    }

    /// `HealthSync.watchStatus()` → `{ bg, wake, why, notif }` : réveil par Apple Santé accepté (`bg` : "ok" ou l'erreur),
    /// heure et conclusion du dernier réveil, notifications autorisées ("ok", "denied", "unknown").
    @objc func watchStatus(_ call: CAPPluginCall) {
        let d = UserDefaults.standard
        UNUserNotificationCenter.current().getNotificationSettings { s in
            let n: String
            switch s.authorizationStatus {
            case .authorized, .provisional, .ephemeral: n = "ok"
            case .denied: n = "denied"
            default: n = "unknown"
            }
            call.resolve(["bg": d.string(forKey: WorkoutWatcher.keyBg) ?? "", "wake": d.double(forKey: WorkoutWatcher.keyWake),
                          "why": d.string(forKey: WorkoutWatcher.keyWhy) ?? "", "notif": n])
        }
    }

    // MARK: - Widget (écran d'accueil, écran verrouillé)

    /// `HealthSync.widgetUpdate({ day, title, e, r, s, b, bt })` : les chiffres du jour pour le widget d'Arden
/// (b : bilan calorique mangé − dépensé, bt : heure de ce bilan ; pour que le widget le recalcule seul :
/// k : mangé, bd : métabolisme de base sur 24 h, ac : calories actives, ts : heure de l'envoi, dk : jour AAAA-MM-JJ),
    /// écrits dans le groupe d'applis partagé avec la cible ArdenWidget (voir docs/WIDGET.md).
    /// Sans ce groupe (widget pas encore installé), l'écriture reste sans effet.
    @objc func widgetUpdate(_ call: CAPPluginCall) {
        let d = UserDefaults(suiteName: "group.com.aurel943.arden")
        d?.set(call.getString("day") ?? "", forKey: "day")
        d?.set(call.getString("title") ?? "", forKey: "title")
        d?.set(call.getString("bt") ?? "", forKey: "bt")
        d?.set(call.getString("dk") ?? "", forKey: "dk")
        if let ts = call.getDouble("ts") { d?.set(ts, forKey: "ts") }
        for k in ["e", "r", "s", "b", "k", "bd", "ac"] {
            if let v = call.getInt(k) { d?.set(v, forKey: k) } else { d?.removeObject(forKey: k) }
        }
        WidgetCenter.shared.reloadAllTimelines()
        call.resolve()
    }

    // MARK: - Méthodes exposées

    @objc func isAvailable(_ call: CAPPluginCall) {
        call.resolve(["available": HKHealthStore.isHealthDataAvailable()])
    }

    @objc func requestAuthorization(_ call: CAPPluginCall) {
        guard HKHealthStore.isHealthDataAvailable() else {
            call.reject("Apple Santé n'est pas disponible sur cet appareil.")
            return
        }
        store.requestAuthorization(toShare: nil, read: readTypes) { ok, error in
            if let error = error {
                call.reject(error.localizedDescription)
                return
            }
            // iOS ne dit jamais si la lecture a été refusée : sans autorisation, les requêtes reviennent vides.
            DispatchQueue.main.async { WorkoutWatcher.shared.start(force: true) }
            call.resolve(["shown": ok])
        }
    }

    @objc func query(_ call: CAPPluginCall) {
        guard HKHealthStore.isHealthDataAvailable() else {
            call.reject("Apple Santé n'est pas disponible sur cet appareil.")
            return
        }
        guard let startS = call.getDouble("start"), let endS = call.getDouble("end"), endS > startS else {
            call.reject("Période invalide.")
            return
        }
        let start = Date(timeIntervalSince1970: startS)
        let end = Date(timeIntervalSince1970: endS)
        // Chaque mesure appartient à la période où elle commence : les périodes successives ne se recoupent pas.
        let predicate = HKQuery.predicateForSamples(withStart: start, end: end, options: .strictStartDate)

        let lock = DispatchQueue(label: "carnet.healthsync")
        let group = DispatchGroup()
        var sources: [String] = []
        var sourceIndex: [String: Int] = [:]
        var q: [String: Any] = [:]
        var c: [String: Any] = [:]
        var hr: [String: Any] = ["s": [Int](), "v": [Double]()]
        var workouts: [[String: Any]] = []
        var firstError: String?

        // À appeler depuis `lock` uniquement
        func src(_ sample: HKSample) -> Int {
            let name = sample.sourceRevision.source.name
            if let i = sourceIndex[name] { return i }
            sources.append(name)
            sourceIndex[name] = sources.count - 1
            return sources.count - 1
        }
        func fail(_ error: Error?) {
            guard let error = error else { return }
            let e = error as NSError
            // « Aucune donnée » ou autorisation refusée pour un type : on ignore, les autres types suivent.
            if e.domain == HKErrorDomain && (e.code == HKError.Code.errorNoData.rawValue || e.code == HKError.Code.errorAuthorizationDenied.rawValue) { return }
            if firstError == nil { firstError = error.localizedDescription }
        }

        // Mesures quantitatives (pas, énergie, VFC, poids…)
        for (id, name, unit) in quantities {
            guard let type = HKObjectType.quantityType(forIdentifier: id) else { continue }
            group.enter()
            let query = HKSampleQuery(sampleType: type, predicate: predicate, limit: HKObjectQueryNoLimit,
                                      sortDescriptors: nil) { _, samples, error in
                lock.async {
                    defer { group.leave() }
                    fail(error)
                    guard let samples = samples as? [HKQuantitySample], !samples.isEmpty else { return }
                    var s = [Int](), d = [Int](), v = [Double](), o = [Int]()
                    s.reserveCapacity(samples.count); d.reserveCapacity(samples.count)
                    v.reserveCapacity(samples.count); o.reserveCapacity(samples.count)
                    for x in samples {
                        guard x.quantity.is(compatibleWith: unit) else { continue }
                        s.append(Int(x.startDate.timeIntervalSince1970))
                        d.append(Int(x.endDate.timeIntervalSince(x.startDate)))
                        v.append((x.quantity.doubleValue(for: unit) * 1000).rounded() / 1000)
                        o.append(src(x))
                    }
                    q[name] = ["s": s, "d": d, "v": v, "o": o]
                }
            }
            store.execute(query)
        }

        // Fréquence cardiaque : moyenne minute par minute (toutes sources confondues)
        if let hrType = HKObjectType.quantityType(forIdentifier: .heartRate) {
            group.enter()
            var interval = DateComponents()
            interval.minute = 1
            let query = HKStatisticsCollectionQuery(quantityType: hrType, quantitySamplePredicate: predicate,
                                                    options: .discreteAverage,
                                                    anchorDate: Calendar.current.startOfDay(for: start),
                                                    intervalComponents: interval)
            query.initialResultsHandler = { [bpm] _, results, error in
                var s = [Int](), v = [Double]()
                results?.enumerateStatistics(from: start, to: end) { stat, _ in
                    if let avg = stat.averageQuantity()?.doubleValue(for: bpm) {
                        s.append(Int(stat.startDate.timeIntervalSince1970))
                        v.append((avg * 10).rounded() / 10)
                    }
                }
                lock.async {
                    defer { group.leave() }
                    fail(error)
                    hr = ["s": s, "v": v]
                }
            }
            store.execute(query)
        }

        // Sommeil (phases) et pleine conscience
        let categories: [(HKCategoryTypeIdentifier, String)] = [(.sleepAnalysis, "Sleep"), (.mindfulSession, "Mind")]
        for (id, name) in categories {
            guard let type = HKObjectType.categoryType(forIdentifier: id) else { continue }
            group.enter()
            let query = HKSampleQuery(sampleType: type, predicate: predicate, limit: HKObjectQueryNoLimit,
                                      sortDescriptors: nil) { _, samples, error in
                lock.async {
                    defer { group.leave() }
                    fail(error)
                    guard let samples = samples as? [HKCategorySample], !samples.isEmpty else { return }
                    var s = [Int](), d = [Int](), v = [Int](), o = [Int]()
                    for x in samples {
                        s.append(Int(x.startDate.timeIntervalSince1970))
                        d.append(Int(x.endDate.timeIntervalSince(x.startDate)))
                        v.append(x.value)
                        o.append(src(x))
                    }
                    c[name] = ["s": s, "d": d, "v": v, "o": o]
                }
            }
            store.execute(query)
        }

        // Entraînements
        group.enter()
        let wq = HKSampleQuery(sampleType: HKObjectType.workoutType(), predicate: predicate, limit: HKObjectQueryNoLimit,
                               sortDescriptors: nil) { [weak self] _, samples, error in
            guard let self = self else { group.leave(); return }
            var list: [(HKWorkout, [String: Any])] = []
            for w in (samples as? [HKWorkout]) ?? [] {
                var o: [String: Any] = [
                    "ty": self.activityName(w.workoutActivityType),
                    "s": Int(w.startDate.timeIntervalSince1970),
                    "d": Int(w.duration)
                ]
                if let kcal = self.sum(w, .activeEnergyBurned, .kilocalorie()) { o["kcal"] = Int(kcal.rounded()) }
                for dist in [HKQuantityTypeIdentifier.distanceWalkingRunning, .distanceCycling, .distanceSwimming] {
                    if let km = self.sum(w, dist, .meterUnit(with: .kilo)), km > 0 {
                        o["km"] = (km * 100).rounded() / 100
                        break
                    }
                }
                if let hrType = HKObjectType.quantityType(forIdentifier: .heartRate), let st = w.statistics(for: hrType) {
                    if let a = st.averageQuantity()?.doubleValue(for: self.bpm) { o["hr"] = Int(a.rounded()) }
                    if let m = st.maximumQuantity()?.doubleValue(for: self.bpm) { o["mx"] = Int(m.rounded()) }
                }
                list.append((w, o))
            }
            lock.async {
                defer { group.leave() }
                fail(error)
                for (w, var o) in list {
                    o["o"] = src(w)
                    workouts.append(o)
                }
            }
        }
        store.execute(wq)

        group.notify(queue: lock) {
            if let err = firstError, q.isEmpty, c.isEmpty, workouts.isEmpty, (hr["s"] as? [Int])?.isEmpty ?? true {
                call.reject(err)
                return
            }
            call.resolve(["src": sources, "q": q, "hr": hr, "c": c, "w": workouts])
        }
    }

    // MARK: - En direct pendant une séance

    @objc func startLive(_ call: CAPPluginCall) {
        guard HKHealthStore.isHealthDataAvailable() else {
            call.reject("Apple Santé n'est pas disponible sur cet appareil.")
            return
        }
        stopLiveQueries()
        let sinceS = call.getDouble("since") ?? Date().addingTimeInterval(-600).timeIntervalSince1970
        let predicate = HKQuery.predicateForSamples(withStart: Date(timeIntervalSince1970: sinceS), end: nil, options: .strictStartDate)
        let kinds: [(HKQuantityTypeIdentifier, String, HKUnit)] = [
            (.heartRate, "hr", bpm),
            (.activeEnergyBurned, "kcal", .kilocalorie())
        ]
        for (id, key, unit) in kinds {
            guard let type = HKObjectType.quantityType(forIdentifier: id) else { continue }
            // Même traitement pour la première réponse et pour chaque arrivée suivante
            let handler: (HKAnchoredObjectQuery, [HKSample]?, [HKDeletedObject]?, HKQueryAnchor?, Error?) -> Void = { [weak self] _, samples, _, _, _ in
                guard let self = self, let samples = samples as? [HKQuantitySample], !samples.isEmpty else { return }
                let list: [[String: Any]] = samples.compactMap { (x: HKQuantitySample) -> [String: Any]? in
                    guard x.quantity.is(compatibleWith: unit) else { return nil }
                    return ["t": x.startDate.timeIntervalSince1970, "e": x.endDate.timeIntervalSince1970,
                            "v": (x.quantity.doubleValue(for: unit) * 10).rounded() / 10]
                }
                if list.isEmpty { return }
                self.notifyListeners("live", data: ["k": key, "samples": list])
            }
            let query = HKAnchoredObjectQuery(type: type, predicate: predicate, anchor: nil,
                                              limit: HKObjectQueryNoLimit, resultsHandler: handler)
            query.updateHandler = handler
            store.execute(query)
            liveQueries.append(query)
        }
        // Entraînements terminés sur la montre pendant la séance
        let workoutHandler: (HKAnchoredObjectQuery, [HKSample]?, [HKDeletedObject]?, HKQueryAnchor?, Error?) -> Void = { [weak self] _, samples, _, _, _ in
            guard let self = self, let workouts = samples as? [HKWorkout], !workouts.isEmpty else { return }
            let list: [[String: Any]] = workouts.map { (w: HKWorkout) -> [String: Any] in
                ["t": w.startDate.timeIntervalSince1970, "e": w.endDate.timeIntervalSince1970, "ty": self.activityName(w.workoutActivityType)]
            }
            self.notifyListeners("live", data: ["k": "wk", "samples": list])
        }
        let workoutQuery = HKAnchoredObjectQuery(type: HKObjectType.workoutType(), predicate: predicate, anchor: nil,
                                                 limit: HKObjectQueryNoLimit, resultsHandler: workoutHandler)
        workoutQuery.updateHandler = workoutHandler
        store.execute(workoutQuery)
        liveQueries.append(workoutQuery)
        call.resolve()
    }

    @objc func stopLive(_ call: CAPPluginCall) {
        stopLiveQueries()
        call.resolve()
    }

    private func stopLiveQueries() {
        for q in liveQueries { store.stop(q) }
        liveQueries.removeAll()
    }

    // MARK: - Outils

    private func sum(_ w: HKWorkout, _ id: HKQuantityTypeIdentifier, _ unit: HKUnit) -> Double? {
        guard let type = HKObjectType.quantityType(forIdentifier: id) else { return nil }
        return w.statistics(for: type)?.sumQuantity()?.doubleValue(for: unit)
    }

    /// Nom du type d'entraînement tel qu'il apparaît dans l'export Apple (« HKWorkoutActivityTypeRunning »).
    private func activityName(_ t: HKWorkoutActivityType) -> String {
        switch t {
        case .traditionalStrengthTraining: return "TraditionalStrengthTraining"
        case .functionalStrengthTraining: return "FunctionalStrengthTraining"
        case .running: return "Running"
        case .walking: return "Walking"
        case .cycling: return "Cycling"
        case .highIntensityIntervalTraining: return "HighIntensityIntervalTraining"
        case .swimming: return "Swimming"
        case .elliptical: return "Elliptical"
        case .rowing: return "Rowing"
        case .coreTraining: return "CoreTraining"
        case .yoga: return "Yoga"
        case .pilates: return "Pilates"
        case .hiking: return "Hiking"
        case .stairClimbing: return "StairClimbing"
        case .crossTraining: return "CrossTraining"
        case .mixedCardio: return "MixedCardio"
        case .soccer: return "Soccer"
        case .basketball: return "Basketball"
        case .tennis: return "Tennis"
        case .boxing: return "Boxing"
        case .martialArts: return "MartialArts"
        case .climbing: return "Climbing"
        case .flexibility: return "Flexibility"
        case .cooldown: return "Cooldown"
        default: return "Other"
        }
    }
}

/// Entraînement en cours sur un appareil connecté (Apple Watch, bracelet, bague…), **même appli fermée**.
///
/// Apple Santé n'enregistre un entraînement qu'à la fin ; pendant, seul le pouls arrive sur l'iPhone, en continu
/// (une mesure toutes les quelques secondes, contre quelques minutes au repos). Apple Santé réveille l'appli en
/// arrière-plan quand de nouvelles mesures de pouls arrivent (« background delivery », toutes sources) ; on regarde
/// alors les 30 dernières minutes : au moins 4 mesures distinctes dans les 3 min qui précèdent la dernière reçue
/// (qui peut dater de 10 min : les appareils envoient leurs mesures par paquets). Si c'est le cas, et qu'aucun
/// entraînement terminé ne couvre ce pouls, une notification propose d'ouvrir Arden ; la carte « Entraînement en cours »
/// y démarre la séance à la bonne heure. Rien n'est lancé tout seul. Appli ouverte, c'est la détection JavaScript
/// (`probe…` dans src/main.js) qui s'en charge : ici on ne fait rien.
final class WorkoutWatcher {
    static let shared = WorkoutWatcher()
    static let keyOn = "arden.live.on", keyCur = "arden.live.cur", keyNo = "arden.live.no", keyT0 = "arden.live.t0"
    /// état, pour comprendre sur l'iPhone ce qui se passe (Réglages → Rappels, via watchStatus)
    static let keyBg = "arden.live.bg", keyWake = "arden.live.wake", keyWhy = "arden.live.why", keyWkEnd = "arden.live.wkend"

    private let store = HKHealthStore()
    private var observer: HKObserverQuery?
    private var wkObserver: HKObserverQuery?

    /// `force` : relancer l'écoute (juste après l'autorisation d'Apple Santé, sinon elle ne démarrait qu'au lancement suivant)
    func start(force: Bool = false) {
        guard force || observer == nil, HKHealthStore.isHealthDataAvailable(),
              let hr = HKObjectType.quantityType(forIdentifier: .heartRate) else { return }
        if let old = observer { store.stop(old) }
        if let old = wkObserver { store.stop(old) }
        // 1. le pouls : un entraînement qui commence
        let q = HKObserverQuery(sampleType: hr, predicate: nil) { [weak self] _, done, error in
            guard let self = self else { done(); return }
            if let error = error { self.note("écoute du pouls impossible : \(error.localizedDescription)"); done(); return }
            self.check(done)
        }
        observer = q
        store.execute(q)
        store.enableBackgroundDelivery(for: hr, frequency: .immediate) { ok, error in
            UserDefaults.standard.set(ok ? "ok" : (error?.localizedDescription ?? "refusé par iOS"), forKey: Self.keyBg)
        }
        // 2. les entraînements : un entraînement qui vient de se terminer (il n'arrive dans Apple Santé qu'à la fin)
        let wt = HKObjectType.workoutType()
        let w = HKObserverQuery(sampleType: wt, predicate: nil) { [weak self] _, done, error in
            guard let self = self, error == nil else { done(); return }
            self.checkEnded(done)
        }
        wkObserver = w
        store.execute(w)
        store.enableBackgroundDelivery(for: wt, frequency: .immediate) { _, _ in }
    }

    /// Ce qu'Arden a conclu à son dernier réveil (affiché dans Réglages → Rappels).
    private func note(_ why: String) {
        let d = UserDefaults.standard
        d.set(Date().timeIntervalSince1970, forKey: Self.keyWake)
        d.set(why, forKey: Self.keyWhy)
    }

    private func check(_ finished: @escaping () -> Void) {
        let d = UserDefaults.standard
        if d.object(forKey: Self.keyOn) as? Bool == false { note("détection coupée dans Arden"); finished(); return }
        if d.bool(forKey: Self.keyCur) { note("une séance Arden est déjà en cours"); finished(); return }
        DispatchQueue.main.async {
            // appli à l'écran : la détection de l'appli s'en occupe (carte sur le Résumé)
            if UIApplication.shared.applicationState == .active { self.note("appli ouverte : la carte du Résumé s'en charge"); finished(); return }
            self.look(finished)
        }
    }

    private func look(_ finished: @escaping () -> Void) {
        guard let hr = HKObjectType.quantityType(forIdentifier: .heartRate) else { finished(); return }
        let now = Date()
        let pred = HKQuery.predicateForSamples(withStart: now.addingTimeInterval(-1800), end: nil, options: [])
        let sort = NSSortDescriptor(key: HKSampleSortIdentifierStartDate, ascending: true)
        let q = HKSampleQuery(sampleType: hr, predicate: pred, limit: HKObjectQueryNoLimit, sortDescriptors: [sort]) { [weak self] _, samples, error in
            guard let self = self else { finished(); return }
            if error != nil { self.note("Apple Santé inaccessible (iPhone verrouillé ?)"); finished(); return }
            let ts = (samples ?? []).map { $0.startDate.timeIntervalSince1970 }
            guard let last = ts.last, now.timeIntervalSince1970 - last < 600 else { self.note("pas de pouls reçu depuis 10 min"); finished(); return }
            let dense = Set(ts.filter { $0 >= last - 180 }.map { Int($0) }).count >= 4
            guard dense else { self.note("pouls pas assez rapproché : pas d'entraînement"); finished(); return }
            // début du pouls continu : on remonte tant que deux mesures sont à moins de 2 min 30 l'une de l'autre
            var t0 = last
            for t in ts.reversed() { if t0 - t <= 150 { t0 = min(t0, t) } else { break } }
            let d = UserDefaults.standard
            // déjà signalé (même entraînement), ou « Pas maintenant » touché dans l'appli
            if d.double(forKey: Self.keyT0) >= t0 - 1800 { self.note("entraînement en cours, déjà signalé"); finished(); return }
            if t0 <= d.double(forKey: Self.keyNo) { self.note("« Pas maintenant » touché pour cet entraînement"); finished(); return }
            self.endedWorkout(covering: t0) { ended in
                if ended { self.note("entraînement déjà terminé"); finished(); return }
                d.set(t0, forKey: Self.keyT0)
                self.note("notification envoyée : entraînement depuis \(self.hhmm(t0))")
                self.notify(id: "arden.live", title: "💓 Entraînement en cours ?",
                            body: "Ton pouls est mesuré en continu depuis \(self.hhmm(t0)). Touche pour noter ta séance : elle se terminera avec ton appareil.",
                            finished)
            }
        }
        store.execute(q)
    }

    /// Un entraînement terminé (déjà dans Apple Santé) couvre-t-il ce pouls ?
    private func endedWorkout(covering t0: Double, _ done: @escaping (Bool) -> Void) {
        let start = Date(timeIntervalSince1970: t0 - 3 * 3600)
        let pred = HKQuery.predicateForSamples(withStart: start, end: nil, options: [])
        let q = HKSampleQuery(sampleType: HKObjectType.workoutType(), predicate: pred, limit: HKObjectQueryNoLimit, sortDescriptors: nil) { _, samples, _ in
            let ws = (samples as? [HKWorkout]) ?? []
            done(ws.contains { $0.startDate.timeIntervalSince1970 <= t0 + 300 && $0.endDate.timeIntervalSince1970 >= t0 })
        }
        store.execute(q)
    }

    /// Fin d'un entraînement : « Entraînement enregistré : Course · 32 min · 310 kcal » (une fois par entraînement,
    /// seulement ceux terminés depuis moins de 2 h, appli fermée ou en arrière-plan).
    private func checkEnded(_ finished: @escaping () -> Void) {
        let d = UserDefaults.standard
        if d.object(forKey: Self.keyOn) as? Bool == false { finished(); return }
        DispatchQueue.main.async {
            if UIApplication.shared.applicationState == .active { finished(); return }
            let since = max(d.double(forKey: Self.keyWkEnd), Date().timeIntervalSince1970 - 7200)
            let pred = HKQuery.predicateForSamples(withStart: Date(timeIntervalSince1970: since - 6 * 3600), end: nil, options: [])
            let sort = NSSortDescriptor(key: HKSampleSortIdentifierEndDate, ascending: false)
            let q = HKSampleQuery(sampleType: HKObjectType.workoutType(), predicate: pred, limit: 10, sortDescriptors: [sort]) { [weak self] _, samples, _ in
                guard let self = self else { finished(); return }
                let ws = ((samples as? [HKWorkout]) ?? []).filter { $0.endDate.timeIntervalSince1970 > since }
                guard let w = ws.first else { finished(); return }
                d.set(w.endDate.timeIntervalSince1970, forKey: Self.keyWkEnd)
                let minutes = Int((w.duration / 60).rounded())
                var kcal = ""
                if let t = HKObjectType.quantityType(forIdentifier: .activeEnergyBurned),
                   let v = w.statistics(for: t)?.sumQuantity()?.doubleValue(for: .kilocalorie()), v > 0 {
                    kcal = " · \(Int(v.rounded())) kcal"
                }
                self.note("fin d'entraînement signalée (\(self.label(w.workoutActivityType)), \(self.hhmm(w.endDate.timeIntervalSince1970)))")
                self.notify(id: "arden.end", title: "\(self.emoji(w.workoutActivityType)) Entraînement enregistré",
                            body: "\(self.label(w.workoutActivityType)) · \(minutes) min\(kcal). Bien joué 👏 Ouvre Arden pour le retrouver dans ta journée.",
                            finished)
            }
            self.store.execute(q)
        }
    }

    private func label(_ t: HKWorkoutActivityType) -> String {
        switch t {
        case .running: return "Course"
        case .walking: return "Marche"
        case .cycling: return "Vélo"
        case .traditionalStrengthTraining, .functionalStrengthTraining: return "Musculation"
        case .highIntensityIntervalTraining: return "HIIT"
        case .swimming: return "Natation"
        case .yoga: return "Yoga"
        case .elliptical: return "Elliptique"
        case .rowing: return "Rameur"
        case .hiking: return "Randonnée"
        case .crossTraining: return "Entraînement croisé"
        default: return "Entraînement"
        }
    }

    /// L'emoji du sport, en tête de la notification de fin.
    private func emoji(_ t: HKWorkoutActivityType) -> String {
        switch t {
        case .running: return "🏃"
        case .walking: return "🚶"
        case .cycling: return "🚴"
        case .traditionalStrengthTraining, .functionalStrengthTraining: return "🏋️"
        case .highIntensityIntervalTraining: return "⚡️"
        case .swimming: return "🏊"
        case .yoga: return "🧘"
        case .rowing: return "🚣"
        case .hiking: return "🥾"
        case .crossTraining: return "🤸"
        case .elliptical: return "🔁"
        default: return "💪"
        }
    }

    private func hhmm(_ t: Double) -> String {
        let f = DateFormatter()
        f.locale = Locale(identifier: "fr_FR")
        f.dateFormat = "HH:mm"
        return f.string(from: Date(timeIntervalSince1970: t))
    }

    private func notify(id: String, title: String, body: String, _ finished: @escaping () -> Void) {
        let content = UNMutableNotificationContent()
        content.title = title
        content.body = body
        content.sound = .default
        let req = UNNotificationRequest(identifier: id, content: content, trigger: nil)
        UNUserNotificationCenter.current().add(req) { _ in finished() }
    }
}
