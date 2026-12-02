import { describe, expect, it } from 'vitest';
import { compositeLayers } from '../src/core/composite';
import { createDocument } from '../src/core/document';
import { Editor, type ToolId } from '../src/core/editor';
import { getPixel } from '../src/core/layer';

const RED = '#ff0000ff';
const snapshot = (e: Editor) =>
  JSON.stringify({
    ...e.doc,
    updatedAt: '',
    layers: e.doc.layers.map((l) => ({ ...l, pixels: Array.from(l.pixels) })),
  });

function stroke(e: Editor, tool: ToolId, points: [number, number][], color = RED) {
  e.pointerDown({ x: points[0][0], y: points[0][1] }, tool, color);
  for (const [x, y] of points.slice(1)) e.pointerMove({ x, y });
  e.pointerUp();
}
const active = (e: Editor) => e.activeLayer;

describe('ferramentas e histórico', () => {
  it('lápis interpola movimentos rápidos e vira um único comando', () => {
    const e = new Editor(createDocument('x'));
    stroke(e, 'pencil', [
      [0, 0],
      [10, 0],
    ]);
    for (let x = 0; x <= 10; x++)
      expect(getPixel(active(e).pixels, x, 0)).toEqual([255, 0, 0, 255]);
    e.undo();
    expect(active(e).pixels.every((v) => v === 0)).toBe(true);
    expect(e.canUndo).toBe(false);
  });

  it('N traços + N undos voltam byte a byte; redo reaplica', () => {
    const e = new Editor(createDocument('x'));
    const initial = snapshot(e);
    stroke(e, 'pencil', [
      [1, 1],
      [20, 9],
      [1, 1],
    ]);
    stroke(
      e,
      'rect',
      [
        [0, 0],
        [30, 30],
      ],
      '#00ff00ff',
    );
    stroke(e, 'fill', [[2, 20]], '#0000ffff');
    stroke(e, 'line', [
      [0, 63],
      [63, 0],
    ]);
    stroke(e, 'eraser', [
      [0, 0],
      [30, 0],
    ]);
    const final = snapshot(e);
    for (let i = 0; i < 5; i++) e.undo();
    expect(snapshot(e)).toBe(initial);
    for (let i = 0; i < 5; i++) e.redo();
    expect(snapshot(e)).toBe(final);
  });

  it('traço sem mudança não entra no histórico', () => {
    const e = new Editor(createDocument('x'));
    stroke(e, 'eraser', [[1, 1]]);
    stroke(e, 'pencil', [[-5, -5]]);
    expect(e.canUndo).toBe(false);
  });

  it('comando novo limpa o redo e o limite é 100', () => {
    const e = new Editor(createDocument('x'));
    stroke(e, 'pencil', [[0, 0]]);
    e.undo();
    stroke(e, 'pencil', [[1, 0]]);
    expect(e.canRedo).toBe(false);
    for (let i = 0; i < 120; i++) stroke(e, 'pencil', [[i % 64, 2 + Math.floor(i / 64)]]);
    let undos = 0;
    while (e.canUndo) {
      e.undo();
      undos++;
    }
    expect(undos).toBe(100);
  });

  it('balde respeita região fechada, borda do canvas e ignora cor igual', () => {
    const e = new Editor(createDocument('x'));
    stroke(e, 'rect', [
      [2, 2],
      [6, 6],
    ]);
    stroke(e, 'fill', [[3, 3]], '#0000ffff');
    expect(getPixel(active(e).pixels, 5, 5)).toEqual([0, 0, 255, 255]);
    expect(getPixel(active(e).pixels, 7, 7)).toEqual([0, 0, 0, 0]);
    stroke(e, 'fill', [[0, 0]], '#00ff00ff');
    expect(getPixel(active(e).pixels, 63, 63)).toEqual([0, 255, 0, 255]);
    expect(getPixel(active(e).pixels, 4, 4)).toEqual([0, 0, 255, 255]);
    e.undo();
    e.undo();
    e.undo();
    stroke(e, 'pencil', [[0, 0]]);
    stroke(e, 'fill', [[0, 0]]);
    e.undo();
    expect(e.canUndo).toBe(false);
  });

  it('linha e retângulo só gravam no soltar, com prévia antes', () => {
    const e = new Editor(createDocument('x'));
    e.pointerDown({ x: 0, y: 0 }, 'line', RED);
    e.pointerMove({ x: 4, y: 0 });
    expect(e.preview?.points).toHaveLength(5);
    expect(getPixel(active(e).pixels, 2, 0)[3]).toBe(0);
    e.pointerUp();
    expect(e.preview).toBeNull();
    expect(getPixel(active(e).pixels, 2, 0)[3]).toBe(255);
  });

  it('conta-gotas devolve a cor visível sem criar comando', () => {
    const e = new Editor(createDocument('x'));
    stroke(e, 'pencil', [[1, 1]]);
    expect(e.pickColor({ x: 1, y: 1 })).toBe(RED);
    expect(e.pickColor({ x: 9, y: 9 })).toBeNull();
    e.undo();
    expect(e.canUndo).toBe(false);
  });

  it('desfazer no meio de um traço encerra o traço antes', () => {
    const e = new Editor(createDocument('x'));
    e.pointerDown({ x: 0, y: 0 }, 'pencil', RED);
    e.undo();
    e.pointerMove({ x: 5, y: 0 });
    expect(active(e).pixels.every((v) => v === 0)).toBe(true);
  });
});

describe('camadas', () => {
  it('adicionar, mover e remover são desfazíveis', () => {
    const e = new Editor(createDocument('x'));
    const initial = snapshot(e);
    e.addLayer();
    stroke(e, 'pencil', [[0, 0]]);
    e.moveLayer(e.activeLayer.id, -1);
    expect(e.doc.layers[0]).toBe(e.activeLayer);
    e.removeLayer(e.activeLayer.id);
    expect(e.doc.layers).toHaveLength(1);
    for (let i = 0; i < 4; i++) e.undo();
    expect(snapshot(e)).toBe(initial);
  });

  it('não remove a última camada', () => {
    const e = new Editor(createDocument('x'));
    e.removeLayer(e.activeLayer.id);
    expect(e.doc.layers).toHaveLength(1);
    expect(e.canUndo).toBe(false);
  });

  it('nome, visibilidade, opacidade e slot são desfazíveis', () => {
    const e = new Editor(createDocument('x'));
    const id = e.activeLayer.id;
    const initial = snapshot(e);
    e.updateLayer(id, { name: 'Cabelo' });
    e.updateLayer(id, { visible: false });
    e.previewOpacity(id, 0.7);
    e.previewOpacity(id, 0.3);
    e.commitOpacity();
    e.updateLayer(id, { slot: 'hair' });
    expect(e.activeLayer).toMatchObject({ name: 'Cabelo', opacity: 0.3, slot: 'hair' });
    for (let i = 0; i < 4; i++) e.undo();
    expect(snapshot(e)).toBe(initial);
    expect(e.canUndo).toBe(false);
  });

  it('desenha só na camada ativa; camada oculta não aparece nem aceita traço', () => {
    const e = new Editor(createDocument('x'));
    e.addLayer();
    stroke(e, 'pencil', [[0, 0]]);
    expect(e.doc.layers[0].pixels.every((v) => v === 0)).toBe(true);
    e.updateLayer(e.activeLayer.id, { visible: false });
    expect(getPixel(compositeLayers(e.doc.layers), 0, 0)[3]).toBe(0);
    expect(e.pointerDown({ x: 1, y: 1 }, 'pencil', RED)).toBe(false);
  });
});
