#!/usr/bin/env tsx
/**
 * RON-SHO Resident AI Steward CLI
 * Direct terminal access to the living AI Steward inside RON-SHO Control Center
 * when desktop/browser GUI protocols are unavailable.
 *
 * Usage:
 *   npm run steward:cli
 *   npx tsx scripts/ronsho-cli.ts --url http://127.0.0.1:3000
 *   npx tsx scripts/ronsho-cli.ts --ask "Kiểm tra nút bấm nào đang lỗi"
 */

import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';

interface CliArgs {
  url: string;
  passcode: string;
  ask: string;
}

function parseArgs(argv: string[]): CliArgs {
  let url = (process.env.RONSHO_SERVER_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');
  let passcode = (process.env.RONSHO_CLI_PASSCODE || '').trim();
  let ask = '';

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--url' && argv[i + 1]) {
      url = argv[++i].replace(/\/+$/, '');
    } else if (arg === '--passcode' && argv[i + 1]) {
      passcode = argv[++i].trim();
    } else if (arg === '--ask' && argv[i + 1]) {
      ask = argv[++i].trim();
    }
  }
  return { url, passcode, ask };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const rl = readline.createInterface({ input, output });

  try {
    console.log('\n╔══════════════════════════════════════════════════════════╗');
    console.log('║   RON-SHO RESIDENT AI STEWARD · DIRECT CLI INTERFACE     ║');
    console.log('╚══════════════════════════════════════════════════════════╝');
    console.log(`Server: ${args.url}\n`);

    const statusRes = await fetch(`${args.url}/api/ai/steward/cli/status`);
    if (!statusRes.ok) {
      throw new Error(`Không thể kết nối tới server (${statusRes.status}). Hãy đảm bảo server đang chạy ở ${args.url}`);
    }
    const status = (await statusRes.json()) as {
      configuredViaEnv: boolean;
      claimedInMemory: boolean;
      readyForLogin: boolean;
      activeModule: string;
      dataMode: string;
    };

    let token = '';
    if (!status.readyForLogin) {
      console.log('Chưa thiết lập CLI passcode trên server.');
      const newPass = args.passcode || (await rl.question('Tạo CLI passcode lần đầu (>= 6 ký tự): '));
      const claimRes = await fetch(`${args.url}/api/ai/steward/cli/claim`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: newPass.trim() }),
      });
      const claimJson = (await claimRes.json()) as { ok?: boolean; token?: string; error?: string };
      if (!claimRes.ok || !claimJson.token) {
        throw new Error(claimJson.error || 'Thiết lập passcode thất bại.');
      }
      token = claimJson.token;
      console.log('✓ Đã thiết lập passcode & đăng nhập phiên CLI thành công.\n');
    } else {
      const pass = args.passcode || (await rl.question('Nhập RON-SHO CLI Passcode: '));
      const loginRes = await fetch(`${args.url}/api/ai/steward/cli/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: pass.trim() }),
      });
      const loginJson = (await loginRes.json()) as { ok?: boolean; token?: string; error?: string };
      if (!loginRes.ok || !loginJson.token) {
        throw new Error(loginJson.error || 'Đăng nhập CLI thất bại.');
      }
      token = loginJson.token;
      console.log(`✓ Đăng nhập thành công! (Mode: ${status.dataMode} · Module: ${status.activeModule})\n`);
    }

    const history: Array<{ role: 'user' | 'assistant'; content: string }> = [];

    const sendTurn = async (promptText: string) => {
      const res = await fetch(`${args.url}/api/ai/steward/cli/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ message: promptText, history }),
      });
      const data = (await res.json()) as { ok?: boolean; reply?: string; error?: string; kind?: string };
      if (!res.ok || !data.ok) {
        console.error(`\n[Lỗi] ${data.error || `HTTP ${res.status}`}\n`);
        return;
      }
      console.log(`\n${data.reply ?? ''}\n`);
      if (data.kind === 'ai' && data.reply) {
        history.push({ role: 'user', content: promptText });
        history.push({ role: 'assistant', content: data.reply });
      }
    };

    if (args.ask) {
      await sendTurn(args.ask);
      return;
    }

    console.log('Gõ /help để xem lệnh nhanh (/health, /buttons, /memory, /remember, /notes) hoặc /exit để thoát.\n');

    while (true) {
      const line = (await rl.question('ronsho-ai> ')).trim();
      if (!line) continue;
      if (line === '/exit' || line === '/quit') {
        console.log('Tạm biệt anh Ron. Steward vẫn đang canh giữ hệ thống.');
        break;
      }
      await sendTurn(line);
    }
  } finally {
    rl.close();
  }
}

void main().catch((err) => {
  console.error(`[RON-SHO CLI Error] ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
});
