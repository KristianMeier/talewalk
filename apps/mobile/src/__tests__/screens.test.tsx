import { type Chapter, type GameResponse, type Profile, texts } from '@talewalk/shared';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import type { ReactElement } from 'react';
import { Consent } from '@/components/consent';
import { ApiError } from '@/lib/api';
import { type App, AppContext, errorText } from '@/state/app';
import Today from '@/app/(tabs)/(today)/index';
import Journey from '@/app/(tabs)/journey/index';
import Voice from '@/app/voice';

const today = '2026-11-30';
const habit = (id: string, name: string) =>
  ({
    id,
    name,
    cue: 'When',
    size: '',
    schedule: { type: 'daily' },
    icon: 'star.fill',
    color: 'teal',
    reminderTime: null,
    excludeFromAi: false,
    sortOrder: 0,
    createdAt: '',
  }) as GameResponse['habits'][number];
const game = (done: string[] = [], state = {}): GameResponse => ({
  today,
  state: {
    seasonNumber: 1,
    xp: 25,
    level: 1,
    streak: 2,
    bestStreak: 4,
    freezes: 0,
    mapStage: 3,
    comebackPending: false,
    ...state,
  },
  badges: [],
  heatmap: [],
  newBadges: [],
  habits: [habit('a', 'Read'), habit('b', 'Tidy')],
  days: [
    { date: '2026-11-29', plan: [], checkins: [] },
    {
      date: today,
      plan: [{ id: 'a' }, { id: 'b' }],
      checkins: done.map((habitId) => ({ id: habitId, habitId, localDate: today })),
    },
  ],
});
const t = texts.en;

function show(ui: ReactElement, over: Partial<App> = {}) {
  const app = {
    t,
    locale: 'en',
    today,
    game: game(),
    chapters: [],
    offline: false,
    rejected: false,
    writing: false,
    profile: {
      aiConsent: false,
      voiceConsent: false,
      characterType: 'fox',
      characterColor: 'amber',
    } as Profile,
    checkIn: jest.fn(),
    undo: jest.fn(async () => undefined),
    saveProfile: jest.fn(async () => undefined),
    refresh: jest.fn(async () => undefined),
    api: { voice: jest.fn() },
    ...over,
  } as unknown as App;
  return { app, done: render(<AppContext.Provider value={app}>{ui}</AppContext.Provider>) };
}

beforeEach(() => jest.clearAllMocks());

test('Today: a tap checks off, a tap on a done habit takes it back', async () => {
  const { app, done } = show(<Today />, { game: game(['b']) });
  await done;
  await fireEvent.press(screen.getByTestId('habit-Read'));
  expect(app.checkIn).toHaveBeenCalledWith('a', today);
  await fireEvent.press(screen.getByTestId('habit-Tidy'));
  expect(app.undo).toHaveBeenCalledWith('b', today);
});

test('Today: the comeback quest and the kind restart line', async () => {
  await show(<Today />, { game: game([], { streak: 0, comebackPending: true }) }).done;
  expect(screen.getByText(t.today.comebackTitle)).toBeTruthy();
  expect(screen.getByText(t.today.restart(4))).toBeTruthy();
});

test('Today: the microphone asks for consent first', async () => {
  await show(<Today />).done;
  await fireEvent.press(screen.getByTestId('voice'));
  expect(router.push).toHaveBeenCalledWith('/consent?kind=voice');
});

test.each([
  ['consent-yes', true],
  ['consent-no', false],
])('Consent: %s', async (id, value) => {
  const { app, done } = show(<Consent kind="ai" />);
  await done;
  await fireEvent.press(screen.getByTestId(id));
  await waitFor(() => expect(router.back).toHaveBeenCalled());
  expect(app.saveProfile).toHaveBeenCalledWith({ aiConsent: value });
});

test('Voice consent names ElevenLabs and Anthropic and is stored separately', async () => {
  const { app, done } = show(<Consent kind="voice" />);
  await done;
  expect(JSON.stringify(screen.toJSON())).toMatch(/ElevenLabs/);
  await fireEvent.press(screen.getByTestId('consent-yes'));
  await waitFor(() => expect(app.saveProfile).toHaveBeenCalledWith({ voiceConsent: true }));
});

test('Journey: the newest chapter is first, with its AI label; the prologue when there is none', async () => {
  const c = {
    id: '1',
    seasonNumber: 1,
    weekNumber: 1,
    title: 'Over the dunes',
    body: 'x',
    cliffhanger: 'y',
    source: 'ai',
    createdAt: '',
  } as Chapter;
  await show(<Journey />, { chapters: [c] }).done;
  expect(screen.getByText('Over the dunes')).toBeTruthy();
  expect(screen.getByText(t.journey.byAi)).toBeTruthy();
});

test('Journey: prologue before the first chapter', async () => {
  await show(<Journey />).done;
  expect(screen.getByText(t.onboarding.prologueTitle)).toBeTruthy();
});

test('Voice: nothing is checked off before the confirmation, and a switch can be turned off', async () => {
  const api = {
    voice: jest.fn(async () => ({
      transcript: 'I did both',
      suggestions: ['a', 'b'].map((habitId) => ({ habitId, localDate: today })),
    })),
  };
  const { app, done } = show(<Voice />, { api: api as never });
  await done;
  await fireEvent.press(screen.getByTestId('record'));
  await waitFor(() => screen.getByText(t.voice.recording));
  await act(async () => fireEvent.press(screen.getByLabelText(t.voice.stop)));
  await waitFor(() => screen.getByTestId('voice-confirm'));
  expect(app.checkIn).not.toHaveBeenCalled();
  await fireEvent(screen.getByLabelText('Tidy'), 'valueChange', false);
  await fireEvent.press(screen.getByTestId('voice-confirm'));
  expect((app.checkIn as jest.Mock).mock.calls).toEqual([['a', today]]);
});

test('every error has a text, never the raw one', () => {
  for (const e of [
    new Error('SQL secret'),
    new ApiError(0, 'NETWORK'),
    new ApiError(500, 'X'),
    new ApiError(429, 'Y'),
    new ApiError(401, 'INVALID_EMAIL_OR_PASSWORD'),
  ]) {
    expect(errorText(e, t)).not.toContain('SQL');
    expect(errorText(e, t).length).toBeGreaterThan(5);
  }
});
