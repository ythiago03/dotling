import { useCallback, useEffect, useRef, useState } from 'react';
import { createDocument } from '../core/document';
import { fromJSON } from '../core/serialization';
import type { CharacterSummary } from '../persistence/repository';
import { NameInput } from './NameInput';
import { openCharacter, repository, settled } from './session';

const date = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium', timeStyle: 'short' });

export function Library() {
  const [characters, setCharacters] = useState<CharacterSummary[] | null>(null);
  const [error, setError] = useState('');
  const [renaming, setRenaming] = useState('');
  const [deleting, setDeleting] = useState<CharacterSummary | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const file = useRef<HTMLInputElement>(null);

  /** Executa uma ação, mostra a falha se houver e atualiza a grade. */
  const run = useCallback(async (action?: () => Promise<unknown>) => {
    let failure = '';
    try {
      await settled();
      await action?.();
    } catch (cause) {
      failure = cause instanceof Error ? cause.message : String(cause);
    }
    try {
      setCharacters(await repository.list());
    } catch {
      failure = 'O navegador não liberou o armazenamento local. Verifique o modo privado.';
      setCharacters([]);
    }
    setError(failure);
  }, []);

  useEffect(() => void run(), [run]);
  useEffect(() => {
    if (deleting) dialog.current?.showModal();
  }, [deleting]);

  const create = () =>
    run(async () => {
      const doc = createDocument('Novo personagem');
      await repository.save(doc);
      openCharacter(doc.id);
    });

  const importFile = (source: File) =>
    run(async () => {
      let data: unknown;
      try {
        data = JSON.parse(await source.text());
      } catch {
        throw new Error('Arquivo inválido: escolha um arquivo .dotling.json.');
      }
      // Importar sempre cria uma cópia, para nunca sobrescrever um personagem existente.
      await repository.save({ ...fromJSON(data), id: crypto.randomUUID() });
    });

  return (
    <main className="library">
      <header className="library-head">
        <div>
          <h1 className="wordmark">Dotling</h1>
          <p>Seus personagens em pixel art, guardados neste navegador.</p>
        </div>
        <div className="row">
          <button className="button" onClick={() => file.current?.click()}>
            Importar arquivo
          </button>
          <button className="button primary" onClick={() => void create()}>
            Novo personagem
          </button>
          <input
            ref={file}
            type="file"
            accept=".json,application/json"
            hidden
            onChange={(e) => {
              const source = e.target.files?.[0];
              e.target.value = '';
              if (source) void importFile(source);
            }}
          />
        </div>
      </header>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      {characters?.length === 0 && (
        <div className="empty">
          <button
            className="stand vacant"
            onClick={() => void create()}
            aria-label="Criar personagem"
          >
            ?
          </button>
          <h2>O palco está vazio</h2>
          <p>Crie o primeiro personagem ou importe um arquivo .dotling.json.</p>
        </div>
      )}

      <ul className="roster">
        {characters?.map((character) => (
          <li key={character.id}>
            <button
              className="stand"
              aria-label={`Abrir ${character.name}`}
              onClick={() => openCharacter(character.id)}
            >
              {character.thumbnail && <img src={character.thumbnail} alt="" />}
            </button>
            {renaming === character.id ? (
              <NameInput
                autoFocus
                label="Novo nome"
                value={character.name}
                onCommit={(name) => void run(() => repository.rename(character.id, name))}
                onDone={() => setRenaming('')}
              />
            ) : (
              <h2>{character.name}</h2>
            )}
            <p>Editado em {date.format(new Date(character.updatedAt))}</p>
            <div className="card-actions">
              <button onClick={() => setRenaming(character.id)}>Renomear</button>
              <button onClick={() => void run(() => repository.duplicate(character.id))}>
                Duplicar
              </button>
              <button className="danger" onClick={() => setDeleting(character)}>
                Excluir
              </button>
            </div>
          </li>
        ))}
      </ul>

      {deleting && (
        <dialog ref={dialog} onClose={() => setDeleting(null)}>
          <h2>Excluir “{deleting.name}”?</h2>
          <p>O personagem será apagado deste navegador. Não é possível desfazer.</p>
          <div className="row">
            <button className="button" autoFocus onClick={() => dialog.current?.close()}>
              Cancelar
            </button>
            <button
              className="button danger"
              onClick={() => {
                dialog.current?.close();
                void run(() => repository.remove(deleting.id));
              }}
            >
              Excluir
            </button>
          </div>
        </dialog>
      )}
    </main>
  );
}
