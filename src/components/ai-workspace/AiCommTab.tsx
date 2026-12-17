import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AiCommMessagesView } from './AiCommMessagesView';
import { AiCommToolbar } from './AiCommToolbar';
import {
  cancelWsRun,
  createWsSession,
  fetchWsJson,
  listWsMessages,
  listWsSessions,
  loadWorkspaceBootstrap,
  runParallelCouncilOrArena,
  streamWsSessionRun,
  type WsBrainOverviewPayload,
} from './aiWorkspaceApi';
import { notifyAiSessionsUpdated, type AiWorkspaceNavState } from './aiWorkspaceStore';
import type { AiExecutionMode, WsChatMessage, WsModelItem, WsProjectItem, WsSessionItem } from './aiWorkspaceTypes';

interface AiCommTabProps {
  navState: AiWorkspaceNavState;
  onUpdateNav: (patch: Partial<AiWorkspaceNavState>) => void;
}

export const AiCommTab: React.FC<AiCommTabProps> = ({ navState, onUpdateNav }) => {
  const [online, setOnline] = useState(true);
  const [noAiAvailable, setNoAiAvailable] = useState(false);
  const [killSwitchLocked, setKillSwitchLocked] = useState(false);
  const [workspaces, setWorkspaces] = useState<WsProjectItem[]>([]);
  const [models, setModels] = useState<WsModelItem[]>([]);
  const [industryPacks, setIndustryPacks] = useState<Array<{ pack_id: string; name_vi: string }>>([]);
  const [pipelines, setPipelines] = useState<Array<{ pipeline_id: string; name: string }>>([]);
  const [selectedPipelineId, setSelectedPipelineId] = useState('');
  const [sessions, setSessions] = useState<WsSessionItem[]>([]);
  const [messages, setMessages] = useState<WsChatMessage[]>([]);
  const [execMode, setExecMode] = useState<AiExecutionMode>('single');
  const [industryPackId, setIndustryPackId] = useState('auto');
  const [selectedModel, setSelectedModel] = useState('auto');
  const [draft, setDraft] = useState('');
  const [lastPrompt, setLastPrompt] = useState('');
  const [isRunning, setIsRunning] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const activeRunRef = useRef<{ runId: string; clientRunId: string; abort: AbortController } | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const loadMessagesFor = useCallback(async (sid: string | null) => {
    if (!sid) {
      setMessages([]);
      return;
    }
    setMessages(await listWsMessages(sid).catch(() => []));
  }, []);

  const bootstrapAll = useCallback(async () => {
    const boot = await loadWorkspaceBootstrap();
    setOnline(boot.online);
    setNoAiAvailable(boot.noAiAvailable);
    setKillSwitchLocked(boot.killSwitchLocked);
    setWorkspaces(boot.workspaces);
    setModels(boot.models);
    if (!boot.online) {
      setErrorText(`Không kết nối được backend Workspace :8791 (${boot.errorDetail || 'OFFLINE'}).`);
      return;
    }
    const [sessList, brain, pipeData] = await Promise.all([
      listWsSessions(navState.workspaceId).catch(() => []),
      fetchWsJson<WsBrainOverviewPayload>('/api/v1/workspace/brain/overview').catch(() => null),
      fetchWsJson<{ pipelines?: Array<{ pipeline_id: string; name: string }> }>('/api/v1/workspace/pipelines').catch(() => null),
    ]);
    setSessions(sessList);
    if (brain?.industry_packs) setIndustryPacks(brain.industry_packs);
    const pList = pipeData?.pipelines ?? [];
    setPipelines(pList);
    if (pList[0] && !selectedPipelineId) setSelectedPipelineId(pList[0].pipeline_id);
    const targetSid =
      navState.activeSessionId && sessList.some((s) => s.session_id === navState.activeSessionId)
        ? navState.activeSessionId
        : sessList[0]?.session_id ?? null;
    if (targetSid !== navState.activeSessionId) onUpdateNav({ activeSessionId: targetSid });
    await loadMessagesFor(targetSid);
  }, [loadMessagesFor, navState.activeSessionId, navState.workspaceId, onUpdateNav, selectedPipelineId]);

  useEffect(() => {
    void bootstrapAll();
  }, [bootstrapAll]);

  useEffect(() => {
    void loadMessagesFor(navState.activeSessionId);
  }, [navState.activeSessionId, loadMessagesFor]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, isRunning]);

  const handleNewSession = async () => {
    setErrorText(null);
    try {
      const created = await createWsSession({
        workspace_id: navState.workspaceId,
        branch: navState.branch,
        mode: 'ask',
        model_id: selectedModel,
      });
      setSessions((prev) => [created, ...prev]);
      onUpdateNav({ activeSessionId: created.session_id });
      setMessages([]);
      notifyAiSessionsUpdated();
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : String(err));
    }
  };

  const handleStop = async () => {
    const cur = activeRunRef.current;
    if (!cur) return;
    cur.abort.abort();
    await cancelWsRun(cur.runId || cur.clientRunId).catch(() => {});
    setIsRunning(false);
  };

  const handleSend = async (overridePrompt?: string) => {
    const text = (overridePrompt ?? draft).trim();
    if (!text || isRunning) return;
    setErrorText(null);
    if (killSwitchLocked) {
      setErrorText('KILL_SWITCH_423: Đang đóng băng khẩn cấp (HTTP 423) — mọi lệnh chạy AI bị khóa.');
      return;
    }
    if (!online || noAiAvailable) {
      setErrorText('NO_AI_AVAILABLE: Không có Provider AI sẵn sàng hoặc :8791 đang tắt — không sinh phản hồi giả.');
      return;
    }
    if (!overridePrompt) setDraft('');
    setLastPrompt(text);

    let sid = navState.activeSessionId;
    try {
      if (!sid) {
        const created = await createWsSession({
          workspace_id: navState.workspaceId,
          branch: navState.branch,
          mode: 'ask',
          model_id: selectedModel,
        });
        sid = created.session_id;
        setSessions((prev) => [created, ...prev]);
        onUpdateNav({ activeSessionId: sid });
        notifyAiSessionsUpdated();
      }
      const userMsgId = `u-${Date.now()}`;
      const asstMsgId = `a-${Date.now()}`;
      setMessages((prev) => [
        ...prev,
        { message_id: userMsgId, role: 'user', content: text },
        { message_id: asstMsgId, role: 'assistant', content: '', reasoning_trace: '', tool_cards: [] },
      ]);
      setIsRunning(true);

      if (execMode === 'pipeline') {
        if (!selectedPipelineId) throw new Error('Chưa chọn Pipeline Chuyên Gia.');
        const pSess = await fetchWsJson<{ session?: { session_id?: string }; session_id?: string }>(
          '/api/v1/workspace/pipelines/sessions/create',
          { method: 'POST', body: JSON.stringify({ pipeline_id: selectedPipelineId, title: text.slice(0, 48) }) }
        );
        const psid = pSess.session?.session_id || pSess.session_id || sid;
        const pRes = await fetchWsJson<{ final_output?: string; output?: string; steps?: Array<{ step_name?: string; output?: string }> }>(
          '/api/v1/workspace/pipelines/send',
          { method: 'POST', body: JSON.stringify({ pipeline_id: selectedPipelineId, session_id: psid, prompt: text }) }
        );
        const rendered =
          pRes.final_output || pRes.output || (pRes.steps ?? []).map((s) => `### ${s.step_name || 'Step'}\n${s.output || ''}`).join('\n\n') || 'Hoàn tất Pipeline.';
        setMessages((prev) => prev.map((m) => (m.message_id === asstMsgId ? { ...m, content: rendered, provider: 'Pipeline Engine', status: 'DONE' } : m)));
        return;
      }

      if (execMode === 'council_3' || execMode === 'council_5' || execMode === 'arena_gp07') {
        const parRes = await runParallelCouncilOrArena({
          session_id: sid,
          prompt: text,
          execution_mode: execMode === 'arena_gp07' ? 'arena_gp07' : 'council',
          parallel_count: execMode === 'council_5' ? 5 : 3,
          industry_pack_id: industryPackId,
        });
        const synth = String(parRes.synthesis || parRes.final_answer || parRes.summary || JSON.stringify(parRes, null, 2));
        const branches = Array.isArray(parRes.branches) ? (parRes.branches as WsChatMessage['parallel_branches']) : undefined;
        setMessages((prev) =>
          prev.map((m) =>
            m.message_id === asstMsgId ? { ...m, content: synth, provider: execMode.toUpperCase(), parallel_branches: branches, status: 'DONE' } : m
          )
        );
        return;
      }

      const clientRunId = `cr-${Date.now().toString(36)}`;
      const abort = new AbortController();
      activeRunRef.current = { runId: '', clientRunId, abort };
      await streamWsSessionRun(
        sid,
        { prompt: text, client_run_id: clientRunId, workspace_id: navState.workspaceId, branch: navState.branch, mode: 'ask', model_id: selectedModel, industry_pack_id: industryPackId },
        (ev) => {
          const evType = String(ev.type || '');
          if (evType === 'run_started') {
            if (activeRunRef.current) activeRunRef.current.runId = String(ev.run_id || '');
            setMessages((prev) => prev.map((m) => (m.message_id === asstMsgId ? { ...m, provider: String(ev.provider || ''), model_id: String(ev.model_id || '') } : m)));
          } else if (evType === 'reasoning_delta') {
            setMessages((prev) => prev.map((m) => (m.message_id === asstMsgId ? { ...m, reasoning_trace: `${m.reasoning_trace || ''}${String(ev.delta || '')}` } : m)));
          } else if (evType === 'message_delta') {
            setMessages((prev) => prev.map((m) => (m.message_id === asstMsgId ? { ...m, content: `${m.content}${String(ev.delta || '')}` } : m)));
          } else if (evType === 'tool_card') {
            setMessages((prev) =>
              prev.map((m) =>
                m.message_id === asstMsgId
                  ? { ...m, tool_cards: [...(m.tool_cards ?? []), { title: String(ev.title || 'Tool'), status: String(ev.status || 'done'), duration_ms: Number(ev.duration_ms || 0) }] }
                  : m
              )
            );
          } else if (evType === 'run_completed') {
            setMessages((prev) => prev.map((m) => (m.message_id === asstMsgId ? { ...m, status: String(ev.status || 'DONE'), latency_ms: Number(ev.latency_ms || 0) } : m)));
            notifyAiSessionsUpdated();
          }
        },
        abort.signal
      );
    } catch (err) {
      if ((err as Error).name !== 'AbortError') setErrorText(err instanceof Error ? err.message : String(err));
    } finally {
      activeRunRef.current = null;
      setIsRunning(false);
    }
  };

  return (
    <div data-testid="ai-comm-tab" className="flex flex-col gap-3 min-h-[calc(100dvh-11.5rem)]">
      <AiCommToolbar
        online={online}
        noAiAvailable={noAiAvailable}
        killSwitchLocked={killSwitchLocked}
        execMode={execMode}
        onExecModeChange={setExecMode}
        industryPackId={industryPackId}
        onIndustryChange={setIndustryPackId}
        industryPacks={industryPacks}
        selectedModel={selectedModel}
        onModelChange={setSelectedModel}
        models={models}
        workspaces={workspaces}
        workspaceId={navState.workspaceId}
        branch={navState.branch}
        onWorkspaceChange={(wsId, br) => onUpdateNav({ workspaceId: wsId, branch: br, activeSessionId: null })}
        onBranchChange={(br) => onUpdateNav({ branch: br })}
        sessions={sessions}
        activeSessionId={navState.activeSessionId}
        onSelectSession={(sid) => onUpdateNav({ activeSessionId: sid })}
        onNewSession={() => void handleNewSession()}
        pipelines={pipelines}
        selectedPipelineId={selectedPipelineId}
        onSelectPipeline={setSelectedPipelineId}
      />
      <AiCommMessagesView
        workspaceId={navState.workspaceId}
        branch={navState.branch}
        messages={messages}
        errorText={errorText}
        lastPrompt={lastPrompt}
        killSwitchLocked={killSwitchLocked}
        isRunning={isRunning}
        draft={draft}
        onDraftChange={setDraft}
        onSend={(ovr) => void handleSend(ovr)}
        onStop={() => void handleStop()}
        bottomRef={bottomRef}
      />
    </div>
  );
};
