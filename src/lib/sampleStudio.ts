import type {Track} from '../types';
import {generateId} from './format';

/**
 * Generates genuine stereo PCM WAV audio files client-side via Offline-ready math
 * so users who don't have local MP3 files on hand can test real Web Audio playback,
 * the 5-band Equalizer, Bass Boost, Audio Visualizer, Queue, and LRC Lyrics immediately.
 */

interface SynthSpec {
  title: string;
  artist: string;
  album: string;
  durationSec: number;
  bpm: number;
  chordProg: number[][]; // Hz
  bassRoots: number[]; // Hz
  accentHex: string;
  bgDarkHex: string;
  lyrics: string;
}

const SYNTH_TRACKS: SynthSpec[] = [
  {
    title: 'Obsidian Horizon',
    artist: 'Aura Studio Reference',
    album: 'Acoustic Calibration Vol. 1',
    durationSec: 28,
    bpm: 92,
    chordProg: [
      [220, 261.63, 329.63, 392], // Am7
      [174.61, 220, 261.63, 329.63], // Fmaj7
      [196, 246.94, 293.66, 392], // G
      [164.81, 196, 246.94, 329.63], // Em7
    ],
    bassRoots: [55, 43.65, 49, 41.2],
    accentHex: '#10b981',
    bgDarkHex: '#0b1915',
    lyrics: `[00:00.00]Low-end sub calibration — 55 Hz fundamental
[00:05.20]Warm harmonic pad entering across stereo field
[00:10.40]Midrange clarity check between 230 Hz and 3.6 kHz
[00:15.60]High shelf shimmer rising gently above 8 kHz
[00:20.80]Adjust the 5-band equalizer to shape the room
[00:25.00]Gentle analog decay tail`,
  },
  {
    title: 'Velvet Analog',
    artist: 'Aura Studio Reference',
    album: 'Acoustic Calibration Vol. 1',
    durationSec: 26,
    bpm: 112,
    chordProg: [
      [261.63, 329.63, 392, 493.88], // Cmaj7
      [220, 261.63, 329.63, 392], // Am7
      [293.66, 349.23, 440, 523.25], // Dm7
      [196, 246.94, 293.66, 349.23], // G7
    ],
    bassRoots: [65.41, 55, 73.42, 49],
    accentHex: '#3b82f6',
    bgDarkHex: '#0b1224',
    lyrics: `[00:00.00]Rhythmic pulse locked to 112 beats per minute
[00:04.50]Tight kick transient ideal for Bass Boost testing
[00:09.00]Arpeggiated voices panning softly left to right
[00:13.50]Toggle the Spatial Virtualizer for wider depth
[00:18.00]Switch visualizer modes: Bars, Waveform, Circular
[00:22.50]Resolving on the dominant seventh chord`,
  },
  {
    title: 'Glass Corridor',
    artist: 'Aura Studio Reference',
    album: 'Late Night Textures',
    durationSec: 30,
    bpm: 78,
    chordProg: [
      [196, 233.08, 293.66, 349.23], // Gm7
      [155.56, 196, 233.08, 293.66], // Ebmaj7
      [130.81, 155.56, 196, 233.08], // Cm7
      [146.83, 185, 220, 261.63], // D7
    ],
    bassRoots: [49, 38.89, 32.7, 36.71],
    accentHex: '#f97316',
    bgDarkHex: '#1c1109',
    lyrics: `[00:00.00]Sparse ambient chords at 78 BPM
[00:06.00]Deep sub-bass foundation below 60 Hz
[00:12.00]Delicate glass bell overtones in upper register
[00:18.00]Try the Classical or Acoustic EQ presets here
[00:24.00]Fading smoothly into silence`,
  },
];

function createCoverDataUrl(title: string, subtitle: string, accent: string, bg: string): string {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const grad = ctx.createLinearGradient(0, 0, 512, 512);
  grad.addColorStop(0, bg);
  grad.addColorStop(1, '#050507');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Concentric minimalist acoustic rings
  ctx.strokeStyle = accent;
  for (let i = 0; i < 6; i++) {
    ctx.globalAlpha = 0.08 + i * 0.04;
    ctx.lineWidth = i === 5 ? 3 : 1.5;
    ctx.beginPath();
    ctx.arc(256, 230, 54 + i * 32, Math.PI * 0.15, Math.PI * 1.45);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Soft radial glow behind center
  const glow = ctx.createRadialGradient(256, 230, 10, 256, 230, 190);
  glow.addColorStop(0, `${accent}44`);
  glow.addColorStop(1, 'transparent');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 512, 512);

  ctx.fillStyle = '#f8fafc';
  ctx.font = '600 32px Outfit, system-ui, sans-serif';
  ctx.fillText(title, 44, 420);

  ctx.fillStyle = 'rgba(248, 250, 252, 0.62)';
  ctx.font = '400 18px "DM Sans", system-ui, sans-serif';
  ctx.fillText(subtitle, 44, 454);

  return canvas.toDataURL('image/png');
}

