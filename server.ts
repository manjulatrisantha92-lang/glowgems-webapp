import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import express, { Request, Response, NextFunction } from 'express';
import dotenv from 'dotenv';

dotenv.config();

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Load Firebase project config for ID token verification (no Admin SDK / IAM required)
let firebaseProjectId = '';
try {
  const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
  if (fs.existsSync(cfgPath)) {
    const raw = JSON.parse(fs.readFileSync(cfgPath, 'utf-8'));
    firebaseProjectId = String(raw.projectId || '');
  }
} catch {
  // Handled gracefully when config is unavailable
}

const BOOTSTRAPPED_ADMIN_EMAIL = (process.env.ADMIN_EMAIL || 'manjulatrisantha92@gmail.com')
  .trim()
  .toLowerCase();

// Ephemeral HMAC key for short-lived upload preview tokens (never written to disk)
const PREVIEW_TOKEN_SECRET = process.env.PREVIEW_TOKEN_SECRET || crypto.randomBytes(32).toString('hex');

// Private upload directories outside public/dist
const DATA_DIR = path.resolve(process.cwd(), 'data');
const RECEIPTS_DIR = path.resolve(DATA_DIR, 'receipts');
const PRODUCT_MEDIA_DIR = path.resolve(DATA_DIR, 'product-media');
const PROMO_MEDIA_DIR = path.resolve(DATA_DIR, 'promo-media');
const RECEIPT_META_FILE = path.resolve(DATA_DIR, 'receipt-index.json');
const OG_META_FILE = path.resolve(DATA_DIR, 'og-index.json');

for (const dir of [DATA_DIR, RECEIPTS_DIR, PRODUCT_MEDIA_DIR, PROMO_MEDIA_DIR]) {
  fs.mkdirSync(dir, { recursive: true });
}

// Persistent metadata maps (safe JSON files in private data dir)
interface ReceiptMeta {
  receiptId: string;
  storedFile: string;
  originalName: string;
  mimeType: 'image/jpeg' | 'image/png' | 'application/pdf';
  sizeBytes: number;
  uploadedAt: string;
}

interface OgEntry {
  title: string;
  description: string;
  imageUrl: string;
  priceText?: string;
}

function readJsonMap<T>(filePath: string): Record<string, T> {
  try {
    if (!fs.existsSync(filePath)) return {};
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeJsonMap<T>(filePath: string, data: Record<string, T>): void {
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
}

// Seed default OG previews matching our curated Ceylon gems & jewelry collection
const defaultOgEntries: Record<string, OgEntry> = {
  'royal-blue-ceylon-sapphire-ring': {
    title: 'Royal Blue Ceylon Sapphire Solitaire Ring — My Online Store',
    description: '2.45 ct natural unheated Ratnapura blue sapphire set in 18K yellow gold with diamond shoulders. Certified & insured island-wide delivery.',
    imageUrl: '/src/assets/images/prod_sapphire_ring_1798664686002.jpg',
    priceText: 'LKR 485,000',
  },
  'padparadscha-sapphire-pendant': {
    title: 'Padparadscha Sapphire Pendant Necklace — My Online Store',
    description: 'Rare 1.62 ct sunset peach-pink Ceylon Padparadscha sapphire suspended on fine 18K rose gold.',
    imageUrl: '/src/assets/images/prod_padparadscha_pendant_1798664685807.jpg',
    priceText: 'LKR 390,000',
  },
  'kandyan-gold-filigree-earrings': {
    title: '22K Gold Filigree & Pearl Drop Earrings — My Online Store',
    description: 'Handcrafted Sri Lankan heritage filigree work in hallmarked 22K gold with luminous natural pearl drops.',
    imageUrl: '/src/assets/images/prod_gold_earrings_1798664688193.jpg',
    priceText: 'LKR 168,000',
  },
  'ceylon-loose-sapphire-trio': {
    title: 'Unheated Ceylon Loose Sapphire Trio — My Online Store',
    description: 'Investment-grade unmounted cornflower blue, golden yellow, and teal-green sapphires from Ratnapura.',
    imageUrl: '/src/assets/images/prod_loose_emerald_1798664686949.jpg',
    priceText: 'LKR 245,000',
  },
  'ceylon-ruby-diamond-bangle': {
    title: 'Ceylon Ruby & Diamond Hinged Bangle — My Online Store',
    description: 'Channel-set crimson Ceylon rubies alternating with brilliant-cut diamonds in solid 18K yellow gold.',
    imageUrl: '/src/assets/images/prod_ruby_bangle_1798664687177.jpg',
    priceText: 'LKR 525,000',
  },
};

// Safe HTML attribute escaping for OG tags
function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

// Validate safe file path confinement inside a base directory
function resolveSafeChild(baseDir: string, fileName: string): string | null {
  if (!fileName || !/^[a-zA-Z0-9._-]+$/.test(fileName)) return null;
  const resolved = path.resolve(baseDir, fileName);
  if (!resolved.startsWith(baseDir + path.sep)) return null;
  return resolved;
}

// Verify file magic bytes strictly match claimed type
function detectFileSignature(buf: Buffer): { mime: string; ext: string } | null {
  if (buf.length < 12) return null;
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { mime: 'image/jpeg', ext: 'jpg' };
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return { mime: 'image/png', ext: 'png' };
  }
  // PDF: %PDF-
  if (
    buf[0] === 0x25 &&
    buf[1] === 0x50 &&
    buf[2] === 0x44 &&
    buf[3] === 0x46 &&
    buf[4] === 0x2d
  ) {
    return { mime: 'application/pdf', ext: 'pdf' };
  }
  // WEBP: RIFF....WEBP
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { mime: 'image/webp', ext: 'webp' };
  }
  // WEBM / Matroska: 1A 45 DF A3
  if (buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) {
    return { mime: 'video/webm', ext: 'webm' };
  }
  // MP4 / QuickTime MOV: 'ftyp' box at bytes 4..8
  if (buf.length >= 12 && buf.subarray(4, 8).toString('ascii') === 'ftyp') {
    const brand = buf.subarray(8, 12).toString('ascii');
    if (brand === 'qt  ') {
      return { mime: 'video/quicktime', ext: 'mov' };
    }
    return { mime: 'video/mp4', ext: 'mp4' };
  }
  return null;
}

