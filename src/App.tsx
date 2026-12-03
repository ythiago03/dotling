import { useSyncExternalStore } from 'react';
import { EditorScreen } from './ui/EditorScreen';
import { Library } from './ui/Library';
import { currentRoute, subscribeRoute } from './ui/session';

/** A URL é a rota: recarregar a página reabre o mesmo personagem. */
export function App() {
  const hash = useSyncExternalStore(subscribeRoute, currentRoute);
  const id = /^#\/c\/(.+)$/.exec(hash)?.[1];
  return id ? <EditorScreen key={id} id={id} /> : <Library />;
}
