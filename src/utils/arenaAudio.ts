let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!audioCtx) {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    try {
      audioCtx = new Ctor();
    } catch {
      return null;
    }
  }
  if (audioCtx.state === "suspended") {
    void audioCtx.resume().catch(() => undefined);
  }
  return audioCtx;
}

export function playArenaSound(
  kind: "move" | "capture" | "check" | "win" | "notify",
  enabled: boolean
): void {
  if (!enabled) return;
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  const tone = (freq: number, start: number, dur: number, gainPeak: number, type: OscillatorType = "sine") => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(gainPeak, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + dur + 0.02);
  };

  if (kind === "move") {
    tone(320, now, 0.07, 0.08, "triangle");
  } else if (kind === "capture") {
    tone(190, now, 0.09, 0.12, "triangle");
    tone(120, now + 0.03, 0.08, 0.08, "sine");
  } else if (kind === "check") {
    tone(520, now, 0.1, 0.08, "sine");
    tone(660, now + 0.09, 0.12, 0.07, "sine");
  } else if (kind === "win") {
    tone(440, now, 0.14, 0.08, "triangle");
    tone(554, now + 0.11, 0.14, 0.08, "triangle");
    tone(659, now + 0.22, 0.26, 0.09, "triangle");
  } else if (kind === "notify") {
    tone(600, now, 0.08, 0.04, "sine");
    tone(780, now + 0.07, 0.09, 0.035, "sine");
  }
}
