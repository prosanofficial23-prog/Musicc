import {useCallback, useEffect, useRef, useState} from 'react';
import {EQ_FREQUENCIES} from '../constants';
import {getAudioBlob, KV_KEYS, setKv} from '../lib/db';
import type {EqualizerSettings, PlaybackPreferences, Track} from '../types';

interface UseAudioEngineOptions {
  tracks: Track[];
  eqSettings: EqualizerSettings;
  prefs: PlaybackPreferences;
  onTrackPlayed: (trackId: string) => void;
  onUpdatePrefs: (patch: Partial<PlaybackPreferences>) => void;
  onError: (msg: string) => void;
}

export function useAudioEngine({
  tracks,
  eqSettings,
  prefs,
  onTrackPlayed,
  onUpdatePrefs,
  onError,
}: UseAudioEngineOptions) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const sourceNodeRef = useRef<MediaElementAudioSourceNode | null>(null);
  const eqNodesRef = useRef<BiquadFilterNode[]>([]);
  const bassNodeRef = useRef<BiquadFilterNode | null>(null);
  const dryGainRef = useRef<GainNode | null>(null);
  const wetGainRef = useRef<GainNode | null>(null);
  const delayRef = useRef<DelayNode | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const currentObjectUrlRef = useRef<string | null>(null);
  const lastSavedPosRef = useRef<number>(0);

  const [currentTrackId, setCurrentTrackId] = useState<string | null>(null);
  const [queueIds, setQueueIds] = useState<string[]>([]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isBuffering, setIsBuffering] = useState(false);
  const [audioEngineReady, setAudioEngineReady] = useState(false);

  const tracksById = useRef<Map<string, Track>>(new Map());
  useEffect(() => {
    const map = new Map<string, Track>();
    for (const t of tracks) map.set(t.id, t);
    tracksById.current = map;
  }, [tracks]);

  const prefsRef = useRef(prefs);
  useEffect(() => {
    prefsRef.current = prefs;
  }, [prefs]);

  const queueRef = useRef(queueIds);
  useEffect(() => {
    queueRef.current = queueIds;
  }, [queueIds]);

  const currentIdRef = useRef(currentTrackId);
  useEffect(() => {
    currentIdRef.current = currentTrackId;
  }, [currentTrackId]);

  const currentTrack = currentTrackId ? tracks.find((t) => t.id === currentTrackId) ?? null : null;

  // Initialize HTMLAudioElement once
  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'auto';
    audio.crossOrigin = 'anonymous';
    audioRef.current = audio;

    return () => {
      audio.pause();
      audio.src = '';
      if (currentObjectUrlRef.current) {
        URL.revokeObjectURL(currentObjectUrlRef.current);
        currentObjectUrlRef.current = null;
      }
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
    };
  }, []);

  // Build Web Audio graph lazily on first user play interaction
  const ensureAudioGraph = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audioCtxRef.current) {
      if (audioCtxRef.current.state === 'suspended') {
        audioCtxRef.current.resume().catch(() => {});
      }
      return;
    }

    try {
      const AudioCtx = window.AudioContext || (window as unknown as {webkitAudioContext: typeof AudioContext}).webkitAudioContext;
      if (!AudioCtx) return;

      const ctx = new AudioCtx();
      const source = ctx.createMediaElementSource(audio);

      // 5-band Equalizer
      const bands = EQ_FREQUENCIES.map((freq, idx) => {
        const filter = ctx.createBiquadFilter();
        filter.type = idx === 0 ? 'lowshelf' : idx === EQ_FREQUENCIES.length - 1 ? 'highshelf' : 'peaking';
        filter.frequency.value = freq;
        filter.Q.value = idx === 0 || idx === EQ_FREQUENCIES.length - 1 ? 0.7 : 1.15;
        filter.gain.value = 0;
        return filter;
      });

      // Bass Boost lowshelf filter
      const bass = ctx.createBiquadFilter();
      bass.type = 'lowshelf';
      bass.frequency.value = 95;
      bass.gain.value = 0;

      // Subtle spatial virtualizer using parallel short-delay comb ambience
      const dryGain = ctx.createGain();
      dryGain.gain.value = 1;
      const wetGain = ctx.createGain();
      wetGain.gain.value = 0;
      const delay = ctx.createDelay(0.05);
      delay.delayTime.value = 0.017;

      const merger = ctx.createGain();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.82;

      // Chain: source -> eq[0..4] -> bass -> (dry + delay/wet) -> merger -> analyser -> destination
      let prev: AudioNode = source;
      for (const b of bands) {
        prev.connect(b);
        prev = b;
      }
      prev.connect(bass);

      bass.connect(dryGain);
      dryGain.connect(merger);

      bass.connect(delay);
      delay.connect(wetGain);
      wetGain.connect(merger);

      merger.connect(analyser);
      analyser.connect(ctx.destination);

      audioCtxRef.current = ctx;
      sourceNodeRef.current = source;
      eqNodesRef.current = bands;
      bassNodeRef.current = bass;
      dryGainRef.current = dryGain;
      wetGainRef.current = wetGain;
      delayRef.current = delay;
      analyserRef.current = analyser;
      setAudioEngineReady(true);
    } catch {
      // Fallback safely to native HTMLAudioElement playback
    }
  }, []);

  // Apply EQ / Bass Boost / Virtualizer settings in real time
  useEffect(() => {
    const bands = eqNodesRef.current;
    const bass = bassNodeRef.current;
    const wet = wetGainRef.current;
    const dry = dryGainRef.current;
    const ctx = audioCtxRef.current;
    if (!ctx || bands.length === 0 || !bass || !wet || !dry) return;

    const now = ctx.currentTime;
    bands.forEach((node, idx) => {
      const targetGain = eqSettings.enabled ? eqSettings.bands[idx] ?? 0 : 0;
      node.gain.setTargetAtTime(targetGain, now, 0.04);
    });
    const targetBass = eqSettings.enabled ? eqSettings.bassBoost : 0;
    bass.gain.setTargetAtTime(targetBass, now, 0.04);

    const virtAmt = eqSettings.enabled ? Math.max(0, Math.min(1, eqSettings.virtualizer / 100)) : 0;
    wet.gain.setTargetAtTime(virtAmt * 0.36, now, 0.05);
    dry.gain.setTargetAtTime(1 - virtAmt * 0.14, now, 0.05);
  }, [eqSettings, audioEngineReady]);

  // Apply volume, mute, playback rate
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = Math.max(0, Math.min(1, prefs.volume));
    audio.muted = prefs.muted;
    audio.playbackRate = prefs.playbackRate;
  }, [prefs.volume, prefs.muted, prefs.playbackRate]);

  // Load and optionally play a track by ID
  const loadAndPlay = useCallback(
    async (trackId: string, opts?: {autoPlay?: boolean; startTime?: number; nextQueue?: string[]}) => {
      const audio = audioRef.current;
      if (!audio) return;

      const track = tracksById.current.get(trackId);
      if (!track) {
        onError('Audio track could not be found in your library.');
        return;
      }

      if (opts?.nextQueue) {
        setQueueIds(opts.nextQueue);
      }

      setIsBuffering(true);
      try {
        const blob = await getAudioBlob(trackId);
        if (!blob) {
          setIsBuffering(false);
          onError(`Missing audio file for "${track.title}". Re-import the file to play it.`);
          return;
        }

        if (currentObjectUrlRef.current) {
          URL.revokeObjectURL(currentObjectUrlRef.current);
          currentObjectUrlRef.current = null;
        }

        const url = URL.createObjectURL(blob);
        currentObjectUrlRef.current = url;
        audio.src = url;
        audio.playbackRate = prefsRef.current.playbackRate;
        audio.volume = Math.max(0, Math.min(1, prefsRef.current.volume));
        audio.muted = prefsRef.current.muted;
        audio.load();

        setCurrentTrackId(trackId);
        setCurrentTime(opts?.startTime || 0);
        setDuration(track.duration || 0);

        if (opts?.startTime && opts.startTime > 0) {
          const onMeta = () => {
            try {
              audio.currentTime = Math.min(opts.startTime!, audio.duration || opts.startTime!);
            } catch {
              // ignore
            }
            audio.removeEventListener('loadedmetadata', onMeta);
          };
          audio.addEventListener('loadedmetadata', onMeta);
        }

        if (opts?.autoPlay !== false) {
          ensureAudioGraph();
          await audio.play();
          setIsPlaying(true);
          onTrackPlayed(trackId);
        } else {
          setIsPlaying(false);
        }
      } catch {
        setIsPlaying(false);
        onError(`Unable to play "${track.title}". The audio format may not be supported by this browser.`);
      } finally {
        setIsBuffering(false);
      }
    },
    [ensureAudioGraph, onError, onTrackPlayed],
  );

  const playTrack = useCallback(
    (trackId: string, contextQueueIds?: string[]) => {
      const nextQ =
        contextQueueIds && contextQueueIds.length > 0
          ? contextQueueIds
          : queueRef.current.includes(trackId)
            ? queueRef.current
            : [trackId, ...queueRef.current.filter((id) => id !== trackId)];
      void loadAndPlay(trackId, {autoPlay: true, nextQueue: nextQ});
    },
    [loadAndPlay],
  );

  const togglePlayPause = useCallback(async () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (!currentIdRef.current) {
      if (queueRef.current.length > 0) {
        void loadAndPlay(queueRef.current[0], {autoPlay: true});
      } else if (tracks.length > 0) {
        void loadAndPlay(tracks[0].id, {autoPlay: true, nextQueue: tracks.map((t) => t.id)});
      }
      return;
    }

    if (audio.paused) {
      ensureAudioGraph();
      try {
        await audio.play();
        setIsPlaying(true);
      } catch {
        onError('Playback could not resume. Tap Play again.');
      }
    } else {
      audio.pause();
      setIsPlaying(false);
    }
  }, [ensureAudioGraph, loadAndPlay, onError, tracks]);

  const seekTo = useCallback((seconds: number) => {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(seconds)) return;
    const clamped = Math.max(0, Math.min(seconds, audio.duration || duration || 0));
    try {
      audio.currentTime = clamped;
      setCurrentTime(clamped);
    } catch {
      // ignore
    }
  }, [duration]);

  const seekBy = useCallback(
    (delta: number) => {
      seekTo((audioRef.current?.currentTime ?? currentTime) + delta);
    },
    [currentTime, seekTo],
  );

  const playNext = useCallback(
    (fromEnded = false) => {
      const audio = audioRef.current;
      const q = queueRef.current;
      const curId = currentIdRef.current;
      const p = prefsRef.current;

      if (q.length === 0) {
        setIsPlaying(false);
        return;
      }

      if (fromEnded && p.repeat === 'one' && curId && audio) {
        audio.currentTime = 0;
        audio.play().catch(() => {});
        onTrackPlayed(curId);
        return;
      }

      const curIdx = curId ? q.indexOf(curId) : -1;

      if (p.shuffle && q.length > 1) {
        const candidates = q.filter((id) => id !== curId);
        const pick = candidates[Math.floor(Math.random() * candidates.length)];
        void loadAndPlay(pick, {autoPlay: true});
        return;
      }

      if (curIdx >= 0 && curIdx + 1 < q.length) {
        void loadAndPlay(q[curIdx + 1], {autoPlay: true});
      } else if (p.repeat === 'all' || !fromEnded) {
        void loadAndPlay(q[0], {autoPlay: true});
      } else {
        setIsPlaying(false);
        setCurrentTime(0);
      }
    },
    [loadAndPlay, onTrackPlayed],
  );

  const playPrevious = useCallback(() => {
    const audio = audioRef.current;
    if (audio && audio.currentTime > 3) {
      audio.currentTime = 0;
      setCurrentTime(0);
      return;
    }
    const q = queueRef.current;
    const curId = currentIdRef.current;
    if (q.length === 0) return;
    const curIdx = curId ? q.indexOf(curId) : 0;
    const prevIdx = curIdx > 0 ? curIdx - 1 : q.length - 1;
    void loadAndPlay(q[prevIdx], {autoPlay: true});
  }, [loadAndPlay]);

  // Queue manipulation
  const addToQueue = useCallback((trackId: string) => {
    setQueueIds((prev) => (prev.includes(trackId) ? prev : [...prev, trackId]));
  }, []);

  const playNextInQueue = useCallback((trackId: string) => {
    setQueueIds((prev) => {
      const without = prev.filter((id) => id !== trackId);
      const curIdx = currentIdRef.current ? without.indexOf(currentIdRef.current) : -1;
      if (curIdx === -1) return [trackId, ...without];
      return [...without.slice(0, curIdx + 1), trackId, ...without.slice(curIdx + 1)];
    });
  }, []);

  const removeFromQueue = useCallback((trackId: string) => {
    setQueueIds((prev) => prev.filter((id) => id !== trackId));
  }, []);

  const moveQueueItem = useCallback((fromIndex: number, toIndex: number) => {
    setQueueIds((prev) => {
      if (fromIndex < 0 || toIndex < 0 || fromIndex >= prev.length || toIndex >= prev.length) {
        return prev;
      }
      const next = [...prev];
      const [item] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, item);
      return next;
    });
  }, []);

  const clearQueueKeepCurrent = useCallback(() => {
    setQueueIds(currentIdRef.current ? [currentIdRef.current] : []);
  }, []);

  const cycleRepeat = useCallback(() => {
    const order: PlaybackPreferences['repeat'][] = ['off', 'all', 'one'];
    const idx = order.indexOf(prefsRef.current.repeat);
    onUpdatePrefs({repeat: order[(idx + 1) % order.length]});
  }, [onUpdatePrefs]);

  const toggleShuffle = useCallback(() => {
    onUpdatePrefs({shuffle: !prefsRef.current.shuffle});
  }, [onUpdatePrefs]);

  const clearIfDeleted = useCallback(
    (deletedTrackId: string) => {
      setQueueIds((prev) => prev.filter((id) => id !== deletedTrackId));
      if (currentIdRef.current === deletedTrackId) {
        const audio = audioRef.current;
        if (audio) {
          audio.pause();
          audio.src = '';
        }
        setCurrentTrackId(null);
        setIsPlaying(false);
        setCurrentTime(0);
        setDuration(0);
      }
    },
    [],
  );

  // Audio event bindings
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const handleTimeUpdate = () => {
      const t = audio.currentTime || 0;
      setCurrentTime(t);
      if (Math.abs(t - lastSavedPosRef.current) > 4 && currentIdRef.current) {
        lastSavedPosRef.current = t;
        void setKv(KV_KEYS.lastPlayback, {
          trackId: currentIdRef.current,
          position: t,
          queueIds: queueRef.current,
          updatedAt: Date.now(),
        });
      }
    };

    const handleLoadedMetadata = () => {
      if (Number.isFinite(audio.duration)) {
        setDuration(audio.duration);
      }
    };

    const handlePlay = () => setIsPlaying(true);
    const handlePause = () => setIsPlaying(false);
    const handleEnded = () => playNext(true);
    const handleWaiting = () => setIsBuffering(true);
    const handleCanPlay = () => setIsBuffering(false);

    audio.addEventListener('timeupdate', handleTimeUpdate);
    audio.addEventListener('loadedmetadata', handleLoadedMetadata);
    audio.addEventListener('play', handlePlay);
    audio.addEventListener('pause', handlePause);
    audio.addEventListener('ended', handleEnded);
    audio.addEventListener('waiting', handleWaiting);
    audio.addEventListener('canplay', handleCanPlay);

    return () => {
      audio.removeEventListener('timeupdate', handleTimeUpdate);
      audio.removeEventListener('loadedmetadata', handleLoadedMetadata);
      audio.removeEventListener('play', handlePlay);
      audio.removeEventListener('pause', handlePause);
      audio.removeEventListener('ended', handleEnded);
      audio.removeEventListener('waiting', handleWaiting);
      audio.removeEventListener('canplay', handleCanPlay);
    };
  }, [playNext]);

  // Persist playback state when track or queue changes
  useEffect(() => {
    if (!currentTrackId && queueIds.length === 0) return;
    void setKv(KV_KEYS.lastPlayback, {
      trackId: currentTrackId,
      position: currentTime,
      queueIds,
      updatedAt: Date.now(),
    });
  }, [currentTrackId, queueIds]);

  // Media Session API for Android lock screen, notification controls, and Bluetooth headsets
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    const ms = navigator.mediaSession;
    if (!currentTrack) {
      ms.metadata = null;
      return;
    }

    try {
      ms.metadata = new MediaMetadata({
        title: currentTrack.title,
        artist: currentTrack.artist,
        album: currentTrack.album,
        artwork: currentTrack.artworkDataUrl
          ? [{src: currentTrack.artworkDataUrl, sizes: '512x512', type: 'image/png'}]
          : [{src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png'}],
      });
    } catch {
      // ignore unsupported MediaMetadata environments
    }

    ms.setActionHandler('play', () => void togglePlayPause());
    ms.setActionHandler('pause', () => void togglePlayPause());
    ms.setActionHandler('previoustrack', () => playPrevious());
    ms.setActionHandler('nexttrack', () => playNext(false));
    ms.setActionHandler('seekbackward', () => seekBy(-10));
    ms.setActionHandler('seekforward', () => seekBy(10));
    ms.setActionHandler('seekto', (details) => {
      if (details.seekTime !== undefined) seekTo(details.seekTime);
    });
  }, [currentTrack, playNext, playPrevious, seekBy, seekTo, togglePlayPause]);

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused';
      if (duration > 0 && navigator.mediaSession.setPositionState) {
        navigator.mediaSession.setPositionState({
          duration,
          playbackRate: prefs.playbackRate,
          position: Math.min(currentTime, duration),
        });
      }
    } catch {
      // ignore
    }
  }, [isPlaying, currentTime, duration, prefs.playbackRate]);

  return {
    currentTrack,
    currentTrackId,
    queueIds,
    isPlaying,
    isBuffering,
    currentTime,
    duration: duration || currentTrack?.duration || 0,
    analyser: analyserRef.current,
    audioEngineReady,
    loadAndPlay,
    playTrack,
    togglePlayPause,
    playNext,
    playPrevious,
    seekTo,
    seekBy,
    addToQueue,
    playNextInQueue,
    removeFromQueue,
    moveQueueItem,
    clearQueueKeepCurrent,
    setQueueIds,
    cycleRepeat,
    toggleShuffle,
    clearIfDeleted,
  };
}
