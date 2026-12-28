import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { verifyPassword } from '../auth/security';
import type { DatabaseSchema } from './database';

describe('database persistence', () => {
  let directory: string;
  let databaseFile: string;

  beforeEach(() => {
    directory = fs.mkdtempSync(path.join(os.tmpdir(), 'finora-persistence-'));
    databaseFile = path.join(directory, '.data', 'finora_test_db.json');
    vi.spyOn(process, 'cwd').mockReturnValue(directory);
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubEnv('NODE_ENV', 'test');
    vi.stubEnv('DB_ENCRYPTION_KEY', '');
    vi.resetModules();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    fs.rmSync(directory, { recursive: true, force: true });
  });

  function readDatabase(): DatabaseSchema {
    return JSON.parse(fs.readFileSync(databaseFile, 'utf8'));
  }

  it.each(['EPERM', 'ENOTSUP', 'EOPNOTSUPP', 'EROFS'])(
    'saves password changes and session revocations to disk when chmod fails with %s',
    async code => {
      vi.spyOn(fs, 'chmodSync').mockImplementation(() => {
        throw Object.assign(new Error('chmod unavailable'), { code });
      });
      const { db } = await import('./database');
      const email = 'persistence-admin@example.test';
      const { admin } = db.rotateAdminPassword('OldPassword123!', email, true);
      db.login(email, 'OldPassword123!', '127.0.0.1', 'test');
      expect(Object.keys(readDatabase().sessions)).toHaveLength(1);
      expect(Object.keys(readDatabase().refreshTokens)).toHaveLength(1);

      db.rotateAdminPassword('NewPassword456!', email, true);

      const stored = readDatabase();
      expect(verifyPassword('NewPassword456!', stored.users[admin.id].passwordHash!)).toBe(true);
      expect(verifyPassword('OldPassword123!', stored.users[admin.id].passwordHash!)).toBe(false);
      expect(stored.sessions).toEqual({});
      expect(Object.values(stored.refreshTokens)).toHaveLength(1);
      expect(Object.values(stored.refreshTokens).every(session => session.isRevoked)).toBe(true);
      expect(fs.existsSync(`${databaseFile}.tmp`)).toBe(false);
      expect(console.warn).toHaveBeenCalledWith(expect.stringContaining(code));
    }
  );

  it.each(['writeFileSync', 'renameSync'] as const)(
    'throws on %s failure and preserves the previous database',
    async operation => {
      const { db } = await import('./database');
      const email = 'persistence-admin@example.test';
      db.rotateAdminPassword('OldPassword123!', email, true);
      const previous = fs.readFileSync(databaseFile, 'utf8');
      const failure = Object.assign(new Error('storage write failed'), { code: 'EACCES' });
      vi.spyOn(fs, operation).mockImplementation(() => { throw failure; });

      expect(() => db.rotateAdminPassword('NewPassword456!', email, true)).toThrow(failure);
      expect(fs.readFileSync(databaseFile, 'utf8')).toBe(previous);
    }
  );

  it('rejects initialization when chmod reports an unexpected error', async () => {
    const failure = Object.assign(new Error('I/O failure'), { code: 'EIO' });
    vi.spyOn(fs, 'chmodSync').mockImplementation(() => { throw failure; });
    await expect(import('./database')).rejects.toThrow(failure);
    expect(fs.existsSync(databaseFile)).toBe(false);
  });

  it('rejects initialization when the database cannot be written', async () => {
    const failure = Object.assign(new Error('read-only filesystem'), { code: 'EROFS' });
    vi.spyOn(fs, 'writeFileSync').mockImplementation(() => { throw failure; });
    await expect(import('./database')).rejects.toThrow(failure);
    expect(fs.existsSync(databaseFile)).toBe(false);
  });

  it('preserves a malformed database and rejects initialization', async () => {
    fs.mkdirSync(path.dirname(databaseFile));
    fs.writeFileSync(databaseFile, 'invalid JSON');
    await expect(import('./database')).rejects.toThrow('Database file is not valid JSON');
    expect(fs.readFileSync(databaseFile, 'utf8')).toBe('invalid JSON');
  });

  it('sets restrictive permissions on filesystems that support chmod', async () => {
    await import('./database');
    expect(fs.statSync(path.dirname(databaseFile)).mode & 0o777).toBe(0o700);
    expect(fs.statSync(databaseFile).mode & 0o777).toBe(0o600);
  });
});
