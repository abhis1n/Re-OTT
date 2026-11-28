import { useEffect, useRef } from 'react';
import { clamp01 } from '../utils/ottPlugin';

/**
 * Shared vertical drag + double-click reset + wheel hook matching VSTGUI CKnob feel.
 */
export function useKnobInteraction({ value, defaultValue = 0.5, onChange, onDragStateChange }) {
  const dragRef = useRef({ active: false, startY: 0, startValue: value });
  const callbacksRef = useRef({ onChange, onDragStateChange });

  useEffect(() => {
    callbacksRef.current = { onChange, onDragStateChange };
  }, [onChange, onDragStateChange]);

  useEffect(() => {
    const handleMove = (e) => {
      if (!dragRef.current.active) return;
      const sensitivity = e.shiftKey ? 700 : 200;
      const deltaY = dragRef.current.startY - e.clientY;
      const next = clamp01(dragRef.current.startValue + deltaY / sensitivity);
      callbacksRef.current.onChange(next);
    };

    const handleUp = () => {
      if (!dragRef.current.active) return;
      dragRef.current.active = false;
      document.body.style.cursor = '';
      callbacksRef.current.onDragStateChange?.(false);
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
    if (e.button !== 0) return;
    e.preventDefault();
    dragRef.current = { active: true, startY: e.clientY, startValue: value };
    document.body.style.cursor = 'ns-resize';
    callbacksRef.current.onDragStateChange?.(true);
  };

  const handleDoubleClick = () => {
    callbacksRef.current.onChange(defaultValue);
  };

  const handleWheel = (e) => {
    e.preventDefault();
    const step = e.shiftKey ? 0.005 : 0.025;
    const dir = e.deltaY < 0 ? 1 : -1;
    callbacksRef.current.onChange(clamp01(value + dir * step));
  };

  return { handlePointerDown, handleDoubleClick, handleWheel };
}
