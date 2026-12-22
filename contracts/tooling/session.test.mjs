// Bentuk request per kanal sesi (ADR-008). Bukan uji hak akses: tidak ada sesi yang diperiksa.
import { describe, expect, test } from 'vitest';
import { createAndroidClient, createWebClient } from '../../frontend/src/api/client';

const query = { params: { query: { month: '2027-03' } } };

function recorder() {
  const requests = [];
  const fetch = async (request) => {
    requests.push(request);
    return Response.json({ month: '2027-03', items: [] });
  };
  return { requests, fetch };
}

describe('bentuk request per alternatif sesi', () => {
  test('web: cookie dikirim browser same-origin, tanpa header Authorization', async () => {
    const { requests, fetch } = recorder();
    await createWebClient({ baseUrl: 'https://calendar.invalid', fetch }).GET('/me/calendar/official', query);
    const [request] = requests;
    expect(request.method).toBe('GET');
    expect(request.url).toBe('https://calendar.invalid/me/calendar/official?month=2027-03');
    expect(request.credentials).toBe('same-origin');
    expect(request.headers.has('Authorization')).toBe(false);
  });

  test('Android: JavaScript tidak memegang token; transport native menyisipkan Bearer, tanpa cookie', async () => {
    const { requests, fetch } = recorder();
    let fromJavaScript;
    const nativeTransport = (request) => {
      fromJavaScript = request;
      const headers = new Headers(request.headers);
      headers.set('Authorization', 'Bearer token-sintetis');
      return fetch(new Request(request, { headers }));
    };
    await createAndroidClient({ baseUrl: 'https://calendar.invalid', transport: nativeTransport }).GET(
      '/me/calendar/official',
      query,
    );
    expect(fromJavaScript.headers.has('Authorization')).toBe(false);
    expect(fromJavaScript.credentials).toBe('omit');
    const [request] = requests;
    expect(request.headers.get('Authorization')).toBe('Bearer token-sintetis');
    expect(request.headers.has('Cookie')).toBe(false);
  });
});
