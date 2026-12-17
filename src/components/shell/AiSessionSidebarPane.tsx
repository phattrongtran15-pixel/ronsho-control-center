import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Bot, Bookmark, FileText, Grid, MessageSquarePlus, Pin, Search, Trash2, X } from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { createWsSession, deleteWsSession, listWsSessions } from '../ai-workspace/aiWorkspaceApi';
import { AI_SESSIONS_EVENT, useAiWorkspaceNavigation } from '../ai-workspace/aiWorkspaceStore';
import { MORE_TOOLS_CATALOG, type WsSessionItem } from '../ai-workspace/aiWorkspaceTypes';

const SAVED_SESSIONS_KEY = 'ronsho_ws_saved_sessions_v1';

function loadSavedIds(): string[] {
  try {
    const raw = window.localStorage.getItem(SAVED_SESSIONS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export const AiSessionSidebarPane: React.FC = () => {
  const { bi } = useI18n();
  const { pinnedIds, navState, togglePin, navigateTab, selectSession } = useAiWorkspaceNavigation();
  const [sessions, setSessions] = useState<WsSessionItem[]>([]);
  const [query, setQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [onlySaved, setOnlySaved] = useState(false);
  const [savedIds, setSavedIds] = useState<string[]>(() => loadSavedIds());

  const refreshSessions = useCallback(async () => {
    try {
      const list = await listWsSessions(navState.workspaceId);
      setSessions(list);
    } catch {
      setSessions([]);
    }
  }, [navState.workspaceId]);

  useEffect(() => {
    void refreshSessions();
    const onSync = () => void refreshSessions();
    window.addEventListener(AI_SESSIONS_EVENT, onSync);
    return () => window.removeEventListener(AI_SESSIONS_EVENT, onSync);
  }, [refreshSessions]);

  const toggleSave = (id: string) => {
    setSavedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        window.localStorage.setItem(SAVED_SESSIONS_KEY, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  };

  const handleCreateSession = async () => {
    try {
      const created = await createWsSession({
        workspace_id: navState.workspaceId,
        branch: navState.branch,
        mode: 'ask',
      });
      setSessions((prev) => [created, ...prev]);
      selectSession(created.session_id);
    } catch {
      navigateTab('comm', null);
    }
  };

  const handleDeleteSession = async (sid: string) => {
    try {
      await deleteWsSession(sid);
      const remaining = sessions.filter((s) => s.session_id !== sid);
      setSessions(remaining);
      if (navState.activeSessionId === sid) {
        selectSession(remaining[0]?.session_id ?? null);
      }
    } catch {
      /* ignore */
    }
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sessions.filter((s) => {
      if (onlySaved && !savedIds.includes(s.session_id)) return false;
      if (!q) return true;
      return (s.title || '').toLowerCase().includes(q) || s.session_id.toLowerCase().includes(q);
    });
  }, [sessions, query, onlySaved, savedIds]);

  return (
    <div data-testid="kilo-session-sidebar" className="flex-1 min-h-0 flex flex-col py-2 px-2 gap-1">
      {/* 3-Tab Quick Jump on Sidebar */}
      <div className="space-y-0.5 pb-1.5 border-b border-[var(--border-hairline)]">
        {[
          { id: 'comm' as const, label: 'AI Communication', icon: <Bot className="w-3.5 h-3.5" /> },
          { id: 'note' as const, label: 'Note & Soul 5-Tầng', icon: <FileText className="w-3.5 h-3.5" /> },
          { id: 'more' as const, label: 'More · Kho mở rộng', icon: <Grid className="w-3.5 h-3.5" /> },
        ].map((item) => {
          const active = navState.tab === item.id && (item.id !== 'more' || !navState.activeTool);
          return (
            <button
              key={item.id}
              type="button"
              data-testid={`ai-sidebar-tab-${item.id}`}
              onClick={() => navigateTab(item.id, null)}
              className={`w-full h-8 px-2.5 rounded-[7px] flex items-center gap-2 text-[12px] cursor-pointer transition-colors ${
                active
                  ? 'bg-[var(--bg-hover)] text-[var(--text-primary)] font-semibold border border-[var(--border-strong)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-canvas)]'
              }`}
            >
              {item.icon}
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Pinned Tools from Tab 3 More (1-Click Access + Unpin) */}
      {pinnedIds.length > 0 && (
        <div data-testid="ai-sidebar-pinned-section" className="py-1.5 border-b border-[var(--border-hairline)] space-y-1">
          <div className="px-2 flex items-center justify-between text-[10.5px] font-semibold text-[var(--accent-kicker)]">
            <span className="inline-flex items-center gap-1">
              <Pin className="w-3 h-3" /> Đã ghim ({pinnedIds.length})
            </span>
          </div>
          {pinnedIds.map((pid) => {
            const spec = MORE_TOOLS_CATALOG.find((c) => c.id === pid);
            if (!spec) return null;
            const active = navState.tab === 'more' && navState.activeTool === pid;
            return (
              <div
                key={pid}
                data-testid={`ai-sidebar-pinned-item-${pid}`}
                className={`group flex items-center gap-1 rounded-[7px] ${
                  active ? 'bg-[var(--bg-hover)] text-[var(--text-primary)] font-semibold' : 'text-[var(--text-secondary)] hover:bg-[var(--bg-canvas)]'
                }`}
              >
                <button
                  type="button"
                  data-testid={`ai-sidebar-open-pin-${pid}`}
                  onClick={() => navigateTab('more', pid)}
                  className="flex-1 min-w-0 px-2.5 py-1.5 text-left text-[12px] truncate cursor-pointer"
                >
                  {spec.shortVi}
                </button>
                <button
                  type="button"
                  data-testid={`ai-sidebar-unpin-${pid}`}
                  onClick={() => togglePin(pid)}
                  aria-label={`Bỏ ghim ${spec.shortVi}`}
                  className="p-1 pr-1.5 text-[var(--text-muted)] hover:text-[var(--status-danger)] cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Session Controls */}
      <button
        type="button"
        data-testid="kilo-new-session-btn"
        onClick={() => void handleCreateSession()}
        className="w-full h-8 px-2.5 rounded-[7px] flex items-center gap-2 text-[12px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
      >
        <MessageSquarePlus className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
        <span className="truncate">{bi('Phiên mới (:8791)', 'New session (:8791)')}</span>
      </button>

      <div className="flex items-center gap-1">
        <button
          type="button"
          data-testid="kilo-search-toggle-btn"
          onClick={() => setSearchOpen((v) => !v)}
          className="flex-1 h-7 px-2 rounded-[6px] flex items-center gap-1.5 text-[11.5px] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] cursor-pointer"
        >
          <Search className="w-3.5 h-3.5" />
          <span>{bi('Tìm', 'Search')}</span>
        </button>
        <button
          type="button"
          data-testid="kilo-saved-toggle-btn"
          onClick={() => setOnlySaved((v) => !v)}
          className={`h-7 px-2 rounded-[6px] flex items-center gap-1 text-[11.5px] cursor-pointer ${
            onlySaved ? 'bg-[var(--bg-hover)] text-[var(--accent-kicker)] font-semibold' : 'text-[var(--text-secondary)]'
          }`}
        >
          <Bookmark className="w-3.5 h-3.5" fill={onlySaved ? 'currentColor' : 'none'} />
          <span>{savedIds.length}</span>
        </button>
      </div>

      {searchOpen && (
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={bi('Lọc phiên chat...', 'Filter sessions...')}
          className="w-full h-7 px-2.5 rounded-[6px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[11.5px] text-[var(--text-primary)]"
        />
      )}

      {/* Active Sessions List */}
      <div className="flex-1 overflow-y-auto space-y-0.5 pr-0.5 pt-1" data-testid="ai-sidebar-sessions-list">
        {filtered.length === 0 ? (
          <div className="px-2 py-3 text-[11.5px] text-[var(--text-muted)]">
            {bi('Chưa có phiên khớp lọc.', 'No matching sessions.')}
          </div>
        ) : (
          filtered.map((sess) => {
            const isActive = sess.session_id === navState.activeSessionId;
            const isSaved = savedIds.includes(sess.session_id);
            return (
              <div
                key={sess.session_id}
                className={`group flex items-center gap-0.5 rounded-[7px] ${
                  isActive ? 'bg-[var(--bg-hover)] text-[var(--text-primary)] font-semibold' : 'text-[var(--text-secondary)] hover:bg-[var(--bg-canvas)]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => selectSession(sess.session_id, { workspaceId: sess.workspace_id || navState.workspaceId, branch: sess.branch || navState.branch })}
                  className="flex-1 min-w-0 px-2.5 py-1.5 text-left text-[12px] truncate cursor-pointer"
                  title={sess.title || sess.session_id}
                >
                  {sess.title || sess.session_id}
                </button>
                <button
                  type="button"
                  onClick={() => toggleSave(sess.session_id)}
                  aria-label="Lưu phiên"
                  className={`p-1 cursor-pointer ${isSaved ? 'text-[var(--accent-primary)]' : 'opacity-0 group-hover:opacity-100 text-[var(--text-muted)]'}`}
                >
                  <Bookmark className="w-3 h-3" fill={isSaved ? 'currentColor' : 'none'} />
                </button>
                <button
                  type="button"
                  onClick={() => void handleDeleteSession(sess.session_id)}
                  aria-label="Xóa phiên"
                  className="p-1 pr-1.5 opacity-0 group-hover:opacity-100 text-[var(--text-muted)] hover:text-[var(--status-danger)] cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
