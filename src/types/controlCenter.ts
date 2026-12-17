export type ModuleId =
  | 'M01_EXECUTIVE'
  | 'M02_DECISIONS'
  | 'M03_WORK'
  | 'M04_AI_FLEET'
  | 'M05_SAFETY_LOCKS'
  | 'M06_RUNTIME_OPS'
  | 'M07_VERIFICATION'
  | 'M08_ARCHITECTURE'
  | 'M09_ASSETS'
  | 'M10_KNOWLEDGE'
  | 'M11_REPORTS'
  | 'M12_A2A_INSPECTOR'
  | 'M13_A2A_FLEET_COMMAND'
  | 'M14_AGENT_LIVE_TRACE'
  | 'M15_PROJECT_HUB'
  | 'M16_SELF_HEALTH'
  | 'M17_AI_STEWARD'
  | 'M18_AI_NOTES'
  | 'M19_CHAT_TRUTH'
  | 'M20_AUTOMATION_CONTROL'
  | 'M21_SYSTEM_ARSENAL'
  | 'CMD_WORK'
  | 'CMD_SESSIONS'
  | 'CMD_HEALTH'
  | 'CMD_TRACES'
  | 'CMD_AI_GUIDE';

export type ThemeMode = 'dark' | 'light';
export type DensityMode = 'compact' | 'comfortable' | 'presentation';
export type DataMode = 'DEMO' | 'CONNECTED' | 'IMPORTED';
export type FreshnessState = 'DEMO_SNAPSHOT' | 'FRESH' | 'STALE' | 'ERROR';

export type SemanticLevel = 'nominal' | 'warning' | 'critical' | 'unknown' | 'accent';

export type CanonicalWorkState = 'HOLD_PENDING' | 'DONE' | 'VERIFIED' | 'ACCEPTED';
export type EvidenceLevel = 'E0' | 'E1' | 'E2' | 'E3' | 'E4' | 'E5';
export type BlockHashComparison = 'MATCH_PREFIX' | 'DRIFT' | 'NO_EXPLICIT_PREFIX_FOUND';

export interface ProvenanceInfo {
  sourceLabel: string;
  sourceUrlOrPath: string;
  capturedAt: string;
  mode: DataMode;
  note?: string;
}

export interface SnapshotMeta {
  version: string;
  baseline: string;
  baselineVerified: boolean;
  host: string;
  gitHead: string;
  auditWindowUtc: string;
  captureAt: string;
  workId: string;
  actorReceipt: string;
  authorityStatus: string;
  scopeNote: string;
  limitations: string[];
  globalE2ECoverage: string;
  e2eRunsThisAudit: number;
  independentVerifiedThisAudit: number;
  dataMode: DataMode;
  freshness: FreshnessState;
  lastError: string | null;
  connectedBaseUrl: string;
}

export interface CoreBlock {
  id: string;
  name: string;
  layer: 'T1' | 'T2';
  facade: string;
  sha256: string;
  expectedPrefix: string | null;
  comparison: BlockHashComparison;
  pythonFiles: number;
  methods: string[];
  gitTracked: boolean;
  astParse: boolean;
  boxContractPresent: boolean;
  assetCardPresent: boolean;
  dossierFiles: string[];
  testThisAudit: string;
  dependsOn: string[];
  responsibility: string;
}

export interface GapRecord {
  id: string;
  severity: 'P0' | 'P1' | 'P2';
  title: string;
  summary: string;
  affectedBlocks: string[];
  affectedWorkflows: string[];
  requiredAction: string;
  sourceRef: string;
}

export interface WorkExecutiveBrief {
  workId: string;
  problemTitle: string;
  categoryCode: string;
  categoryLabel: string;
  importance: string;
  urgency: string;
  quadrant: string;
  quadrantLabel: string;
  quadrantDesc: string;
  statusHuman: string;
  phenomenon: string;
  keyPoint: string;
  deliveredSummary: string;
  recommendedAction: string;
  evidenceFiles: string[];
  traceStats?: { totalSteps: number; okSteps: number; errSteps: number; cleanPct: number; touchedFilesCount: number };
  handoffId?: string | null;
  verificationId?: string | null;
  verifierId?: string | null;
  ageHours?: number;
  isCustomized?: boolean;
}

