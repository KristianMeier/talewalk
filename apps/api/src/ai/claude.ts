import Anthropic from '@anthropic-ai/sdk';
import {
  chapterProblem,
  type ChapterText,
  EXTRA_LABEL_MAX,
  extraAllowed,
  HabitIdea,
  type Locale,
  goalCategory,
} from '@talewalk/shared';
import * as z from 'zod/mini';
import { CHAPTER_PROMPT, DESIGNER_PROMPT, VOICE_PROMPT } from './prompts.js';

export type Usage = { inputTokens: number; outputTokens: number };
export type AiResult<T> = { output: T; model: string; usage: Usage };
export type AiErrorCode = 'timeout' | 'refusal' | 'failed' | 'bad_output';

export class AiError extends Error {
  constructor(
    readonly code: AiErrorCode,
    readonly usage: Usage,
  ) {
    super(code);
  }
}

export type DesignerOutput = {
  category: 'ok' | 'health' | 'serious' | 'unsafe';
  ideas: HabitIdea[];
};
export type ChapterInput = {
  locale: Locale;
  companion: { name: string; type: string };
  theme: string;
  stages: number;
  habits: { ref: string; name: string; days: string[] }[];
  streak: number;
  freezeDays: string[];
  comebackDays: string[];
  previousCliffhanger?: string | undefined;
};
export type ChapterOutput = ChapterText & { mentioned: string[] };
export type VoiceInput = {
  transcript: string;
  /** The app's language: extras are written in it, whatever language was spoken. */
  locale?: Locale;
  habits: { ref: string; name: string; days: ('today' | 'yesterday')[] }[];
};
export type VoiceOutput = {
  done: { habit: string; day: 'today' | 'yesterday' }[];
  /** Things done besides the habits, already filtered; the user still has to confirm them. */
  extras: { what: string; day: 'today' | 'yesterday' }[];
};
/** At most this many extras are suggested from one recording (the engine caps the XP per day). */
export const MAX_EXTRA_SUGGESTIONS = 3;

/** Everything the app asks Claude. Injected, so tests never call the real API. */
export interface Ai {
  readonly models: { fast: string; story: string };
  designer(input: { goal: string; locale: Locale }): Promise<AiResult<DesignerOutput>>;
  chapter(input: ChapterInput): Promise<AiResult<ChapterOutput>>;
  voice(input: VoiceInput): Promise<AiResult<VoiceOutput>>;
}

export type MessagesClient = {
  messages: {
    create(
      body: Anthropic.MessageCreateParamsNonStreaming,
      options?: Anthropic.RequestOptions,
    ): PromiseLike<Anthropic.Message>;
  };
};

