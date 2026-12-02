import { create } from 'zustand';
import { MAX_BRUSH } from '../core/brush';
import { DEFAULT_PALETTE } from '../core/document';
import type { ToolId } from '../core/editor';
import type { Point } from '../core/geometry';
import { SIZE } from '../core/layer';

export const ZOOM_LEVELS = [1, 2, 3, 4, 6, 8, 10, 12, 16, 20, 24, 32];

export interface View {
  zoom: number;
  pan: Point;
}

interface UiState {
  tool: ToolId;
  color: string;
  grid: boolean;
  brushSize: number;
  symmetry: boolean;
  lockAlpha: boolean;
  view: View;
  stage: { width: number; height: number };
  setTool(tool: ToolId): void;
  setColor(color: string): void;
  toggleGrid(): void;
  setBrushSize(size: number): void;
  toggleSymmetry(): void;
  toggleLockAlpha(): void;
  setStage(width: number, height: number): void;
  fit(): void;
  /** Muda um nível de zoom mantendo `anchor` (padrão: centro) sobre o mesmo pixel. */
  zoomBy(step: 1 | -1, anchor?: Point): void;
  panBy(dx: number, dy: number): void;
}

export const useUi = create<UiState>((set) => ({
  tool: 'pencil',
  color: DEFAULT_PALETTE[0],
  grid: true,
  brushSize: 1,
  symmetry: false,
  lockAlpha: false,
  view: { zoom: 8, pan: { x: 0, y: 0 } },
  stage: { width: 0, height: 0 },
  setTool: (tool) => set({ tool }),
  setColor: (color) => set({ color }),
  toggleGrid: () => set((s) => ({ grid: !s.grid })),
  setBrushSize: (size) => set({ brushSize: Math.max(1, Math.min(MAX_BRUSH, size)) }),
  toggleSymmetry: () => set((s) => ({ symmetry: !s.symmetry })),
  toggleLockAlpha: () => set((s) => ({ lockAlpha: !s.lockAlpha })),
  setStage: (width, height) => set({ stage: { width, height } }),
  fit: () =>
    set(({ stage }) => {
      // Sobra espaço embaixo para a barra de zoom não cobrir o desenho.
      const room = Math.min(stage.width - 32, stage.height - 104);
      const zoom = [...ZOOM_LEVELS].reverse().find((z) => z * SIZE <= room) ?? 1;
      const center = (length: number) => Math.round((length - SIZE * zoom) / 2);
      return { view: { zoom, pan: { x: center(stage.width), y: center(stage.height - 40) } } };
    }),
  zoomBy: (step, anchor) =>
    set(({ view, stage }) => {
      const index = ZOOM_LEVELS.indexOf(view.zoom) + step;
      const zoom = ZOOM_LEVELS[Math.max(0, Math.min(ZOOM_LEVELS.length - 1, index))];
      const at = anchor ?? { x: stage.width / 2, y: stage.height / 2 };
      const ratio = zoom / view.zoom;
      const pan = {
        x: Math.round(at.x - (at.x - view.pan.x) * ratio),
        y: Math.round(at.y - (at.y - view.pan.y) * ratio),
      };
      return { view: { zoom, pan } };
    }),
  panBy: (dx, dy) =>
    set(({ view }) => ({
      view: { ...view, pan: { x: view.pan.x + dx, y: view.pan.y + dy } },
    })),
}));
