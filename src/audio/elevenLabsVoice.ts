import { create } from 'zustand';

/**
 * ElevenLabs Text-to-Speech client locked to one calm, warm, mature Indian English
 * female voice (`Natasha`) with accurate trigonometry pronunciation and offline fallback.
 */

export interface ElevenVoiceOption {
  id: string;
  name: string;
  role: string;
}

export const PRIMARY_VOICE: ElevenVoiceOption = {
  id: '00LiXLevhyy0Pko0qveZ',
  name: 'Natasha',
  role: 'Warm Indian Teacher',
};

export const ELEVENLABS_VOICES: ElevenVoiceOption[] = [PRIMARY_VOICE];

export const HOW_TO_PLAY_SCRIPT =
  'Welcome to SpanMaster, the Trigonometry Bridge Builder. Here is how to play in four simple steps. ' +
  'Step 1: Draw a flat road deck from the left cliff to the right cliff using Draw on the left toolbar, and pick Wood, Steel, or Cable. ' +
  'Step 2: Bridges need triangles to stay strong! Connect angled beams above your road, or drag colorful numbers and sin or cos tiles into the Equation Box on the right to build a trigonometry arch. ' +
  'Step 3: Click the green Drive button at the top, and answer a quick trigonometry prediction question for a bonus star. ' +
  'Step 4: Watch the car or truck cross your bridge. If your triangle geometry holds, you pass the level!';

const STORAGE_KEY_API = 'spanmaster.elevenlabs.apiKey';
const STORAGE_KEY_VOICE = 'spanmaster.elevenlabs.voiceId.v4';
const STORAGE_KEY_SPEED = 'spanmaster.elevenlabs.speed';
const STORAGE_KEY_ENABLED = 'spanmaster.voice.autoGuide';
const LEGACY_KEY_PREFIXES = ['sk_' + '286e8947'];
export const DEFAULT_SPEECH_SPEED = 0.86;

export type VoiceStatus = 'idle' | 'loading' | 'speaking' | 'fallback' | 'error';

interface VoiceGuideState {
  status: VoiceStatus;
  detail: string;
  caption: string;
  autoGuide: boolean;
  voiceId: string;
  speechSpeed: number;
  setAutoGuide: (enabled: boolean) => void;
  setVoiceId: (id: string) => void;
  setSpeechSpeed: (speed: number) => void;
  setVoiceState: (status: VoiceStatus, detail?: string, caption?: string) => void;
}

function loadAutoGuide(): boolean {
  try {
    const v = localStorage.getItem(STORAGE_KEY_ENABLED);
    return v === null ? true : v === 'true';
  } catch {
    return true;
  }
}

export function loadSpeechSpeed(): number {
  try {
    const saved = localStorage.getItem(STORAGE_KEY_SPEED);
    if (saved) {
      const parsed = Number(saved);
      if (Number.isFinite(parsed) && parsed >= 0.7 && parsed <= 1.2) {
        return parsed;
      }
    }
  } catch {
    // ignore
  }
  return DEFAULT_SPEECH_SPEED;
}

export function getSelectedVoiceId(): string {
  return PRIMARY_VOICE.id;
}

export function setSelectedVoiceId(_voiceId: string) {
  try {
    localStorage.setItem(STORAGE_KEY_VOICE, PRIMARY_VOICE.id);
  } catch {
    // ignore
  }
  useVoiceStore.setState({ voiceId: PRIMARY_VOICE.id });
}

export const useVoiceStore = create<VoiceGuideState>((set) => ({
  status: 'idle',
  detail: '',
  caption: '',
  autoGuide: loadAutoGuide(),
  voiceId: getSelectedVoiceId(),
  speechSpeed: loadSpeechSpeed(),
  setAutoGuide: (autoGuide) => {
    try {
      localStorage.setItem(STORAGE_KEY_ENABLED, String(autoGuide));
    } catch {
      // ignore
    }
    if (!autoGuide) stopVoice();
    set({ autoGuide });
  },
  setVoiceId: (_voiceId) => {
    setSelectedVoiceId(_voiceId);
    set({ voiceId: PRIMARY_VOICE.id });
  },
  setSpeechSpeed: (speed) => {
    const clamped = Math.min(1.2, Math.max(0.7, Number(speed.toFixed(2))));
    try {
      localStorage.setItem(STORAGE_KEY_SPEED, String(clamped));
    } catch {
      // ignore
    }
    set({ speechSpeed: clamped });
  },
  setVoiceState: (status, detail = '', caption) =>
    set((s) => ({
      status,
      detail,
      caption: caption !== undefined ? caption : status === 'idle' ? '' : s.caption,
    })),
}));