export interface WorkItem {
  id: string;
  title: string;
  executiveBrief?: WorkExecutiveBrief | null;
  mission: string;
  domain: string;
  state: CanonicalWorkState;
  rawState?: string;
  needsRon: boolean;
  priority: 'P0' | 'P1' | 'P2';
  ownerActorId: string;
  sessionId: string | null;
  verifierId: string | null;
  workflowId: string;
  blockIds: string[];
  expected: string;
  actual: string;
  blocker: string | null;
  dependencies: string[];
  checkpoint: string;
  evidenceRefs: string[];
  evidenceLevel: EvidenceLevel;
  authorityCeiling: string;
  updatedAt: string;
  nextAction: string;
  provenance: ProvenanceInfo;
}

export interface DecisionOption {
  id: string;
  label: string;
  impact: string;
  risk: string;
  reversible: string;
}

export interface DecisionPacket {
  id: string;
  workId: string;
  group: 'P0_GOVERNANCE_CONFLICT' | 'SOVEREIGN_ACCEPTANCE' | 'OPERATIONAL_ESCALATION';
  priority: 'P0' | 'P1' | 'P2';
  mission: string;
  problem: string;
  expected: string;
  actual: string;
  options: DecisionOption[];
  impactSummary: string;
  evidenceRefs: string[];
  authorityRequired: string;
  authorityVerified: boolean;
  nextAction: string;
  sourceRef: string;
  capturedAt: string;
  relatedGapId?: string;
  relatedSessionId?: string;
}

export interface AISession {
  id: string;
  aiHome: string;
  platform: 'WEB' | 'APP' | 'CLI' | 'DAEMON';
  chatId: string;
  actorId: string;
  workId: string | null;
  turn: number | null;
  contextWindow: number | null;
  contextPercent: number | null;
  checkpoint: string;
  lastTool: string;
  status: 'ONLINE' | 'IDLE' | 'DEGRADED' | 'UNKNOWN';
  systemEpoch: string;
  hopCount: number | null;
  bindingVerified: boolean;
  handoffTarget: string | null;
  provenance: ProvenanceInfo;
}

export interface FileLockRecord {
  id: string;
  scopePath: string;
  workOwnerId: string;
  actorId: string;
  fencingToken: string;
  fcfsOrder: number;
  ttlSeconds: number | null;
  acquiredAt: string;
  status: 'ACTIVE' | 'EXPIRED' | 'CONFLICT_REJECTED';
}

export interface ConflictLogEntry {
  id: string;
  timestamp: string;
  type: 'POLICY_CONFLICT' | 'STALE_TOKEN' | 'LOCK_CONTENTION' | 'SCOPE_DENIAL';
  severity: 'P0' | 'P1' | 'P2';
  summary: string;
  actorId: string;
  workId: string;
  sourceRef: string;
}

export interface RuntimeService {
  id: string;
  name: string;
  port: number;
  role: string;
  url: string;
  listening: boolean | null;
  httpStatus: number | null;
  semanticStatus: 'ONLINE' | 'DEGRADED' | 'ERROR_404' | 'NOT_OBSERVED' | 'SANDBOX_READ_ONLY';
  localProbe: string;
  tailscaleProbe: string;
  responseSha256: string | null;
  runtimeVersion: string | null;
  notes: string;
}

export interface RuntimeIncident {
  id: string;
  timestamp: string;
  severity: 'P0' | 'P1' | 'P2';
  servicePort: number | null;
  title: string;
  rootCause: string;
  semanticImpact: string;
  owner: string;
  status: 'OPEN' | 'INVESTIGATING' | 'MITIGATED';
  gapId?: string;
}

export interface VerificationItem {
  id: string;
  workId: string;
  title: string;
  builderActor: string;
  builderFamily: string;
  verifierActor: string;
  verifierFamily: string;
  independentFamilyCheck: 'PASS' | 'FAIL_SAME_FAMILY' | 'UNASSIGNED';
  workState: CanonicalWorkState;
  verdict: 'QUEUE_PENDING' | 'VERIFIED' | 'HOLD_REWORK' | 'BLOCKED';
  expected: string;
  actual: string;
  testResult: string;
  artifactSha256: string | null;
  reworkCount: number;
  humanAcceptance: 'PENDING' | 'ACCEPTED' | 'REQUIRED';
  evidenceRefs: string[];
  updatedAt: string;
}

