# Desk Display v4.4 Pairing Reliability Update

A LAN-only, no-PC-helper companion dashboard for a spare phone. Includes original touch-interactive Deskling pet art (CC0), Chrome system CPU/memory APIs, browser music controls, Live Screen image/GIF transfer and a touch-friendly reorderable dashboard.

## Preserved connection architecture
This project is based on the previously working v3.1 LAN-only implementation:
- Two-way QR offer/answer exchange.
- No STUN, TURN, Cloudflare, Firebase or signaling service.
- The phone page is static and hosted on GitHub Pages.
- Images/GIFs transfer directly over WebRTC DataChannel.
- The webcam scanner and scanner bridge are retained.

## v4.4 pairing experience
- Clearer two-way pairing instructions on PC and phone.
- Phone answer QR frames rotate every 1.8 seconds (previously 1.3 seconds) to give the webcam scanner more time to decode each frame.
- Phone shows current answer-frame progress; PC shows the number and percentage of unique frames collected.
- Scanner reports unique frames seen rather than counting repeated camera detections.
- Existing LAN-only WebRTC offer/answer exchange, protocol v3, and manual answer fallback are preserved.

## New v4 features
1. **PC Monitor**: Chrome `system.cpu` and `system.memory` APIs. CPU utilization is calculated from cumulative per-core counters over two samples. Memory shows used/total. Storage inventory is intentionally not collected or displayed.
2. **Music Studio**: Play/pause, previous/next, volume, seek and metadata for supported active Chrome web player tabs: YouTube, YouTube Music, Spotify Web Player and SoundCloud.
3. **Desk Pet**: Original interactive Deskling mascot with six consistent poses (sleeping, happy, dancing, working, worried and celebrating). Tap/pet/feed actions, mood reactions to music and high CPU load, local pet count/levels.
4. **Moments**: Preserves direct multi-image/GIF transfer and displays a fixed-ratio, glassmorphism-backed slideshow viewer.
5. **Appearance Lab**: Six themes, responsive layout, normal document scrolling, checkbox-based widget visibility, drag-to-reorder, local persistence and a Focus Layout.
6. **Quick Launch (formerly Control Deck)**: Opens YouTube Music, Spotify Web, GitHub and VS Code Web, or reloads the active tab.
7. **Transfer status**: Keeps previous chunked transfer, progress, completion acknowledgement and cancellation.

## What is actually supported without a Windows helper
- CPU model, logical core count and per-core CPU usage: available via Chrome system CPU API on supported desktop Chrome.
- Physical RAM total and available: available via Chrome system memory API.
- - CPU temperature: Chrome's CPU API exposes temperatures on ChromeOS only; Windows generally returns no temperature array.
- GPU utilization/temperature: not provided by these APIs.
- Network interface throughput: not provided by the included APIs.
- Music control: applies to supported browser music tabs in the last-focused Chrome window, not standalone Windows players (Spotify desktop, VLC, Windows Media Player).
- The decorative equalizer animates when playback is active; it does not claim to be a true audio spectrum analyzer.

Official API references:
- https://developer.chrome.com/docs/extensions/reference/api/system/cpu
- https://developer.chrome.com/docs/extensions/reference/api/system/memory
- https://developer.chrome.com/docs/extensions/reference/api/system/storage
- https://developer.chrome.com/docs/extensions/develop/concepts/content-scripts

## Deploy phone files to GitHub Pages
For the existing repository `r4raptor/spark`:
1. Upload the **contents** of the `phone/` folder into the repository root, replacing the existing `index.html`, `app.js`, `style.css`, `qr.html`, `scan.html`.
2. Also upload `phone/assets/deskling-sleeping.png, deskling-happy.png, deskling-dancing.png, deskling-working.png, deskling-worried.png and deskling-celebrating.png` and `phone/assets/music-placeholder.svg` under `assets/` in the repository root.
3. Keep `scan.html` from this v4 project. It contains the webcam QR scanning page.
4. Commit all changes and wait for GitHub Pages to publish.
5. Visit `https://r4raptor.github.io/spark/` and ensure the new Desk Pet and dashboard appear after pairing.

Repository root should contain:
```text
index.html
app.js
style.css
qr.html
scan.html
assets/
  deskling.svg
  music-placeholder.svg
```

## Replace the Chrome extension
1. Extract this ZIP.
2. Open `chrome://extensions`.
3. Disable/remove the old unpacked Desk Display extension, or click its Reload after replacing the local extension folder contents.
4. Load the new `extension/` folder using Load unpacked.
5. Keep the existing GitHub Pages URL in `extension/config.js`:
   `https://r4raptor.github.io/spark`
6. Reload the extension and open a new sender tab.
7. Re-pair from fresh QR codes. Do not reuse old QR codes.

