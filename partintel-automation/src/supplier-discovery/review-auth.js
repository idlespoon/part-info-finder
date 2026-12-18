'use strict';

/**
 * Local review-dashboard authentication.
 * Sessions prove identity. Client-supplied reviewer names and authorization
 * checkboxes are not accepted as proof.
 */

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const SESSION_TTL_MS = 8 * 60 * 60 * 1000;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX_ATTEMPTS = 10;

function hashValue(value) {
  return crypto.createHash('sha256').update(String(value || ''), 'utf8').digest();
}

function safeEqual(left, right) {
  const a = hashValue(left);
  const b = hashValue(right);
  return crypto.timingSafeEqual(a, b);
}

function randomToken() {
  return crypto.randomBytes(24).toString('hex');
}

function ensurePassphrase(storeDir, explicit) {
  if (explicit) return String(explicit);
  if (process.env.PARTINTEL_REVIEW_PASSPHRASE) return String(process.env.PARTINTEL_REVIEW_PASSPHRASE);
  if (!fs.existsSync(storeDir)) fs.mkdirSync(storeDir, { recursive: true });
  const filePath = path.join(storeDir, 'review-access.txt');
  if (!fs.existsSync(filePath)) {
    fs.writeFileSync(filePath, randomToken() + '\n', { encoding: 'utf8' });
  }
  return fs.readFileSync(filePath, 'utf8').trim();
}

function parseCookies(header) {
  const cookies = {};
  String(header || '').split(';').forEach(function (part) {
    const index = part.indexOf('=');
    if (index === -1) return;
    const key = part.slice(0, index).trim();
    const value = part.slice(index + 1).trim();
    if (key) cookies[key] = decodeURIComponent(value);
  });
  return cookies;
}

function createAuth(options) {
  const opts = options || {};
  const passphrase = ensurePassphrase(opts.storeDir, opts.passphrase);
  const reviewerName = opts.reviewerName || 'Founder';
  const sessions = {};
  const attempts = [];

  function prune(now) {
    Object.keys(sessions).forEach(function (token) {
      if (sessions[token].expiresAt <= now) delete sessions[token];
    });
    while (attempts.length && attempts[0] <= now - LOGIN_WINDOW_MS) attempts.shift();
  }

  function login(submitted) {
    const now = Date.now();
    prune(now);
    if (attempts.length >= LOGIN_MAX_ATTEMPTS) {
      const error = new Error('Too many login attempts. Try again later.');
      error.statusCode = 429;
      throw error;
    }
    if (!safeEqual(submitted, passphrase)) {
      attempts.push(now);
      const error = new Error('Invalid review passphrase.');
      error.statusCode = 401;
      throw error;
    }
    const token = randomToken();
    const csrfToken = randomToken();
    sessions[token] = {
      reviewer: reviewerName,
      authorizedHumanReviewer: true,
      csrfToken: csrfToken,
      createdAt: now,
      expiresAt: now + SESSION_TTL_MS,
      submissions: {},
    };
    return { token: token, csrfToken: csrfToken, reviewer: reviewerName };
  }

  function getSession(req) {
    prune(Date.now());
    const cookies = parseCookies(req && req.headers && req.headers.cookie);
    const token = cookies.partintel_review_session;
    if (!token || !sessions[token]) return null;
    return sessions[token];
  }

  function requireSession(req) {
    const session = getSession(req);
    if (!session) {
      const error = new Error('Authentication required.');
      error.statusCode = 401;
      throw error;
    }
    return session;
  }

  function requireCsrf(req, session) {
    const header = req && req.headers && (req.headers['x-csrf-token'] || req.headers['X-CSRF-Token']);
    if (!header || !safeEqual(header, session.csrfToken)) {
      const error = new Error('Invalid CSRF token.');
      error.statusCode = 403;
      throw error;
    }
  }

  function rememberSubmission(session, submissionId) {
    const id = String(submissionId || '').trim();
    if (!id) {
      const error = new Error('submissionId is required.');
      error.statusCode = 400;
      throw error;
    }
    if (session.submissions[id]) {
      const error = new Error('Duplicate submission rejected.');
      error.statusCode = 409;
      throw error;
    }
    session.submissions[id] = Date.now();
    const keys = Object.keys(session.submissions);
    if (keys.length > 200) {
      keys.sort(function (a, b) { return session.submissions[a] - session.submissions[b]; });
      delete session.submissions[keys[0]];
    }
  }

  function logout(req) {
    const cookies = parseCookies(req && req.headers && req.headers.cookie);
    const token = cookies.partintel_review_session;
    if (token) delete sessions[token];
  }

  function sessionCookie(token) {
    return 'partintel_review_session=' + encodeURIComponent(token) + '; HttpOnly; SameSite=Strict; Path=/';
  }

  function clearCookie() {
    return 'partintel_review_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0';
  }

  return {
    login: login,
    getSession: getSession,
    requireSession: requireSession,
    requireCsrf: requireCsrf,
    rememberSubmission: rememberSubmission,
    logout: logout,
    sessionCookie: sessionCookie,
    clearCookie: clearCookie,
    reviewerName: reviewerName,
  };
}

module.exports = {
  createAuth: createAuth,
  ensurePassphrase: ensurePassphrase,
  parseCookies: parseCookies,
};
