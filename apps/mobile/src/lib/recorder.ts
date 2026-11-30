import { AUDIO_MAX_SECONDS } from '@talewalk/shared';
import {
  AudioQuality,
  getRecordingPermissionsAsync,
  IOSOutputFormat,
  type RecordingOptions,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
} from 'expo-audio';
import { File } from 'expo-file-system';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { FilePart } from './api';

/** AAC in m4a, mono, 64 kbit/s: 30 s is about 0.25 MB. */
const OPTIONS: RecordingOptions = {
  extension: '.m4a',
  sampleRate: 44100,
  numberOfChannels: 1,
  bitRate: 64000,
  android: { outputFormat: 'mpeg4', audioEncoder: 'aac' },
  ios: {
    outputFormat: IOSOutputFormat.MPEG4AAC,
    audioQuality: AudioQuality.MEDIUM,
    linearPCMBitDepth: 16,
    linearPCMIsBigEndian: false,
    linearPCMIsFloat: false,
  },
  web: { mimeType: 'audio/webm', bitsPerSecond: 64000 },
};

/** Recordings are never kept on the phone either. */
export function deleteRecording(uri: string | null | undefined): void {
  if (!uri) return;
  try {
    const f = new File(uri);
    if (f.exists) f.delete();
  } catch {
    // iOS empties the cache anyway.
  }
}

/** The recording as an upload. */
export const recordingPart = (uri: string): FilePart => ({
  name: 'audio.m4a',
  type: 'audio/mp4',
  bytes: async () => {
    const bytes = await new File(uri).bytes();
    if (!bytes.length) throw new Error('empty recording');
    return bytes;
  },
});

/** True while iOS has not asked yet: then we explain first. */
export async function micNotAsked(): Promise<boolean> {
  try {
    const p = await getRecordingPermissionsAsync();
    return !p.granted && p.canAskAgain;
  } catch {
    return false;
  }
}

/** Tap to start and stop; stops by itself after 30 seconds. Nothing is recorded otherwise. */
export function useRecorder(onDone: (uri: string | null) => void) {
  const recorder = useAudioRecorder(OPTIONS);
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const active = useRef(false);
  const starting = useRef(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const done = useRef(onDone);
  done.current = onDone;

  const stop = useCallback(async () => {
    if (!active.current) return;
    active.current = false;
    if (timer.current) clearInterval(timer.current);
    try {
      await recorder.stop();
    } catch {
      // Stopped by the system already; the file is still there.
    }
    setAudioModeAsync({ allowsRecording: false }).catch(() => undefined);
    setRecording(false);
    done.current(recorder.uri);
  }, [recorder]);

  const start = useCallback(async (): Promise<'ok' | 'denied' | 'failed'> => {
    // Two quick taps start one recording.
    if (active.current || starting.current) return 'ok';
    starting.current = true;
    try {
      if (!(await requestRecordingPermissionsAsync()).granted) return 'denied';
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
    } catch {
      return 'failed';
    } finally {
      starting.current = false;
    }
    active.current = true;
    const began = Date.now();
    setSeconds(0);
    setRecording(true);
    timer.current = setInterval(() => {
      const s = Math.floor((Date.now() - began) / 1000);
      setSeconds(Math.min(s, AUDIO_MAX_SECONDS));
      if (s >= AUDIO_MAX_SECONDS) void stop();
    }, 250);
    return 'ok';
  }, [recorder, stop]);

  // Leaving the sheet while recording stops it and throws the file away.
  useEffect(
    () => () => {
      if (timer.current) clearInterval(timer.current);
      if (!active.current) return;
      active.current = false;
      try {
        const uri = recorder.uri;
        recorder.stop().then(
          () => deleteRecording(uri),
          () => deleteRecording(uri),
        );
      } catch {
        // Already released.
      }
      setAudioModeAsync({ allowsRecording: false }).catch(() => undefined);
    },
    [recorder],
  );

  return { recording, seconds, start, stop };
}
