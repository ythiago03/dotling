import { useEffect, useRef, useState } from 'react';
import { compositeLayers } from '../core/composite';
import { brushStamp, mirrorX } from '../core/brush';
import type { Editor, ToolId } from '../core/editor';
import { screenToCell, type Point } from '../core/geometry';
import { SIZE } from '../core/layer';
import { selectionEdges, type Edge, type Selection } from '../core/selection';
import { useUi } from './store';

type Drag = { kind: 'pan'; last: Point } | { kind: 'tool' } | { kind: 'pick' } | null;

/** Ferramentas que pintam com o pincel e por isso mostram o contorno sob o cursor. */
export const BRUSH_TOOLS: readonly ToolId[] = ['pencil', 'eraser', 'line', 'rect'];

interface Props {
  editor: Editor;
  spaceHeld: boolean;
  onBlocked(): void;
}

export function CanvasView({ editor, spaceHeld, onBlocked }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drag = useRef<Drag>(null);
  /** Célula sob o cursor; fica fora do estado do React porque muda a cada movimento. */
  const hover = useRef<Point | null>(null);
  const redraw = useRef(() => {});
  const [panning, setPanning] = useState(false);
  const tool = useUi((s) => s.tool);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext('2d')!;
    const sprite = document.createElement('canvas');
    sprite.width = sprite.height = SIZE;
    const spriteCtx = sprite.getContext('2d')!;
    const image = spriteCtx.createImageData(SIZE, SIZE);
    let frame = 0;
    // O contorno só é recalculado quando a seleção muda.
    let outlined: Selection | null = null;
    let edges: Edge[] = [];

    const draw = () => {
      frame = 0;
      const { view, grid, stage, tool, brushSize, symmetry } = useUi.getState();
      const { zoom, pan } = view;
      const dpr = window.devicePixelRatio || 1;
      const width = Math.round(stage.width * dpr);
      const height = Math.round(stage.height * dpr);
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, stage.width, stage.height);
      const side = SIZE * zoom;

      // Xadrez de transparência: blocos de 4x4 pixels do personagem.
      for (let y = 0; y < SIZE / 4; y++) {
        for (let x = 0; x < SIZE / 4; x++) {
          ctx.fillStyle = (x + y) % 2 ? '#cfd2e2' : '#e9ebf4';
          ctx.fillRect(pan.x + x * 4 * zoom, pan.y + y * 4 * zoom, 4 * zoom, 4 * zoom);
        }
      }

      compositeLayers(editor.doc.layers, image.data);
      spriteCtx.putImageData(image, 0, 0);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(sprite, pan.x, pan.y, side, side);

      if (editor.preview) {
        const [r, g, b, a] = editor.preview.color;
        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${a / 255})`;
        for (const p of editor.preview.points) {
          if (p.x < 0 || p.y < 0 || p.x >= SIZE || p.y >= SIZE) continue;
          ctx.fillRect(pan.x + p.x * zoom, pan.y + p.y * zoom, zoom, zoom);
        }
      }

      if (grid && zoom >= 8) {
        ctx.fillStyle = 'rgba(30, 26, 60, 0.18)';
        for (let i = 1; i < SIZE; i++) {
          ctx.fillRect(pan.x + i * zoom, pan.y, 1, side);
          ctx.fillRect(pan.x, pan.y + i * zoom, side, 1);
        }
      }

      if (symmetry) {
        const middle = pan.x + (SIZE / 2) * zoom;
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#ffc53d';
        ctx.setLineDash([8, 4]);
        ctx.beginPath();
        ctx.moveTo(middle, pan.y);
        ctx.lineTo(middle, pan.y + side);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      if (editor.selection !== outlined) {
        outlined = editor.selection;
        edges = outlined ? selectionEdges(outlined) : [];
      }
      if (edges.length) {
        ctx.beginPath();
        for (const [x1, y1, x2, y2] of edges) {
          ctx.moveTo(pan.x + x1 * zoom, pan.y + y1 * zoom);
          ctx.lineTo(pan.x + x2 * zoom, pan.y + y2 * zoom);
        }
        // Branco contínuo e tracejado escuro por cima: aparece sobre qualquer cor.
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
        ctx.setLineDash([4, 4]);
        ctx.strokeStyle = '#1e1a3c';
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Contorno do pincel: traço escuro por fora e claro por dentro, visível em qualquer cor.
      if (hover.current && BRUSH_TOOLS.includes(tool)) {
        const stamp = brushStamp(hover.current, brushSize);
        const [first, last] = [stamp[0], stamp[stamp.length - 1]];
        // No espelho, o canto esquerdo vem do reflexo do pixel mais à direita.
        const corners = symmetry ? [first, { x: mirrorX(last).x, y: first.y }] : [first];
        for (const corner of corners) {
          const x = pan.x + corner.x * zoom;
          const y = pan.y + corner.y * zoom;
          const length = brushSize * zoom;
          ctx.lineWidth = 1;
          ctx.strokeStyle = '#1e1a3c';
          ctx.strokeRect(x - 0.5, y - 0.5, length + 1, length + 1);
          ctx.strokeStyle = '#ffffff';
          ctx.strokeRect(x + 0.5, y + 0.5, length - 1, length - 1);
        }
      }
    };
    const schedule = () => void (frame ||= requestAnimationFrame(draw));
    redraw.current = schedule;

    const unsubscribeEditor = editor.subscribe(schedule);
    const unsubscribeUi = useUi.subscribe(schedule);

    let fitted = false;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      useUi.getState().setStage(width, height);
      if (!fitted && width && height) {
        fitted = true;
        useUi.getState().fit();
      }
    });
    observer.observe(canvas.parentElement!);

    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      if (!event.deltaY) return;
      const box = canvas.getBoundingClientRect();
      useUi.getState().zoomBy(event.deltaY < 0 ? 1 : -1, {
        x: event.clientX - box.left,
        y: event.clientY - box.top,
      });
    };
    canvas.addEventListener('wheel', onWheel, { passive: false });
    schedule();

    return () => {
      cancelAnimationFrame(frame);
      frame = 0;
      unsubscribeEditor();
      unsubscribeUi();
      observer.disconnect();
      canvas.removeEventListener('wheel', onWheel);
    };
  }, [editor]);

  const local = (event: React.PointerEvent): Point => {
    const box = event.currentTarget.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  };
  const cell = (event: React.PointerEvent): Point => {
    const { zoom, pan } = useUi.getState().view;
    const { x, y } = local(event);
    return screenToCell(x, y, zoom, pan);
  };
  const pick = (point: Point) => {
    const color = editor.pickColor(point);
    if (color) useUi.getState().setColor(color);
  };

  function onPointerDown(event: React.PointerEvent<HTMLCanvasElement>) {
    if (drag.current || (event.button !== 0 && event.button !== 1)) return;
    event.preventDefault();
    // Tira o foco de campos de texto para o nome ser gravado e os atalhos voltarem.
    (document.activeElement as HTMLElement | null)?.blur();
    event.currentTarget.setPointerCapture(event.pointerId);
    const { tool, color, brushSize, symmetry, lockAlpha } = useUi.getState();
    const options = { size: brushSize, symmetry, lockAlpha };
    if (event.button === 1 || spaceHeld || tool === 'hand') {
      drag.current = { kind: 'pan', last: local(event) };
      setPanning(true);
    } else if (tool === 'eyedropper') {
      drag.current = { kind: 'pick' };
      pick(cell(event));
    } else if (editor.pointerDown(cell(event), tool, color, options)) {
      drag.current = { kind: 'tool' };
    } else {
      onBlocked();
    }
  }

  function track(next: Point | null) {
    const last = hover.current;
    if (last?.x === next?.x && last?.y === next?.y) return;
    hover.current = next;
    redraw.current();
  }

  function onPointerMove(event: React.PointerEvent) {
    track(cell(event));
    const current = drag.current;
    if (!current) return;
    if (current.kind === 'pan') {
      const next = local(event);
      useUi.getState().panBy(next.x - current.last.x, next.y - current.last.y);
      current.last = next;
    } else if (current.kind === 'pick') {
      pick(cell(event));
    } else {
      editor.pointerMove(cell(event));
    }
  }

  function end() {
    if (drag.current?.kind === 'tool') editor.pointerUp();
    drag.current = null;
    setPanning(false);
  }

  return (
    <canvas
      ref={canvasRef}
      className={
        panning
          ? 'surface panning'
          : spaceHeld || tool === 'hand'
            ? 'surface can-pan'
            : tool === 'move'
              ? 'surface can-move'
              : 'surface'
      }
      aria-label={`Área de desenho de ${SIZE} por ${SIZE} pixels`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerLeave={() => track(null)}
      onPointerUp={end}
      onPointerCancel={end}
      onLostPointerCapture={end}
    />
  );
}
