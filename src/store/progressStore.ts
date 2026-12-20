import { create } from 'zustand';

const STORAGE_KEY = 'spanmaster.progress.v1';

export type TrigConceptKey = 'sin' | 'cos' | 'tan' | 'forces' | 'radians';

interface SavedProgress {
  levelStars: Record<string, number>;
  conceptMastery: Record<TrigConceptKey, number>;
}

function loadSaved(): SavedProgress {
  const defaults: SavedProgress = {
    levelStars: {},
    conceptMastery: { sin: 0, cos: 0, tan: 0, forces: 0, radians: 0 },
  };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<SavedProgress>;
    return {
      levelStars: parsed.levelStars ?? {},
      conceptMastery: { ...defaults.conceptMastery, ...(parsed.conceptMastery ?? {}) },
    };
  } catch {
    return defaults;
  }
}

function saveProgress(data: SavedProgress) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore storage errors
  }
}

interface ProgressState extends SavedProgress {
  recordLevelPass: (levelId: string, stars: number) => void;
  recordConceptPractice: (concept: TrigConceptKey, correct: boolean) => void;
  resetProgress: () => void;
}

const initial = loadSaved();

export const useProgressStore = create<ProgressState>((set, get) => ({
  levelStars: initial.levelStars,
  conceptMastery: initial.conceptMastery,

  recordLevelPass: (levelId, stars) => {
    const prev = get();
    const best = Math.max(prev.levelStars[levelId] ?? 0, stars);
    const next: SavedProgress = {
      levelStars: { ...prev.levelStars, [levelId]: best },
      conceptMastery: prev.conceptMastery,
    };
    saveProgress(next);
    set(next);
  },

  recordConceptPractice: (concept, correct) => {
    const prev = get();
    const cur = prev.conceptMastery[concept] ?? 0;
    const updated = correct ? Math.min(100, cur + 20) : Math.max(0, cur + 5);
    const next: SavedProgress = {
      levelStars: prev.levelStars,
      conceptMastery: { ...prev.conceptMastery, [concept]: updated },
    };
    saveProgress(next);
    set(next);
  },

  resetProgress: () => {
    const empty: SavedProgress = {
      levelStars: {},
      conceptMastery: { sin: 0, cos: 0, tan: 0, forces: 0, radians: 0 },
    };
    saveProgress(empty);
    set(empty);
  },
}));
