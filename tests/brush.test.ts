import { describe, expect, it } from 'vitest';
import { brushStamp, mirrorX } from '../src/core/brush';
import { createDocument } from '../src/core/document';
import { Editor } from '../src/core/editor';
import { getPixel } from '../src/core/layer';

const RED = '#ff0000ff';
const painted = (e: Editor) => e.activeLayer.pixels.filter((v, i) => i % 4 === 3 && v > 0).length;

describe('pincel', () => {
  it('carimba um quadrado em volta do centro', () => {
    expect(brushStamp({ x: 5, y: 5 }, 1)).toEqual([{ x: 5, y: 5 }]);
    const three = brushStamp({ x: 5, y: 5 }, 3);
    expect(three).toHaveLength(9);
    expect(three[0]).toEqual({ x: 4, y: 4 });
    expect(brushStamp({ x: 5, y: 5 }, 2)[0]).toEqual({ x: 5, y: 5 });
  });
  it('espelha no eixo central', () => {
    expect(mirrorX({ x: 0, y: 7 })).toEqual({ x: 63, y: 7 });
    expect(mirrorX({ x: 32, y: 0 })).toEqual({ x: 31, y: 0 });
  });
  it('pincel 3 pinta 3×3 em um único comando, cortado nas bordas', () => {
    const e = new Editor(createDocument('x'));
    e.pointerDown({ x: 10, y: 10 }, 'pencil', RED, { size: 3 });
    e.pointerUp();
    expect(painted(e)).toBe(9);
    e.pointerDown({ x: 0, y: 0 }, 'pencil', RED, { size: 3 });
    e.pointerUp();
    expect(painted(e)).toBe(13);
    e.undo();
    e.undo();
    expect(painted(e)).toBe(0);
    expect(e.canUndo).toBe(false);
  });
  it('vale para linha (prévia e gravação) e borracha', () => {
    const e = new Editor(createDocument('x'));
    e.pointerDown({ x: 5, y: 5 }, 'line', RED, { size: 2 });
    e.pointerMove({ x: 9, y: 5 });
    expect(e.preview?.points).toHaveLength(12);
    e.pointerUp();
    expect(painted(e)).toBe(12);
    e.pointerDown({ x: 5, y: 5 }, 'eraser', RED, { size: 2 });
    e.pointerUp();
    expect(getPixel(e.activeLayer.pixels, 6, 6)[3]).toBe(0);
    expect(painted(e)).toBe(8);
  });
  it('mão não desenha', () => {
    const e = new Editor(createDocument('x'));
    e.pointerDown({ x: 1, y: 1 }, 'hand', RED);
    e.pointerUp();
    expect(e.canUndo).toBe(false);
  });
});