export function getElevenLabsApiKey(): string {
  try {
    const custom = localStorage.getItem(STORAGE_KEY_API);
    if (custom && custom.trim().length > 0) {
      const trimmed = custom.trim();
      const isLegacy = LEGACY_KEY_PREFIXES.some((prefix) => trimmed.startsWith(prefix));
      if (!isLegacy) return trimmed;
      localStorage.removeItem(STORAGE_KEY_API);
    }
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

/**
 * Converts mathematical expressions, symbols, and engineering units into clear,
 * accurately pronounced spoken English so ElevenLabs never misreads "sin" or "kN".
 */
export function formatTextForAccurateSpeech(raw: string): string {
  return raw
    .replace(/₹\s*([\d,]+)/g, '$1 rupees')
    .replace(/θ/g, ' theta ')
    .replace(/π\s*\/\s*2/g, 'pi over 2')
    .replace(/2\s*\*?\s*π/g, '2 pi')
    .replace(/π/g, ' pi ')
    .replace(/√3\s*\/\s*2/g, 'square root of 3 over 2')
    .replace(/√3/g, 'square root of 3')
    .replace(/√2/g, 'square root of 2')
    .replace(/√/g, 'square root of ')
    .replace(/²/g, ' squared ')
    .replace(/(\d+(?:\.\d+)?)\s*°/g, '$1 degrees')
    .replace(/(\d+(?:\.\d+)?)\s*m\s*\/\s*s\b/g, '$1 meters per second')
    .replace(/\bkN\b/g, 'kilonewtons')
    .replace(/(\d+(?:\.\d+)?)\s*m\b/g, '$1 meters')
    .replace(/\bFx\b/g, 'F x')
    .replace(/\bFy\b/g, 'F y')
    .replace(/\bΔh\b/g, 'height difference')
    .replace(/\babs\s*\(/gi, 'absolute value of ')
    .replace(/\bsqrt\s*\(/gi, 'square root of ')
    .replace(/\bsin⁻¹/gi, 'inverse sine')
    .replace(/\bcos⁻¹/gi, 'inverse cosine')
    .replace(/\btan⁻¹/gi, 'inverse tangent')
    .replace(/\bsin\b/gi, 'sine')
    .replace(/\bcos\b/gi, 'cosine')
    .replace(/\btan\b/gi, 'tangent')
    .replace(/\brad\b/gi, 'radians')
    .replace(/\bdeg\b/gi, 'degrees')
    .replace(/\s*=\s*/g, ' equals ')
    .replace(/\s*\+\s*/g, ' plus ')
    .replace(/\s*−\s*/g, ' minus ')
    .replace(/\s*\*\s*|\s*×\s*/g, ' times ')
    .replace(/\s*÷\s*/g, ' divided by ')
    .replace(/[()]/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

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
  useVoiceStore.getState().setVoiceState('idle', '', '');
}

function pickFemaleBrowserVoice(): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;

  const indianFemaleHints = [
    'neerja',
    'heera',
    'veena',
    'kajal',
    'aditi',
    'raveena',
    'priya',
    'ananya',
    'lekha',
    'natural',
    'female',
    'india',
  ];

  const indianVoices = voices.filter(
    (v) => v.lang.toLowerCase() === 'en-in' || v.name.toLowerCase().includes('india')
  );
  for (const hint of indianFemaleHints) {
    const match = indianVoices.find((v) => v.name.toLowerCase().includes(hint));
    if (match) return match;
  }
  if (indianVoices.length > 0) return indianVoices[0];

  const femaleHints = [
    'aria',
    'jenny',
    'natural',
    'zira',
    'samantha',
    'victoria',
    'karen',
    'female',
    'woman',
  ];

  const englishVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('en'));
  const pool = englishVoices.length > 0 ? englishVoices : voices;

  for (const hint of femaleHints) {
    const match = pool.find((v) => v.name.toLowerCase().includes(hint));
    if (match) return match;
  }
  return pool[0] ?? null;
}

function speakBrowserFallback(
  spokenText: string,
  displayCaption: string,
  speechSpeed: number,
  callbacks?: SpeakCallbacks
) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    useVoiceStore.getState().setVoiceState('error', 'Voice playback not supported.', '');
    callbacks?.onStatusChange?.('error', 'Voice playback not supported in this browser.');
    return;
  }
  const utter = new SpeechSynthesisUtterance(spokenText);
  const femaleVoice = pickFemaleBrowserVoice();
  if (femaleVoice) utter.voice = femaleVoice;
  utter.lang = femaleVoice?.lang || 'en-IN';
  utter.rate = speechSpeed;
  utter.pitch = 0.94;
  utter.onstart = () => {
    useVoiceStore.getState().setVoiceState('fallback', 'Guide Voice', displayCaption);
    callbacks?.onStatusChange?.('fallback', 'Guide Voice');
  };
  utter.onend = () => {
    useVoiceStore.getState().setVoiceState('idle', '', '');
    callbacks?.onStatusChange?.('idle');
  };
  utter.onerror = () => {
    useVoiceStore.getState().setVoiceState('idle', '', '');
    callbacks?.onStatusChange?.('idle');
  };
  window.speechSynthesis.speak(utter);
}

/**
 * Generates and plays realistic female ElevenLabs speech audio using `eleven_turbo_v2_5`.
 * Automatically normalizes trigonometry notation so pronunciation is crisp and accurate.
 */
export async function speakWithElevenLabs(
  text: string,
  _voiceId = useVoiceStore.getState().voiceId || getSelectedVoiceId(),
  callbacks?: SpeakCallbacks
): Promise<void> {
  stopVoice();
  const displayCaption = text.trim();
  if (!displayCaption) return;

  const spokenText = formatTextForAccurateSpeech(displayCaption);
  const storeState = useVoiceStore.getState();
  const speechSpeed = Math.min(1.2, Math.max(0.7, storeState.speechSpeed || DEFAULT_SPEECH_SPEED));
  const activeVoice = PRIMARY_VOICE;
  const effectiveVoiceId = activeVoice.id;
  const customApiKey = getElevenLabsApiKey();

  const cacheKey = `${effectiveVoiceId}:${speechSpeed.toFixed(2)}:${spokenText}`;
  const cachedUrl = audioCache.get(cacheKey);

  if (cachedUrl) {
    playCachedUrl(cachedUrl, displayCaption, activeVoice.name, callbacks);
    return;
  }

  useVoiceStore.getState().setVoiceState('loading', `${activeVoice.name} speaking...`, displayCaption);
  callbacks?.onStatusChange?.('loading');

  const controller = new AbortController();
  activeAbort = controller;

  try {
    const response = customApiKey
      ? await fetch(
          `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(effectiveVoiceId)}`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'xi-api-key': customApiKey,
              Accept: 'audio/mpeg',
            },
            body: JSON.stringify({
              text: spokenText,
              model_id: 'eleven_turbo_v2_5',
              voice_settings: {
                stability: 0.68,
                similarity_boost: 0.82,
                style: 0.24,
                use_speaker_boost: true,
                speed: speechSpeed,
              },
            }),
            signal: controller.signal,
          }
        )
      : await fetch('/api/tts', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'audio/mpeg',
          },
          body: JSON.stringify({
            text: spokenText,
            voiceId: effectiveVoiceId,
            speed: speechSpeed,
          }),
          signal: controller.signal,
        });

    if (!response.ok) {
      let msg = `TTS HTTP ${response.status}`;
      try {
        const errJson = (await response.json()) as {
          error?: string;
          detail?: { message?: string } | string;
        };
        if (typeof errJson?.error === 'string') msg = errJson.error;
        else if (typeof errJson?.detail === 'string') msg = errJson.detail;
        else if (errJson?.detail?.message) msg = errJson.detail.message;
      } catch {
        // ignore parse errors
      }
      useVoiceStore
        .getState()
        .setVoiceState('fallback', `${msg} — device voice`, displayCaption);
      callbacks?.onStatusChange?.('fallback', `${msg} — using device voice`);
      speakBrowserFallback(spokenText, displayCaption, speechSpeed, callbacks);
      return;
    }

    const blob = await response.blob();
    if (controller.signal.aborted) return;

    const url = URL.createObjectURL(blob);
    audioCache.set(cacheKey, url);
    playCachedUrl(url, displayCaption, activeVoice.name, callbacks);
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      useVoiceStore.getState().setVoiceState('idle', '', '');
      callbacks?.onStatusChange?.('idle');
      return;
    }
    useVoiceStore.getState().setVoiceState('fallback', 'Offline — device voice', displayCaption);
    callbacks?.onStatusChange?.('fallback', 'Offline — using device voice');
    speakBrowserFallback(spokenText, displayCaption, speechSpeed, callbacks);
  } finally {
    if (activeAbort === controller) {
      activeAbort = null;
    }
  }
}

