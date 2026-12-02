import { decode, encode } from 'fast-png';
import { compositeLayers } from './composite';
import type { CharacterDocument } from './document';
import { SIZE } from './layer';

// fast-png em vez do canvas: o canvas premultiplica o alpha e altera cores semitransparentes.

export function encodePng(pixels: Uint8ClampedArray, size: number): Uint8Array {
  return encode({ width: size, height: size, data: pixels, depth: 8, channels: 4 });
}

export function decodePng(bytes: Uint8Array): Uint8ClampedArray {
  const image = decode(bytes);
  if (image.width !== SIZE || image.height !== SIZE || image.channels !== 4 || image.depth !== 8) {
    throw new Error('Camada com imagem em formato inesperado.');
  }
  return new Uint8ClampedArray(image.data);
}

export function scalePixels(pixels: Uint8ClampedArray, scale: number): Uint8ClampedArray {
  const size = SIZE * scale;
  const out = new Uint8ClampedArray(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const from = (Math.floor(y / scale) * SIZE + Math.floor(x / scale)) * 4;
      out.set(pixels.subarray(from, from + 4), (y * size + x) * 4);
    }
  }
  return out;
}

export function exportPng(doc: CharacterDocument, scale = 1): Uint8Array {
  return encodePng(scalePixels(compositeLayers(doc.layers), scale), SIZE * scale);
}

export function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

export function fromBase64(text: string): Uint8Array {
  return Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
}
