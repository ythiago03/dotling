import { describe, expect, it } from 'vitest';
import { createDocument } from '../src/core/document';
import { Editor, type ToolId } from '../src/core/editor';
import { getPixel } from '../src/core/layer';

const RED = '#ff0000ff';
const BLUE = '#0000ffff';
function drag(e: Editor, tool: ToolId, from: [number, number], to = from, color = RED) {
  e.pointerDown({ x: from[0], y: from[1] }, tool, color);
  e.pointerMove({ x: to[0], y: to[1] });
  e.pointerUp();
}
const at = (e: Editor, x: number, y: number) => {
  const [r, , b, a] = getPixel(e.activeLayer.pixels, x, y);
  return a === 0 ? '.' : r ? 'R' : b ? 'B' : '?';
};

/** Um pixel vermelho selecionado e arrastado para cima de um azul. */
function movedOverBlue() {
  const e = new Editor(createDocument('x'));
  drag(e, 'pencil', [1, 1]);
  drag(e, 'pencil', [12, 2], [12, 2], BLUE);
  drag(e, 'select', [0, 0], [3, 3]);
  drag(e, 'move', [1, 1], [11, 1]); // seleção agora cobre x 10..13, com o azul dentro
  return e;
}

describe('o que foi selecionado continua sendo o único conteúdo arrastado', () => {
  it('arrastar de novo não leva os pixels que ficaram por baixo', () => {
    const e = movedOverBlue();
    drag(e, 'move', [11, 1], [31, 1]);
    expect([at(e, 31, 1), at(e, 32, 2), at(e, 12, 2), at(e, 11, 1)]).toEqual(['R', '.', 'B', '.']);
  });
  it('continua valendo depois de desfazer e refazer', () => {
    const e = movedOverBlue();
    drag(e, 'move', [11, 1], [31, 1]);
    e.undo();
    drag(e, 'move', [11, 1], [41, 1]);
    expect([at(e, 41, 1), at(e, 12, 2), at(e, 42, 2)]).toEqual(['R', 'B', '.']);
    e.undo();
    e.redo();
    drag(e, 'move', [41, 1], [21, 1]);
    expect([at(e, 21, 1), at(e, 12, 2)]).toEqual(['R', 'B']);
  });
  it('o que se pinta dentro da seleção passa a ir junto', () => {
    const e = movedOverBlue();
    drag(e, 'pencil', [13, 3]);
    drag(e, 'move', [11, 1], [31, 1]);
    expect([at(e, 33, 3), at(e, 13, 3), at(e, 12, 2)]).toEqual(['R', '.', 'B']);
  });
  it('espelhar, copiar e apagar também ignoram o que está por baixo', () => {
    const e = movedOverBlue();
    e.flipHorizontal();
    expect([at(e, 12, 1), at(e, 12, 2)]).toEqual(['R', 'B']);
    drag(e, 'move', [11, 1], [31, 1]);
    expect([at(e, 32, 1), at(e, 12, 2)]).toEqual(['R', 'B']);
    e.copy();
    e.deleteSelection();
    expect([at(e, 32, 1), at(e, 12, 2)]).toEqual(['.', 'B']);
    e.undo();
    e.undo();
    e.deleteSelection();
    expect([at(e, 12, 1), at(e, 12, 2)]).toEqual(['.', 'B']);
    e.paste();
    expect([at(e, 32, 1), at(e, 31, 2)]).toEqual(['R', '.']);
  });
  it('selecionar de novo pega tudo o que estiver na área', () => {
    const e = movedOverBlue();
    e.deselect();
    drag(e, 'select', [10, 0], [13, 3]);
    drag(e, 'move', [11, 1], [31, 1]);
    expect([at(e, 31, 1), at(e, 32, 2), at(e, 12, 2)]).toEqual(['R', 'B', '.']);
  });
});
