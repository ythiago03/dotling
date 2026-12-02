import { HEX_COLOR } from './color';
import { SCHEMA_VERSION, type CharacterDocument } from './document';
import { SIZE, SLOTS, type Layer } from './layer';
import { decodePng, encodePng, fromBase64, toBase64 } from './png';

export type SerializedLayer = Omit<Layer, 'pixels'> & { pngBase64: string };
export type SerializedDocument = Omit<CharacterDocument, 'layers'> & { layers: SerializedLayer[] };

export function toJSON(doc: CharacterDocument): SerializedDocument {
  return {
    ...doc,
    palette: [...doc.palette],
    layers: doc.layers.map(({ pixels, ...layer }) => ({
      ...layer,
      pngBase64: toBase64(encodePng(pixels, SIZE)),
    })),
  };
}

type Raw = Record<string, unknown>;

function check(condition: unknown, what: string): asserts condition {
  if (!condition) throw new Error(`Arquivo inválido: ${what}.`);
}

const isObject = (value: unknown): value is Raw => typeof value === 'object' && value !== null;
const isText = (value: unknown): value is string => typeof value === 'string' && value.length > 0;

/** Ponto de extensão para versões futuras do formato. Na v1 não há o que migrar. */
function migrate(raw: Raw): Raw {
  if (raw.schemaVersion !== SCHEMA_VERSION) {
    throw new Error(`Arquivo de uma versão que o Dotling não lê (${String(raw.schemaVersion)}).`);
  }
  return raw;
}

function parseLayer(raw: unknown): Layer {
  check(isObject(raw), 'camada');
  const { id, name, visible, opacity, slot, pngBase64 } = raw;
  check(isText(id) && typeof name === 'string', 'identificação da camada');
  check(typeof visible === 'boolean', 'visibilidade da camada');
  check(typeof opacity === 'number' && opacity >= 0 && opacity <= 1, 'opacidade da camada');
  check(slot === undefined || SLOTS.includes(slot as never), 'parte da camada');
  check(isText(pngBase64), 'imagem da camada');
  let pixels: Uint8ClampedArray;
  try {
    pixels = decodePng(fromBase64(pngBase64));
  } catch {
    throw new Error('Arquivo inválido: imagem da camada.');
  }
  return {
    id,
    name,
    visible,
    opacity,
    ...(slot === undefined ? {} : { slot: slot as Layer['slot'] }),
    pixels,
  };
}

export function fromJSON(input: unknown): CharacterDocument {
  check(isObject(input), 'não é um personagem do Dotling');
  const raw = migrate(input);
  const { id, name, width, height, palette, layers, activeLayerId, createdAt, updatedAt } = raw;
  check(isText(id) && typeof name === 'string', 'identificação');
  check(width === SIZE && height === SIZE, 'tamanho do canvas');
  check(
    Array.isArray(palette) && palette.every((c) => typeof c === 'string' && HEX_COLOR.test(c)),
    'paleta',
  );
  check(Array.isArray(layers) && layers.length > 0, 'camadas');
  check(isText(createdAt) && isText(updatedAt), 'datas');
  const parsed = layers.map(parseLayer);
  check(new Set(parsed.map((l) => l.id)).size === parsed.length, 'camadas repetidas');
  return {
    schemaVersion: SCHEMA_VERSION,
    id,
    name,
    width: SIZE,
    height: SIZE,
    palette: [...(palette as string[])],
    layers: parsed,
    activeLayerId: parsed.find((l) => l.id === activeLayerId)?.id ?? parsed[0].id,
    createdAt,
    updatedAt,
  };
}
