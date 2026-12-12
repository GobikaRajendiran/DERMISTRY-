/** Web Push (RFC 8291 encryption + RFC 8292 VAPID) using only node:crypto. */
import { createCipheriv, createECDH, createPrivateKey, hkdfSync, randomBytes, sign } from 'node:crypto';

const b64 = (b: Buffer) => b.toString('base64url');
const un64 = (s: string) => Buffer.from(s, 'base64url');

export function generateVapidKeys() {
  const ecdh = createECDH('prime256v1');
  ecdh.generateKeys();
  return { publicKey: b64(ecdh.getPublicKey()), privateKey: b64(ecdh.getPrivateKey()) };
}

const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /\.push\.services\.mozilla\.com$/, /^web\.push\.apple\.com$/, /\.notify\.windows\.com$/];
/** Only real browser push services are accepted, so the server cannot be pointed at other hosts. */
export function isPushEndpoint(value: string): boolean {
  try {
    const u = new URL(value);
    return u.protocol === 'https:' && !u.port && PUSH_HOSTS.some((h) => h.test(u.hostname));
  } catch { return false; }
}

export function encryptPayload(payload: string, p256dh: string, auth: string): Buffer {
  const clientKey = un64(p256dh);
  const server = createECDH('prime256v1');
  server.generateKeys();
  const serverKey = server.getPublicKey();
  const secret = server.computeSecret(clientKey);
  const info = Buffer.concat([Buffer.from('WebPush: info\0'), clientKey, serverKey]);
  const ikm = Buffer.from(hkdfSync('sha256', secret, un64(auth), info, 32));
  const salt = randomBytes(16);
  const cek = Buffer.from(hkdfSync('sha256', ikm, salt, 'Content-Encoding: aes128gcm\0', 16));
  const nonce = Buffer.from(hkdfSync('sha256', ikm, salt, 'Content-Encoding: nonce\0', 12));
  const cipher = createCipheriv('aes-128-gcm', cek, nonce);
  const body = Buffer.concat([cipher.update(Buffer.concat([Buffer.from(payload), Buffer.from([2])])), cipher.final(), cipher.getAuthTag()]);
  const header = Buffer.alloc(21);
  salt.copy(header);
  header.writeUInt32BE(4096, 16);
  header[20] = serverKey.length;
  return Buffer.concat([header, serverKey, body]);
}

export function vapidHeader(endpoint: string, keys: { publicKey: string; privateKey: string; subject: string }): string {
  const pub = un64(keys.publicKey);
  const key = createPrivateKey({
    format: 'jwk',
    key: { kty: 'EC', crv: 'P-256', x: b64(pub.subarray(1, 33)), y: b64(pub.subarray(33, 65)), d: keys.privateKey },
  });
  const part = (o: object) => b64(Buffer.from(JSON.stringify(o)));
  const unsigned = `${part({ typ: 'JWT', alg: 'ES256' })}.${part({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 43200, sub: keys.subject })}`;
  const signature = sign('sha256', Buffer.from(unsigned), { key, dsaEncoding: 'ieee-p1363' });
  return `vapid t=${unsigned}.${b64(signature)}, k=${keys.publicKey}`;
}

export async function sendPush(sub: { endpoint: string; p256dh: string; auth: string }, payload: object,
  keys: { publicKey: string; privateKey: string; subject: string }): Promise<number> {
  const res = await fetch(sub.endpoint, {
    method: 'POST',
    headers: { authorization: vapidHeader(sub.endpoint, keys), 'content-encoding': 'aes128gcm', ttl: '3600', 'content-type': 'application/octet-stream' },
    body: new Uint8Array(encryptPayload(JSON.stringify(payload), sub.p256dh, sub.auth)),
    signal: AbortSignal.timeout(15_000), redirect: 'error',
  });
  return res.status;
}