export interface HubAsset {
  id: string;
  path: string;
  name: string;
  category: 'HUB_5174' | 'SCHEMA' | 'GOVERNANCE' | 'CONTROL_SOURCE';
  bytes: number | null;
  fileSha256: string;
  httpResponseSha256: string | null;
  hubPrefix: string | null;
  matchPrefix: boolean | null;
  fullReferenceHashMatch: 'UNKNOWN' | 'VERIFIED' | 'MISMATCH';
  workId: string;
  version: string;
  owner: string;
  source: string;
  dependencies: string[];
  maturity: string;
  verification: string;
  acceptance: string;
  previewExcerpt: string;
}

export interface WorkflowContract {
  workflowId: string;
  macroCycle: string;
  phase: string;
  priority: 'P0' | 'P1' | 'P2';
  name: string;
  responsibleRole: string;
  input: string;
  physicalReuse: string;
  interfaceEvidence: string;
  authority: string;
  process: string;
  output: string;
  happyTest: string;
  negativeTest: string;
  recovery: string;
  requiredEvidence: string;
  auditLevel: EvidenceLevel;
  gap: string;
  dependencies: string[];
  e2eThisAudit: string;
  acceptance: string;
  workflowState: string;
  inFirstSlice: boolean;
}

export interface StaticRouteRecord {
  source: string;
  line: number;
  method: 'GET' | 'POST';
  route: string;
  authorityGate: 'READ_ONLY' | 'PROTECTED_MUTATION';
  observedInAudit: boolean;
}

export interface KnowledgeDoc {
  id: string;
  category: 'CHARTER' | 'SOP' | 'PLAYBOOK' | 'AI_GUIDANCE' | 'BOOTSTRAP' | 'DECISION_RULES' | 'HANDOVER';
  title: string;
  version: string;
  sourcePath: string;
  sha256: string | null;
  updatedAt: string;
  summary: string;
  sections: { heading: string; body: string }[];
  relatedIds: string[];
}

export interface ControlCenterCounts {
  totalWorks: number;
  pending?: number;
  inProcess?: number;
  hold?: number;
  blocked?: number;
  done: number;
  verified: number;
  accepted: number;
  cancelled?: number;
  staleOver24h?: number;
  autoBindCount?: number;
  holdPending: number;
  needsRon: number;
  openVerifierQueue: number;
  sessions: number;
  activeLocks: number;
  inFlight: number;
  stuck: number;
  killSwitchEnabled: boolean;
  canonicalTools: number;
  actualMcpTools: number;
  skillCardsPhysical: number;
  skillCardsMasterReported: number;
  hubAssets: number;
  coreBlocks: number;
  pythonFilesInBlocks: number;
  zoneContracts: number;
  logicalTablesContract: number;
  dbBytes: number;
  dbWalPresent: boolean;
}

export interface ControlCenterSnapshot {
  meta: SnapshotMeta;
  counts: ControlCenterCounts;
  blocks: CoreBlock[];
  gaps: GapRecord[];
  works: WorkItem[];
  decisions: DecisionPacket[];
  sessions: AISession[];
  locks: FileLockRecord[];
  conflictLogs: ConflictLogEntry[];
  services: RuntimeService[];
  incidents: RuntimeIncident[];
  verifications: VerificationItem[];
  assets: HubAsset[];
  workflows: WorkflowContract[];
  staticRoutes: StaticRouteRecord[];
  zoneContracts: string[];
  knowledgeDocs: KnowledgeDoc[];
}

export type InspectorEntityType =
  | 'WORK'
  | 'DECISION'
  | 'SESSION'
  | 'BLOCK'
  | 'GAP'
  | 'VERIFICATION'
  | 'ASSET'
  | 'WORKFLOW'
  | 'SERVICE'
  | 'INCIDENT'
  | 'LOCK';

export interface InspectorSelection {
  type: InspectorEntityType;
  id: string;
}

export interface SearchResultItem {
  id: string;
  type: InspectorEntityType;
  title: string;
  subtitle: string;
  moduleId: ModuleId;
  badge: string;
}
