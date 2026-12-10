import { useEffect, useRef, useState } from 'react';
import { NeuralWaveField } from './NeuralWaveField.tsx';

interface AuroraBackdropProps {
  /** Concentrate rich neural, wave, aurora, and holographic depth on landing; keep workspace calm & crisp. */
  variant?: 'landing' | 'workspace';
}

export function AuroraBackdrop({ variant = 'landing' }: AuroraBackdropProps) {
  const glowRef = useRef<HTMLDivElement | null>(null);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReducedMotion(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    if (variant !== 'landing' || reducedMotion) return;
    const el = glowRef.current;
    if (!el) return;

    let rafId = 0;
    let targetX = window.innerWidth * 0.62;
    let targetY = window.innerHeight * 0.34;
    let currentX = targetX;
    let currentY = targetY;

    const onPointerMove = (e: PointerEvent) => {
      targetX = e.clientX;
      targetY = e.clientY;
    };

    const tick = () => {
      currentX += (targetX - currentX) * 0.08;
      currentY += (targetY - currentY) * 0.08;
      el.style.transform = `translate3d(${currentX - 310}px, ${currentY - 310}px, 0)`;
      rafId = requestAnimationFrame(tick);
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    rafId = requestAnimationFrame(tick);

    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      cancelAnimationFrame(rafId);
    };
  }, [variant, reducedMotion]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
    >
      {/* LAYER 1: Base Atmosphere — deep obsidian/midnight-navy/indigo gradient + subtle architectural grid */}
      <div
        className="absolute inset-0 opacity-0 dark:opacity-100"
        style={{
          background:
            'radial-gradient(ellipse 85% 65% at 72% 24%, rgba(23, 37, 84, 0.55) 0%, rgba(10, 15, 36, 0.72) 48%, #03050C 100%)',
        }}
      />
      <div
        className="absolute inset-0 opacity-100 dark:opacity-0"
        style={{
          background:
            'radial-gradient(ellipse 85% 65% at 72% 22%, rgba(224, 231, 255, 0.65) 0%, rgba(248, 250, 252, 0.92) 55%, #F8FAFC 100%)',
        }}
      />

      <div
        className="absolute inset-0 opacity-[0.045] dark:opacity-[0.075]"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(99, 102, 241, 0.35) 1px, transparent 1px), linear-gradient(to bottom, rgba(34, 211, 238, 0.28) 1px, transparent 1px)',
          backgroundSize: '64px 64px',
          maskImage: 'radial-gradient(ellipse 90% 75% at 62% 30%, black 25%, transparent 95%)',
        }}
      />

      {/* LAYER 4: Aurora Glow — diffused light clouds in cyan, electric blue, indigo, and violet */}
      <div
        className={`absolute -top-44 left-[18%] h-[560px] w-[1040px] rounded-full blur-[120px] ${
          variant === 'landing' ? 'opacity-28 dark:opacity-50' : 'opacity-12 dark:opacity-22'
        } ${reducedMotion ? '' : 'aurora-layer-primary'}`}
        style={{
          background:
            'radial-gradient(circle at 42% 45%, rgba(139, 92, 246, 0.42), rgba(79, 70, 229, 0.28) 46%, transparent 76%)',
        }}
      />

      <div
        className={`absolute top-16 right-[-10%] h-[520px] w-[780px] rounded-full blur-[125px] ${
          variant === 'landing' ? 'opacity-24 dark:opacity-45' : 'opacity-10 dark:opacity-18'
        } ${reducedMotion ? '' : 'aurora-layer-secondary'}`}
        style={{
          background:
            'radial-gradient(circle at 55% 45%, rgba(34, 211, 238, 0.36), rgba(59, 130, 246, 0.24) 48%, transparent 76%)',
        }}
      />

      {variant === 'landing' && (
        <div
          className={`absolute bottom-[-18%] left-[25%] h-[420px] w-[920px] rounded-full blur-[130px] opacity-18 dark:opacity-36 ${
            reducedMotion ? '' : 'aurora-layer-ribbon'
          }`}
          style={{
            background:
              'linear-gradient(115deg, rgba(59, 130, 246, 0.28), rgba(34, 211, 238, 0.24) 45%, rgba(139, 92, 246, 0.3) 85%)',
          }}
        />
      )}

      {/* LAYERS 2 & 3: Neural Network Mesh + 3D Particle Waves */}
      <NeuralWaveField variant={variant} reducedMotion={reducedMotion} />

      {/* LAYER 5: Subtle Holographic Geometry Rings (Landing backdrop outer right & perimeter) */}
      {variant === 'landing' && (
        <div className="hidden md:block absolute -right-36 top-10 h-[760px] w-[760px] opacity-[0.14] dark:opacity-[0.22]">
          <svg
            viewBox="0 0 800 800"
            fill="none"
            className={`h-full w-full ${reducedMotion ? '' : 'holo-spin-slow'}`}
          >
            <circle
              cx="400"
              cy="400"
              r="340"
              stroke="rgba(34, 211, 238, 0.5)"
              strokeWidth="1"
              strokeDasharray="6 14"
            />
            <circle
              cx="400"
              cy="400"
              r="285"
              stroke="rgba(99, 102, 241, 0.55)"
              strokeWidth="1"
              strokeDasharray="40 18 8 18"
            />
            <path
              d="M400 32 L400 72 M400 728 L400 768 M32 400 L72 400 M728 400 L768 400"
              stroke="rgba(34, 211, 238, 0.65)"
              strokeWidth="1.2"
            />
          </svg>
          <svg
            viewBox="0 0 800 800"
            fill="none"
            className={`absolute inset-0 h-full w-full ${reducedMotion ? '' : 'holo-spin-reverse'}`}
          >
            <circle
              cx="400"
              cy="400"
              r="225"
              stroke="rgba(139, 92, 246, 0.55)"
              strokeWidth="1"
              strokeDasharray="18 26"
            />
            <circle
              cx="400"
              cy="400"
              r="160"
              stroke="rgba(56, 189, 248, 0.45)"
              strokeWidth="0.9"
              strokeDasharray="4 10"
            />
          </svg>
        </div>
      )}

      {/* Cursor-responsive ambient spotlight (Landing Page only, GPU transform) */}
      {variant === 'landing' && !reducedMotion && (
        <div
          ref={glowRef}
          className="hidden lg:block absolute top-0 left-0 h-[620px] w-[620px] rounded-full opacity-0 dark:opacity-28 transition-opacity duration-500"
          style={{
            background:
              'radial-gradient(circle, rgba(59, 130, 246, 0.28) 0%, rgba(34, 211, 238, 0.16) 36%, transparent 70%)',
            willChange: 'transform',
          }}
        />
      )}

      {/* Readability & Vignette Guard: quiet dark pocket behind left hero text + soft perimeter vignette */}
      <div
        className="hidden dark:block absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 52% 64% at 24% 38%, rgba(3, 5, 12, 0.64) 0%, rgba(3, 5, 12, 0.25) 62%, transparent 100%)',
        }}
      />
      <div
        className="hidden dark:block absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 92% 88% at 50% 45%, transparent 56%, rgba(2, 4, 10, 0.72) 100%)',
        }}
      />
    </div>
  );
}
