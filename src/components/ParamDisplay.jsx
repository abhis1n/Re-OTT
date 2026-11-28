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
}) {
  return (
    <div
      className={`ott-param-display ${className}`}
      style={{
        left,
        top,
        width,
        height,
        color,
        fontSize,
        justifyContent: align === 'left' ? 'flex-start' : 'center',
      }}
    >
      {text}
    </div>
  );
}
