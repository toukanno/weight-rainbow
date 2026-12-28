import UIKit
import Capacitor
import WebKit

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    // UIKit fills this in from Main.storyboard (UISceneStoryboardFile in Info.plist), so a
    // view controller class set there to register local plugins stays in use.
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        SceneDelegateProxy.shared.scene(scene, willConnectTo: session, options: connectionOptions)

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

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        SceneDelegateProxy.shared.scene(scene, openURLContexts: URLContexts)
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        SceneDelegateProxy.shared.scene(scene, continue: userActivity)
    }
}