## Music use
1. Open one supported player in a Chrome tab.
2. Start playing a track.
3. Pair Desk Display.
4. The phone Music Studio should show track details.
5. Use phone buttons to control the player.
6. The content script is limited to the four supported site families declared in the manifest.

Selectors on third-party music websites can change. If controls stop working after a site redesign, update `extension/music-content.js`.

## Touch pet
- Tap the Deskling character or press Pet.
- Press Give a snack to earn 3 affection points.
- Every 20 points increases the pet level.
- Pet dances while supported browser music is playing.
- Pet reacts when reported CPU utilization is at least 85%.
- Pet count and level are stored locally on the phone.

The Deskling vector asset is original project art released under CC0 1.0. See `ASSET-LICENSES.md`.

## Themes and customization
- Six themes: Midnight, Ocean, Sunset, Matrix, Lavender and Paper.
- Open Appearance Lab to show/hide widgets.
- Drag widgets by the ⋮⋮ handle to reorder them. The pointer interaction supports touch drag on modern mobile browsers.
- Theme, visibility and order persist using localStorage on the phone.

## Privacy and permissions
The extension asks for:
- `tabs`: query the active tab and open supported sites.
- `system.cpu`, `system.memory`: read CPU and physical memory metrics.
- Host permissions only for GitHub Pages and supported music websites.

No analytics, account, database, server, remote signaling, or cloud file transfer is implemented. Music page content is accessed only on the supported sites declared in the manifest.

## Limitations
- Both devices must share a LAN where peer-to-peer communication is permitted.
- Router/AP client isolation, guest Wi-Fi, Windows Firewall or network policies can block LAN WebRTC.
- Phone page refresh destroys its WebRTC peer. In this no-signaling architecture, reconnect after a full refresh requires a fresh two-way QR pairing.
- The browser content script controls browser-player media elements and supported site controls, not native Windows apps.
- No GPU temperature/load or Windows CPU thermal sensor support.
- YouTube/Spotify/SoundCloud UI selectors may change; site-specific controls require maintenance.
- Browser extension service/API support is version-dependent; use a current Chrome desktop version.

## Test checklist
- [ ] Existing v3.1 LAN-only QR pairing still connects on the known working router.
- [ ] CPU model and per-core utilization appear after two sampling intervals.
- [ ] Physical memory total/available appears.
- [ ] Open YouTube Music and test play/pause/next/previous.
- [ ] Test Spotify Web Player and SoundCloud where available.
- [ ] Tap Deskling and confirm animation/count/level changes.
- [ ] Play music and confirm pet dance reaction.
- [ ] Drag widgets by their handles on phone.
- [ ] Hide/show widgets and confirm persistence after refresh.
- [ ] Change themes and confirm persistence.
- [ ] Send JPG, PNG and animated GIF.
- [ ] Confirm GIF animation plays on phone.
- [ ] Test transfer cancel, clear and replacement.
- [ ] Try fullscreen and landscape mode.

This package is a feature-rich beta build. It has been syntax-checked and packaged, but must be tested on the user's specific Chrome version, Windows machine, Android phone, router and selected music websites before public release.


### Deskling moods
The sleeping pose is Deskling's default idle appearance. The same purple hood, cyan-lit headphones, cream face/paws, heart emblem and striped tail are maintained across all generated poses:
- Sleeping: default idle state.
- Happy: user taps/pets Deskling.
- Celebrating: user gives Deskling a snack.
- Dancing: a supported browser music player is playing.
- Working: the user switches Focus mode on.
- Worried: reported CPU utilization reaches 85% or higher.

The mood changes the pose/activity only; it does not swap to a different character. The original pose artwork is CC0.


## v4.3 adaptive dashboard updates
- Section names: Little Companion, System Pulse, Sonic Space, Moments and Quick Launch. Deskling remains the pet's name.
- CSS Grid adapts to one column on portrait phones, balanced two columns on landscape phones/tablets, and three columns on wide desktop screens.
- Card gaps, padding and typography use fluid sizing; cards retain natural content height.
- Header and toolbar scroll naturally with the page; no sticky navigation or permanent tab strip.
- Appearance Lab lets users show/hide widgets with checkboxes and reorder them using the drag handles. Visibility and order persist in phone localStorage.
- Focus Layout hides Moments and Quick Launch, leaving Little Companion, System Pulse and Sonic Space. The setting persists on the phone.
- The existing Deskling pet Focus control remains separate and unchanged in behavior.
- Moments uses a fixed responsive viewing frame with blurred glass ambience; actual photos/GIFs use `object-fit: contain` and preserve original proportions.
- Deskling uses a bounded stage and `object-fit: contain`; its artwork is never stretched or cropped.
- Removed the optional cover/zoom toggle so moments cannot accidentally crop photos.
- Removed unused storage inventory polling and the `system.storage` extension permission.
- LAN QR/WebRTC pairing and file-transfer protocol remain unchanged (protocol v3).
