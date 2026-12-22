import {
  Play,
  Pause,
  Square,
  ChevronDown,
  ChevronUp,
  Volume2,
  VolumeX,
  Sliders,
  Camera,
  Music,
  Hand,
  Webcam,
  Clock,
  Sparkles,
  Upload,
} from 'lucide-react';
import { useRef } from 'react';
import { useOrchestraStore, type DockTab } from '../../store/orchestraStore';
import type { AudioLibraryMode } from '../../audio/RealSampleLibrary';
import { SCORE_LIBRARY, getScoreById } from '../../music/ScoreLibrary';
import {
  DYNAMIC_ORDER,
  FAMILY_LABELS,
  type FocusSection,
  type SectionFamily,
} from '../../types/orchestra';

interface ControlDockProps {
  onPlay: () => void;
  onPause: () => void;
  onStop: () => void;
  onSelectPiece: (id: string) => void;
  onImportMidi: (file: File) => void;
  onSetAudioLibrary: (mode: AudioLibraryMode) => void;
  onSeekMeasure: (measure: number) => void;
  onCueSection: (section: SectionFamily) => void;
  onToggleWebcam: () => void;
  webcamError: string | null;
  midiError: string | null;
}

const SECTION_LIST: SectionFamily[] = ['strings', 'woodwinds', 'brass', 'percussion', 'additional'];

const FOCUS_OPTIONS: Array<{ id: FocusSection; label: string }> = [
  { id: 'strings', label: 'Archi' },
  { id: 'woodwinds', label: 'Legni' },
  { id: 'brass', label: 'Ottoni' },
  { id: 'percussion', label: 'Percussioni' },
  { id: 'piano_harp', label: 'Pianoforte & Arpa' },
];

