import { inBounds, type Point } from './geometry';
import { SIZE } from './layer';

export interface Bounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Área escolhida do canvas. Imutável: toda mudança gera um objeto novo. */
export interface Selection {
  /** 1 byte por pixel, linha a linha. */
  readonly mask: Uint8Array;
  readonly bounds: Bounds;
}

export type Edge = [x1: number, y1: number, x2: number, y2: number];

const index = ({ x, y }: Point) => y * SIZE + x;

/** Ignora pontos fora do canvas; devolve null se não sobrar nenhum. */
export function maskFromPoints(points: readonly Point[]): Selection | null {
  const mask = new Uint8Array(SIZE * SIZE);
  let [left, top, right, bottom] = [SIZE, SIZE, -1, -1];
  for (const p of points) {
    if (!inBounds(p)) continue;
    mask[index(p)] = 1;
    [left, top] = [Math.min(left, p.x), Math.min(top, p.y)];
    [right, bottom] = [Math.max(right, p.x), Math.max(bottom, p.y)];
  }
  if (right < 0) return null;
  return { mask, bounds: { x: left, y: top, width: right - left + 1, height: bottom - top + 1 } };
}

export function rectSelection(a: Point, b: Point): Selection | null {
  const points: Point[] = [];
  const clamp = (v: number) => Math.max(0, Math.min(SIZE - 1, v));
  for (let y = clamp(Math.min(a.y, b.y)); y <= Math.max(a.y, b.y) && y < SIZE; y++) {
    for (let x = clamp(Math.min(a.x, b.x)); x <= Math.max(a.x, b.x) && x < SIZE; x++) {
      points.push({ x, y });
    }
  }
  return maskFromPoints(points);
}

export const selectAll = (): Selection =>
  rectSelection({ x: 0, y: 0 }, { x: SIZE - 1, y: SIZE - 1 })!;

export const contains = (selection: Selection, point: Point): boolean =>
  inBounds(point) && selection.mask[index(point)] === 1;

export function selectionPoints({ mask }: Selection): Point[] {
  const points: Point[] = [];
  mask.forEach((on, i) => {
    if (on) points.push({ x: i % SIZE, y: Math.floor(i / SIZE) });
  });
  return points;
}

export const translate = (selection: Selection, dx: number, dy: number): Selection | null =>
  maskFromPoints(selectionPoints(selection).map(({ x, y }) => ({ x: x + dx, y: y + dy })));

/** Espelha a seleção dentro do próprio retângulo envolvente. */
export function flipSelectionX(selection: Selection): Selection {
  const { x: left, width } = selection.bounds;
  return maskFromPoints(
    selectionPoints(selection).map(({ x, y }) => ({ x: 2 * left + width - 1 - x, y })),
  )!;
}

/** Lados de pixel que separam o que está dentro do que está fora, em coordenadas da grade. */
export function selectionEdges(selection: Selection): Edge[] {
  const edges: Edge[] = [];
  for (const { x, y } of selectionPoints(selection)) {
    if (!contains(selection, { x, y: y - 1 })) edges.push([x, y, x + 1, y]);
    if (!contains(selection, { x, y: y + 1 })) edges.push([x, y + 1, x + 1, y + 1]);
    if (!contains(selection, { x: x - 1, y })) edges.push([x, y, x, y + 1]);
    if (!contains(selection, { x: x + 1, y })) edges.push([x + 1, y, x + 1, y + 1]);
  }
  return edges;
}
