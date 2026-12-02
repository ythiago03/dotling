import { SIZE } from './layer';
import type { Bounds } from './selection';

// Funções puras sobre buffers RGBA do canvas. `mask` nula significa "o canvas inteiro".

/** Cópia só com os pixels marcados; o resto fica transparente. */
export function liftMasked(pixels: Uint8ClampedArray, mask: Uint8Array | null): Uint8ClampedArray {
  const lifted = new Uint8ClampedArray(pixels.length);
  for (let i = 0; i < SIZE * SIZE; i++) {
    if (!mask || mask[i]) lifted.set(pixels.subarray(i * 4, i * 4 + 4), i * 4);
  }
  return lifted;
}

export function clearMasked(pixels: Uint8ClampedArray, mask: Uint8Array | null): void {
  for (let i = 0; i < SIZE * SIZE; i++) {
    if (!mask || mask[i]) pixels.fill(0, i * 4, i * 4 + 4);
  }
}

/** Carimba o que foi levantado, deslocado. Transparentes não apagam o destino. */
export function stampAt(
  pixels: Uint8ClampedArray,
  lifted: Uint8ClampedArray,
  dx: number,
  dy: number,
): void {
  for (let i = 0; i < SIZE * SIZE; i++) {
    if (!lifted[i * 4 + 3]) continue;
    const x = (i % SIZE) + dx;
    const y = Math.floor(i / SIZE) + dy;
    if (x < 0 || y < 0 || x >= SIZE || y >= SIZE) continue;
    pixels.set(lifted.subarray(i * 4, i * 4 + 4), (y * SIZE + x) * 4);
  }
}

/** Devolve um buffer novo com a área marcada espelhada dentro de `bounds`. */
export function flipX(
  pixels: Uint8ClampedArray,
  mask: Uint8Array | null = null,
  bounds: Bounds = { x: 0, y: 0, width: SIZE, height: SIZE },
): Uint8ClampedArray {
  const out = pixels.slice();
  clearMasked(out, mask);
  for (let i = 0; i < SIZE * SIZE; i++) {
    if ((mask && !mask[i]) || !pixels[i * 4 + 3]) continue;
    const x = 2 * bounds.x + bounds.width - 1 - (i % SIZE);
    const y = Math.floor(i / SIZE);
    out.set(pixels.subarray(i * 4, i * 4 + 4), (y * SIZE + x) * 4);
  }
  return out;
}
