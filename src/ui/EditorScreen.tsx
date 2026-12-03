import { useCallback, useEffect, useRef, useState } from 'react';
import { Editor } from '../core/editor';
import { SIZE } from '../core/layer';
import { createManualSave, type SaveState } from '../persistence/manualSave';
import { CanvasView } from './CanvasView';
import { ConfirmDialog } from './ConfirmDialog';
import { downloadPng, downloadProject } from './download';
import { LayersPanel } from './LayersPanel';
import { NameInput } from './NameInput';
import { PalettePanel } from './PalettePanel';
import { PreviewPanel } from './PreviewPanel';
import { leaveTo, openLibrary, repository, setLeaveGuard } from './session';
import { useShortcuts } from './shortcuts';
import { useUi } from './store';
import { Toolbar } from './Toolbar';
import { ToolOptions } from './ToolOptions';
import { useEditor } from './useEditor';

const SAVE_LABELS: Record<SaveState, string> = {
  saved: 'Salvo neste navegador',
  dirty: 'Alterações não salvas',
  saving: 'Salvando…',
  error: 'Não foi possível salvar',
};

interface Session {
  editor: Editor;
  manual: ReturnType<typeof createManualSave>;
}

/** O que está esperando confirmação. */
type Confirm = { kind: 'save' } | { kind: 'leave'; target: string } | null;

export function EditorScreen({ id }: { id: string }) {
  const [session, setSession] = useState<Session | null>(null);
  const [saveState, setSaveState] = useState<SaveState>('saved');
  const [problem, setProblem] = useState('');

  useEffect(() => {
    let cancelled = false;
    let cleanup = () => {};
    (async () => {
      const doc = await repository.load(id);
      if (cancelled) return;
      if (!doc) {
        setProblem('Esse personagem não está na biblioteca deste navegador.');
        return;
      }
      const editor = new Editor(doc);
      const manual = createManualSave(() => repository.save(editor.doc), setSaveState);
      let seen = editor.changes;
      const unsubscribe = editor.subscribe(() => {
        if (editor.changes === seen) return;
        seen = editor.changes;
        manual.touch();
      });
      // Fechar ou recarregar a aba: o navegador mostra a própria confirmação.
      const onBeforeUnload = (event: BeforeUnloadEvent) => {
        editor.finishPending();
        if (manual.dirty) event.preventDefault();
      };
      window.addEventListener('beforeunload', onBeforeUnload);
      cleanup = () => {
        unsubscribe();
        window.removeEventListener('beforeunload', onBeforeUnload);
      };
      setSession({ editor, manual });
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

function Workspace({ editor, manual, saveState }: Session & { saveState: SaveState }) {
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

  const [confirm, setConfirm] = useState<Confirm>(null);

  /** Fecha o que estiver pela metade (nome sendo digitado, traço) antes de decidir. */
  const settle = useCallback(() => {
    (document.activeElement as HTMLElement | null)?.blur();
    editor.finishPending();
  }, [editor]);

  const askToSave = useCallback(() => {
    settle();
    if (manual.dirty) setConfirm({ kind: 'save' });
  }, [manual, settle]);

  useEffect(
    () =>
      setLeaveGuard((target) => {
        settle();
        if (!manual.dirty) return false;
        setConfirm({ kind: 'leave', target });
        return true;
      }),
    [manual, settle],
  );

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 's') return;
      event.preventDefault();
      if (!document.querySelector('dialog[open]')) askToSave();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [askToSave]);

  async function saveAndLeave(target: string) {
    setConfirm(null);
    // Se a gravação falhar, ficar no editor evita perder o trabalho.
    if (await manual.save()) leaveTo(target);
  }

  const exportAs = (action: () => void) => () => {
    editor.finishPending();
    action();
    menu.current?.removeAttribute('open');
  };

  return (
    <main className="editor">
      <header className="editor-bar">
        <button className="button" onClick={openLibrary}>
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
        </p>
        <button
          className="button save-button"
          title="Salvar (Ctrl+S)"
          disabled={saveState === 'saved' || saveState === 'saving'}
          onClick={askToSave}
        >
          Salvar
        </button>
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

      {confirm?.kind === 'save' && (
        <ConfirmDialog
          title="Salvar alterações?"
          onCancel={() => setConfirm(null)}
          actions={
            <button
              className="button primary"
              onClick={() => {
                setConfirm(null);
                void manual.save();
              }}
            >
              Salvar
            </button>
          }
        >
          A versão salva de “{editor.doc.name}” será substituída. Não é possível recuperar a
          anterior.
        </ConfirmDialog>
      )}
      {confirm?.kind === 'leave' && (
        <ConfirmDialog
          title="Sair sem salvar?"
          onCancel={() => setConfirm(null)}
          actions={
            <>
              <button className="button danger" onClick={() => leaveTo(confirm.target)}>
                Sair sem salvar
              </button>
              <button className="button primary" onClick={() => void saveAndLeave(confirm.target)}>
                Salvar e sair
              </button>
            </>
          }
        >
          As alterações desde o último salvamento serão perdidas. “Salvar e sair” substitui a versão
          salva.
        </ConfirmDialog>
      )}
    </main>
  );
}
