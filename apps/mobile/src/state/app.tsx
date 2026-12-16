import {
  type Chapter,
  type GameResponse,
  type HabitInput,
  type Locale,
  localDateOf,
  localeOf,
  type Profile,
  type ProfileInput,
  type ProfileResponse,
  type Texts,
  texts,
} from '@talewalk/shared';
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AppState, Appearance } from 'react-native';
import { type Api, ApiError, type Capture, createApi, type SocialToken } from '@/lib/api';
import { API_URL } from '@/lib/config';
import { enqueue, flush, type Queue, sameCheckin, singleFlight, withQueue } from '@/lib/queue';
import { removeExport, uuid } from '@/lib/export-file';
import { syncReminders } from '@/lib/reminders';
import { pendingStore, readJson, removeJson, sessionStore, writeJson } from '@/lib/storage';
import { widgetSink } from '@/widgets/sink';
import { emptyWidgetProps, type WidgetTexts, widgetTimeline } from '@/widgets/widget-data';

export type Status = 'loading' | 'signedOut' | 'onboarding' | 'ready' | 'unreachable';
export type LanguageChoice = 'system' | Locale;
export type Celebration = { kind: 'level'; level: number } | { kind: 'badge'; key: string };
type Cache = { profile: ProfileResponse; game: GameResponse | null; chapters: Chapter[] };

const zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Copenhagen';
const systemLocale = () => localeOf(Intl.DateTimeFormat().resolvedOptions().locale);

export const widgetTexts = (t: Texts): WidgetTexts => ({
  title: t.widget.title,
  empty: t.widget.empty,
  allDone: t.widget.allDone,
  nothingPlanned: t.widget.nothing,
  streak: t.widget.streak,
  summary: t.widget.summary,
});

