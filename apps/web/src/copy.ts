import type { Locale } from '@talewalk/shared';

/**
 * The public site shows this address instead of the app's contact until Kristian has confirmed in
 * person that his own may be published. Set to '' to show the app's contact (SPEC 3.1).
 */
export const PUBLIC_CONTACT = 'support@talewalkhabits.app';
export const publicText = (text: string, contact: string): string =>
  PUBLIC_CONTACT ? text.replaceAll(contact, PUBLIC_CONTACT) : text;

/** Empty until there is a public TestFlight link; the button is then not shown. */
export const TESTFLIGHT_URL = '';

export const copy = {
  en: {
    description:
      'A habit app for iPhone where your habits become a journey. AI tells the story – a rules engine keeps score.',
    line: 'AI tells the story. A rules engine keeps score.',
    intro:
      'Pick a few small habits. Each day you do one, your companion walks a stage along the Coast Path, and every Monday your own week becomes a chapter.',
    soon: 'Coming to iPhone',
    testflight: 'Try it on TestFlight',
    points: [
      [
        'A story about your own week',
        'The chapter is built from what you actually did. “Three evenings in a row you read by lamplight, so you crossed the pass before the storm.”',
      ],
      [
        'AI can never give points',
        'XP, levels and streaks come from a tested, deterministic rules engine. The AI gets the result and writes the story – and you decide whether it may.',
      ],
      [
        'No shame',
        'A missed day is just weather. Freeze days hold your place, and a comeback quest welcomes you back.',
      ],
    ],
    shots: [
      'The day: your ring, your streak and your habits',
      'The chapter: your own week as a story',
      'The journey: a map of 66 stages along the coast',
    ],
    map: 'Illustrated map: a path along the coast to a lighthouse',
    privacy: 'Privacy',
    support: 'Support',
    other: 'Dansk',
    home: 'Talewalk',
    supportTitle: 'Support',
    supportText: 'Write to us, and a person answers.',
    faq: [
      [
        'How do I delete my account?',
        'Profile → the gear → Delete account (guests: Delete everything). Everything is deleted at once and for good.',
      ],
      [
        'Can I use Talewalk without AI?',
        'Yes. Everything works without it; chapters then come from ready-made stories. You can switch AI on or off in Settings.',
      ],
      [
        'How do I move to a new phone?',
        'Save your journey to an account under Profile, and sign in with it on the new phone. A guest’s journey is only on one phone.',
      ],
      [
        'I forgot my password',
        'Choose “Continue with email”, then “Sign in” and “Forgot password?”. You get a code by email. With Apple or Google you sign in with their button.',
      ],
      [
        'A chapter is wrong or unpleasant',
        'Open it and tap “Report chapter”. It disappears at once, and we learn which chapter it was.',
      ],
    ],
  },
  da: {
    description:
      'En vane-app til iPhone, hvor dine vaner bliver til en rejse. AI’en fortæller historien – regelmotoren giver pointene.',
    line: 'AI’en fortæller historien. Regelmotoren giver pointene.',
    intro:
      'Vælg et par små vaner. Hver dag du gør én, går din følgesvend en etape ad Kyststien, og hver mandag bliver din egen uge til et kapitel.',
    soon: 'På vej til iPhone',
    testflight: 'Prøv på TestFlight',
    points: [
      [
        'En historie om din egen uge',
        'Kapitlet bygger på det, du faktisk gjorde. “Tre aftener i træk læste du ved lampens skær – derfor nåede du over passet, før stormen kom.”',
      ],
      [
        'AI kan aldrig give point',
        'XP, niveauer og streaks kommer fra en testet, deterministisk regelmotor. AI’en får resultatet og skriver historien – og du bestemmer, om den må.',
      ],
      [
        'Ingen skam',
        'En misset dag er bare vejr. Fryse-dage holder din plads, og en comeback-quest byder dig velkommen tilbage.',
      ],
    ],
    shots: [
      'Dagen: din ring, din streak og dine vaner',
      'Kapitlet: din egen uge som fortælling',
      'Rejsen: et kort med 66 etaper langs kysten',
    ],
    map: 'Illustreret kort: en sti langs kysten til et fyrtårn',
    privacy: 'Privatliv',
    support: 'Support',
    other: 'English',
    home: 'Talewalk',
    supportTitle: 'Support',
    supportText: 'Skriv til os, så svarer et menneske.',
    faq: [
      [
        'Hvordan sletter jeg min konto?',
        'Profil → tandhjulet → Slet konto (gæster: Slet alt). Alt slettes med det samme og for altid.',
      ],
      [
        'Kan jeg bruge Talewalk uden AI?',
        'Ja. Alt virker uden; kapitlerne kommer så fra færdige fortællinger. Du kan slå AI til og fra i Indstillinger.',
      ],
      [
        'Hvordan skifter jeg telefon?',
        'Gem din rejse i en konto under Profil, og log ind med den på den nye telefon. En gæsts rejse findes kun på én telefon.',
      ],
      [
        'Jeg har glemt mit kodeord',
        'Vælg “Fortsæt med email”, så “Log ind” og “Glemt kodeord?”. Du får en kode på mail. Med Apple eller Google logger du ind med deres knap.',
      ],
      [
        'Et kapitel er forkert eller ubehageligt',
        'Åbn det, og tryk på “Rapportér kapitel”. Det forsvinder med det samme, og vi får at vide, hvilket kapitel det var.',
      ],
    ],
  },
} satisfies Record<Locale, object>;
