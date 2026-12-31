// Speech to text. Uses AssemblyAI when the server has a key, otherwise the
// browser's own speech recognition.
import { useRef, useState } from "react";

const WORKLET = `registerProcessor("pcm",class extends AudioWorkletProcessor{constructor(){super();this.b=[]}process(i){const c=i[0][0];if(c){for(const x of c)this.b.push(Math.max(-1,Math.min(1,x))*32767);if(this.b.length>=1600){this.port.postMessage(new Int16Array(this.b).buffer);this.b=[]}}return true}})`;
type Rec = { lang: string; interimResults: boolean; start(): void; stop(): void; onresult: (e: any) => void; onerror: (e: any) => void; onend: () => void };
const Browser = (): (new () => Rec) | undefined => (window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition;

export function useVoice(assembly: boolean, token: () => Promise<string | null>, done: (text: string) => void) {
  const [on, setOn] = useState(false), [heard, setHeard] = useState(""), [error, setError] = useState(""), stopper = useRef<(() => void) | null>(null);
  const supported = assembly || !!Browser();
  const stop = () => stopper.current?.();
  const fail = (m: string) => { setError(m); setOn(false); setHeard(""); stopper.current = null; };

  function browser() {
    const R = Browser();
    if (!R) return fail("Voice isn't available in this browser. You can type instead.");
    const r = new R(); let text = "", failed = false;
    r.lang = "en-US"; r.interimResults = true;
    r.onresult = (e) => { text = [...e.results].map((x: any) => x[0].transcript).join(" "); setHeard(text); };
    r.onerror = (e) => { failed = true; fail(e.error === "no-speech" ? "I didn't hear anything. Try again, or type." : e.error === "not-allowed" ? "The microphone is blocked. Allow it in your browser's address bar, or type." : e.error === "audio-capture" ? "I can't find a microphone. You can type instead." : "Voice isn't available here. You can type instead."); };
    r.onend = () => { clearTimeout(quiet); if (failed) return; setOn(false); setHeard(""); stopper.current = null; if (text.trim()) done(text); };
    // Some browsers never answer at all, so stop listening after a while.
    const quiet = window.setTimeout(() => { if (failed || text) return; failed = true; try { r.stop(); } catch { /* already stopped */ } fail("I didn't hear anything. Try again, or type."); }, 12_000);
    stopper.current = () => r.stop();
    try { r.start(); setOn(true); } catch { clearTimeout(quiet); failed = true; fail("Voice isn't available here. You can type instead."); }
  }

  async function assemblyai() {
    let mic: MediaStream | undefined, ws: WebSocket | undefined, text = "", over = false, ending = false, quiet = 0;
    // Made during the press itself, because iPhones keep a later one silent.
    const audio = new AudioContext({ sampleRate: 16000 }), early: ArrayBuffer[] = [];
    const close = (send: boolean, why = "") => {
      if (over) return; over = true; clearTimeout(quiet);
      if (ws?.readyState === 1) ws.send(JSON.stringify({ type: "Terminate" }));
      ws?.close(); mic?.getTracks().forEach((t) => t.stop()); void audio.close();
      stopper.current = null; setOn(false); setHeard("");
      if (send && text.trim()) done(text); else if (why) setError(why);
    };
    const wait = () => { clearTimeout(quiet); quiet = window.setTimeout(() => close(true, "I didn't hear anything. Try again, or type."), 9000); };
    // Stopping sends off what was just said and gives the answer a moment to arrive, so the last words aren't lost.
    const finish = () => { if (ws?.readyState === 1) ws.send(JSON.stringify({ type: "ForceEndpoint" })); };
    stopper.current = () => {
      if (ending || !mic) return close(true);
      ending = true; mic.getTracks().forEach((t) => t.stop()); clearTimeout(quiet);
      quiet = window.setTimeout(() => close(true, "I didn't hear anything. Try again, or type."), ws?.readyState === 1 ? 1500 : 3500);
      finish();
    };
    setOn(true);
    try {
      void audio.resume();
      mic = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } });
      if (over) return mic.getTracks().forEach((x) => x.stop());
      const url = URL.createObjectURL(new Blob([WORKLET], { type: "text/javascript" }));
      await audio.audioWorklet.addModule(url); URL.revokeObjectURL(url);
      if (over || ending) return close(true); // Stopped before anything was recorded.
      // Keep what is said while the connection opens, so the first words aren't lost.
      const node = new AudioWorkletNode(audio, "pcm");
      node.port.onmessage = (e) => { if (ws?.readyState === 1) ws.send(e.data); else if (early.length < 100) early.push(e.data); };
      audio.createMediaStreamSource(mic).connect(node); wait();
    } catch (e) {
      const no = (e as Error)?.name;
      return close(false, no === "NotAllowedError" ? "The microphone is blocked. Allow it in your browser's address bar, or type." : no === "NotFoundError" ? "I can't find a microphone. You can type instead." : "I couldn't use the microphone. You can type instead.");
    }
    const t = await token().catch(() => null);
    if (over) return;
    if (!t) { close(false); return Browser() && !ending ? browser() : fail("Voice is busy. You can type instead."); }
    ws = new WebSocket("wss://streaming.assemblyai.com/v3/ws?" + new URLSearchParams({ sample_rate: "16000", speech_model: "assemblyai-stt-3-7-realtime-agent", token: t }));
    ws.onopen = () => { for (const b of early.splice(0)) ws!.send(b); if (ending) finish(); };
    ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.type === "Turn" && m.transcript) { text = m.transcript; setHeard(text); if (!ending) wait(); if (m.end_of_turn) close(true); } };
    ws.onerror = () => close(true, "Lost the voice connection. Try again, or type.");
    ws.onclose = () => close(true, "Lost the voice connection. Try again, or type.");
  }
  return { supported, on, heard, error, stop, start: () => { setError(""); setHeard(""); if (assembly) void assemblyai(); else browser(); } };
}
export function speak(text: string) {
  try { speechSynthesis.cancel(); speechSynthesis.speak(new SpeechSynthesisUtterance(text.replace(/\b(\d)(\d)(\d)(\d)\b/g, "$1 $2 $3 $4"))); } catch { /* no voices here */ }
}