// Sign short-lived preview token for immediate receipt preview right after customer upload
function signPreviewToken(receiptId: string): string {
  const exp = Date.now() + 1000 * 60 * 30; // 30 minutes
  const payload = `${receiptId}.${exp}`;
  const sig = crypto.createHmac('sha256', PREVIEW_TOKEN_SECRET).update(payload).digest('hex');
  return `${payload}.${sig}`;
}

function verifyPreviewToken(receiptId: string, token: string): boolean {
  const parts = token.split('.');
  if (parts.length !== 3) return false;
  const [tokenId, expStr, sig] = parts;
  if (tokenId !== receiptId) return false;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || Date.now() > exp) return false;
  const expectedSig = crypto
    .createHmac('sha256', PREVIEW_TOKEN_SECRET)
    .update(`${tokenId}.${expStr}`)
    .digest('hex');
  const sigBuf = Buffer.from(sig, 'hex');
  const expBuf = Buffer.from(expectedSig, 'hex');
  if (sigBuf.length !== expBuf.length) return false;
  return crypto.timingSafeEqual(sigBuf, expBuf);
}

// Cache Google public x509 certs for Firebase ID Token verification
let cachedCerts: { certs: Record<string, string>; expiresAt: number } = {
  certs: {},
  expiresAt: 0,
};

async function getGoogleCerts(): Promise<Record<string, string>> {
  if (Date.now() < cachedCerts.expiresAt && Object.keys(cachedCerts.certs).length > 0) {
    return cachedCerts.certs;
  }
  const resp = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'
  );
  if (!resp.ok) {
    throw new Error('Unable to load Google signing certificates.');
  }
  const certs = (await resp.json()) as Record<string, string>;
  const cacheControl = resp.headers.get('cache-control') || '';
  const match = cacheControl.match(/max-age=(\d+)/);
  const maxAgeSec = match ? Math.min(Number(match[1]), 3600) : 1800;
  cachedCerts = {
    certs,
    expiresAt: Date.now() + maxAgeSec * 1000,
  };
  return certs;
}

interface VerifiedFirebaseUser {
  uid: string;
  email: string;
  emailVerified: boolean;
}

