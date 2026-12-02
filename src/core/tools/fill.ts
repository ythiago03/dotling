import { pixelOffset, SIZE } from '../layer';
import type { Point } from '../geometry';

/** Flood fill 4-vizinhos, iterativo: devolve a região de cor idêntica a partir de `start`. */
export function floodRegion(pixels: Uint8ClampedArray, start: Point): Point[] {
  const target = pixelOffset(start.x, start.y);
  const matches = (x: number, y: number) => {
    const i = pixelOffset(x, y);
    return [0, 1, 2, 3].every((c) => pixels[i + c] === pixels[target + c]);
  };
  const seen = new Uint8Array(SIZE * SIZE);
  const stack: Point[] = [start];
  const region: Point[] = [];
  seen[start.y * SIZE + start.x] = 1;
  while (stack.length) {
    const point = stack.pop()!;
    region.push(point);
    const { x, y } = point;
    for (const [nx, ny] of [
      [x + 1, y],
      [x - 1, y],
      [x, y + 1],
      [x, y - 1],
    ]) {
      if (nx < 0 || ny < 0 || nx >= SIZE || ny >= SIZE) continue;
      if (seen[ny * SIZE + nx] || !matches(nx, ny)) continue;
      seen[ny * SIZE + nx] = 1;
      stack.push({ x: nx, y: ny });
    }
  }
  return region;
}
