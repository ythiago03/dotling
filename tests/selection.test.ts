import { describe, expect, it } from 'vitest';
import { diffPatch } from '../src/core/commands/pixelPatch';
import { createDocument } from '../src/core/document';
import { Editor, type ToolId } from '../src/core/editor';
import { getPixel } from '../src/core/layer';
import {
  contains,
  flipSelectionX,
  rectSelection,
  selectionEdges,
  translate,
} from '../src/core/selection';
import { flipX } from '../src/core/transform';

const RED = '#ff0000ff';
const snapshot = (e: Editor) =>
  JSON.stringify({
    ...e.doc,
    updatedAt: '',
    layers: e.doc.layers.map((l) => ({ ...l, pixels: Array.from(l.pixels) })),
  });
function drag(e: Editor, tool: ToolId, from: [number, number], to = from) {
  e.pointerDown({ x: from[0], y: from[1] }, tool, RED);
  e.pointerMove({ x: to[0], y: to[1] });
  e.pointerUp();
}
const alpha = (e: Editor, x: number, y: number) => getPixel(e.activeLayer.pixels, x, y)[3];
const create = () => new Editor(createDocument('x'));

describe('geometria da seleção', () => {
  it('retângulo é normalizado e cortado nas bordas', () => {
    const s = rectSelection({ x: 70, y: 3 }, { x: 62, y: 1 })!;
    expect(s.bounds).toEqual({ x: 62, y: 1, width: 2, height: 3 });
    expect(contains(s, { x: 63, y: 3 })).toBe(true);
    expect(contains(s, { x: 61, y: 3 })).toBe(false);
    expect(rectSelection({ x: -5, y: -5 }, { x: -1, y: -1 })).toBeNull();
  });
  it('contorno, deslocamento e espelho', () => {
    const s = rectSelection({ x: 0, y: 0 }, { x: 1, y: 0 })!;
    expect(selectionEdges(s)).toHaveLength(6);
    expect(translate(s, 3, 2)!.bounds).toEqual({ x: 3, y: 2, width: 2, height: 1 });
    expect(translate(s, -2, 0)).toBeNull();
    expect(flipSelectionX(s).bounds).toEqual(s.bounds);
  });
  it('flipX espelha o canvas; diffPatch sem mudança é null', () => {
    const pixels = new Uint8ClampedArray(64 * 64 * 4);
    pixels.set([1, 2, 3, 4], 0);
    expect(getPixel(flipX(pixels), 63, 0)).toEqual([1, 2, 3, 4]);
    expect(diffPatch('a', pixels, pixels.slice())).toBeNull();
  });
});

describe('seleção no editor', () => {
  it('arraste seleciona, clique limpa, nada vai para o histórico', () => {
    const e = create();
    drag(e, 'select', [2, 2], [4, 4]);
    expect(e.selection!.bounds).toEqual({ x: 2, y: 2, width: 3, height: 3 });
    drag(e, 'select', [20, 20]);
    expect(e.selection).toBeNull();
    e.selectAll();
    expect(e.selection!.bounds.width).toBe(64);
    e.deselect();
    expect(e.selection).toBeNull();
    expect(e.canUndo).toBe(false);
  });
  it('pintura e balde ficam restritos à seleção', () => {
    const e = create();
    drag(e, 'select', [0, 0], [3, 3]);
    drag(e, 'pencil', [0, 1], [10, 1]);
    expect([alpha(e, 3, 1), alpha(e, 4, 1)]).toEqual([255, 0]);
    drag(e, 'fill', [0, 0]);
    expect([alpha(e, 3, 3), alpha(e, 4, 4)]).toEqual([255, 0]);
  });
  it('mover desloca pixels e seleção; desfazer volta byte a byte', () => {
    const e = create();
    drag(e, 'pencil', [1, 1]);
    drag(e, 'pencil', [30, 30]);
    drag(e, 'select', [0, 0], [3, 3]);
    const before = snapshot(e);
    drag(e, 'move', [2, 2], [12, 7]);
    expect([alpha(e, 1, 1), alpha(e, 11, 6), alpha(e, 30, 30)]).toEqual([0, 255, 255]);
    expect(e.selection!.bounds).toEqual({ x: 10, y: 5, width: 4, height: 4 });
    e.undo();
    expect(snapshot(e)).toBe(before);
    expect(e.selection!.bounds).toEqual({ x: 0, y: 0, width: 4, height: 4 });
    e.redo();
    expect(alpha(e, 11, 6)).toBe(255);
    expect(e.selection!.bounds.x).toBe(10);
  });
  it('a ferramenta de seleção arrasta quando o clique é dentro dela', () => {
    const e = create();
    drag(e, 'pencil', [1, 1]);
    drag(e, 'select', [0, 0], [3, 3]);
    drag(e, 'select', [1, 1], [5, 1]);
    expect(alpha(e, 5, 1)).toBe(255);
  });
  it('mover sem seleção desloca a camada e corta o que sai', () => {
    const e = create();
    drag(e, 'pencil', [1, 1]);
    drag(e, 'pencil', [60, 1]);
    drag(e, 'move', [0, 0], [10, 0]);
    expect(alpha(e, 11, 1)).toBe(255);
    expect(e.activeLayer.pixels.filter((v, i) => i % 4 === 3 && v > 0)).toHaveLength(1);
  });
  it('varinha pega só a região contígua', () => {
    const e = create();
    drag(e, 'pencil', [1, 1], [3, 1]);
    drag(e, 'pencil', [10, 10]);
    drag(e, 'wand', [2, 1]);
    expect(e.selection!.bounds).toEqual({ x: 1, y: 1, width: 3, height: 1 });
  });
  it('recortar e colar cria uma camada nova com os pixels', () => {
    const e = create();
    drag(e, 'pencil', [1, 1]);
    const original = e.activeLayer;
    drag(e, 'select', [0, 0], [3, 3]);
    e.cut();
    expect(alpha(e, 1, 1)).toBe(0);
    e.deselect();
    expect(e.hasClipboard).toBe(true);
    expect(e.paste()).toBe(true);
    expect(e.doc.layers).toHaveLength(2);
    expect(e.activeLayer.name).toBe('Colagem');
    expect(alpha(e, 1, 1)).toBe(255);
    expect(e.selection!.bounds.width).toBe(4);
    e.undo();
    expect(e.activeLayer).toBe(original);
    expect(e.selection).toBeNull();
  });
  it('apagar a seleção é desfazível; camada oculta não muda', () => {
    const e = create();
    drag(e, 'pencil', [1, 1]);
    e.selectAll();
    e.updateLayer(e.activeLayer.id, { visible: false });
    e.deleteSelection();
    expect(alpha(e, 1, 1)).toBe(255);
    expect(e.pointerDown({ x: 1, y: 1 }, 'move', RED)).toBe(false);
    e.undo();
    e.deleteSelection();
    expect(alpha(e, 1, 1)).toBe(0);
    e.undo();
    expect(alpha(e, 1, 1)).toBe(255);
  });
});
