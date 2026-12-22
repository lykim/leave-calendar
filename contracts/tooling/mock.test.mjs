import { createServer } from 'node:http';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { createAndroidClient, createWebClient } from '../../frontend/src/api/client';
import { contractFile, startPrism } from './prism.mjs';

const contract = JSON.parse(readFileSync(contractFile, 'utf8'));
const responses = contract.paths['/me/calendar/official'].get.responses;
const example = responses['200'].content['application/json'].example;
const query = { params: { query: { month: '2027-03' } } };

// Meniru cookie jar browser: kode aplikasi tidak bisa membaca cookie HttpOnly.
const withCookie = (request) => {
  const headers = new Headers(request.headers);
  headers.set('Cookie', '__Host-calendar=sintetis');
  return fetch(new Request(request, { headers }));
};

let mock;
beforeAll(async () => {
  mock = await startPrism('mock', contractFile, '--errors');
}, 60_000);
afterAll(() => mock?.stop());

describe('mock dari examples kontrak', () => {
  test('03-A contoh asli: satu rentang 2027-02-22..2027-03-14 tanpa pemotongan', async () => {
    const client = createWebClient({ baseUrl: mock.url, fetch: withCookie });
    const { data, response } = await client.GET('/me/calendar/official', query);
    expect(response.status).toBe(200);
    expect(data).toEqual({
      month: '2027-03',
      items: [{ scheduleId: 'sch-123', startDate: '2027-02-22', endDate: '2027-03-14' }],
    });
  });

  test.each([
    ['400', 'INVALID_MONTH'],
    ['401', 'UNAUTHENTICATED'],
  ])('contoh %s dari kontrak diterima client sebagai error %s', async (status, code) => {
    const client = createWebClient({ baseUrl: mock.url, fetch: withCookie });
    const { data, error, response } = await client.GET('/me/calendar/official', {
      ...query,
      headers: { Prefer: `code=${status}` },
    });
    expect(response.status).toBe(Number(status));
    expect(error).toEqual({ code });
    expect(data).toBeUndefined();
  });

  test('bulan 2027-13 menghasilkan 400 INVALID_MONTH', async () => {
    const client = createWebClient({ baseUrl: mock.url, fetch: withCookie });
    const { error, response } = await client.GET('/me/calendar/official', {
      params: { query: { month: '2027-13' } },
    });
    expect(response.status).toBe(400);
    expect(error).toEqual({ code: 'INVALID_MONTH' });
  });

  test('tanpa kredensial menghasilkan 401 UNAUTHENTICATED', async () => {
    const client = createWebClient({ baseUrl: mock.url });
    const { error, response } = await client.GET('/me/calendar/official', query);
    expect(response.status).toBe(401);
    expect(error).toEqual({ code: 'UNAUTHENTICATED' });
  });
});

describe('validasi respons terhadap skema (Prism proxy --errors)', () => {
  // Upstream hanya memantulkan variasi; yang menilai adalah Prism dengan skema kontrak.
  let body;
  let upstream;
  let proxy;
  beforeAll(async () => {
    upstream = createServer((_request, response) => {
      response.writeHead(200, { 'Content-Type': 'application/json' });
      response.end(JSON.stringify(body));
    });
    await new Promise((resolve) => upstream.listen(0, '127.0.0.1', resolve));
    proxy = await startPrism('proxy', contractFile, `http://127.0.0.1:${upstream.address().port}`, '--errors');
  }, 60_000);
  afterAll(() => {
    proxy?.stop();
    upstream?.close();
  });

  const read = (variant) => {
    body = variant;
    return createWebClient({ baseUrl: proxy.url, fetch: withCookie }).GET('/me/calendar/official', query);
  };

  test('kontrol: contoh asli lolos validasi', async () => {
    const { data, response } = await read(example);
    expect(response.status).toBe(200);
    expect(data).toEqual(example);
  });

  test('03-B items kosong: sukses tanpa jadwal', async () => {
    const { data, response } = await read({ month: '2027-03', items: [] });
    expect(response.status).toBe(200);
    expect(data.items).toEqual([]);
  });

  test('03-C endDate dihapus: gagal karena properti wajib hilang', async () => {
    const variant = structuredClone(example);
    delete variant.items[0].endDate;
    const { data, error, response } = await read(variant);
    expect(response.ok).toBe(false);
    expect(data).toBeUndefined();
    expect(JSON.stringify(error)).toContain("required property 'endDate'");
  });

  test('03-D saldo ditambahkan: gagal karena properti tidak diizinkan', async () => {
    const variant = structuredClone(example);
    variant.items[0].saldo = 3;
    const { data, error, response } = await read(variant);
    expect(response.ok).toBe(false);
    expect(data).toBeUndefined();
    expect(JSON.stringify(error)).toContain('additional properties');
  });

  test('kontrol: tanpa required/additionalProperties di skema, variasi 03-C dan 03-D lolos', async () => {
    const loose = structuredClone(contract);
    delete loose.components.schemas.PersonalSchedule.required;
    delete loose.components.schemas.PersonalSchedule.additionalProperties;
    const file = join(mkdtempSync(join(tmpdir(), 'loose-')), 'openapi.json');
    writeFileSync(file, JSON.stringify(loose));
    body = { month: '2027-03', items: [{ scheduleId: 'sch-123', startDate: '2027-02-22', saldo: 3 }] };
    const looseProxy = await startPrism('proxy', file, `http://127.0.0.1:${upstream.address().port}`, '--errors');
    try {
      const client = createWebClient({ baseUrl: looseProxy.url, fetch: withCookie });
      const { data, response } = await client.GET('/me/calendar/official', query);
      expect(response.status).toBe(200);
      expect(data).toEqual(body);
    } finally {
      looseProxy.stop();
    }
  });
});
