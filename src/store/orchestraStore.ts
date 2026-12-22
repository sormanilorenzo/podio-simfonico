import { create } from 'zustand';
import type {
  CameraMode,
  DynamicMark,
  FocusSection,
  GestureMode,
  PlaybackStatus,
  SectionFamily,
} from '../types/orchestra';

import type { AudioLibraryMode, SampleLibraryStatus } from '../audio/RealSampleLibrary';

export type DockTab = 'direzione' | 'mixer' | 'vista';

export interface CustomPieceEntry {
  id: string;
  title: string;
}

export interface OrchestraState {
  status: PlaybackStatus;
  selectedPieceId: string;
  customPieces: CustomPieceEntry[];
  bpm: number;
  metronomeEnabled: boolean;
  dynamicMark: DynamicMark;
  dynamicRamp: 'none' | 'crescendo' | 'diminuendo';
  masterVolume: number;
  sectionVolumes: Record<SectionFamily, number>;
  sectionMuted: Record<SectionFamily, boolean>;
  cuedSection: SectionFamily | null;
  cameraMode: CameraMode;
  focusSection: FocusSection;
  gestureMode: GestureMode;
  hudCollapsed: boolean;
  activeTab: DockTab;
  currentMeasure: number;
  currentBeat: number;
  totalMeasures: number;
  beatsPerMeasure: number;
  gestureFeedback: string;
  audioReady: boolean;
  audioLibraryMode: AudioLibraryMode;
  sampleLoadedCount: number;
  sampleTotalCount: number;
  sampleLoading: boolean;
  isLoadingPiece: boolean;
  loadingProgress: number;
  loadingMessage: string;
  pieceNotice: string | null;

  setStatus: (status: PlaybackStatus) => void;
  setSelectedPieceId: (id: string, defaultBpm: number, totalMeasures: number, beatsPerMeasure: number) => void;
  addCustomPiece: (entry: CustomPieceEntry) => void;
  setBpm: (bpm: number) => void;
  toggleMetronome: () => void;
  setDynamicMark: (mark: DynamicMark) => void;
  setDynamicRamp: (ramp: 'none' | 'crescendo' | 'diminuendo') => void;
  setMasterVolume: (vol: number) => void;
  setSectionVolume: (section: SectionFamily, vol: number) => void;
  toggleSectionMute: (section: SectionFamily) => void;
  triggerSectionCue: (section: SectionFamily | null) => void;
  setCameraMode: (mode: CameraMode) => void;
  setFocusSection: (section: FocusSection) => void;
  setGestureMode: (mode: GestureMode) => void;
  setHudCollapsed: (collapsed: boolean) => void;
  setActiveTab: (tab: DockTab) => void;
  setTransportPosition: (measure: number, beat: number) => void;
  setGestureFeedback: (text: string) => void;
  setAudioReady: (ready: boolean) => void;
  setSampleStatus: (status: SampleLibraryStatus) => void;
  setPieceLoading: (isLoading: boolean, progress?: number, message?: string) => void;
  setPieceNotice: (notice: string | null) => void;
}

export const useOrchestraStore = create<OrchestraState>((set) => ({
  status: 'stopped',
  selectedPieceId: 'ode_to_joy',
  customPieces: [],
  bpm: 108,
  metronomeEnabled: false,
  dynamicMark: 'mf',
  dynamicRamp: 'none',
  masterVolume: 0.85,
  sectionVolumes: {
    strings: 0.88,
    woodwinds: 0.78,
    brass: 0.74,
    percussion: 0.82,
    additional: 0.8,
  },
  sectionMuted: {
    strings: false,
    woodwinds: false,
    brass: false,
    percussion: false,
    additional: false,
  },
  cuedSection: null,
  cameraMode: 'director',
  focusSection: 'strings',
  gestureMode: 'off',
  hudCollapsed: false,
  activeTab: 'direzione',
  currentMeasure: 1,
  currentBeat: 1,
  totalMeasures: 24,
  beatsPerMeasure: 4,
  gestureFeedback: '',
  audioReady: false,
  audioLibraryMode: 'hybrid',
  sampleLoadedCount: 0,
  sampleTotalCount: 18,
  sampleLoading: false,
  isLoadingPiece: false,
  loadingProgress: 0,
  loadingMessage: '',
  pieceNotice: null,

  setStatus: (status) => set({ status }),
  setSelectedPieceId: (selectedPieceId, defaultBpm, totalMeasures, beatsPerMeasure) =>
    set({
      selectedPieceId,
      bpm: defaultBpm,
      totalMeasures,
      beatsPerMeasure,
      currentMeasure: 1,
      currentBeat: 1,
    }),
  addCustomPiece: (entry) =>
    set((s) => ({
      customPieces: [entry, ...s.customPieces.filter((p) => p.id !== entry.id)],
    })),
  setBpm: (bpm) => set({ bpm: Math.max(40, Math.min(200, Math.round(bpm))) }),
  toggleMetronome: () => set((s) => ({ metronomeEnabled: !s.metronomeEnabled })),
  setDynamicMark: (dynamicMark) => set({ dynamicMark, dynamicRamp: 'none' }),
  setDynamicRamp: (dynamicRamp) => set({ dynamicRamp }),
  setMasterVolume: (masterVolume) => set({ masterVolume: Math.max(0, Math.min(1, masterVolume)) }),
  setSectionVolume: (section, vol) =>
    set((s) => ({
      sectionVolumes: { ...s.sectionVolumes, [section]: Math.max(0, Math.min(1, vol)) },
    })),
  toggleSectionMute: (section) =>
    set((s) => ({
      sectionMuted: { ...s.sectionMuted, [section]: !s.sectionMuted[section] },
    })),
  triggerSectionCue: (cuedSection) => set({ cuedSection }),
  setCameraMode: (cameraMode) => set({ cameraMode }),
  setFocusSection: (focusSection) => set({ focusSection, cameraMode: 'instrument' }),
  setGestureMode: (gestureMode) => set({ gestureMode }),
  setHudCollapsed: (hudCollapsed) => set({ hudCollapsed }),
  setActiveTab: (activeTab) => set({ activeTab }),
  setTransportPosition: (currentMeasure, currentBeat) => set({ currentMeasure, currentBeat }),
  setGestureFeedback: (gestureFeedback) => set({ gestureFeedback }),
  setAudioReady: (audioReady) => set({ audioReady }),
  setSampleStatus: (st) =>
    set({
      audioLibraryMode: st.mode,
      sampleLoadedCount: st.loadedCount,
      sampleTotalCount: st.totalInstruments,
      sampleLoading: st.isLoading,
    }),
  setPieceLoading: (isLoadingPiece, progress, message) =>
    set((s) => ({
      isLoadingPiece,
      loadingProgress: progress !== undefined ? progress : isLoadingPiece ? s.loadingProgress : 0,
      loadingMessage: message !== undefined ? message : isLoadingPiece ? s.loadingMessage : '',
    })),
  setPieceNotice: (pieceNotice) => set({ pieceNotice }),
}));

