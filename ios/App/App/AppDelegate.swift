import UIKit
import HealthKit
import AppIntents
import Vision
import LocalAuthentication
import Capacitor

@UIApplicationMain
class AppDelegate: UIResponder, UIApplicationDelegate {

    var pendingEntry: Double?
    var wantsEntry = false
    func requestEntry(_ weight: Double? = nil) {
        pendingEntry = weight
        wantsEntry = true
        signalEntry()
    }
    func signalEntry() {
        guard wantsEntry, !locked, sceneActive else { return }
        (sceneWindow?.rootViewController as? CAPBridgeViewController)?.webView?.evaluateJavaScript("window.dispatchEvent(new Event('rainbow-entry'))")
    }
    // UIKit keeps the window on SceneDelegate, which hands it over when the scene connects and
    // forwards the scene's life cycle: applicationDidEnterBackground and the like are not called
    // for apps that use scenes, so the lock must not depend on them.
    weak var sceneWindow: UIWindow?
    var sceneActive = false
    let cover = UIView()
    let unlock = UIButton(type: .system)
    var locked = AppDelegate.lockEnabled
    var authenticating = false
    var backgroundEpoch = 0
    var leftAt: Date?

    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        return true
    }

    func sceneDidConnect(_ window: UIWindow?) {
        sceneWindow = window
        // Also covers a scene that iOS rebuilds in the background, until sceneBecameActive decides.
        if Self.lockEnabled { coverScreen() }
    }

    func sceneWillResignActive() {
        sceneActive = false
        coverScreen()
    }

    func sceneEnteredBackground() {
        backgroundEpoch += 1
        leftAt = Date()
        if Self.lockEnabled && Self.delay == 0 { locked = true }
        coverScreen()
    }

    func sceneBecameActive() {
        sceneActive = true
        if let left = leftAt, Self.lockEnabled, (Date().timeIntervalSince(left) < 0 || Date().timeIntervalSince(left) >= Double(Self.delay)) {
            locked = true
        }
        leftAt = nil
        if locked { coverScreen() } else { cover.removeFromSuperview(); signalEntry() }
    }

    func isEntryLink(_ url: URL) -> Bool { url.scheme == "weightrainbow" && url.host == "entry" }

    func applicationWillTerminate(_ application: UIApplication) {
        // Called when the application is about to terminate. Save data if appropriate. See also applicationDidEnterBackground:.
    }

    func application(_ application: UIApplication,
                     configurationForConnecting connectingSceneSession: UISceneSession,
                     options: UIScene.ConnectionOptions) -> UISceneConfiguration {
        // iOS 26 and earlier also offer a scene for an external display (AirPlay, cable). It has no
        // window of ours, and with SceneDelegate it would take over the lock's window.
        guard connectingSceneSession.role == .windowApplication else {
            return UISceneConfiguration(name: nil, sessionRole: connectingSceneSession.role)
        }
        let config = UISceneConfiguration(name: "Default Configuration",
                                          sessionRole: connectingSceneSession.role)
        config.delegateClass = SceneDelegate.self
        return config
    }
}

