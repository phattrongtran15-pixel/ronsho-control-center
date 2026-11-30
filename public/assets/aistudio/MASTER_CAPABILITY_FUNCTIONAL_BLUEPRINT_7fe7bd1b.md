# RON-SHO SYSTEM CONTROL CENTER
## Master Capability & Functional Blueprint — v0.1 Candidate
28/11/2026 | LAPTOP-RON-SPACE | Git HEAD: 60225319440cd734d618d390b85dcdd747f61791
Work ID: UNKNOWN | Actor receipt: UNKNOWN | READ_ONLY AUDIT / CANDIDATE ONLY | Human acceptance: PENDING

### 01. Mission & Finish Line
Điều hành toàn hệ bằng các nghiệp vụ khép kín: Demand → định danh/quyền → kế hoạch → thực thi qua engine hiện hữu → kiểm định độc lập → quyết định đúng thẩm quyền → bằng chứng/đóng việc → học và tái sử dụng. Báo cáo là output, không phải kiến trúc điều hành. Không Block 11, không nhân bản B07/AIOS.db, B06 lease hoặc B10 supervisor. Không viết UI trong revision này.
Đơn vị đo: distinct operational workflow contract đạt E4 tại đúng source revision. Số tab, biểu đồ, file, CF và skill không phải số nghiệp vụ hoàn tất. Danh mục 24 OW bên dưới là mẫu số đề xuất, chưa được Ron phê duyệt.

### 02. Evidence & phạm vi
Nguồn: RONSHO_AIOS_MASTER.md v2.1, §0.3–0.6, Chapters 1–10, Appendix C; SYSTEM_LAW.yaml Articles 1–8; GLOBAL_BOOTSTRAP_ROOT.yaml v2.3; AGENTS.md; source code và GET local. Toàn bộ path, hash, số liệu runtime, route line và gap được ghi trong PHYSICAL_AUDIT.json.
10/10 facade tồn tại, parse AST, Git tracked; 94 file Python trực tiếp trong 10 thư mục; 11 file test có mặt (chưa chạy); 10/10 BOX_CONTRACT, ASSET_ID_CARD và 7 tên file hồ sơ 6+1 có mặt; 9/9 Zone Contract; 350/350 Skill Card JSON parse được và có SKILL.md; 8/8 file gốc Hub khớp tiền tố SHA công bố, không đồng nghĩa so đủ 64 ký tự với expected seal độc lập. DB AIOS.db có mặt, 66,760,704 bytes, WAL present; metadata only. 28 logical tables/views là contract, chưa xác minh runtime completeness.
19:33–19:34 ICT: 170 Work, 9 needs_ron, 50 verifier queue items, 9 sessions, 0 active locks; 54 DONE, 2 VERIFIED, 93 ACCEPTED, 21 HOLD/PENDING là state nguồn báo, không tự xác nhận acceptance. Không cộng queue vào tổng Work. 8001 health ONLINE nhưng pulse DEGRADED; 37 canonical tools/capabilities, 13 actual MCP tools theo endpoint. 5174, 8798, 8799, 8814 trả HTTP 200; 8788 listen nhưng /health trả 404. 8000/8100 không thấy trong tập port kiểm tra. Các quan sát lệch thời điểm, không transactionally consistent. Git remote HEAD chưa đối chiếu. 4 tracked runtime/log file modified đã được quan sát; không do audit sửa.
Không gọi protected POST; không truy vấn DB trực tiếp; không thực thi business code, test hay thay đổi production. MCP Cloud health_check trả Unknown tool. Desktop Commander đọc được nguồn. Gemini share chưa mở lại trong audit này. Không kết luận đầy đủ mọi file ngoài phạm vi.

### 03. Kiến trúc canonical
4 tầng: T1 B07+Vault; T2 B01–B10+Z0; T3 Tool→Skill→Node→Flow→Feature; T4 Human Sovereign.
6 chu kỳ vĩ mô: Sản xuất; Vận hành; Bảo dưỡng & An ninh; Cải tiến; Truyền thừa; Giao tiếp.
6 pha vi mô: P1 Khởi phát/soát luật → P2 Chẻ việc/rubric → P3 Thực thi có khóa → P4 GP-07 hoặc retry/rollback/DLQ → P5 Duyệt/xuất xưởng → P6 Sổ Đỏ/Zero-Touch/tự học. 9 zones, 28 bảng logic, 5 vai runtime Broker/Gateway/Service/Daemon/Worker. GP-07 là chức trách độc lập, không thêm ledger.
Luồng vật lý: Human intent → Control Center projection + explicit action intent → B02 Gateway/B01 identity/B03 policy/B06 lease → B10 supervisor + B05 capability + B04 context → B07 canonical ledger → B08 verifier + B09 asset/evidence → Human acceptance.
B06 quản đốc field/worktree; B10 quản lý DAG, durable execution và DLQ. 8001 là gateway/control source; 5174 artifact source; 8798/8799 studio; 8814 Reporting Portal read-only candidate. Các endpoint POST chỉ được ghi nhận qua source, chưa kiểm chứng quyền/action. Không tự tạo adapter mutation khi chưa khóa contract.

