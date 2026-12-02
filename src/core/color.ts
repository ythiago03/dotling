import type { Rgba } from './layer';

export const HEX_COLOR = /^#[0-9a-f]{8}$/;

export function hexToRgba(hex: string): Rgba {
  const channel = (i: number) => parseInt(hex.slice(i, i + 2), 16);
  return [channel(1), channel(3), channel(5), hex.length > 7 ? channel(7) : 255];
}

export function rgbaToHex(color: Rgba): string {
  return '#' + color.map((c) => c.toString(16).padStart(2, '0')).join('');
}