export function ControlDock({
  onPlay,
  onPause,
  onStop,
  onSelectPiece,
  onImportMidi,
  onSetAudioLibrary,
  onSeekMeasure,
  onCueSection,
  onToggleWebcam,
  webcamError,
  midiError,
}: ControlDockProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const status = useOrchestraStore((s) => s.status);
  const selectedPieceId = useOrchestraStore((s) => s.selectedPieceId);
  const customPieces = useOrchestraStore((s) => s.customPieces);
  const audioLibraryMode = useOrchestraStore((s) => s.audioLibraryMode);
  const bpm = useOrchestraStore((s) => s.bpm);
  const metronomeEnabled = useOrchestraStore((s) => s.metronomeEnabled);
  const dynamicMark = useOrchestraStore((s) => s.dynamicMark);
  const dynamicRamp = useOrchestraStore((s) => s.dynamicRamp);
  const masterVolume = useOrchestraStore((s) => s.masterVolume);
  const sectionVolumes = useOrchestraStore((s) => s.sectionVolumes);
  const sectionMuted = useOrchestraStore((s) => s.sectionMuted);
  const cuedSection = useOrchestraStore((s) => s.cuedSection);
  const cameraMode = useOrchestraStore((s) => s.cameraMode);
  const focusSection = useOrchestraStore((s) => s.focusSection);
  const gestureMode = useOrchestraStore((s) => s.gestureMode);
  const hudCollapsed = useOrchestraStore((s) => s.hudCollapsed);
  const activeTab = useOrchestraStore((s) => s.activeTab);
  const currentMeasure = useOrchestraStore((s) => s.currentMeasure);
  const currentBeat = useOrchestraStore((s) => s.currentBeat);
  const totalMeasures = useOrchestraStore((s) => s.totalMeasures);
  const beatsPerMeasure = useOrchestraStore((s) => s.beatsPerMeasure);
  const gestureFeedback = useOrchestraStore((s) => s.gestureFeedback);
  const isLoadingPiece = useOrchestraStore((s) => s.isLoadingPiece);
  const loadingProgress = useOrchestraStore((s) => s.loadingProgress);
  const loadingMessage = useOrchestraStore((s) => s.loadingMessage);
  const pieceNotice = useOrchestraStore((s) => s.pieceNotice);

  const setBpm = useOrchestraStore((s) => s.setBpm);
  const toggleMetronome = useOrchestraStore((s) => s.toggleMetronome);
  const setDynamicMark = useOrchestraStore((s) => s.setDynamicMark);
  const setDynamicRamp = useOrchestraStore((s) => s.setDynamicRamp);
  const setMasterVolume = useOrchestraStore((s) => s.setMasterVolume);
  const setSectionVolume = useOrchestraStore((s) => s.setSectionVolume);
  const toggleSectionMute = useOrchestraStore((s) => s.toggleSectionMute);
  const setCameraMode = useOrchestraStore((s) => s.setCameraMode);
  const setFocusSection = useOrchestraStore((s) => s.setFocusSection);
  const setGestureMode = useOrchestraStore((s) => s.setGestureMode);
  const setHudCollapsed = useOrchestraStore((s) => s.setHudCollapsed);
  const setActiveTab = useOrchestraStore((s) => s.setActiveTab);

  const activePiece = getScoreById(selectedPieceId);

  const tabButton = (id: DockTab, label: string, Icon: typeof Music) => {
    const active = activeTab === id;
    return (
      <button
        type="button"
        onClick={() => setActiveTab(id)}
        className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
          active
            ? 'bg-[#d4a853] text-[#14100c]'
            : 'text-[#cfc4b2] hover:text-[#f5efe6] hover:bg-white/8'
        }`}
      >
        <Icon className="w-3.5 h-3.5" aria-hidden="true" />
        {label}
      </button>
    );
  };

  return (
    <>
      {/* Minimal top-left title & live measure metadata (unboxed typography, zero pill clutter) */}
      <header className="fixed top-4 left-5 z-20 pointer-events-none">
        <div className="bg-[#120e0b]/82 border border-[#d4a853]/22 rounded-lg px-4 py-2.5">
          <h1 className="font-display text-2xl leading-none font-semibold tracking-wide text-[#f5efe6]">
            Podio Sinfonico
          </h1>
          <div className="mt-1 flex items-center gap-2 text-xs text-[#c7b8a0] whitespace-nowrap">
            <span>{activePiece.title}</span>
            <span aria-hidden="true">·</span>
            <span className="font-num text-[#e6c274]">
              Battuta {currentMeasure}/{totalMeasures} ({currentBeat}/{beatsPerMeasure})
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-num">{bpm} BPM</span>
            <span aria-hidden="true">·</span>
            <span className="italic font-display text-sm text-[#e6c274]">{dynamicMark}</span>
          </div>
        </div>
      </header>

      {/* Optional compact gesture guidance bar at top-center only when mouse/webcam gesture mode is active */}
      {gestureMode !== 'off' && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-20 pointer-events-none bg-[#120e0b]/88 border border-[#d4a853]/35 rounded-lg px-4 py-2 text-xs text-[#f5efe6] whitespace-nowrap">
          <span className="text-[#e6c274] font-medium">
            {gestureMode === 'mouse' ? 'Gesti mouse attivi' : 'Gesti webcam attivi'}
          </span>
          <span className="mx-2 text-[#8d7f6d]" aria-hidden="true">·</span>
          <span className="text-[#d6cbb9]">
            {gestureFeedback || (gestureMode === 'mouse' ? 'Trascina per dirigere (giù: battuta, su: preparazione, orizzontale: stop)' : 'Muovi la mano davanti alla webcam')}
          </span>
        </div>
      )}

      {/* Unified Collapsible Bottom Control Dock (zero viewport center occlusion, NO backdrop-blur) */}
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-20 w-[min(940px,95vw)] flex flex-col items-center">
        {/* Collapse / Expand toggle */}
        <button
          type="button"
          onClick={() => setHudCollapsed(!hudCollapsed)}
          aria-expanded={!hudCollapsed}
          aria-label={hudCollapsed ? 'Mostra controlli' : 'Nascondi controlli'}
          className="mb-1.5 flex items-center gap-1.5 px-3.5 py-1 text-xs font-medium text-[#e6d8c3] bg-[#14100d]/92 border border-[#d4a853]/30 rounded-t-md hover:border-[#d4a853]/65 transition-colors cursor-pointer whitespace-nowrap"
        >
          {hudCollapsed ? (
            <>
              <ChevronUp className="w-3.5 h-3.5 text-[#d4a853]" aria-hidden="true" />
              Mostra controlli
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5 text-[#d4a853]" aria-hidden="true" />
              Modalità immersiva (H)
            </>
          )}
        </button>

        {!hudCollapsed && (
          <div className="w-full bg-[#120e0b]/92 border border-[#d4a853]/28 rounded-xl px-4 py-3 text-[#f5efe6]">
            {/* Row 1: Transport + Primary Tab Selector */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-2.5 border-b border-[#d4a853]/16">
              <div className="flex items-center gap-1.5">
                {status !== 'playing' ? (
                  <button
                    type="button"
                    onClick={onPlay}
                    disabled={isLoadingPiece}
                    aria-label="Avvia orchestra"
                    className={`flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      isLoadingPiece
                        ? 'bg-[#6e5c3a] text-[#cfc4b2] cursor-wait opacity-80'
                        : 'bg-[#d4a853] text-[#14100c] hover:bg-[#e2b966] cursor-pointer'
                    }`}
                  >
                    <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                    {isLoadingPiece ? 'Caricamento…' : status === 'paused' ? 'Riprendi' : 'Avvia'}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onPause}
                    aria-label="Metti in pausa"
                    className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md bg-[#d4a853] text-[#14100c] hover:bg-[#e2b966] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Pause className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                    Pausa
                  </button>
                )}

                <button
                  type="button"
                  onClick={onStop}
                  disabled={isLoadingPiece}
                  aria-label="Ferma orchestra"
                  className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-[#d4a853]/30 text-[#e6d8c3] hover:bg-white/8 transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Square className="w-3 h-3 fill-current" aria-hidden="true" />
                  Stop
                </button>

                <label htmlFor="piece-select" className="sr-only">
                  Selezione del brano
                </label>
                <select
                  id="piece-select"
                  value={selectedPieceId}
                  disabled={isLoadingPiece}
                  onChange={(e) => onSelectPiece(e.target.value)}
                  className="ml-1.5 bg-[#1b1511] border border-[#d4a853]/28 rounded-md px-2.5 py-2 text-xs text-[#f5efe6] focus:outline-none focus:border-[#d4a853] cursor-pointer max-w-[195px] disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {customPieces.length > 0 && (
                    <optgroup label="Brani MIDI importati" className="bg-[#1b1511] text-[#e6c274]">
                      {customPieces.map((piece) => (
                        <option key={piece.id} value={piece.id} className="bg-[#1b1511] text-[#f5efe6]">
                          {piece.title}
                        </option>
                      ))}
                    </optgroup>
                  )}
                  <optgroup label="Repertorio sinfonico" className="bg-[#1b1511] text-[#c7b8a0]">
                    {SCORE_LIBRARY.map((piece) => (
                      <option key={piece.id} value={piece.id} className="bg-[#1b1511] text-[#f5efe6]">
                        {piece.title}
                      </option>
                    ))}
                  </optgroup>
                </select>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".mid,.midi,audio/midi,audio/x-midi"
                  className="sr-only"
                  aria-label="Seleziona file MIDI"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      onImportMidi(file);
                      e.target.value = '';
                    }
                  }}
                />
                <button
                  type="button"
                  disabled={isLoadingPiece}
                  onClick={() => fileInputRef.current?.click()}
                  aria-label="Importa file MIDI"
                  className="flex items-center gap-1.5 px-2.5 py-2 text-xs font-medium rounded-md border border-[#d4a853]/30 text-[#e6d8c3] hover:bg-white/8 hover:border-[#d4a853]/65 transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Upload className="w-3.5 h-3.5 text-[#d4a853]" aria-hidden="true" />
                  MIDI
                </button>
              </div>

              {/* Navigation Tabs */}
              <div className="flex items-center gap-1 p-1 bg-[#1b1511] rounded-lg">
                {tabButton('direzione', 'Direzione', Music)}
                {tabButton('mixer', 'Mixer', Sliders)}
                {tabButton('vista', 'Vista & Gesti', Camera)}
              </div>
            </div>

            {isLoadingPiece && (
              <div className="pt-2 flex flex-col gap-1">
                <div className="flex items-center justify-between text-[11px] text-[#e6c274]">
                  <span className="truncate">{loadingMessage || 'Caricamento brano e suoni orchestra...'}</span>
                  <span className="font-num ml-2 shrink-0">{Math.round(Math.min(1, Math.max(0, loadingProgress)) * 100)}%</span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-[#241c16] overflow-hidden">
                  <div
                    className="h-full bg-[#d4a853] transition-all duration-150"
                    style={{ width: `${Math.round(Math.min(1, Math.max(0.04, loadingProgress)) * 100)}%` }}
                  />
                </div>
              </div>
            )}

            {!isLoadingPiece && pieceNotice && !midiError && (
              <div className="pt-2 text-[11px] text-[#d9c496]">{pieceNotice}</div>
            )}

            {midiError && (
              <div className="pt-2 text-[11px] text-[#e69a8a]">{midiError}</div>
            )}

            {/* Row 2: Active Tab Content */}
            {activeTab === 'direzione' && (
              <div className="pt-3 flex flex-col gap-3">
                {/* Timeline bar + measure scrub */}
                <div className="flex items-center gap-3">
                  <span className="text-[11px] text-[#b9ab97] whitespace-nowrap shrink-0">
                    Timeline
                  </span>
                  <input
                    type="range"
                    aria-label="Posizione nella partitura"
                    min={1}
                    max={totalMeasures}
                    step={1}
                    value={currentMeasure}
                    onChange={(e) => onSeekMeasure(Number(e.target.value))}
                    className="brass-slider flex-1"
                  />
                  <span className="font-num text-xs text-[#e6c274] w-[62px] text-right shrink-0">
                    M.{currentMeasure}/{totalMeasures}
                  </span>
                </div>

                {/* Tempo (BPM), Metronome, Dynamic Marks & Crescendo/Diminuendo */}
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-2.5">
                    <label htmlFor="bpm-slider" className="text-xs text-[#c7b8a0] flex items-center gap-1 whitespace-nowrap">
                      <Clock className="w-3.5 h-3.5 text-[#d4a853]" aria-hidden="true" />
                      Tempo
                    </label>
                    <input
                      id="bpm-slider"
                      type="range"
                      min={48}
                      max={184}
                      value={bpm}
                      onChange={(e) => setBpm(Number(e.target.value))}
                      className="brass-slider w-28"
                    />
                    <span className="font-num text-xs text-[#f5efe6] w-14">{bpm} BPM</span>

                    <button
                      type="button"
                      onClick={toggleMetronome}
                      aria-pressed={metronomeEnabled}
                      className={`px-2.5 py-1 text-xs rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                        metronomeEnabled
                          ? 'bg-[#d4a853]/22 border-[#d4a853] text-[#f5efe6]'
                          : 'border-[#d4a853]/25 text-[#b9ab97] hover:text-[#f5efe6]'
                      }`}
                    >
                      Metronomo {metronomeEnabled ? 'ON' : 'OFF'}
                    </button>
                  </div>

                  {/* Dynamics pp .. ff + Crescendo / Diminuendo */}
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-xs text-[#c7b8a0] mr-1 whitespace-nowrap">Dinamica</span>
                    {DYNAMIC_ORDER.map((mark) => (
                      <button
                        key={mark}
                        type="button"
                        onClick={() => setDynamicMark(mark)}
                        aria-label={`Dinamica ${mark}`}
                        aria-pressed={dynamicMark === mark}
                        className={`w-8 py-1 text-sm font-display italic rounded transition-colors cursor-pointer ${
                          dynamicMark === mark
                            ? 'bg-[#d4a853] text-[#14100c] font-semibold'
                            : 'bg-[#1c1612] text-[#cfc4b2] hover:bg-white/10'
                        }`}
                      >
                        {mark}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setDynamicRamp(dynamicRamp === 'crescendo' ? 'none' : 'crescendo')}
                      aria-pressed={dynamicRamp === 'crescendo'}
                      className={`ml-1.5 px-2.5 py-1 text-xs rounded border transition-colors cursor-pointer whitespace-nowrap ${
                        dynamicRamp === 'crescendo'
                          ? 'bg-[#d4a853]/28 border-[#d4a853] text-[#f5efe6]'
                          : 'border-[#d4a853]/25 text-[#c7b8a0] hover:text-[#f5efe6]'
                      }`}
                    >
                      Cresc.
                    </button>
                    <button
                      type="button"
                      onClick={() => setDynamicRamp(dynamicRamp === 'diminuendo' ? 'none' : 'diminuendo')}
                      aria-pressed={dynamicRamp === 'diminuendo'}
                      className={`px-2.5 py-1 text-xs rounded border transition-colors cursor-pointer whitespace-nowrap ${
                        dynamicRamp === 'diminuendo'
                          ? 'bg-[#d4a853]/28 border-[#d4a853] text-[#f5efe6]'
                          : 'border-[#d4a853]/25 text-[#c7b8a0] hover:text-[#f5efe6]'
                      }`}
                    >
                      Dim.
                    </button>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'mixer' && (
              <div className="pt-3 flex flex-col gap-2.5">
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
                  {/* Master fader */}
                  <div className="bg-[#1b1511] border border-[#d4a853]/24 rounded-lg px-2.5 py-2 flex flex-col gap-1">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-[#e6c274]">Master</span>
                      <span className="font-num text-[11px] text-[#d6cbb9]">
                        {Math.round(masterVolume * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      aria-label="Volume master"
                      min={0}
                      max={100}
                      value={Math.round(masterVolume * 100)}
                      onChange={(e) => setMasterVolume(Number(e.target.value) / 100)}
                      className="brass-slider w-full"
                    />
                  </div>

                  {/* Per-section faders with Mute & Cue attack */}
                  {SECTION_LIST.map((sec) => {
                    const muted = sectionMuted[sec];
                    const vol = sectionVolumes[sec];
                    const isCued = cuedSection === sec;
                    return (
                      <div
                        key={sec}
                        className={`bg-[#1b1511] border rounded-lg px-2.5 py-2 flex flex-col gap-1 transition-colors ${
                          isCued ? 'border-[#e6c274]' : 'border-[#d4a853]/16'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[11px] font-medium text-[#f5efe6] truncate">
                            {FAMILY_LABELS[sec]}
                          </span>
                          <button
                            type="button"
                            onClick={() => toggleSectionMute(sec)}
                            aria-label={muted ? `Attiva ${FAMILY_LABELS[sec]}` : `Silenzia ${FAMILY_LABELS[sec]}`}
                            className="text-[#c7b8a0] hover:text-[#f5efe6] cursor-pointer shrink-0"
                          >
                            {muted ? <VolumeX className="w-3.5 h-3.5 text-[#c77464]" /> : <Volume2 className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                        <input
                          type="range"
                          aria-label={`Volume ${FAMILY_LABELS[sec]}`}
                          min={0}
                          max={100}
                          value={Math.round(vol * 100)}
                          onChange={(e) => setSectionVolume(sec, Number(e.target.value) / 100)}
                          className="brass-slider w-full"
                        />
                        <button
                          type="button"
                          onClick={() => onCueSection(sec)}
                          className={`text-[10px] py-0.5 rounded border transition-colors cursor-pointer whitespace-nowrap ${
                            isCued
                              ? 'bg-[#d4a853] text-[#14100c] border-[#d4a853] font-semibold'
                              : 'border-[#d4a853]/25 text-[#c7b8a0] hover:text-[#f5efe6]'
                          }`}
                        >
                          <Sparkles className="w-2.5 h-2.5 inline mr-1" aria-hidden="true" />
                          Attacco
                        </button>
                      </div>
                    );
                  })}
                </div>

                {/* Real GitHub orchestral sample libraries selector */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-[#d4a853]/14">
                  <div className="flex items-center gap-2 flex-wrap">
                    <label htmlFor="audio-lib-select" className="text-[11px] text-[#c7b8a0] whitespace-nowrap">
                      Suoni orchestra:
                    </label>
                    <select
                      id="audio-lib-select"
                      value={audioLibraryMode}
                      onChange={(e) => onSetAudioLibrary(e.target.value as AudioLibraryMode)}
                      className="bg-[#1b1511] border border-[#d4a853]/28 rounded-md px-2.5 py-1 text-xs text-[#f5efe6] focus:outline-none focus:border-[#d4a853] cursor-pointer"
                    >
                      <option value="hybrid" className="bg-[#1b1511]">
                        Ibrida reale (Tone.js + FluidR3 GM)
                      </option>
                      <option value="fluidr3" className="bg-[#1b1511]">
                        FluidR3 GM (midi-js-soundfonts)
                      </option>
                      <option value="tonejs" className="bg-[#1b1511]">
                        Tone.js Instruments (campioni reali)
                      </option>
                      <option value="synth" className="bg-[#1b1511]">
                        Sintesi locale leggera
                      </option>
                    </select>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'vista' && (
              <div className="pt-3 flex flex-col gap-2.5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  {/* Camera modes */}
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-xs text-[#c7b8a0] mr-1">Visuale</span>
                    {(
                      [
                        { id: 'director', label: 'Direttore' },
                        { id: 'cinematic', label: 'Cinematica' },
                        { id: 'instrument', label: 'Strumenti' },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setCameraMode(m.id)}
                        aria-pressed={cameraMode === m.id}
                        className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                          cameraMode === m.id
                            ? 'bg-[#d4a853] text-[#14100c] border-[#d4a853]'
                            : 'bg-[#1b1511] text-[#d6cbb9] border-[#d4a853]/22 hover:border-[#d4a853]/55'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>

                  {/* Conducting Gestures */}
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-xs text-[#c7b8a0] mr-1">Direzione gestuale</span>
                    <button
                      type="button"
                      onClick={() => setGestureMode(gestureMode === 'mouse' ? 'off' : 'mouse')}
                      aria-pressed={gestureMode === 'mouse'}
                      className={`flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                        gestureMode === 'mouse'
                          ? 'bg-[#d4a853] text-[#14100c] border-[#d4a853] font-medium'
                          : 'bg-[#1b1511] text-[#d6cbb9] border-[#d4a853]/22 hover:border-[#d4a853]/55'
                      }`}
                    >
                      <Hand className="w-3.5 h-3.5" aria-hidden="true" />
                      Gesti Mouse
                    </button>
                    <button
                      type="button"
                      onClick={onToggleWebcam}
                      aria-pressed={gestureMode === 'webcam'}
                      className={`flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                        gestureMode === 'webcam'
                          ? 'bg-[#d4a853] text-[#14100c] border-[#d4a853] font-medium'
                          : 'bg-[#1b1511] text-[#d6cbb9] border-[#d4a853]/22 hover:border-[#d4a853]/55'
                      }`}
                    >
                      <Webcam className="w-3.5 h-3.5" aria-hidden="true" />
                      Webcam
                    </button>
                  </div>
                </div>

                {/* Instrument section close-up selector */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs text-[#b9ab97] mr-1 whitespace-nowrap">Avvicinati a:</span>
                  {FOCUS_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setFocusSection(opt.id)}
                      className={`px-2.5 py-1 text-xs rounded transition-colors cursor-pointer whitespace-nowrap ${
                        cameraMode === 'instrument' && focusSection === opt.id
                          ? 'bg-[#d4a853]/28 text-[#f5efe6] border border-[#d4a853]'
                          : 'bg-[#1b1511] text-[#c7b8a0] border border-transparent hover:text-[#f5efe6]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                  {webcamError && (
                    <span className="ml-auto text-[11px] text-[#e69a8a]">{webcamError}</span>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </>
  );
}
