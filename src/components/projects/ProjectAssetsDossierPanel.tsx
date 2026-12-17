import React, { useMemo, useState } from 'react';
import { ArrowUpRight, BookOpen, CheckCircle2, FileCode2, Plus, ShieldCheck } from 'lucide-react';
import type { LiveProject } from '../../data/projectHub';
import type { ControlCenterSnapshot, InspectorSelection } from '../../types/controlCenter';
import { updateAiNavState } from '../ai-workspace/aiWorkspaceStore';

type DossierTab = 'ASSETS_VERSIONS' | 'GP07_RECEIPTS' | 'LESSONS' | 'CROSS_DOMAIN';

interface LinkedAssetRecord {
  id: string;
  projectCode: string;
  path: string;
  version: string;
  kind: 'CODE' | 'CONTRACT' | 'DOSSIER';
}

interface LessonRecord {
  id: string;
  projectCode: string;
  rule: string;
  createdAt: string;
}

const ASSETS_STORAGE_KEY = 'ronsho_mr01_project_assets_v1';
const LESSONS_STORAGE_KEY = 'ronsho_mr01_project_lessons_v1';

const DEFAULT_ASSETS: LinkedAssetRecord[] = [
  { id: 'AST-01', projectCode: 'GLOBAL', path: 'products/ronsho-control-center/docs/DESIGN_TOKENS.json', version: 'v3.0', kind: 'CONTRACT' },
  { id: 'AST-02', projectCode: 'GLOBAL', path: 'products/ronsho-control-center/docs/FEATURE_TEST_CONTRACT.json', version: 'v1.0 (13 Cases)', kind: 'CONTRACT' },
  { id: 'AST-03', projectCode: 'GLOBAL', path: 'governance/contracts/aios_adapter_contract.json', version: 'v3.0', kind: 'CONTRACT' },
  { id: 'AST-04', projectCode: 'GLOBAL', path: 'products/ronsho-control-center/docs/SPEC.md', version: 'v3.0', kind: 'DOSSIER' },
];

const DEFAULT_LESSONS: LessonRecord[] = [
  { id: 'LSN-01', projectCode: 'GLOBAL', rule: 'GP-07 Authority Ceiling: AI tối đa DONE; CODEX_EXEC kiểm định VERIFIED; chỉ anh Ron chốt ACCEPTED.', createdAt: '2026-12-17' },
  { id: 'LSN-02', projectCode: 'GLOBAL', rule: 'M16 & Arsenal Honesty: Không cộng MOCK_SIMULATED vào mẫu khỏe thật; khóa chạy thử khi STALE/QUERY_ERROR.', createdAt: '2026-12-17' },
];

function readJsonList<T>(key: string, fallback: T[]): T[] {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? (parsed as T[]) : fallback;
  } catch {
    return fallback;
  }
}

