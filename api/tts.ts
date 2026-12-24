interface VercelRequest extends AsyncIterable<Uint8Array | string> {
  method?: string;
  body?: unknown;
}

interface VercelResponse {
  statusCode: number;
  setHeader: (name: string, value: string) => void;
  end: (chunk?: Uint8Array | string) => void;
  status?: (code: number) => VercelResponse;
  json?: (data: unknown) => void;
}

const DEFAULT_VOICE_ID = '00LiXLevhyy0Pko0qveZ';

function getServerEnv(): Record<string, string | undefined> {
  const proc = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process;
  return proc?.env ?? {};
}

function sendJson(res: VercelResponse, statusCode: number, payload: unknown) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(payload));
}

async function readJsonBody(req: VercelRequest): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object') {
    return req.body as Record<string, unknown>;
  }
  if (typeof req.body === 'string' && req.body.trim()) {
    return JSON.parse(req.body) as Record<string, unknown>;
  }

  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for await (const chunk of req) {
    const bytes = typeof chunk === 'string' ? encoder.encode(chunk) : chunk;
    chunks.push(bytes);
    total += bytes.length;
  }
  if (total === 0) return {};

  const merged = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    merged.set(c, offset);
    offset += c.length;
  }
  const raw = new TextDecoder().decode(merged).trim();
  if (!raw) return {};
  return JSON.parse(raw) as Record<string, unknown>;
}

/**
 * Private Vercel Serverless proxy for ElevenLabs TTS.
 * Keeps `ELEVENLABS_API_KEY` strictly on the server without exposing it to browsers.
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }

  const env = getServerEnv();
  const apiKey = (env.ELEVENLABS_API_KEY || env.VITE_ELEVENLABS_API_KEY || '').trim();

  if (!apiKey) {
    sendJson(res, 503, { error: 'ELEVENLABS_API_KEY not configured on server' });
    return;
  }

  let body: Record<string, unknown>;
  try {
    body = await readJsonBody(req);
  } catch {
    sendJson(res, 400, { error: 'Invalid JSON request body' });
    return;
  }

  const rawText = typeof body.text === 'string' ? body.text.trim() : '';
  if (!rawText) {
    sendJson(res, 400, { error: 'Missing text' });
    return;
  }

  const text = rawText.slice(0, 1500);
  const rawVoiceId = typeof body.voiceId === 'string' ? body.voiceId.trim() : DEFAULT_VOICE_ID;
  const voiceId = /^[a-zA-Z0-9_-]{4,64}$/.test(rawVoiceId) ? rawVoiceId : DEFAULT_VOICE_ID;
  const rawSpeed = typeof body.speed === 'number' ? body.speed : 0.86;
  const speed = Math.min(1.2, Math.max(0.7, Number.isFinite(rawSpeed) ? rawSpeed : 0.86));

  try {
    const upstream = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'xi-api-key': apiKey,
          Accept: 'audio/mpeg',
        },
        body: JSON.stringify({
          text,
          model_id: 'eleven_turbo_v2_5',
          voice_settings: {
            stability: 0.64,
            similarity_boost: 0.8,
            style: 0.22,
            use_speaker_boost: true,
            speed,
          },
        }),
      }
    );

    if (!upstream.ok) {
      let msg = `ElevenLabs HTTP ${upstream.status}`;
      try {
        const errJson = (await upstream.json()) as { detail?: { message?: string } | string };
        if (typeof errJson?.detail === 'string') msg = errJson.detail;
        else if (errJson?.detail?.message) msg = errJson.detail.message;
      } catch {
        // ignore JSON parse failure
      }
      sendJson(res, upstream.status, { error: msg });
      return;
    }

    const audioBytes = new Uint8Array(await upstream.arrayBuffer());
    res.statusCode = 200;
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.end(audioBytes);
  } catch {
    sendJson(res, 502, { error: 'Upstream TTS request failed' });
  }
}
