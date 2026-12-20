import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  ELEVENLABS_VOICES,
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

  it('sends xi-api-key and text payload to ElevenLabs TTS endpoint and caches URLs', async () => {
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

    await speakWithElevenLabs('Sine of thirty degrees equals one half.', ELEVENLABS_VOICES[0].id);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain(`https://api.elevenlabs.io/v1/text-to-speech/${ELEVENLABS_VOICES[0].id}`);
    expect((init.headers as Record<string, string>)['xi-api-key']).toBe('sk_test_123');
    expect(playSpy).toHaveBeenCalledTimes(1);

    // Second invocation with identical text & voice hits memory cache without re-fetching
    await speakWithElevenLabs('Sine of thirty degrees equals one half.', ELEVENLABS_VOICES[0].id);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(playSpy).toHaveBeenCalledTimes(2);
    setElevenLabsApiKey('');
  });
});
