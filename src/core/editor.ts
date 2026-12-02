import { brushStamp } from './brush';
import { hexToRgba, rgbaToHex } from './color';
import {
  addLayerCommand,
  moveLayerCommand,
  removeLayerCommand,
  setPropsCommand,
  type LayerProps,
} from './commands/layerCommands';
import { diffPatch, PixelRecorder } from './commands/pixelPatch';
import { compositeLayers } from './composite';
import type { CharacterDocument } from './document';
import { createEmitter } from './events';
import { bresenhamLine, inBounds, rectOutline, type Point } from './geometry';
import { History, type Command } from './history';
import { createLayer, getPixel, pixelOffset, type Layer, type Rgba } from './layer';
import {
  contains,
  maskFromPoints,
  rectSelection,
  selectAll,
  translate,
  type Selection,
} from './selection';
import { floodRegion } from './tools/fill';
import { clearMasked, liftMasked, stampAt } from './transform';

export type ToolId =
  | 'pencil'
  | 'eraser'
  | 'eyedropper'
  | 'fill'
  | 'line'
  | 'rect'
  | 'hand'
  | 'move'
  | 'select'
  | 'wand';

export interface ToolOptions {
  /** Lado do pincel quadrado, em pixels. */
  size: number;
}

const DEFAULT_OPTIONS: ToolOptions = { size: 1 };

const TRANSPARENT: Rgba = [0, 0, 0, 0];
const SHAPES = { line: bresenhamLine, rect: rectOutline };

type Stroke =
  | { kind: 'free'; recorder: PixelRecorder; color: Rgba; last: Point; options: ToolOptions }
  | { kind: 'shape'; shape: 'line' | 'rect'; color: Rgba; start: Point; options: ToolOptions }
  | { kind: 'select'; start: Point; dragged: boolean }
  | {
      kind: 'move';
      layer: Layer;
      original: Uint8ClampedArray;
      /** A camada sem o que está sendo movido. */
      base: Uint8ClampedArray;
      lifted: Uint8ClampedArray;
      start: Point;
      offset: Point;
      selection: Selection | null;
    };

export class Editor {
  /** Muda a cada atualização visível (inclusive no meio de um traço). */
  revision = 0;
  /** Muda só quando há algo novo para salvar. */
  changes = 0;
  /** Prévia de linha/retângulo, desenhada por cima até o ponteiro soltar. */
  preview: { points: Point[]; color: Rgba } | null = null;

  /** Estado de edição: não é salvo no documento. */
  selection: Selection | null = null;

  private clipboard: { pixels: Uint8ClampedArray; selection: Selection } | null = null;
  private history = new History();
  private stroke: Stroke | null = null;
  private opacityBefore: { layer: Layer; opacity: number } | null = null;
  private emitter = createEmitter();

  constructor(readonly doc: CharacterDocument) {}

  subscribe = (listener: () => void) => this.emitter.subscribe(listener);

  get activeLayer(): Layer {
    return this.doc.layers.find((l) => l.id === this.doc.activeLayerId) ?? this.doc.layers[0];
  }

  get hasClipboard() {
    return this.clipboard !== null;
  }

  get canUndo() {
    return this.history.canUndo;
  }

  get canRedo() {
    return this.history.canRedo;
  }

  /** Inicia uma ferramenta. Devolve false se a camada ativa está oculta. */
  pointerDown(
    point: Point,
    tool: ToolId,
    hex: string,
    partial: Partial<ToolOptions> = {},
  ): boolean {
    this.finishPending();
    if (tool === 'eyedropper' || tool === 'hand') return true;
    const options = { ...DEFAULT_OPTIONS, ...partial };
    const layer = this.activeLayer;
    const inside = this.selection !== null && contains(this.selection, point);
    if (tool === 'select' && !inside) {
      this.stroke = { kind: 'select', start: point, dragged: false };
      this.setSelection(null);
      return true;
    }
    if (tool === 'wand') {
      const region = inBounds(point) ? floodRegion(layer.pixels, point) : [];
      this.setSelection(maskFromPoints(region));
      return true;
    }
    if (!layer.visible) return false;
    if (tool === 'move' || tool === 'select') {
      this.startMove(layer, point);
      return true;
    }
    const color = hexToRgba(hex);

    if (tool === 'line' || tool === 'rect') {
      this.stroke = { kind: 'shape', shape: tool, color, start: point, options };
      this.preview = { points: this.cover(SHAPES[tool](point, point), options), color };
      this.notify();
      return true;
    }

    const recorder = new PixelRecorder(layer.id, layer.pixels);
    if (tool === 'fill') {
      if (!inBounds(point)) return true;
      this.paintPoints(recorder, floodRegion(layer.pixels, point), color);
      this.commit(recorder.finish());
      return true;
    }

    const paint = tool === 'eraser' ? TRANSPARENT : color;
    this.stroke = { kind: 'free', recorder, color: paint, last: point, options };
    this.paintPoints(recorder, this.cover([point], options), paint);
    this.notify();
    return true;
  }