async function verifyFirebaseIdToken(idToken: string): Promise<VerifiedFirebaseUser | null> {
  if (!firebaseProjectId || !idToken) return null;
  const parts = idToken.split('.');
  if (parts.length !== 3) return null;
  const [headerB64, payloadB64, sigB64] = parts;

  try {
    const header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf-8')) as {
      alg?: string;
      kid?: string;
    };
    const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf-8')) as {
      aud?: string;
      iss?: string;
      sub?: string;
      exp?: number;
      iat?: number;
      email?: string;
      email_verified?: boolean;
    };

    if (header.alg !== 'RS256' || !header.kid) return null;
    const nowSec = Math.floor(Date.now() / 1000);
    if (!payload.exp || payload.exp <= nowSec) return null;
    if (payload.iat && payload.iat > nowSec + 300) return null;
    if (payload.aud !== firebaseProjectId) return null;
    if (payload.iss !== `https://securetoken.google.com/${firebaseProjectId}`) return null;
    if (!payload.sub) return null;

    const certs = await getGoogleCerts();
    const cert = certs[header.kid];
    if (!cert) return null;

    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${headerB64}.${payloadB64}`);
    verifier.end();
    const signatureValid = verifier.verify(cert, Buffer.from(sigB64, 'base64url'));
    if (!signatureValid) return null;

    return {
      uid: payload.sub,
      email: String(payload.email || '').toLowerCase(),
      emailVerified: Boolean(payload.email_verified),
    };
  } catch {
    return null;
  }
}

function isAuthorizedAdmin(user: VerifiedFirebaseUser | null): boolean {
  if (!user || !user.emailVerified) return false;
  return user.email === BOOTSTRAPPED_ADMIN_EMAIL;
}

async function requireAdmin(req: Request, res: Response, next: NextFunction): Promise<void> {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const user = await verifyFirebaseIdToken(token);
  if (!isAuthorizedAdmin(user)) {
    res.status(401).json({ error: 'Authorized administrator sign-in required.' });
    return;
  }
  next();
}

// Simple per-IP in-memory rate limit for public uploads
const uploadCounts = new Map<string, { count: number; resetAt: number }>();
function checkUploadRateLimit(ip: string, maxPerHour: number): boolean {
  const now = Date.now();
  const entry = uploadCounts.get(ip);
  if (!entry || now > entry.resetAt) {
    uploadCounts.set(ip, { count: 1, resetAt: now + 3600_000 });
    return true;
  }
  if (entry.count >= maxPerHour) return false;
  entry.count += 1;
  return true;
}

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', true);
app.use(express.json({ limit: '8mb' }));

// Health endpoint
app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

// ---- Admin Access Password Gate (Server-Verified, scrypt + HMAC Bearer Token) ----
const ADMIN_PASSCODE_FILE = path.resolve(DATA_DIR, 'admin-passcode.json');
const PASSCODE_SESSION_MS = 1000 * 60 * 60 * 8; // 8 hours

interface StoredPasscodeMeta {
  salt: string;
  hash: string;
  version: number;
  updatedAt: string;
}

function getEnvAdminPasscode(): string {
  return (process.env.ADMIN_ACCESS_PASSWORD || '').trim();
}

function readStoredPasscode(): StoredPasscodeMeta | null {
  try {
    if (!fs.existsSync(ADMIN_PASSCODE_FILE)) return null;
    const raw = JSON.parse(fs.readFileSync(ADMIN_PASSCODE_FILE, 'utf-8')) as Partial<StoredPasscodeMeta>;
    if (
      typeof raw.salt === 'string' &&
      raw.salt.length >= 16 &&
      typeof raw.hash === 'string' &&
      raw.hash.length >= 64
    ) {
      return {
        salt: raw.salt,
        hash: raw.hash,
        version: typeof raw.version === 'number' && Number.isFinite(raw.version) ? raw.version : 1,
        updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
      };
    }
    return null;
  } catch {
    return null;
  }
}

function writeStoredPasscode(meta: StoredPasscodeMeta): void {
  const tmpPath = `${ADMIN_PASSCODE_FILE}.tmp.${process.pid}.${Date.now()}`;
  fs.writeFileSync(tmpPath, JSON.stringify(meta, null, 2), { encoding: 'utf-8', mode: 0o600 });
  fs.renameSync(tmpPath, ADMIN_PASSCODE_FILE);
}

function hashPasscode(password: string): { salt: string; hash: string } {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash };
}

function timingSafeHexEqual(aHex: string, bHex: string): boolean {
  const aBuf = Buffer.from(aHex, 'hex');
  const bBuf = Buffer.from(bHex, 'hex');
  if (aBuf.length === 0 || aBuf.length !== bBuf.length) return false;
  return crypto.timingSafeEqual(aBuf, bBuf);
}

function verifyEnvPasscode(candidate: string, expected: string): boolean {
  const a = crypto.createHash('sha256').update(candidate, 'utf8').digest('hex');
  const b = crypto.createHash('sha256').update(expected, 'utf8').digest('hex');
  return timingSafeHexEqual(a, b);
}

function verifyStoredPasscode(candidate: string, meta: StoredPasscodeMeta): boolean {
  const derived = crypto.scryptSync(candidate, meta.salt, 64).toString('hex');
  return timingSafeHexEqual(derived, meta.hash);
}

function getActivePasscodeState(): { source: 'env' | 'claimed' | 'none'; version: number; stored: StoredPasscodeMeta | null } {
  const envVal = getEnvAdminPasscode();
  if (envVal) {
    return { source: 'env', version: 0, stored: null };
  }
  const stored = readStoredPasscode();
  if (stored) {
    return { source: 'claimed', version: stored.version, stored };
  }
  return { source: 'none', version: 0, stored: null };
}

function signPasscodeToken(source: 'env' | 'claimed', version: number): string {
  const exp = Date.now() + PASSCODE_SESSION_MS;
  const nonce = crypto.randomBytes(8).toString('hex');
  const payload = `ap.${source}.${version}.${exp}.${nonce}`;
  const sig = crypto.createHmac('sha256', PREVIEW_TOKEN_SECRET).update(payload).digest('hex');
  return `${payload}.${sig}`;
}

function verifyPasscodeToken(token: string): boolean {
  if (!token) return false;
  const parts = token.split('.');
  if (parts.length !== 6) return false;
  const [prefix, source, verStr, expStr, nonce, sig] = parts;
  if (prefix !== 'ap' || (source !== 'env' && source !== 'claimed')) return false;
  const exp = Number(expStr);
  const ver = Number(verStr);
  if (!Number.isFinite(exp) || Date.now() > exp || !Number.isFinite(ver)) return false;

  const payload = `${prefix}.${source}.${verStr}.${expStr}.${nonce}`;
  const expectedSig = crypto.createHmac('sha256', PREVIEW_TOKEN_SECRET).update(payload).digest('hex');
  if (!timingSafeHexEqual(sig, expectedSig)) return false;

  const active = getActivePasscodeState();
  return active.source === source && active.version === ver;
}

const passcodeAttempts = new Map<string, { count: number; resetAt: number }>();
function checkPasscodeRateLimit(ip: string, maxAttempts = 8, windowMs = 15 * 60_000): boolean {
  const now = Date.now();
  const entry = passcodeAttempts.get(ip);
  if (!entry || now > entry.resetAt) {
    passcodeAttempts.set(ip, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= maxAttempts) return false;
  entry.count += 1;
  return true;
}

function clearPasscodeRateLimit(ip: string): void {
  passcodeAttempts.delete(ip);
}

app.get('/api/admin-passcode/status', (req, res) => {
  const active = getActivePasscodeState();
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const unlocked = active.source === 'none' ? false : verifyPasscodeToken(token);
  res.json({
    configured: active.source !== 'none',
    source: active.source,
    unlocked,
  });
});

app.post('/api/admin-passcode/setup', (req, res) => {
  const ip = req.ip || 'unknown';
  if (!checkPasscodeRateLimit(ip)) {
    res.status(429).json({ error: 'Too many attempts. Please wait 15 minutes and try again.' });
    return;
  }

  const active = getActivePasscodeState();
  if (active.source !== 'none') {
    res.status(409).json({ error: 'An admin access password is already configured.' });
    return;
  }

  const { password } = req.body as { password?: unknown };
  if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
    res.status(400).json({ error: 'Choose a password between 8 and 128 characters.' });
    return;
  }

  try {
    const { salt, hash } = hashPasscode(password);
    writeStoredPasscode({
      salt,
      hash,
      version: 1,
      updatedAt: new Date().toISOString(),
    });
    clearPasscodeRateLimit(ip);
    res.status(201).json({
      token: signPasscodeToken('claimed', 1),
      expiresInMs: PASSCODE_SESSION_MS,
      source: 'claimed',
    });
  } catch {
    res.status(500).json({ error: 'Could not save admin access password.' });
  }
});

app.post('/api/admin-passcode/verify', (req, res) => {
  const ip = req.ip || 'unknown';
  if (!checkPasscodeRateLimit(ip)) {
    res.status(429).json({ error: 'Too many failed attempts. Please wait 15 minutes.' });
    return;
  }

  const { password } = req.body as { password?: unknown };
  if (typeof password !== 'string' || password.length === 0 || password.length > 128) {
    res.status(400).json({ error: 'Enter your admin access password.' });
    return;
  }

  const active = getActivePasscodeState();
  if (active.source === 'none') {
    res.status(409).json({ error: 'No admin access password has been set yet.' });
    return;
  }

  const valid =
    active.source === 'env'
      ? verifyEnvPasscode(password, getEnvAdminPasscode())
      : active.stored
      ? verifyStoredPasscode(password, active.stored)
      : false;

  if (!valid) {
    res.status(401).json({ error: 'Incorrect admin access password.' });
    return;
  }

  clearPasscodeRateLimit(ip);
  res.json({
    token: signPasscodeToken(active.source, active.version),
    expiresInMs: PASSCODE_SESSION_MS,
    source: active.source,
  });
});

app.post('/api/admin-passcode/change', async (req, res) => {
  const ip = req.ip || 'unknown';
  if (!checkPasscodeRateLimit(ip)) {
    res.status(429).json({ error: 'Too many attempts. Please wait 15 minutes.' });
    return;
  }

  const active = getActivePasscodeState();
  if (active.source === 'env') {
    res.status(409).json({
      error: 'Password is managed by the server ADMIN_ACCESS_PASSWORD secret.',
    });
    return;
  }

  const authHeader = req.headers.authorization || '';
  const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const firebaseUser = bearer ? await verifyFirebaseIdToken(bearer) : null;
  const isFbAdmin = isAuthorizedAdmin(firebaseUser);
  const passcodeTokenValid = verifyPasscodeToken(bearer);

  if (!isFbAdmin && !passcodeTokenValid) {
    res.status(401).json({ error: 'Administrator authorization required.' });
    return;
  }

  const { currentPassword, newPassword } = req.body as {
    currentPassword?: unknown;
    newPassword?: unknown;
  };

  if (typeof newPassword !== 'string' || newPassword.length < 8 || newPassword.length > 128) {
    res.status(400).json({ error: 'New password must be between 8 and 128 characters.' });
    return;
  }

  if (active.source === 'claimed' && active.stored && !isFbAdmin) {
    if (typeof currentPassword !== 'string' || !verifyStoredPasscode(currentPassword, active.stored)) {
      res.status(401).json({ error: 'Current password is incorrect.' });
      return;
    }
  }

  try {
    const nextVersion = (active.stored?.version || 0) + 1;
    const { salt, hash } = hashPasscode(newPassword);
    writeStoredPasscode({
      salt,
      hash,
      version: nextVersion,
      updatedAt: new Date().toISOString(),
    });
    clearPasscodeRateLimit(ip);
    res.json({
      token: signPasscodeToken('claimed', nextVersion),
      expiresInMs: PASSCODE_SESSION_MS,
      source: 'claimed',
    });
  } catch {
    res.status(500).json({ error: 'Could not update admin access password.' });
  }
});

// Public receipt upload (JPG, PNG, PDF up to 5MB, verified via magic bytes)
app.post('/api/uploads/receipt', (req, res) => {
  const ip = req.ip || 'unknown';
  if (!checkUploadRateLimit(ip, 40)) {
    res.status(429).json({ error: 'Too many uploads. Please wait before trying again.' });
    return;
  }

  const { fileName, dataBase64 } = req.body as {
    fileName?: unknown;
    dataBase64?: unknown;
  };

  if (typeof fileName !== 'string' || typeof dataBase64 !== 'string') {
    res.status(400).json({ error: 'Invalid upload payload.' });
    return;
  }

  const cleanedBase64 = dataBase64.includes(',') ? dataBase64.split(',')[1] || '' : dataBase64;
  if (!cleanedBase64 || cleanedBase64.length > 7_500_000) {
    res.status(413).json({ error: 'Receipt file must be 5 MB or smaller.' });
    return;
  }

  let buf: Buffer;
  try {
    buf = Buffer.from(cleanedBase64, 'base64');
  } catch {
    res.status(400).json({ error: 'Could not decode uploaded file.' });
    return;
  }

  if (buf.length === 0 || buf.length > 5 * 1024 * 1024) {
    res.status(413).json({ error: 'Receipt file must be between 1 byte and 5 MB.' });
    return;
  }

  const sig = detectFileSignature(buf);
  if (!sig || !['image/jpeg', 'image/png', 'application/pdf'].includes(sig.mime)) {
    res.status(415).json({ error: 'Only valid JPG, PNG, or PDF payment receipts are allowed.' });
    return;
  }

  const receiptId = `rcpt_${crypto.randomUUID().replace(/-/g, '')}`;
  const storedFile = `${receiptId}.${sig.ext}`;
  const targetPath = resolveSafeChild(RECEIPTS_DIR, storedFile);
  if (!targetPath) {
    res.status(400).json({ error: 'Invalid file destination.' });
    return;
  }

  fs.writeFileSync(targetPath, buf);

  const safeOriginalName = path.basename(fileName).replace(/[^a-zA-Z0-9._\- ]/g, '_').slice(0, 120) || `receipt.${sig.ext}`;
  const meta: ReceiptMeta = {
    receiptId,
    storedFile,
    originalName: safeOriginalName,
    mimeType: sig.mime as ReceiptMeta['mimeType'],
    sizeBytes: buf.length,
    uploadedAt: new Date().toISOString(),
  };

  const index = readJsonMap<ReceiptMeta>(RECEIPT_META_FILE);
  index[receiptId] = meta;
  writeJsonMap(RECEIPT_META_FILE, index);

  res.status(201).json({
    receiptId,
    fileName: meta.originalName,
    mimeType: meta.mimeType,
    sizeBytes: meta.sizeBytes,
    previewToken: signPreviewToken(receiptId),
  });
});

// Protected receipt viewer: admin Bearer ID token OR short-lived uploader previewToken
app.get('/api/receipts/:receiptId', async (req, res) => {
  const receiptId = String(req.params.receiptId || '');
  if (!/^rcpt_[a-f0-9]{32}$/.test(receiptId)) {
    res.status(400).json({ error: 'Invalid receipt identifier.' });
    return;
  }

  let authorized = false;
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    const user = await verifyFirebaseIdToken(authHeader.slice(7).trim());
    if (isAuthorizedAdmin(user)) {
      authorized = true;
    }
  }

  if (!authorized && typeof req.query.previewToken === 'string') {
    authorized = verifyPreviewToken(receiptId, req.query.previewToken);
  }

  if (!authorized) {
    res.status(401).json({ error: 'Unauthorized to view payment receipt.' });
    return;
  }

  const index = readJsonMap<ReceiptMeta>(RECEIPT_META_FILE);
  const meta = index[receiptId];
  if (!meta) {
    res.status(404).json({ error: 'Receipt file not found.' });
    return;
  }

  const filePath = resolveSafeChild(RECEIPTS_DIR, meta.storedFile);
  if (!filePath || !fs.existsSync(filePath)) {
    res.status(404).json({ error: 'Receipt file missing on server.' });
    return;
  }

  res.setHeader('Content-Type', meta.mimeType);
  res.setHeader('Content-Disposition', `inline; filename="${meta.originalName.replace(/"/g, '')}"`);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'private, no-store, max-age=0');
  res.sendFile(filePath);
});

