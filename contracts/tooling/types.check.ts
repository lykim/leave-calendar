// Hanya untuk tsc: membuktikan tipe hasil bangkitan menolak bentuk yang salah.
import { createWebClient, type PersonalSchedule } from '../../frontend/src/api/client';

export async function check() {
  const { data, error } = await createWebClient().GET('/me/calendar/official', {
    params: { query: { month: '2027-03' } },
  });
  const end: string | undefined = data?.items[0]?.endDate;
  const code: string | undefined = error?.code;

  // @ts-expect-error month wajib
  await createWebClient().GET('/me/calendar/official', { params: { query: {} } });

  // @ts-expect-error endDate wajib
  const missing: PersonalSchedule = { scheduleId: 'sch-123', startDate: '2027-02-22' };

  // @ts-expect-error saldo tidak ada di kontrak
  const extra: PersonalSchedule = { scheduleId: 'sch-123', startDate: '2027-02-22', endDate: '2027-03-14', saldo: 3 };

  return { end, code, missing, extra };
}
