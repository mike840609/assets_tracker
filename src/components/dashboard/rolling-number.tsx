"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";

// How long the total keeps the refresh tone after a change.
const UPDATE_FLASH_MS = 1100;

/**
 * Shows `value` with every digit on its own 0–9 strip, so a change rolls only
 * the digits that differ. The DOM text stays the real value (copy, screen
 * readers, tests); the strips are drawn by CSS. `rollIn` starts each digit at
 * 0 and rolls to the value on the next frame.
 */
export function RollingNumber({ value, rollIn = false }: { value: string; rollIn?: boolean }) {
  const [settled, setSettled] = useState(!rollIn);
  const root = useRef<HTMLSpanElement>(null);
  const previous = useRef(value);

  useEffect(() => {
    if (settled) return;
    const frame = requestAnimationFrame(() => setSettled(true));
    return () => cancelAnimationFrame(frame);
  }, [settled]);

  useEffect(() => {
    if (previous.current === value) return;
    previous.current = value;
    const element = root.current;
    if (!element) return;
    element.dataset.updated = "";
    const timer = setTimeout(() => delete element.dataset.updated, UPDATE_FLASH_MS);
    return () => {
      clearTimeout(timer);
      delete element.dataset.updated;
    };
  }, [value]);

  const chars = [...value];
  return (
    <span ref={root} className="rolling-number">
      {chars.map((char, index) => {
        // Keyed from the right, like an odometer: a longer number adds digits on the left.
        const key = chars.length - index;
        if (!/\d/.test(char)) return <span key={`s${key}`}>{char}</span>;
        const style = { "--d": settled ? Number(char) : 0, "--i": index } as CSSProperties;
        return (
          <span key={`d${key}`} className="rolling-digit" style={style}>
            {char}
          </span>
        );
      })}
    </span>
  );
}