// Admin-only product photo upload
app.post('/api/uploads/product-image', requireAdmin, (req, res) => {
  const { dataBase64 } = req.body as { dataBase64?: unknown };
  if (typeof dataBase64 !== 'string') {
    res.status(400).json({ error: 'Missing image payload.' });
    return;
  }

  const cleanedBase64 = dataBase64.includes(',') ? dataBase64.split(',')[1] || '' : dataBase64;
  if (!cleanedBase64 || cleanedBase64.length > 7_500_000) {
    res.status(413).json({ error: 'Image must be 5 MB or smaller.' });
    return;
  }

  let buf: Buffer;
  try {
    buf = Buffer.from(cleanedBase64, 'base64');
  } catch {
    res.status(400).json({ error: 'Could not decode image.' });
    return;
  }

  const sig = detectFileSignature(buf);
  if (!sig || !['image/jpeg', 'image/png', 'image/webp'].includes(sig.mime)) {
    res.status(415).json({ error: 'Only valid JPG, PNG, or WEBP images are allowed.' });
    return;
  }

  const fileName = `prod_${crypto.randomUUID().replace(/-/g, '')}.${sig.ext}`;
  const targetPath = resolveSafeChild(PRODUCT_MEDIA_DIR, fileName);
  if (!targetPath) {
    res.status(400).json({ error: 'Invalid destination path.' });
    return;
  }

  fs.writeFileSync(targetPath, buf);
  res.status(201).json({
    imageUrl: `/api/media/products/${fileName}`,
  });
});

