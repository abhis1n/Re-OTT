import { hex8ToCss } from '../utils/colorUtils';

export default function ParamDisplay({
  left,
  top,
  width,
  height,
  text,
  color,
  align = 'center',
  fontSize = 18.5,
  className = '',
  title,
  onClick,
}) {
  return (
    <div
      className={`ott-param-display ${className}`}
      title={title}
      onClick={onClick}
      style={{
        left,
        top,
        width,
        height,
        color: hex8ToCss(color),
        fontSize,
        justifyContent: align === 'left' ? 'flex-start' : 'center',
        pointerEvents: onClick ? 'auto' : undefined,
        cursor: onClick ? 'pointer' : undefined,
      }}
    >
      {text}
    </div>
  );
}