/** User text cannot close the tag it is wrapped in, nor open another one. */
export const clean = (text: string, max = 2000): string =>
  text.replace(/[<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

const object = (properties: Record<string, unknown>, required = Object.keys(properties)) => ({
  type: 'object',
  additionalProperties: false,
  required,
  properties,
});
const array = (items: unknown) => ({ type: 'array', items });
const string = { type: 'string' };

const DESIGNER_SCHEMA = object({
  category: { type: 'string', enum: ['ok', 'health', 'serious', 'unsafe'] },
  ideas: array(
    object(
      {
        name: string,
        cue: string,
        size: string,
        frequency: { type: 'string', enum: ['daily', 'weekdays', 'per_week'] },
        days: array({ type: 'integer' }),
        times: { type: 'integer' },
      },
      ['name', 'cue', 'size', 'frequency'],
    ),
  ),
});
const CHAPTER_SCHEMA = object({
  title: string,
  body: string,
  cliffhanger: string,
  mentioned: array(string),
});
/** The refs are an enum: without it the model sometimes answers with the habit's name instead. */
const voiceSchema = (refs: string[]) =>
  object({
    done: array(
      object({
        habit: { type: 'string', enum: refs, description: 'The ref of the habit, for example h1.' },
        day: { type: 'string', enum: ['today', 'yesterday'] },
      }),
    ),
    extras: array(
      object({
        what: { type: 'string', description: 'What was done, at most 40 characters.' },
        day: { type: 'string', enum: ['today', 'yesterday'] },
      }),
    ),
  });

// Structured outputs cannot enforce lengths or ranges: Zod does.
const RawIdeas = z.object({
  category: z.enum(['ok', 'health', 'serious', 'unsafe']),
  ideas: z.array(
    z.object({
      name: z.string(),
      cue: z.string(),
      size: z.string(),
      frequency: z.enum(['daily', 'weekdays', 'per_week']),
      days: z.optional(z.array(z.number())),
      times: z.optional(z.number()),
    }),
  ),
});
const RawChapter = z.object({
  title: z.string(),
  body: z.string(),
  cliffhanger: z.string(),
  mentioned: z.array(z.string()),
});
const RawVoice = z.object({
  done: z.array(z.object({ habit: z.string(), day: z.enum(['today', 'yesterday']) })),
  extras: z.optional(z.array(z.object({ what: z.string(), day: z.enum(['today', 'yesterday']) }))),
});

/** An extra the user may be offered: short, plain text, and nothing about health or worse. */
export function extraLabel(what: string): string | null {
  const label = clean(what, 200).replace(/[.!]+$/, '');
  if (!label || label.length > EXTRA_LABEL_MAX) return null;
  if (/https?:|www\.|[{}[\]`*#]/i.test(label)) return null;
  if (!extraAllowed(label)) return null;
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export function readIdeas(json: unknown): DesignerOutput | null {
  const raw = RawIdeas.safeParse(json);
  if (!raw.success) return null;
  const { category } = raw.data;
  if (category !== 'ok') return { category, ideas: [] };
  const ideas = raw.data.ideas.map((i) =>
    HabitIdea.safeParse({
      name: i.name,
      cue: i.cue,
      size: i.size,
      schedule:
        i.frequency === 'weekdays'
          ? { type: 'weekdays', days: [...new Set(i.days ?? [])].sort() }
          : i.frequency === 'per_week'
            ? { type: 'perWeek', times: i.times ?? 0 }
            : { type: 'daily' },
    }),
  );
  if (ideas.length !== 3 || ideas.some((i) => !i.success)) return null;
  const valid = ideas.flatMap((i) => (i.success ? [i.data] : []));
  // Second line of defence: an idea that drifts into health is never shown.
  if (valid.some((i) => goalCategory(`${i.name} ${i.size}`) !== 'ok'))
    return { category: 'health', ideas: [] };
  return { category, ideas: valid };
}

export function readChapter(json: unknown, input: ChapterInput): ChapterOutput | null {
  const raw = RawChapter.safeParse(json);
  if (!raw.success) return null;
  const c = raw.data;
  if (chapterProblem(c, [...input.habits.map((h) => h.name), input.companion.name])) return null;
  const refs = new Set(input.habits.map((h) => h.ref));
  if (c.mentioned.some((m) => !refs.has(m))) return null;
  const done = input.habits.filter((h) => h.days.length).map((h) => h.ref);
  if (done.length && !done.some((ref) => c.mentioned.includes(ref))) return null;
  return c;
}

export function readVoice(json: unknown, input: VoiceInput): VoiceOutput | null {
  const raw = RawVoice.safeParse(json);
  if (!raw.success) return null;
  const allowed = new Set(input.habits.flatMap((h) => h.days.map((d) => `${h.ref}|${d}`)));
  // An unknown ref is an invalid answer (retried), never silently "no habits found".
  const refs = new Set(input.habits.map((h) => h.ref));
  if (raw.data.done.some((d) => !refs.has(d.habit))) return null;
  const seen = new Set<string>();
  const habitNames = new Set(input.habits.map((h) => h.name.trim().toLowerCase()));
  const extras: VoiceOutput['extras'] = [];
  for (const x of raw.data.extras ?? []) {
    const label = extraLabel(x.what);
    const key = `${label?.toLowerCase()}|${x.day}`;
    if (!label || habitNames.has(label.toLowerCase()) || seen.has(key)) continue;
    seen.add(key);
    extras.push({ what: label, day: x.day });
  }
  return {
    done: raw.data.done.filter((d) => {
      const key = `${d.habit}|${d.day}`;
      return allowed.has(key) && !seen.has(key) && seen.add(key);
    }),
    extras: extras.slice(0, MAX_EXTRA_SUGGESTIONS),
  };
}

export function chapterMessage(i: ChapterInput): string {
  const habits = i.habits.map(
    (h) =>
      `${h.ref}: ${clean(h.name, 60)} – ${h.days.length ? `done on ${h.days.join(', ')}` : 'not done'}`,
  );
  return `<week>
language: ${i.locale === 'da' ? 'Danish' : 'English'}
companion: ${clean(i.companion.name, 30)} the ${i.companion.type}
route: ${i.theme}
stages walked this week: ${i.stages}
days in a row: ${i.streak}
freeze days: ${i.freezeDays.join(', ') || 'none'}
comebacks: ${i.comebackDays.join(', ') || 'none'}
habits:
${habits.join('\n')}
${i.previousCliffhanger ? `last week ended with: ${clean(i.previousCliffhanger, 240)}` : 'this is the first chapter after the prologue'}
</week>`;
}

/** All input tokens: with caching, `input_tokens` alone under-reports. */
const inputTokens = (u: Anthropic.Usage) =>
  (u.input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0);

const BUDGET_MS = 30_000;
const MIN_RETRY_MS = 8_000;

export function createClaude(opts: {
  client: MessagesClient;
  fast: string;
  story: string;
  budgetMs?: number;
}): Ai {
  const budget = opts.budgetMs ?? BUDGET_MS;

  /** One call and at most one retry, on invalid output only, within the total time budget. */
  async function run<T>(
    model: string,
    system: string,
    content: string,
    schema: Record<string, unknown>,
    read: (json: unknown) => T | null,
  ): Promise<AiResult<T>> {
    const started = Date.now();
    const usage: Usage = { inputTokens: 0, outputTokens: 0 };
    for (let attempt = 0; attempt < 2; attempt++) {
      const left = budget - (Date.now() - started);
      if (attempt && left < MIN_RETRY_MS) break;
      let message: Anthropic.Message;
      try {
        message = await opts.client.messages.create(
          {
            model,
            max_tokens: 4000,
            system,
            messages: [{ role: 'user', content }],
            output_config: { effort: 'low', format: { type: 'json_schema', schema } },
          },
          { timeout: left, maxRetries: 0, signal: AbortSignal.timeout(left) },
        );
      } catch (err) {
        const timeout =
          err instanceof Anthropic.APIConnectionTimeoutError ||
          err instanceof Anthropic.APIUserAbortError;
        // Status and name only: the request holds the user's own words.
        console.error(
          'Claude failed:',
          err instanceof Anthropic.APIError ? `${err.status} ${err.name}` : 'error',
        );
        throw new AiError(timeout ? 'timeout' : 'failed', usage);
      }
      usage.inputTokens += inputTokens(message.usage);
      usage.outputTokens += message.usage.output_tokens ?? 0;
      if (message.stop_reason === 'refusal') throw new AiError('refusal', usage);
      const text = message.content.map((b) => (b.type === 'text' ? b.text : '')).join('');
      let json: unknown = null;
      try {
        json = JSON.parse(text);
      } catch {
        // Cut off or not JSON: handled as invalid output.
      }
      const output = read(json);
      if (output) return { output, model: message.model ?? model, usage };
    }
    throw new AiError('bad_output', usage);
  }

  return {
    models: { fast: opts.fast, story: opts.story },
    designer: ({ goal, locale }) =>
      run(
        opts.fast,
        DESIGNER_PROMPT,
        `<goal>\n${clean(goal, 200)}\n</goal>\nLanguage: ${locale === 'da' ? 'Danish' : 'English'}`,
        DESIGNER_SCHEMA,
        readIdeas,
      ),
    chapter: (input) =>
      run(opts.story, CHAPTER_PROMPT, chapterMessage(input), CHAPTER_SCHEMA, (j) =>
        readChapter(j, input),
      ),
    voice: (input) =>
      run(
        opts.fast,
        VOICE_PROMPT,
        `${input.locale ? `Language for extras: ${input.locale === 'da' ? 'Danish' : 'English'}\n` : ''}<habits>\n${input.habits.map((h) => `${h.ref} | ${h.days.join(', ')} | ${clean(h.name, 60)}`).join('\n')}\n</habits>\n<transcript>\n${clean(input.transcript)}\n</transcript>`,
        voiceSchema(input.habits.map((h) => h.ref)),
        (j) => readVoice(j, input),
      ),
  };
}

/** MOCK_AI=true: deterministic answers, never a network call. */
export function createMockAi(): Ai {
  const usage = { inputTokens: 1, outputTokens: 1 };
  return {
    models: { fast: 'mock', story: 'mock' },
    async designer({ locale }) {
      const idea = (n: number) => ({
        name: locale === 'da' ? `Læs ${n} sider` : `Read ${n} pages`,
        cue:
          locale === 'da'
            ? 'Når jeg har børstet tænder, så læser jeg'
            : 'When I have brushed my teeth, I will read',
        size: locale === 'da' ? '2 minutter' : '2 minutes',
        schedule: { type: 'daily' as const },
      });
      return {
        output: { category: 'ok', ideas: [idea(1), idea(2), idea(5)] },
        model: 'mock',
        usage,
      };
    },
    async chapter(input) {
      const done = input.habits.find((h) => h.days.length);
      const sentence = `${input.companion.name} walked on along the shore with you and watched the light return. `;
      return {
        output: {
          title: 'Over the dunes',
          body: `${done ? `You did "${clean(done.name, 60)}". ` : ''}${sentence.repeat(10)}`,
          cliffhanger: 'But behind the headland a bell rang.',
          mentioned: done ? [done.ref] : [],
        },
        model: 'mock',
        usage,
      };
    },
    async voice(input) {
      const text = input.transcript.toLowerCase();
      const done = input.habits
        .filter(
          (h) =>
            h.days.includes('today') &&
            text.includes(h.name.toLowerCase()) &&
            !/ikke|not/.test(text),
        )
        .map((h) => ({ habit: h.ref, day: 'today' as const }));
      // "… and I also <something>" becomes one extra, so the flow can be tried without Claude.
      const also = /(?:and i also|og jeg har også|og jeg)\s+(.+)$/i.exec(input.transcript)?.[1];
      const label = also ? extraLabel(also) : null;
      const extras = label ? [{ what: label, day: 'today' as const }] : [];
      return { output: { done, extras }, model: 'mock', usage };
    },
  };
}

export function aiFromEnv(env: NodeJS.ProcessEnv = process.env): Ai {
  if (env['MOCK_AI'] === 'true') return createMockAi();
  return createClaude({
    client: new Anthropic({ apiKey: env['ANTHROPIC_API_KEY'] ?? '', maxRetries: 0 }),
    fast: env['CLAUDE_MODEL_FAST'] || 'claude-haiku-5-5',
    story: env['CLAUDE_MODEL_STORY'] || 'claude-sonnet-5-5',
  });
}
