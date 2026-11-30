interface CronRequest {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
}

interface CronResponse {
  status: (code: number) => CronResponse;
  json: (body: unknown) => void;
}

function getJakartaDateParts(date: Date): { day: number; weekday: string; lastDayOfMonth: number } {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    weekday: 'short',
  }).formatToParts(date);
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  const year = Number(map.year);
  const month = Number(map.month);
  const day = Number(map.day);
  const lastDayOfMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return {
    day,
    weekday: map.weekday,
    lastDayOfMonth,
  };
}

export default async function handler(req: CronRequest, res: CronResponse) {
  if (req.method && req.method !== 'GET' && req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const cronSecret = process.env.CRON_SECRET;
  if (cronSecret) {
    const authHeader = req.headers.authorization;
    if (authHeader !== `Bearer ${cronSecret}`) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
  }

  const appId =
    process.env.VITE_ONESIGNAL_APP_ID || '76ac0f0b-1d33-49ba-9f35-4cd8b0adc821';
  const restApiKey = process.env.ONESIGNAL_REST_API_KEY;
  if (!restApiKey) {
    res.status(200).json({
      ok: false,
      skipped: 'ONESIGNAL_REST_API_KEY belum diatur di Environment Variables Vercel.',
    });
    return;
  }

  const { day, weekday, lastDayOfMonth } = getJakartaDateParts(new Date());
  let heading = 'Sudah catat pengeluaran hari ini?';
  let content = 'Potret struk atau belanjaanmu di Khazna sebelum lupa.';
  let targetPath = '/';

  if (day === 1 || day >= lastDayOfMonth) {
    heading = 'Rekap Khazna Wrapped Bulanan Siap!';
    content = 'Tonton animasi rekap pengeluaran bulan ini dan bagikan ke Story.';
    targetPath = '/statistik?openWrapped=1';
  } else if (weekday === 'Sun') {
    heading = 'Rekap 7 Hari Terakhirmu Siap!';
    content = 'Cek ringkasan mingguan dan buat video Khazna Wrapped sekarang.';
    targetPath = '/statistik?mode=7d&openWrapped=1';
  }

  const host =
    typeof req.headers.host === 'string' && req.headers.host
      ? `https://${req.headers.host}`
      : '';

  const response = await fetch('https://api.onesignal.com/notifications', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Key ${restApiKey}`,
    },
    body: JSON.stringify({
      app_id: appId,
      included_segments: ['Subscribed Users'],
      headings: { en: heading, id: heading },
      contents: { en: content, id: content },
      url: host ? `${host}${targetPath}` : targetPath,
    }),
  });

  const data = await response.json().catch(() => ({}));
  res.status(response.ok ? 200 : 502).json({
    ok: response.ok,
    status: response.status,
    targetPath,
    data,
  });
}
