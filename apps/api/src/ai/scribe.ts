import { type Locale, wordCount } from '@talewalk/shared';

/**
 * Speech to text with ElevenLabs Scribe v2
 * (https://elevenlabs.io/docs/api-reference/speech-to-text/convert). The audio and the transcript
 * only pass through: they are never stored or logged.
 */
const URL = 'https://api.elevenlabs.io/v1/speech-to-text';

export type Audio = { buffer: Uint8Array; mimeType: string; filename: string };
export type Heard = { text: string; seconds: number | null };
export type Transcriber = (audio: Audio, locale: Locale) => Promise<Heard>;

export class ScribeError extends Error {
  constructor(
    readonly code: 'empty' | 'failed',
    readonly seconds: number | null = null,
  ) {
    super(code);
  }
}

export function createScribe(opts: {
  apiKey: string;
  fetch?: typeof fetch;
  timeoutMs?: number;
}): Transcriber {
  return async (audio, locale) => {
    const form = new FormData();
    form.append('model_id', 'scribe_v2');
    form.append('language_code', locale === 'da' ? 'dan' : 'eng');
    form.append('tag_audio_events', 'false');
    form.append(
      'file',
      new Blob([audio.buffer as Uint8Array<ArrayBuffer>], { type: audio.mimeType }),
      audio.filename,
    );
    let body: { text?: unknown; audio_duration_secs?: unknown };
    try {
      const res = await (opts.fetch ?? fetch)(URL, {
        method: 'POST',
        headers: { 'xi-api-key': opts.apiKey },
        body: form,
        signal: AbortSignal.timeout(opts.timeoutMs ?? 20_000),
      });
      if (!res.ok) {
        console.error(`Scribe failed: ${res.status}`);
        throw new ScribeError('failed');
      }
      body = (await res.json()) as typeof body;
    } catch (err) {
      if (err instanceof ScribeError) throw err;
      throw new ScribeError('failed');
    }
    const text = typeof body.text === 'string' ? body.text.trim() : '';
    const seconds = typeof body.audio_duration_secs === 'number' ? body.audio_duration_secs : null;
    if (wordCount(text) < 2) throw new ScribeError('empty', seconds);
    return { text, seconds };
  };
}

export function transcriberFromEnv(env: NodeJS.ProcessEnv = process.env): Transcriber {
  if (env['MOCK_AI'] === 'true') return async () => ({ text: 'I did read ten pages', seconds: 3 });
  return createScribe({ apiKey: env['ELEVENLABS_API_KEY'] ?? '' });
}
