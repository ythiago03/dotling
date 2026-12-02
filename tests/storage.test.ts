import 'fake-indexeddb/auto';
import { decode } from 'fast-png';
import { describe, expect, it, vi } from 'vitest';
import { createDocument } from '../src/core/document';
import { createLayer, setPixel } from '../src/core/layer';
import { exportPng } from '../src/core/png';
import { fromJSON, toJSON } from '../src/core/serialization';
import { createAutosave } from '../src/persistence/autosave';
import { createRepository } from '../src/persistence/repository';

function sample() {
  const doc = createDocument('Mira');
  const hair = createLayer('Cabelo');
  hair.slot = 'hair';
  hair.opacity = 0.4;
  hair.visible = false;
  setPixel(hair.pixels, 5, 6, [10, 20, 30, 7]);
  setPixel(doc.layers[0].pixels, 0, 0, [255, 0, 0, 255]);
  doc.layers.push(hair);
  doc.palette.push('#12345678');
  return doc;
}

describe('serialização', () => {
  it('ida e volta é idêntica', () => {
    const doc = sample();
    expect(fromJSON(JSON.parse(JSON.stringify(toJSON(doc))))).toEqual(doc);
  });
  it('recusa versão desconhecida e dados quebrados', () => {
    const json = toJSON(sample());
    expect(() => fromJSON({ ...json, schemaVersion: 9 })).toThrow(/versão/);
    expect(() => fromJSON({ ...json, layers: [] })).toThrow();
    expect(() => fromJSON({ ...json, width: 32 })).toThrow();
    expect(() => fromJSON({ ...json, layers: [{ ...json.layers[0], pngBase64: 'xx' }] })).toThrow();
    expect(() => fromJSON(null)).toThrow();
  });
});

describe('png', () => {
  it('exporta em escala, com transparência e sem camadas ocultas', () => {
    const image = decode(exportPng(sample(), 4));
    expect([image.width, image.height, image.channels]).toEqual([256, 256, 4]);
    const at = (x: number, y: number) =>
      Array.from(image.data.slice((y * 256 + x) * 4).slice(0, 4));
    expect(at(3, 3)).toEqual([255, 0, 0, 255]);
    expect(at(4, 0)[3]).toBe(0);
    expect(at(20, 24)[3]).toBe(0);
  });
});

describe('repositório', () => {
  it('salva, lista, duplica, renomeia e exclui documento e miniatura', async () => {
    const repo = createRepository('test-repo');
    const doc = sample();
    await repo.save(doc);
    expect(await repo.load(doc.id)).toEqual(doc);
    const copy = await repo.duplicate(doc.id);
    expect(copy.id).not.toBe(doc.id);
    await repo.rename(copy.id, 'Outra');
    const list = await repo.list();
    expect(list.map((c) => c.name).sort()).toEqual(['Mira', 'Outra']);
    expect(list[0].thumbnail).toMatch(/^data:image\/png;base64,/);
    await repo.remove(doc.id);
    expect(await repo.load(doc.id)).toBeNull();
    expect((await repo.list()).map((c) => c.id)).toEqual([copy.id]);
    expect(await repo.hasThumbnail(doc.id)).toBe(false);
  });
});

describe('autosave', () => {
  it('agrupa mudanças, grava no flush e tenta de novo após falha', async () => {
    vi.useFakeTimers();
    let fail = false;
    const save = vi.fn(async () => {
      if (fail) throw new Error('cheio');
    });
    const states: string[] = [];
    const auto = createAutosave(save, (s) => states.push(s), 1000);
    auto.touch();
    auto.touch();
    await vi.advanceTimersByTimeAsync(1000);
    expect(save).toHaveBeenCalledTimes(1);
    expect(auto.dirty).toBe(false);
    fail = true;
    auto.touch();
    await auto.flush();
    expect(auto.dirty).toBe(true);
    expect(states.at(-1)).toBe('error');
    fail = false;
    await auto.flush();
    expect(auto.dirty).toBe(false);
    vi.useRealTimers();
  });
});
