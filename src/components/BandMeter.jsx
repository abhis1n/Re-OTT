import { useEffect, useRef } from 'react';
import { COLORS, clamp01, dbToMeterNorm, getBandThresholdsDb } from '../utils/ottPlugin';
import { hex8ToCss } from '../utils/colorUtils';

const METER_X = 108;
const METER_W = 368;
const METER_H = 52;

/**
 * Matches MyVUMeter::draw (0x1801a9830) and MyVUMeter::onMouseDown (0x1801a9db0):
 * 5 layered rects inside (108, meterY, 476, meterY+52):
 *  1) Center inactive band: #0000004C
 *  2) Downward band [txDn..368]: #53A05C99 (or #FFFFFF10 when bypassed)
 *  3) Upward band [0..txUp]: #A9927B99 (or #FFFFFF10 when bypassed)
 *  4) Compressed output bar [0..normOut*368], y=45%..55%: #FFDE00FF
 *  5) Input peak marker centered at normIn*368 +/- 3px, y=20%..80%: #FFFFFFFF
 */
export default function BandMeter({
  band,
  thresh,
  bypUpwd,
  bypDnwd,
  inputDb,
  grDb,
  colors = COLORS,
  onThreshChange,
  onToggleUpwd,
  onToggleDnwd,
  onInspect,
  onStatusHover,
}) {
  const dragRef = useRef({
    active: false,
    moved: false,
    startX: 0,
    startThresh: thresh,
    zone: 'dn',
  });
  const containerRef = useRef(null);
  const cbRef = useRef({ onThreshChange, onToggleUpwd, onToggleDnwd, onStatusHover });

  useEffect(() => {
    cbRef.current = { onThreshChange, onToggleUpwd, onToggleDnwd, onStatusHover };
  }, [onThreshChange, onToggleUpwd, onToggleDnwd, onStatusHover]);

  // Shift both thresholds equally around band base dB offsets so the center block stays a fixed width.
  const { upDb, dnDb } = getBandThresholdsDb(band, thresh);
  const txUp = dbToMeterNorm(upDb) * METER_W;
  const txDn = Math.max(txUp, dbToMeterNorm(dnDb) * METER_W);

  useEffect(() => {
    const handleMove = (e) => {
      if (!dragRef.current.active) return;
      const dx = e.clientX - dragRef.current.startX;
      if (Math.abs(dx) > 3) {
        dragRef.current.moved = true;
      }
      if (dragRef.current.moved) {
        // 48 dB span over [-80..0] dB corresponds to METER_W * (48 / 80) = 220.8px for 1:1 block tracking.
        const scale = e.shiftKey ? 600 : 220.8;
        const next = clamp01(dragRef.current.startThresh + dx / scale);
        cbRef.current.onThreshChange(next);
      }
    };

    const handleUp = () => {
      if (!dragRef.current.active) return;
      const { moved, zone } = dragRef.current;
      dragRef.current.active = false;
      document.body.style.cursor = '';
      if (!moved) {
        if (zone === 'up') cbRef.current.onToggleUpwd();
        else if (zone === 'dn') cbRef.current.onToggleDnwd();
      }
      cbRef.current.onStatusHover?.(
        moved ? 'idle' : zone === 'up' ? 'bypUp' : zone === 'dn' ? 'bypDn' : 'enter',
      );
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
    };
  }, []);

  const handlePointerDown = (e) => {
    if (e.button !== 0 || !containerRef.current) return;
    e.preventDefault();
    onInspect?.();
    const rect = containerRef.current.getBoundingClientRect();
    const localX = ((e.clientX - rect.left) / rect.width) * METER_W;
    const zone = localX < txUp ? 'up' : localX > txDn ? 'dn' : 'center';
    dragRef.current = {
      active: true,
      moved: false,
      startX: e.clientX,
      startThresh: thresh,
      zone,
    };
    document.body.style.cursor = 'ew-resize';
    cbRef.current.onStatusHover?.('drag');
  };

  const handleDoubleClick = () => {
    onInspect?.();
    cbRef.current.onThreshChange(0.5);
  };

  const normIn = dbToMeterNorm(inputDb);
  const normOut = dbToMeterNorm(inputDb + grDb);
  const markerX = normIn * METER_W;
  const outWidth = normOut * METER_W;

  return (
    <div
      ref={containerRef}
      className="ott-control ott-band-meter"
      style={{ left: METER_X, top: band.meterY, width: METER_W, height: METER_H }}
      title={`Band ${band.key}: click left/right to bypass Upward/Downward, drag horizontally to adjust Threshold`}
      onPointerDown={handlePointerDown}
      onDoubleClick={handleDoubleClick}
      onPointerEnter={() => onStatusHover?.('enter')}
      onPointerLeave={() => onStatusHover?.('leave')}
    >
      <svg className="ott-overlay-svg" viewBox={`0 0 ${METER_W} ${METER_H}`} width={METER_W} height={METER_H}>
        <rect
          x={txUp}
          y={0}
          width={Math.max(0, txDn - txUp)}
          height={METER_H}
          fill={hex8ToCss(colors.meterInactive)}
        />
        <rect
          x={txDn}
          y={0}
          width={Math.max(0, METER_W - txDn)}
          height={METER_H}
          fill={hex8ToCss(bypDnwd ? colors.meterBypassed : colors.meterDownward)}
        />
        <rect
          x={0}
          y={0}
          width={Math.max(0, txUp)}
          height={METER_H}
          fill={hex8ToCss(bypUpwd ? colors.meterBypassed : colors.meterUpward)}
        />
        {normOut > 0 && (
          <rect
            x={0}
            y={METER_H * 0.45}
            width={outWidth}
            height={METER_H * 0.1}
            fill={hex8ToCss(colors.meterOutBar)}
          />
        )}
        {normIn > 0 && (
          <rect
            x={Math.max(0, markerX - 3)}
            y={METER_H * 0.2}
            width={6}
            height={METER_H * 0.6}
            fill={hex8ToCss(colors.meterInBar)}
          />
        )}
      </svg>
    </div>
  );
}
