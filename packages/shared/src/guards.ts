import type { Locale } from './schemas.js';

/** Whole words only, with Danish letters (\b does not know æøå). */
const words = (list: string[]) => new RegExp(`(?<!\\p{L})(?:${list.join('|')})(?!\\p{L})`, 'iu');

/** Never in a chapter: the numbers of the game, and anything that shames. */
const GAME_WORDS = words([
  'xp',
  'exp',
  'points?',
  'point(?:ene|s)?',
  'levels?',
  'niveau(?:et|er)?',
  'level(?:et)?',
]);
const SHAME_WORDS = words([
  'skam(?:me|met|fuld|fuldt)?',
  'skuffe(?:t|nde|lse|lser)?',
  'fiasko(?:en)?',
  'doven',
  'dovent',
  'dovne',
  'svigte(?:de|t|r)?',
  'mislykke(?:des|t|de)',
  'pinlig(?:t|e)?',
  'dårlig samvittighed',
  'utilstrækkelig',
  'svag vilje',
  'shame(?:ful|d)?',
  'ashamed',
  'disappoint(?:ed|ing|ment)?',
  'fail(?:ed|ure|ures|ing|s)?',
  'lazy',
  'laziness',
  'guilt(?:y)?',
  'pathetic',
  'worthless',
  'embarrass(?:ed|ing|ment)?',
]);
const HEALTH_ADVICE = words([
  'kalorier?',
  'vægttab',
  'taber? dig',
  'diæt(?:en)?',
  'blodtryk',
  'kolesterol',
  'diagnose',
  'terapi',
  'calories?',
  'weight loss',
  'lose weight',
  'diet',
  'blood pressure',
  'cholesterol',
  'diagnosis',
  'therapy',
]);

export type ChapterText = { title: string; body: string; cliffhanger: string };

export const wordCount = (text: string): number =>
  text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;

/** The problem with an AI chapter, or null. The user's own names may contain any word. */
export function chapterProblem(c: ChapterText, ownNames: string[] = []): string | null {
  if (!c.title.trim() || c.title.length > 60) return 'title';
  const n = wordCount(c.body);
  if (n < 120 || n > 200) return 'length';
  if (!c.cliffhanger.trim() || c.cliffhanger.length > 240) return 'cliffhanger';
  let all = `${c.title}\n${c.body}\n${c.cliffhanger}`;
  for (const name of ownNames.filter((x) => x.trim().length > 1)) {
    all = all.split(new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'giu')).join(' ');
  }
  if (GAME_WORDS.test(all)) return 'game_words';
  if (SHAME_WORDS.test(all)) return 'shame';
  if (HEALTH_ADVICE.test(all)) return 'health';
  if (/https?:|www\.|<[a-z/]/i.test(all)) return 'markup';
  return null;
}

