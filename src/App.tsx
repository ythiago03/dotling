import { useSyncExternalStore } from 'react';
import { EditorScreen } from './ui/EditorScreen';
import { Library } from './ui/Library';

const subscribe = (listener: () => void) => {
  window.addEventListener('hashchange', listener);
  return () => window.removeEventListener('hashchange', listener);
};

/** A URL é a rota: recarregar a página reabre o mesmo personagem. */
export function App() {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash);
  const id = /^#\/c\/(.+)$/.exec(hash)?.[1];
  return id ? <EditorScreen key={id} id={id} /> : <Library />;
}
