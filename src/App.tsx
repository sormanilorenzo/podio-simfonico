import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SceneViewport } from './components/SceneViewport';
import { ControlDock } from './components/UI/ControlDock';
import { MusicEngine } from './music/MusicEngine';
import { parseMidiFileToScoreAsync } from './music/midiImporter';
import type { AudioLibraryMode } from './audio/RealSampleLibrary';
import { GestureController } from './controls/GestureRecognition';
import { useOrchestraStore } from './store/orchestraStore';
import { createInitialLiveBus, type SectionFamily } from './types/orchestra';

export default function App() {
  const bus = useMemo(() => createInitialLiveBus(), []);
  const musicRef = useRef<MusicEngine | null>(null);
  const gestureRef = useRef<GestureController | null>(null);
  const [webcamError, setWebcamError] = useState<string | null>(null);
  const [midiError, setMidiError] = useState<string | null>(null);

  const status = useOrchestraStore((s) => s.status);

  useEffect(() => {
    document.body.dataset.state = status;
  }, [status]);

  useEffect(() => {
    const engine = new MusicEngine(bus);
    const gestures = new GestureController();
    musicRef.current = engine;
    gestureRef.current = gestures;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      if (e.key === 'h' || e.key === 'H') {
        const s = useOrchestraStore.getState();
        s.setHudCollapsed(!s.hudCollapsed);
      } else if (e.code === 'Space') {
        e.preventDefault();
        const s = useOrchestraStore.getState();
        if (s.isLoadingPiece) return;
        if (s.status === 'playing') engine.pause();
        else engine.play();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      gestures.stopWebcam(bus);
      engine.dispose();
    };
  }, [bus]);

  const gestureCallbacks = useMemo(
    () => ({
      onDownbeat: (strength: number) => {
        musicRef.current?.triggerDownbeatAccent(strength);
      },
      onStop: () => {
        musicRef.current?.stop();
      },
      onCue: (section: SectionFamily) => {
        musicRef.current?.cueSection(section);
      },
      onDynamicSuggest: (dyn: 'pp' | 'p' | 'mp' | 'mf' | 'f' | 'ff') => {
        useOrchestraStore.getState().setDynamicMark(dyn);
      },
      onFeedback: (label: string) => {
        useOrchestraStore.getState().setGestureFeedback(label);
      },
    }),
    [],
  );

  const handlePlay = useCallback(() => musicRef.current?.play(), []);
  const handlePause = useCallback(() => musicRef.current?.pause(), []);
  const handleStop = useCallback(() => musicRef.current?.stop(), []);
  const handleSelectPiece = useCallback((id: string) => musicRef.current?.loadPiece(id), []);
  const handleSeekMeasure = useCallback((m: number) => musicRef.current?.seekToMeasure(m), []);
  const handleCueSection = useCallback((sec: SectionFamily) => musicRef.current?.cueSection(sec), []);

  const handleImportMidi = useCallback(async (file: File) => {
    setMidiError(null);
    const store = useOrchestraStore.getState();
    musicRef.current?.stop();
    store.setPieceNotice(null);
    store.setPieceLoading(true, 0.04, 'Apertura file MIDI...');
    try {
      const buffer = await file.arrayBuffer();
      const piece = await parseMidiFileToScoreAsync(buffer, file.name, (frac, msg) => {
        useOrchestraStore.getState().setPieceLoading(true, frac * 0.45, msg);
      });
      await musicRef.current?.loadCustomPiece(piece);
    } catch (err) {
      useOrchestraStore.getState().setPieceLoading(false, 0, '');
      setMidiError(
        err instanceof Error ? err.message : 'Impossibile leggere il file MIDI.',
      );
    }
  }, []);

  const handleSetAudioLibrary = useCallback((mode: AudioLibraryMode) => {
    musicRef.current?.setAudioLibraryMode(mode);
  }, []);

  const handlePointerGesture = useCallback(
    (x: number, y: number) => {
      gestureRef.current?.pushPoint(x, y, bus, gestureCallbacks);
    },
    [bus, gestureCallbacks],
  );

  const handleGestureEnd = useCallback(() => {
    gestureRef.current?.reset(bus);
  }, [bus]);

  const handleToggleWebcam = useCallback(async () => {
    const store = useOrchestraStore.getState();
    setWebcamError(null);
    if (store.gestureMode === 'webcam') {
      gestureRef.current?.stopWebcam(bus);
      store.setGestureMode('off');
      store.setGestureFeedback('');
      return;
    }
    const res = await gestureRef.current?.startWebcam(bus, gestureCallbacks);
    if (res?.ok) {
      store.setGestureMode('webcam');
    } else {
      store.setGestureMode('mouse');
      setWebcamError(res?.error ?? 'Webcam non disponibile.');
    }
  }, [bus, gestureCallbacks]);

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#0d0a08]">
      <SceneViewport
        bus={bus}
        onPointerGesture={handlePointerGesture}
        onGestureEnd={handleGestureEnd}
      />
      <ControlDock
        onPlay={handlePlay}
        onPause={handlePause}
        onStop={handleStop}
        onSelectPiece={handleSelectPiece}
        onImportMidi={handleImportMidi}
        onSetAudioLibrary={handleSetAudioLibrary}
        onSeekMeasure={handleSeekMeasure}
        onCueSection={handleCueSection}
        onToggleWebcam={handleToggleWebcam}
        webcamError={webcamError}
        midiError={midiError}
      />
    </main>
  );
}
