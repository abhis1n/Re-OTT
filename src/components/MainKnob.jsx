import { COLORS } from '../utils/ottPlugin';
import { hex8ToCss } from '../utils/colorUtils';
import { useKnobInteraction } from '../hooks/useKnobInteraction';

// CCustomOTTMainKnob constants from 0x1801a3800..0x1801a3ee0:
// Outer image bounds: 80x102; knob vector rect inset inside 80x80: [16, 15, 64, 64]
const K_CX = 40;
const K_CY = 39.5;
const K_RX = 20.5;
const K_RY = 21.0;
const INNER_FACTOR = 0.454545;

export default function MainKnob({
  x,
  y,
  label,
  value,
  defaultValue = 0.5,
  spriteSrc = '/assets/knob.png',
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

  const angle = (3 * Math.PI) / 4 + value * ((3 * Math.PI) / 2);
  const cosA = Math.cos(angle);
  const sinA = Math.sin(angle);

  const p1x = K_CX + cosA * (K_RX * INNER_FACTOR + 1);
  const p1y = K_CY + sinA * (K_RY * INNER_FACTOR + 1);
  const p2x = K_CX + cosA * K_RX;
  const p2y = K_CY + sinA * K_RY;

  return (
    <div
      className="ott-control ott-main-knob"
      style={{ left: x, top: y, width: 80, height: 102 }}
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
        src={spriteSrc}
        alt=""
        draggable={false}
        width={80}
        height={102}
        className="ott-sprite"
      />
      <svg className="ott-overlay-svg" viewBox="0 0 80 102" width={80} height={102}>
        <line
          x1={p1x}
          y1={p1y + 3}
          x2={p2x}
          y2={p2y + 3}
          stroke={hex8ToCss(colors.knobShadowFar)}
          strokeWidth={5}
          strokeLinecap="butt"
        />
        <line
          x1={p1x}
          y1={p1y + 1.5}
          x2={p2x}
          y2={p2y + 1.5}
          stroke={hex8ToCss(colors.knobShadowNear)}
          strokeWidth={5}
          strokeLinecap="butt"
        />
        <line
          x1={p1x}
          y1={p1y}
          x2={p2x}
          y2={p2y}
          stroke={hex8ToCss(colors.knobPointer)}
          strokeWidth={4}
          strokeLinecap="butt"
        />
      </svg>
    </div>
  );
}
