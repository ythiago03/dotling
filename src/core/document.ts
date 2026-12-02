import { createLayer, SIZE, type Layer } from './layer';

export const SCHEMA_VERSION = 1;

export interface CharacterDocument {
  schemaVersion: 1;
  id: string;
  name: string;
  width: 64;
  height: 64;
  /** Cores "#rrggbbaa". */
  palette: string[];
  /** Ordem de desenho: índice 0 é o fundo. */
  layers: Layer[];
  activeLayerId: string;
  createdAt: string;
  updatedAt: string;
}

/** Contorno, peles, cabelos, tecidos e neutros: 32 cores pensadas para personagens. */
export const DEFAULT_PALETTE: readonly string[] = [
  '1b1626',
  '453a52',
  '7b6f86',
  'b4adbd',
  'e4e0e8',
  'ffffff',
  '5a2e2a',
  '8c4a35',
  'c07650',
  'e5a576',
  'f7cfa8',
  'fde8d2',
  '7a1f35',
  'c2343f',
  'ef6a4c',
  'f7a23b',
  'fbd45c',
  'fff2a6',
  '1f4d3a',
  '2f8a4a',
  '7cc553',
  'c8e97a',
  '16435c',
  '1f7a8c',
  '4fc3c0',
  'b5ece0',
  '232a6b',
  '3b57c4',
  '6d9cf0',
  '5b2a77',
  '9c4fb0',
  'ee8fc0',
].map((c) => `#${c}ff`);

export function createDocument(name: string): CharacterDocument {
  const layer = createLayer('Camada 1');
  const now = new Date().toISOString();
  return {
    schemaVersion: SCHEMA_VERSION,
    id: crypto.randomUUID(),
    name,
    width: SIZE,
    height: SIZE,
    palette: [...DEFAULT_PALETTE],
    layers: [layer],
    activeLayerId: layer.id,
    createdAt: now,
    updatedAt: now,
  };
}