### 04. Physical map và gap
B01 Identity, B02 Gateway, B05 Capability, B06 Lease: 4 hash prefix trong Master khớp.
B03 Firewall, B04 Memory, B07 Ledger, B08 GP-07: 4 prefix lệch.
B09 Asset, B10 E2E: chưa tìm thấy prefix facade tương ứng trong bảng Master. Không gọi hai mục này là mismatch.
GAP01 P0: AGENTS.md III có auto-ACCEPT sau VERIFIED; Master 0.2 C1 và yêu cầu Ron buộc human acceptance. Default deny, không tự sửa luật.
GAP02 P0: B10 bảng 0.3 DONE chờ GP-07; Chapter 10 dòng 474 LIVE_VERIFIED, dòng 475 DONE. Dossier EVIDENCE có câu lệnh/9/9, không phải receipt test mới. one_click_verify_all.py có B10, chưa chạy.
GAP03 P0: 4 facade drift + 2 thiếu expected prefix. Reconcile version trước khi qualification.
GAP04 P1: 350 card thực đo vs 351 Master; không đoán card thiếu.
GAP05 P0: 37/13 tool exposure và MCP Unknown tool; identity/lease receipt UNKNOWN.
GAP06 P1: ONLINE vs DEGRADED; 8788 health 404. Reachability khác semantic health.
GAP07 P1: 28 view runtime, Git remote, backup restore và cross-service binding chưa xác minh.
GAP08 P0: Chưa có fresh E2E test/GP-07 receipt trong audit. E2E coverage toàn hệ NOT_SCORABLE.
Lưu ý: Master header Epoch4 150–350 SLOC trong khi nội dung <=150 LOC. Không tự chọn luật khác; phải reconcile authority.

### 05. Master workflow catalog
WORKFLOW_MATRIX.csv và WORKFLOW_CONTRACTS.json có 24 nghiệp vụ: trigger/input, role, physical facade method, interface evidence, authority, process, output, happy test, negative test, recovery, evidence, gap, dependency. OWxx là nhãn catalog đề xuất, KHÔNG phải Work ID. E2E của từng workflow UNKNOWN; run NOT_RUN, acceptance PENDING.
- Sản xuất (OW01–05): intake/identity, DAG/rubric, reuse, safe build, release/rollback.
- Vận hành (OW06–11): morning brief, dispatch, continuity, FCFS/lease, durable flow, sovereign decision.
- Bảo dưỡng & An ninh (OW12–17): runtime diagnosis, authority/safety, GP-07, DLQ/recovery, B07 truth, architecture/asset drift.
- Cải tiến (OW18–20): 3AM learning, zero-touch maturity, performance/quota.
- Truyền thừa (OW21–22): freeze reusable artifact, backup/restore/clean distribution.
- Giao tiếp (OW23–24): A2A handoff, multimedia/human interaction.

### 06. Shared Control Contract
Tái dùng base_work_contract.json (work_id, mission_goal, domain, authority_ceiling, acceptance_criteria, budget), k_node_standard_schema.json và evidence_package_schema.json. Không tạo schema canonical song song. Đề xuất extension chỉ qua Change Control. Bắt buộc xác thực actor/session, Work ID, policy epoch, version, scoped lease; prestate/checkpoint, idempotency key, timeout/retry cap; execute existing backend; read-back; hash evidence; GP-07; Ron approval nếu cần; handoff. Read-only không tạo lease giả; luôn có source/time/freshness/privacy.
Evidence schema hiện hành có accepted_at_utc bắt buộc: reconcile staged evidence vs acceptance trước khi dùng; không điền giả. Appendix C yêu cầu chat_instance_id, fencing_token, system_epoch, hop<=3, tri-block state/checkpoint/handoff. Trạng thái và specialized source state giữ nguyên. Capability ≠ Authority; UNKNOWN ≠ PASS. Reject stale/version mismatch; không để UI tự cấp quyền. Mutation chỉ đi qua server-side gate.