// Public read for uploaded product photos with safe headers
app.get('/api/media/products/:fileName', (req, res) => {
  const fileName = String(req.params.fileName || '');
  if (!/^prod_[a-f0-9]{32}\.(jpg|png|webp)$/.test(fileName)) {
    res.status(400).json({ error: 'Invalid image name.' });
    return;
  }

  const filePath = resolveSafeChild(PRODUCT_MEDIA_DIR, fileName);
  if (!filePath || !fs.existsSync(filePath)) {
    res.status(404).json({ error: 'Image not found.' });
    return;
  }

  const ext = path.extname(fileName).slice(1);
  const mimeMap: Record<string, string> = {
    jpg: 'image/jpeg',
    png: 'image/png',
    webp: 'image/webp',
  };
  res.setHeader('Content-Type', mimeMap[ext] || 'application/octet-stream');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'public, max-age=86400');
  res.sendFile(filePath);
});

// Admin-only promotional image or video upload (binary body, max 25 MB)
app.post(
  '/api/uploads/promo-media',
  requireAdmin,
  express.raw({
    type: ['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm', 'video/quicktime', 'application/octet-stream'],
    limit: '26mb',
  }),
  (req, res) => {
    const buf = Buffer.isBuffer(req.body) ? req.body : null;
    if (!buf || buf.length === 0) {
      res.status(400).json({ error: 'Missing media binary payload.' });
      return;
    }
    if (buf.length > 25 * 1024 * 1024) {
      res.status(413).json({ error: 'Media file must be 25 MB or smaller.' });
      return;
    }

    const sig = detectFileSignature(buf);
    const allowedMimes = [
      'image/jpeg',
      'image/png',
      'image/webp',
      'video/mp4',
      'video/webm',
      'video/quicktime',
    ];
    if (!sig || !allowedMimes.includes(sig.mime)) {
      res
        .status(415)
        .json({ error: 'Only JPG, PNG, WEBP images or MP4, WEBM, MOV videos are supported.' });
      return;
    }

    // Keep images capped at 8 MB for fast mobile storefront loading
    const isVideo = sig.mime.startsWith('video/');
    if (!isVideo && buf.length > 8 * 1024 * 1024) {
      res.status(413).json({ error: 'Promotional images must be 8 MB or smaller.' });
      return;
    }

    const fileName = `promo_${crypto.randomUUID().replace(/-/g, '')}.${sig.ext}`;
    const targetPath = resolveSafeChild(PROMO_MEDIA_DIR, fileName);
    if (!targetPath) {
      res.status(400).json({ error: 'Invalid destination path.' });
      return;
    }

    fs.writeFileSync(targetPath, buf);
    res.status(201).json({
      mediaUrl: `/api/media/promos/${fileName}`,
      mediaType: isVideo ? 'video' : 'image',
      mimeType: sig.mime,
      sizeBytes: buf.length,
    });
  }
);

