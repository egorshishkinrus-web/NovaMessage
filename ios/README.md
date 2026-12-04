# iOS incoming-call integration plan

The web app supports Sign in with Apple when a Services ID is configured. This directory documents the separate native call integration still required for iPhone lock-screen calls.

A release iOS client must:
- register PushKit for VoIP pushes and send the device VoIP token to the authenticated backend;
- report incoming calls to CallKit immediately from the PushKit delegate;
- use CXProvider/CXCallController for answer, decline, mute and hang-up;
- connect CallKit actions to a native WebRTC audio/video session;
- configure APNs VoIP credentials and production entitlements in the Apple Developer account.

The Swift PushKit/CallKit bridge source is included, but this is not yet a compiled iOS app or a complete media call implementation. Apple Developer signing, APNs keys, a registered bundle identifier and real-device validation are required.
