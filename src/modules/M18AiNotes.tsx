import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BarChart3,
  Check,
  Code2,
  Columns2,
  Copy,
  Download,
  FileText,
  Image as ImageIcon,
  PenTool,
  Plus,
  Search,
  Sparkles,
  Star,
  Trash2,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useSteward } from '../state/StewardContext';
import {
  makeStewardId,
  serializeNoteToMarkdown,
  type NoteBlock,
  type NoteBlockType,
} from '../data/stewardWorkspace';
import { NoteCanvasBoard } from '../components/steward/NoteCanvasBoard';

type NoteViewMode = 'document' | 'canvas' | 'split';

const CHART_COLORS = ['#f97316', '#10b981', '#38bdf8', '#a855f7', '#f43f5e', '#f59e0b'];

const BLOCK_MENU_ITEMS: Array<{ type: NoteBlockType; label: string; hint: string }> = [
  { type: 'h1', label: 'Tiêu đề 1 (H1)', hint: 'Mục lớn' },
  { type: 'h2', label: 'Tiêu đề 2 (H2)', hint: 'Phân mục' },
  { type: 'h3', label: 'Tiêu đề 3 (H3)', hint: 'Tiêu đề nhỏ' },
  { type: 'paragraph', label: 'Đoạn văn bản', hint: 'Chữ thường' },
  { type: 'bullet', label: 'Danh sách gạch đầu dòng', hint: 'Bullet list' },
  { type: 'numbered', label: 'Danh sách đánh số', hint: 'Numbered' },
  { type: 'todo', label: 'Checklist công việc', hint: 'To-do box' },
  { type: 'callout', label: 'Khối ghi chú nổi bật', hint: 'Callout' },
  { type: 'code', label: 'Khối Code / Sơ đồ ASCII', hint: 'Monospace' },
  { type: 'image', label: 'Hình ảnh (Tải lên / URL)', hint: 'Image block' },
  { type: 'chart', label: 'Biểu đồ tương tác (Recharts)', hint: 'Bar / Line / Pie' },
  { type: 'divider', label: 'Đường phân cách', hint: 'Divider' },
];

function isSafeImageSrc(url?: string): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  return (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('data:image/')
  );
}

function createEmptyBlock(type: NoteBlockType): NoteBlock {
  if (type === 'chart') {
    return {
      id: makeStewardId('blk'),
      type: 'chart',
      content: '',
      chartType: 'bar',
      chartTitle: 'Biểu đồ tiến độ mới',
      chartData: [
        { label: 'Mục A', value: 75 },
        { label: 'Mục B', value: 92 },
        { label: 'Mục C', value: 64 },
      ],
    };
  }
  if (type === 'code') {
    return {
      id: makeStewardId('blk'),
      type: 'code',
      language: 'diagram',
      content: '[Human Sovereign] -> [RON-SHO Bridge] -> [AIOS.db]',
    };
  }
  if (type === 'todo') {
    return { id: makeStewardId('blk'), type: 'todo', content: '', checked: false };
  }
  return { id: makeStewardId('blk'), type, content: '' };
}

