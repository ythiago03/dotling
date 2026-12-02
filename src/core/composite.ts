import { SIZE, type Layer } from './layer';

/** Compõe as camadas visíveis (alpha "over", sem premultiplicar o resultado). */
export function compositeLayers(
  layers: readonly Layer[],
  out = new Uint8ClampedArray(SIZE * SIZE * 4),
): Uint8ClampedArray {
  out.fill(0);
  for (const layer of layers) {
    if (!layer.visible || layer.opacity <= 0) continue;
    const src = layer.pixels;
    for (let i = 0; i < src.length; i += 4) {
      const srcA = (src[i + 3] / 255) * layer.opacity;
      if (srcA === 0) continue;
      const dstA = (out[i + 3] / 255) * (1 - srcA);
      const a = srcA + dstA;
      for (let c = 0; c < 3; c++)
        out[i + c] = Math.round((src[i + c] * srcA + out[i + c] * dstA) / a);
      out[i + 3] = Math.round(a * 255);
    }
  }
  return out;
}
