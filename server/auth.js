import crypto from 'node:crypto';

const SESSION_COOKIE = 'jovix_session';
const SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours

// Ephemeral fallback secret per process if AUTH_SECRET isn't configured in env.
const EPHEMERAL_SECRET = crypto.randomBytes(32).toString('hex');

function getAuthSecret() {
  return process.env.AUTH_SECRET || EPHEMERAL_SECRET;
}

const SALT = 'jovix-cafe-staff-salt-v1';

function hashPassword(plain) {
  return crypto.scryptSync(String(plain), SALT, 32);
}

function getStaffAccounts() {
  return [
    {
      role: 'Admin',
      username: (process.env.ADMIN_USER || 'admin').trim().toLowerCase(),
      password: process.env.ADMIN_PASS || 'jovix@admin',
      displayName: 'Proprietor',
    },
    {
      role: 'Cashier',
      username: (process.env.CASHIER_USER || 'cashier').trim().toLowerCase(),
      password: process.env.CASHIER_PASS || 'jovix@cashier',
      displayName: 'Steward',
    },
    {
      role: 'Chef',
      username: (process.env.CHEF_USER || 'chef').trim().toLowerCase(),
      password: process.env.CHEF_PASS || 'jovix@chef',
      displayName: 'Kitchen Chef',
    },
  ];
}

export function verifyCredentials(username, password) {
  if (!username || !password) return null;
  const normalized = String(username).trim().toLowerCase();
  const candidateHash = hashPassword(password);
  for (const account of getStaffAccounts()) {
    const expectedHash = hashPassword(account.password);
    const samePass = crypto.timingSafeEqual(candidateHash, expectedHash);
    if (account.username === normalized && samePass) {
      return {
        username: account.username,
        role: account.role,
        displayName: account.displayName,
      };
    }
  }
  return null;
}

function signPayload(payloadB64) {
  return crypto
    .createHmac('sha256', getAuthSecret())
    .update(payloadB64)
    .digest('base64url');
}

export function createSessionToken(user) {
  const payload = {
    username: user.username,
    role: user.role,
    displayName: user.displayName,
    exp: Date.now() + SESSION_TTL_MS,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = signPayload(payloadB64);
  return `${payloadB64}.${sig}`;
}

export function verifySessionToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, sig] = parts;
  if (!payloadB64 || !sig) return null;

  const expectedSig = signPayload(payloadB64);
  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
    if (!payload || typeof payload.exp !== 'number' || payload.exp < Date.now()) {
      return null;
    }
    if (!['Admin', 'Cashier', 'Chef'].includes(payload.role)) {
      return null;
    }
    return {
      username: payload.username,
      role: payload.role,
      displayName: payload.displayName,
      exp: payload.exp,
    };
  } catch {
    return null;
  }
}

function parseCookies(cookieHeader) {
  const cookies = {};
  if (!cookieHeader) return cookies;
  for (const part of cookieHeader.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = part.slice(0, eqIdx).trim();
    const val = part.slice(eqIdx + 1).trim();
    try {
      cookies[key] = decodeURIComponent(val);
    } catch {
      cookies[key] = val;
    }
  }
  return cookies;
}

function isHttpsRequest(req) {
  return Boolean(req.secure || req.get('x-forwarded-proto') === 'https');
}

export function setSessionCookie(req, res, token) {
  const maxAgeSec = Math.floor(SESSION_TTL_MS / 1000);
  const attrs = [
    `${SESSION_COOKIE}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAgeSec}`,
  ];
  if (isHttpsRequest(req)) {
    attrs.push('Secure');
  }
  res.setHeader('Set-Cookie', attrs.join('; '));
}

export function clearSessionCookie(req, res) {
  const attrs = [
    `${SESSION_COOKIE}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=0',
  ];
  if (isHttpsRequest(req)) {
    attrs.push('Secure');
  }
  res.setHeader('Set-Cookie', attrs.join('; '));
}

export function attachUser(req, _res, next) {
  const authHeader = req.get('authorization') || '';
  let token = '';
  if (authHeader.toLowerCase().startsWith('bearer ')) {
    token = authHeader.slice(7).trim();
  } else {
    const cookies = parseCookies(req.headers.cookie);
    token = cookies[SESSION_COOKIE] || '';
  }
  req.user = verifySessionToken(token);
  next();
}

export function requireAuth(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required. Please sign in.' });
    }
    if (allowedRoles.length > 0 && !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        error: `Access restricted. Required role: ${allowedRoles.join(' or ')}.`,
      });
    }
    return next();
  };
}
