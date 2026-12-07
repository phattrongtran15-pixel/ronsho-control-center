import React from 'react';
import { useA2AProtocol } from '../state/A2AProtocolContext';
import { useI18n } from '../i18n/I18nContext';
import { ReportMasthead } from '../components/editorial/EditorialKit';
import { A2AFallbackNoticeBanner, A2AModeToggle } from '../components/a2a/A2AModeToggle';
import { FleetDirectorySection } from '../components/a2a/FleetDirectorySection';
import { OrchestratorChatSection } from '../components/a2a/OrchestratorChatSection';
import { TimelineTraceSection } from '../components/a2a/TimelineTraceSection';

export const M13A2AFleetCommand: React.FC = () => {
  const { bi } = useI18n();
  const { mode, dataset } = useA2AProtocol();

  const onlineCount = dataset.agents.filter((a) => a.enabled && a.status === 'ONLINE').length;

  return (
    <div className="space-y-5" data-testid="module-m13-a2a-fleet-command">
      <ReportMasthead
        title={bi('Điều phối A2A', 'A2A Command')}
        scope={bi(
          `Danh bạ ${dataset.group.group_id} · điều phối ${dataset.group.lead_actor_id} → ${dataset.group.verifier_actor_id} (GP-07) & Gantt.`,
          `${dataset.group.group_id} directory · ${dataset.group.lead_actor_id} → ${dataset.group.verifier_actor_id} (GP-07) dispatch & Gantt.`
        )}
        summaryText={`RON-SHO A2A Command · Mode: ${mode} · Group: ${dataset.group.group_id} · Agents: ${dataset.agents.length} (${onlineCount} ONLINE) · max_hop=${dataset.group.max_hop} · Traces: ${dataset.traces.length}`}
        extraActions={<A2AModeToggle />}
      />

      <A2AFallbackNoticeBanner />

      {/* AREA 1 · DANH BẠ TÁC NHÂN (CRUD + TRẠNG THÁI ONLINE + PHÂN TÁCH HỌ AI GP-07) */}
      <FleetDirectorySection />

      {/* AREA 2 & 3 SIDE-BY-SIDE (Action-Result Locality: gửi lệnh bên trái, Gantt cập nhật ngay bên phải) */}
      <div className="grid grid-cols-1 2xl:grid-cols-2 gap-5 items-start min-w-0">
        <div className="min-w-0">
          <OrchestratorChatSection />
        </div>
        <div className="min-w-0">
          <TimelineTraceSection />
        </div>
      </div>
    </div>
  );
};
