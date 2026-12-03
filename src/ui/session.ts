import { createRepository } from '../persistence/repository';

export const repository = createRepository();

let route = window.location.hash;
const listeners = new Set<() => void>();
/** Recebe o destino e devolve true para segurar a saída da tela atual. */
let guard: ((target: string) => boolean) | null = null;

// Cobre voltar/avançar do navegador e endereços digitados.
window.addEventListener('hashchange', () => {
  const target = window.location.hash;
  if (target === route) return;
  if (guard?.(target)) {
    // Empilha a tela atual de novo, para o próximo "voltar" continuar perguntando.
    window.history.pushState(null, '', route || window.location.pathname);
    return;
  }
  route = target;
  for (const listener of listeners) listener();
});

export const currentRoute = () => route;

export function subscribeRoute(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export function setLeaveGuard(next: (target: string) => boolean): () => void {
  guard = next;
  return () => {
    if (guard === next) guard = null;
  };
}

/** Sai sem consultar a guarda: usado depois que o usuário já confirmou. */
export function leaveTo(target: string): void {
  guard = null;
  window.location.hash = target;
}

/** Navegação pedida pela interface: consulta a guarda antes de mexer no histórico. */
function go(target: string): void {
  if (!guard?.(target)) window.location.hash = target;
}

export const openCharacter = (id: string) => go(`#/c/${id}`);
export const openLibrary = () => go('');
