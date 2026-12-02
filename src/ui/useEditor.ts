import { useSyncExternalStore } from 'react';
import type { Editor } from '../core/editor';

/** Re-renderiza quando o núcleo muda. Os pixels continuam fora do estado do React. */
export function useEditor(editor: Editor): number {
  return useSyncExternalStore(editor.subscribe, () => editor.revision);
}
