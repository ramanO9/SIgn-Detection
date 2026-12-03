import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, CameraOff, Copy, Trash2, Volume2 } from "lucide-react";
import { Card, Dot, Page } from "../components/Ui";
import { useRecognizer } from "../hooks/useRecognizer";
import { gestureLabel, gestureSpeechById, gestureSpeechText } from "../gestures";
import type { Settings } from "../types";
const CONNECTIONS = [[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[0,17]];

let cachedVoice: SpeechSynthesisVoice | null = null;
let speakTimer: number | undefined;

function pickLocalVoice(): SpeechSynthesisVoice | null {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;
  return (
    voices.find((v) => v.localService && v.lang.toLowerCase().startsWith("en")) ??
    voices.find((v) => v.localService) ??
    voices.find((v) => v.lang.toLowerCase().startsWith("en")) ??
    voices[0]
  );
}

function speakText(phrase: string) {
  if (!phrase || typeof window === "undefined" || !("speechSynthesis" in window)) return;
  const synth = window.speechSynthesis;
  window.clearTimeout(speakTimer);
  const startSpeech = () => {
    const u = new SpeechSynthesisUtterance(phrase);
    const voice = cachedVoice ?? (cachedVoice = pickLocalVoice());
    if (voice) u.voice = voice;
    u.lang = voice?.lang || "en-US";
    u.rate = 1.05;
    synth.speak(u);
  };
  if (synth.speaking || synth.pending) {
    synth.cancel();
    // Defer slightly after cancel() so Chromium does not stall or drop the next utterance.
    speakTimer = window.setTimeout(startSpeech, 25);
  } else {
    startSpeech();
  }
}

export default function Live() {
  const [settings, setSettings] = useState<Settings>({ threshold: 0.7, stableFrames: 2 });
  const [autoSpeak, setAutoSpeak] = useState(true);
  const autoSpeakRef = useRef(autoSpeak);
  autoSpeakRef.current = autoSpeak;
  const onAccept = useCallback((labelId: string) => {
    if (autoSpeakRef.current) speakText(gestureSpeechById(labelId));
  }, []);
  const { videoRef, conn, cameraOn, error, result, text, setText, start, stop } = useRecognizer(settings, onAccept);
  const canvas = useRef<HTMLCanvasElement>(null);
  const hand = !!result?.hand;

  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const synth = window.speechSynthesis;
    const refreshVoice = () => { cachedVoice = pickLocalVoice(); };
    refreshVoice();
    synth.addEventListener?.("voiceschanged", refreshVoice);
    return () => {
      window.clearTimeout(speakTimer);
      synth.removeEventListener?.("voiceschanged", refreshVoice);
      synth.cancel();
    };
  }, []);
  useEffect(() => { // overlay is drawn in the mirrored coordinate space returned by the backend; video is CSS-mirrored to match
    const c = canvas.current; if (!c) return;
    const ctx = c.getContext("2d")!; c.width = 640; c.height = 480; ctx.clearRect(0, 0, 640, 480);
    if (!result?.hand || !result.landmarks || !result.box) return;
    const [x0, y0, x1, y1] = result.box;
    ctx.strokeStyle = "#7c5cff"; ctx.lineWidth = 2; ctx.strokeRect(x0 * 640, y0 * 480, (x1 - x0) * 640, (y1 - y0) * 480);
    ctx.strokeStyle = "#38bdf8"; ctx.beginPath();
    CONNECTIONS.forEach(([a, b]) => { ctx.moveTo(result.landmarks![a][0] * 640, result.landmarks![a][1] * 480); ctx.lineTo(result.landmarks![b][0] * 640, result.landmarks![b][1] * 480); });
    ctx.stroke(); ctx.fillStyle = "#fff";
    result.landmarks.forEach(([x, y]) => { ctx.beginPath(); ctx.arc(x * 640, y * 480, 3, 0, 7); ctx.fill(); });
  }, [result]);
  const joined = text.join(" ");
  const spoken = text.map(gestureSpeechText).join(" ");
  const status = conn === "connecting" ? "Connecting…" : conn === "error" ? "Error" : !cameraOn ? "Camera off" : !hand ? "No hand detected" : (result?.confidence ?? 0) < settings.threshold ? "Low confidence" : "Recognizing";
  return (
    <Page title="Live Recognition" sub="Single-hand static gestures. This is not sentence-level sign language translation.">
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-black/50">
            <video ref={videoRef} muted playsInline className="h-full w-full -scale-x-100 object-cover" />
            <canvas ref={canvas} className="absolute inset-0 h-full w-full" />
            {!cameraOn && <div className="absolute inset-0 grid place-items-center text-slate-400">Camera is off</div>}
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button className="btn-primary" onClick={start} disabled={cameraOn || conn === "connecting"}><Camera size={16} />Start Camera</button>
            <button className="btn-ghost" onClick={stop} disabled={!cameraOn}><CameraOff size={16} />Stop Camera</button>
            <span className="flex items-center gap-2 text-sm"><Dot ok={cameraOn} />Camera</span>
            <span className="flex items-center gap-2 text-sm"><Dot ok={conn === "connected"} />Backend</span>
            <span className="flex items-center gap-2 text-sm"><Dot ok={hand} />Hand</span>
          </div>
          {error && <p role="alert" className="mt-3 rounded-lg bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}
        </Card>
        <div className="space-y-6">
          <Card>
            <div className="text-sm text-slate-400">Current gesture</div>
            <div className="mt-1 text-xl font-semibold">{hand && result?.label ? gestureLabel(result.label) : "—"}</div>
            <div className="mt-1 text-sm text-slate-400">Model confidence: {hand && result?.confidence !== undefined ? `${(result.confidence * 100).toFixed(1)}%` : "—"}</div>
            <div className="mt-1 text-sm">Status: {status}</div>
            <div className="mt-4 space-y-2">{result?.top?.map((p) => (
              <div key={p.label}><div className="flex justify-between gap-3 text-xs"><span>{gestureLabel(p.label)}</span><span className="shrink-0">{(p.confidence * 100).toFixed(0)}%</span></div>
                <div className="h-1.5 rounded bg-white/10"><div className="h-full rounded bg-gradient-to-r from-brand to-brand-blue" style={{ width: `${p.confidence * 100}%` }} /></div></div>))}</div>
          </Card>
          <Card className="space-y-3 text-sm">
            <label className="block">Confidence threshold: {Math.round(settings.threshold * 100)}%
              <input type="range" min={0.3} max={0.99} step={0.01} value={settings.threshold} className="w-full accent-brand" onChange={(e) => setSettings({ ...settings, threshold: +e.target.value })} /></label>
            <label className="block">Stable frames required: {settings.stableFrames}
              <input type="range" min={1} max={12} value={settings.stableFrames} className="w-full accent-brand" onChange={(e) => setSettings({ ...settings, stableFrames: +e.target.value })} /></label>
            <label className="flex cursor-pointer items-center justify-between gap-2 pt-1">
              <span>Auto-speak detected signs</span>
              <input type="checkbox" checked={autoSpeak} className="h-4 w-4 accent-brand" onChange={(e) => setAutoSpeak(e.target.checked)} />
            </label>
          </Card>
        </div>
      </div>
      <Card>
        <div className="mb-2 flex items-center justify-between"><h2 className="font-medium">Recognized text</h2>
          <div className="flex gap-2">
            <button className="btn-ghost" onClick={() => navigator.clipboard?.writeText(joined)} disabled={!joined}><Copy size={14} />Copy</button>
            <button className="btn-ghost" onClick={() => speakText(spoken)} disabled={!joined}><Volume2 size={14} />Speak</button>
            <button className="btn-ghost" onClick={() => setText([])} disabled={!joined}><Trash2 size={14} />Clear</button></div></div>
        <p className="min-h-[3rem] rounded-xl bg-black/30 p-3">{joined || <span className="text-slate-500">Recognized gestures appear here once stable and above the threshold.</span>}</p>
      </Card>
    </Page>);
}
