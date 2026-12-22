// Client bertipe dari contracts/openapi.json. Tipe dibangkitkan: npm run contract:generate (di contracts/).
import createClient, { type ClientOptions } from 'openapi-fetch';
import type { components, paths } from './schema';

export type PersonalMonth = components['schemas']['PersonalMonth'];
export type PersonalSchedule = components['schemas']['PersonalSchedule'];
export type ApiError = components['schemas']['Error'];

type Transport = NonNullable<ClientOptions['fetch']>;

/** Web: sesi dibawa cookie HttpOnly __Host-calendar yang dikirim browser (satu origin). */
export function createWebClient({ baseUrl = '', fetch }: { baseUrl?: string; fetch?: Transport } = {}) {
  return createClient<paths>({ baseUrl, fetch, credentials: 'same-origin' });
}

/**
 * Android: transport native menyisipkan Authorization Bearer. JavaScript tidak pernah
 * menerima token (ADR-008), sehingga client ini sengaja tidak punya parameter token.
 */
export function createAndroidClient({ baseUrl, transport }: { baseUrl: string; transport: Transport }) {
  return createClient<paths>({ baseUrl, fetch: transport, credentials: 'omit' });
}
