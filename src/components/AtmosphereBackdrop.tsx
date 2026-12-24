import { useEffect, useRef } from "react";
import type { AtmosphereSceneId, DailyAtmosphere } from "../utils/atmosphere";

interface AtmosphereBackdropProps {
  atmosphere: DailyAtmosphere;
  intensity?: "full" | "subtle";
  className?: string;
}

interface StarParticle {
  x: number;
  y: number;
  z: number;
  r: number;
  speed: number;
  phase: number;
  hueOff: number;
  drift: number;
}

interface MeteorParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  len: number;
  life: number;
  maxLife: number;
  hue: number;
  size: number;
}

interface BurstParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
  gravity: number;
}

interface FloatingItem {
  x: number;
  y: number;
  vy: number;
  vx: number;
  size: number;
  rot: number;
  vRot: number;
  phase: number;
  hue: number;
  kind: number;
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "").trim();
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean.padEnd(6, "0").slice(0, 6);
  const num = parseInt(full, 16);
  if (!Number.isFinite(num)) return [56, 189, 248];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      default:
        h = (rn - gn) / d + 4;
        break;
    }
    h *= 60;
  }
  return [h, s * 100, l * 100];
}

function hsl(h: number, s: number, l: number, a = 1): string {
  const norm = ((h % 360) + 360) % 360;
  return `hsla(${norm.toFixed(1)}, ${Math.max(0, Math.min(100, s)).toFixed(0)}%, ${Math.max(
    0,
    Math.min(100, l)
  ).toFixed(0)}%, ${a})`;
}

