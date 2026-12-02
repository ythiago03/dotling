export const SIZE = 64;

export type Rgba = [number, number, number, number];
export type Slot = 'body' | 'hair' | 'face' | 'outfit' | 'accessory';
export const SLOTS: readonly Slot[] = ['body', 'hair', 'face', 'outfit', 'accessory'];

export interface Layer {
  id: string;
  name: string;
  visible: boolean;
  /** 0..1 */
  opacity: number;
  slot?: Slot;
  pixels: Uint8ClampedArray;
}

export function createLayer(name: string): Layer {
  return {
    id: crypto.randomUUID(),
    name,
    visible: true,
    opacity: 1,
    pixels: new Uint8ClampedArray(SIZE * SIZE * 4),
  };
}

export const pixelOffset = (x: number, y: number) => (y * SIZE + x) * 4;

export function getPixel(pixels: Uint8ClampedArray, x: number, y: number): Rgba {
  const i = pixelOffset(x, y);
  return [pixels[i], pixels[i + 1], pixels[i + 2], pixels[i + 3]];
}

export function setPixel(pixels: Uint8ClampedArray, x: number, y: number, color: Rgba): void {
  pixels.set(color, pixelOffset(x, y));
}
