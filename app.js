(() => {
  "use strict";
  const $=id=>document.getElementById(id);
  const state={pc:null,channel:null,objectUrl:null,incoming:null,answerPayload:"",sessionId:null,frameTimer:0,clockTimer:0,maxFileBytes:20*1024*1024};
  const allowedTypes=new Set(["image/jpeg","image/png","image/webp","image/gif"]);
  function status(s){$("status").textContent=s;}
  function bytesToB64Url(bytes){let b="";const step=0x6000;for(let i=0;i<bytes.length;i+=step)b+=String.fromCharCode(...bytes.subarray(i,Math.min(i+step,bytes.length)));return btoa(b).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/g,"");}
  function b64UrlToBytes(s){const n=s.replace(/-/g,"+").replace(/_/g,"/");const p=n+"=".repeat((4-n.length%4)%4);const b=atob(p);const out=new Uint8Array(b.length);for(let i=0;i<b.length;i++)out[i]=b.charCodeAt(i);return out;}
  async function encodePacket(obj){const raw=new TextEncoder().encode(JSON.stringify(obj));if("CompressionStream" in window){const stream=new Blob([raw]).stream().pipeThrough(new CompressionStream("gzip"));return "G"+bytesToB64Url(new Uint8Array(await new Response(stream).arrayBuffer()));}return "P"+bytesToB64Url(raw);}
  async function decodePacket(s){if(!s||s.length<2)throw new Error("No valid offer data in this QR URL.");const bytes=b64UrlToBytes(s.slice(1));let raw=bytes;if(s[0]==="G"){if(!("DecompressionStream" in window))throw new Error("This browser cannot decompress the offer QR.");const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));raw=new Uint8Array(await new Response(stream).arrayBuffer());}else if(s[0]!=="P")throw new Error("Unknown pairing payload format.");return JSON.parse(new TextDecoder().decode(raw));}
  function connectionConfig(mode){return {bundlePolicy:"max-bundle",rtcpMuxPolicy:"require",iceTransportPolicy:"all",iceCandidatePoolSize:0,iceServers:mode==="stun"?[{urls:"stun:stun.l.google.com:19302"},{urls:"stun:stun1.l.google.com:19302"}]:[]};}
  function waitForIce(peer,timeout=35000){return new Promise((resolve,reject)=>{if(peer.iceGatheringState==="complete")return resolve();const onChange=()=>{if(peer.iceGatheringState==="complete"){cleanup();resolve();}};const timer=setTimeout(()=>{cleanup();reject(new Error("ICE gathering timed out. Reload and pair again."));},timeout);function cleanup(){clearTimeout(timer);peer.removeEventListener("icegatheringstatechange",onChange);}peer.addEventListener("icegatheringstatechange",onChange);});}
  function clearDisplay(){if(state.objectUrl){URL.revokeObjectURL(state.objectUrl);state.objectUrl=null;}$("received").removeAttribute("src");$("received").classList.add("hidden");$("welcome").classList.remove("hidden");$("receivedMessage").textContent="";}
  function displayFile(blob,name){clearDisplay();state.objectUrl=URL.createObjectURL(blob);$("received").src=state.objectUrl;$("received").alt=name||"Received file";$("received").classList.remove("hidden");$("welcome").classList.add("hidden");$("receivedMessage").textContent=name||"";$("received").onerror=()=>{$("receivedMessage").textContent="The received file could not be displayed.";};}
  function resetIncoming(){if(state.incoming?.timer)clearTimeout(state.incoming.timer);state.incoming=null;}
  function onChannelMessage(event){
    if(typeof event.data==="string"){
      let msg;try{msg=JSON.parse(event.data);}catch(_){return;}
      if(msg.kind==="file-start"){
        if(state.incoming){$("receivedMessage").textContent="A transfer is already in progress.";return;}
        if(msg.version!==2||typeof msg.id!=="string"||typeof msg.name!=="string"||!allowedTypes.has(msg.type)||!Number.isSafeInteger(msg.size)||msg.size<0||msg.size>state.maxFileBytes){$("receivedMessage").textContent="Rejected invalid or oversized file.";return;}
        state.incoming={id:msg.id,name:msg.name.slice(0,180),type:msg.type,size:msg.size,chunks:[],received:0,timer:0};
        state.incoming.timer=setTimeout(()=>{resetIncoming();$("receivedMessage").textContent="Transfer timed out. Please send again.";},45000);
        $("receivedMessage").textContent=`Receiving ${state.incoming.name}…`;
      }else if(msg.kind==="file-abort"){
        if(state.incoming?.id===msg.id){resetIncoming();$("receivedMessage").textContent="Transfer cancelled.";}
      }else if(msg.kind==="file-end"){
        const file=state.incoming;if(!file||file.id!==msg.id)return;
        if(file.timer)clearTimeout(file.timer);
        if(file.received!==file.size){resetIncoming();$("receivedMessage").textContent="File incomplete. Please send it again.";return;}
        const blob=new Blob(file.chunks,{type:file.type});const name=file.name;resetIncoming();if(blob.size!==file.size){$("receivedMessage").textContent="File size verification failed.";return;}displayFile(blob,name);
      }else if(msg.kind==="clear"){resetIncoming();clearDisplay();}
      else if(msg.kind==="message"&&typeof msg.text==="string"){$("receivedMessage").textContent=msg.text.slice(0,300);}
      return;
    }
    if(state.incoming&&event.data instanceof ArrayBuffer){const f=state.incoming;f.received+=event.data.byteLength;if(f.received>f.size){resetIncoming();$("receivedMessage").textContent="Received more data than expected. Transfer rejected.";return;}f.chunks.push(event.data);if(f.timer)clearTimeout(f.timer);f.timer=setTimeout(()=>{resetIncoming();$("receivedMessage").textContent="Transfer timed out. Please send again.";},45000);const pct=f.size?Math.floor(f.received/f.size*100):100;$("receivedMessage").textContent=`Receiving ${f.name}… ${pct}%`;}
  }
  function showAnswerFrames(payload,sessionId){
    if(!window.QRCode)throw new Error("QR generator did not load. Check internet and reload this page.");
    const chunkSize=360;const chunks=[];for(let i=0;i<payload.length;i+=chunkSize)chunks.push(payload.slice(i,i+chunkSize));
    if(chunks.length>30)throw new Error("Answer is too large for the current QR frame limit. Try LAN-only mode.");
    const frames=chunks.map((chunk,index)=>`DD2|${sessionId}|${index+1}|${chunks.length}|${chunk}`);
    let cursor=0;const render=()=>{if(!$("qrcode"))return;$("qrcode").replaceChildren();new QRCode($("qrcode"),{text:frames[cursor],width:300,height:300,correctLevel:QRCode.CorrectLevel.L});$("frameInfo").textContent=`Answer QR ${cursor+1} of ${frames.length} · keep scanning on PC`;cursor=(cursor+1)%frames.length;};
    render();if(state.frameTimer)clearInterval(state.frameTimer);if(frames.length>1)state.frameTimer=setInterval(render,1500);
    state.answerPayload=payload;$("answerText").value=payload;$("copyAnswer").disabled=false;
    $("pairText").textContent=`Your answer is ready. The PC webcam scanner will collect ${frames.length} smaller QR frame(s) automatically.`;
  }
  async function start(){
    try{
      const params=new URLSearchParams(location.hash.slice(1));const packed=params.get("offer");if(!packed)throw new Error("No connection offer found. Scan the QR displayed on your PC.");
      const offer=await decodePacket(packed);if(offer.version!==2||offer.type!=="offer"||!offer.sdp||!offer.sessionId)throw new Error("Invalid Desk Display v2 offer.");
      state.sessionId=offer.sessionId;const pc=new RTCPeerConnection(connectionConfig(offer.mode));state.pc=pc;
      pc.oniceconnectionstatechange=()=>{if(pc.iceConnectionState==="checking")status("Checking network path…");if(pc.iceConnectionState==="connected"||pc.iceConnectionState==="completed")status("Network path ready");if(pc.iceConnectionState==="failed")status("Connection failed — check Wi-Fi/router");if(pc.iceConnectionState==="disconnected")status("Temporarily disconnected");};
      pc.onconnectionstatechange=()=>{if(pc.connectionState==="connecting")status("Connecting…");if(pc.connectionState==="failed")status("Connection failed — check network");};
      pc.ondatachannel=e=>{const ch=e.channel;state.channel=ch;ch.binaryType="arraybuffer";ch.onmessage=onChannelMessage;ch.onopen=()=>{status("Connected to PC");$("pair").classList.add("hidden");$("screen").classList.remove("hidden");$("receivedMessage").textContent="Connected. Waiting for content from your PC.";if(state.frameTimer)clearInterval(state.frameTimer);};ch.onclose=()=>status("Disconnected");ch.onerror=()=>status("DataChannel error");};
      await pc.setRemoteDescription(new RTCSessionDescription({type:offer.type,sdp:offer.sdp}));
      const answer=await pc.createAnswer();await pc.setLocalDescription(answer);status("Preparing answer QR…");await waitForIce(pc);
      const packedAnswer=await encodePacket({version:2,sessionId:state.sessionId,type:pc.localDescription.type,sdp:pc.localDescription.sdp});showAnswerFrames(packedAnswer,state.sessionId);status("Waiting for PC to scan answer");
    }catch(e){status("Pairing error");$("pairText").textContent=e.message||String(e);}
  }
  function tick(){$("clock").textContent=new Date().toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"});}
  $("copyAnswer").addEventListener("click",async()=>{try{await navigator.clipboard.writeText(state.answerPayload);$("pairText").textContent="Full answer copied. It can be pasted into the PC's manual fallback.";}catch(_){$("answerText").focus();$("answerText").select();$("pairText").textContent="Select the answer text and copy it manually.";}});
  $("fullscreen").addEventListener("click",async()=>{try{if(!document.fullscreenElement)await document.documentElement.requestFullscreen();else await document.exitFullscreen();}catch(_){$("receivedMessage").textContent="Fullscreen is unavailable in this browser.";}});
  tick();state.clockTimer=setInterval(tick,1000);start();
  window.addEventListener("beforeunload",()=>{if(state.frameTimer)clearInterval(state.frameTimer);if(state.clockTimer)clearInterval(state.clockTimer);resetIncoming();clearDisplay();state.pc?.close();});
})();
