export type SaveState = 'saved' | 'pending' | 'saving' | 'error';

/** Salva depois de uma pausa nas edições. As gravações são feitas uma de cada vez. */
export function createAutosave(
  save: () => Promise<void>,
  onState: (state: SaveState) => void,
  delay = 1000,
) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let version = 0;
  let savedVersion = 0;
  let queue = Promise.resolve();

  function flush(): Promise<void> {
    clearTimeout(timer);
    queue = queue.then(async () => {
      if (version === savedVersion) return;
      const target = version;
      onState('saving');
      try {
        await save();
        savedVersion = target;
        onState(version === savedVersion ? 'saved' : 'pending');
      } catch {
        onState('error');
      }
    });
    return queue;
  }

  return {
    touch() {
      version++;
      onState('pending');
      clearTimeout(timer);
      timer = setTimeout(flush, delay);
    },
    flush,
    get dirty() {
      return version !== savedVersion;
    },
  };
}