  pointerMove(point: Point): void {
    const stroke = this.stroke;
    if (!stroke) return;
    if (stroke.kind === 'select') {
      if (!stroke.dragged && point.x === stroke.start.x && point.y === stroke.start.y) return;
      stroke.dragged = true;
      this.selection = rectSelection(stroke.start, point);
    } else if (stroke.kind === 'move') {
      const offset = { x: point.x - stroke.start.x, y: point.y - stroke.start.y };
      stroke.offset = offset;
      stroke.layer.pixels.set(stroke.base);
      stampAt(stroke.layer.pixels, stroke.lifted, offset.x, offset.y);
      this.selection = stroke.selection && translate(stroke.selection, offset.x, offset.y);
    } else if (stroke.kind === 'shape') {
      const outline = SHAPES[stroke.shape](stroke.start, point);
      this.preview = { points: this.cover(outline, stroke.options), color: stroke.color };
    } else {
      if (point.x === stroke.last.x && point.y === stroke.last.y) return;
      const path = bresenhamLine(stroke.last, point);
      this.paintPoints(stroke.recorder, this.cover(path, stroke.options), stroke.color);
      stroke.last = point;
    }
    this.notify();
  }

  pointerUp(): void {
    const stroke = this.stroke;
    if (!stroke) return;
    this.stroke = null;
    if (stroke.kind === 'select') return;
    if (stroke.kind === 'move') {
      const { layer, original, offset, selection } = stroke;
      if (!offset.x && !offset.y) return;
      const patch = diffPatch(layer.id, original, layer.pixels);
      this.commit(patch && this.withSelection(patch, selection, this.selection));
      return;
    }
    if (stroke.kind === 'free') {
      this.commit(stroke.recorder.finish());
      return;
    }
    const layer = this.activeLayer;
    const recorder = new PixelRecorder(layer.id, layer.pixels);
    this.paintPoints(recorder, this.preview?.points ?? [], stroke.color);
    this.preview = null;
    this.commit(recorder.finish());
  }

  /** Cor visível no ponto, ou null se for transparente. */
  pickColor(point: Point): string | null {
    if (!inBounds(point)) return null;
    const color = getPixel(compositeLayers(this.doc.layers), point.x, point.y);
    return color[3] === 0 ? null : rgbaToHex(color);
  }

  undo(): void {
    this.finishPending();
    if (this.history.undo(this.doc)) this.touch();
  }

  redo(): void {
    this.finishPending();
    if (this.history.redo(this.doc)) this.touch();
  }

  selectAll(): void {
    this.finishPending();
    this.setSelection(selectAll());
  }

  deselect(): void {
    this.finishPending();
    this.setSelection(null);
  }

  copy(): void {
    this.finishPending();
    const { selection } = this;
    if (!selection) return;
    this.clipboard = { pixels: liftMasked(this.activeLayer.pixels, selection.mask), selection };
    this.notify();
  }

  cut(): void {
    if (!this.activeLayer.visible) return;
    this.copy();
    this.deleteSelection();
  }

  /** Cola numa camada nova acima da ativa, sem destruir pixels. */
  paste(): boolean {
    this.finishPending();
    const { clipboard } = this;
    if (!clipboard) return false;
    const layer = createLayer('Colagem');
    layer.pixels.set(clipboard.pixels);
    const index = this.doc.layers.indexOf(this.activeLayer) + 1;
    const add = addLayerCommand(layer, index, this.doc.activeLayerId);
    this.run(this.withSelection(add, this.selection, clipboard.selection));
    return true;
  }

  deleteSelection(): void {
    this.finishPending();
    const { selection, activeLayer: layer } = this;
    if (!selection || !layer.visible) return;
    const after = layer.pixels.slice();
    clearMasked(after, selection.mask);
    const patch = diffPatch(layer.id, layer.pixels, after);
    if (patch) this.run(patch);
  }

  addLayer(): void {
    const index = this.doc.layers.indexOf(this.activeLayer) + 1;
    let n = this.doc.layers.length + 1;
    while (this.doc.layers.some((l) => l.name === `Camada ${n}`)) n++;
    this.run(addLayerCommand(createLayer(`Camada ${n}`), index, this.doc.activeLayerId));
  }

