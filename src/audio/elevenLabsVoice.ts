/**
 * ElevenLabs Text-to-Speech client with in-memory MP3 caching and Web Speech fallback.
 * Reads API key from localStorage override or VITE_ELEVENLABS_API_KEY env variable.
 */

export interface ElevenVoiceOption {
  id: string;
  name: string;
  role: string;
}

export const ELEVENLABS_VOICES: ElevenVoiceOption[] = [
  { id: '21m00Tcm4TlvDq8ikWAM', name: 'Rachel', role: 'Clear Teacher' },
  { id: 'EXAVITQu4vr4xnSDxMaL', name: 'Bella', role: 'Friendly Guide' },
  { id: 'pNInz6obpgDQGcFmaJgB', name: 'Adam', role: 'Warm Mentor' },
];

const STORAGE_KEY_API = 'spanmaster.elevenlabs.apiKey';
const STORAGE_KEY_VOICE = 'spanmaster.elevenlabs.voiceId';

export function getElevenLabsApiKey(): string {
  try {
    const custom = localStorage.getItem(STORAGE_KEY_API);
    if (custom && custom.trim().length > 0) return custom.trim();
  } catch {
    // ignore storage errors
  }
  const envKey = import.meta.env.VITE_ELEVENLABS_API_KEY;
  return typeof envKey === 'string' ? envKey.trim() : '';
}

export function setElevenLabsApiKey(key: string) {
  try {
    if (key.trim()) localStorage.setItem(STORAGE_KEY_API, key.trim());
    else localStorage.removeItem(STORAGE_KEY_API);
  } catch {
    // ignore storage errors
  }
}

export function getSelectedVoiceId(): string {
  try {
    const saved = localStorage.getItem(STORAGE_KEY_VOICE);
    if (saved && ELEVENLABS_VOICES.some((v) => v.id === saved)) return saved;
  } catch {
    // ignore
  }
  return ELEVENLABS_VOICES[0].id;
}

export function setSelectedVoiceId(voiceId: string) {
  try {
    localStorage.setItem(STORAGE_KEY_VOICE, voiceId);
  } catch {
    // ignore
  }
}

export type VoiceStatus = 'idle' | 'loading' | 'speaking' | 'fallback' | 'error';

export interface SpeakCallbacks {
  onStatusChange?: (status: VoiceStatus, detail?: string) => void;
}

const audioCache = new Map<string, string>();
let activeAudio: HTMLAudioElement | null = null;
let activeAbort: AbortController | null = null;

export function stopVoice() {
  if (activeAbort) {
    activeAbort.abort();
    activeAbort = null;
  }
  if (activeAudio) {
    activeAudio.pause();
    activeAudio.currentTime = 0;
    activeAudio = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

function speakBrowserFallback(text: string, callbacks?: SpeakCallbacks) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    callbacks?.onStatusChange?.('error', 'Voice playback not supported in this browser.');
    return;
  }
  const utter = new SpeechSynthesisUtterance(text);
  utter.rate = 0.96;
  utter.pitch = 1.04;
  utter.onstart = () => callbacks?.onStatusChange?.('fallback', 'Browser Voice');
  utter.onend = () => callbacks?.onStatusChange?.('idle');
  utter.onerror = () => callbacks?.onStatusChange?.('idle');
  window.speechSynthesis.speak(utter);
}

/**
 * Generates and plays ElevenLabs speech audio for a given explanation text.
 * Uses caching so repeating explanations never wastes quota, and falls back gracefully.
 */
export async function speakWithElevenLabs(
  text: string,
  voiceId = getSelectedVoiceId(),
  callbacks?: SpeakCallbacks
): Promise<void> {
  stopVoice();
  const cleanText = text.trim();
  if (!cleanText) return;

  const apiKey = getElevenLabsApiKey();
  if (!apiKey) {
    speakBrowserFallback(cleanText, callbacks);
    return;
  }

  const cacheKey = `${voiceId}:${cleanText}`;
  const cachedUrl = audioCache.get(cacheKey);

  if (cachedUrl) {
    playCachedUrl(cachedUrl, callbacks);
    return;
  }

  callbacks?.onStatusChange?.('loading');
  const controller = new AbortController();
  activeAbort = controller;

  try {
    const response = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'xi-api-key': apiKey,
          Accept: 'audio/mpeg',
        },
        body: JSON.stringify({
          text: cleanText,
          model_id: 'eleven_flash_v2_5',
          voice_settings: {
            stability: 0.55,
            similarity_boost: 0.78,
          },
        }),
        signal: controller.signal,
      }
    );

    if (!response.ok) {
      let msg = `ElevenLabs HTTP ${response.status}`;
      try {
        const errJson = (await response.json()) as { detail?: { message?: string } | string };
        if (typeof errJson?.detail === 'string') msg = errJson.detail;
        else if (errJson?.detail?.message) msg = errJson.detail.message;
      } catch {
        // ignore parse errors
      }
      callbacks?.onStatusChange?.('fallback', `${msg} — using device voice`);
      speakBrowserFallback(cleanText, callbacks);
      return;
    }

    const blob = await response.blob();
    if (controller.signal.aborted) return;

    const url = URL.createObjectURL(blob);
    audioCache.set(cacheKey, url);
    playCachedUrl(url, callbacks);
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      callbacks?.onStatusChange?.('idle');
      return;
    }
    callbacks?.onStatusChange?.('fallback', 'Offline — using device voice');
    speakBrowserFallback(cleanText, callbacks);
  } finally {
    if (activeAbort === controller) {
      activeAbort = null;
    }
  }
}

function playCachedUrl(url: string, callbacks?: SpeakCallbacks) {
  const audio = new Audio(url);
  activeAudio = audio;
  audio.onplay = () => callbacks?.onStatusChange?.('speaking', 'ElevenLabs Voice');
  audio.onended = () => {
    if (activeAudio === audio) activeAudio = null;
    callbacks?.onStatusChange?.('idle');
  };
  audio.onerror = () => {
    if (activeAudio === audio) activeAudio = null;
    callbacks?.onStatusChange?.('error', 'Audio playback failed');
  };
  void audio.play().catch(() => {
    callbacks?.onStatusChange?.('error', 'Click button again to allow audio playback');
  });
}