// Public read for promotional images and videos (Express sendFile handles HTTP Range for video seeking)
app.get('/api/media/promos/:fileName', (req, res) => {
  const fileName = String(req.params.fileName || '');
  if (!/^promo_[a-f0-9]{32}\.(jpg|png|webp|mp4|webm|mov)$/.test(fileName)) {
    res.status(400).json({ error: 'Invalid media name.' });
    return;
  }

  const filePath = resolveSafeChild(PROMO_MEDIA_DIR, fileName);
  if (!filePath || !fs.existsSync(filePath)) {
    res.status(404).json({ error: 'Media file not found.' });
    return;
  }

  const ext = path.extname(fileName).slice(1);
  const mimeMap: Record<string, string> = {
    jpg: 'image/jpeg',
    png: 'image/png',
    webp: 'image/webp',
    mp4: 'video/mp4',
    webm: 'video/webm',
    mov: 'video/quicktime',
  };
  res.setHeader('Content-Type', mimeMap[ext] || 'application/octet-stream');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Accept-Ranges', 'bytes');
  res.setHeader('Cache-Control', 'public, max-age=86400');
  res.sendFile(filePath);
});

// Admin endpoint to register OpenGraph share preview metadata for WhatsApp/Facebook links
app.post('/api/og/sync', requireAdmin, (req, res) => {
  const { slug, title, description, imageUrl, priceText } = req.body as {
    slug?: unknown;
    title?: unknown;
    description?: unknown;
    imageUrl?: unknown;
    priceText?: unknown;
  };
  if (typeof slug !== 'string' || !/^[a-z0-9-]{2,120}$/.test(slug)) {
    res.status(400).json({ error: 'Invalid slug.' });
    return;
  }
  if (typeof title !== 'string' || typeof description !== 'string' || typeof imageUrl !== 'string') {
    res.status(400).json({ error: 'Invalid preview fields.' });
    return;
  }
  const safeImage =
    imageUrl.startsWith('/') || imageUrl.startsWith('https://') || imageUrl.startsWith('http://')
      ? imageUrl.slice(0, 500)
      : '/src/assets/images/hero_ceylon_sapphire_1798664687507.jpg';

  const index = readJsonMap<OgEntry>(OG_META_FILE);
  index[slug] = {
    title: title.slice(0, 140),
    description: description.slice(0, 240),
    imageUrl: safeImage,
    priceText: typeof priceText === 'string' ? priceText.slice(0, 40) : undefined,
  };
  writeJsonMap(OG_META_FILE, index);
  res.json({ ok: true });
});

