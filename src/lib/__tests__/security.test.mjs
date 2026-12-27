import assert from 'node:assert/strict';
import test from 'node:test';
import path from 'node:path';
import { createSignedSession, verifySignedSession } from '../session.ts';
import { hashPassword, isPasswordHashed, verifyPassword } from '../password.ts';
import { resolveSafeTemplatePath } from '../template-path.ts';

test('session helper signs and verifies valid tokens and rejects tampered or unsigned values', async () => {
  const secret = 'test-session-secret-12345';
  const token = await createSignedSession('admin_dlh', secret);

  assert.equal(await verifySignedSession(token, secret), 'admin_dlh');
  assert.equal(await verifySignedSession('admin_dlh', secret), null);
  assert.equal(await verifySignedSession(`${token}x`, secret), null);
  assert.equal(await verifySignedSession(token, 'wrong-secret'), null);
  assert.equal(await verifySignedSession('', secret), null);
});

test('password helper hashes with scrypt and keeps legacy plaintext compatibility', () => {
  const hashed = hashPassword('Rahasia#2026');
  assert.equal(isPasswordHashed(hashed), true);
  assert.equal(verifyPassword('Rahasia#2026', hashed), true);
  assert.equal(verifyPassword('salah', hashed), false);

  assert.equal(isPasswordHashed('plain123'), false);
  assert.equal(verifyPassword('plain123', 'plain123'), true);
  assert.equal(verifyPassword('wrong', 'plain123'), false);
});

test('resolveSafeTemplatePath allows valid template segments and blocks path traversal', () => {
  const base = '/app';
  const valid = resolveSafeTemplatePath('registrasi', 'template_tanda_terima_registrasi', base);
  assert.equal(
    valid,
    path.resolve(base, 'src', 'templates', 'registrasi', 'template_tanda_terima_registrasi.docx')
  );

  assert.equal(resolveSafeTemplatePath('../etc', 'passwd', base), null);
  assert.equal(resolveSafeTemplatePath('registrasi', '../secret', base), null);
  assert.equal(resolveSafeTemplatePath('registrasi/sub', 'file', base), null);
  assert.equal(resolveSafeTemplatePath('', 'file', base), null);
  assert.equal(resolveSafeTemplatePath('registrasi', 'file\\bad', base), null);
});
