import { describe, expect, it } from 'vitest';
import { StClient } from './StClient';
import type { FetchInitLike, FetchLike, FetchResponseLike } from '../net/http';

function makeResponse(opts: { status?: number; body?: unknown; setCookie?: string }): FetchResponseLike {
  const status = opts.status ?? 200;
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: {
      get: (name) => (name.toLowerCase() === 'set-cookie' ? (opts.setCookie ?? null) : null),
    },
    json: async () => opts.body ?? {},
    text: async () => JSON.stringify(opts.body ?? {}),
    body: null,
  };
}

interface Recorded {
  url: string;
  init?: FetchInitLike;
}

describe('StClient', () => {
  it('performs the CSRF handshake and replays token + cookie on POST', async () => {
    const calls: Recorded[] = [];
    let csrfCount = 0;
    const fetchImpl: FetchLike = async (url, init) => {
      calls.push({ url, init });
      if (url.endsWith('/csrf-token')) {
        csrfCount += 1;
        return makeResponse({ body: { token: `T${csrfCount}` }, setCookie: 'sess=abc; Path=/; HttpOnly' });
      }
      return makeResponse({ status: 200, body: { ok: true } });
    };

    const client = new StClient({ baseUrl: 'http://host:8000/', fetchImpl });
    const res = await client.post('/api/test', { a: 1 });

    expect(res.ok).toBe(true);
    const postCall = calls.find((c) => c.url.endsWith('/api/test'));
    expect(postCall?.init?.headers?.['X-CSRF-Token']).toBe('T1');
    expect(postCall?.init?.headers?.['Cookie']).toBe('sess=abc');
    expect(postCall?.init?.headers?.['Content-Type']).toBe('application/json');
    expect(postCall?.init?.body).toBe(JSON.stringify({ a: 1 }));
  });

  it('refreshes the CSRF token once and retries on a 403', async () => {
    const calls: Recorded[] = [];
    let csrfCount = 0;
    let postCount = 0;
    const fetchImpl: FetchLike = async (url, init) => {
      calls.push({ url, init });
      if (url.endsWith('/csrf-token')) {
        csrfCount += 1;
        return makeResponse({ body: { token: `T${csrfCount}` }, setCookie: 'sess=1' });
      }
      postCount += 1;
      if (postCount === 1) return makeResponse({ status: 403, body: { error: 'CSRF' } });
      return makeResponse({ status: 200, body: { ok: true } });
    };

    const client = new StClient({ baseUrl: 'http://host:8000', fetchImpl });
    const res = await client.post('/api/test', {});

    expect(res.ok).toBe(true);
    expect(csrfCount).toBe(2); // initial + one refresh
    expect(postCount).toBe(2);
    const lastPost = calls.filter((c) => c.url.endsWith('/api/test')).at(-1);
    expect(lastPost?.init?.headers?.['X-CSRF-Token']).toBe('T2');
  });

  it('forwards an AbortSignal to the underlying fetch on POST', async () => {
    const calls: Recorded[] = [];
    const fetchImpl: FetchLike = async (url, init) => {
      calls.push({ url, init });
      if (url.endsWith('/csrf-token')) return makeResponse({ body: { token: 'T' } });
      return makeResponse({ body: { ok: true } });
    };

    const client = new StClient({ baseUrl: 'http://host:8000', fetchImpl });
    const ac = new AbortController();
    await client.post('/api/backends/kobold/generate', { prompt: 'P' }, { signal: ac.signal });

    const postCall = calls.find((c) => c.url.endsWith('/api/backends/kobold/generate'));
    expect(postCall?.init?.signal).toBe(ac.signal);
    // Requests without an init never carry a signal.
    await client.post('/api/test', {});
    const plainCall = calls.find((c) => c.url.endsWith('/api/test'));
    expect(plainCall?.init?.signal).toBeUndefined();
  });

  it('logs into the HTTPS session once for concurrent calls and renews it after expiration', async () => {
    let logins = 0;
    let expire = false;
    const fetchImpl: FetchLike = async (url, init) => {
      if (url.endsWith('/csrf-token')) {
        return makeResponse({ body: { token: 'csrf' }, setCookie: 'sid=guest' });
      }
      if (url.endsWith('/api/users/login')) {
        expect(init?.redirect).toBe('error');
        expect(init?.headers?.['Cookie']).toBe('sid=guest');
        expect(init?.headers?.['X-CSRF-Token']).toBe('csrf');
        expect(init?.headers?.Authorization).toBeUndefined();
        expect(init?.body).toBe(JSON.stringify({ handle: 'demo', password: 'test-password' }));
        logins += 1;
        return makeResponse({ body: { handle: 'demo' }, setCookie: `sid=user${logins}` });
      }
      expect(init?.headers?.Cookie).toBe(`sid=user${logins}`);
      if (expire) {
        expire = false;
        return makeResponse({ status: 403 });
      }
      return makeResponse({ body: { ok: true } });
    };
    const client = new StClient({
      baseUrl: 'https://host.example',
      fetchImpl,
      sessionAuth: { username: 'demo', password: 'test-password' },
    });
    const results = await Promise.all([client.get('/version'), client.post('/api/settings/get', {})]);
    expect(results.every((result) => result.ok)).toBe(true);
    expect(logins).toBe(1);
    expire = true;
    expect((await client.get('/version')).ok).toBe(true);
    expect(logins).toBe(2);
  });

  it('refuses to send a session password over HTTP', () => {
    expect(() => new StClient({
      baseUrl: 'http://host:8000',
      fetchImpl: async () => { throw new Error('Unexpected HTTP request'); },
      sessionAuth: { username: 'demo', password: 'test-password' },
    })).toThrow(/HTTPS/);
  });

  it('attaches HTTP Basic Auth to every request', async () => {
    const calls: Recorded[] = [];
    const fetchImpl: FetchLike = async (url, init) => {
      calls.push({ url, init });
      if (url.endsWith('/csrf-token')) return makeResponse({ body: { token: 'T' } });
      return makeResponse({ body: {} });
    };

    const client = new StClient({
      baseUrl: 'http://host:8000',
      fetchImpl,
      basicAuth: { username: 'u', password: 'p' },
      base64: (s) => Buffer.from(s, 'utf-8').toString('base64'),
    });
    await client.get('/version');

    const expected = `Basic ${Buffer.from('u:p', 'utf-8').toString('base64')}`;
    expect(calls[0]?.init?.headers?.['Authorization']).toBe(expected);
  });
});