// Clean JSON error handler for /api/* routes (e.g. 413 Payload Too Large or malformed JSON)
app.use('/api', (err: { status?: number; type?: string; message?: string }, _req: Request, res: Response, next: NextFunction) => {
  if (res.headersSent) {
    next(err);
    return;
  }
  if (err?.type === 'entity.too.large' || err?.status === 413) {
    res.status(413).json({ error: 'Uploaded file is too large. Please use a smaller file.' });
    return;
  }
  if (err instanceof SyntaxError || err?.status === 400) {
    res.status(400).json({ error: 'Invalid request payload.' });
    return;
  }
  res.status(500).json({ error: 'Unexpected server error. Please try again.' });
});

function injectOgTags(html: string, slug: string | null, req: Request): string {
  if (!slug) return html;
  const saved = readJsonMap<OgEntry>(OG_META_FILE);
  const entry = saved[slug] || defaultOgEntries[slug];
  if (!entry) return html;

  const baseUrl =
    process.env.APP_URL || `${req.protocol}://${req.get('host') || 'localhost:3000'}`;
  const fullImg = entry.imageUrl.startsWith('http')
    ? entry.imageUrl
    : `${baseUrl.replace(/\/$/, '')}${entry.imageUrl}`;
  const fullDesc = entry.priceText ? `${entry.priceText} — ${entry.description}` : entry.description;

  return html
    .replace(/<title>.*?<\/title>/i, `<title>${escapeHtml(entry.title)}</title>`)
    .replace(
      /<meta property="og:title" content=".*?"\s*\/>/i,
      `<meta property="og:title" content="${escapeHtml(entry.title)}" />`
    )
    .replace(
      /<meta\s+property="og:description"\s+content=".*?"\s*\/>/i,
      `<meta property="og:description" content="${escapeHtml(fullDesc)}" />`
    )
    .replace(
      /<meta property="og:image" content=".*?"\s*\/>/i,
      `<meta property="og:image" content="${escapeHtml(fullImg)}" />`
    )
    .replace(
      /<meta name="twitter:title" content=".*?"\s*\/>/i,
      `<meta name="twitter:title" content="${escapeHtml(entry.title)}" />`
    )
    .replace(
      /<meta name="twitter:image" content=".*?"\s*\/>/i,
      `<meta name="twitter:image" content="${escapeHtml(fullImg)}" />`
    );
}

