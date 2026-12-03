import { describe, expect, it, vi } from 'vitest';
import { createDocument } from '../src/core/document';
import { Editor } from '../src/core/editor';
import { createManualSave } from '../src/persistence/manualSave';

describe('salvamento manual', () => {
  it('só grava quando pedido', async () => {
    const save = vi.fn(async () => {});
    const manual = createManualSave(save, () => {});
    manual.touch();
    manual.touch();
    expect([manual.dirty, save.mock.calls.length]).toEqual([true, 0]);
    expect(await manual.save()).toBe(true);
    expect([manual.dirty, save.mock.calls.length]).toEqual([false, 1]);
  });
  it('falha mantém as alterações pendentes e permite tentar de novo', async () => {
    let fail = true;
    const states: string[] = [];
    const manual = createManualSave(
      async () => {
        if (fail) throw new Error('cheio');
      },
      (s) => states.push(s),
    );
    manual.touch();
    expect(await manual.save()).toBe(false);
    expect([manual.dirty, states.at(-1)]).toEqual([true, 'error']);
    fail = false;
    expect(await manual.save()).toBe(true);
    expect(states.at(-1)).toBe('saved');
  });
  it('edição feita durante a gravação continua pendente', async () => {
    let finish = () => {};
    const manual = createManualSave(
      () => new Promise<void>((resolve) => (finish = resolve)),
      () => {},
    );
    manual.touch();
    const saving = manual.save();
    manual.touch();
    finish();
    expect(await saving).toBe(false);
    expect(manual.dirty).toBe(true);
  });
  it('trocar de camada ativa não conta como alteração', () => {
    const editor = new Editor(createDocument('x'));
    editor.addLayer();
    const changes = editor.changes;
    editor.setActiveLayer(editor.doc.layers[0].id);
    expect(editor.changes).toBe(changes);
  });
});