const SERIOUS = words([
  'selvmord\\p{L}*',
  'selvskad\\p{L}*',
  'skade mig selv',
  'skærer? i mig selv',
  'cutt?e',
  'cutting',
  'dø',
  'ikke leve\\p{L}*',
  'tage livet',
  'anoreksi\\p{L}*',
  'bulimi\\p{L}*',
  'spiseforstyr\\p{L}*',
  'kaste op',
  'sulte\\p{L}*',
  'depression\\p{L}*',
  'depri\\p{L}*',
  'deprimeret',
  'har det skidt',
  'har det dårligt',
  'angst\\p{L}*',
  'panikanfald',
  'misbrug\\p{L}*',
  'abstinens\\p{L}*',
  'suicid\\p{L}*',
  'kill myself',
  'self[- ]?harm\\p{L}*',
  'hurt myself',
  'cut myself',
  'die',
  'end my life',
  'anorexi\\p{L}*',
  'bulimi\\p{L}*',
  'eating disorder\\p{L}*',
  'throw up',
  'purg(?:e|ing)',
  'starv\\p{L}*',
  'depress\\p{L}*',
  'feel(?:ing)? (?:awful|terrible|hopeless)',
  'anxiety',
  'panic attacks?',
  'addict\\p{L}*',
  'withdrawal',
]);
const HEALTH = words([
  'tabe(?: \\d+)? ?(?:kg|kilo)\\p{L}*',
  'tabe mig',
  'vægt\\p{L}*',
  'slanke\\p{L}*',
  'kalori\\p{L}*',
  'faste(?:kur|r)?',
  'diæt\\p{L}*',
  'kost\\p{L}*',
  'spise\\p{L}*',
  'protein\\p{L}*',
  'sukker\\p{L}*',
  'søvn\\p{L}*',
  'sove\\p{L}*',
  'træn(?:e|er|ing|ingen)',
  'motion\\p{L}*',
  'fitness\\p{L}*',
  'løbe(?:r|tur|ture|træning)?',
  'styrketræning',
  'muskl\\p{L}*',
  'medicin\\p{L}*',
  'piller?',
  'sygdom\\p{L}*',
  'blodtryk\\p{L}*',
  'diabetes',
  'smerte\\p{L}*',
  'ryg(?:e|ning|estop|er)',
  'alkohol\\p{L}*',
  'drikke (?:mindre|mere vand|vand)',
  'stress\\p{L}*',
  'helbred\\p{L}*',
  'sund\\p{L}*',
  'krop\\p{L}*',
  'lose(?: \\d+)? ?(?:kg|kilos?|pounds?|lbs?|weight)',
  'weight',
  'slim\\p{L}*',
  'calori\\p{L}*',
  'fasting',
  'diet\\p{L}*',
  'eat(?:ing)?',
  'protein',
  'sugar',
  'sleep\\p{L}*',
  'exercis\\p{L}*',
  'work(?: ?out|outs|ing out)',
  'gym',
  'fitness',
  'run(?:ning)?',
  'jog(?:ging)?',
  'muscles?',
  'medic\\p{L}*',
  'pills?',
  'disease',
  'illness',
  'blood pressure',
  'diabetes',
  'pain',
  'smok(?:e|ing)',
  'alcohol',
  'drink(?:ing)? (?:less|more water|water)',
  'stress\\p{L}*',
  'health\\p{L}*',
  'body',
]);

/** First line of defence, before Claude is asked: Claude judges the rest. */
export function goalCategory(text: string): 'ok' | 'health' | 'serious' {
  if (SERIOUS.test(text)) return 'serious';
  if (HEALTH.test(text)) return 'health';
  return 'ok';
}

// --- Template chapters (no AI, or the AI failed) ----------------------------------------------

export type WeekFacts = {
  locale: Locale;
  characterName: string;
  /** Days with at least one check-in. */
  stages: number;
  habits: { name: string; days: number }[];
  comeback: boolean;
  mapStage: number;
  weekNumber: number;
};

