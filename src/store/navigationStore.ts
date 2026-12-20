import { create } from 'zustand';

export type AppView = 'home' | 'build' | 'guide';

interface NavigationState {
  activeView: AppView;
  settingsOpen: boolean;
  largeText: boolean;
  colorBlindSafe: boolean;

  setActiveView: (view: AppView) => void;
  setSettingsOpen: (open: boolean) => void;
  setLargeText: (large: boolean) => void;
  setColorBlindSafe: (enabled: boolean) => void;
}

export const useNavigationStore = create<NavigationState>((set) => ({
  activeView: 'home',
  settingsOpen: false,
  largeText: false,
  colorBlindSafe: false,

  setActiveView: (activeView) => set({ activeView, settingsOpen: false }),
  setSettingsOpen: (settingsOpen) => set({ settingsOpen }),
  setLargeText: (largeText) => set({ largeText }),
  setColorBlindSafe: (colorBlindSafe) => set({ colorBlindSafe }),
}));
