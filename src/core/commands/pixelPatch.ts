import type { Command } from '../history';
import type { Rgba } from '../layer';

/** Acumula as mudanças de um traço, guardando a cor original de cada pixel uma única vez. */
export class PixelRecorder {
  private before = new Map<number, Rgba>();

  constructor(
    private readonly layerId: string,
    private readonly pixels: Uint8ClampedArray,
  ) {}

  paint(offset: number, color: Rgba): void {
    if (!this.before.has(offset)) this.before.set(offset, this.read(offset));
    this.pixels.set(color, offset);
  }

  /** Devolve null quando o traço não mudou nada. */
  finish(): Command | null {
    const offsets: number[] = [];
    const before: number[] = [];
    const after: number[] = [];
    for (const [offset, original] of this.before) {
      const current = this.read(offset);
      if (current.every((v, i) => v === original[i])) continue;
      offsets.push(offset);
      before.push(...original);
      after.push(...current);
    }
    return offsets.length ? pixelPatch(this.layerId, offsets, before, after) : null;
  }

  private read(offset: number): Rgba {
    const p = this.pixels;
    return [p[offset], p[offset + 1], p[offset + 2], p[offset + 3]];
  }
}

function pixelPatch(
  layerId: string,
  offsets: number[],
  before: number[],
  after: number[],
): Command {
  const write =
    (values: number[]): Command['apply'] =>
    (doc) => {
      const layer = doc.layers.find((l) => l.id === layerId);
      if (!layer) return;
      offsets.forEach((offset, i) => layer.pixels.set(values.slice(i * 4, i * 4 + 4), offset));
    };
  return { apply: write(after), revert: write(before) };
}

/** Compara dois buffers inteiros e devolve o patch esparso, ou null se forem iguais. */
export function diffPatch(
  layerId: string,
  before: Uint8ClampedArray,
  after: Uint8ClampedArray,
): Command | null {
  const offsets: number[] = [];
  const was: number[] = [];
  const is: number[] = [];
  for (let i = 0; i < before.length; i += 4) {
    if ([0, 1, 2, 3].every((c) => before[i + c] === after[i + c])) continue;
    offsets.push(i);
    was.push(...before.subarray(i, i + 4));
    is.push(...after.subarray(i, i + 4));
  }
  return offsets.length ? pixelPatch(layerId, offsets, was, is) : null;
}
