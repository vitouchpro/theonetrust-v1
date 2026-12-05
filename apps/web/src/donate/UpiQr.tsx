import { useMemo } from 'react';
import { encode } from 'uqr';

interface UpiQrProps {
  /** The `upi://pay` link to encode. */
  value: string;
  /** Text alternative: who receives the money and the UPI ID (WCAG 1.1.1). */
  label: string;
}

/** Four-module quiet zone, as the QR standard asks, so every phone camera finds the code. */
const QUIET_ZONE = 4;

/**
 * QR code drawn as one SVG path (no innerHTML). Error correction "M" survives a smudged print
 * or a screen glare. Colours come from CSS (`.donate__qr`), dark on light, as scanners need.
 */
export function UpiQr({ value, label }: UpiQrProps) {
  const { size, path } = useMemo(() => {
    const qr = encode(value, { ecc: 'M', border: QUIET_ZONE });
    let d = '';
    qr.data.forEach((row, y) => {
      row.forEach((dark, x) => {
        if (dark) d += `M${x} ${y}h1v1h-1z`;
      });
    });
    return { size: qr.size, path: d };
  }, [value]);

  return (
    <svg
      className="donate__qr"
      role="img"
      aria-label={label}
      viewBox={`0 0 ${size} ${size}`}
      shapeRendering="crispEdges"
      focusable="false"
    >
      <rect className="donate__qr-bg" width={size} height={size} />
      <path className="donate__qr-fg" d={path} />
    </svg>
  );
}
