import type { CharacterDocument } from '../core/document';
import { exportPng, toBase64 } from '../core/png';
import { fromJSON, toJSON } from '../core/serialization';
import { openDatabase } from './db';

export interface CharacterSummary {
  id: string;
  name: string;
  updatedAt: string;
  thumbnail: string;
}

export function createRepository(dbName = 'dotling') {
  let connection: ReturnType<typeof openDatabase> | undefined;
  const open = () => (connection ??= openDatabase(dbName));

  async function save(doc: CharacterDocument): Promise<void> {
    // Serializa antes de abrir a transação: o documento pode continuar sendo editado.
    const record = toJSON(doc);
    const dataUrl = `data:image/png;base64,${toBase64(exportPng(doc))}`;
    const tx = (await open()).transaction(['characters', 'thumbnails'], 'readwrite');
    await Promise.all([
      tx.objectStore('characters').put(record),
      tx.objectStore('thumbnails').put({ id: doc.id, dataUrl }),
      tx.done,
    ]);
  }

  async function load(id: string): Promise<CharacterDocument | null> {
    const record = await (await open()).get('characters', id);
    return record ? fromJSON(record) : null;
  }

  async function require(id: string): Promise<CharacterDocument> {
    const doc = await load(id);
    if (!doc) throw new Error('Esse personagem não está mais na biblioteca.');
    return doc;
  }

  return {
    save,
    load,

    /** Mais recentes primeiro. */
    async list(): Promise<CharacterSummary[]> {
      const db = await open();
      const [records, thumbnails] = await Promise.all([
        db.getAll('characters'),
        db.getAll('thumbnails'),
      ]);
      const byId = new Map(thumbnails.map((t) => [t.id, t.dataUrl]));
      return records
        .map(({ id, name, updatedAt }) => ({ id, name, updatedAt, thumbnail: byId.get(id) ?? '' }))
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    },

    async rename(id: string, name: string): Promise<void> {
      const doc = await require(id);
      await save({ ...doc, name, updatedAt: new Date().toISOString() });
    },

    async duplicate(id: string): Promise<CharacterDocument> {
      const doc = await require(id);
      const now = new Date().toISOString();
      const copy = {
        ...doc,
        id: crypto.randomUUID(),
        name: `${doc.name} (cópia)`,
        createdAt: now,
        updatedAt: now,
      };
      await save(copy);
      return copy;
    },

    async remove(id: string): Promise<void> {
      const tx = (await open()).transaction(['characters', 'thumbnails'], 'readwrite');
      await Promise.all([
        tx.objectStore('characters').delete(id),
        tx.objectStore('thumbnails').delete(id),
        tx.done,
      ]);
    },

    async hasThumbnail(id: string): Promise<boolean> {
      return (await (await open()).count('thumbnails', id)) > 0;
    },
  };
}
