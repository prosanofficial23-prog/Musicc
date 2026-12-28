import React, {useEffect, useRef} from 'react';
import type {VisualizerMode} from '../types';
import {hexToRgba} from '../lib/format';

interface AudioVisualizerProps {
  analyser: AnalyserNode | null;
  isPlaying: boolean;
  mode: VisualizerMode;
  accentColor: string;
  className?: string;
}

export const AudioVisualizer: React.FC<AudioVisualizerProps> = ({
  analyser,
  isPlaying,
  mode,
  accentColor,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const freqData = new Uint8Array(analyser ? analyser.frequencyBinCount : 128);
    const timeData = new Uint8Array(analyser ? analyser.fftSize : 256);

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const draw = () => {
      const rect = canvas.getBoundingClientRect();
      const w = rect.width;
      const h = rect.height;
      ctx.clearRect(0, 0, w, h);

      if (analyser && isPlaying) {
        analyser.getByteFrequencyData(freqData);
        analyser.getByteTimeDomainData(timeData);
      } else {
        // Decay gracefully toward flat resting line
        for (let i = 0; i < freqData.length; i++) {
          freqData[i] = Math.max(2, Math.floor(freqData[i] * 0.88));
        }
        for (let i = 0; i < timeData.length; i++) {
          timeData[i] = 128;
        }
      }

      if (mode === 'bars') {
        const barCount = Math.min(44, Math.max(20, Math.floor(w / 10)));
        const gap = 4;
        const barW = Math.max(2, (w - gap * (barCount - 1)) / barCount);

        for (let i = 0; i < barCount; i++) {
          const dataIdx = Math.floor((i / barCount) * (freqData.length * 0.72));
          const v = freqData[dataIdx] / 255;
          const barH = Math.max(4, v * (h * 0.86));
          const x = i * (barW + gap);
          const y = h - barH;

          const grad = ctx.createLinearGradient(0, y, 0, h);
          grad.addColorStop(0, accentColor);
          grad.addColorStop(1, hexToRgba(accentColor, 0.25));
          ctx.fillStyle = grad;

          ctx.beginPath();
          const r = Math.min(barW / 2, 4);
          ctx.roundRect(x, y, barW, barH, [r, r, 0, 0]);
          ctx.fill();
        }
      } else if (mode === 'waveform') {
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = accentColor;
        ctx.beginPath();
        const sliceW = w / (timeData.length - 1);
        for (let i = 0; i < timeData.length; i++) {
          const v = (timeData[i] - 128) / 128;
          const x = i * sliceW;
          const y = h / 2 + v * (h * 0.42);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();

        // Soft mirrored fill glow
        ctx.lineTo(w, h / 2);
        ctx.lineTo(0, h / 2);
        ctx.closePath();
        ctx.fillStyle = hexToRgba(accentColor, 0.14);
        ctx.fill();
      } else {
        // Circular radial visualizer
        const cx = w / 2;
        const cy = h / 2;
        const baseR = Math.min(w, h) * 0.27;
        const rays = 64;

        ctx.strokeStyle = hexToRgba(accentColor, 0.22);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(cx, cy, baseR, 0, Math.PI * 2);
        ctx.stroke();

        for (let i = 0; i < rays; i++) {
          const angle = (i / rays) * Math.PI * 2 - Math.PI / 2;
          const dataIdx = Math.floor((i / rays) * (freqData.length * 0.65));
          const mag = (freqData[dataIdx] / 255) * (Math.min(w, h) * 0.2);
          const x1 = cx + Math.cos(angle) * (baseR + 4);
          const y1 = cy + Math.sin(angle) * (baseR + 4);
          const x2 = cx + Math.cos(angle) * (baseR + 8 + mag);
          const y2 = cy + Math.sin(angle) * (baseR + 8 + mag);

          ctx.strokeStyle = i % 2 === 0 ? accentColor : hexToRgba(accentColor, 0.65);
          ctx.lineWidth = 2.5;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        }
      }

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [analyser, isPlaying, mode, accentColor]);

  return (
    <canvas
      ref={canvasRef}
      aria-label="Live audio spectrum visualizer"
      className={`w-full h-full block ${className}`}
    />
  );
};
