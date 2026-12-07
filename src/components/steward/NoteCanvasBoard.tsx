import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Circle,
  Download,
  Eraser,
  Grid3X3,
  ImagePlus,
  Pencil,
  Square,
  Trash2,
  Type,
  Undo2,
} from 'lucide-react';
import { useSettings } from '../../state/SettingsContext';

type CanvasTool = 'pen' | 'arrow' | 'rect' | 'circle' | 'text' | 'eraser';

interface NoteCanvasBoardProps {
  onInsertToNote: (dataUrl: string, caption: string) => void;
  compact?: boolean;
}

const STROKE_COLORS = [
  { label: 'Cam RON-SHO', hex: '#f97316' },
  { label: 'Trắng ngà', hex: '#f4f4ef' },
  { label: 'Ngọc lục bảo', hex: '#10b981' },
  { label: 'Xanh băng', hex: '#38bdf8' },
  { label: 'San hô', hex: '#f43f5e' },
  { label: 'Tím', hex: '#a855f7' },
];

const ARCHITECTURE_STAMPS = [
  { label: 'Human T4', color: '#f97316' },
  { label: 'Bridge :8001', color: '#10b981' },
  { label: 'AIOS.db', color: '#38bdf8' },
  { label: 'AI Agent', color: '#a855f7' },
];

