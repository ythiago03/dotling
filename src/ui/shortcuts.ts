import { useEffect, useState } from 'react';
import type { Editor, ToolId } from '../core/editor';
import { useUi } from './store';

export const TOOLS: { id: ToolId; label: string; key: string }[] = [
  { id: 'pencil', label: 'Lápis', key: 'B' },
  { id: 'eraser', label: 'Borracha', key: 'E' },
  { id: 'eyedropper', label: 'Conta-gotas', key: 'I' },
  { id: 'fill', label: 'Balde', key: 'G' },
  { id: 'line', label: 'Linha', key: 'L' },
  { id: 'rect', label: 'Retângulo', key: 'U' },
  { id: 'move', label: 'Mover', key: 'V' },
  { id: 'select', label: 'Seleção', key: 'M' },
  { id: 'wand', label: 'Varinha', key: 'W' },
  { id: 'hand', label: 'Mão', key: 'H' },
];

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  target.matches('textarea, select, input:not([type="range"], [type="color"], [type="checkbox"])');

/** Colar leva direto à ferramenta Mover, para posicionar o que chegou. */
export function paste(editor: Editor): void {
  if (editor.paste()) useUi.getState().setTool('move');
}

/** Registra os atalhos do editor e devolve se a barra de espaço está pressionada. */
export function useShortcuts(editor: Editor): boolean {
  const [spaceHeld, setSpaceHeld] = useState(false);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      // Com uma confirmação aberta, o desenho não pode mudar por baixo dela.
      if (isTyping(event.target) || document.querySelector('dialog[open]')) return;
      const key = event.key.toLowerCase();
      const ui = useUi.getState();
      if (event.ctrlKey || event.metaKey) {
        if (key === 'z') {
          event.preventDefault();
          if (event.shiftKey) editor.redo();
          else editor.undo();
        } else if (key === 'y') {
          event.preventDefault();
          editor.redo();
        } else if (key === 'a') {
          event.preventDefault();
          editor.selectAll();
        } else if (key === 'd') {
          event.preventDefault();
          editor.deselect();
        } else if (key === 'c') {
          editor.copy();
        } else if (key === 'x') {
          editor.cut();
        } else if (key === 'v') {
          event.preventDefault();
          paste(editor);
        }
        return;
      }
      if (event.altKey) return;
      if (key === ' ') {
        // Em botões e menus focados o espaço continua acionando o controle.
        if (event.target instanceof Element && event.target.closest('button, summary, input'))
          return;
        event.preventDefault();
        setSpaceHeld(true);
        return;
      }
      if (key === 'escape') return editor.deselect();
      if (key === 'delete' || key === 'backspace') {
        event.preventDefault();
        return editor.deleteSelection();
      }
      if (key === 'h' && event.shiftKey) return editor.flipHorizontal();
      const tool = TOOLS.find((t) => t.key.toLowerCase() === key);
      if (tool) ui.setTool(tool.id);
      else if (key === '+' || key === '=') ui.zoomBy(1);
      else if (key === '-') ui.zoomBy(-1);
      else if (key === '0') ui.fit();
      else if (key === '[') ui.setBrushSize(ui.brushSize - 1);
      else if (key === ']') ui.setBrushSize(ui.brushSize + 1);
    };
    const release = (event: Event) => {
      if (event.type === 'blur' || (event as KeyboardEvent).key === ' ') setSpaceHeld(false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', release);
    window.addEventListener('blur', release);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', release);
      window.removeEventListener('blur', release);
    };
  }, [editor]);

  return spaceHeld;
}
