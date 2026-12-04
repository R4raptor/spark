(() => {
  "use strict";

  const $ = id => document.getElementById(id);
  const state = {
    pc: null,
    channel: null,
    objectUrl: null,
    incoming: null,
    maxFileBytes: 20 * 1024 * 1024
  };
  const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);

  function setStatus(text) { $("status").textContent = text; }

  function bytesToBase64Url(bytes) {
    let binary = "";
    const block = 0x8000;
    for (let i = 0; i < bytes.length; i += block) {
      binary += String.fromCharCode(...bytes.subarray(i, Math.min(i + block, bytes.length)));
    }
    return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
  }

  function base64UrlToBytes(value) {
    const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized + "=".repeat((4 - normalized.length % 4) % 4);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
  }

  async function encodePayload(object) {
    const raw = new TextEncoder().encode(JSON.stringify(object));
    if (!("CompressionStream" in window)) return "P" + bytesToBase64Url(raw);
    const compressedStream = new Blob([raw]).stream().pipeThrough(new CompressionStream("gzip"));
    const compressed = new Uint8Array(await new Response(compressedStream).arrayBuffer());
    return "G" + bytesToBase64Url(compressed);
  }

  async function decodePayload(payload) {
    if (!payload || payload.length < 2) throw new Error("The QR code does not contain a valid offer.");
    const bytes = base64UrlToBytes(payload.slice(1));
    let raw = bytes;
    if (payload[0] === "G") {
      if (!("DecompressionStream" in window)) throw new Error("This browser cannot decompress the connection QR.");
      const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
      raw = new Uint8Array(await new Response(stream).arrayBuffer());
    } else if (payload[0] !== "P") {
      throw new Error("Unsupported QR payload version.");
    }
    return JSON.parse(new TextDecoder().decode(raw));
  }

  function waitForIceGathering(peer, timeoutMs = 25000) {
    return new Promise((resolve, reject) => {
      if (peer.iceGatheringState === "complete") return resolve(true);
      const onChange = () => {
        if (peer.iceGatheringState === "complete") {
          cleanup();
          resolve(true);
        }
      };
      const timer = setTimeout(() => {
        cleanup();
        reject(new Error("ICE gathering timed out. Check the network and reload the pairing page."));
      }, timeoutMs);
      function cleanup() {
        clearTimeout(timer);
        peer.removeEventListener("icegatheringstatechange", onChange);
      }
      peer.addEventListener("icegatheringstatechange", onChange);
    });
  }

  function clearDisplay() {
    if (state.objectUrl) {
      URL.revokeObjectURL(state.objectUrl);
      state.objectUrl = null;
    }
    $("received").removeAttribute("src");
    $("received").classList.add("hidden");
    $("welcome").classList.remove("hidden");
    $("receivedMessage").textContent = "";
  }

  function displayFile(blob, name) {
    clearDisplay();
    state.objectUrl = URL.createObjectURL(blob);
    $("received").src = state.objectUrl;
    $("received").alt = name || "Received image";
    $("received").classList.remove("hidden");
    $("welcome").classList.add("hidden");
    $("receivedMessage").textContent = name || "";
  }

  function onChannelMessage(event) {
    if (typeof event.data === "string") {
      let message;
      try { message = JSON.parse(event.data); }
      catch (_) { return; }

      if (message.kind === "file-start") {
        if (state.incoming) {
          $("receivedMessage").textContent = "Another transfer is already in progress.";
          return;
        }
        if (message.version !== 1 ||
            typeof message.id !== "string" ||
            typeof message.name !== "string" ||
            !allowedTypes.has(message.type) ||
            !Number.isSafeInteger(message.size) ||
            message.size < 0 ||
            message.size > state.maxFileBytes) {
          $("receivedMessage").textContent = "Rejected invalid or oversized file.";
          return;
        }
        state.incoming = {
          id: message.id,
          name: message.name.slice(0, 180),
          type: message.type,
          size: message.size,
          chunks: [],
          received: 0
        };
        $("receivedMessage").textContent = `Receiving ${state.incoming.name}…`;
      } else if (message.kind === "file-end") {
        const incoming = state.incoming;
        if (!incoming || incoming.id !== message.id) return;
        if (incoming.received !== incoming.size) {
          $("receivedMessage").textContent = "File transfer was incomplete. Please send it again.";
          state.incoming = null;
          return;
        }
        const blob = new Blob(incoming.chunks, { type: incoming.type });
        displayFile(blob, incoming.name);
        state.incoming = null;
      } else if (message.kind === "clear") {
        state.incoming = null;
        clearDisplay();
      } else if (message.kind === "message" && typeof message.text === "string") {
        $("receivedMessage").textContent = message.text.slice(0, 300);
      }
      return;
    }

    if (state.incoming && event.data instanceof ArrayBuffer) {
      const incoming = state.incoming;
      incoming.received += event.data.byteLength;
      if (incoming.received > incoming.size) {
        state.incoming = null;
        $("receivedMessage").textContent = "Received more data than expected. Transfer rejected.";
        return;
      }
      incoming.chunks.push(event.data);
      const percent = incoming.size ? Math.floor((incoming.received / incoming.size) * 100) : 100;
      $("receivedMessage").textContent = `Receiving ${incoming.name}… ${percent}%`;
    }
  }

  async function start() {
    try {
      const params = new URLSearchParams(location.hash.slice(1));
      const offerPayload = params.get("offer");
      if (!offerPayload) throw new Error("No pairing offer found. Scan the QR displayed on your PC.");

      const offer = await decodePayload(offerPayload);
      if (offer.version !== 1 || offer.type !== "offer" || !offer.sdp) {
        throw new Error("The scanned QR is not a valid Desk Display offer.");
      }

      const peer = new RTCPeerConnection({
        iceServers: [{ urls: "stun:stun.l.google.com:19302" }]
      });
      state.pc = peer;

      peer.ondatachannel = event => {
        const channel = event.channel;
        state.channel = channel;
        channel.binaryType = "arraybuffer";
        channel.onmessage = onChannelMessage;
        channel.onopen = () => {
          setStatus("Connected to PC");
          $("pair").classList.add("hidden");
          $("screen").classList.remove("hidden");
          $("receivedMessage").textContent = "Connected. Waiting for content from your PC.";
        };
        channel.onclose = () => setStatus("Disconnected");
        channel.onerror = () => setStatus("Connection error");
      };

      peer.onconnectionstatechange = () => {
        if (peer.connectionState === "connecting") setStatus("Connecting…");
        if (peer.connectionState === "failed") setStatus("Connection failed — try the same Wi-Fi");
        if (peer.connectionState === "disconnected") setStatus("Disconnected");
      };

      await peer.setRemoteDescription(new RTCSessionDescription({
        type: offer.type,
        sdp: offer.sdp
      }));

      const answer = await peer.createAnswer();
      await peer.setLocalDescription(answer);
      setStatus("Preparing answer QR…");
      await waitForIceGathering(peer);

      const answerPayload = await encodePayload({
        version: 1,
        type: peer.localDescription.type,
        sdp: peer.localDescription.sdp
      });

      if (!window.QRCode) throw new Error("QR library failed to load. Check internet and reload this webpage.");
      $("qrcode").replaceChildren();
      new QRCode($("qrcode"), {
        text: answerPayload,
        width: 280,
        height: 280,
        correctLevel: QRCode.CorrectLevel.L
      });
      setStatus("Waiting for PC scan");
      $("pairText").textContent = "Scan this answer QR using the webcam scanner in your PC Desk Display tab.";
    } catch (error) {
      setStatus("Pairing error");
      $("pairText").textContent = error.message || String(error);
    }
  }

  function updateClock() {
    $("clock").textContent = new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit"
    });
  }

  updateClock();
  setInterval(updateClock, 1000);
  start();

  window.addEventListener("beforeunload", () => {
    clearDisplay();
    if (state.pc) state.pc.close();
  });
})();
