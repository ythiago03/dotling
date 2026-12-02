import { createRepository } from '../persistence/repository';

export const repository = createRepository();

let pending: Promise<unknown> = Promise.resolve();

/** Registra uma gravação em andamento para a biblioteca esperar por ela antes de ler. */
export function track(save: Promise<unknown>): void {
  pending = Promise.all([pending, save.catch(() => {})]);
}

export const settled = () => pending;

export const openCharacter = (id: string) => void (window.location.hash = `#/c/${id}`);
export const openLibrary = () => void (window.location.hash = '');