export const NoteCanvasBoard: React.FC<NoteCanvasBoardProps> = ({
  onInsertToNote,
  compact = false,
}) => {
  const { resolvedTheme } = useSettings();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [tool, setTool] = useState<CanvasTool>('pen');
  const [color, setColor] = useState('#f97316');
  const [strokeWidth, setStrokeWidth] = useState(2.5);
  const [showGrid, setShowGrid] = useState(true);
  const [caption, setCaption] = useState('Sơ đồ kiến trúc RON-SHO');
  const [textStamp, setTextStamp] = useState('Node mới');
  const [history, setHistory] = useState<string[]>([]);
  const [insertedFlash, setInsertedFlash] = useState(false);

  const drawingRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    snapshot: ImageData | null;
  }>({ active: false, startX: 0, startY: 0, snapshot: null });

  const bgFill = resolvedTheme === 'dark' ? '#111216' : '#f8f8f5';
  const gridColor = resolvedTheme === 'dark' ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.08)';
  const labelInk = resolvedTheme === 'dark' ? '#f4f4ef' : '#111827';

  const drawBackground = useCallback(
    (ctx: CanvasRenderingContext2D, width: number, height: number) => {
      ctx.save();
      ctx.fillStyle = bgFill;
      ctx.fillRect(0, 0, width, height);
      if (showGrid) {
        ctx.fillStyle = gridColor;
        const step = 24;
        for (let x = step; x < width; x += step) {
          for (let y = step; y < height; y += step) {
            ctx.fillRect(x, y, 1.5, 1.5);
          }
        }
      }
      ctx.restore();
    },
    [bgFill, gridColor, showGrid]
  );

  // Initialize blank theme-matched canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    if (history.length === 0) {
      drawBackground(ctx, canvas.width, canvas.height);
      setHistory([canvas.toDataURL('image/png')]);
    }
  }, [drawBackground, history.length]);

  const pushHistory = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const url = canvas.toDataURL('image/png');
    setHistory((prev) => [...prev.slice(-19), url]);
  };

  const getCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const drawArrow = (
    ctx: CanvasRenderingContext2D,
    x1: number,
    y1: number,
    x2: number,
    y2: number
  ) => {
    const headLen = 12;
    const angle = Math.atan2(y2 - y1, x2 - x1);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - headLen * Math.cos(angle - Math.PI / 6), y2 - headLen * Math.sin(angle - Math.PI / 6));
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - headLen * Math.cos(angle + Math.PI / 6), y2 - headLen * Math.sin(angle + Math.PI / 6));
    ctx.stroke();
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { x, y } = getCoords(e);

    if (tool === 'text') {
      ctx.save();
      ctx.font = '600 15px "Plus Jakarta Sans", sans-serif';
      ctx.fillStyle = color === '#f4f4ef' && resolvedTheme === 'light' ? '#111827' : color;
      ctx.fillText(textStamp.trim() || 'Nhãn', x, y);
      ctx.restore();
      pushHistory();
      return;
    }

    canvas.setPointerCapture(e.pointerId);
    drawingRef.current = {
      active: true,
      startX: x,
      startY: y,
      snapshot: ctx.getImageData(0, 0, canvas.width, canvas.height),
    };

    if (tool === 'pen' || tool === 'eraser') {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = tool === 'eraser' ? bgFill : color;
      ctx.lineWidth = tool === 'eraser' ? strokeWidth * 6 : strokeWidth;
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current.active) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const { x, y } = getCoords(e);
    if (tool === 'pen' || tool === 'eraser') {
      ctx.lineTo(x, y);
      ctx.stroke();
      return;
    }

    if (drawingRef.current.snapshot) {
      ctx.putImageData(drawingRef.current.snapshot, 0, 0);
    }
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = strokeWidth;
    ctx.lineCap = 'round';

    const { startX, startY } = drawingRef.current;
    if (tool === 'rect') {
      ctx.strokeRect(startX, startY, x - startX, y - startY);
    } else if (tool === 'circle') {
      const r = Math.hypot(x - startX, y - startY);
      ctx.beginPath();
      ctx.arc(startX, startY, r, 0, Math.PI * 2);
      ctx.stroke();
    } else if (tool === 'arrow') {
      drawArrow(ctx, startX, startY, x, y);
    }
    ctx.restore();
  };

  const handlePointerUp = () => {
    if (!drawingRef.current.active) return;
    drawingRef.current.active = false;
    drawingRef.current.snapshot = null;
    pushHistory();
  };

  const handleUndo = () => {
    if (history.length <= 1) return;
    const nextHistory = history.slice(0, -1);
    const prevUrl = nextHistory[nextHistory.length - 1];
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || !prevUrl) return;
    const img = new Image();
    img.onload = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0);
      setHistory(nextHistory);
    };
    img.src = prevUrl;
  };

  const handleClear = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    drawBackground(ctx, canvas.width, canvas.height);
    pushHistory();
  };

  const stampNode = (label: string, accentHex: string, index: number) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const boxW = 156;
    const boxH = 54;
    const x = 44 + ((index * 184) % (canvas.width - 200));
    const y = 60 + Math.floor((index * 184) / (canvas.width - 200)) * 90;

    ctx.save();
    ctx.fillStyle = resolvedTheme === 'dark' ? '#1a1c22' : '#ffffff';
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, y, boxW, boxH, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = labelInk;
    ctx.font = '600 13px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + boxW / 2, y + boxH / 2);
    ctx.restore();
    pushHistory();
  };

  const handleExportPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = `${caption.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'ronsho-canvas'}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  const handleInsert = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    onInsertToNote(canvas.toDataURL('image/png'), caption);
    setInsertedFlash(true);
    window.setTimeout(() => setInsertedFlash(false), 1800);
  };

  const toolButtons: Array<{ id: CanvasTool; label: string; icon: React.ReactNode }> = [
    { id: 'pen', label: 'Bút vẽ', icon: <Pencil className="w-3.5 h-3.5" /> },
    { id: 'arrow', label: 'Mũi tên', icon: <ArrowRight className="w-3.5 h-3.5" /> },
    { id: 'rect', label: 'Khối', icon: <Square className="w-3.5 h-3.5" /> },
    { id: 'circle', label: 'Tròn', icon: <Circle className="w-3.5 h-3.5" /> },
    { id: 'text', label: 'Chữ', icon: <Type className="w-3.5 h-3.5" /> },
    { id: 'eraser', label: 'Tẩy', icon: <Eraser className="w-3.5 h-3.5" /> },
  ];

  return (
    <div
      data-testid="note-canvas-studio"
      className="rounded-[var(--ui-radius)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden flex flex-col"
    >
      {/* Toolbar */}
      <div className="p-2.5 border-b border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1">
          {toolButtons.map((tb) => (
            <button
              key={tb.id}
              type="button"
              onClick={() => setTool(tb.id)}
              aria-label={tb.label}
              title={tb.label}
              className={`h-8 px-2.5 rounded-[var(--ui-radius-xs)] text-[11.5px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                tool === tb.id
                  ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] font-semibold'
                  : 'bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-hairline)]'
              }`}
            >
              {tb.icon}
              {!compact && <span>{tb.label}</span>}
            </button>
          ))}

          {tool === 'text' && (
            <input
              type="text"
              value={textStamp}
              onChange={(e) => setTextStamp(e.target.value)}
              placeholder="Nội dung chữ..."
              className="h-8 w-32 px-2 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[12px] text-[var(--text-primary)] outline-none"
            />
          )}
        </div>

        {/* Colors & Actions */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1">
            {STROKE_COLORS.map((c) => (
              <button
                key={c.hex}
                type="button"
                onClick={() => setColor(c.hex)}
                aria-label={`Chọn màu ${c.label}`}
                title={c.label}
                style={{ backgroundColor: c.hex }}
                className={`w-5 h-5 rounded-full cursor-pointer transition-transform ${
                  color === c.hex ? 'ring-2 ring-offset-1 ring-[var(--accent-primary)] scale-110' : 'opacity-80 hover:opacity-100'
                }`}
              />
            ))}
          </div>

          <select
            aria-label="Độ dày nét"
            value={strokeWidth}
            onChange={(e) => setStrokeWidth(Number(e.target.value))}
            className="h-8 px-2 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[11.5px] text-[var(--text-primary)] outline-none"
          >
            <option value={1.5}>Mảnh</option>
            <option value={2.5}>Vừa</option>
            <option value={4.5}>Đậm</option>
          </select>

          <button
            type="button"
            onClick={() => setShowGrid((v) => !v)}
            aria-label="Bật/tắt lưới tọa độ"
            title="Lưới tọa độ"
            className={`w-8 h-8 rounded-[var(--ui-radius-xs)] border inline-flex items-center justify-center cursor-pointer ${
              showGrid
                ? 'border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-muted)]'
            }`}
          >
            <Grid3X3 className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={handleUndo}
            disabled={history.length <= 1}
            aria-label="Hoàn tác nét vẽ"
            className="w-8 h-8 rounded-[var(--ui-radius-xs)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-40 inline-flex items-center justify-center cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleClear}
            aria-label="Xóa bảng vẽ"
            className="w-8 h-8 rounded-[var(--ui-radius-xs)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--data-coral)] inline-flex items-center justify-center cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Quick Architecture Node Stamps */}
      <div className="px-3 py-1.5 border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]/50 flex flex-wrap items-center justify-between gap-2 text-[11.5px]">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[var(--text-muted)]">Thả khối nhanh:</span>
          {ARCHITECTURE_STAMPS.map((st, idx) => (
            <button
              key={st.label}
              type="button"
              onClick={() => stampNode(st.label, st.color, idx)}
              className="px-2 py-0.5 rounded-[var(--ui-radius-xs)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)] text-[var(--text-primary)] font-mono-tech text-[10.5px] cursor-pointer"
            >
              + {st.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={handleExportPng}
          className="text-[11.5px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Tải PNG</span>
        </button>
      </div>

      {/* Interactive Drawing Surface */}
      <div className="p-3 bg-[var(--bg-canvas)] flex-1 flex items-center justify-center">
        <canvas
          ref={canvasRef}
          width={920}
          height={compact ? 400 : 480}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
          className="w-full h-auto rounded-[var(--ui-radius-xs)] border border-[var(--border-hairline)] touch-none cursor-crosshair"
        />
      </div>

      {/* Insert into Note Bar */}
      <div className="p-2.5 border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] flex flex-wrap items-center justify-between gap-2">
        <input
          type="text"
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
          placeholder="Chú thích sơ đồ..."
          className="flex-1 min-w-[180px] h-8 px-2.5 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[12px] text-[var(--text-primary)] outline-none"
        />
        <button
          type="button"
          data-testid="canvas-insert-note-btn"
          onClick={handleInsert}
          className="h-8 px-3 rounded-[var(--ui-radius-xs)] bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] text-[12px] font-semibold hover:opacity-90 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
        >
          <ImagePlus className="w-3.5 h-3.5" />
          <span>{insertedFlash ? 'Đã chèn vào Note' : 'Chèn vào Note'}</span>
        </button>
      </div>
    </div>
  );
};
