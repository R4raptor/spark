# Desk Display v4.4.0 — Pairing Reliability Update

## Pairing UX
- Clarified the two-way QR flow on both PC and phone.
- Phone answer QR frames remain visible for 1.8 seconds instead of 1.3 seconds to improve webcam capture opportunities.
- Phone displays answer-frame progress.
- PC displays unique answer frames collected and a progress meter.
- Webcam scanner counts unique frame indexes rather than repeated detections.
- Scanner instructions now explain screen brightness, steadiness and automatic frame rotation.
- Manual answer fallback remains available.

## Preserved
- LAN-only WebRTC with no STUN, TURN or cloud signaling.
- Protocol v3 offer/answer and file-transfer compatibility within the bundled v4.4 package.
- Existing dashboard, Deskling, System Pulse, Sonic Space, Moments, Quick Launch, themes, Focus Layout and widget customization.

## Versioning
- Extension package version: 4.4.0
- Phone UI version: 4.4.0
- LAN signaling/file-transfer protocol: v3 (unchanged).

## Validation
- JavaScript syntax checks and archive integrity checks are required before release.
- Real phone/webcam/router pairing and large-file transfer still require device testing.