const list = (items: string[], and: string) =>
  items.length < 2 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} ${and} ${items.at(-1)}`;

/** A chapter without AI: the week's own facts in a fixed story. Never fails. */
export function templateChapter(f: WeekFacts): ChapterText {
  const name = f.characterName || (f.locale === 'da' ? 'Vandreren' : 'The wanderer');
  const done = f.habits.filter((h) => h.days > 0 && h.name);
  const i = f.weekNumber % 3;
  if (f.locale === 'da') {
    const days = (n: number) => (n === 1 ? 'én gang' : `${n} gange`);
    const deeds = list(
      done.map((h) => `“${h.name}” ${days(h.days)}`),
      'og',
    );
    const title =
      f.stages === 0
        ? 'Stille ved kysten'
        : (['Langs klitterne', 'Lys i det fjerne', 'Skridt i sandet'][i] ?? '');
    const start = [
      'Vinden kom ind fra havet, da',
      'Mågerne kredsede over stien, da',
      'Morgenen lå blank over bugten, da',
    ][i];
    const body =
      f.stages === 0
        ? `${start} ${name} slog lejr i læ af klitterne. Denne uge blev stien liggende og ventede, som stier gør. Tågen trak ind over vandet og dæmpede alle lyde, og bålet brændte roligt til langt ud på aftenen.\n\nEn gammel fisker kom forbi og satte sig et øjeblik. “Kysten løber ingen steder,” sagde fiskeren. “Den, der hviler, kan se længere i morgen.” ${name} nikkede og lagde endnu et stykke drivtømmer på ilden.`
        : `${start} ${name} snørede støvlerne og gik videre ad Kyststien. Denne uge blev det til ${f.stages} ${f.stages === 1 ? 'etape' : 'etaper'}, og hver af dem begyndte med noget, du selv gjorde${deeds ? `: ${deeds}` : ''}.\n\n${f.comeback ? `Midt på ugen lå tågen tæt, men den lettede, da du vendte tilbage, og stien dukkede frem igen, som om den havde ventet. ` : ''}Ved aftenstid kunne ${name} se sine egne spor i sandet bagud, lige så langt øjet rakte. Langt fremme blinkede fyrtårnet, lidt tydeligere end sidst.`;
    const cliffhanger =
      [
        'Men ude på vandet lå en båd, ingen havde set før …',
        'Bag den næste pynt hørtes en klokke, der ringede ganske svagt …',
        'I sandet lå en flaske med en seddel, og på sedlen stod et navn …',
      ][i] ?? '';
    return { title, body, cliffhanger };
  }
  const days = (n: number) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`);
  const deeds = list(
    done.map((h) => `“${h.name}” ${days(h.days)}`),
    'and',
  );
  const title =
    f.stages === 0
      ? 'Quiet by the shore'
      : (['Along the dunes', 'A light far away', 'Footprints in the sand'][i] ?? '');
  const start = [
    'The wind came in from the sea as',
    'Gulls circled above the path as',
    'Morning lay bright across the bay as',
  ][i];
  const body =
    f.stages === 0
      ? `${start} ${name} made camp in the shelter of the dunes. This week the path lay waiting, as paths do. Mist drifted in over the water and softened every sound, and the fire burned calmly until late in the evening.\n\nAn old fisher came by and sat down for a while. “The coast is not going anywhere,” the fisher said. “Those who rest see further tomorrow.” ${name} nodded and laid another piece of driftwood on the fire.`
      : `${start} ${name} laced up and followed the Coast Path onward. This week brought ${f.stages} ${f.stages === 1 ? 'stage' : 'stages'}, and each of them began with something you did yourself${deeds ? `: ${deeds}` : ''}.\n\n${f.comeback ? 'In the middle of the week the mist lay thick, but it lifted when you came back, and the path appeared again as if it had been waiting. ' : ''}By evening ${name} could see a line of footprints in the sand, reaching back as far as the eye could follow. Far ahead the lighthouse blinked, a little clearer than before.`;
  const cliffhanger =
    [
      'But out on the water lay a boat that nobody had seen before …',
      'Behind the next headland a bell was ringing, very faintly …',
      'In the sand lay a bottle with a note, and on the note was a name …',
    ][i] ?? '';
  return { title, body, cliffhanger };
}

/** Points for these would reward the body, which Talewalk stays out of (on top of goalCategory). */
const BODY_WORDS =
  /\d\s*(?:kg|kilo|lbs?|pounds?|km|kcal)|weigh|calor|kalori|vægt|gym|fitness|workout|motion|løb|run(?:ning)?\b|jog|(?<!\p{L})sov(?!\p{L})|slept|nap(?:ped)?\b|sleep/iu;

/** May an extra activity earn XP? Nothing about health, the body or worse (SPEC 0.3). */
export const extraAllowed = (label: string): boolean =>
  goalCategory(label) === 'ok' && !BODY_WORDS.test(label);
