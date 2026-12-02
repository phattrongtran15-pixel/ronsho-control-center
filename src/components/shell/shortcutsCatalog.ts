export type ShortcutCategoryId = 'GLOBAL' | 'NAVIGATION' | 'WORKSPACE' | 'ACCESSIBILITY';

export interface ShortcutCommand {
  id: string;
  code: string;
  category: ShortcutCategoryId;
  actionVi: string;
  actionEn: string;
  detailVi: string;
  detailEn: string;
  /** Key tokens rendered as crisp monospace keycaps; separator is '+' for chords or '→' for sequences */
  keys: string[];
  separator: '+' | '→' | '/';
  scope: string;
}

export interface ShortcutGroup {
  id: ShortcutCategoryId;
  labelVi: string;
  labelEn: string;
  commands: ShortcutCommand[];
}

export const SHORTCUT_GROUPS: ShortcutGroup[] = [
  {
    id: 'GLOBAL',
    labelVi: '01 · HỆ THỐNG & LỚP PHỦ TOÀN CỤC',
    labelEn: '01 · GLOBAL COMMANDS & OVERLAYS',
    commands: [
      {
        id: 'cmd-palette',
        code: 'CMD-01',
        category: 'GLOBAL',
        actionVi: 'Mở / Đóng Command Palette & Tìm kiếm Toàn cục',
        actionEn: 'Toggle Global Command Palette & Entity Search',
        detailVi: 'Tìm Work ID, Block B01–B10, GAP, OW01–24 hoặc nhảy phân khu',
        detailEn: 'Search Work ID, Block B01–B10, GAP, OW01–24 or jump modules',
        keys: ['CTRL', 'K'],
        separator: '+',
        scope: 'GLOBAL',
      },
      {
        id: 'cmd-settings',
        code: 'CMD-02',
        category: 'GLOBAL',
        actionVi: 'Mở / Đóng Không gian Cài đặt Hệ thống',
        actionEn: 'Open / Close System Settings Workspace',
        detailVi: 'Quản lý Hồ sơ, Giao diện, Bảng màu, Phông chữ và Endpoints',
        detailEn: 'Manage Profile, Appearance, Palettes, Fonts, and Endpoints',
        keys: ['CTRL', ','],
        separator: '+',
        scope: 'GLOBAL',
      },
      {
        id: 'cmd-a11y-overlay',
        code: 'CMD-03',
        category: 'GLOBAL',
        actionVi: 'Mở / Đóng Lớp phủ Trợ năng & Phím tắt',
        actionEn: 'Toggle Accessibility & Shortcuts Overlay',
        detailVi: 'Hiển thị toàn bộ bảng lệnh bàn phím ngay trong Cài đặt',
        detailEn: 'Open full keyboard command reference inside Settings workspace',
        keys: ['SHIFT', '?'],
        separator: '+',
        scope: 'GLOBAL',
      },
      {
        id: 'cmd-escape',
        code: 'CMD-04',
        category: 'GLOBAL',
        actionVi: 'Đóng lớp phủ, hộp thoại hoặc ngăn kiểm tra đang mở',
        actionEn: 'Dismiss Active Overlay, Modal, or Inspector',
        detailVi: 'Thứ tự ưu tiên: Phím tắt → Cài đặt → Palette → Import → Inspector',
        detailEn: 'Priority stack: Shortcuts → Settings → Palette → Import → Inspector',
        keys: ['ESC'],
        separator: '+',
        scope: 'STACK',
      },
      {
        id: 'cmd-print',
        code: 'CMD-05',
        category: 'GLOBAL',
        actionVi: 'Xuất / In Báo cáo 5 lớp hiện tại sang PDF A4',
        actionEn: 'Print Current 5-Layer Editorial Report to A4 PDF',
        detailVi: 'Tự động ẩn thanh điều hướng và định dạng bản in trắng-đen sắc nét',
        detailEn: 'Strips shell chrome and renders clean A4 print stylesheet',
        keys: ['CTRL', 'P'],
        separator: '+',
        scope: 'REPORT',
      },
    ],
  },
  {
    id: 'NAVIGATION',
    labelVi: '02 · ĐIỀU HƯỚNG 11 PHÂN KHU & LỊCH SỬ',
    labelEn: '02 · MODULE JUMP CHORDS & HISTORY',
    commands: [
      {
        id: 'nav-ctrl-m01-m09',
        code: 'NAV-00',
        category: 'NAVIGATION',
        actionVi: 'Chuyển nhanh phân khu M01 đến M09 bằng Ctrl + Số',
        actionEn: 'Quick-Switch Modules M01 through M09 via Ctrl + Digit',
        detailVi: 'Nhấn Ctrl+1 (M01), Ctrl+2 (M02) ... Ctrl+9 (M09), Ctrl+0 (M10), Alt+0 (M11)',
        detailEn: 'Press Ctrl+1 (M01), Ctrl+2 (M02) ... Ctrl+9 (M09), Ctrl+0 (M10), Alt+0 (M11)',
        keys: ['CTRL', '1..0'],
        separator: '+',
        scope: 'M01–M10',
      },
      {
        id: 'nav-m01-m09',
        code: 'NAV-01',
        category: 'NAVIGATION',
        actionVi: 'Nhảy trực tiếp tới phân khu M01 đến M09 (chuỗi G)',
        actionEn: 'Jump Directly to Modules M01 through M09 (G-Chord)',
        detailVi: 'Nhấn G rồi nhấn phím số 1–9 trong vòng 900ms',
        detailEn: 'Press G followed by digit 1–9 within 900ms chord window',
        keys: ['G', '1..9'],
        separator: '→',
        scope: 'M01–M09',
      },
      {
        id: 'nav-m10',
        code: 'NAV-02',
        category: 'NAVIGATION',
        actionVi: 'Nhảy tới M10 · Tri thức & 24 Quy trình OW',
        actionEn: 'Jump to M10 · Knowledge & 24 Operational Workflows',
        detailVi: 'Mở danh mục 24 OW (OW01–OW24), SOP và Freeze Handover',
        detailEn: 'Open 24 OW catalog (OW01–OW24), SOPs, and Freeze Handover',
        keys: ['G', '0'],
        separator: '→',
        scope: 'M10',
      },
      {
        id: 'nav-m11',
        code: 'NAV-03',
        category: 'NAVIGATION',
        actionVi: 'Nhảy tới M11 · Studio Báo cáo & Xuất bản',
        actionEn: 'Jump to M11 · Report & Multimedia Studio',
        detailVi: 'Mở trình tạo báo cáo HTML, CSV, JSON và chế độ trình chiếu',
        detailEn: 'Open HTML, CSV, JSON exporters and executive report layouts',
        keys: ['G', 'R'],
        separator: '→',
        scope: 'M11',
      },
      {
        id: 'nav-back',
        code: 'NAV-04',
        category: 'NAVIGATION',
        actionVi: 'Quay lại màn hình trước trong lịch sử phiên',
        actionEn: 'Navigate Back in Session History',
        detailVi: 'Khôi phục phân khu và đối tượng Inspector liền trước',
        detailEn: 'Restore previous module and Contextual Inspector selection',
        keys: ['ALT', '←'],
        separator: '+',
        scope: 'HISTORY',
      },
      {
        id: 'nav-forward',
        code: 'NAV-05',
        category: 'NAVIGATION',
        actionVi: 'Đi tới màn hình kế tiếp trong lịch sử phiên',
        actionEn: 'Navigate Forward in Session History',
        detailVi: 'Tiến tới bước tiếp theo sau khi đã quay lại',
        detailEn: 'Step forward after navigating backward in session history',
        keys: ['ALT', '→'],
        separator: '+',
        scope: 'HISTORY',
      },
    ],
  },
  {
    id: 'WORKSPACE',
    labelVi: '03 · BỐ CỤC BÀN ĐIỀU HÀNH & HIỂN THỊ',
    labelEn: '03 · WORKSPACE CHROME & DISPLAY',
    commands: [
      {
        id: 'ws-sidebar',
        code: 'UI-01',
        category: 'WORKSPACE',
        actionVi: 'Thu gọn / Mở rộng thanh điều hướng trái (Sidebar)',
        actionEn: 'Toggle Left Sidebar Collapse (Desktop)',
        detailVi: 'Nhấn [ hoặc Ctrl+B để tối ưu diện tích ngang cho sổ cái và sơ đồ',
        detailEn: 'Press [ or Ctrl+B to maximize horizontal viewport for ledgers and maps',
        keys: ['[', 'CTRL+B'],
        separator: '/',
        scope: 'SHELL',
      },
      {
        id: 'ws-inspector',
        code: 'UI-02',
        category: 'WORKSPACE',
        actionVi: 'Mở / Đóng ngăn Contextual Inspector bên phải',
        actionEn: 'Toggle Contextual Inspector Drawer',
        detailVi: 'Nhấn ] hoặc Ctrl+I để xem chi tiết Expected vs Actual, SHA-256 và nguồn gốc',
        detailEn: 'Press ] or Ctrl+I to inspect Expected vs Actual, SHA-256 hashes, and provenance',
        keys: [']', 'CTRL+I'],
        separator: '/',
        scope: 'INSPECTOR',
      },
      {
        id: 'ws-theme',
        code: 'UI-03',
        category: 'WORKSPACE',
        actionVi: 'Chuyển nhanh Giao diện Tối (Obsidian) / Sáng (Paper)',
        actionEn: 'Toggle Dark Obsidian / Light Swiss Paper Theme',
        detailVi: 'Cập nhật tức thì bộ token tương phản cao và lưu localStorage',
        detailEn: 'Instantly switch high-contrast theme tokens and persist choice',
        keys: ['SHIFT', 'T'],
        separator: '+',
        scope: 'THEME',
      },
      {
        id: 'ws-focus',
        code: 'UI-04',
        category: 'WORKSPACE',
        actionVi: 'Bật / Tắt Chế độ Tập trung (Ẩn Sidebar)',
        actionEn: 'Toggle Sidebar Focus Mode',
        detailVi: 'Ẩn thanh điều hướng bên trái nhưng giữ thanh lệnh và trạng thái',
        detailEn: 'Hide left sidebar while keeping command and status bars visible',
        keys: ['SHIFT', 'F'],
        separator: '+',
        scope: 'VIEWPORT',
      },
      {
        id: 'ws-deep-focus',
        code: 'UI-05',
        category: 'WORKSPACE',
        actionVi: 'Bật / Tắt Chế độ Tập trung Sâu (Deep Focus · Toàn màn hình)',
        actionEn: 'Toggle Deep Focus Mode (Full-Screen Isolated Report)',
        detailVi: 'Tạm ẩn Sidebar, StatusBar & thanh phụ trợ, mở rộng module báo cáo toàn màn hình',
        detailEn: 'Temporarily hide Sidebar & StatusBar and expand the active reporting module full-screen',
        keys: ['ALT', 'Z'],
        separator: '+',
        scope: 'FULLSCREEN',
      },
    ],
  },
  {
    id: 'ACCESSIBILITY',
    labelVi: '04 · TRỢ NĂNG & ĐIỀU KHIỂN TIÊU ĐIỂM',
    labelEn: '04 · ACCESSIBILITY & KEYBOARD FOCUS',
    commands: [
      {
        id: 'a11y-tab',
        code: 'A11Y-01',
        category: 'ACCESSIBILITY',
        actionVi: 'Di chuyển tiêu điểm bàn phím tiến / lùi giữa phần tử',
        actionEn: 'Move Keyboard Focus Forward / Backward',
        detailVi: 'Hỗ trợ bật Viền tiêu điểm tương phản cao ngay phía trên',
        detailEn: 'Pairs with High-Contrast Focus Ring toggle in header bar',
        keys: ['TAB', 'SHIFT+TAB'],
        separator: '/',
        scope: 'FOCUS',
      },
      {
        id: 'a11y-activate',
        code: 'A11Y-02',
        category: 'ACCESSIBILITY',
        actionVi: 'Kích hoạt nút, bộ lọc, dòng sổ cái hoặc công tắc đang chọn',
        actionEn: 'Activate Focused Control, Filter, or Ledger Row',
        detailVi: 'Hoạt động đồng bộ trên mọi thẻ Bento, nút và bảng biểu',
        detailEn: 'Works consistently across Bento tiles, buttons, and ledgers',
        keys: ['ENTER', 'SPACE'],
        separator: '/',
        scope: 'CONTROL',
      },
    ],
  },
];

export function getAllShortcutCommands(): ShortcutCommand[] {
  return SHORTCUT_GROUPS.flatMap((group) => group.commands);
}

export function filterShortcutGroups(query: string): ShortcutGroup[] {
  const q = query.trim().toLowerCase();
  if (!q) return SHORTCUT_GROUPS;

  return SHORTCUT_GROUPS.map((group) => ({
    ...group,
    commands: group.commands.filter((cmd) => {
      const haystack = [
        cmd.code,
        cmd.actionVi,
        cmd.actionEn,
        cmd.detailVi,
        cmd.detailEn,
        cmd.scope,
        cmd.keys.join(' '),
        cmd.keys.join(cmd.separator),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    }),
  })).filter((group) => group.commands.length > 0);
}
