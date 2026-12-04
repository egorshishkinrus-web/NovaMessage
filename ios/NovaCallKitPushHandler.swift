import Foundation
import CallKit
import PushKit

/// Native iOS bridge for VoIP pushes. Connect onAnswer/onEnd to the app's
/// authenticated WebRTC call coordinator before shipping.
final class NovaCallKitPushHandler: NSObject, PKPushRegistryDelegate, CXProviderDelegate {
    private let provider: CXProvider
    private var registry: PKPushRegistry?
    var onAnswer: ((UUID) -> Void)?
    var onEnd: ((UUID) -> Void)?

    override init() {
        let configuration = CXProviderConfiguration(localizedName: "NovaMessage")
        configuration.supportsVideo = true
        configuration.maximumCallsPerCallGroup = 1
        configuration.maximumCallGroups = 1
        configuration.supportedHandleTypes = [.generic]
        provider = CXProvider(configuration: configuration)
        super.init()
        provider.setDelegate(self, queue: nil)

        let pushRegistry = PKPushRegistry(queue: .main)
        pushRegistry.delegate = self
        pushRegistry.desiredPushTypes = [.voIP]
        registry = pushRegistry
    }

    func pushRegistry(_ registry: PKPushRegistry, didUpdate pushCredentials: PKPushCredentials, for type: PKPushType) {
        guard type == .voIP else { return }
        let token = pushCredentials.token.map { String(format: "%02x", $0) }.joined()
        // Send this token to the authenticated backend via the app's API client.
        NotificationCenter.default.post(name: .novaVoIPTokenUpdated, object: token)
    }

    func pushRegistry(_ registry: PKPushRegistry, didInvalidatePushTokenFor type: PKPushType) {
        NotificationCenter.default.post(name: .novaVoIPTokenInvalidated, object: nil)
    }

    func pushRegistry(_ registry: PKPushRegistry, didReceiveIncomingPushWith payload: PKPushPayload, for type: PKPushType, completion: @escaping () -> Void) {
        guard type == .voIP else { completion(); return }
        let data = payload.dictionaryPayload
        let callId = (data["callId"] as? String).flatMap(UUID.init(uuidString:)) ?? UUID()
        let caller = data["callerName"] as? String ?? "NovaMessage contact"
        let video = (data["callType"] as? String) == "video"
        let update = CXCallUpdate()
        update.remoteHandle = CXHandle(type: .generic, value: caller)
        update.localizedCallerName = caller
        update.hasVideo = video
        update.supportsHolding = false
        update.supportsGrouping = false
        update.supportsUngrouping = false
        provider.reportNewIncomingCall(with: callId, update: update) { _ in completion() }
    }

    func provider(_ provider: CXProvider, perform action: CXAnswerCallAction) {
        onAnswer?(action.callUUID)
        action.fulfill()
    }

    func provider(_ provider: CXProvider, perform action: CXEndCallAction) {
        onEnd?(action.callUUID)
        action.fulfill()
    }

    func providerDidReset(_ provider: CXProvider) {
        onEnd?(UUID())
    }
}

extension Notification.Name {
    static let novaVoIPTokenUpdated = Notification.Name("NovaMessageVoIPTokenUpdated")
    static let novaVoIPTokenInvalidated = Notification.Name("NovaMessageVoIPTokenInvalidated")
}
