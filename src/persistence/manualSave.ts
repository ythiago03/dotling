export type SaveState = 'saved' | 'dirty' | 'saving' | 'error';

/** Controla o que ainda não foi gravado. Nada é salvo sem o usuário pedir. */
export function createManualSave(save: () => Promise<void>, onState: (state: SaveState) => void) {
  let version = 0;
  let savedVersion = 0;

  return {
    touch() {
      version++;
      onState('dirty');
    },
    /** Devolve true quando tudo o que existe ficou gravado. */
    async save(): Promise<boolean> {
      const target = version;
      onState('saving');
      try {
        await save();
      } catch {
        onState('error');
        return false;
      }
      savedVersion = target;
      const clean = version === savedVersion;
      onState(clean ? 'saved' : 'dirty');
      return clean;
    },
    get dirty() {
      return version !== savedVersion;
    },
  };
}