function useAppState() {
  const [status, setStatus] = useState<Status>('loading');
  const [profile, setProfile] = useState<Profile | null>(null);
  const [user, setUser] = useState<ProfileResponse['user'] | null>(null);
  const [serverGame, setServerGame] = useState<GameResponse | null>(null);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [writing, setWriting] = useState(false);
  const [queue, setQueueState] = useState<Queue>([]);
  const [offline, setOffline] = useState(false);
  const [rejected, setRejected] = useState(false);
  const [celebrations, setCelebrations] = useState<Celebration[]>([]);
  const [language, setLanguageState] = useState<LanguageChoice>(
    () => readJson<LanguageChoice>('language') ?? 'system',
  );
  const [theme, setThemeState] = useState<Profile['theme']>(
    () => readJson<Profile['theme']>('theme') ?? 'system',
  );
  const [today, setToday] = useState(() => localDateOf(new Date(), zone()));

  const locale: Locale = language === 'system' ? systemLocale() : language;
  const t = texts[locale];

  const cookie = useRef<string | null>(null);
  const generation = useRef(0);
  /** The account a guest is moving to (also in the Keychain while the move is in doubt). */
  const account = useRef<string | null>(null);
  const queueRef = useRef<Queue>([]);
  const chapterDay = useRef('');
  const level = useRef<number | null>(null);

  const setQueue = useCallback((q: Queue) => {
    queueRef.current = q;
    setQueueState(q);
    if (q.length) writeJson('queue', q);
    else removeJson('queue');
  }, []);

  const clearLocal = useCallback(async () => {
    generation.current += 1;
    cookie.current = null;
    account.current = null;
    await sessionStore.clear();
    await pendingStore.clear();
    removeJson('cache');
    removeJson('onboarding');
    removeJson('seen-stage');
    removeExport();
    setQueue([]);
    setProfile(null);
    setUser(null);
    setServerGame(null);
    setChapters([]);
    setCelebrations([]);
    chapterDay.current = '';
    level.current = null;
    widgetSink.snapshot(emptyWidgetProps({ title: t.widget.title, empty: t.widget.empty }));
    await syncReminders(false, [], t);
    setStatus('signedOut');
  }, [setQueue, t]);
  const lostSession = useRef<() => Promise<void>>(async () => undefined);
  const clearRef = useRef(clearLocal);
  clearRef.current = clearLocal;

  const api: Api = useMemo(
    () =>
      createApi({
        baseUrl: API_URL,
        cookie: () => cookie.current,
        async onCookie(c) {
          cookie.current = c;
          await sessionStore.set(c);
        },
        onUnauthorized: () => void lostSession.current(),
        generation: () => generation.current,
      }),
    [],
  );

  const takeGame = useCallback((g: GameResponse, celebrate = true) => {
    if (celebrate) {
      const next: Celebration[] = [];
      if (level.current !== null && g.state.level > level.current) {
        next.push({ kind: 'level', level: g.state.level });
      }
      for (const key of g.newBadges) next.push({ kind: 'badge', key });
      if (next.length) setCelebrations((c) => [...c, ...next]);
    }
    level.current = g.state.level;
    setServerGame(g);
  }, []);

  /** Sends what is waiting. Parallel calls share one run. */
  const sendQueue = useCallback(async () => {
    while (queueRef.current.length) {
      const sent = queueRef.current;
      const mine = generation.current;
      const r = await flush(sent, api.checkIn);
      // Signed out or switched account meanwhile: the queue now belongs to someone else.
      if (mine !== generation.current) return;
      // Something may have been added (or undone) meanwhile.
      const left = queueRef.current.filter(
        (x) => r.queue.some((y) => sameCheckin(y, x)) || !sent.some((y) => sameCheckin(y, x)),
      );
      if (r.game) takeGame(r.game);
      setQueue(left);
      if (r.rejected) setRejected(true);
      setOffline(r.queue.length > 0);
      if (r.queue.length) return;
    }
  }, [api, setQueue, takeGame]);
  const sender = useMemo(() => singleFlight(sendQueue), [sendQueue]);
  const flushQueue = sender.run;

  const loadChapters = useCallback(
    async (date: string) => {
      if (chapterDay.current === date) return;
      chapterDay.current = date;
      setWriting(true);
      try {
        setChapters(await api.currentChapter());
      } catch {
        // Kept from the cache; tried again the next time the app opens.
        chapterDay.current = '';
      } finally {
        setWriting(false);
      }
    },
    [api],
  );

  const refresh = useCallback(async () => {
    if (!cookie.current) {
      setStatus('signedOut');
      return;
    }
    const date = localDateOf(new Date(), zone());
    setToday(date);
    try {
      let p = await api.profile();
      // Apple and Google accounts did not pass our form. The start screen says who Talewalk is for,
      // and everyone signing in passed it, so the server is told here instead of asking again.
      if (!p.user.ageConfirmed) {
        await api.confirmAge();
        p = await api.profile();
      }
      setUser(p.user);
      // Half-done onboarding is taken up again, also after the app was closed.
      if (!p.profile || readJson<boolean>('onboarding')) {
        setProfile(p.profile);
        setStatus('onboarding');
        return;
      }
      let current = p.profile;
      // Before the time zone: check-ins made elsewhere are judged by the zone they were made in.
      await flushQueue();
      if (current.timezone !== zone() || current.locale !== locale) {
        current = await api.saveProfile({ timezone: zone(), locale });
      }
      setProfile(current);
      takeGame(await api.game(), level.current !== null);
      setOffline(queueRef.current.length > 0);
      setStatus('ready');
      void loadChapters(date);
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.code === 'STALE')) return;
      setOffline(true);
      // Never back to Welcome with a working session, and never out of a screen that works offline.
      setStatus((s) => (s === 'ready' || s === 'onboarding' ? s : 'unreachable'));
    }
  }, [api, flushQueue, loadChapters, locale, takeGame]);
  const refreshRef = useRef(refresh);
  refreshRef.current = refresh;

  // Start: the saved state at once, then the server.
  useEffect(() => {
    void (async () => {
      cookie.current = await sessionStore.get();
      if (!cookie.current) {
        setStatus('signedOut');
        return;
      }
      setQueue(readJson<Queue>('queue') ?? []);
      const cache = readJson<Cache>('cache');
      if (cache?.profile?.profile && cache.game) {
        setProfile(cache.profile.profile);
        setUser(cache.profile.user);
        setServerGame(cache.game);
        setChapters(cache.chapters ?? []);
        level.current = cache.game.state.level;
        setStatus('ready');
      }
      await refreshRef.current();
    })();
  }, [setQueue]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active' && cookie.current) void refreshRef.current();
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (status === 'ready' && profile && user && serverGame) {
      writeJson('cache', {
        profile: { profile, user },
        game: serverGame,
        chapters,
      } satisfies Cache);
    }
  }, [status, profile, user, serverGame, chapters]);

  const game = useMemo(
    () => (serverGame ? withQueue(serverGame, queue, today) : null),
    [serverGame, queue, today],
  );

  useEffect(() => {
    if (status === 'ready' && game) widgetSink.timeline(widgetTimeline(game, widgetTexts(t)));
  }, [status, game, t]);

  const remindersOn = profile?.remindersEnabled ?? false;
  const habits = game?.habits;
  useEffect(() => {
    if (status === 'ready' && habits) void syncReminders(remindersOn, habits, t);
  }, [status, remindersOn, habits, t]);

  useEffect(() => {
    Appearance.setColorScheme(theme === 'system' ? 'unspecified' : theme);
  }, [theme]);

  const checkIn = useCallback(
    (habitId: string, localDate: string) => {
      setQueue(
        enqueue(queueRef.current, { habitId, localDate, checkedAt: new Date().toISOString() }),
      );
      void flushQueue();
    },
    [flushQueue, setQueue],
  );

  /** Something still in the queue is just taken out again; everything else needs the server. */
  const undo = useCallback(
    async (habitId: string, localDate: string) => {
      await sender.settled();
      if (queueRef.current.some((x) => sameCheckin(x, { habitId, localDate }))) {
        setQueue(queueRef.current.filter((x) => !sameCheckin(x, { habitId, localDate })));
        return;
      }
      // Fresh ids: the check-in may have been sent a moment ago.
      const fresh = await api.game();
      const id = fresh.days
        .find((d) => d.date === localDate)
        ?.checkins.find((c) => c.habitId === habitId)?.id;
      takeGame(id ? await api.undo(id) : fresh, false);
    },
    [api, sender, setQueue, takeGame],
  );

  /** Extras need the server (there is no offline queue for them); the engine gives the XP. */
  const addExtras = useCallback(
    async (items: { label: string; localDate: string }[]) => {
      for (const x of items) {
        takeGame(
          await api.addExtra({ id: uuid(), ...x, checkedAt: new Date().toISOString() }),
          true,
        );
      }
    },
    [api, takeGame],
  );
  const removeExtra = useCallback(
    async (id: string) => takeGame(await api.removeExtra(id), false),
    [api, takeGame],
  );

  const saveProfile = useCallback(
    async (input: ProfileInput) => setProfile(await api.saveProfile(input)),
    [api],
  );

  const setLanguage = useCallback((c: LanguageChoice) => {
    setLanguageState(c);
    writeJson('language', c);
  }, []);
  // The server writes chapters in the app's language.
  const profileLocale = profile?.locale;
  useEffect(() => {
    if (status === 'ready' && profileLocale && profileLocale !== locale) {
      saveProfile({ locale }).catch(() => undefined);
    }
  }, [status, locale, profileLocale, saveProfile]);

  const setTheme = useCallback(
    (v: Profile['theme']) => {
      setThemeState(v);
      writeJson('theme', v);
      saveProfile({ theme: v }).catch(() => undefined);
    },
    [saveProfile],
  );

  const reload = useCallback(async () => {
    try {
      takeGame(await api.game(), false);
    } catch {
      // The write is done; the next refresh shows it.
    }
  }, [api, takeGame]);

  /** Makes another session the active one. */
  const adopt = useCallback(async (c: string) => {
    generation.current += 1;
    cookie.current = c;
    account.current = null;
    chapterDay.current = '';
    level.current = null;
    await sessionStore.set(c);
    await pendingStore.clear();
    removeJson('cache');
    setChapters([]);
    await refreshRef.current();
  }, []);

  /** A 401: either the move to an account went through after all, or the session is over. */
  lostSession.current = async () => {
    const pending = account.current ?? (await pendingStore.get());
    if (pending && pending !== cookie.current) await adopt(pending);
    else await clearRef.current();
  };

  /** Guest → account, after the account has signed in. The guest is active until this succeeds. */
  const finishUpgrade = useCallback(
    async (keep?: 'guest' | 'account'): Promise<'done' | 'choose'> => {
      const guest = cookie.current;
      const to = account.current;
      if (!guest || !to) return 'done';
      try {
        // This person has confirmed 16+ as a guest; a new Apple/Google account has not yet.
        await api.confirmAge(to);
        await pendingStore.set(to);
        await api.upgrade(to, guest, keep);
      } catch (err) {
        if (err instanceof ApiError && err.code === 'CHOOSE_JOURNEY') {
          await pendingStore.clear();
          return 'choose';
        }
        // No clear answer: the guest's session tells whether it was moved. Without a connection
        // the pending account stays in the Keychain and is taken up on the next 401.
        const unclear = err instanceof ApiError && (err.status === 0 || err.status >= 500);
        if (!unclear) await pendingStore.clear();
        if (!unclear || (await api.alive(guest))) throw err;
      }
      await adopt(to);
      return 'done';
    },
    [adopt, api],
  );

  const cancelUpgrade = useCallback(async () => {
    const to = account.current;
    account.current = null;
    // Kept when the move is in doubt (see above).
    if (to && !(await pendingStore.get())) api.signOutCookie(to).catch(() => undefined);
  }, [api]);

  /** Runs a sign-in. From a guest, the journey then moves to the account it signed in to. */
  const authenticate = useCallback(
    async (
      signIn: (capture?: Capture) => Promise<unknown>,
      opts: { upgrade?: boolean; code?: string } = {},
    ): Promise<'done' | 'choose'> => {
      if (opts.upgrade && cookie.current) {
        await flushQueue();
        account.current = null;
        await signIn((c) => {
          account.current = c;
        });
        const to = account.current as string | null;
        if (!to) throw new ApiError(0, 'NO_SESSION');
        if (opts.code) await api.sendAppleCode(opts.code, to).catch(() => undefined);
        return finishUpgrade();
      }
      generation.current += 1;
      await signIn();
      if (!cookie.current) throw new ApiError(0, 'NO_SESSION');
      if (opts.code) await api.sendAppleCode(opts.code).catch(() => undefined);
      await refreshRef.current();
      return 'done';
    },
    [api, finishUpgrade, flushQueue],
  );

  const signOut = useCallback(async () => {
    await api.signOut().catch(() => undefined);
    await clearRef.current();
  }, [api]);

  const deleteEverything = useCallback(async () => {
    await api.deleteAccount();
    await clearRef.current();
  }, [api]);

  return {
    status,
    profile,
    user,
    game,
    chapters,
    writing,
    offline,
    rejected,
    celebrations,
    language,
    theme,
    locale,
    t,
    today,
    api,
    queueLength: queue.length,
    dismissRejected: useCallback(() => setRejected(false), []),
    dismissCelebration: useCallback(() => setCelebrations((c) => c.slice(1)), []),
    refresh,
    reload,
    checkIn,
    undo,
    addExtras,
    removeExtra,
    saveProfile,
    setLanguage,
    setTheme,
    authenticate,
    finishUpgrade,
    cancelUpgrade,
    signOut,
    deleteEverything,
    startGuest: useCallback(() => authenticate(() => api.guest()), [api, authenticate]),
    social: useCallback(
      (provider: 'apple' | 'google', token: SocialToken, upgrade: boolean) =>
        authenticate((capture) => api.signInSocial(provider, token, capture), {
          upgrade,
          ...(token.code ? { code: token.code } : {}),
        }),
      [api, authenticate],
    ),
    saveHabit: useCallback(
      async (id: string | null, input: HabitInput, newId: string) => {
        // First what was checked off before the change, or it could be refused.
        await flushQueue();
        if (id) await api.updateHabit(id, input);
        else await api.createHabit({ ...input, id: newId });
        await reload();
      },
      [api, flushQueue, reload],
    ),
    deleteHabit: useCallback(
      async (id: string) => {
        await flushQueue();
        await api.deleteHabit(id);
        await reload();
      },
      [api, flushQueue, reload],
    ),
    removeChapter: useCallback(
      async (id: string, reason?: string) => {
        if (reason) await api.reportChapter(id, reason);
        else await api.hideChapter(id);
        setChapters((c) => c.filter((x) => x.id !== id));
      },
      [api],
    ),
  };
}

export type App = ReturnType<typeof useAppState>;
export const AppContext = createContext<App | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  return <AppContext.Provider value={useAppState()}>{children}</AppContext.Provider>;
}

export function useApp(): App {
  const app = useContext(AppContext);
  if (!app) throw new Error('AppProvider is missing');
  return app;
}

/** A text for any failure. Never the raw error. */
export function errorText(err: unknown, t: Texts): string {
  if (!(err instanceof ApiError)) return t.common.error;
  if (err.status === 0) return t.common.network;
  if (err.status === 429) return t.common.tooMany;
  switch (err.code) {
    case 'INVALID_EMAIL_OR_PASSWORD':
      return t.auth.wrong;
    case 'USER_ALREADY_EXISTS':
    case 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL':
      return t.auth.exists;
    case 'INVALID_EMAIL':
      return t.auth.badEmail;
    case 'PASSWORD_TOO_SHORT':
      return t.auth.shortPassword;
    case 'INVALID_OTP':
    case 'OTP_EXPIRED':
    case 'TOO_MANY_ATTEMPTS':
      return t.auth.badCode;
    case 'HABIT_LIMIT':
      return t.today.full;
    default:
      return t.common.error;
  }
}
