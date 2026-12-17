/**
 * RON-SHO 1-App 3-Domain Architecture Registry (Wave 1)
 * Canonical source: governance/UNIFIED_3DOMAIN_APP_MANIFEST.json
 * Contracts: DC-01..DC-04 (01_FOUR_CONTRACTS_FREEZE.json)
 */

export type UnifiedDomainId = 'SYSTEM_CONTROL' | 'AI_SPACE' | 'MORE';

export type UnifiedTabId =
  | 'SC-01'
  | 'SC-02'
  | 'SC-03A'
  | 'SC-03B'
  | 'SC-04'
  | 'SC-05'
  | 'AI-01'
  | 'AI-02'
  | 'AI-03'
  | 'MR-01'
  | 'MR-02';

export interface UnifiedTabSpec {
  tabId: UnifiedTabId;
  domainId: UnifiedDomainId;
  title: string;
  weight: 1 | 2;
  modulesCount: number;
  legacySources: string[];
  droppedMocks?: string[];
}

export interface UnifiedSettingsGroup {
  groupId: string;
  labelVi: string;
  items: string[];
}

export const UNIFIED_3DOMAIN_TABS: UnifiedTabSpec[] = [
  { tabId: 'SC-01', domainId: 'SYSTEM_CONTROL', title: 'Executive & Report Studio', weight: 1, modulesCount: 8, legacySources: ['SYS-01', 'PRJ-03'] },
  { tabId: 'SC-02', domainId: 'SYSTEM_CONTROL', title: 'Work Overview & Dispatch', weight: 1, modulesCount: 12, legacySources: ['SYS-02', 'SYS-03'], droppedMocks: ['WS-04'] },
  { tabId: 'SC-03A', domainId: 'SYSTEM_CONTROL', title: 'Asset & Governance Registry', weight: 1, modulesCount: 7, legacySources: ['SYS-04'] },
  { tabId: 'SC-03B', domainId: 'SYSTEM_CONTROL', title: 'System Arsenal & Playground', weight: 1, modulesCount: 7, legacySources: ['WS-08'] },
  { tabId: 'SC-04', domainId: 'SYSTEM_CONTROL', title: 'System Health & Live Trace', weight: 1, modulesCount: 9, legacySources: ['SYS-05', 'SYS-06'] },
  { tabId: 'SC-05', domainId: 'SYSTEM_CONTROL', title: 'Architecture & Automation', weight: 1, modulesCount: 11, legacySources: ['SYS-07', 'SYS-08', 'WS-06'] },
  { tabId: 'AI-01', domainId: 'AI_SPACE', title: 'AI Command Chat & Pipeline', weight: 1, modulesCount: 12, legacySources: ['WS-01', 'WS-02', 'AI-01'] },
  { tabId: 'AI-02', domainId: 'AI_SPACE', title: 'AI Brain, Routing & Quota', weight: 1, modulesCount: 7, legacySources: ['WS-10', 'WS-07', 'WS-09'] },
  { tabId: 'AI-03', domainId: 'AI_SPACE', title: 'Soul Memory, 8 Modes & Notes', weight: 1, modulesCount: 10, legacySources: ['WS-11', 'WS-12', 'WS-03'] },
  { tabId: 'MR-01', domainId: 'MORE', title: 'Projects, Products & Knowledge', weight: 1, modulesCount: 11, legacySources: ['PRJ-01', 'PRJ-02', 'PRJ-04', 'WS-13'], droppedMocks: ['WS-05'] },
  { tabId: 'MR-02', domainId: 'MORE', title: 'Unified Settings', weight: 2, modulesCount: 22, legacySources: ['CC-SETTINGS', 'WS-SETTINGS'] },
];

export const UNIFIED_SETTINGS_GROUPS: UnifiedSettingsGroup[] = [
  { groupId: 'SET-UI', labelVi: 'Giao diện & Ngôn ngữ', items: ['General/Profile', 'Appearance (9 Palette + Light/Dark)', 'Shortcuts', 'Plain Vietnamese & Density (DC-03)'] },
  { groupId: 'SET-INFRA', labelVi: 'Kết nối & Hạ tầng', items: ['Harness & Bridge :8001 Ping', 'Remote Tailscale QR Mobile', 'Ollama Local Server', 'Browser Playwright & CDP :9333', 'Backup/Restore JSON'] },
  { groupId: 'SET-BRAIN', labelVi: 'Não AI & Hạn mức', items: ['AI Providers (4 hãng / 8 Keys)', 'AI Models & Live Stats', 'AI Routing Policy', 'AI Usage & Quota Ledger', 'AI Memory & 5-Layer Soul Config'] },
  { groupId: 'SET-OPS', labelVi: 'Tác chiến & Dự án', items: ['Agent Behavior & 8 Modes', 'Projects Git Repo/Branch', 'AI Tools Registry (55)', 'Operations SLA (DC-01)'] },
  { groupId: 'SET-SAFETY', labelVi: 'An toàn & Kiểm định', items: ['AI Security & Approval Guardrails (GP-07)', 'AI Diagnostics & Defect Radar', 'Design Gate (Rule 11)', 'Upgrade Changelog'] },
];

export const UNIFIED_ARCHITECTURE_METRICS = {
  domainsCount: 3,
  tabsCount: UNIFIED_3DOMAIN_TABS.length,
  tabUnitsCount: UNIFIED_3DOMAIN_TABS.reduce((acc, t) => acc + t.weight, 0),
  realModulesCount: UNIFIED_3DOMAIN_TABS.reduce((acc, t) => acc + t.modulesCount, 0),
  settingsItemsCount: UNIFIED_SETTINGS_GROUPS.reduce((acc, g) => acc + g.items.length, 0),
} as const;
