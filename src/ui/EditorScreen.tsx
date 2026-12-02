import { useEffect, useRef, useState } from 'react';
import { Editor } from '../core/editor';
import { SIZE } from '../core/layer';
import { createAutosave, type SaveState } from '../persistence/autosave';
import { CanvasView } from './CanvasView';
import { downloadPng, downloadProject } from './download';
import { LayersPanel } from './LayersPanel';
import { NameInput } from './NameInput';
import { PalettePanel } from './PalettePanel';
import { PreviewPanel } from './PreviewPanel';
import { openLibrary, repository, settled, track } from './session';
import { useShortcuts } from './shortcuts';
import { useUi } from './store';
import { Toolbar } from './Toolbar';
import { ToolOptions } from './ToolOptions';
import { useEditor } from './useEditor';

const SAVE_LABELS: Record<SaveState, string> = {
  saved: 'Salvo neste navegador',
  pending: 'Salvando…',
  saving: 'Salvando…',
  error: 'Não foi possível salvar',
};

interface Session {
  editor: Editor;
  autosave: ReturnType<typeof createAutosave>;
}

export function EditorScreen({ id }: { id: string }) {
  const [session, setSession] = useState<Session | null>(null);
  const [saveState, setSaveState] = useState<SaveState>('saved');
  const [problem, setProblem] = useState('');

  useEffect(() => {
    let cancelled = false;
    let cleanup = () => {};
    (async () => {
      await settled();
      const doc = await repository.load(id);
      if (cancelled) return;
      if (!doc) {
        setProblem('Esse personagem não está na biblioteca deste navegador.');
        return;
      }
      const editor = new Editor(doc);
      const autosave = createAutosave(() => repository.save(editor.doc), setSaveState);
      let seen = editor.changes;
      const unsubscribe = editor.subscribe(() => {
        if (editor.changes === seen) return;
        seen = editor.changes;
        autosave.touch();
      });
      const flush = () => {
        editor.finishPending();
        track(autosave.flush());
      };
      const onHide = () => {
        if (document.visibilityState === 'hidden') flush();
      };
      const onBeforeUnload = (event: BeforeUnloadEvent) => {
        editor.finishPending();
        if (!autosave.dirty) return;
        flush();
        event.preventDefault();
      };
      document.addEventListener('visibilitychange', onHide);
      window.addEventListener('beforeunload', onBeforeUnload);
      cleanup = () => {
        flush();
        unsubscribe();
        document.removeEventListener('visibilitychange', onHide);
        window.removeEventListener('beforeunload', onBeforeUnload);
      };
      setSession({ editor, autosave });
    })().catch((error: Error) => {
      if (!cancelled) setProblem(error.message);
    });
    return () => {
      cancelled = true;
      cleanup();
    };
  }, [id]);

  if (problem) {
    return (
      <main className="message">
        <p role="alert">{problem}</p>
        <button className="button primary" onClick={openLibrary}>
          Voltar à biblioteca
        </button>
      </main>
    );
  }
  if (!session) return <main className="message">Abrindo…</main>;
  return <Workspace {...session} saveState={saveState} />;
}

function Workspace({ editor, autosave, saveState }: Session & { saveState: SaveState }) {
  useEditor(editor);
  const spaceHeld = useShortcuts(editor);
  const zoom = useUi((s) => s.view.zoom);
  const grid = useUi((s) => s.grid);
  const { zoomBy, fit, toggleGrid, setColor } = useUi.getState();
  const [blocked, setBlocked] = useState(false);
  const menu = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    setColor(editor.doc.palette[0] ?? useUi.getState().color);
  }, [editor, setColor]);

  async function leave() {
    editor.finishPending();
    await autosave.flush();
    // Se a gravação falhou, ficar no editor evita perder o trabalho.
    if (!autosave.dirty) openLibrary();
  }

  const exportAs = (action: () => void) => () => {
    editor.finishPending();
    action();
    menu.current?.removeAttribute('open');
  };

  return (
    <main className="editor">
      <header className="editor-bar">
        <button className="button" onClick={() => void leave()}>
          Biblioteca
        </button>
        <div className="title-field">
          <NameInput
            label="Nome do personagem"
            value={editor.doc.name}
            onCommit={(name) => editor.rename(name)}
          />
        </div>
        <p className={`save-state ${saveState}`} role="status">
          {SAVE_LABELS[saveState]}
          {saveState === 'error' && (
            <button className="button small" onClick={() => void autosave.flush()}>
              Tentar de novo
            </button>
          )}
        </p>
        <details className="menu" ref={menu}>
          <summary className="button primary">Exportar</summary>
          <div className="menu-items">
            {[1, 4, 8].map((scale) => (
              <button key={scale} onClick={exportAs(() => downloadPng(editor.doc, scale))}>
                PNG {scale}× ({SIZE * scale} px)
              </button>
            ))}
            <button onClick={exportAs(() => downloadProject(editor.doc))}>
              Arquivo do projeto
            </button>
          </div>
        </details>
      </header>

      <Toolbar editor={editor} />
      <ToolOptions editor={editor} />

      <div className="stage">
        <CanvasView editor={editor} spaceHeld={spaceHeld} onBlocked={() => setBlocked(true)} />
        {blocked && !editor.activeLayer.visible && (
          <p className="stage-notice" role="alert">
            A camada “{editor.activeLayer.name}” está oculta.
            <button
              className="button small"
              onClick={() => editor.updateLayer(editor.activeLayer.id, { visible: true })}
            >
              Mostrar camada
            </button>
          </p>
        )}
        <div className="zoom-bar">
          <button aria-label="Afastar" title="Afastar (-)" onClick={() => zoomBy(-1)}>
            −
          </button>
          <span>{zoom}×</span>
          <button aria-label="Aproximar" title="Aproximar (+)" onClick={() => zoomBy(1)}>
            +
          </button>
          <button title="Enquadrar (0)" onClick={fit}>
            Enquadrar
          </button>
          <button aria-pressed={grid} title="Aparece a partir de 8×" onClick={toggleGrid}>
            Grade
          </button>
        </div>
      </div>

      <aside className="side">
        <PreviewPanel editor={editor} />
        <PalettePanel editor={editor} />
        <LayersPanel editor={editor} />
      </aside>
    </main>
  );
}
