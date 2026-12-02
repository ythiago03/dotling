import { compositeLayers } from '../composite';
import type { Command } from '../history';
import type { Layer } from '../layer';

export type LayerProps = Pick<Layer, 'name' | 'visible' | 'opacity' | 'slot'>;

export function addLayerCommand(layer: Layer, index: number, previousActive: string): Command {
  return {
    apply(doc) {
      doc.layers.splice(index, 0, layer);
      doc.activeLayerId = layer.id;
    },
    revert(doc) {
      doc.layers.splice(index, 1);
      doc.activeLayerId = previousActive;
    },
  };
}

export function removeLayerCommand(layer: Layer, index: number, previousActive: string): Command {
  return {
    apply(doc) {
      doc.layers.splice(index, 1);
      if (doc.activeLayerId === layer.id) {
        doc.activeLayerId = doc.layers[Math.max(0, index - 1)].id;
      }
    },
    revert(doc) {
      doc.layers.splice(index, 0, layer);
      doc.activeLayerId = previousActive;
    },
  };
}

export function moveLayerCommand(from: number, to: number): Command {
  const move =
    (a: number, b: number): Command['apply'] =>
    (doc) => {
      const [layer] = doc.layers.splice(a, 1);
      doc.layers.splice(b, 0, layer);
    };
  return { apply: move(from, to), revert: move(to, from) };
}

export function setPropsCommand(
  layer: Layer,
  before: Partial<LayerProps>,
  after: Partial<LayerProps>,
): Command {
  const write = (props: Partial<LayerProps>) => () => {
    Object.assign(layer, props);
    if (layer.slot === undefined) delete layer.slot;
  };
  return { apply: write(after), revert: write(before) };
}

/** Junta `upper` na camada de baixo; `index` é a posição de `upper`. */
export function mergeDownCommand(
  upper: Layer,
  lower: Layer,
  index: number,
  previousActive: string,
): Command {
  const original = { pixels: lower.pixels.slice(), opacity: lower.opacity };
  const merged = compositeLayers([lower, upper]);
  return {
    apply(doc) {
      lower.pixels.set(merged);
      lower.opacity = 1;
      doc.layers.splice(index, 1);
      doc.activeLayerId = lower.id;
    },
    revert(doc) {
      lower.pixels.set(original.pixels);
      lower.opacity = original.opacity;
      doc.layers.splice(index, 0, upper);
      doc.activeLayerId = previousActive;
    },
  };
}