// A native cover stays above the web view even while JavaScript is suspended.
@objc(RainbowDevice)
final class RainbowDevice: CAPPlugin, CAPBridgedPlugin {
    let identifier = "RainbowDevice"
    let jsName = "RainbowDevice"
    let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "haptic", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "consumeEntry", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "health", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "openSettings", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "recognize", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "lockState", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "setLock", returnType: CAPPluginReturnPromise)
    ]

    @objc func haptic(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            if call.getBool("done") == true {
                UINotificationFeedbackGenerator().notificationOccurred(.success)
            } else {
                UIImpactFeedbackGenerator(style: .light).impactOccurred()
            }
            call.resolve()
        }
    }

    @objc func consumeEntry(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard let app = UIApplication.shared.delegate as? AppDelegate, !app.locked, app.wantsEntry else {
                call.resolve(["open": false])
                return
            }
            let weight = app.pendingEntry
            app.wantsEntry = false
            app.pendingEntry = nil
            call.resolve(["open": true, "weight": weight ?? 0])
        }
    }

    private let store = HKHealthStore()
    @objc func health(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard let app = UIApplication.shared.delegate as? AppDelegate, !app.locked,
                  UIApplication.shared.applicationState == .active, HKHealthStore.isHealthDataAvailable(),
                  let type = HKObjectType.quantityType(forIdentifier: .bodyMass),
                  let date = call.getString("date") else { return call.reject("Unavailable") }
            let formatter = DateFormatter()
            formatter.locale = Locale(identifier: "en_US_POSIX")
            formatter.calendar = Calendar(identifier: .gregorian)
            formatter.dateFormat = "yyyy-MM-dd"
            guard let start = formatter.date(from: date), formatter.string(from: start) == date, start <= Date(),
                  let end = Calendar.current.date(byAdding: .day, value: 1, to: start) else {
                return call.reject("Invalid date")
            }
            let write = call.getBool("write") == true
            let weight = call.getDouble("weight") ?? 0
            let kg = HKUnit.gramUnit(with: .kilo)
            self.store.requestAuthorization(toShare: write ? [type] : [], read: [type]) { granted, _ in
                guard granted else { return call.reject("Unavailable") }
                let predicate = HKQuery.predicateForSamples(withStart: start, end: end, options: .strictStartDate)
                let query = HKSampleQuery(sampleType: type, predicate: predicate, limit: 100,
                    sortDescriptors: [NSSortDescriptor(key: HKSampleSortIdentifierStartDate, ascending: false)]) { _, results, error in
                    guard error == nil, let samples = results as? [HKQuantitySample] else { return call.reject("Read failed") }
                    let values = samples.map { ($0.quantity.doubleValue(for: kg) * 100).rounded() / 100 }
                    guard write else { return call.resolve(["values": values]) }
                    guard (20...300).contains(weight), self.store.authorizationStatus(for: type) == .sharingAuthorized else {
                        return call.reject("Unavailable")
                    }
                    guard !values.contains(weight) else { return call.resolve(["duplicate": true]) }
                    let time = min(start.addingTimeInterval(43200), Date())
                    let sample = HKQuantitySample(type: type, quantity: HKQuantity(unit: kg, doubleValue: weight),
                        start: time, end: time, metadata: [
                            HKMetadataKeyWasUserEntered: true,
                            HKMetadataKeySyncIdentifier: "rainbow-\(date)-\(Int((weight * 100).rounded()))",
                            HKMetadataKeySyncVersion: 1
                        ])
                    self.store.save(sample) { done, _ in
                        if done { call.resolve(["saved": true]) } else { call.reject("Write failed") }
                    }
                }
                self.store.execute(query)
            }
        }
    }

    @objc func openSettings(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard let url = URL(string: UIApplication.openSettingsURLString) else {
                call.reject("Settings unavailable")
                return
            }
            UIApplication.shared.open(url) { opened in
                if opened { call.resolve() } else { call.reject("Settings unavailable") }
            }
        }
    }

    @objc func lockState(_ call: CAPPluginCall) {
        call.resolve(["enabled": AppDelegate.lockEnabled, "delay": AppDelegate.delay])
    }

    @objc func setLock(_ call: CAPPluginCall) {
        let enabled = call.getBool("enabled") ?? false
        let delay = call.getInt("delay") ?? 0
        guard [0, 60, 300].contains(delay) else { return call.reject("Invalid delay") }
        DispatchQueue.main.async {
            guard let app = UIApplication.shared.delegate as? AppDelegate, !app.locked else {
                call.reject("Locked")
                return
            }
            app.authenticate { success in
                guard success, !app.locked else { return call.reject("Authentication required") }
                UserDefaults.standard.set(enabled, forKey: "localLock")
                UserDefaults.standard.set(delay, forKey: "lockDelay")
                call.resolve(["enabled": enabled, "delay": delay])
            }
        }
    }

    @objc func recognize(_ call: CAPPluginCall) {
        guard let input = call.getString("image"), input.utf8.count < 12_000_000,
              let bytes = Data(base64Encoded: input) else { return call.reject("Invalid image") }
        DispatchQueue.global(qos: .userInitiated).async {
            do {
                let request = VNRecognizeTextRequest()
                request.recognitionLevel = .accurate
                request.usesLanguageCorrection = false
                request.recognitionLanguages = ["en-US"]
                try VNImageRequestHandler(data: bytes, options: [:]).perform([request])
                let items: [[String: Any]] = (request.results ?? []).compactMap { observation in
                    guard let text = observation.topCandidates(1).first else { return nil }
                    let box = observation.boundingBox
                    return ["rawValue": text.string, "x": box.minX, "y": 1 - box.maxY,
                            "width": box.width, "height": box.height]
                }
                call.resolve(["items": items])
            } catch {
                call.reject("Cannot read photo")
            }
        }
    }
}

