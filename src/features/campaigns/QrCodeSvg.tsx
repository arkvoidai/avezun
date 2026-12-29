import QRCode from 'qrcode';
import { useMemo } from 'react';

export interface QrCodeSvgProps {
  value: string;
  size?: number;
  label?: string;
  className?: string;
}

export function QrCodeSvg({
  value,
  size = 180,
  label,
  className,
}: QrCodeSvgProps) {
  const { moduleCount, cells } = useMemo(() => {
    const qr = QRCode.create(value, { errorCorrectionLevel: 'M' });
    const count = qr.modules.size;
    const data = qr.modules.data;
    const rects: Array<{ x: number; y: number }> = [];
    for (let y = 0; y < count; y += 1) {
      for (let x = 0; x < count; x += 1) {
        if (data[y * count + x]) {
          rects.push({ x, y });
        }
      }
    }
    return { moduleCount: count, cells: rects };
  }, [value]);

  const quietZone = 2;
  const viewBoxSize = moduleCount + quietZone * 2;
  const accessibleLabel = label ?? `QR code for ${value}`;

  return (
    <div className={className}>
      <svg
        role="img"
        aria-label={accessibleLabel}
        width={size}
        height={size}
        viewBox={`0 0 ${viewBoxSize} ${viewBoxSize}`}
        shapeRendering="crispEdges"
        className="rounded-[var(--radius-control)] border border-[var(--surface-line)] bg-white"
      >
        <title>{accessibleLabel}</title>
        <rect width={viewBoxSize} height={viewBoxSize} fill="#FFFFFF" />
        {cells.map((cell) => (
          <rect
            key={`${cell.x}-${cell.y}`}
            x={cell.x + quietZone}
            y={cell.y + quietZone}
            width={1}
            height={1}
            fill="#1D1D1F"
          />
        ))}
      </svg>
    </div>
  );
}
