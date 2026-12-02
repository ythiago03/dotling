import { describe, expect, it } from 'vitest';
import { compositeLayers } from '../src/core/composite';
import { createDocument } from '../src/core/document';
import { bresenhamLine, rectOutline, screenToCell, screenToPixel } from '../src/core/geometry';
import { createLayer, getPixel, setPixel } from '../src/core/layer';

describe('geometria', () => {
  it('converte tela em pixel considerando zoom e pan', () => {
    expect(screenToPixel(25, 35, 10, { x: 5, y: 5 })).toEqual({ x: 2, y: 3 });
  });
  it('devolve null fora do canvas', () => {
    expect(screenToPixel(4, 20, 10, { x: 5, y: 5 })).toBeNull();
    expect(screenToPixel(5 + 640, 20, 10, { x: 5, y: 5 })).toBeNull();
    expect(screenToCell(4, 5, 10, { x: 5, y: 5 })).toEqual({ x: -1, y: 0 });
  });
  it('linha de Bresenham não deixa buracos', () => {
    const points = bresenhamLine({ x: 0, y: 0 }, { x: 5, y: 2 });
    expect(points).toHaveLength(6);
    expect(points[0]).toEqual({ x: 0, y: 0 });
    expect(points[5]).toEqual({ x: 5, y: 2 });
  });
  it('retângulo é só contorno, sem pontos repetidos', () => {
    const points = rectOutline({ x: 3, y: 3 }, { x: 0, y: 0 });
    expect(points).toHaveLength(12);
    expect(new Set(points.map((p) => `${p.x},${p.y}`)).size).toBe(12);
    expect(rectOutline({ x: 1, y: 1 }, { x: 1, y: 1 })).toHaveLength(1);
  });
});

describe('documento e composição', () => {
  it('cria 64x64 com uma camada ativa', () => {
    const doc = createDocument('Ana');
    expect(doc.schemaVersion).toBe(1);
    expect([doc.width, doc.height]).toEqual([64, 64]);
    expect(doc.layers).toHaveLength(1);
    expect(doc.activeLayerId).toBe(doc.layers[0].id);
  });
  it('lê e escreve pixels', () => {
    const layer = createLayer('a');
    setPixel(layer.pixels, 3, 4, [1, 2, 3, 4]);
    expect(getPixel(layer.pixels, 3, 4)).toEqual([1, 2, 3, 4]);
  });
  it('compõe com alpha, opacidade e visibilidade', () => {
    const bottom = createLayer('b');
    const top = createLayer('t');
    setPixel(bottom.pixels, 0, 0, [0, 0, 255, 255]);
    setPixel(top.pixels, 0, 0, [255, 0, 0, 255]);
    top.opacity = 0.5;
    expect(getPixel(compositeLayers([bottom, top]), 0, 0)).toEqual([128, 0, 128, 255]);
    top.visible = false;
    expect(getPixel(compositeLayers([bottom, top]), 0, 0)).toEqual([0, 0, 255, 255]);
  });
});
