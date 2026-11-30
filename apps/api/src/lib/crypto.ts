import { createCipheriv, createDecipheriv, createHmac, hkdfSync, randomBytes } from 'node:crypto';

const key = (secret: string) => Buffer.from(hkdfSync('sha256', secret, '', 'talewalk-apple', 32));

/** AES-256-GCM: iv.tag.ciphertext, base64url. */
export function encrypt(text: string, secret: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key(secret), iv);
  const data = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
  return [iv, cipher.getAuthTag(), data].map((b) => b.toString('base64url')).join('.');
}

export function decrypt(text: string, secret: string): string {
  const [iv, tag, data] = text.split('.').map((s) => Buffer.from(s, 'base64url'));
  if (!iv || !tag || !data) throw new Error('bad ciphertext');
  const decipher = createDecipheriv('aes-256-gcm', key(secret), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
}

/** Rate-limit keys must not reveal an email or IP address. */
export const hashKey = (text: string, secret: string): string =>
  createHmac('sha256', secret).update(text.toLowerCase()).digest('base64url');
