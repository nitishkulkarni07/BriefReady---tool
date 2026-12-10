import { useEffect, useRef } from 'react';

interface NeuralWaveFieldProps {
  variant: 'landing' | 'workspace';
  reducedMotion: boolean;
}

interface NeuralNode {
  bx: number;
  by: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  phase: number;
  tone: 'cyan' | 'violet' | 'indigo';
  pulseBias: number;
}

const NODE_COUNT_DESKTOP = 36;
const NODE_COUNT_MOBILE = 20;
const WAVE_COLS = 26;
const WAVE_ROWS = 7;

export function NeuralWaveField({ variant, reducedMotion }: NeuralWaveFieldProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    let disposed = false;
    let rafId = 0;
    let pointerX = width * 0.72;
    let pointerY = height * 0.38;
    let pointerActive = false;

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    // Concentrate neural nodes on the outer perimeter & right-hand intelligence field
    // leaving the left hero typography zone calmer for effortless readability.
    const nodeCount = width < 768 ? NODE_COUNT_MOBILE : NODE_COUNT_DESKTOP;
    const tones: Array<'cyan' | 'violet' | 'indigo'> = ['cyan', 'violet', 'indigo'];
    const nodes: NeuralNode[] = Array.from({ length: nodeCount }, (_, idx) => {
      // Deterministic golden-ratio spread biased slightly right/edges
      const u = ((idx * 0.61803398875) % 1);
      const v = ((idx * 0.38196601125 + 0.13) % 1);
      // Bias X smoothly toward right half & outer edges
      const biasedX = idx % 4 === 0 ? u * 0.35 : 0.34 + u * 0.64;
      const bx = biasedX * width;
      const by = (0.06 + v * 0.88) * height;
      return {
        bx,
        by,
        x: bx,
        y: by,
        vx: (Math.sin(idx * 1.9) * 0.14),
        vy: (Math.cos(idx * 2.3) * 0.12),
        radius: 1.5 + (idx % 3) * 0.75,
        phase: idx * 0.85,
        tone: tones[idx % tones.length],
        pulseBias: (idx % 7) * 0.9,
      };
    });

    const onPointerMove = (e: PointerEvent) => {
      pointerX = e.clientX;
      pointerY = e.clientY;
      pointerActive = true;
    };

    const onPointerLeave = () => {
      pointerActive = false;
    };

    window.addEventListener('resize', resize, { passive: true });
    if (variant === 'landing' && !reducedMotion) {
      window.addEventListener('pointermove', onPointerMove, { passive: true });
      window.addEventListener('pointerleave', onPointerLeave, { passive: true });
    }

    const startTime = performance.now();
    let lastDraw = 0;

    const drawFrame = (now: number) => {
      if (disposed) return;
      const isDark = document.documentElement.classList.contains('dark');
      const t = reducedMotion ? 2.4 : (now - startTime) * 0.001;

      ctx.clearRect(0, 0, width, height);

      // Subtle global intensity multiplier: full richness on Landing, calm in Workspace
      const envGain = variant === 'landing' ? 1 : 0.32;

      // ------------------------------------------------------------------
      // LAYER 3: 3D Particle Waves (flowing perspective lattice)
      // ------------------------------------------------------------------
      if (variant === 'landing') {
        const focal = 420;
        const originX = width * 0.58;
        const originY = height * 0.62;
        const waveWidth = Math.max(width * 0.98, 920);
        const stepX = waveWidth / (WAVE_COLS - 1);

        for (let row = 0; row < WAVE_ROWS; row++) {
          const depthProgress = row / (WAVE_ROWS - 1); // 0 = near, 1 = far
          const z = 40 + depthProgress * 420;
          const scale = focal / (focal + z);

          for (let col = 0; col < WAVE_COLS; col++) {
            const worldX = (col - WAVE_COLS * 0.5) * stepX * (1 + depthProgress * 0.45);
            const waveA = Math.sin(col * 0.34 + t * 0.48 + row * 0.55) * 34;
            const waveB = Math.cos(col * 0.21 - t * 0.36 + row * 0.8) * 20;
            const worldY = 85 - depthProgress * 155 + waveA + waveB;

            const sx = originX + worldX * scale;
            const sy = originY + worldY * scale;

            if (sx < -20 || sx > width + 20 || sy < -20 || sy > height + 20) continue;

            // Keep left hero reading zone softer
            const leftFade = sx < width * 0.44 ? 0.35 + (sx / (width * 0.44)) * 0.65 : 1;
            const depthAlpha = (1 - depthProgress * 0.62) * leftFade * envGain;
            const size = (1.15 + (1 - depthProgress) * 1.45) * scale * 1.35;

            const isCyan = (col + row) % 3 !== 0;
            const alpha = (isDark ? 0.46 : 0.24) * depthAlpha;

            // Soft outer depth halo on foreground wave crest points
            if (row < 3 && (col + row) % 2 === 0) {
              ctx.beginPath();
              ctx.arc(sx, sy, size * 3.1, 0, Math.PI * 2);
              ctx.fillStyle = isCyan
                ? `rgba(34, 211, 238, ${alpha * 0.18})`
                : `rgba(139, 92, 246, ${alpha * 0.18})`;
              ctx.fill();
            }

            ctx.beginPath();
            ctx.arc(sx, sy, Math.max(0.75, size), 0, Math.PI * 2);
            ctx.fillStyle = isCyan
              ? `rgba(56, 189, 248, ${alpha})`
              : `rgba(139, 92, 246, ${alpha})`;
            ctx.fill();
          }
        }
      }

      // ------------------------------------------------------------------
      // LAYER 2: Neural Network Mesh (floating nodes + synaptic links)
      // ------------------------------------------------------------------
      const maxLinkDist = width < 768 ? 145 : 195;

      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        if (!reducedMotion) {
          n.x = n.bx + Math.sin(t * 0.28 + n.phase) * 22 + Math.cos(t * 0.17 + i) * 10;
          n.y = n.by + Math.cos(t * 0.24 + n.phase * 1.1) * 18;
        }
      }

      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i];
        const aLeftMask = a.x < width * 0.44 ? 0.38 : 1;

        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const distSq = dx * dx + dy * dy;
          if (distSq > maxLinkDist * maxLinkDist) continue;

          const dist = Math.sqrt(distSq);
          const falloff = 1 - dist / maxLinkDist;
          const bLeftMask = b.x < width * 0.44 ? 0.38 : 1;
          const mask = Math.min(aLeftMask, bLeftMask);

          // Gentle pointer illumination near cursor
          let pointerBoost = 0;
          if (pointerActive && variant === 'landing') {
            const mx = (a.x + b.x) * 0.5 - pointerX;
            const my = (a.y + b.y) * 0.5 - pointerY;
            const mDist = Math.sqrt(mx * mx + my * my);
            if (mDist < 220) {
              pointerBoost = (1 - mDist / 220) * 0.22;
            }
          }

          const lineAlpha = (falloff * (isDark ? 0.2 : 0.12) + pointerBoost) * mask * envGain;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.strokeStyle =
            a.tone === 'cyan'
              ? `rgba(34, 211, 238, ${lineAlpha})`
              : `rgba(129, 140, 248, ${lineAlpha})`;
          ctx.lineWidth = falloff > 0.65 ? 1.1 : 0.75;
          ctx.stroke();

          // Occasional slow synaptic signal traveling along strong neural links
          if (!reducedMotion && variant === 'landing' && (i + j) % 5 === 0 && falloff > 0.38) {
            const travel = (t * 0.24 + (i * 0.19 + j * 0.11)) % 1;
            const px = a.x + dx * travel;
            const py = a.y + dy * travel;
            const signalAlpha = Math.sin(travel * Math.PI) * (isDark ? 0.58 : 0.32) * mask;
            ctx.beginPath();
            ctx.arc(px, py, 1.55, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(103, 232, 249, ${signalAlpha})`;
            ctx.fill();
          }
        }
      }

      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        const leftMask = n.x < width * 0.44 ? 0.42 : 1;
        const pulse = reducedMotion ? 0.4 : 0.5 + 0.5 * Math.sin(t * 1.15 + n.pulseBias);
        const alpha = (isDark ? 0.38 + pulse * 0.34 : 0.2 + pulse * 0.18) * leftMask * envGain;

        const glowColor =
          n.tone === 'cyan'
            ? `rgba(34, 211, 238, ${alpha * 0.26})`
            : n.tone === 'violet'
              ? `rgba(139, 92, 246, ${alpha * 0.26})`
              : `rgba(99, 102, 241, ${alpha * 0.26})`;

        const coreColor =
          n.tone === 'cyan'
            ? `rgba(103, 232, 249, ${alpha})`
            : n.tone === 'violet'
              ? `rgba(167, 139, 250, ${alpha})`
              : `rgba(129, 140, 248, ${alpha})`;

        // Soft outer radial node aura
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.radius * (2.8 + pulse * 1.6), 0, Math.PI * 2);
        ctx.fillStyle = glowColor;
        ctx.fill();

        // Crisp node core
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.radius, 0, Math.PI * 2);
        ctx.fillStyle = coreColor;
        ctx.fill();
      }
    };

    const tick = (now: number) => {
      if (disposed) return;
      if (!document.hidden && now - lastDraw >= 32) {
        lastDraw = now;
        drawFrame(now);
      }
      if (!reducedMotion) {
        rafId = requestAnimationFrame(tick);
      }
    };

    if (reducedMotion) {
      drawFrame(performance.now());
    } else {
      rafId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerleave', onPointerLeave);
    };
  }, [variant, reducedMotion]);

  return (
    <canvas
      ref={canvasRef}
      data-testid="neural-wave-canvas"
      className="pointer-events-none fixed inset-0 h-full w-full"
    />
  );
}
