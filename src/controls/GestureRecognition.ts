import { classifyGesture, type GestureSample } from './gestureMath';
import type { LivePerformanceBus, SectionFamily } from '../types/orchestra';

export interface GestureCallbacks {
  onDownbeat: (strength: number) => void;
  onStop: () => void;
  onCue: (section: SectionFamily) => void;
  onDynamicSuggest: (dynamic: 'pp' | 'p' | 'mp' | 'mf' | 'f' | 'ff') => void;
  onFeedback: (label: string) => void;
}

/**
 * Supports mouse-based baton gesture tracking AND optional webcam motion-centroid tracking
 * with graceful fallback if the camera is unavailable or denied.
 */
export class GestureController {
  private samples: GestureSample[] = [];
  private lastCommandMs = 0;
  private video: HTMLVideoElement | null = null;
  private offCanvas: HTMLCanvasElement | null = null;
  private offCtx: CanvasRenderingContext2D | null = null;
  private prevFrame: Uint8ClampedArray | null = null;
  private stream: MediaStream | null = null;
  private rafId = 0;
  private activeWebcam = false;

  public pushPoint(
    x: number,
    y: number,
    bus: LivePerformanceBus,
    callbacks: GestureCallbacks,
  ) {
    const now = performance.now();
    const cx = Math.max(-1, Math.min(1, x));
    const cy = Math.max(-1, Math.min(1, y));

    bus.conductorHandX = cx;
    bus.conductorHandY = cy;
    bus.conductorUsingGesture = true;

    this.samples.push({ x: cx, y: cy, t: now });
    while (this.samples.length > 0 && now - this.samples[0].t > 750) {
      this.samples.shift();
    }

    const result = classifyGesture(this.samples, now, this.lastCommandMs);
    bus.gestureAmplitude = result.amplitude;
    bus.gestureLabel = result.label;
    callbacks.onFeedback(result.label);

    if (result.command.type === 'downbeat') {
      this.lastCommandMs = now;
      callbacks.onDownbeat(result.command.strength);
    } else if (result.command.type === 'stop') {
      this.lastCommandMs = now;
      callbacks.onStop();
    } else if (result.command.type === 'cue') {
      this.lastCommandMs = now;
      callbacks.onCue(result.command.section);
    } else if (result.command.type === 'preparation') {
      this.lastCommandMs = now;
      callbacks.onDynamicSuggest(result.suggestedDynamic);
    }
  }

  public async startWebcam(
    bus: LivePerformanceBus,
    callbacks: GestureCallbacks,
  ): Promise<{ ok: boolean; error?: string }> {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      return { ok: false, error: 'Webcam non disponibile in questo browser. Usa i gesti con il mouse.' };
    }
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 160, height: 120, facingMode: 'user' },
        audio: false,
      });
      this.video = document.createElement('video');
      this.video.srcObject = this.stream;
      this.video.muted = true;
      this.video.playsInline = true;
      await this.video.play();

      this.offCanvas = document.createElement('canvas');
      this.offCanvas.width = 80;
      this.offCanvas.height = 60;
      this.offCtx = this.offCanvas.getContext('2d', { willReadFrequently: true });
      this.prevFrame = null;
      this.activeWebcam = true;

      const loop = () => {
        if (!this.activeWebcam || !this.video || !this.offCtx) return;
        this.offCtx.drawImage(this.video, 0, 0, 80, 60);
        const frame = this.offCtx.getImageData(0, 0, 80, 60).data;

        if (this.prevFrame) {
          let sumX = 0;
          let sumY = 0;
          let totalW = 0;
          for (let y = 0; y < 60; y++) {
            for (let x = 0; x < 80; x++) {
              const i = (y * 80 + x) * 4;
              const diff =
                Math.abs(frame[i] - this.prevFrame[i]) +
                Math.abs(frame[i + 1] - this.prevFrame[i + 1]) +
                Math.abs(frame[i + 2] - this.prevFrame[i + 2]);
              if (diff > 58) {
                sumX += (79 - x) * diff; // mirrored X feels natural
                sumY += (59 - y) * diff;
                totalW += diff;
              }
            }
          }
          if (totalW > 22000) {
            const nx = (sumX / totalW / 79) * 2 - 1;
            const ny = (sumY / totalW / 59) * 2 - 1;
            this.pushPoint(nx, ny, bus, callbacks);
          }
        }

        this.prevFrame = new Uint8ClampedArray(frame);
        this.rafId = requestAnimationFrame(loop);
      };
      this.rafId = requestAnimationFrame(loop);
      return { ok: true };
    } catch {
      return {
        ok: false,
        error: 'Permesso webcam negato o dispositivo assente. Passato ai controlli manuali/mouse.',
      };
    }
  }

  public stopWebcam(bus: LivePerformanceBus) {
    this.activeWebcam = false;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    this.video = null;
    this.offCanvas = null;
    this.offCtx = null;
    this.prevFrame = null;
    bus.conductorUsingGesture = false;
  }

  public reset(bus: LivePerformanceBus) {
    this.samples.length = 0;
    bus.conductorUsingGesture = false;
    bus.gestureLabel = '';
  }
}
