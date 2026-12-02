import React, { useState } from 'react';
import { BookmarkPlus, Check, FileText, Loader2, ShieldAlert, Upload } from 'lucide-react';
import { useAuth } from '../../state/AuthContext';
import { useI18n } from '../../i18n/I18nContext';

interface DocAnalysisResponse {
  model: string;
  fileName: string;
  mimeType: string;
  analysis: string;
}

function inferMimeType(file: File): string {
  if (file.type) return file.type;
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.pdf')) return 'application/pdf';
  if (lower.endsWith('.docx')) return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  if (lower.endsWith('.xlsx')) return 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  if (lower.endsWith('.pptx')) return 'application/vnd.openxmlformats-officedocument.presentationml.presentation';
  if (lower.endsWith('.csv')) return 'text/csv';
  if (lower.endsWith('.md')) return 'text/markdown';
  if (lower.endsWith('.json')) return 'application/json';
  return 'text/plain';
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const idx = result.indexOf(',');
      resolve(idx >= 0 ? result.slice(idx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Failed to read selected file.'));
    reader.readAsDataURL(file);
  });
}

export const DocumentAnalyzerPanel: React.FC<{ onSaved?: () => void }> = ({ onSaved }) => {
  const { bi } = useI18n();
  const { user, authFetch } = useAuth();

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [question, setQuestion] = useState(
    'Summarize key findings, extract structured data points, and identify operational risks or action items.'
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<DocAnalysisResponse | null>(null);
  const [savedOk, setSavedOk] = useState(false);

  const runAnalysis = async () => {
    if (!selectedFile) return;
    setLoading(true);
    setError(null);
    setSavedOk(false);
    try {
      const dataBase64 = await readFileAsBase64(selectedFile);
      const mimeType = inferMimeType(selectedFile);

      const resp = await fetch('/api/ai/analyze-doc', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileName: selectedFile.name,
          mimeType,
          dataBase64,
          question,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || `HTTP ${resp.status}`);
      setResult(data as DocAnalysisResponse);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Document analysis failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!user || !result) return;
    const resp = await authFetch('/api/records', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        featureType: 'doc_analysis',
        title: `Doc: ${result.fileName}`,
        inputSummary: question.slice(0, 400),
        resultJson: JSON.stringify(result),
      }),
    });
    if (resp.ok) {
      setSavedOk(true);
      onSaved?.();
    }
  };

  return (
    <div className="space-y-4" data-testid="ai-doc-panel">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
        <label className="lg:col-span-5 p-4 bg-[var(--bg-canvas)] border border-dashed border-[var(--border-strong)] hover:border-[var(--accent-primary)] transition-colors flex flex-col items-center justify-center gap-2 text-center cursor-pointer min-h-[110px]">
          <Upload className="w-5 h-5 text-[var(--accent-primary)]" />
          <div className="text-[13px] font-semibold text-[var(--text-primary)]">
            {selectedFile
              ? selectedFile.name
              : bi('Tải lên PDF, DOCX, XLSX, PPTX, CSV', 'Upload PDF, DOCX, XLSX, PPTX, CSV')}
          </div>
          <div className="font-mono-tech text-[11px] text-[var(--text-muted)]">
            {selectedFile
              ? `${(selectedFile.size / 1024).toFixed(1)} KB · ${inferMimeType(selectedFile)}`
              : bi('Hỗ trợ tài liệu văn phòng & dữ liệu kiểm định', 'Supports office documents & audit specs')}
          </div>
          <input
            type="file"
            data-testid="ai-doc-file-input"
            accept=".pdf,.docx,.xlsx,.pptx,.txt,.md,.csv,.json"
            onChange={(e) => {
              const f = e.target.files?.[0] ?? null;
              setSelectedFile(f);
              setError(null);
            }}
            className="hidden"
          />
        </label>

        <div className="lg:col-span-7 space-y-2.5">
          <textarea
            rows={3}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder={bi('Câu hỏi hoặc yêu cầu trích xuất dữ liệu từ tài liệu...', 'Question or structured extraction prompt...')}
            className="w-full p-3 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
          />
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              data-testid="ai-doc-run-btn"
              onClick={() => void runAnalysis()}
              disabled={loading || !selectedFile}
              className="h-9 px-4 bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] font-mono-tech text-[11.5px] font-bold uppercase tracking-[0.06em] inline-flex items-center gap-2 hover:opacity-90 disabled:opacity-45 cursor-pointer"
            >
              {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileText className="w-3.5 h-3.5" />}
              <span>{bi('Phân tích tài liệu', 'Analyze Document')}</span>
            </button>

            {result && user && (
              <button
                type="button"
                onClick={() => void handleSave()}
                disabled={savedOk}
                className="h-9 px-3 border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-[12px] text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer"
              >
                {savedOk ? <Check className="w-3.5 h-3.5 text-[var(--data-emerald)]" /> : <BookmarkPlus className="w-3.5 h-3.5" />}
                <span>{savedOk ? bi('Đã lưu', 'Saved') : bi('Lưu', 'Save')}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {error && (
        <div className="p-3 border border-[var(--data-coral)] bg-[var(--bg-canvas)] text-[12.5px] text-[var(--data-coral)] flex items-start gap-2">
          <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {result && (
        <div className="p-4 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] space-y-2.5" data-testid="ai-doc-result">
          <div className="font-mono-tech text-[11px] uppercase tracking-[0.08em] text-[var(--accent-kicker)]">
            {result.fileName} · {result.mimeType}
          </div>
          <div className="text-[13.5px] text-[var(--text-primary)] whitespace-pre-wrap leading-relaxed">
            {result.analysis}
          </div>
        </div>
      )}
    </div>
  );
};