export const M18AiNotes: React.FC = () => {
  const {
    notes,
    activeNote,
    selectNote,
    createNote,
    updateNote,
    deleteNote,
    insertCanvasToNote,
    openCompanion,
  } = useSteward();

  const [viewMode, setViewMode] = useState<NoteViewMode>('document');
  const [searchQuery, setSearchQuery] = useState('');
  const [insertMenuOpen, setInsertMenuOpen] = useState(false);
  const [slashBlockId, setSlashBlockId] = useState<string | null>(null);
  const [copiedCodeId, setCopiedCodeId] = useState<string | null>(null);

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return notes.filter((n) => !q || n.title.toLowerCase().includes(q));
  }, [notes, searchQuery]);

  const addBlockAtEnd = (type: NoteBlockType) => {
    if (!activeNote) return;
    const blk = createEmptyBlock(type);
    updateNote(activeNote.id, (prev) => ({ ...prev, blocks: [...prev.blocks, blk] }));
    setInsertMenuOpen(false);
  };

  const replaceBlockType = (blockId: string, newType: NoteBlockType) => {
    if (!activeNote) return;
    const template = createEmptyBlock(newType);
    updateNote(activeNote.id, (prev) => ({
      ...prev,
      blocks: prev.blocks.map((b) =>
        b.id === blockId
          ? { ...template, id: b.id, content: b.content === '/' ? template.content : b.content.replace(/^\//, '') }
          : b
      ),
    }));
    setSlashBlockId(null);
  };

  const updateBlock = (blockId: string, patch: Partial<NoteBlock>) => {
    if (!activeNote) return;
    updateNote(activeNote.id, (prev) => ({
      ...prev,
      blocks: prev.blocks.map((b) => (b.id === blockId ? { ...b, ...patch } : b)),
    }));
  };

  const moveBlock = (index: number, delta: -1 | 1) => {
    if (!activeNote) return;
    const target = index + delta;
    if (target < 0 || target >= activeNote.blocks.length) return;
    updateNote(activeNote.id, (prev) => {
      const next = [...prev.blocks];
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item);
      return { ...prev, blocks: next };
    });
  };

  const removeBlock = (blockId: string) => {
    if (!activeNote) return;
    updateNote(activeNote.id, (prev) => {
      const rest = prev.blocks.filter((b) => b.id !== blockId);
      return {
        ...prev,
        blocks: rest.length > 0 ? rest : [createEmptyBlock('paragraph')],
      };
    });
  };

  const handleImageUpload = (blockId: string, file: File) => {
    if (!file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string' && reader.result.startsWith('data:image/')) {
        updateBlock(blockId, { imageUrl: reader.result, imageCaption: file.name });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleExportMd = () => {
    if (!activeNote) return;
    const md = serializeNoteToMarkdown(activeNote);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeNote.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'ronsho-note'}.md`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div data-testid="m18-ai-notes-workspace" className="py-4">
      <div className="grid grid-cols-1 lg:grid-cols-[240px_minmax(0,1fr)] gap-4 min-h-[calc(100vh-140px)]">
        {/* Left Pages Rail */}
        <aside className="rounded-[var(--ui-radius)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] flex flex-col overflow-hidden">
          <div className="p-2.5 border-b border-[var(--border-hairline)] space-y-2">
            <button
              type="button"
              data-testid="notes-new-page-btn"
              onClick={() => createNote('Trang trắng mới')}
              className="w-full h-8 px-3 rounded-[var(--ui-radius-xs)] bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] text-[12px] font-semibold inline-flex items-center justify-center gap-1.5 hover:opacity-90 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Trang trắng mới</span>
            </button>
            <div className="flex items-center gap-1.5 h-8 px-2 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)]">
              <Search className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm trang Note..."
                className="w-full bg-transparent text-[12px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-2 space-y-1">
            {filteredNotes.map((doc) => {
              const isCurrent = activeNote?.id === doc.id;
              return (
                <div
                  key={doc.id}
                  className={`group flex items-center gap-1 px-2 py-1.5 rounded-[var(--ui-radius-xs)] transition-colors ${
                    isCurrent
                      ? 'bg-[var(--bg-hover)] text-[var(--text-primary)] font-semibold'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-canvas)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => selectNote(doc.id)}
                    className="flex-1 min-w-0 flex items-center gap-2 text-left text-[12.5px] cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                    <span className="truncate">{doc.title}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => updateNote(doc.id, (p) => ({ ...p, favorite: !p.favorite }))}
                    aria-label={`Đánh dấu yêu thích ${doc.title}`}
                    className={`p-1 cursor-pointer ${
                      doc.favorite ? 'text-[var(--accent-primary)]' : 'opacity-0 group-hover:opacity-100 text-[var(--text-muted)]'
                    }`}
                  >
                    <Star className="w-3 h-3" fill={doc.favorite ? 'currentColor' : 'none'} />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm(`Xác nhận xóa ghi chú "${doc.title}"?`)) {
                        deleteNote(doc.id);
                      }
                    }}
                    aria-label={`Xóa trang ${doc.title}`}
                    className="p-1 opacity-0 group-hover:opacity-100 text-[var(--text-muted)] hover:text-[var(--data-coral)] cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              );
            })}
          </div>
        </aside>

        {/* Main Theme-Matched Note & Canvas Editor */}
        <section className="rounded-[var(--ui-radius)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] flex flex-col overflow-hidden min-w-0">
          {/* Minimal Notion-style Top Toolbar */}
          <div className="px-4 py-2.5 border-b border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-2 bg-[var(--bg-surface)]">
            <div className="inline-flex items-center p-0.5 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)]">
              {[
                { id: 'document' as const, label: 'Trang viết', icon: <FileText className="w-3.5 h-3.5" /> },
                { id: 'canvas' as const, label: 'Bảng vẽ Canvas', icon: <PenTool className="w-3.5 h-3.5" /> },
                { id: 'split' as const, label: 'Chia đôi', icon: <Columns2 className="w-3.5 h-3.5" /> },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  data-testid={`notes-mode-${m.id}`}
                  onClick={() => setViewMode(m.id)}
                  className={`h-7 px-2.5 rounded-[var(--ui-radius-xs)] text-[12px] font-medium inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                    viewMode === m.id
                      ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] font-semibold'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {m.icon}
                  <span>{m.label}</span>
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setInsertMenuOpen((v) => !v)}
                  className="h-8 px-2.5 rounded-[var(--ui-radius-xs)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--border-strong)] text-[12px] font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                  <span>Chèn khối</span>
                </button>
                {insertMenuOpen && (
                  <div className="absolute right-0 top-full mt-1.5 w-[240px] max-h-[320px] overflow-y-auto rounded-[var(--ui-radius-sm)] bg-[var(--bg-elevated)] border border-[var(--border-strong)] shadow-2xl p-1 z-40">
                    {BLOCK_MENU_ITEMS.map((item) => (
                      <button
                        key={item.type}
                        type="button"
                        onClick={() => addBlockAtEnd(item.type)}
                        className="w-full px-2.5 py-1.5 rounded-[var(--ui-radius-xs)] hover:bg-[var(--bg-hover)] text-left flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <span className="text-[12px] text-[var(--text-primary)]">{item.label}</span>
                        <span className="text-[10.5px] text-[var(--text-muted)]">{item.hint}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => openCompanion('sidebar')}
                className="h-8 px-2.5 rounded-[var(--ui-radius-xs)] bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] text-[12px] font-semibold inline-flex items-center gap-1.5 hover:opacity-90 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Hỏi RON-SHO Assistant</span>
              </button>

              <button
                type="button"
                onClick={handleExportMd}
                aria-label="Xuất Markdown"
                className="h-8 px-2.5 rounded-[var(--ui-radius-xs)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--border-strong)] text-[12px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>.md</span>
              </button>
            </div>
          </div>

          {/* Content Area: Document / Canvas / Split */}
          {activeNote && (
            <div
              className={`flex-1 overflow-y-auto p-4 sm:p-6 ${
                viewMode === 'split' ? 'grid grid-cols-1 xl:grid-cols-2 gap-6 items-start' : ''
              }`}
            >
              {(viewMode === 'document' || viewMode === 'split') && (
                <div className={`${viewMode === 'document' ? 'max-w-3xl mx-auto' : ''} space-y-4`}>
                  {/* Editable Document Title */}
                  <input
                    type="text"
                    value={activeNote.title}
                    onChange={(e) =>
                      updateNote(activeNote.id, (prev) => ({ ...prev, title: e.target.value }))
                    }
                    placeholder="Tiêu đề trang..."
                    className="w-full bg-transparent font-display text-[28px] font-bold text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none tracking-tight"
                  />

                  {/* Blocks */}
                  <div className="space-y-2.5">
                    {activeNote.blocks.map((blk, idx) => (
                      <div key={blk.id} className="group relative flex items-start gap-2">
                        {/* Hover Block Reorder / Delete Controls */}
                        <div className="opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity flex flex-col gap-0.5 pt-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => moveBlock(idx, -1)}
                            disabled={idx === 0}
                            aria-label="Di chuyển khối lên"
                            className="p-0.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowUp className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveBlock(idx, 1)}
                            disabled={idx === activeNote.blocks.length - 1}
                            aria-label="Di chuyển khối xuống"
                            className="p-0.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowDown className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeBlock(blk.id)}
                            aria-label="Xóa khối"
                            className="p-0.5 text-[var(--text-muted)] hover:text-[var(--data-coral)] cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>

                        {/* Block Body */}
                        <div className="flex-1 min-w-0 relative">
                          {blk.type === 'divider' ? (
                            <hr className="my-3 border-[var(--border-hairline)]" />
                          ) : blk.type === 'code' ? (
                            <div className="rounded-[var(--ui-radius-sm)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] overflow-hidden">
                              <div className="px-3 py-1.5 border-b border-[var(--border-hairline)] flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                                <span className="inline-flex items-center gap-1.5 font-mono-tech">
                                  <Code2 className="w-3.5 h-3.5" />
                                  <span>{blk.language || 'diagram'}</span>
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    void navigator.clipboard?.writeText(blk.content);
                                    setCopiedCodeId(blk.id);
                                    window.setTimeout(() => setCopiedCodeId(null), 1400);
                                  }}
                                  className="inline-flex items-center gap-1 hover:text-[var(--text-primary)] cursor-pointer"
                                >
                                  {copiedCodeId === blk.id ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                                  <span>{copiedCodeId === blk.id ? 'Đã chép' : 'Chép'}</span>
                                </button>
                              </div>
                              <textarea
                                rows={Math.max(4, Math.min(18, blk.content.split('\n').length + 1))}
                                value={blk.content}
                                onChange={(e) => updateBlock(blk.id, { content: e.target.value })}
                                className="w-full p-3 bg-transparent font-mono-tech text-[12px] leading-relaxed text-[var(--text-primary)] outline-none resize-y"
                              />
                            </div>
                          ) : blk.type === 'image' ? (
                            <div className="p-3 rounded-[var(--ui-radius-sm)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] space-y-2.5">
                              {isSafeImageSrc(blk.imageUrl) ? (
                                <img
                                  src={blk.imageUrl}
                                  alt={blk.imageCaption || 'Note image'}
                                  referrerPolicy="no-referrer"
                                  className="max-h-[380px] rounded-[var(--ui-radius-xs)] border border-[var(--border-hairline)] object-contain"
                                />
                              ) : (
                                <div className="flex flex-wrap items-center gap-2 text-[12px] text-[var(--text-muted)]">
                                  <ImageIcon className="w-4 h-4" />
                                  <span>Dán đường dẫn https:// hoặc tải ảnh từ máy:</span>
                                </div>
                              )}
                              <div className="flex flex-wrap items-center gap-2">
                                <input
                                  type="url"
                                  value={blk.imageUrl?.startsWith('data:') ? '' : blk.imageUrl || ''}
                                  onChange={(e) => updateBlock(blk.id, { imageUrl: e.target.value })}
                                  placeholder="https://..."
                                  className="flex-1 min-w-[180px] h-8 px-2.5 rounded-[var(--ui-radius-xs)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[12px] text-[var(--text-primary)] outline-none"
                                />
                                <label className="h-8 px-2.5 rounded-[var(--ui-radius-xs)] border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[12px] text-[var(--text-primary)] inline-flex items-center cursor-pointer">
                                  <span>Tải ảnh lên</span>
                                  <input
                                    type="file"
                                    accept="image/*"
                                    className="hidden"
                                    onChange={(e) => {
                                      const f = e.target.files?.[0];
                                      if (f) handleImageUpload(blk.id, f);
                                    }}
                                  />
                                </label>
                              </div>
                            </div>
                          ) : blk.type === 'canvas' ? (
                            <div className="p-3 rounded-[var(--ui-radius-sm)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] space-y-2">
                              {isSafeImageSrc(blk.canvasDataUrl) && (
                                <img
                                  src={blk.canvasDataUrl}
                                  alt={blk.canvasCaption || 'Canvas diagram'}
                                  className="w-full rounded-[var(--ui-radius-xs)] border border-[var(--border-hairline)]"
                                />
                              )}
                              <input
                                type="text"
                                value={blk.canvasCaption || ''}
                                onChange={(e) => updateBlock(blk.id, { canvasCaption: e.target.value })}
                                placeholder="Chú thích sơ đồ Canvas..."
                                className="w-full bg-transparent text-[12px] text-[var(--text-muted)] outline-none"
                              />
                            </div>
                          ) : blk.type === 'chart' ? (
                            <div className="p-3.5 rounded-[var(--ui-radius-sm)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] space-y-3">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2 flex-1 min-w-[160px]">
                                  <BarChart3 className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
                                  <input
                                    type="text"
                                    value={blk.chartTitle || ''}
                                    onChange={(e) => updateBlock(blk.id, { chartTitle: e.target.value })}
                                    className="flex-1 bg-transparent text-[13.5px] font-semibold text-[var(--text-primary)] outline-none"
                                  />
                                </div>
                                <div className="inline-flex rounded-[var(--ui-radius-xs)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-0.5">
                                  {(['bar', 'line', 'pie'] as const).map((ct) => (
                                    <button
                                      key={ct}
                                      type="button"
                                      onClick={() => updateBlock(blk.id, { chartType: ct })}
                                      className={`px-2 py-0.5 text-[11px] font-medium rounded-[var(--ui-radius-xs)] cursor-pointer ${
                                        (blk.chartType || 'bar') === ct
                                          ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] font-semibold'
                                          : 'text-[var(--text-secondary)]'
                                      }`}
                                    >
                                      {ct === 'bar' ? 'Cột' : ct === 'line' ? 'Đường' : 'Tròn'}
                                    </button>
                                  ))}
                                </div>
                              </div>

                              <div className="h-[220px] w-full">
                                <ResponsiveContainer width="100%" height="100%">
                                  {(blk.chartType || 'bar') === 'bar' ? (
                                    <BarChart data={blk.chartData ?? []}>
                                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                                      <XAxis dataKey="label" tick={{ fill: '#9ca3af', fontSize: 11 }} />
                                      <YAxis tick={{ fill: '#9ca3af', fontSize: 11 }} />
                                      <Tooltip />
                                      <Bar dataKey="value" fill="#f97316" radius={[4, 4, 0, 0]} />
                                    </BarChart>
                                  ) : blk.chartType === 'line' ? (
                                    <LineChart data={blk.chartData ?? []}>
                                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                                      <XAxis dataKey="label" tick={{ fill: '#9ca3af', fontSize: 11 }} />
                                      <YAxis tick={{ fill: '#9ca3af', fontSize: 11 }} />
                                      <Tooltip />
                                      <Line type="monotone" dataKey="value" stroke="#f97316" strokeWidth={2} />
                                    </LineChart>
                                  ) : (
                                    <PieChart>
                                      <Pie
                                        data={blk.chartData ?? []}
                                        dataKey="value"
                                        nameKey="label"
                                        cx="50%"
                                        cy="50%"
                                        outerRadius={80}
                                      >
                                        {(blk.chartData ?? []).map((_, ci) => (
                                          <Cell key={ci} fill={CHART_COLORS[ci % CHART_COLORS.length]} />
                                        ))}
                                      </Pie>
                                      <Tooltip />
                                    </PieChart>
                                  )}
                                </ResponsiveContainer>
                              </div>

                              {/* Editable Chart Data Rows */}
                              <div className="space-y-1.5 pt-2 border-t border-[var(--border-hairline)]">
                                {(blk.chartData ?? []).map((row, rIdx) => (
                                  <div key={rIdx} className="flex items-center gap-2">
                                    <input
                                      type="text"
                                      value={row.label}
                                      onChange={(e) => {
                                        const next = [...(blk.chartData ?? [])];
                                        next[rIdx] = { ...row, label: e.target.value };
                                        updateBlock(blk.id, { chartData: next });
                                      }}
                                      className="flex-1 h-7 px-2 rounded-[var(--ui-radius-xs)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[11.5px] text-[var(--text-primary)] outline-none"
                                    />
                                    <input
                                      type="number"
                                      value={row.value}
                                      onChange={(e) => {
                                        const next = [...(blk.chartData ?? [])];
                                        next[rIdx] = { ...row, value: Number(e.target.value) || 0 };
                                        updateBlock(blk.id, { chartData: next });
                                      }}
                                      className="w-24 h-7 px-2 rounded-[var(--ui-radius-xs)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] font-mono-tech text-[11.5px] text-[var(--text-primary)] outline-none tabular-nums"
                                    />
                                  </div>
                                ))}
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateBlock(blk.id, {
                                      chartData: [
                                        ...(blk.chartData ?? []),
                                        { label: `Mục ${(blk.chartData?.length ?? 0) + 1}`, value: 50 },
                                      ],
                                    })
                                  }
                                  className="text-[11.5px] text-[var(--accent-kicker)] hover:underline cursor-pointer"
                                >
                                  + Thêm dữ liệu biểu đồ
                                </button>
                              </div>
                            </div>
                          ) : blk.type === 'todo' ? (
                            <div className="flex items-start gap-2.5 py-0.5">
                              <input
                                type="checkbox"
                                checked={Boolean(blk.checked)}
                                onChange={(e) => updateBlock(blk.id, { checked: e.target.checked })}
                                className="mt-1 cursor-pointer"
                              />
                              <input
                                type="text"
                                value={blk.content}
                                onChange={(e) => updateBlock(blk.id, { content: e.target.value })}
                                placeholder="Việc cần làm..."
                                className={`flex-1 bg-transparent text-[14px] outline-none ${
                                  blk.checked ? 'line-through text-[var(--text-muted)]' : 'text-[var(--text-primary)]'
                                }`}
                              />
                            </div>
                          ) : blk.type === 'callout' ? (
                            <div className="p-3 rounded-[var(--ui-radius-sm)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)]">
                              <textarea
                                rows={2}
                                value={blk.content}
                                onChange={(e) => updateBlock(blk.id, { content: e.target.value })}
                                className="w-full bg-transparent text-[13.5px] text-[var(--text-secondary)] outline-none resize-none leading-relaxed"
                              />
                            </div>
                          ) : (
                            <div className="flex items-start gap-2">
                              {blk.type === 'bullet' && (
                                <span className="mt-2 w-1.5 h-1.5 rounded-full bg-[var(--accent-primary)] shrink-0" />
                              )}
                              {blk.type === 'numbered' && (
                                <span className="mt-0.5 font-mono-tech text-[12px] text-[var(--text-muted)] shrink-0">
                                  {idx + 1}.
                                </span>
                              )}
                              <textarea
                                rows={blk.type === 'h1' || blk.type === 'h2' || blk.type === 'h3' ? 1 : Math.max(1, Math.ceil((blk.content.length || 1) / 88))}
                                value={blk.content}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  updateBlock(blk.id, { content: val });
                                  if (val === '/') {
                                    setSlashBlockId(blk.id);
                                  } else if (slashBlockId === blk.id) {
                                    setSlashBlockId(null);
                                  }
                                }}
                                placeholder={
                                  blk.type === 'paragraph'
                                    ? 'Viết nội dung hoặc gõ "/" để chèn khối...'
                                    : 'Nhập tiêu đề...'
                                }
                                className={`w-full bg-transparent outline-none resize-none ${
                                  blk.type === 'h1'
                                    ? 'font-display text-[22px] font-bold text-[var(--text-primary)]'
                                    : blk.type === 'h2'
                                      ? 'font-display text-[17.5px] font-bold text-[var(--text-primary)] pt-2'
                                      : blk.type === 'h3'
                                        ? 'text-[15px] font-semibold text-[var(--text-primary)] pt-1'
                                        : 'text-[14px] text-[var(--text-secondary)] leading-relaxed'
                                }`}
                              />
                            </div>
                          )}

                          {/* Slash Command Floating Menu */}
                          {slashBlockId === blk.id && (
                            <div className="absolute left-0 top-full mt-1 w-[240px] max-h-[260px] overflow-y-auto rounded-[var(--ui-radius-sm)] bg-[var(--bg-elevated)] border border-[var(--border-strong)] shadow-2xl p-1 z-40">
                              <div className="px-2 py-1 text-[10.5px] font-semibold text-[var(--text-muted)]">
                                Chuyển loại khối (Slash Command)
                              </div>
                              {BLOCK_MENU_ITEMS.map((item) => (
                                <button
                                  key={item.type}
                                  type="button"
                                  onClick={() => replaceBlockType(blk.id, item.type)}
                                  className="w-full px-2 py-1.5 rounded-[var(--ui-radius-xs)] hover:bg-[var(--bg-hover)] text-left text-[12px] text-[var(--text-primary)] cursor-pointer"
                                >
                                  {item.label}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Quick Add Block Row */}
                  <div className="pt-3 border-t border-[var(--border-hairline)] flex flex-wrap items-center gap-1.5">
                    {(['paragraph', 'h2', 'todo', 'code', 'chart', 'image'] as NoteBlockType[]).map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => addBlockAtEnd(t)}
                        className="h-7 px-2.5 rounded-[var(--ui-radius-xs)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--border-strong)] text-[11.5px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                      >
                        + {t === 'paragraph' ? 'Đoạn văn' : t === 'h2' ? 'Tiêu đề' : t === 'todo' ? 'Checklist' : t === 'code' ? 'Code/Sơ đồ' : t === 'chart' ? 'Biểu đồ' : 'Ảnh'}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {(viewMode === 'canvas' || viewMode === 'split') && (
                <div className={viewMode === 'canvas' ? 'max-w-5xl mx-auto' : ''}>
                  <NoteCanvasBoard
                    compact={viewMode === 'split'}
                    onInsertToNote={(dataUrl, caption) => {
                      insertCanvasToNote(activeNote.id, dataUrl, caption);
                      if (viewMode === 'canvas') setViewMode('document');
                    }}
                  />
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
