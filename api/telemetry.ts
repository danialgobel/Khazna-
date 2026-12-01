interface TelemetryRequest {
  method?: string;
  body?: unknown;
}

interface TelemetryResponse {
  status: (code: number) => TelemetryResponse;
  json: (body: unknown) => void;
}

type TelemetryEventName =
  | 'app_open'
  | 'pwa_install'
  | 'transaction_saved'
  | 'wrapped_opened'
  | 'share_card_used';

const EVENT_LABELS: Record<TelemetryEventName, { title: string; color: number }> = {
  app_open: { title: 'Aplikasi Dibuka', color: 0xfc5501 },
  pwa_install: { title: 'PWA Dipasang ke Home Screen', color: 0x16a34a },
  transaction_saved: { title: 'Foto Pengeluaran Dicatat', color: 0x2563eb },
  wrapped_opened: { title: 'Khazna Wrapped Dibuka', color: 0x9333ea },
  share_card_used: { title: 'Share Card Dibuat/Dibagikan', color: 0xea580c },
};

function sanitizeShort(value: unknown, maxLen: number, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const clean = value.replace(/[^\w.\-\s/()]/g, '').trim();
  return clean ? clean.slice(0, maxLen) : fallback;
}

export default async function handler(req: TelemetryRequest, res: TelemetryResponse) {
  if (req.method && req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const webhookUrl = process.env.DISCORD_WEBHOOK_URL;
  if (!webhookUrl) {
    res.status(200).json({ ok: false, skipped: 'DISCORD_WEBHOOK_URL not configured' });
    return;
  }

  let bodyObj: Record<string, unknown> = {};
  if (typeof req.body === 'string') {
    try {
      bodyObj = JSON.parse(req.body) as Record<string, unknown>;
    } catch {
      bodyObj = {};
    }
  } else if (req.body && typeof req.body === 'object') {
    bodyObj = req.body as Record<string, unknown>;
  }

  const eventRaw = typeof bodyObj.event === 'string' ? bodyObj.event : '';
  if (!(eventRaw in EVENT_LABELS)) {
    res.status(400).json({ error: 'Unknown event' });
    return;
  }

  const event = eventRaw as TelemetryEventName;
  const meta = EVENT_LABELS[event];
  const deviceId = sanitizeShort(bodyObj.deviceId, 20, 'Khazna-Anon');
  const platform = sanitizeShort(bodyObj.platform, 36, 'Unknown');
  const version = sanitizeShort(bodyObj.version, 16, '1.3.0');

  const nowWib = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date());

  try {
    await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'Khazna Monitor',
        embeds: [
          {
            title: meta.title,
            color: meta.color,
            fields: [
              { name: 'Device', value: `\`${deviceId}\``, inline: true },
              { name: 'Platform', value: platform, inline: true },
              { name: 'Versi', value: `v${version}`, inline: true },
            ],
            footer: { text: `Khazna Analytics · ${nowWib} WIB` },
          },
        ],
      }),
    });
  } catch {
    // Never fail client flow if Discord webhook is temporarily unreachable
  }

  res.status(200).json({ ok: true });
}
