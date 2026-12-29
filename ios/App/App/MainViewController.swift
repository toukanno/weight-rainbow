import Capacitor

/// Registers the app's local Capacitor plugins that are not part of an npm
/// package and therefore never appear in the generated `packageClassList`.
class MainViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        super.capacitorDidLoad()
        bridge?.registerPluginInstance(SpeechRecognition())
        bridge?.registerPluginInstance(RainbowDevice())
    }
}
