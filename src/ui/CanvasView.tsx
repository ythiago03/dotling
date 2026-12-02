import { useEffect, useRef, useState } from 'react';
import { compositeLayers } from '../core/composite';
import type { Editor } from '../core/editor';
import { screenToCell, type Point } from '../core/geometry';
import { SIZE } from '../core/layer';
import { useUi } from './store';

type Drag = { kind: 'pan'; last: Point } | { kind: 'tool' } | { kind: 'pick' } | null;

interface Props {
  editor: Editor;
  spaceHeld: boolean;
  onBlocked(): void;
}

export function CanvasView({ editor, spaceHeld, onBlocked }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drag = useRef<Drag>(null);
  const [panning, setPanning] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext('2d')!;
    const sprite = document.createElement('canvas');
    sprite.width = sprite.height = SIZE;
    const spriteCtx = sprite.getContext('2d')!;
    const image = spriteCtx.createImageData(SIZE, SIZE);
    let frame = 0;

    const draw = () => {
      frame = 0;
      const { view, grid, stage } = useUi.getState();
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
    };
    const schedule = () => void (frame ||= requestAnimationFrame(draw));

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
    const { tool, color } = useUi.getState();
    if (event.button === 1 || spaceHeld) {
      drag.current = { kind: 'pan', last: local(event) };
      setPanning(true);
    } else if (tool === 'eyedropper') {
      drag.current = { kind: 'pick' };
      pick(cell(event));
    } else if (editor.pointerDown(cell(event), tool, color)) {
      drag.current = { kind: 'tool' };
    } else {
      onBlocked();
    }
  }

  function onPointerMove(event: React.PointerEvent) {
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
      className={panning ? 'surface panning' : spaceHeld ? 'surface can-pan' : 'surface'}
      aria-label={`Área de desenho de ${SIZE} por ${SIZE} pixels`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={end}
      onPointerCancel={end}
      onLostPointerCapture={end}
    />
  );
}
