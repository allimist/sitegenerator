// AdLex tracking: injects AdLex's copy-paste website scripts into generated pages.
// The scripts in integrations/adlex/ are unmodified copies of AdLex's
// src/integration/*.html (refresh them with `npm run sync-adlex`); only their
// __ADLEX_URL__ placeholder is filled in here.
const fs = require('fs');
const path = require('path');

const SNIPPET_DIR = path.join(__dirname, '..', 'integrations', 'adlex');
const SNIPPETS = { session: 'session.html', linkTokens: 'link-tokens.html', brandClicks: 'brand-click.html' };

class TrackingError extends Error {
  constructor(message) {
    super(message);
    this.status = 400;
  }
}

// The URL ends up inside a JS string literal, so only plain http(s) URLs are accepted.
function cleanAdlexUrl(value) {
  const raw = String(value || '').trim();
  if (!raw) return '';
  let u;
  try {
    u = new URL(raw);
  } catch {
    throw new TrackingError('Invalid AdLex URL (example: https://track.example.com)');
  }
  if (!/^https?:$/.test(u.protocol) || u.username || u.password || u.search || u.hash) {
    throw new TrackingError('AdLex URL must be a plain http(s) address, without query or login');
  }
  const out = (u.origin + u.pathname).replace(/\/+$/, '');
  if (/['"\\<>\s`]/.test(out)) throw new TrackingError('AdLex URL contains invalid characters');
  return out;
}

const defaultUrl = () => {
  try {
    return cleanAdlexUrl(process.env.ADLEX_URL);
  } catch {
    console.warn('Ignoring invalid ADLEX_URL in .env');
    return '';
  }
};

// Normalizes the `tracking.adlex` part of site.json.
function cleanTracking(input) {
  const a = (input && input.adlex) || {};
  return {
    adlex: {
      enabled: !!a.enabled,
      url: cleanAdlexUrl(a.url),
      linkTokens: a.linkTokens !== false,
      brandClicks: a.brandClicks !== false,
    },
  };
}

// The URL a site actually uses: its own, else ADLEX_URL from .env.
function effectiveUrl(site) {
  const a = site.tracking && site.tracking.adlex;
  return (a && a.url) || defaultUrl();
}

const cache = {};
function snippet(file, url) {
  if (!(file in cache)) cache[file] = fs.readFileSync(path.join(SNIPPET_DIR, file), 'utf8').trim();
  return cache[file].replace(/__ADLEX_URL__/g, url);
}

const indent = (html) => html.split('\n').map((l) => `  ${l}`).join('\n') + '\n';

// { head, body } HTML to place in the page; empty when tracking is off.
function trackingHtml(site) {
  const a = site.tracking && site.tracking.adlex;
  const url = effectiveUrl(site);
  if (!a || !a.enabled || !url) return { head: '', body: '' };
  const body = [];
  if (a.linkTokens) body.push(snippet(SNIPPETS.linkTokens, url));
  if (a.brandClicks) body.push(snippet(SNIPPETS.brandClicks, url));
  return {
    head: indent(snippet(SNIPPETS.session, url)),
    body: body.map(indent).join(''),
  };
}

// Checks that an AdLex server answers on /health.
async function checkAdlex(value) {
  const url = cleanAdlexUrl(value) || defaultUrl();
  if (!url) throw new TrackingError('No AdLex URL set');
  try {
    const res = await fetch(`${url}/health`, { signal: AbortSignal.timeout(5000), redirect: 'follow' });
    return { ok: res.ok, url, status: res.status };
  } catch (err) {
    return { ok: false, url, error: err.name === 'TimeoutError' ? 'No answer within 5 s' : err.message };
  }
}

module.exports = { cleanAdlexUrl, cleanTracking, effectiveUrl, defaultUrl, trackingHtml, checkAdlex };