async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'custom',
    });
    app.use(vite.middlewares);

    app.use('*', async (req, res, next) => {
      if (req.originalUrl.startsWith('/api/')) {
        next();
        return;
      }
      try {
        const url = req.originalUrl;
        const templatePath = path.resolve(process.cwd(), 'index.html');
        let template = fs.readFileSync(templatePath, 'utf-8');
        const productMatch = url.match(/^\/(?:product|p)\/([a-z0-9-]+)/);
        const promoMatch = url.match(/^\/promo\/([a-z0-9-]+)/);
        const slug = productMatch?.[1] || promoMatch?.[1] || null;
        template = injectOgTags(template, slug, req);
        const html = await vite.transformIndexHtml(url, template);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(html);
      } catch (e) {
        vite.ssrFixStacktrace(e as Error);
        next(e);
      }
    });
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir, { index: false }));
    app.use('*', (req, res) => {
      const indexPath = path.resolve(distDir, 'index.html');
      let html = fs.readFileSync(indexPath, 'utf-8');
      const productMatch = req.originalUrl.match(/^\/(?:product|p)\/([a-z0-9-]+)/);
      const promoMatch = req.originalUrl.match(/^\/promo\/([a-z0-9-]+)/);
      const slug = productMatch?.[1] || promoMatch?.[1] || null;
      html = injectOgTags(html, slug, req);
      res.status(200).set({ 'Content-Type': 'text/html' }).send(html);
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
