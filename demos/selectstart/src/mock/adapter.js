/*
 * axios adapter that answers /api/* requests from the in-browser mock backend.
 * Anything else (e.g. external URLs) falls through to the normal XHR adapter.
 */
import axios from 'axios';
import { dispatch, HttpError } from './http.js';
import { BASE } from '../shell/base.js';

const xhrAdapter = axios.defaults.adapter;
const LATENCY = 120;

const fileToDataUrl = (file) =>
  new Promise((resolve) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => resolve(null);
    r.readAsDataURL(file);
  });

/** Turn FormData / JSON / urlencoded bodies into a plain object (files -> {name,type,size,dataUrl}). */
async function parseBody(data) {
  if (data == null || data === '') return {};
  if (typeof FormData !== 'undefined' && data instanceof FormData) {
    const out = {};
    for (const [rawKey, value] of data.entries()) {
      let v = value;
      if (typeof Blob !== 'undefined' && value instanceof Blob) {
        v = { name: value.name || 'upload', type: value.type, size: value.size, dataUrl: await fileToDataUrl(value), __file: true };
      }
      const isArr = rawKey.endsWith('[]');
      const key = isArr ? rawKey.slice(0, -2) : rawKey;
      if (isArr) (out[key] = out[key] || []).push(v);
      else if (key in out) out[key] = [].concat(out[key], v);
      else out[key] = v;
    }
    return out;
  }
  if (typeof data === 'string') {
    try {
      return JSON.parse(data);
    } catch (e) {
      return Object.fromEntries(new URLSearchParams(data));
    }
  }
  return data;
}

/** Prefix root-relative /images/... paths inside API payloads with the demo base path. */
export function rebase(payload) {
  if (!BASE) return payload;
  const json = JSON.stringify(payload);
  if (json === undefined) return payload;
  return JSON.parse(json.replace(/(["'(=])\/(images|ss)\//g, `$1${BASE}/$2/`).replace(/(\\")\/(images|ss)\//g, `$1${BASE}/$2/`));
}

function apiPath(url) {
  let u = url || '';
  try {
    const parsed = new URL(u, location.origin);
    if (parsed.origin !== location.origin) return null;
    u = parsed.pathname + parsed.search;
  } catch (e) {
    return null;
  }
  if (BASE && u.startsWith(BASE + '/')) u = u.slice(BASE.length);
  if (!u.startsWith('/api/') && u !== '/api') return null;
  return u.slice(4);
}

export async function mockAdapter(config) {
  const full = config.baseURL && !/^https?:/.test(config.url) ? config.baseURL.replace(/\/$/, '') + config.url : config.url;
  const p = apiPath(full);
  if (p == null) return xhrAdapter(config);

  const [path, qs] = p.split('?');
  const query = Object.fromEntries(new URLSearchParams(qs || ''));
  if (config.params) {
    for (const [k, v] of Object.entries(config.params)) if (v !== undefined && v !== null) query[k] = v;
  }
  const body = await parseBody(config.data);
  await new Promise((r) => setTimeout(r, LATENCY));

  let status = 200;
  let data;
  try {
    const result = await dispatch(config.method || 'get', path || '/', { query, body });
    if (result && result.__mockResponse) {
      status = result.status;
      data = result.data;
    } else data = result === undefined ? '' : result;
  } catch (e) {
    if (e instanceof HttpError) {
      status = e.status;
      data = e.data;
    } else {
      console.error('[selectstart demo] mock API error', config.method, path, e);
      status = 500;
      data = { message: 'Server Error' };
    }
  }
  // request log for debugging / automated checks (window.__ssApiLog)
  (window.__ssApiLog = window.__ssApiLog || []).push({ method: (config.method || 'get').toUpperCase(), path, status });
  if (window.__SS_DEBUG__) console.debug('[mock api]', (config.method || 'get').toUpperCase(), path, query, body, status, data);

  const response = { data: rebase(data), status, statusText: String(status), headers: { 'content-type': 'application/json' }, config, request: {} };
  const validate = config.validateStatus || ((s) => s >= 200 && s < 300);
  if (validate(status)) return response;
  const err = new Error(`Request failed with status code ${status}`);
  err.config = config;
  err.request = {};
  err.response = response;
  err.isAxiosError = true;
  err.toJSON = () => ({ message: err.message, status });
  throw err;
}

export function installMockAdapter() {
  axios.defaults.adapter = mockAdapter;
  if (window.axios && window.axios !== axios) window.axios.defaults.adapter = mockAdapter;
}
