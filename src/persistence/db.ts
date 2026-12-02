import { openDB, type DBSchema } from 'idb';
import type { SerializedDocument } from '../core/serialization';

interface DotlingDB extends DBSchema {
  characters: { key: string; value: SerializedDocument };
  thumbnails: { key: string; value: { id: string; dataUrl: string } };
}

export function openDatabase(name: string) {
  return openDB<DotlingDB>(name, 1, {
    upgrade(db) {
      db.createObjectStore('characters', { keyPath: 'id' });
      db.createObjectStore('thumbnails', { keyPath: 'id' });
    },
  });
}
