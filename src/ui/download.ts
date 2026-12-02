import type { CharacterDocument } from '../core/document';
import { exportPng } from '../core/png';
import { toJSON } from '../core/serialization';

function download(data: BlobPart, type: string, filename: string): void {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const link = Object.assign(document.createElement('a'), { href: url, download: filename });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const baseName = (doc: CharacterDocument) =>
  doc.name.replace(/[\\/:*?"<>|]+/g, '').trim() || 'personagem';

export function downloadPng(doc: CharacterDocument, scale: number): void {
  const bytes = new Uint8Array(exportPng(doc, scale));
  download(bytes, 'image/png', `${baseName(doc)}-${scale}x.png`);
}

export function downloadProject(doc: CharacterDocument): void {
  download(JSON.stringify(toJSON(doc)), 'application/json', `${baseName(doc)}.dotling.json`);
}
