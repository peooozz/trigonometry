import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_SPEECH_SPEED,
  ELEVENLABS_VOICES,
  HOW_TO_PLAY_SCRIPT,
  formatTextForAccurateSpeech,
  setElevenLabsApiKey,
  speakWithElevenLabs,
  stopVoice,
} from '../audio/elevenLabsVoice';

describe('ElevenLabs voice integration', () => {
  afterEach(() => {
    stopVoice();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('uses one calm Indian teacher voice (Natasha) across the game and includes guide script', () => {
    expect(ELEVENLABS_VOICES).toHaveLength(1);
    expect(ELEVENLABS_VOICES[0].name).toBe('Natasha');
    expect(ELEVENLABS_VOICES[0].id).toBe('00LiXLevhyy0Pko0qveZ');
    expect(DEFAULT_SPEECH_SPEED).toBeLessThan(0.9);
    expect(HOW_TO_PLAY_SCRIPT).toContain('Step 1');
    expect(HOW_TO_PLAY_SCRIPT).toContain('Step 4');
  });

  it('normalizes trigonometry symbols, equations, and units for accurate speech', () => {
    expect(formatTextForAccurateSpeech('sin(30°) = 0.5 and 4 * cos(θ)')).toBe(
      'sine 30 degrees equals 0.5 and 4 times cosine theta'
    );
    expect(formatTextForAccurateSpeech('38 kN across 14 m costs ₹1,500')).toBe(
      '38 kilonewtons across 14 meters costs 1,500 rupees'
    );
    expect(formatTextForAccurateSpeech('sin 60° = √3/2 and tan 45° = 1')).toBe(
      'sine 60 degrees equals square root of 3 over 2 and tangent 45 degrees equals 1'
    );
  });

  it('uses private /api/tts server proxy by default when no custom browser key is stored', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      blob: async () => new Blob(['proxy-audio'], { type: 'audio/mpeg' }),
    });
    vi.stubGlobal('fetch', fetchMock);
    vi.stubGlobal('URL', {
      createObjectURL: vi.fn(() => 'blob:mock-proxy-audio'),
    });
    const playSpy = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal(
      'Audio',
      class {
        play = playSpy;
        pause = vi.fn();
        currentTime = 0;
        onplay: (() => void) | null = null;
        onended: (() => void) | null = null;
        onerror: (() => void) | null = null;
      }
    );
    vi.stubGlobal('localStorage', {
      getItem: vi.fn(() => null),
      setItem: vi.fn(),
      removeItem: vi.fn(),
    });

    await speakWithElevenLabs('cos(60°) equals one half!', ELEVENLABS_VOICES[0].id);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/api/tts');
    const parsedBody = JSON.parse(String(init.body)) as {
      text: string;
      voiceId: string;
      speed: number;
    };
    expect(parsedBody.text).toBe('cosine 60 degrees equals one half!');
    expect(parsedBody.voiceId).toBe(ELEVENLABS_VOICES[0].id);
    expect(parsedBody.speed).toBe(DEFAULT_SPEECH_SPEED);
    expect(playSpy).toHaveBeenCalledTimes(1);
  });

  it('sends xi-api-key directly when user overrides with custom key and caches URLs', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      blob: async () => new Blob(['audio-bytes'], { type: 'audio/mpeg' }),
    });
    vi.stubGlobal('fetch', fetchMock);
    vi.stubGlobal('URL', {
      createObjectURL: vi.fn(() => 'blob:mock-audio-1'),
    });
    const playSpy = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal(
      'Audio',
      class {
        play = playSpy;
        pause = vi.fn();
        currentTime = 0;
        onplay: (() => void) | null = null;
        onended: (() => void) | null = null;
        onerror: (() => void) | null = null;
      }
    );
    vi.stubGlobal('localStorage', {
      getItem: vi.fn(() => 'sk_test_123'),
      setItem: vi.fn(),
      removeItem: vi.fn(),
    });

    await speakWithElevenLabs('sin(30°) equals one half!', ELEVENLABS_VOICES[0].id);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain(`https://api.elevenlabs.io/v1/text-to-speech/${ELEVENLABS_VOICES[0].id}`);
    expect((init.headers as Record<string, string>)['xi-api-key']).toBe('sk_test_123');
    const parsedBody = JSON.parse(String(init.body)) as {
      model_id: string;
      text: string;
      voice_settings: { speed: number; stability: number };
    };
    expect(parsedBody.model_id).toBe('eleven_turbo_v2_5');
    expect(parsedBody.text).toBe('sine 30 degrees equals one half!');
    expect(parsedBody.voice_settings.speed).toBe(DEFAULT_SPEECH_SPEED);
    expect(parsedBody.voice_settings.stability).toBeGreaterThanOrEqual(0.6);
    expect(playSpy).toHaveBeenCalledTimes(1);

    // Second invocation with identical text & voice hits memory cache without re-fetching
    await speakWithElevenLabs('sin(30°) equals one half!', ELEVENLABS_VOICES[0].id);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(playSpy).toHaveBeenCalledTimes(2);
    setElevenLabsApiKey('');
  });
});