export function AtmosphereBackdrop({
  atmosphere,
  intensity = "full",
  className = "",
}: AtmosphereBackdropProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const scene: AtmosphereSceneId = atmosphere.sceneId;
    const rand = seededRand(atmosphere.dailySeed ^ scene.length * 2654435761);
    const [pR, pG, pB] = hexToRgb(atmosphere.palette.primary);
    const [sR, sG, sB] = hexToRgb(atmosphere.palette.secondary);
    const [aR, aG, aB] = hexToRgb(atmosphere.palette.accent);
    const [pHueRaw] = rgbToHsl(pR, pG, pB);
    const [sHueRaw] = rgbToHsl(sR, sG, sB);
    const [aHueRaw] = rgbToHsl(aR, aG, aB);

    // Subtle daily hue shift keeps every single calendar day visually unique
    const shift = atmosphere.sceneCategory === "holiday" ? atmosphere.hueShift * 0.08 : atmosphere.hueShift * 0.35;
    const baseHue = pHueRaw + shift;
    const secHue = sHueRaw + shift * 0.9;
    const accHue = aHueRaw + shift * 0.5;
    const speedMul = atmosphere.speedFactor;
    const angleRad = (atmosphere.angleDeg * Math.PI) / 180;

    let width = 1;
    let height = 1;
    let dpr = 1;

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      width = Math.max(1, window.innerWidth);
      height = Math.max(1, window.innerHeight);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const starCount = intensity === "full" ? 150 : 75;
    const stars: StarParticle[] = Array.from({ length: starCount }, () => ({
      x: rand(),
      y: rand(),
      z: 0.15 + rand() * 0.85,
      r: 0.6 + rand() * 2.1,
      speed: 0.04 + rand() * 0.16,
      phase: rand() * Math.PI * 2,
      hueOff: (rand() - 0.5) * 70,
      drift: (rand() - 0.5) * 0.03,
    }));

    const meteors: MeteorParticle[] = [];
    const bursts: BurstParticle[] = [];
    const floaters: FloatingItem[] = Array.from({ length: intensity === "full" ? 68 : 34 }, () => ({
      x: rand(),
      y: rand(),
      vy: 0.015 + rand() * 0.055,
      vx: (rand() - 0.5) * 0.02,
      size: 2 + rand() * 7.5,
      rot: rand() * Math.PI * 2,
      vRot: (rand() - 0.5) * 1.6,
      phase: rand() * Math.PI * 2,
      hue: rand() > 0.5 ? baseHue + (rand() - 0.5) * 35 : secHue + (rand() - 0.5) * 35,
      kind: Math.floor(rand() * 4),
    }));

    const matrixCols = Math.max(14, Math.floor(width / 28));
    const matrixDrops = Array.from({ length: matrixCols }, () => rand() * 60);
    const glyphPool = "01CINEROVA✦◈⟡∑∏∆";

    const spawnMeteor = () => {
      const ang = (scene === "meteor_shower" ? 0.58 : 0.48) + (rand() - 0.5) * 0.25 + angleRad * 0.15;
      const spd = (320 + rand() * 380) * speedMul;
      meteors.push({
        x: rand() * width * 1.15 - width * 0.1,
        y: -40 - rand() * height * 0.25,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        len: 70 + rand() * 140,
        life: 0,
        maxLife: 0.9 + rand() * 1.3,
        hue: rand() > 0.35 ? accHue : baseHue + rand() * 40,
        size: 1.2 + rand() * 2.1,
      });
    };

    const spawnFirework = (paletteOverride?: string[]) => {
      const fx = width * (0.14 + rand() * 0.72);
      const fy = height * (0.12 + rand() * 0.42);
      const colors = paletteOverride ?? [
        hsl(baseHue, 90, 65),
        hsl(secHue, 92, 66),
        hsl(accHue, 96, 70),
        "#FFFFFF",
      ];
      const primaryColor = colors[Math.floor(rand() * colors.length)];
      const secondaryColor = colors[Math.floor(rand() * colors.length)];
      const count = 26 + Math.floor(rand() * 20);
      for (let i = 0; i < count; i += 1) {
        const a = (Math.PI * 2 * i) / count + (rand() - 0.5) * 0.15;
        const spd = 45 + rand() * 165;
        bursts.push({
          x: fx,
          y: fy,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          life: 0,
          maxLife: 1.1 + rand() * 0.9,
          color: i % 3 === 0 ? secondaryColor : primaryColor,
          size: 1.4 + rand() * 2.2,
          gravity: 52 + rand() * 26,
        });
      }
    };

    // Seed initial live motion immediately so first frame already looks rich
    if (scene === "meteor_shower" || scene === "comet_tail" || scene === "prism_rain") {
      for (let i = 0; i < 6; i += 1) spawnMeteor();
    }
    if (scene === "new_year_gala" || scene === "independence_fireworks" || scene === "supernova_bloom") {
      spawnFirework(
        scene === "independence_fireworks"
          ? ["#00A3E0", "#1EB53A", "#FFFFFF", "#F87171"]
          : scene === "new_year_gala"
            ? ["#FBBF24", "#EF4444", "#10B981", "#FFFFFF", "#38BDF8"]
            : undefined
      );
    }

    let rafId = 0;
    let lastTs = performance.now();
    let elapsed = 0;
    let meteorTimer = 0;
    let fireworkTimer = 0;

    const drawStarfield = (t: number, alphaMul = 0.85, driftSpeed = 0) => {
      for (const s of stars) {
        const sx = (((s.x + driftSpeed * t * s.z) % 1) + 1) % 1;
        const sy = (((s.y + s.drift * t) % 1) + 1) % 1;
        const twinkle = 0.35 + 0.65 * Math.sin(t * (1.2 + s.speed * 7) + s.phase);
        ctx.fillStyle = hsl(baseHue + s.hueOff, 65, 84, twinkle * alphaMul * s.z);
        ctx.beginPath();
        ctx.arc(sx * width, sy * height, s.r * s.z, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const drawRadialGlow = (
      cx: number,
      cy: number,
      radius: number,
      colorInner: string,
      colorMid: string,
      colorOuter = "rgba(0,0,0,0)"
    ) => {
      const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
      grad.addColorStop(0, colorInner);
      grad.addColorStop(0.45, colorMid);
      grad.addColorStop(1, colorOuter);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fill();
    };

    const updateAndDrawMeteors = (dt: number) => {
      for (let i = meteors.length - 1; i >= 0; i -= 1) {
        const m = meteors[i];
        m.life += dt;
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        if (m.life >= m.maxLife || m.x > width + 220 || m.y > height + 220) {
          meteors.splice(i, 1);
          continue;
        }
        const progress = m.life / m.maxLife;
        const alpha = progress < 0.15 ? progress / 0.15 : 1 - (progress - 0.15) / 0.85;
        const mag = Math.hypot(m.vx, m.vy) || 1;
        const tx = m.x - (m.vx / mag) * m.len;
        const ty = m.y - (m.vy / mag) * m.len;
        const grad = ctx.createLinearGradient(m.x, m.y, tx, ty);
        grad.addColorStop(0, hsl(m.hue, 100, 92, alpha));
        grad.addColorStop(0.3, hsl(m.hue, 92, 62, alpha * 0.72));
        grad.addColorStop(1, hsl(secHue, 90, 50, 0));
        ctx.strokeStyle = grad;
        ctx.lineWidth = m.size;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(m.x, m.y);
        ctx.lineTo(tx, ty);
        ctx.stroke();

        ctx.fillStyle = hsl(m.hue, 100, 95, alpha);
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.size * 1.15, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const updateAndDrawBursts = (dt: number) => {
      for (let i = bursts.length - 1; i >= 0; i -= 1) {
        const p = bursts[i];
        p.life += dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += p.gravity * dt;
        p.vx *= 0.985;
        if (p.life >= p.maxLife) {
          bursts.splice(i, 1);
          continue;
        }
        const alpha = 1 - p.life / p.maxLife;
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (0.5 + alpha * 0.6), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    const drawBlackHole = (t: number, cx: number, cy: number) => {
      const minDim = Math.min(width, height);
      const holeR = minDim * 0.115;

      // Ambient lensing halo
      drawRadialGlow(
        cx,
        cy,
        holeR * 4.4,
        hsl(accHue, 95, 62, 0.2),
        hsl(baseHue, 90, 48, 0.14)
      );

      // Orbiting hot matter particles
      for (let i = 0; i < stars.length; i += 1) {
        const s = stars[i];
        const orbit = holeR * (1.28 + s.z * 2.9);
        const ang = s.phase + (t * speedMul * 0.72) / (0.6 + s.z * 1.5);
        const tilt = 0.28;
        const px = cx + Math.cos(ang) * orbit;
        const py = cy + Math.sin(ang) * orbit * tilt;
        const depth = Math.sin(ang);
        ctx.fillStyle = hsl(32 + s.hueOff * 0.4, 96, 62 + depth * 18, 0.28 + (depth + 1) * 0.28);
        ctx.beginPath();
        ctx.arc(px, py, s.r * (0.7 + (depth + 1) * 0.3), 0, Math.PI * 2);
        ctx.fill();
      }

      // Accretion disk back arc (gravitational warp)
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-0.18 + Math.sin(t * 0.2) * 0.03);
      for (let k = 0; k < 4; k += 1) {
        ctx.strokeStyle = hsl(28 + k * 14, 96, 62 + k * 6, 0.26 - k * 0.04);
        ctx.lineWidth = 10 - k * 2;
        ctx.beginPath();
        ctx.ellipse(0, 0, holeR * (1.65 + k * 0.34), holeR * (0.36 + k * 0.06), 0, Math.PI, Math.PI * 2);
        ctx.stroke();
      }

      // Photon sphere vertical warp halo
      ctx.strokeStyle = hsl(38, 100, 78, 0.55);
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, 0, holeR * 1.12, 0, Math.PI * 2);
      ctx.stroke();

      // Event horizon void
      ctx.fillStyle = "#010204";
      ctx.beginPath();
      ctx.arc(0, 0, holeR, 0, Math.PI * 2);
      ctx.fill();

      // Accretion disk front glowing arc
      for (let k = 0; k < 4; k += 1) {
        ctx.strokeStyle = hsl(24 + k * 12, 98, 65 + k * 5, 0.45 - k * 0.07);
        ctx.lineWidth = 12 - k * 2.2;
        ctx.beginPath();
        ctx.ellipse(0, 0, holeR * (1.65 + k * 0.34), holeR * (0.36 + k * 0.06), 0, 0, Math.PI);
        ctx.stroke();
      }
      ctx.restore();
    };

    const drawAurora = (t: number) => {
      for (let band = 0; band < 4; band += 1) {
        const yBase = height * (0.2 + band * 0.12);
        const h = baseHue + band * 34;
        const grad = ctx.createLinearGradient(0, yBase - 120, 0, yBase + 160);
        grad.addColorStop(0, hsl(h, 90, 60, 0));
        grad.addColorStop(0.5, hsl(h, 92, 58, 0.19));
        grad.addColorStop(1, hsl(secHue + band * 20, 88, 55, 0));
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(0, height);
        for (let x = 0; x <= width; x += 28) {
          const wave =
            Math.sin(x * 0.004 + t * (0.45 + band * 0.12) + band) * 58 +
            Math.cos(x * 0.009 - t * 0.35 + band * 2) * 26;
          ctx.lineTo(x, yBase + wave);
        }
        ctx.lineTo(width, yBase + 220);
        ctx.lineTo(0, yBase + 220);
        ctx.closePath();
        ctx.fill();
      }
    };

    const drawWormhole = (t: number, cx: number, cy: number) => {
      const rings = 22;
      const maxR = Math.hypot(width, height) * 0.65;
      for (let i = 0; i < rings; i += 1) {
        const p = ((i / rings) + t * 0.24 * speedMul) % 1;
        const r = Math.pow(p, 2.2) * maxR;
        const alpha = p < 0.15 ? p / 0.15 : 1 - (p - 0.15) * 0.72;
        ctx.strokeStyle = hsl(baseHue + i * 11 + t * 25, 92, 64, alpha * 0.38);
        ctx.lineWidth = 1.2 + p * 3.8;
        ctx.beginPath();
        ctx.ellipse(
          cx + Math.sin(t * 0.7 + i * 0.3) * 22 * (1 - p),
          cy + Math.cos(t * 0.6 + i * 0.3) * 14 * (1 - p),
          r,
          r * 0.72,
          angleRad * 0.15,
          0,
          Math.PI * 2
        );
        ctx.stroke();
      }
      drawRadialGlow(cx, cy, 120, hsl(accHue, 100, 82, 0.32), hsl(baseHue, 90, 56, 0.12));
    };

    const drawSpiralGalaxy = (t: number, cx: number, cy: number) => {
      const maxR = Math.min(width, height) * 0.48;
      drawRadialGlow(cx, cy, maxR * 0.9, hsl(accHue, 92, 74, 0.28), hsl(baseHue, 85, 50, 0.14));
      const arms = 4;
      for (let i = 0; i < stars.length; i += 1) {
        const s = stars[i];
        const arm = i % arms;
        const dist = Math.pow(s.z, 0.8) * maxR;
        const swirl = dist * 0.013 + (arm * Math.PI * 2) / arms + t * 0.18 * speedMul;
        const px = cx + Math.cos(swirl) * dist * 1.15;
        const py = cy + Math.sin(swirl) * dist * 0.62;
        ctx.fillStyle = hsl(baseHue + (dist / maxR) * 75 + s.hueOff * 0.3, 90, 74, 0.45 + 0.35 * (1 - s.z));
        ctx.beginPath();
        ctx.arc(px, py, s.r * 1.15, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const drawEclipse = (t: number, cx: number, cy: number, mystic = false) => {
      const r = Math.min(width, height) * 0.155;
      const coronaHue = mystic ? 26 : accHue;
      const ringHue = mystic ? 285 : baseHue;
      drawRadialGlow(cx, cy, r * 3.4, hsl(coronaHue, 98, 62, 0.34), hsl(ringHue, 86, 48, 0.14));
      // Diamond flare
      const flareAng = t * 0.22;
      const fx = cx + Math.cos(flareAng) * r * 1.02;
      const fy = cy + Math.sin(flareAng) * r * 1.02;
      drawRadialGlow(fx, fy, r * 0.9, "rgba(255,255,255,0.75)", hsl(coronaHue, 100, 68, 0.28));
      // Dark moon disk
      ctx.fillStyle = "#03040A";
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = hsl(coronaHue, 100, 74, 0.72);
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 1.01, 0, Math.PI * 2);
      ctx.stroke();
    };

    const drawCrystalRings = (t: number, cx: number, cy: number) => {
      const r = Math.min(width, height) * 0.14;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-0.28);
      for (let i = 0; i < 6; i += 1) {
        ctx.strokeStyle = hsl(baseHue + i * 16, 82, 68, 0.24 - i * 0.025);
        ctx.lineWidth = 6 - i * 0.7;
        ctx.beginPath();
        ctx.ellipse(0, 0, r * (1.55 + i * 0.26), r * (0.34 + i * 0.05), 0, Math.PI, Math.PI * 2);
        ctx.stroke();
      }
      drawRadialGlow(0, 0, r * 1.4, hsl(baseHue, 65, 58, 0.52), hsl(secHue, 70, 32, 0.35));
      ctx.fillStyle = "#0B1120";
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.88, 0, Math.PI * 2);
      ctx.fill();
      for (let i = 0; i < 6; i += 1) {
        ctx.strokeStyle = hsl(accHue + i * 14, 92, 74, 0.42 - i * 0.04);
        ctx.lineWidth = 6.5 - i * 0.7;
        ctx.beginPath();
        ctx.ellipse(0, 0, r * (1.55 + i * 0.26), r * (0.34 + i * 0.05), 0, 0, Math.PI);
        ctx.stroke();
      }
      ctx.restore();
      const moonAng = t * 0.55;
      ctx.fillStyle = hsl(accHue, 90, 88, 0.85);
      ctx.beginPath();
      ctx.arc(cx + Math.cos(moonAng) * r * 2.5, cy + Math.sin(moonAng) * r * 0.9, 5, 0, Math.PI * 2);
      ctx.fill();
    };

    const drawPulsar = (t: number, cx: number, cy: number) => {
      const beamAng = t * 0.65 * speedMul;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(beamAng);
      for (const dir of [-1, 1]) {
        const len = Math.max(width, height) * 0.72;
        const grad = ctx.createLinearGradient(0, 0, dir * len, 0);
        grad.addColorStop(0, hsl(accHue, 100, 85, 0.55));
        grad.addColorStop(0.45, hsl(baseHue, 95, 62, 0.22));
        grad.addColorStop(1, hsl(secHue, 90, 50, 0));
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(0, -4);
        ctx.lineTo(dir * len, -68);
        ctx.lineTo(dir * len, 68);
        ctx.lineTo(0, 4);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      const pulseR = 52 + Math.sin(t * 3.8) * 14;
      drawRadialGlow(cx, cy, pulseR * 3, "rgba(255,255,255,0.65)", hsl(baseHue, 96, 65, 0.3));
    };

    const drawConstellations = (t: number) => {
      const pts = stars.slice(0, 46).map((s) => ({
        x: (((s.x + Math.sin(t * 0.1 + s.phase) * 0.015) % 1) + 1) % 1 * width,
        y: (((s.y + Math.cos(t * 0.09 + s.phase) * 0.015) % 1) + 1) % 1 * height,
      }));
      ctx.strokeStyle = hsl(baseHue, 75, 76, 0.18);
      ctx.lineWidth = 1;
      for (let i = 0; i < pts.length; i += 1) {
        for (let j = i + 1; j < pts.length; j += 1) {
          const d = Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y);
          if (d < 150) {
            ctx.globalAlpha = (1 - d / 150) * 0.55;
            ctx.beginPath();
            ctx.moveTo(pts[i].x, pts[i].y);
            ctx.lineTo(pts[j].x, pts[j].y);
            ctx.stroke();
          }
        }
      }
      ctx.globalAlpha = 1;
    };

    const drawFrame = (dt: number) => {
      elapsed += dt;
      const t = elapsed;
      const cx = width * 0.56;
      const cy = height * 0.42;

      ctx.clearRect(0, 0, width, height);

      // Deep cinematic background wash
      const bgGrad = ctx.createRadialGradient(cx, cy, 40, cx, cy, Math.max(width, height) * 0.85);
      bgGrad.addColorStop(0, hsl(baseHue, 58, 12, 0.85));
      bgGrad.addColorStop(0.55, hsl(secHue, 44, 6, 0.94));
      bgGrad.addColorStop(1, atmosphere.palette.bg);
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      // Subtle atmospheric opacity scaling for main admin panel vs full /maxfiy & /arena
      if (intensity === "subtle") {
        ctx.save();
        ctx.globalAlpha = 0.36;
      }

      // Common star backdrop for most scenes
      if (scene !== "cyber_matrix_gold" && scene !== "ocean_biolum") {
        drawStarfield(t, scene === "new_year_gala" ? 0.9 : 0.72, scene === "wormhole_tunnel" ? 0 : 0.004);
      }

      switch (scene) {
        case "black_hole":
          drawBlackHole(t, cx, cy);
          break;

        case "meteor_shower":
        case "comet_tail":
          drawRadialGlow(width * 0.2, height * 0.22, Math.max(width, height) * 0.45, hsl(baseHue, 80, 52, 0.16), hsl(secHue, 70, 42, 0.08));
          meteorTimer += dt;
          if (meteorTimer >= (scene === "meteor_shower" ? 0.22 : 0.55)) {
            meteorTimer = 0;
            spawnMeteor();
          }
          updateAndDrawMeteors(dt);
          break;

        case "nebula_drift":
          for (let i = 0; i < 5; i += 1) {
            const nx = width * (0.2 + 0.18 * i) + Math.sin(t * 0.2 + i) * 70;
            const ny = height * (0.28 + (i % 2) * 0.32) + Math.cos(t * 0.17 + i) * 45;
            drawRadialGlow(nx, ny, Math.min(width, height) * 0.42, hsl(baseHue + i * 42, 86, 56, 0.22), hsl(secHue + i * 28, 78, 42, 0.09));
          }
          break;

        case "wormhole_tunnel":
          drawWormhole(t, width * 0.5, height * 0.46);
          break;

        case "pulsar_beacon":
          drawPulsar(t, cx, cy);
          break;

        case "solar_eclipse":
          drawEclipse(t, cx, cy, false);
          break;

        case "galaxy_spiral":
          drawSpiralGalaxy(t, cx, cy);
          break;

        case "aurora_borealis":
          drawAurora(t);
          break;

        case "star_constellation":
          drawConstellations(t);
          break;

        case "binary_stars": {
          const dist = Math.min(width, height) * 0.14;
          const a = t * 0.65 * speedMul;
          const x1 = cx + Math.cos(a) * dist;
          const y1 = cy + Math.sin(a) * dist * 0.55;
          const x2 = cx - Math.cos(a) * dist;
          const y2 = cy - Math.sin(a) * dist * 0.55;
          drawRadialGlow(x1, y1, 170, hsl(baseHue, 98, 76, 0.45), hsl(baseHue, 92, 56, 0.12));
          drawRadialGlow(x2, y2, 155, hsl(secHue, 98, 74, 0.42), hsl(secHue, 90, 52, 0.12));
          ctx.fillStyle = "#FFFFFF";
          ctx.beginPath();
          ctx.arc(x1, y1, 13, 0, Math.PI * 2);
          ctx.arc(x2, y2, 10, 0, Math.PI * 2);
          ctx.fill();
          break;
        }

        case "supernova_bloom":
          fireworkTimer += dt;
          if (fireworkTimer >= 1.9) {
            fireworkTimer = 0;
            spawnFirework();
          }
          drawRadialGlow(cx, cy, 240 + Math.sin(t * 2) * 35, hsl(accHue, 95, 68, 0.25), hsl(secHue, 90, 52, 0.1));
          updateAndDrawBursts(dt);
          break;

        case "cosmic_jellyfish":
          for (let j = 0; j < 4; j += 1) {
            const jx = width * (0.2 + j * 0.22) + Math.sin(t * 0.4 + j * 1.9) * 36;
            const jy = height * (0.35 + Math.cos(t * 0.35 + j) * 0.16);
            drawRadialGlow(jx, jy, 95, hsl(baseHue + j * 42, 92, 68, 0.32), hsl(secHue + j * 30, 88, 52, 0.08));
            ctx.strokeStyle = hsl(baseHue + j * 42, 94, 72, 0.28);
            ctx.lineWidth = 1.6;
            for (let k = -2; k <= 2; k += 1) {
              ctx.beginPath();
              ctx.moveTo(jx + k * 9, jy + 8);
              ctx.bezierCurveTo(
                jx + k * 14 + Math.sin(t * 2 + k) * 18,
                jy + 68,
                jx + k * 10 - Math.cos(t * 1.8 + k) * 16,
                jy + 125,
                jx + k * 18,
                jy + 170
              );
              ctx.stroke();
            }
          }
          break;

        case "crystal_rings":
          drawCrystalRings(t, cx, cy);
          break;

        case "plasma_storm":
          for (let i = 0; i < 4; i += 1) {
            ctx.strokeStyle = hsl(baseHue + i * 38, 98, 70, 0.26);
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            for (let x = 0; x <= width; x += 24) {
              const y =
                height * (0.2 + i * 0.2) +
                Math.sin(x * 0.01 + t * 2.2 + i * 1.6) * 42 +
                Math.cos(x * 0.025 - t * 3.1 + i) * 18;
              if (x === 0) ctx.moveTo(x, y);
              else ctx.lineTo(x, y);
            }
            ctx.stroke();
          }
          break;

        case "cyber_matrix_gold":
          ctx.font = "600 14px ui-monospace, monospace";
          for (let i = 0; i < matrixDrops.length; i += 1) {
            const x = i * 28 + 10;
            const y = matrixDrops[i] * 22;
            const ch = glyphPool[(Math.floor(t * 6) + i * 3) % glyphPool.length];
            ctx.fillStyle = hsl(44 + (i % 5) * 4, 96, 66, 0.52);
            ctx.fillText(ch, x, y);
            ctx.fillStyle = hsl(38, 90, 52, 0.16);
            ctx.fillText(ch, x, y - 24);
            matrixDrops[i] += dt * (4.5 + (i % 4) * 1.4) * speedMul;
            if (matrixDrops[i] * 22 > height + 40) matrixDrops[i] = -rand() * 20;
          }
          break;

        case "ocean_biolum":
          for (let w = 0; w < 5; w += 1) {
            const y0 = height * (0.35 + w * 0.13);
            ctx.strokeStyle = hsl(178 + w * 12, 92, 62, 0.26 - w * 0.03);
            ctx.lineWidth = 3;
            ctx.beginPath();
            for (let x = 0; x <= width; x += 24) {
              const y = y0 + Math.sin(x * 0.008 + t * (1 + w * 0.2) + w) * 24;
              if (x === 0) ctx.moveTo(x, y);
              else ctx.lineTo(x, y);
            }
            ctx.stroke();
          }
          drawStarfield(t, 0.55, 0.01);
          break;

        case "prism_rain":
          for (let i = 0; i < 6; i += 1) {
            const px = (i / 5) * width;
            const grad = ctx.createLinearGradient(px - 100, 0, px + 140, height);
            grad.addColorStop(0, hsl(baseHue + i * 50, 95, 65, 0));
            grad.addColorStop(0.5, hsl(baseHue + i * 50, 95, 65, 0.14));
            grad.addColorStop(1, hsl(secHue + i * 40, 95, 65, 0));
            ctx.fillStyle = grad;
            ctx.save();
            ctx.translate(px, height * 0.5);
            ctx.rotate(0.26 + Math.sin(t * 0.35 + i) * 0.06);
            ctx.fillRect(-34, -height, 68, height * 2);
            ctx.restore();
          }
          break;

        case "new_year_gala":
          // Warm holiday garland bokeh at top edge
          for (let g = 0; g < 14; g += 1) {
            const gx = ((g + 0.5) / 14) * width;
            const gy = 38 + Math.sin((g / 13) * Math.PI) * 34;
            const pulse = 0.45 + 0.45 * Math.sin(t * 2.8 + g * 0.9);
            const gHue = g % 3 === 0 ? 44 : g % 3 === 1 ? 148 : 352;
            drawRadialGlow(gx, gy, 42, hsl(gHue, 98, 66, pulse * 0.55), hsl(gHue, 95, 58, 0.1));
          }
          // Glowing snowfall
          for (const f of floaters) {
            const fy = (((f.y + t * f.vy * 1.45) % 1) + 1) % 1;
            const fx = (((f.x + Math.sin(t * 0.9 + f.phase) * 0.025) % 1) + 1) % 1;
            ctx.fillStyle = f.kind === 0 ? hsl(46, 98, 76, 0.72) : "rgba(255,255,255,0.72)";
            ctx.beginPath();
            ctx.arc(fx * width, fy * height, f.size * 0.42, 0, Math.PI * 2);
            ctx.fill();
          }
          fireworkTimer += dt;
          if (fireworkTimer >= 2.1) {
            fireworkTimer = 0;
            spawnFirework(["#FBBF24", "#EF4444", "#10B981", "#FFFFFF", "#38BDF8"]);
          }
          updateAndDrawBursts(dt);
          break;

        case "independence_fireworks":
          // Uzbekistan tricolor sweeping sky beams
          drawRadialGlow(width * 0.25, height * 0.25, height * 0.55, "rgba(0,163,224,0.22)", "rgba(0,163,224,0.06)");
          drawRadialGlow(width * 0.75, height * 0.72, height * 0.55, "rgba(30,181,58,0.2)", "rgba(30,181,58,0.05)");
          fireworkTimer += dt;
          if (fireworkTimer >= 1.55) {
            fireworkTimer = 0;
            spawnFirework(["#00A3E0", "#1EB53A", "#FFFFFF", "#EF4444"]);
          }
          updateAndDrawBursts(dt);
          break;

        case "defenders_honor":
          drawAurora(t * 0.75);
          for (let i = 0; i < 4; i += 1) {
            const x = width * (0.2 + i * 0.2);
            const grad = ctx.createLinearGradient(x, height, x + Math.sin(t * 0.5 + i) * 140, 0);
            grad.addColorStop(0, hsl(i % 2 === 0 ? 152 : 42, 92, 56, 0.24));
            grad.addColorStop(1, "rgba(0,0,0,0)");
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.moveTo(x - 16, height);
            ctx.lineTo(x + Math.sin(t * 0.5 + i) * 180 - 90, 0);
            ctx.lineTo(x + Math.sin(t * 0.5 + i) * 180 + 90, 0);
            ctx.lineTo(x + 16, height);
            ctx.closePath();
            ctx.fill();
          }
          break;

        case "navruz_lanterns":
        case "memory_candles":
          for (const f of floaters) {
            const fy = (((1 - f.y - t * f.vy * 0.75) % 1) + 1) % 1;
            const fx = (((f.x + Math.sin(t * 0.7 + f.phase) * 0.03) % 1) + 1) % 1;
            const glowHue = scene === "navruz_lanterns" ? (f.kind === 0 ? 38 : f.kind === 1 ? 142 : 340) : 36;
            drawRadialGlow(fx * width, fy * height, f.size * 5.2, hsl(glowHue, 96, 70, 0.5), hsl(glowHue, 90, 54, 0.1));
            ctx.fillStyle = hsl(glowHue, 98, 86, 0.85);
            ctx.beginPath();
            ctx.arc(fx * width, fy * height, f.size * 0.65, 0, Math.PI * 2);
            ctx.fill();
          }
          break;

        case "valentine_glow":
        case "womens_day_bloom":
        case "teachers_amber":
        case "autumn_maple":
          for (const f of floaters) {
            const fy = (((f.y + t * f.vy * 0.95) % 1) + 1) % 1;
            const fx = (((f.x + Math.sin(t * 0.85 + f.phase) * 0.04) % 1) + 1) % 1;
            const h =
              scene === "valentine_glow"
                ? 338 + (f.kind * 14)
                : scene === "womens_day_bloom"
                  ? 320 + (f.kind * 28)
                  : scene === "teachers_amber"
                    ? 36 + f.kind * 10
                    : 18 + f.kind * 11;
            ctx.save();
            ctx.translate(fx * width, fy * height);
            ctx.rotate(f.rot + t * f.vRot);
            ctx.fillStyle = hsl(h, 88, 66, 0.52);
            ctx.beginPath();
            ctx.ellipse(0, 0, f.size * 1.1, f.size * 0.58, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
          break;

        case "kids_confetti":
          for (const f of floaters) {
            const fy = (((f.y + t * f.vy * 1.4) % 1) + 1) % 1;
            const fx = (((f.x + Math.sin(t * 1.1 + f.phase) * 0.03) % 1) + 1) % 1;
            ctx.save();
            ctx.translate(fx * width, fy * height);
            ctx.rotate(f.rot + t * f.vRot * 1.4);
            ctx.fillStyle = hsl((f.kind * 78 + 18) % 360, 95, 64, 0.65);
            ctx.fillRect(-f.size * 0.6, -f.size * 0.3, f.size * 1.2, f.size * 0.6);
            ctx.restore();
          }
          break;

        case "halloween_eclipse":
          drawEclipse(t, cx, cy, true);
          for (const f of floaters.slice(0, 26)) {
            const fy = (((1 - f.y - t * f.vy * 0.5) % 1) + 1) % 1;
            const fx = (((f.x + Math.sin(t * 0.8 + f.phase) * 0.05) % 1) + 1) % 1;
            drawRadialGlow(fx * width, fy * height, 34, hsl(f.kind % 2 === 0 ? 28 : 275, 95, 60, 0.34), "rgba(0,0,0,0)");
          }
          break;

        case "winter_blizzard":
          for (const f of floaters) {
            const fy = (((f.y + t * f.vy * 2.1) % 1) + 1) % 1;
            const fx = (((f.x + t * 0.06 + Math.sin(t + f.phase) * 0.02) % 1) + 1) % 1;
            ctx.fillStyle = hsl(204, 80, 92, 0.45 + (f.kind % 3) * 0.16);
            ctx.beginPath();
            ctx.arc(fx * width, fy * height, f.size * 0.4, 0, Math.PI * 2);
            ctx.fill();
          }
          break;

        case "spring_rain":
          ctx.strokeStyle = hsl(165, 82, 72, 0.28);
          ctx.lineWidth = 1.2;
          for (const f of floaters) {
            const fy = (((f.y + t * f.vy * 5.2) % 1) + 1) % 1;
            const fx = (((f.x + fy * 0.12) % 1) + 1) % 1;
            ctx.beginPath();
            ctx.moveTo(fx * width, fy * height);
            ctx.lineTo(fx * width - 7, fy * height + 24);
            ctx.stroke();
          }
          break;

        case "summer_fireflies":
          for (const f of floaters) {
            const fx = (((f.x + Math.sin(t * 0.45 + f.phase) * 0.06) % 1) + 1) % 1;
            const fy = (((f.y + Math.cos(t * 0.38 + f.phase * 1.4) * 0.06) % 1) + 1) % 1;
            const glow = 0.25 + 0.75 * Math.pow(Math.max(0, Math.sin(t * 2.1 + f.phase)), 2);
            drawRadialGlow(fx * width, fy * height, 28, hsl(52, 98, 68, glow * 0.58), hsl(44, 96, 56, glow * 0.12));
          }
          break;

        default:
          drawBlackHole(t, cx, cy);
          break;
      }

      if (intensity === "subtle") {
        ctx.restore();
      }
    };

    // Draw first frame immediately (also covers prefers-reduced-motion)
    drawFrame(0.016);

    const onResize = () => {
      resize();
      if (prefersReduced) drawFrame(0);
    };
    window.addEventListener("resize", onResize);

    if (!prefersReduced) {
      const loop = (now: number) => {
        const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
        lastTs = now;
        drawFrame(dt);
        rafId = window.requestAnimationFrame(loop);
      };
      rafId = window.requestAnimationFrame(loop);
    }

    return () => {
      window.removeEventListener("resize", onResize);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [atmosphere, intensity]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none fixed inset-0 z-0 h-full w-full ${className}`}
    />
  );
}
