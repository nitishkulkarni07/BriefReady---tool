import { useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';

interface MagneticButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
  strength?: number;
}

export function MagneticButton({
  children,
  className = '',
  strength = 6,
  disabled,
  onMouseMove,
  onMouseLeave,
  ...rest
}: MagneticButtonProps) {
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [allowMagnetic, setAllowMagnetic] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const finePointer = window.matchMedia('(pointer: fine)').matches;
    setAllowMagnetic(!reduced && finePointer);
  }, []);

  const handleMouseMove = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (allowMagnetic && !disabled && btnRef.current) {
      const rect = btnRef.current.getBoundingClientRect();
      const relX = (e.clientX - rect.left) / rect.width - 0.5;
      const relY = (e.clientY - rect.top) / rect.height - 0.5;
      setOffset({
        x: Math.max(-strength, Math.min(strength, relX * strength * 2)),
        y: Math.max(-strength, Math.min(strength, relY * strength * 2)),
      });
    }
    onMouseMove?.(e);
  };

  const handleMouseLeave = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (offset.x !== 0 || offset.y !== 0) {
      setOffset({ x: 0, y: 0 });
    }
    onMouseLeave?.(e);
  };

  return (
    <button
      ref={btnRef}
      disabled={disabled}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{
        transform: `translate3d(${offset.x.toFixed(2)}px, ${offset.y.toFixed(2)}px, 0)`,
        transition:
          offset.x === 0 && offset.y === 0
            ? 'transform 220ms cubic-bezier(0.16, 1, 0.3, 1), background-color 180ms ease, border-color 180ms ease, box-shadow 180ms ease'
            : 'transform 80ms linear, background-color 180ms ease, border-color 180ms ease, box-shadow 180ms ease',
      }}
      className={className}
      {...rest}
    >
      {children}
    </button>
  );
}
