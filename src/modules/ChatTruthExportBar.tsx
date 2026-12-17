import React, { useState } from 'react';
import { Check, Copy, Download, FileCode2, FileJson, FileText, Layers, X } from 'lucide-react';

type ExportFmt = 'c4' | 'json' | 'obsidian';

interface ExportResp {
  ok?: boolean;
  format?: string;
  target_repos?: string[];
  content?: string;
  nodes?: unknown[];
  edges?: unknown[];
  truth_rows?: unknown[];
  error?: string;
}

interface SyncFile {
  format: string;
  filename: string;
  path: string;
  bytes: number;
}

interface SyncResp {
  ok?: boolean;
  export_dir?: string;
  files?: SyncFile[];
  error?: string;
}

const FMT_META: Record<ExportFmt, { label: string; ext: string; mime: string; filename: string }> = {
  c4: { label: 'LikeC4 / Archify (.c4)', ext: '.c4', mime: 'text/plain;charset=utf-8', filename: 'chat_truth_domino.c4' },
  json: { label: 'Graph JSON (.json)', ext: '.json', mime: 'application/json;charset=utf-8', filename: 'chat_truth_domino.json' },
  obsidian: { label: 'Obsidian Canvas / Note (.md)', ext: '.md', mime: 'text/markdown;charset=utf-8', filename: 'chat_truth_obsidian.md' },
};

export const ChatTruthExportBar: React.FC<{ mode?: 'all' | 'arch' | 'chat' }> = ({ mode = 'all' }) => {
  const [busyFmt, setBusyFmt] = useState<string | null>(null);
  const [modalFmt, setModalFmt] = useState<ExportFmt | null>(null);
  const [previewText, setPreviewText] = useState('');
  const [targetRepos, setTargetRepos] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);
  const [syncInfo, setSyncInfo] = useState<SyncResp | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const handleExport = async (fmt: ExportFmt) => {
    setBusyFmt(fmt);
    setErrMsg(null);
    setCopied(false);
    try {
      const res = await fetch(`/api/chat-truth/export?format=${fmt}`);
      const json = (await res.json()) as ExportResp;
      if (!res.ok || !json.ok) throw new Error(json.error || `HTTP ${res.status}`);
      const text = typeof json.content === 'string' ? json.content : JSON.stringify(json, null, 2);
      setPreviewText(text);
      setTargetRepos(Array.isArray(json.target_repos) ? json.target_repos : []);
      setModalFmt(fmt);
    } catch (e) {
      setErrMsg(e instanceof Error ? e.message : String(e));
    } finally {
      setBusyFmt(null);
    }
  };

  const handleSyncArchify = async () => {
    setBusyFmt('archify');
    setErrMsg(null);
    setSyncInfo(null);
    try {
      const res = await fetch('/api/chat-truth/export/sync-archify', { method: 'POST' });
      const json = (await res.json()) as SyncResp;
      if (!res.ok || !json.ok) throw new Error(json.error || `HTTP ${res.status}`);
      setSyncInfo(json);
    } catch (e) {
      setErrMsg(e instanceof Error ? e.message : String(e));
    } finally {
      setBusyFmt(null);
    }
  };

  const handleDownload = () => {
    if (!modalFmt || !previewText) return;
    const meta = FMT_META[modalFmt];
    const blob = new Blob([previewText], { type: meta.mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = meta.filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopy = async () => {
    if (!previewText) return;
    await navigator.clipboard.writeText(previewText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="flex flex-col items-end gap-1.5">
      <div className="flex flex-wrap items-center gap-1.5">
        {(mode === 'all' || mode === 'arch') && (<button
          onClick={() => void handleExport('c4')}
          disabled={busyFmt !== null}
          className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/40 bg-cyan-500/10 hover:bg-cyan-500/20 disabled:opacity-50 px-2.5 py-1.5 text-[11px] font-semibold text-cyan-200 transition"
          title="Xuất mô hình kiến trúc LikeC4 / Archify"
        >
          <FileCode2 className="h-3.5 w-3.5" />
          {busyFmt === 'c4' ? 'Đang xuất...' : 'Xuất C4'}
        </button>)}
        <button
          onClick={() => void handleExport('json')}
          disabled={busyFmt !== null}
          className="inline-flex items-center gap-1 rounded-lg border border-sky-500/40 bg-sky-500/10 hover:bg-sky-500/20 disabled:opacity-50 px-2.5 py-1.5 text-[11px] font-semibold text-sky-200 transition"
          title="Xuất đồ thị sự thật dạng JSON"
        >
          <FileJson className="h-3.5 w-3.5" />
          {busyFmt === 'json' ? 'Đang xuất...' : 'Xuất JSON'}
        </button>
        {(mode === 'all' || mode === 'chat') && (<button
          onClick={() => void handleExport('obsidian')}
          disabled={busyFmt !== null}
          className="inline-flex items-center gap-1 rounded-lg border border-violet-500/40 bg-violet-500/10 hover:bg-violet-500/20 disabled:opacity-50 px-2.5 py-1.5 text-[11px] font-semibold text-violet-200 transition"
          title="Xuất ghi chú liên kết Obsidian (.md)"
        >
          <FileText className="h-3.5 w-3.5" />
          {busyFmt === 'obsidian' ? 'Đang xuất...' : 'Obsidian'}
        </button>)}
        {(mode === 'all' || mode === 'arch') && (<button
          onClick={() => void handleSyncArchify()}
          disabled={busyFmt !== null}
          className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/45 bg-emerald-500/15 hover:bg-emerald-500/25 disabled:opacity-50 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-200 transition"
          title="Lưu đồng bộ cả 3 file C4 / JSON / Obsidian vào kho Vault cho Archify"
        >
          <Layers className="h-3.5 w-3.5" />
          {busyFmt === 'archify' ? 'Đang đồng bộ...' : 'Nối Archify'}
        </button>)}
      </div>

      {errMsg && <div className="text-[11px] text-rose-300">Lỗi xuất: {errMsg}</div>}
      {syncInfo?.ok && (
        <div className="rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1 text-[11px] text-emerald-200">
          Đã lưu {syncInfo.files?.length || 0} file Archify/Obsidian tại <code className="text-emerald-100">{syncInfo.export_dir}</code>
        </div>
      )}

      {modalFmt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="flex max-h-[85vh] w-full max-w-3xl flex-col rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[var(--border-hairline)] px-4 py-3">
              <div>
                <h3 className="text-sm font-bold text-white">Xuất dữ liệu · {FMT_META[modalFmt].label}</h3>
                {targetRepos.length > 0 && (
                  <p className="text-[11px] text-slate-400">Tương thích: {targetRepos.join(', ')}</p>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => void handleCopy()}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-strong)] bg-slate-800 hover:bg-slate-700 px-2.5 py-1.5 text-xs text-slate-200"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? 'Đã chép' : 'Sao chép'}
                </button>
                <button
                  onClick={handleDownload}
                  className="inline-flex items-center gap-1 rounded-lg bg-orange-500 hover:bg-orange-400 px-3 py-1.5 text-xs font-bold text-slate-950"
                >
                  <Download className="h-3.5 w-3.5" /> Tải {FMT_META[modalFmt].ext}
                </button>
                <button onClick={() => setModalFmt(null)} className="rounded-lg p-1 text-slate-400 hover:text-white">
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <pre className="flex-1 overflow-auto p-4 text-xs leading-relaxed text-slate-200 font-mono whitespace-pre-wrap">
              {previewText}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
};
