import type { Point } from './geometry';
import { SIZE } from './layer';

export const MAX_BRUSH = 8;

/** Pixels cobertos por um pincel quadrado; nos tamanhos pares o excesso vai para baixo e direita. */
export function brushStamp(center: Point, size: number): Point[] {
  const start = -Math.floor((size - 1) / 2);
  const points: Point[] = [];
  for (let dy = 0; dy < size; dy++) {
    for (let dx = 0; dx < size; dx++) {
      points.push({ x: center.x + start + dx, y: center.y + start + dy });
    }
  }
  return points;
}

/** Reflexo no eixo vertical que passa pelo meio do canvas. */
export const mirrorX = ({ x, y }: Point): Point => ({ x: SIZE - 1 - x, y });
