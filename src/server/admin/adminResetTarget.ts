import fs from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';

/** Route host-side resets to the database actually served by Compose. */
export function runResetInDocker(args: string[]): number | null {
  if (args.includes('--local') || !fs.existsSync('docker-compose.yml')) return null;

  let containerId: string;
  try {
    containerId = execFileSync('docker', ['compose', 'ps', '--status', 'running', '-q', 'finora-api'], {
      encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 5000
    }).trim();
  } catch {
    // A deployment must not silently reset a different database when Docker fails.
    console.error('Không kiểm tra được Docker. Dùng --local nếu cần reset dữ liệu phát triển trên máy.');
    return 1;
  }
  if (!containerId) return null;

  console.log('Đích reset: finora-api trong Docker (database của website đang chạy).');
  const result = spawnSync('docker', [
    'compose', 'exec', ...(process.stdin.isTTY ? [] : ['-T']), 'finora-api',
    'node_modules/.bin/tsx', 'src/server/admin/adminResetCli.ts', ...args
  ], { stdio: 'inherit' });
  if (result.error) console.error('Không chạy được công cụ reset trong Docker:', result.error.message);
  return result.status ?? 1;
}