  removeLayer(id: string): void {
    const index = this.indexOf(id);
    if (index < 0 || this.doc.layers.length === 1) return;
    this.run(removeLayerCommand(this.doc.layers[index], index, this.doc.activeLayerId));
  }

  /** `delta` +1 sobe a camada (desenha mais na frente), -1 desce. */
  moveLayer(id: string, delta: number): void {
    const from = this.indexOf(id);
    const to = from + delta;
    if (from < 0 || to < 0 || to >= this.doc.layers.length) return;
    this.run(moveLayerCommand(from, to));
  }

  updateLayer(id: string, props: Partial<LayerProps>): void {
    const layer = this.doc.layers[this.indexOf(id)];
    if (!layer) return;
    const keys = (Object.keys(props) as (keyof LayerProps)[]).filter((k) => layer[k] !== props[k]);
    if (!keys.length) return;
    const before = Object.fromEntries(keys.map((k) => [k, layer[k]]));
    const after = Object.fromEntries(keys.map((k) => [k, props[k]]));
    this.run(setPropsCommand(layer, before, after));
  }

  /** Mostra a opacidade enquanto o controle é arrastado; `commitOpacity` grava um único comando. */
  previewOpacity(id: string, opacity: number): void {
    const layer = this.doc.layers[this.indexOf(id)];
    if (!layer) return;
    if (this.opacityBefore?.layer !== layer) {
      this.commitOpacity();
      this.opacityBefore = { layer, opacity: layer.opacity };
    }
    layer.opacity = opacity;
    this.notify();
  }

  commitOpacity(): void {
    const pending = this.opacityBefore;
    if (!pending) return;
    this.opacityBefore = null;
    const { layer, opacity } = pending;
    if (layer.opacity === opacity) return;
    this.history.push(setPropsCommand(layer, { opacity }, { opacity: layer.opacity }));
    this.touch();
  }

  /** Encerra o que estiver em andamento antes de outra operação. */
  finishPending(): void {
    this.pointerUp();
    this.commitOpacity();
  }

  setActiveLayer(id: string): void {
    if (id === this.doc.activeLayerId || this.indexOf(id) < 0) return;
    this.finishPending();
    this.doc.activeLayerId = id;
    this.changes++;
    this.notify();
  }

  rename(name: string): void {
    const trimmed = name.trim();
    if (!trimmed || trimmed === this.doc.name) return;
    this.doc.name = trimmed;
    this.touch();
  }

  addPaletteColor(hex: string): void {
    if (this.doc.palette.includes(hex)) return;
    this.doc.palette.push(hex);
    this.touch();
  }

  private indexOf(id: string): number {
    return this.doc.layers.findIndex((l) => l.id === id);
  }

  /** Pixels do canvas atingidos ao passar o pincel pelos pontos, sem repetição. */
  private cover(points: Point[], { size }: ToolOptions): Point[] {
    const covered = new Map<number, Point>();
    for (const point of points) {
      for (const p of brushStamp(point, size)) {
        if (inBounds(p)) covered.set(pixelOffset(p.x, p.y), p);
      }
    }
    return [...covered.values()];
  }

  private paintPoints(recorder: PixelRecorder, points: Point[], color: Rgba): void {
    for (const p of points) {
      if (!inBounds(p) || (this.selection && !contains(this.selection, p))) continue;
      recorder.paint(pixelOffset(p.x, p.y), color);
    }
  }

  private startMove(layer: Layer, start: Point): void {
    const { selection } = this;
    const mask = selection?.mask ?? null;
    const original = layer.pixels.slice();
    const base = original.slice();
    clearMasked(base, mask);
    const lifted = liftMasked(original, mask);
    const offset = { x: 0, y: 0 };
    this.stroke = { kind: 'move', layer, original, base, lifted, start, offset, selection };
  }

  /** Faz desfazer e refazer levarem a seleção junto com os pixels. */
  private withSelection(
    command: Command,
    before: Selection | null,
    after: Selection | null,
  ): Command {
    return {
      apply: (doc) => {
        command.apply(doc);
        this.selection = after;
      },
      revert: (doc) => {
        command.revert(doc);
        this.selection = before;
      },
    };
  }

  private setSelection(selection: Selection | null): void {
    this.selection = selection;
    this.notify();
  }

  private run(command: Command): void {
    this.finishPending();
    command.apply(this.doc);
    this.commit(command);
  }

  private commit(command: Command | null): void {
    if (!command) {
      this.notify();
      return;
    }
    this.history.push(command);
    this.touch();
  }

  private touch(): void {
    this.doc.updatedAt = new Date().toISOString();
    this.changes++;
    this.notify();
  }

  private notify(): void {
    this.revision++;
    this.emitter.emit();
  }
}