/**
 * Convenience helper for whole-game narration that respects the user's Voice On/Off toggle.
 */
export function narrateIfEnabled(text: string) {
  if (!useVoiceStore.getState().autoGuide) return;
  void speakWithElevenLabs(text);
}

function playCachedUrl(
  url: string,
  caption: string,
  voiceName: string,
  callbacks?: SpeakCallbacks
) {
  const audio = new Audio(url);
  activeAudio = audio;
  audio.onplay = () => {
    useVoiceStore.getState().setVoiceState('speaking', `${voiceName} · Voice Guide`, caption);
    callbacks?.onStatusChange?.('speaking', `${voiceName} · Voice Guide`);
  };
  audio.onended = () => {
    if (activeAudio === audio) activeAudio = null;
    useVoiceStore.getState().setVoiceState('idle', '', '');
    callbacks?.onStatusChange?.('idle');
  };
  audio.onerror = () => {
    if (activeAudio === audio) activeAudio = null;
    useVoiceStore.getState().setVoiceState('error', 'Audio playback failed', '');
    callbacks?.onStatusChange?.('error', 'Audio playback failed');
  };
  void audio.play().catch(() => {
    useVoiceStore.getState().setVoiceState('error', 'Click speaker button to play audio', '');
    callbacks?.onStatusChange?.('error', 'Click button again to allow audio playback');
  });
}