### 07. Functional workspaces (chưa thiết kế giao diện)
Sovereign: decision packet, impact/options, authority, expected/actual, freshness, receipt (OW06,11).
Mission/Execution: intake, DAG, dependencies, owner, capability selection, worktree, checkpoint, next action (OW01–05,07,10).
Continuity/Fleet: actor/session, work binding, epoch, handoff, leases/conflict inspector (OW08–09,23).
Assurance/Safety: policy decision, verifier queue, evidence lineage, failure, DLQ, recovery (OW12–16).
Asset/Learning: physical topology, drift, registry, reconciliation, freeze, zero-touch, scorecard (OW17–22).
Communication: cùng source/version trên HTML, data, print, voice/mobile; external send gated (OW24).
Global context: canonical entity search, Work ID, actor/authority, source revision/time, safety, stale/unknown, evidence locator. Không đặt nút hành động khi authority chưa có. Màn hình phải phục vụ hoàn thành nghiệp vụ hoặc nối đúng backend, không chỉ dẫn link tổng hợp. Baseline RS-DESIGN-0.4.1 chỉ áp dụng sau qualification.

### 08. Evidence ladder & nghiệm thu
E0 UNKNOWN; E1 physical source; E2 source + read-only runtime/asset; E3 isolated E2E happy+deny+replay+recovery demonstrated; E4 E3 + independent GP-07 signed/read-back evidence bound to revision; E5 E4 + Ron acceptance nếu yêu cầu. Ladder này khác state canonical và L1–L5 Zero-Touch.
N_verified = distinct approved OW contracts đạt E4 tại current version. Coverage = N_verified / frozen approved denominator. E5 báo riêng. 0 fresh E2E/independent verification runs trong audit, không suy ra toàn hệ có 0 capability. Coverage hiện NOT_SCORABLE; OVS NOT_SCORABLE. Zero-touch chỉ đếm full verified outcome với documented zero intervention/no HOLD; tách việc bắt buộc human approval. Thêm outcome success, lead time, manual touches, retry/DLQ, recovery time, prevented conflict, evidence coverage và quality/cost tradeoff; chưa đặt target khi thiếu baseline.
Mỗi closure receipt phải có ID thật, source version/hash, input/expected/actual, authority/lease, test cases, read-back, independent verifier, final state, recovery result, evidence ref. QUALIFICATION_RECEIPT_PROPOSED.schema.json là draft kiểm thử, không phải schema ghi sổ canonical.

### 09. Qualification trước UI
Q0: Work ID/actor receipt thật qua allocator; reconcile GAP01/02/03, nguồn và quyền; không bịa ID. Q1: map action intent tới existing facade/API contract; freeze fixture, rubric, source hash. Q2: isolated DB/worktree, happy path, deny, replay, stale token, concurrent lock, failure + rollback; prove zero prod touches. Q3: GP-07 khác họ, signed receipt, read-back; Ron acceptance riêng. Q4: chỉ sau khi Q0–Q3 đạt, derive UI theo workflow đã chứng minh. Không tự nâng version/trạng thái.
Slice đầu tiên: OW01 → OW13 → OW02 → OW09 → OW04 (fixture nhỏ) → OW14 → OW11 → OW21; OW23 khi cần chuyển actor. Một kịch bản từ Demand tới kết quả kiểm định và bàn giao: duplicate demand, policy denial, concurrent lock, stale fencing, fail mid-run/recover, changed evidence/self-verifier rejection, unauthorized acceptance. Human approval trong fixture là test-only, không ghi production. Không dùng Work ID thật của công việc khác. Dừng nếu authority thiếu.
Highest priority: Q0 xác thực authority và reconcile policy; sau đó chỉ chạy slice isolated khi có quyền thật. Không viết tiếp giao diện.

### 10. Handoff & freeze
FROZEN_CANDIDATE_SNAPSHOT v0.1 qua MANIFEST.json; không phải official/immutable storage. Audit là read-only và artifact là candidate trong 98_SANDBOX, không sửa 8001/5174/8814, không sửa source canonical, không Git commit, không prod DB mutation, không ACCEPT. Đăng ký Work/actor chưa được chứng minh. Denominator 24 chờ Ron review. Next actor: authorized builder + independent verifier khác họ. One next action: hoàn thành Q0 để qualification slice đầu.
