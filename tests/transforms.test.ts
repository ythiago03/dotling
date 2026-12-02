import { describe, expect, it } from 'vitest';
import { createDocument } from '../src/core/document';
import { Editor, type ToolId, type ToolOptions } from '../src/core/editor';
import { getPixel } from '../src/core/layer';

const RED = '#ff0000ff';
const BLUE = '#0000ffff';
const snapshot = (e: Editor) =>
  JSON.stringify({
    ...e.doc,
    updatedAt: '',
    layers: e.doc.layers.map((l) => ({ ...l, pixels: Array.from(l.pixels) })),
  });
function click(
  e: Editor,
  tool: ToolId,
  x: number,
  y: number,
  options?: Partial<ToolOptions>,
  color = RED,
) {
  e.pointerDown({ x, y }, tool, color, options);
  e.pointerUp();
}
const alpha = (e: Editor, x: number, y: number) => getPixel(e.activeLayer.pixels, x, y)[3];
const create = () => new Editor(createDocument('x'));

describe('simetria e transparência travada', () => {
  it('simetria pinta e apaga o espelho', () => {
    const e = create();
    click(e, 'pencil', 2, 5, { symmetry: true });
    expect([alpha(e, 2, 5), alpha(e, 61, 5)]).toEqual([255, 255]);
    click(e, 'eraser', 61, 5, { symmetry: true });
    expect([alpha(e, 2, 5), alpha(e, 61, 5)]).toEqual([0, 0]);
  });
  it('balde com simetria preenche a região espelhada', () => {
    const e = create();
    for (const x of [1, 3, 60, 62]) {
      e.pointerDown({ x, y: 0 }, 'line', RED);
      e.pointerMove({ x, y: 63 });
      e.pointerUp();
    }
    click(e, 'fill', 0, 0, { symmetry: true }, BLUE);
    expect([alpha(e, 0, 9), alpha(e, 63, 9), alpha(e, 30, 9)]).toEqual([255, 255, 0]);
  });
  it('travado, só repinta o que já tem cor; a borracha continua apagando', () => {
    const e = create();
    click(e, 'pencil', 1, 1);
    click(e, 'pencil', 1, 1, { size: 3, lockAlpha: true }, BLUE);
    expect(getPixel(e.activeLayer.pixels, 1, 1)).toEqual([0, 0, 255, 255]);
    expect(alpha(e, 0, 0)).toBe(0);
    click(e, 'fill', 10, 10, { lockAlpha: true });
    expect(alpha(e, 10, 10)).toBe(0);
    click(e, 'eraser', 1, 1, { lockAlpha: true });
    expect(alpha(e, 1, 1)).toBe(0);
  });
});

describe('espelhar, duplicar e mesclar', () => {
  it('espelha a camada ou só a seleção', () => {
    const e = create();
    click(e, 'pencil', 0, 0);
    e.flipHorizontal();
    expect([alpha(e, 0, 0), alpha(e, 63, 0)]).toEqual([0, 255]);
    e.undo();
    e.pointerDown({ x: 0, y: 0 }, 'select', RED);
    e.pointerMove({ x: 3, y: 0 });
    e.pointerUp();
    e.flipHorizontal();
    expect([alpha(e, 0, 0), alpha(e, 3, 0)]).toEqual([0, 255]);
    e.undo();
    expect(alpha(e, 0, 0)).toBe(255);
  });
  it('duplica a camada acima da original', () => {
    const e = create();
    e.updateLayer(e.activeLayer.id, { slot: 'hair' });
    click(e, 'pencil', 0, 0);
    const original = e.activeLayer;
    e.duplicateLayer(original.id);
    expect(e.activeLayer).toMatchObject({ name: 'Camada 1 cópia', slot: 'hair' });
    expect(e.doc.layers[1]).toBe(e.activeLayer);
    click(e, 'pencil', 1, 0);
    expect(getPixel(original.pixels, 1, 0)[3]).toBe(0);
    e.undo();
    e.undo();
    expect(e.doc.layers).toEqual([original]);
  });
  it('mesclar respeita a opacidade e desfazer restaura as duas', () => {
    const e = create();
    click(e, 'pencil', 0, 0, {}, BLUE);
    e.addLayer();
    click(e, 'pencil', 0, 0);
    e.updateLayer(e.activeLayer.id, { opacity: 0.5 });
    const before = snapshot(e);
    e.mergeDown(e.activeLayer.id);
    expect(e.doc.layers).toHaveLength(1);
    expect(getPixel(e.activeLayer.pixels, 0, 0)).toEqual([128, 0, 128, 255]);
    expect(e.activeLayer.opacity).toBe(1);
    e.undo();
    expect(snapshot(e)).toBe(before);
    e.redo();
    expect(e.doc.layers).toHaveLength(1);
  });
  it('não mescla a camada de fundo nem camadas ocultas', () => {
    const e = create();
    expect(e.canMergeDown(e.activeLayer.id)).toBe(false);
    e.addLayer();
    expect(e.canMergeDown(e.activeLayer.id)).toBe(true);
    e.updateLayer(e.doc.layers[0].id, { visible: false });
    expect(e.canMergeDown(e.activeLayer.id)).toBe(false);
    e.mergeDown(e.activeLayer.id);
    expect(e.doc.layers).toHaveLength(2);
  });
});
