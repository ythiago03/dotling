import { SIZE } from './layer';

export interface Point {
  x: number;
  y: number;
}

/** Célula da grade sob um ponto da tela, mesmo que fora do canvas. */
export function screenToCell(x: number, y: number, zoom: number, pan: Point): Point {
  return { x: Math.floor((x - pan.x) / zoom), y: Math.floor((y - pan.y) / zoom) };
}

export const inBounds = ({ x, y }: Point) => x >= 0 && y >= 0 && x < SIZE && y < SIZE;

export function screenToPixel(x: number, y: number, zoom: number, pan: Point): Point | null {
  const cell = screenToCell(x, y, zoom, pan);
  return inBounds(cell) ? cell : null;
}

export function bresenhamLine(from: Point, to: Point): Point[] {
  const dx = Math.abs(to.x - from.x);
  const dy = -Math.abs(to.y - from.y);
  const sx = from.x < to.x ? 1 : -1;
  const sy = from.y < to.y ? 1 : -1;
  let error = dx + dy;
  let { x, y } = from;
  const points: Point[] = [];
  for (;;) {
    points.push({ x, y });
    if (x === to.x && y === to.y) return points;
    const doubled = 2 * error;
    if (doubled >= dy) {
      error += dy;
      x += sx;
    }
    if (doubled <= dx) {
      error += dx;
      y += sy;
    }
  }
}

export function rectOutline(a: Point, b: Point): Point[] {
  const [left, right] = [Math.min(a.x, b.x), Math.max(a.x, b.x)];
  const [top, bottom] = [Math.min(a.y, b.y), Math.max(a.y, b.y)];
  const points: Point[] = [];
  for (let x = left; x <= right; x++) {
    points.push({ x, y: top });
    if (bottom !== top) points.push({ x, y: bottom });
  }
  for (let y = top + 1; y < bottom; y++) {
    points.push({ x: left, y });
    if (right !== left) points.push({ x: right, y });
  }
  return points;
}
