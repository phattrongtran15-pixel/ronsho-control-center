import React, { useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, FolderPlus, Inbox } from 'lucide-react';
import type { LiveProject } from '../../data/projectHub';
import type { InspectorSelection, WorkItem } from '../../types/controlCenter';
import { listWsSessions } from '../ai-workspace/aiWorkspaceApi';
import { updateAiNavState } from '../ai-workspace/aiWorkspaceStore';
import type { WsSessionItem } from '../ai-workspace/aiWorkspaceTypes';

interface UncategorizedInboxCardProps {
  works: WorkItem[];
  projects: LiveProject[];
  activeProject: LiveProject | null;
  onAssignWorkToActiveProject?: (work: WorkItem) => void;
  onJumpAiWorkspace: () => void;
  onInspectWork: (sel: InspectorSelection) => void;
}

export const UncategorizedInboxCard: React.FC<UncategorizedInboxCardProps> = ({
  works,
  projects,
  activeProject,
  onAssignWorkToActiveProject,
  onJumpAiWorkspace,
  onInspectWork,
}) => {
  const [sessions, setSessions] = useState<WsSessionItem[]>([]);
  const [expanded, setExpanded] = useState(true);

  useEffect(() => {
    void listWsSessions()
      .then((res) => setSessions(res.slice(0, 8)))
      .catch(() => setSessions([]));
  }, []);

  const boundWorkRefs = useMemo(() => {
    const refs = new Set<string>();
    for (const p of projects) {
      for (const tk of p.tasks) {
        refs.add(tk.workRef);
      }
    }
    return refs;
  }, [projects]);

  const uncategorizedWorks = useMemo(
    () => works.filter((w) => !boundWorkRefs.has(w.id)).slice(0, 6),
    [works, boundWorkRefs]
  );

  const handleOpenSessionInAi = (sess: WsSessionItem) => {
    updateAiNavState({
      tab: 'comm',
      activeTool: null,
      activeSessionId: sess.session_id,
      workspaceId: sess.workspace_id || 'System_AIOS',
      branch: sess.branch || 'master',
      linkedWorkRef: sess.work_id || null,
    });
    onJumpAiWorkspace();
  };

  return (
    <section
      data-testid="prj-uncategorized-box"
      className="p-3.5 bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Inbox className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
          <div>
            <div className="font-mono-tech text-[10.5px] font-bold uppercase text-[var(--accent-kicker)]">
              HỘP CHƯA PHÂN LOẠI (ZERO-ORPHAN INBOX · MR-01)
            </div>
            <p className="text-[12px] text-[var(--text-secondary)]">
              Gom toàn bộ Work, Phiên AI (:8791) và Tài sản chưa gắn dự án để phân loại hoặc mở lại trực tiếp khi đổi phiên.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="h-7 px-2.5 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] font-mono-tech text-[10.5px] text-[var(--text-primary)] cursor-pointer"
        >
          {expanded ? 'Thu gọn' : `Mở (${uncategorizedWorks.length + sessions.length})`}
        </button>
      </div>

      {expanded && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 pt-1 border-t border-[var(--border-hairline)]">
          {/* Column 1: Uncategorized Works */}
          <div className="space-y-1.5">
            <div className="font-mono-tech text-[10.5px] font-bold uppercase text-[var(--text-muted)]">
              Work chưa gắn Dự án ({uncategorizedWorks.length})
            </div>
            {uncategorizedWorks.length === 0 ? (
              <div className="p-2.5 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[11.5px] text-[var(--text-muted)]">
                Tất cả Work hiện tại đã được phân loại.
              </div>
            ) : (
              uncategorizedWorks.map((w) => (
                <div key={w.id} className="p-2.5 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-mono-tech text-[10.5px] font-bold text-[var(--accent-kicker)] truncate">
                      {w.id} · {w.rawState || w.state}
                    </div>
                    <div className="text-[12px] font-medium text-[var(--text-primary)] truncate">{w.title}</div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {activeProject && onAssignWorkToActiveProject && (
                      <button
                        type="button"
                        onClick={() => onAssignWorkToActiveProject(w)}
                        title={`Gắn vào dự án ${activeProject.code}`}
                        className="h-7 px-2 border border-[var(--accent-primary)] text-[var(--accent-kicker)] font-mono-tech text-[10px] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <FolderPlus className="w-3 h-3" /> Gắn
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onInspectWork({ type: 'WORK', id: w.id })}
                      className="h-7 px-2 border border-[var(--border-strong)] bg-[var(--bg-surface)] font-mono-tech text-[10px] text-[var(--text-primary)] cursor-pointer"
                    >
                      Soi
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Column 2: Recent AI Sessions ready for 1-click Reopen */}
          <div className="space-y-1.5">
            <div className="font-mono-tech text-[10.5px] font-bold uppercase text-[var(--text-muted)]">
              Phiên AI gần đây — Mở lại 1 chạm sang Miền 2 ({sessions.length})
            </div>
            {sessions.length === 0 ? (
              <div className="p-2.5 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[11.5px] text-[var(--text-muted)]">
                Chưa có phiên AI (:8791) hoặc đang ở chế độ độc lập.
              </div>
            ) : (
              sessions.slice(0, 5).map((s) => (
                <div key={s.session_id} className="p-2.5 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-mono-tech text-[10px] text-[var(--text-muted)] truncate">
                      {s.workspace_id} @ {s.branch} {s.work_id ? `· ${s.work_id}` : ''}
                    </div>
                    <div className="text-[12px] font-medium text-[var(--text-primary)] truncate">
                      {s.title || s.session_id}
                    </div>
                  </div>
                  <button
                    type="button"
                    data-testid={`reopen-ai-session-${s.session_id}`}
                    onClick={() => handleOpenSessionInAi(s)}
                    className="h-7 px-2.5 bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] font-mono-tech text-[10px] font-bold uppercase inline-flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    <span>Mở Phiên</span>
                    <ArrowUpRight className="w-3 h-3" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </section>
  );
};
