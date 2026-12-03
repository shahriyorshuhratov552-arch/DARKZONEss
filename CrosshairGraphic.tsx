import type { CrosshairSettings } from '../game/types';

interface CrosshairGraphicProps {
  crosshair: CrosshairSettings;
  spreadPx?: number;
  className?: string;
}

export function CrosshairGraphic({
  crosshair,
  spreadPx = 0,
  className = '',
}: CrosshairGraphicProps) {
  const effectiveGap = crosshair.gap + (crosshair.dynamic ? Math.max(0, Math.round(spreadPx)) : 0);
  const showArms = crosshair.style !== 'dot';
  const showTopArm = crosshair.style === 'cross' || crosshair.style === 'cross_dot';
  const showDot = crosshair.style === 'cross_dot' || crosshair.style === 'dot';
  const dotSize =
    crosshair.style === 'dot'
      ? Math.max(3, crosshair.thickness + 1)
      : Math.max(2, crosshair.thickness);
  const armOffset = effectiveGap + crosshair.size / 2;
  const outlineShadow = crosshair.outline ? '0 0 0 1px rgba(0, 0, 0, 0.92)' : undefined;

  return (
    <div
      data-testid="crosshair-graphic"
      data-crosshair-style={crosshair.style}
      data-crosshair-color={crosshair.color}
      className={`relative flex items-center justify-center pointer-events-none ${className}`}
    >
      {showDot && (
        <span
          className="rounded-full"
          style={{
            width: `${dotSize}px`,
            height: `${dotSize}px`,
            backgroundColor: crosshair.color,
            boxShadow: outlineShadow,
          }}
        />
      )}

      {showArms && showTopArm && (
        <span
          className="absolute"
          style={{
            width: `${crosshair.thickness}px`,
            height: `${crosshair.size}px`,
            backgroundColor: crosshair.color,
            boxShadow: outlineShadow,
            transform: `translateY(-${armOffset}px)`,
          }}
        />
      )}

      {showArms && (
        <span
          className="absolute"
          style={{
            width: `${crosshair.thickness}px`,
            height: `${crosshair.size}px`,
            backgroundColor: crosshair.color,
            boxShadow: outlineShadow,
            transform: `translateY(${armOffset}px)`,
          }}
        />
      )}

      {showArms && (
        <span
          className="absolute"
          style={{
            width: `${crosshair.size}px`,
            height: `${crosshair.thickness}px`,
            backgroundColor: crosshair.color,
            boxShadow: outlineShadow,
            transform: `translateX(-${armOffset}px)`,
          }}
        />
      )}

      {showArms && (
        <span
          className="absolute"
          style={{
            width: `${crosshair.size}px`,
            height: `${crosshair.thickness}px`,
            backgroundColor: crosshair.color,
            boxShadow: outlineShadow,
            transform: `translateX(${armOffset}px)`,
          }}
        />
      )}
    </div>
  );
}