function encodeStereoWav(left: Float32Array, right: Float32Array, sampleRate: number): Blob {
  const numSamples = left.length;
  const numChannels = 2;
  const bitsPerSample = 16;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const byteRate = sampleRate * blockAlign;
  const dataSize = numSamples * blockAlign;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  let pos = 44;
  for (let i = 0; i < numSamples; i++) {
    const l = Math.max(-1, Math.min(1, left[i]));
    const r = Math.max(-1, Math.min(1, right[i]));
    view.setInt16(pos, l < 0 ? l * 0x8000 : l * 0x7fff, true);
    view.setInt16(pos + 2, r < 0 ? r * 0x8000 : r * 0x7fff, true);
    pos += 4;
  }

  return new Blob([buffer], {type: 'audio/wav'});
}

function renderSynthTrack(spec: SynthSpec): Blob {
  const sampleRate = 44100;
  const numSamples = Math.floor(spec.durationSec * sampleRate);
  const left = new Float32Array(numSamples);
  const right = new Float32Array(numSamples);
  const beatDur = 60 / spec.bpm;
  const barDur = beatDur * 4;
  const numChords = spec.chordProg.length;

  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const chordIdx = Math.floor(t / barDur) % numChords;
    const chord = spec.chordProg[chordIdx];
    const barPos = (t % barDur) / barDur;
    const beatPos = (t % beatDur) / beatDur;

    // Master fade in/out
    const fadeIn = Math.min(1, t / 0.6);
    const fadeOut = Math.min(1, (spec.durationSec - t) / 1.8);
    const masterEnv = fadeIn * fadeOut;

    // Smooth analog pad with gentle stereo detune
    let padL = 0;
    let padR = 0;
    const padEnv = Math.sin(Math.min(1, barPos) * Math.PI) * 0.45 + 0.55;
    for (let c = 0; c < chord.length; c++) {
      const f = chord[c];
      const detune = (c % 2 === 0 ? 1 : -1) * 0.0025;
      const wL = Math.sin(2 * Math.PI * f * (1 + detune) * t) + 0.18 * Math.sin(4 * Math.PI * f * t);
      const wR = Math.sin(2 * Math.PI * f * (1 - detune) * t) + 0.18 * Math.sin(4 * Math.PI * f * t);
      padL += wL * (0.09 / chord.length * 4);
      padR += wR * (0.09 / chord.length * 4);
    }

    // Soft bass pulse
    const root = spec.bassRoots[chordIdx];
    const bassEnv = Math.exp(-beatPos * 2.4) * 0.65 + 0.35;
    const bass =
      (Math.sin(2 * Math.PI * root * t) + 0.3 * Math.sin(4 * Math.PI * root * t)) * 0.24 * bassEnv;

    // Gentle melodic arpeggio bell
    const arpStep = Math.floor((t / (beatDur * 0.5)));
    const arpNote = chord[arpStep % chord.length] * 2;
    const arpPos = (t % (beatDur * 0.5)) / (beatDur * 0.5);
    const arpEnv = Math.exp(-arpPos * 5.2);
    const pan = 0.5 + 0.35 * Math.sin(arpStep * 1.1);
    const arp = Math.sin(2 * Math.PI * arpNote * t) * 0.12 * arpEnv;

    // Warm kick drum transient on beats 0 & 2
    const beatIndex = Math.floor(t / beatDur) % 4;
    let kick = 0;
    if (beatIndex === 0 || beatIndex === 2) {
      const kt = t % beatDur;
      if (kt < 0.22) {
        const pitch = 52 + 120 * Math.exp(-kt * 28);
        kick = Math.sin(2 * Math.PI * pitch * kt) * Math.exp(-kt * 16) * 0.34;
      }
    }

    // Soft stereo hi-hat brush on off-beats
    let hatL = 0;
    let hatR = 0;
    const subT = t % (beatDur * 0.5);
    if (subT < 0.045) {
      const noise = Math.sin(i * 12.9898) * 43758.5453;
      const n = (noise - Math.floor(noise)) * 2 - 1;
      const hEnv = Math.exp(-subT * 75) * 0.032;
      hatL = n * hEnv * (arpStep % 2 === 0 ? 1 : 0.6);
      hatR = n * hEnv * (arpStep % 2 === 0 ? 0.6 : 1);
    }

    left[i] = Math.tanh((padL * padEnv + bass + arp * (1 - pan) + kick + hatL) * masterEnv * 1.15);
    right[i] = Math.tanh((padR * padEnv + bass + arp * pan + kick + hatR) * masterEnv * 1.15);
  }

  return encodeStereoWav(left, right, sampleRate);
}

export async function generateReferenceTracks(): Promise<Array<{track: Track; blob: Blob}>> {
  const results: Array<{track: Track; blob: Blob}> = [];
  for (let idx = 0; idx < SYNTH_TRACKS.length; idx++) {
    const spec = SYNTH_TRACKS[idx];
    const blob = renderSynthTrack(spec);
    const artworkDataUrl = createCoverDataUrl(spec.title, spec.album, spec.accentHex, spec.bgDarkHex);
    const fileName = `${spec.title.toLowerCase().replace(/\s+/g, '-')}.wav`;
    results.push({
      blob,
      track: {
        id: generateId('ref'),
        title: spec.title,
        artist: spec.artist,
        album: spec.album,
        duration: spec.durationSec,
        fileName,
        fileSize: blob.size,
        mimeType: 'audio/wav',
        folder: 'Reference Audio',
        source: 'generated',
        artworkDataUrl,
        embeddedLyrics: spec.lyrics,
        dateAdded: Date.now() - idx * 1000,
        playCount: 0,
        isFavourite: idx === 0,
        sampleRate: 44100,
      },
    });
  }
  return results;
}
