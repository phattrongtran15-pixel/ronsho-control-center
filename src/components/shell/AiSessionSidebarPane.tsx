import React, { useMemo, useState } from 'react';
import { Bookmark, MessageSquarePlus, Search, Trash2 } from 'lucide-react';
import { useSteward } from '../../state/StewardContext';
import { useI18n } from '../../i18n/I18nContext';

const SAVED_SESSIONS_KEY = 'ronsho_kilo_saved_sessions_v1';

function loadSavedIds(): string[] {
  try {
    const raw = window.localStorage.getItem(SAVED_SESSIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export const AiSessionSidebarPane: React.FC = () => {
  const { bi } = useI18n();
  const {
    conversations,
    activeConversationId,
    selectConversation,
    createConversation,
    deleteConversation,
  } = useSteward();

  const [query, setQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [onlySaved, setOnlySaved] = useState(false);
  const [savedIds, setSavedIds] = useState<string[]>(() => loadSavedIds());

  const toggleSave = (id: string) => {
    setSavedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        window.localStorage.setItem(SAVED_SESSIONS_KEY, JSON.stringify(next));
      } catch {
        // ignore storage error
      }
      return next;
    });
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return conversations.filter((conv) => {
      if (onlySaved && !savedIds.includes(conv.id)) return false;
      if (!q) return true;
      return (
        conv.title.toLowerCase().includes(q) ||
        conv.messages.some((m) => m.content.toLowerCase().includes(q))
      );
    });
  }, [conversations, query, onlySaved, savedIds]);

  return (
    <div data-testid="kilo-session-sidebar" className="flex-1 min-h-0 flex flex-col py-2 px-2 gap-1">
      {/* Primary Kilo-style top controls */}
      <button
        type="button"
        data-testid="kilo-new-session-btn"
        onClick={() => createConversation()}
        className="w-full h-8 px-2.5 rounded-[7px] flex items-center gap-2 text-[12.5px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
      >
        <MessageSquarePlus className="w-4 h-4 text-[var(--text-secondary)] shrink-0" />
        <span className="truncate">{bi('Phiên mới', 'New session')}</span>
      </button>

      <button
        type="button"
        data-testid="kilo-search-toggle-btn"
        onClick={() => setSearchOpen((v) => !v)}
        className={`w-full h-8 px-2.5 rounded-[7px] flex items-center gap-2 text-[12.5px] transition-colors cursor-pointer ${
          searchOpen
            ? 'bg-[var(--bg-hover)] text-[var(--text-primary)] font-medium'
            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
        }`}
      >
        <Search className="w-4 h-4 shrink-0" />
        <span className="truncate">{bi('Tìm kiếm', 'Search')}</span>
      </button>

      {searchOpen && (
        <div className="px-1 py-1">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={bi('Lọc phiên chat...', 'Filter sessions...')}
            className="w-full h-7 px-2.5 rounded-[6px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] focus:border-[var(--accent-primary)] focus:outline-none text-[12px] text-[var(--text-primary)]"
          />
        </div>
      )}

      <button
        type="button"
        data-testid="kilo-saved-toggle-btn"
        onClick={() => setOnlySaved((v) => !v)}
        className={`w-full h-8 px-2.5 rounded-[7px] flex items-center justify-between gap-2 text-[12.5px] transition-colors cursor-pointer ${
          onlySaved
            ? 'bg-[var(--bg-hover)] text-[var(--text-primary)] font-medium'
            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
        }`}
      >
        <span className="flex items-center gap-2 min-w-0">
          <Bookmark className="w-4 h-4 shrink-0" fill={onlySaved ? 'currentColor' : 'none'} />
          <span className="truncate">{bi('Đã lưu', 'Saved')}</span>
        </span>
        {savedIds.length > 0 && (
          <span className="font-mono-tech text-[10px] text-[var(--text-muted)]">{savedIds.length}</span>
        )}
      </button>

      <div className="mt-3 mb-1 px-2 flex items-center justify-between">
        <span className="text-[11px] font-semibold text-[var(--text-muted)]">
          {onlySaved ? bi('Phiên đã lưu', 'Saved') : bi('Đang hoạt động', 'Active')}
        </span>
        <span className="font-mono-tech text-[10px] text-[var(--text-muted)]">{filtered.length}</span>
      </div>

      {/* Scrollable Active Sessions List */}
      <div className="flex-1 overflow-y-auto space-y-0.5 pr-0.5">
        {filtered.length === 0 ? (
          <div className="px-2 py-4 text-[11.5px] text-[var(--text-muted)]">
            {bi('Chưa có phiên phù hợp.', 'No matching sessions.')}
          </div>
        ) : (
          filtered.map((conv) => {
            const isActive = conv.id === activeConversationId;
            const isSaved = savedIds.includes(conv.id);
            return (
              <div
                key={conv.id}
                className={`group flex items-center gap-1 rounded-[7px] transition-colors ${
                  isActive
                    ? 'bg-[var(--bg-hover)] text-[var(--text-primary)]'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-canvas)] hover:text-[var(--text-primary)]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => selectConversation(conv.id)}
                  className="flex-1 min-w-0 px-2.5 py-1.5 text-left text-[12px] truncate cursor-pointer"
                  title={conv.title}
                >
                  {conv.title || bi('Phiên mới', 'New session')}
                </button>
                <button
                  type="button"
                  onClick={() => toggleSave(conv.id)}
                  aria-label="Save session"
                  className={`p-1 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer ${
                    isSaved ? 'opacity-100 text-[var(--accent-primary)]' : 'text-[var(--text-muted)]'
                  }`}
                >
                  <Bookmark className="w-3 h-3" fill={isSaved ? 'currentColor' : 'none'} />
                </button>
                {conversations.length > 1 && (
                  <button
                    type="button"
                    onClick={() => deleteConversation(conv.id)}
                    aria-label="Delete session"
                    className="p-1 pr-1.5 opacity-0 group-hover:opacity-100 text-[var(--text-muted)] hover:text-[var(--data-coral)] transition-opacity cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
