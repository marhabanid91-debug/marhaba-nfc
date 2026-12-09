/** صوت + هزاز للتنبيهات (والتطبيق مفتوح) */
let ctx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  try {
    const AC = window.AudioContext || (window as any).webkitAudioContext;
    if (!AC) return null;
    if (!ctx) ctx = new AC();
    return ctx;
  } catch { return null; }
}

/** المتصفح يمنع الصوت قبل أول لمسة: نفتحه عند أول ضغطة */
export function unlockAlertSound() {
  const unlock = () => {
    const c = getCtx();
    if (c && c.state === "suspended") void c.resume();
    window.removeEventListener("pointerdown", unlock);
    window.removeEventListener("keydown", unlock);
  };
  window.addEventListener("pointerdown", unlock);
  window.addEventListener("keydown", unlock);
}

function beep(c: AudioContext, start: number, freq: number, dur: number, vol: number) {
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = "sine";
  o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(vol, start + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  o.connect(g); g.connect(c.destination);
  o.start(start); o.stop(start + dur + 0.05);
}

/** kind: lost = قوي ومتكرر، found = متوسط، scan = خفيف */
export function playAlert(kind: "scan" | "found" | "lost") {
  try {
    navigator.vibrate?.(
      kind === "lost" ? [500, 200, 500, 200, 500, 200, 500]
      : kind === "found" ? [400, 150, 400]
      : [200]
    );
  } catch {}
  const c = getCtx();
  if (!c) return;
  if (c.state === "suspended") void c.resume();
  const t = c.currentTime;
  if (kind === "lost") {
    for (let i = 0; i < 4; i++) { beep(c, t + i * 0.5, 880, 0.22, 0.6); beep(c, t + i * 0.5 + 0.25, 660, 0.22, 0.6); }
  } else if (kind === "found") {
    beep(c, t, 784, 0.2, 0.4); beep(c, t + 0.25, 988, 0.3, 0.4);
  } else {
    beep(c, t, 740, 0.18, 0.25);
  }
}