extension AppDelegate {
    static var lockEnabled: Bool { UserDefaults.standard.bool(forKey: "localLock") }
    static var delay: Int { UserDefaults.standard.integer(forKey: "lockDelay") }

    func coverScreen() {
        guard let window = sceneWindow else { return }
        cover.frame = window.bounds
        cover.backgroundColor = .systemBackground
        cover.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        cover.accessibilityViewIsModal = true
        if unlock.superview == nil {
            unlock.setTitle("ロック解除 / Unlock", for: .normal)
            unlock.titleLabel?.font = .preferredFont(forTextStyle: .headline)
            unlock.addTarget(self, action: #selector(requestUnlock), for: .touchUpInside)
            unlock.translatesAutoresizingMaskIntoConstraints = false
            cover.addSubview(unlock)
            NSLayoutConstraint.activate([
                unlock.centerXAnchor.constraint(equalTo: cover.centerXAnchor),
                unlock.centerYAnchor.constraint(equalTo: cover.centerYAnchor),
                unlock.heightAnchor.constraint(greaterThanOrEqualToConstant: 50)
            ])
        }
        unlock.isHidden = !locked
        window.addSubview(cover)
        window.bringSubviewToFront(cover)
    }

    func authenticate(_ completion: @escaping (Bool) -> Void) {
        guard !authenticating else { completion(false); return }
        let context = LAContext()
        guard context.canEvaluatePolicy(.deviceOwnerAuthentication, error: nil) else {
            completion(false)
            return
        }
        authenticating = true
        let epoch = backgroundEpoch
        context.evaluatePolicy(.deviceOwnerAuthentication, localizedReason: "記録の保護 / Protect your records") { success, _ in
            DispatchQueue.main.async {
                self.authenticating = false
                completion(success && epoch == self.backgroundEpoch)
            }
        }
    }

    @objc func requestUnlock() {
        guard locked && !authenticating else { return }
        authenticate { success in
            guard success else { return }
            self.locked = false
            if self.sceneActive { self.cover.removeFromSuperview(); self.signalEntry() }
        }
    }
}

@available(iOS 16.0, *)
struct PrepareWeightEntry: AppIntent {
    static var title: LocalizedStringResource = "体重の下書きを開く / Prepare weight entry"
    static var openAppWhenRun: Bool = true
    @Parameter(title: "kg") var weight: Double
    @MainActor
    func perform() async throws -> some IntentResult {
        guard weight.isFinite, (20...300).contains(weight), (weight * 100).rounded() / 100 == weight else {
            throw $weight.needsValueError("20–300 kg · 小数2桁まで / Up to two decimal places")
        }
        (UIApplication.shared.delegate as? AppDelegate)?.requestEntry(weight)
        return .result()
    }
}
