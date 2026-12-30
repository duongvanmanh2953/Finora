import fs from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { runResetInDocker } from './adminResetTarget';

vi.mock('node:child_process', () => ({ execFileSync: vi.fn(), spawnSync: vi.fn() }));

afterEach(() => { vi.restoreAllMocks(); vi.resetAllMocks(); });

describe('admin reset target', () => {
  it('routes a host reset to the running API and preserves CLI arguments and failure status', () => {
    vi.spyOn(fs, 'existsSync').mockReturnValue(true);
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.mocked(execFileSync).mockReturnValue('container-id\n');
    vi.mocked(spawnSync).mockReturnValue({ status: 7 } as ReturnType<typeof spawnSync>);

    expect(runResetInDocker(['--email=admin@example.test'])).toBe(7);
    expect(spawnSync).toHaveBeenCalledWith('docker', expect.arrayContaining([
      'compose', 'exec', 'finora-api', 'node_modules/.bin/tsx',
      'src/server/admin/adminResetCli.ts', '--email=admin@example.test'
    ]), { stdio: 'inherit' });
  });

  it('does not fall back to local storage if Docker cannot be checked', () => {
    vi.spyOn(fs, 'existsSync').mockReturnValue(true);
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.mocked(execFileSync).mockImplementation(() => { throw new Error('Docker unavailable'); });
    expect(runResetInDocker([])).toBe(1);
    expect(spawnSync).not.toHaveBeenCalled();
  });

  it('allows an explicit local reset without contacting Docker', () => {
    expect(runResetInDocker(['--local'])).toBeNull();
    expect(execFileSync).not.toHaveBeenCalled();
  });

  it('uses current storage inside the container where there is no Compose file', () => {
    vi.spyOn(fs, 'existsSync').mockReturnValue(false);
    expect(runResetInDocker([])).toBeNull();
    expect(execFileSync).not.toHaveBeenCalled();
  });

  it('uses local storage when no API service is running', () => {
    vi.spyOn(fs, 'existsSync').mockReturnValue(true);
    vi.mocked(execFileSync).mockReturnValue('');
    expect(runResetInDocker([])).toBeNull();
    expect(spawnSync).not.toHaveBeenCalled();
  });
});