export const ProjectAssetsDossierPanel: React.FC<{
  snapshot: ControlCenterSnapshot;
  activeProject: LiveProject | null;
  onJumpAiWorkspace: () => void;
  onJumpLiveTrace: () => void;
  onInspect: (sel: InspectorSelection) => void;
}> = ({ snapshot, activeProject, onJumpAiWorkspace, onJumpLiveTrace, onInspect }) => {
  const [tab, setTab] = useState<DossierTab>('ASSETS_VERSIONS');
  const [assets, setAssets] = useState<LinkedAssetRecord[]>(() => readJsonList(ASSETS_STORAGE_KEY, DEFAULT_ASSETS));
  const [lessons, setLessons] = useState<LessonRecord[]>(() => readJsonList(LESSONS_STORAGE_KEY, DEFAULT_LESSONS));
  const [newAssetPath, setNewAssetPath] = useState('');
  const [newAssetVer, setNewAssetVer] = useState('v3.0');
  const [newLessonText, setNewLessonText] = useState('');

  const pCode = activeProject?.code || 'GLOBAL';

  const visibleAssets = useMemo(
    () => assets.filter((a) => a.projectCode === 'GLOBAL' || a.projectCode === pCode),
    [assets, pCode]
  );

  const visibleLessons = useMemo(
    () => lessons.filter((l) => l.projectCode === 'GLOBAL' || l.projectCode === pCode),
    [lessons, pCode]
  );

  const verifications = snapshot.verifications ?? [];

  const handleAddAsset = () => {
    if (!newAssetPath.trim()) return;
    const next: LinkedAssetRecord[] = [
      { id: `AST-${Date.now().toString(36).toUpperCase()}`, projectCode: pCode, path: newAssetPath.trim(), version: newAssetVer.trim() || 'v3.0', kind: 'CODE' },
      ...assets,
    ];
    setAssets(next);
    try { window.localStorage.setItem(ASSETS_STORAGE_KEY, JSON.stringify(next)); } catch { /* ignore */ }
    setNewAssetPath('');
  };

  const handleAddLesson = () => {
    if (!newLessonText.trim()) return;
    const next: LessonRecord[] = [
      { id: `LSN-${Date.now().toString(36).toUpperCase()}`, projectCode: pCode, rule: newLessonText.trim(), createdAt: new Date().toISOString().slice(0, 10) },
      ...lessons,
    ];
    setLessons(next);
    try { window.localStorage.setItem(LESSONS_STORAGE_KEY, JSON.stringify(next)); } catch { /* ignore */ }
    setNewLessonText('');
  };

  return (
    <section
      data-testid="prj-assets-dossier-panel"
      className="p-4 bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[var(--border-hairline)]">
        <div>
          <div className="font-mono-tech text-[10.5px] font-bold uppercase text-[var(--accent-kicker)]">
            SỔ TÀI SẢN · PHIÊN BẢN · BIÊN LAI GP-07 &amp; BÀI HỌC ({pCode})
          </div>
          <p className="text-[12px] text-[var(--text-secondary)]">
            Liên thông dấu vết xuyên 3 Miền: Tài sản dự án, biên lai kiểm định độc lập và mở lại trực tiếp Work / Session.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1" role="tablist">
          {([
            ['ASSETS_VERSIONS', `Tài sản & Phiên bản (${visibleAssets.length})`],
            ['GP07_RECEIPTS', `Biên lai GP-07 (${verifications.length})`],
            ['LESSONS', `Bài học rút ra (${visibleLessons.length})`],
            ['CROSS_DOMAIN', 'Dấu vết & Mở lại Work/Session'],
          ] as [DossierTab, string][]).map(([id, lbl]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              data-testid={`prj-dossier-tab-${id}`}
              onClick={() => setTab(id)}
              className={`h-7 px-2.5 font-mono-tech text-[11px] font-semibold border cursor-pointer ${
                tab === id
                  ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] border-[var(--accent-primary)]'
                  : 'bg-[var(--bg-canvas)] text-[var(--text-secondary)] border-[var(--border-hairline)]'
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>
      </div>

      {tab === 'ASSETS_VERSIONS' && (
        <div className="space-y-2.5">
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={newAssetPath}
              onChange={(e) => setNewAssetPath(e.target.value)}
              placeholder="Đường dẫn tài sản / tệp liên kết (VD: docs/SPEC.md)..."
              className="flex-1 h-8 px-2.5 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] font-mono-tech text-[11.5px] text-[var(--text-primary)]"
            />
            <input
              type="text"
              value={newAssetVer}
              onChange={(e) => setNewAssetVer(e.target.value)}
              placeholder="Phiên bản"
              className="w-28 h-8 px-2.5 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] font-mono-tech text-[11.5px] text-[var(--text-primary)]"
            />
            <button
              type="button"
              onClick={handleAddAsset}
              className="h-8 px-3 bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] font-mono-tech text-[11px] font-bold uppercase inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Liên kết tài sản
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {visibleAssets.map((a) => (
              <div key={a.id} className="p-2.5 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <FileCode2 className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
                  <div className="min-w-0">
                    <div className="font-mono-tech text-[11.5px] font-semibold text-[var(--text-primary)] truncate">{a.path}</div>
                    <div className="font-mono-tech text-[10px] text-[var(--text-muted)]">{a.projectCode} · {a.kind}</div>
                  </div>
                </div>
                <span className="font-mono-tech text-[10.5px] font-bold px-2 py-0.5 border border-[var(--border-hairline)] text-[var(--accent-kicker)] shrink-0">
                  {a.version}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'GP07_RECEIPTS' && (
        <div className="space-y-2">
          <div className="p-2.5 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] font-mono-tech text-[11px] text-[var(--text-secondary)]">
            Tách bạch 4 nấc: 1. Executed Receipt → 2. DB Readback → 3. GP-07 Independent Verifier (CODEX_EXEC · VERIFIED) → 4. Quyết định ACCEPTED (Duy nhất Anh Ron T4).
          </div>
          <div className="max-h-60 overflow-auto divide-y divide-[var(--border-hairline)] border border-[var(--border-hairline)]">
            {verifications.slice(0, 12).map((v) => (
              <div key={v.id} className="p-2.5 bg-[var(--bg-canvas)] flex flex-wrap items-center justify-between gap-2 text-[12px]">
                <div className="min-w-0">
                  <div className="font-mono-tech text-[11px] font-bold text-[var(--accent-kicker)]">
                    {v.id} · Work: {v.workId} · Verifier: {v.verifierActor}
                  </div>
                  <div className="text-[11.5px] text-[var(--text-secondary)] truncate">{v.actual || v.title}</div>
                </div>
                <span className="font-mono-tech text-[10.5px] font-bold text-[var(--status-ok)] inline-flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5" /> {v.verdict} (Chờ Ron T4 ACCEPTED)
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'LESSONS' && (
        <div className="space-y-2.5">
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={newLessonText}
              onChange={(e) => setNewLessonText(e.target.value)}
              placeholder="Ghi nhận bài học vận hành mới cho dự án..."
              className="flex-1 h-8 px-2.5 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[12px] text-[var(--text-primary)]"
            />
            <button
              type="button"
              onClick={handleAddLesson}
              className="h-8 px-3 bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] font-mono-tech text-[11px] font-bold uppercase inline-flex items-center gap-1 cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5" /> Ghi bài học
            </button>
          </div>
          <div className="space-y-1.5">
            {visibleLessons.map((l) => (
              <div key={l.id} className="p-2.5 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] flex items-start justify-between gap-2 text-[12px]">
                <div>
                  <span className="font-mono-tech text-[10.5px] font-bold text-[var(--accent-kicker)] mr-2">{l.id} ({l.projectCode})</span>
                  <span className="text-[var(--text-primary)]">{l.rule}</span>
                </div>
                <span className="font-mono-tech text-[10px] text-[var(--text-muted)] shrink-0">{l.createdAt}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'CROSS_DOMAIN' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {(activeProject?.tasks ?? []).map((tk) => (
            <div key={tk.id} className="p-3 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="font-mono-tech text-[11px] font-bold text-[var(--accent-kicker)]">{tk.workRef} · {tk.column}</div>
                <div className="text-[12px] font-semibold text-[var(--text-primary)] truncate">{tk.title}</div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    updateAiNavState({ tab: 'comm', activeTool: null, linkedWorkRef: tk.workRef });
                    onJumpAiWorkspace();
                  }}
                  className="h-7 px-2 bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] font-mono-tech text-[10px] font-bold uppercase inline-flex items-center gap-1 cursor-pointer"
                >
                  AI Chat <ArrowUpRight className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => onInspect({ type: 'WORK', id: tk.workRef })}
                  className="h-7 px-2 border border-[var(--border-strong)] bg-[var(--bg-surface)] font-mono-tech text-[10px] text-[var(--text-primary)] cursor-pointer"
                >
                  Inspector
                </button>
              </div>
            </div>
          ))}
          <div className="p-3 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] flex items-center justify-between gap-2">
            <div className="text-[12px] text-[var(--text-secondary)]">
              <CheckCircle2 className="w-3.5 h-3.5 text-[var(--status-ok)] inline mr-1.5" />
              Nhật ký thực thi xuyên miền (SYS-06 Live Trace SSE)
            </div>
            <button
              type="button"
              onClick={onJumpLiveTrace}
              className="h-7 px-2.5 border border-[var(--border-strong)] bg-[var(--bg-surface)] font-mono-tech text-[10.5px] font-semibold text-[var(--text-primary)] cursor-pointer"
            >
              Mở SYS-06 →
            </button>
          </div>
        </div>
      )}
    </section>
  );
};
