import UIKit
import Capacitor
import WebKit

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    // UIKit fills this in from Main.storyboard (UISceneStoryboardFile in Info.plist), so a
    // view controller class set there to register local plugins stays in use.
    var window: UIWindow?
    private var app: AppDelegate? { UIApplication.shared.delegate as? AppDelegate }

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        SceneDelegateProxy.shared.scene(scene, willConnectTo: session, options: connectionOptions)
        app?.sceneDidConnect(window)
        // A cold start from the widget brings its link here, not to openURLContexts.
        if connectionOptions.urlContexts.contains(where: { app?.isEntryLink($0.url) == true }) { app?.requestEntry() }

        // Enable pinch-to-zoom on the WKWebView after a short delay to ensure it's loaded
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) { [weak self] in
            self?.enablePinchToZoom()
        }
    }

    private func enablePinchToZoom() {
        guard let bridgeVC = window?.rootViewController as? CAPBridgeViewController else { return }
        bridgeVC.webView?.scrollView.minimumZoomScale = 0.5
        bridgeVC.webView?.scrollView.maximumZoomScale = 3.0
        bridgeVC.webView?.scrollView.bouncesZoom = true
    }

    func sceneWillResignActive(_ scene: UIScene) { app?.sceneWillResignActive() }
    func sceneDidEnterBackground(_ scene: UIScene) { app?.sceneEnteredBackground() }
    func sceneDidBecomeActive(_ scene: UIScene) { app?.sceneBecameActive() }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        let others = URLContexts.filter { app?.isEntryLink($0.url) != true }
        if others.count < URLContexts.count { app?.requestEntry() }
        if !others.isEmpty { SceneDelegateProxy.shared.scene(scene, openURLContexts: others) }
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        SceneDelegateProxy.shared.scene(scene, continue: userActivity)
    }
}
