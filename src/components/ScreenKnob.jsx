import { COLORS } from '../utils/ottPlugin';
import { hex8ToCss } from '../utils/colorUtils';
import { useKnobInteraction } from '../hooks/useKnobInteraction';

// CCustomOTTScreenKnob constants from 0x1801a3f00..0x1801a4433:
// Outer bitmap 131.png = 80x80; arc rect = [18, 18, 62, 62], radius = 22
const CENTER = 40;
const RADIUS = 22;
const INNER_CHORD_HALF = 44 / 14;

export default function ScreenKnob({
  x = 494,
  y,
  label,
  value,
  defaultValue = 0.5,
  ringSrc = '/assets/knob-ring.png',
  colors = COLORS,
  onChange,
  onInspect,
  onStatusHover,
}) {
  const { handlePointerDown, handleDoubleClick, handleWheel } = useKnobInteraction({
    value,
    defaultValue,
    onChange,
    onDragStateChange: (active) => onStatusHover?.(active ? 'drag' : 'idle'),
  });

  // Major counter-clockwise arc from (v - 0.02) around to (v + 0.02), cutting a notch at value
  const degStart = 45 - (1 - (value - 0.02)) * 270;
  const degEnd = 45 - (1 - (value + 0.02)) * 270;
  const radStart = (degStart * Math.PI) / 180;
  const radEnd = (degEnd * Math.PI) / 180;
  const radMid = (3 * Math.PI) / 4 + value * ((3 * Math.PI) / 2);

  const arc0x = CENTER + RADIUS * Math.cos(radStart);
  const arc0y = CENTER + RADIUS * Math.sin(radStart);
  const arc1x = CENTER + RADIUS * Math.cos(radEnd);
  const arc1y = CENTER + RADIUS * Math.sin(radEnd);

  const apx = CENTER + RADIUS * Math.cos(radMid);
  const apy = CENTER + RADIUS * Math.sin(radMid);

  const ix = 0.636364 * CENTER + 0.363636 * apx;
  const iy = 0.636364 * CENTER + 0.363636 * apy;
  const dxU = (ix - apx) / RADIUS;
  const dyU = (iy - apy) / RADIUS;

  const pAx = ix + dyU * INNER_CHORD_HALF;
  const pAy = iy - dxU * INNER_CHORD_HALF;
  const pBx = ix - dyU * INNER_CHORD_HALF;
  const pBy = iy + dxU * INNER_CHORD_HALF;

  const pathData = `M ${arc0x.toFixed(2)} ${arc0y.toFixed(2)} A ${RADIUS} ${RADIUS} 0 1 0 ${arc1x.toFixed(2)} ${arc1y.toFixed(2)} L ${pAx.toFixed(2)} ${pAy.toFixed(2)} L ${pBx.toFixed(2)} ${pBy.toFixed(2)} Z`;

  return (
    <div
      className="ott-control ott-screen-knob"
      style={{ left: x, top: y, width: 80, height: 80 }}
      title={`${label} (drag vertically, Shift for fine, double-click to reset)`}
      aria-label={label}
      role="slider"
      aria-valuemin={0}
      aria-valuemax={1}
      aria-valuenow={Number(value.toFixed(3))}
      onPointerDown={(e) => {
        onInspect?.();
        handlePointerDown(e);
      }}
      onDoubleClick={() => {
        onInspect?.();
        handleDoubleClick();
      }}
      onWheel={(e) => {
        onInspect?.();
        handleWheel(e);
      }}
      onPointerEnter={() => onStatusHover?.('enter')}
      onPointerLeave={() => onStatusHover?.('leave')}
    >
      <img
        src={ringSrc}
        alt=""
        draggable={false}
        width={80}
        height={80}
        className="ott-sprite"
      />
      <svg className="ott-overlay-svg" viewBox="0 0 80 80" width={80} height={80}>
        <path d={pathData} fill={hex8ToCss(colors.screenWedge)} />
      </svg>
    </div>
  );
}
