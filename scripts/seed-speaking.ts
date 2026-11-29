/**
 * Seeds the Speaking (Spreken) curriculum: speaking_tasks + speaking_items.
 *
 * Run after migration 0012:
 *   node --env-file=.env.local --import tsx scripts/seed-speaking.ts
 * Then generate audio:
 *   GOOGLE_APPLICATION_CREDENTIALS=./gcp-key.json \
 *     node --env-file=.env.local --import tsx scripts/generate-speaking-audio.ts
 *
 * Idempotent: a task whose (unit, position) already exists is skipped, items
 * and all. To change an existing task, delete its row (items cascade) and
 * re-run, then re-run the audio script.
 *
 * Not level-branched — one path for everyone. `cefr` is a display label only.
 *
 * Content note: the articulation tips describe Standard Dutch as spoken in the
 * Netherlands (not Flemish). Have a native speaker review before launch.
 */

import { createClient } from "@supabase/supabase-js";
import { soundsInText } from "../lib/speech/sounds";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SERVICE_ROLE = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!SUPABASE_URL || !SERVICE_ROLE) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
  process.exit(1);
}
const supabase = createClient(SUPABASE_URL, SERVICE_ROLE, { auth: { persistSession: false } });

const V = {
  MALE: "nl-NL-Chirp3-HD-Charon",
  FEMALE_A: "nl-NL-Chirp3-HD-Kore",
  FEMALE_B: "nl-NL-Chirp3-HD-Leda",
};

type Role = "model" | "partner" | "user";
type SeedItem = {
  role: Role;
  nl: string;
  en: string;
  cue?: string;
  note?: string;
  /** explicit sound tags; when omitted they're derived from spelling */
  sounds?: string[];
};
type SeedTask = {
  unit: number;
  position: number;
  kind: "sound" | "phrases" | "roleplay";
  cefr: "A0" | "A1" | "A2" | "B1";
  title: string;
  title_en: string;
  situation_en?: string;
  tip_en?: string;
  partner?: { name: string; voice: string };
  xp: number;
  minutes: number;
  items: SeedItem[];
};

/* ── item helpers ── */
const m = (nl: string, en: string, opts: { note?: string; sounds?: string[] } = {}): SeedItem => ({
  role: "model", nl, en, ...opts,
});
const p = (nl: string, en: string, note?: string): SeedItem => ({ role: "partner", nl, en, note });
const u = (nl: string, en: string, cue: string, note?: string): SeedItem => ({
  role: "user", nl, en, cue, note,
});

const TASKS: SeedTask[] = [
  /* ══════════ Unit 1 · Klinkers (vowels) ══════════ */
  {
    unit: 1, position: 1, kind: "sound", cefr: "A0",
    title: "Kort en lang: a / aa", title_en: "Short and long: a / aa",
    tip_en:
      "Dutch vowel length changes meaning. Short **a** is made far back in the mouth with the jaw only half open, close to the 'o' in American 'hot'. Long **aa** is bright and open at the front, like the 'a' in 'father', held a little longer. If you make them the same, 'man' (man) and 'maan' (moon) merge.",
    xp: 15, minutes: 5,
    items: [
      m("man, maan", "man, moon", { sounds: ["a", "aa"] }),
      m("tak, taak", "branch, task", { sounds: ["a", "aa"] }),
      m("bal, baal", "ball, bale", { sounds: ["a", "aa"] }),
      m("dag, straat, water", "day, street, water", { sounds: ["a", "aa"] }),
      m("De man kijkt naar de maan.", "The man looks at the moon.", { sounds: ["a", "aa"] }),
      m("Ik heb vandaag een taak.", "I have a task today.", { sounds: ["a", "aa"] }),
    ],
  },
  {
    unit: 1, position: 2, kind: "sound", cefr: "A0",
    title: "Kort en lang: e / ee", title_en: "Short and long: e / ee",
    tip_en:
      "Short **e** is the 'e' in 'bed'. Long **ee** is closer to the 'ay' in 'say', but keep the glide small: start high and barely move. 'Pen' is a pen, 'peen' is a carrot.",
    xp: 15, minutes: 5,
    items: [
      m("pen, peen", "pen, carrot", { sounds: ["e", "ee"] }),
      m("wet, weet", "law, know", { sounds: ["e", "ee"] }),
      m("ver, veer", "far, feather", { sounds: ["e", "ee"] }),
      m("twee, zee, week", "two, sea, week", { sounds: ["ee"] }),
      m("Een week heeft zeven dagen.", "A week has seven days.", { sounds: ["e", "ee"] }),
      m("Ik weet het echt niet.", "I really don't know.", { sounds: ["e", "ee"] }),
    ],
  },
  {
    unit: 1, position: 3, kind: "sound", cefr: "A0",
    title: "Kort en lang: o / oo", title_en: "Short and long: o / oo",
    tip_en:
      "Short **o** is the rounded 'o' of British 'pot'. Long **oo** is like the 'oa' in 'boat': round your lips and keep them rounded. 'Zon' is the sun, 'zoon' is your son.",
    xp: 15, minutes: 5,
    items: [
      m("zon, zoon", "sun, son", { sounds: ["o", "oo"] }),
      m("bot, boot", "bone, boat", { sounds: ["o", "oo"] }),
      m("rok, rook", "skirt, smoke", { sounds: ["o", "oo"] }),
      m("brood, rood, groot", "bread, red, big", { sounds: ["oo"] }),
      m("Mijn zoon zit in de zon op de boot.", "My son sits in the sun on the boat.", { sounds: ["o", "oo"] }),
    ],
  },
  {
    unit: 1, position: 4, kind: "sound", cefr: "A1",
    title: "uu of oe?", title_en: "uu or oe?",
    tip_en:
      "**oe** is the 'oo' of 'food'. **uu** has no English equivalent: say 'ee' as in 'see', then round your lips tightly as if to whistle while your tongue stays where it is. Mixing them up turns 'buren' (neighbours) into 'boeren' (farmers).",
    xp: 15, minutes: 5,
    items: [
      m("vuur, voer", "fire, feed", { sounds: ["uu", "oe"] }),
      m("buren, boeren", "neighbours, farmers", { sounds: ["uu", "oe"] }),
      m("stuur, stoer", "steering wheel, tough", { sounds: ["uu", "oe"] }),
      m("nu, uur, duur", "now, hour, expensive", { sounds: ["uu"] }),
      m("Het is nu twee uur.", "It's two o'clock now.", { sounds: ["uu", "ee"] }),
      m("Mijn buren zijn goede boeren.", "My neighbours are good farmers.", { sounds: ["uu", "oe"] }),
    ],
  },
  {
    unit: 1, position: 5, kind: "sound", cefr: "A1",
    title: "eu en ie", title_en: "eu and ie",
    tip_en:
      "**eu** is the long 'ee' sound made with rounded lips, like French 'peu'. **ie** is the 'ee' of 'see', but short and tense (it lengthens only before an r: 'bier'). 'Deur' is a door, 'dier' is an animal.",
    xp: 15, minutes: 5,
    items: [
      m("deur, dier", "door, animal", { sounds: ["eu", "ie"] }),
      m("keus, kies", "choice, choose", { sounds: ["eu", "ie"] }),
      m("leuk, neus, Europa", "fun, nose, Europe", { sounds: ["eu"] }),
      m("niet, fiets, bier", "not, bike, beer", { sounds: ["ie"] }),
      m("Wat leuk, er staat een dier voor de deur.", "How fun, there's an animal at the door.", { sounds: ["eu", "ie"] }),
    ],
  },

  /* ══════════ Unit 2 · Lastige klanken (tricky sounds) ══════════ */
  {
    unit: 2, position: 1, kind: "sound", cefr: "A1",
    title: "De g en ch", title_en: "The Dutch g and ch",
    tip_en:
      "In the Netherlands **g** and **ch** sound the same: a rough breath at the back of the mouth, like the 'ch' in Scottish 'loch' or a gentle throat-clear. Never use the English hard 'g' of 'go'. Keep the air flowing; don't stop it.",
    xp: 15, minutes: 5,
    items: [
      m("goed, graag, gezellig", "good, gladly, cosy", { sounds: ["g"] }),
      m("acht, lachen, nacht", "eight, to laugh, night", { sounds: ["g"] }),
      m("Goedemorgen!", "Good morning!", { sounds: ["g"] }),
      m("Mag ik een glas water, graag?", "May I have a glass of water, please?", { sounds: ["g", "aa"] }),
      m("Het was een gezellige avond.", "It was a lovely evening.", { sounds: ["g"] }),
    ],
  },
  {
    unit: 2, position: 2, kind: "sound", cefr: "A1",
    title: "sch en -isch", title_en: "sch and -isch",
    tip_en:
      "**sch** is an 's' followed straight away by the Dutch g: s-ch. Don't say 'sh' and don't say 'sk'. One exception: at the end of a word, **-isch** is pronounced '-ies', so 'logisch' sounds like 'lo-gies'.",
    xp: 15, minutes: 5,
    items: [
      m("school, schoenen", "school, shoes", { sounds: ["sch"] }),
      m("schrijven, Scheveningen", "to write, Scheveningen", { sounds: ["sch"] }),
      m("logisch, praktisch", "logical, practical", { note: "Ending -isch = '-ies'.", sounds: ["sch"] }),
      m("Ik schrijf een brief op school.", "I'm writing a letter at school.", { sounds: ["sch", "ij"] }),
      m("Dat is heel praktisch.", "That's very practical.", { sounds: ["sch"] }),
    ],
  },
  {
    unit: 2, position: 3, kind: "sound", cefr: "A1",
    title: "De ui", title_en: "The ui sound",
    tip_en:
      "**ui** is the sound learners find hardest. Start from the vowel of British 'hut', round your lips, then glide toward Dutch **uu**. It is not the 'ow' of 'house' and not 'oy'. Contrast 'huis' (house) with 'hoes' (cover).",
    xp: 15, minutes: 6,
    items: [
      m("huis, hoes", "house, cover", { sounds: ["ui", "oe"] }),
      m("buik, boek", "belly, book", { sounds: ["ui", "oe"] }),
      m("uit, buiten, Duits", "out, outside, German", { sounds: ["ui"] }),
      m("tuin, fruit, duizend", "garden, fruit, thousand", { sounds: ["ui"] }),
      m("Mijn huis heeft een kleine tuin.", "My house has a small garden.", { sounds: ["ui", "ij"] }),
      m("Ik ga even naar buiten.", "I'm just popping outside.", { sounds: ["ui"] }),
    ],
  },
  {
    unit: 2, position: 4, kind: "sound", cefr: "A1",
    title: "ij en ei", title_en: "ij and ei",
    tip_en:
      "**ij** and **ei** are spelled differently but sound identical. Start with the 'e' of 'bed', open your mouth a little more, then glide to 'ee'. It sits between English 'ay' (say) and 'eye'. Too far toward 'eye' sounds Flemish or foreign.",
    xp: 15, minutes: 5,
    items: [
      m("mijn, klein", "my, small", { note: "Same vowel, two spellings.", sounds: ["ij"] }),
      m("tijd, trein, wij", "time, train, we", { sounds: ["ij"] }),
      m("ijs, ei, prijs", "ice cream, egg, price", { sounds: ["ij"] }),
      m("Mijn trein is op tijd.", "My train is on time.", { sounds: ["ij"] }),
      m("Wij wonen in een klein huis.", "We live in a small house.", { sounds: ["ij", "ui"] }),
    ],
  },
  {
    unit: 2, position: 5, kind: "sound", cefr: "A1",
    title: "ou en au", title_en: "ou and au",
    tip_en:
      "**ou** and **au** also sound the same. Start from the short Dutch 'o' with rounded lips and glide to 'oe'. It's close to the 'ow' in 'how', but starts rounder and further back.",
    xp: 15, minutes: 5,
    items: [
      m("koud, oud, goud", "cold, old, gold", { sounds: ["ou"] }),
      m("blauw, vrouw, nauw", "blue, woman, narrow", { sounds: ["ou"] }),
      m("Het is koud vandaag.", "It's cold today.", { sounds: ["ou"] }),
      m("Mijn vrouw draagt een blauwe jas.", "My wife is wearing a blue coat.", { sounds: ["ou", "aa"] }),
    ],
  },
  {
    unit: 2, position: 6, kind: "sound", cefr: "A1",
    title: "r, w en v", title_en: "r, w and v",
    tip_en:
      "**w**: touch your bottom lip lightly to your top teeth and let the air through softly. It's softer than English 'v' and the lips are *not* rounded like English 'w'. **v** at the start of a word is often almost an 'f' in the Netherlands. **r** can be rolled at the tongue tip or made at the back like French; both are fine. Just don't drop it like English does.",
    xp: 15, minutes: 6,
    items: [
      m("water, wonen, werk", "water, to live, work", { sounds: ["w"] }),
      m("vis, vier, vandaag", "fish, four, today", { sounds: ["v"] }),
      m("rood, raam, Rotterdam", "red, window, Rotterdam", { sounds: ["r"] }),
      m("wel, vel", "indeed, sheet", { note: "Lip-on-teeth for both; w is softer and voiced.", sounds: ["w", "v"] }),
      m("Wij wonen al vier jaar in Rotterdam.", "We've lived in Rotterdam for four years.", { sounds: ["w", "v", "r"] }),
    ],
  },
  {
    unit: 2, position: 7, kind: "phrases", cefr: "A2",
    title: "Zo zeggen ze het echt", title_en: "How people really say it",
    tip_en:
      "Everyday Dutch shortens words. In the west the final **-n** of '-en' is usually silent ('lopen' sounds like 'lope'). **ik** becomes ''k', **het** becomes ''t', **een** becomes a weak 'un', and **even** is written 'ff' in texts. Say these phrases the relaxed way; the scorer accepts it.",
    xp: 20, minutes: 5,
    items: [
      m("We gaan morgen fietsen.", "We're going cycling tomorrow.", { note: "Say 'fietse': drop the final n." }),
      m("Ik weet het niet.", "I don't know.", { note: "Sounds like ''k weet 't niet'." }),
      m("Heb je even tijd?", "Do you have a moment?", { note: "'Heb je' runs together: 'hebje'." }),
      m("Hoe laat is het?", "What time is it?", { note: "'is het' → 'ist'." }),
      m("Ik kom zo.", "I'll be right there.", { note: "''k kom zo'." }),
      m("Wacht even!", "Hang on a sec!", { note: "Texted as 'wacht ff'." }),
    ],
  },

  /* ══════════ Unit 3 · Groeten & smalltalk ══════════ */
  {
    unit: 3, position: 1, kind: "phrases", cefr: "A1",
    title: "Groeten", title_en: "Greetings",
    tip_en:
      "Use **je/jij** with peers and anyone your age; use **u** with older strangers and in formal settings. 'Doei' is the casual goodbye everyone uses.",
    xp: 20, minutes: 5,
    items: [
      m("Hoi! Hoe gaat het?", "Hi! How are you?"),
      m("Goed, en met jou?", "Good, and you?"),
      m("Goedemiddag, hoe gaat het met u?", "Good afternoon, how are you? (formal)"),
      m("Prima, dank je wel.", "Fine, thank you."),
      m("Tot ziens!", "Goodbye!"),
      m("Doei, tot morgen!", "Bye, see you tomorrow!", { note: "Casual. You'll hear it everywhere." }),
    ],
  },
  {
    unit: 3, position: 2, kind: "phrases", cefr: "A1",
    title: "Als je het niet verstaat", title_en: "When you don't understand",
    tip_en:
      "These are the phrases that keep a conversation in Dutch. Many Dutch people switch to English the moment you hesitate. 'Ik ben Nederlands aan het leren' politely asks them not to.",
    xp: 20, minutes: 5,
    items: [
      m("Sorry, ik begrijp het niet.", "Sorry, I don't understand."),
      m("Kunt u dat herhalen?", "Could you repeat that?"),
      m("Kunt u wat langzamer praten?", "Could you speak a bit more slowly?"),
      m("Wat betekent dat?", "What does that mean?"),
      m("Ik ben Nederlands aan het leren.", "I'm learning Dutch."),
      m("Liever in het Nederlands, alstublieft.", "Dutch please, if you don't mind."),
    ],
  },
  {
    unit: 3, position: 3, kind: "phrases", cefr: "A1",
    title: "Smalltalk", title_en: "Small talk",
    tip_en:
      "The weather is the safest opener. **hè** at the end of a sentence asks for agreement ('isn't it?'). **Gezellig** means cosy, sociable, nice-to-be-together; it's one of the most used words in the language.",
    xp: 20, minutes: 5,
    items: [
      m("Lekker weer, hè?", "Lovely weather, isn't it?", { note: "Rising 'hè' at the end." }),
      m("Wat een regen vandaag!", "What a lot of rain today!"),
      m("Heb je leuke plannen voor het weekend?", "Any nice plans for the weekend?"),
      m("Fijn weekend!", "Have a nice weekend!"),
      m("Jij ook!", "You too!"),
      m("Dat was echt gezellig.", "That was really nice."),
    ],
  },
  {
    unit: 3, position: 4, kind: "roleplay", cefr: "A1",
    title: "De nieuwe buurvrouw", title_en: "Meeting the neighbour",
    situation_en: "You've just moved in. Your neighbour Ineke rings the bell to say hello.",
    tip_en: "Neighbours use 'je' with each other straight away. Keep it friendly and short.",
    partner: { name: "Ineke", voice: V.FEMALE_B },
    xp: 30, minutes: 7,
    items: [
      p("Hoi! Woon jij hier sinds kort? Ik ben Ineke, van nummer twaalf.", "Hi! Have you just moved in? I'm Ineke, from number twelve."),
      u("Hoi Ineke! Ja, ik woon hier sinds vorige week.", "Hi Ineke! Yes, I've lived here since last week.", "Say hi and that you moved in last week."),
      p("Wat leuk! Welkom in de straat. Wat brengt je naar Nederland?", "How nice! Welcome to the street. What brings you to the Netherlands?"),
      u("Dank je wel! Ik ben hier voor mijn werk.", "Thank you! I'm here for work.", "Thank her and say you're here for work."),
      p("O, wat voor werk doe je?", "Oh, what kind of work do you do?"),
      u("Ik werk in de IT, in Amsterdam.", "I work in IT, in Amsterdam.", "Say you work in IT, in Amsterdam."),
      p("Mooi. Als je iets nodig hebt, bel gewoon even aan, hoor.", "Great. If you need anything, just ring my bell."),
      u("Wat aardig! Dat is fijn om te weten.", "How kind! That's good to know.", "Say that's kind and good to know."),
      p("Graag gedaan. Nou, tot ziens!", "You're welcome. Well, see you!"),
      u("Tot ziens, Ineke! Fijne dag nog.", "Bye, Ineke! Have a nice day.", "Say goodbye and wish her a nice day."),
    ],
  },

  /* ══════════ Unit 4 · Winkel & café ══════════ */
  {
    unit: 4, position: 1, kind: "phrases", cefr: "A1",
    title: "Bij de bakker", title_en: "At the bakery",
    tip_en:
      "**Doe maar…** ('I'll have…') is how most people order. Use **alstublieft** with staff you call 'u', **alsjeblieft** with 'je'.",
    xp: 20, minutes: 5,
    items: [
      m("Mag ik een bruin brood, alstublieft?", "May I have a brown loaf, please?"),
      m("Gesneden, graag.", "Sliced, please."),
      m("Doe maar zes krentenbollen.", "I'll have six currant buns."),
      m("Wat kost dat?", "How much is that?"),
      m("Nee, dat was het.", "No, that's everything.", { note: "Answer to 'Anders nog iets?'" }),
      m("Wat krijgt u van me?", "What do I owe you?"),
    ],
  },
  {
    unit: 4, position: 2, kind: "phrases", cefr: "A1",
    title: "In de supermarkt", title_en: "At the supermarket",
    tip_en:
      "At the till you'll almost always hear 'Heeft u een bonuskaart?' (loyalty card?) and 'Wilt u het bonnetje?' (receipt?). **Pinnen** means paying by card.",
    xp: 20, minutes: 5,
    items: [
      m("Waar vind ik de melk?", "Where can I find the milk?"),
      m("Nee, die heb ik niet.", "No, I don't have one.", { note: "Answer to 'Heeft u een bonuskaart?'" }),
      m("Ik wil graag pinnen.", "I'd like to pay by card."),
      m("Mag ik een tasje?", "Can I have a bag?"),
      m("Het bonnetje hoeft niet, dank u.", "I don't need the receipt, thanks."),
    ],
  },
  {
    unit: 4, position: 3, kind: "phrases", cefr: "A1",
    title: "Koffie bestellen", title_en: "Ordering coffee",
    tip_en: "'Voor hier' is to drink in; 'om mee te nemen' is to take away.",
    xp: 20, minutes: 5,
    items: [
      m("Mag ik een cappuccino, alstublieft?", "Could I have a cappuccino, please?"),
      m("Met havermelk, graag.", "With oat milk, please."),
      m("Voor hier.", "To drink here."),
      m("Om mee te nemen.", "To take away."),
      m("Kan ik met mijn telefoon betalen?", "Can I pay with my phone?"),
      m("Mag ik afrekenen?", "Can I pay the bill?"),
    ],
  },
  {
    unit: 4, position: 4, kind: "roleplay", cefr: "A1",
    title: "Bij de bakker", title_en: "Role-play: the bakery",
    situation_en: "Saturday morning at the local bakery. Henk is behind the counter.",
    tip_en: "Use 'u' with the baker. 'Zegt u het maar' means 'what can I get you?'",
    partner: { name: "Henk", voice: V.MALE },
    xp: 30, minutes: 7,
    items: [
      p("Goedemorgen! Zegt u het maar.", "Good morning! What can I get you?", "'Zegt u het maar' = go ahead, tell me."),
      u("Goedemorgen! Mag ik een volkoren brood, alstublieft?", "Good morning! May I have a wholemeal loaf, please?", "Greet him and ask for a wholemeal loaf."),
      p("Natuurlijk. Wilt u het gesneden?", "Of course. Would you like it sliced?"),
      u("Ja, graag. En doe maar vier krentenbollen.", "Yes, please. And I'll have four currant buns.", "Say yes and add four currant buns."),
      p("Komt eraan. Anders nog iets?", "Coming up. Anything else?"),
      u("Nee, dat was het. Wat krijgt u van me?", "No, that's everything. What do I owe you?", "Say that's all and ask what you owe."),
      p("Dat is dan zes euro twintig. Wilt u pinnen?", "That'll be six euros twenty. Paying by card?"),
      u("Ja, ik pin. Dank u wel!", "Yes, by card. Thank you!", "Say you'll pay by card and thank him."),
      p("Alstublieft, en nog een fijne dag!", "Here you are, and have a nice day!"),
      u("Dank u, insgelijks!", "Thanks, likewise!", "Thank him and say 'likewise'.", "'Insgelijks' = likewise."),
    ],
  },
  {
    unit: 4, position: 5, kind: "roleplay", cefr: "A1",
    title: "In het café", title_en: "Role-play: the café",
    situation_en: "You're ordering a coffee to take away. Noor, the barista, is friendly and informal.",
    tip_en: "Baristas usually use 'je'. You can too.",
    partner: { name: "Noor", voice: V.FEMALE_A },
    xp: 30, minutes: 6,
    items: [
      p("Hoi! Wat mag het zijn?", "Hi! What'll it be?"),
      u("Hoi! Mag ik een latte met havermelk?", "Hi! Can I have a latte with oat milk?", "Order a latte with oat milk."),
      p("Zeker. Groot of klein?", "Sure. Large or small?"),
      u("Klein, graag.", "Small, please.", "Ask for a small one."),
      p("Is het voor hier of om mee te nemen?", "Is it for here or to take away?"),
      u("Om mee te nemen, alsjeblieft.", "To take away, please.", "Say it's to take away."),
      p("Vier euro tien. Pinnen?", "Four euros ten. Card?"),
      u("Ja, kan ik contactloos betalen?", "Yes, can I pay contactless?", "Ask if you can pay contactless."),
      p("Ja hoor, houd je pas maar tegen het apparaat.", "Sure, just hold your card against the reader."),
      u("Top, dank je wel!", "Great, thanks!", "Say great and thank her."),
    ],
  },

  /* ══════════ Unit 5 · Onderweg & afspraken ══════════ */
  {
    unit: 5, position: 1, kind: "phrases", cefr: "A2",
    title: "Op het station", title_en: "At the station",
    tip_en: "A 'spoor' is a platform. 'Overstappen' means to change trains.",
    xp: 20, minutes: 5,
    items: [
      m("Waar is spoor vijf?", "Where is platform five?"),
      m("Gaat deze trein naar Utrecht Centraal?", "Does this train go to Utrecht Centraal?"),
      m("Moet ik overstappen?", "Do I have to change trains?"),
      m("Hoe laat vertrekt de volgende trein?", "When does the next train leave?"),
      m("Is deze plek nog vrij?", "Is this seat free?"),
      m("Mijn trein heeft vertraging.", "My train is delayed."),
    ],
  },
  {
    unit: 5, position: 2, kind: "phrases", cefr: "A2",
    title: "Bij de huisarts", title_en: "At the GP",
    tip_en: "**Last hebben van** is the everyday way to say something is bothering you: 'Ik heb last van mijn rug.'",
    xp: 20, minutes: 5,
    items: [
      m("Ik wil graag een afspraak maken.", "I'd like to make an appointment."),
      m("Ik heb sinds drie dagen koorts.", "I've had a fever for three days."),
      m("Ik heb last van mijn rug.", "My back is bothering me."),
      m("Het doet pijn als ik slik.", "It hurts when I swallow."),
      m("Kan ik vandaag nog langskomen?", "Can I come in today?"),
      m("Is het ernstig?", "Is it serious?"),
    ],
  },
  {
    unit: 5, position: 3, kind: "phrases", cefr: "A2",
    title: "Bij de apotheek", title_en: "At the pharmacy",
    tip_en: "Prescriptions are usually sent straight to your pharmacy; you just come to collect ('ophalen').",
    xp: 20, minutes: 5,
    items: [
      m("Ik kom een recept ophalen.", "I'm here to pick up a prescription."),
      m("Hoe vaak moet ik dit innemen?", "How often do I take this?"),
      m("Voor of na het eten?", "Before or after meals?"),
      m("Heeft u iets tegen hoofdpijn?", "Do you have anything for a headache?"),
      m("Kan ik dit combineren met paracetamol?", "Can I combine this with paracetamol?"),
    ],
  },
  {
    unit: 5, position: 4, kind: "roleplay", cefr: "A2",
    title: "De huisarts bellen", title_en: "Role-play: phoning the GP",
    situation_en: "You're ill and phone your GP practice to get an appointment. Mirjam, the assistant, answers.",
    tip_en: "Practices always ask for your date of birth first. Years are said as two numbers: 1990 = 'negentien negentig'.",
    partner: { name: "Mirjam", voice: V.FEMALE_B },
    xp: 30, minutes: 7,
    items: [
      p("Huisartsenpraktijk De Linde, met Mirjam. Waarmee kan ik u helpen?", "De Linde GP practice, Mirjam speaking. How can I help you?"),
      u("Goedemorgen, ik wil graag een afspraak maken.", "Good morning, I'd like to make an appointment.", "Say good morning and that you'd like an appointment."),
      p("Natuurlijk. Wat is uw geboortedatum?", "Of course. What's your date of birth?"),
      u("Dat is vijf mei, negentien negentig.", "It's the fifth of May, nineteen ninety.", "Give your birth date: 5 May 1990."),
      p("Dank u. En waar gaat het om?", "Thank you. And what's it about?"),
      u("Ik heb al drie dagen koorts en keelpijn.", "I've had a fever and sore throat for three days.", "Say you've had a fever and sore throat for three days."),
      p("Vervelend. Heeft u ook moeite met slikken?", "That's unpleasant. Do you also have trouble swallowing?"),
      u("Ja, het doet pijn als ik slik.", "Yes, it hurts when I swallow.", "Say yes, it hurts when you swallow."),
      p("Dan kunt u vanmiddag om tien over drie komen. Lukt dat?", "Then you can come this afternoon at ten past three. Does that work?", "'Tien over drie' = 3:10."),
      u("Ja, dat lukt. Tien over drie, prima.", "Yes, that works. Ten past three, fine.", "Confirm 3:10 works."),
      p("Goed, tot vanmiddag. Beterschap!", "Good, see you this afternoon. Get well soon!"),
      u("Dank u wel, tot straks.", "Thank you, see you later.", "Thank her and say see you later."),
    ],
  },
  {
    unit: 5, position: 5, kind: "roleplay", cefr: "A2",
    title: "Op het station", title_en: "Role-play: at the station",
    situation_en: "You need to get to The Hague and ask an NS employee for help.",
    tip_en: "'Kwart over twee' = 2:15. 'Half drie' = 2:30 (half *to* three!).",
    partner: { name: "Daan", voice: V.MALE },
    xp: 30, minutes: 6,
    items: [
      p("Goedemiddag, kan ik u helpen?", "Good afternoon, can I help you?"),
      u("Ja, graag. Hoe kom ik in Den Haag Centraal?", "Yes, please. How do I get to Den Haag Centraal?", "Ask how to get to Den Haag Centraal."),
      p("Neem de intercity van spoor zeven. Die vertrekt om kwart over twee.", "Take the intercity from platform seven. It leaves at quarter past two."),
      u("Moet ik ergens overstappen?", "Do I need to change anywhere?", "Ask if you need to change trains."),
      p("Nee, die rijdt direct. U bent er binnen veertig minuten.", "No, it's direct. You'll be there within forty minutes."),
      u("Fijn. En kan ik inchecken met mijn bankpas?", "Great. And can I check in with my bank card?", "Ask if you can check in with your bank card."),
      p("Ja hoor, gewoon bij het poortje met uw pas inchecken.", "Yes, just check in with your card at the gate."),
      u("Super, bedankt voor de hulp!", "Great, thanks for the help!", "Thank him for the help."),
      p("Graag gedaan, goede reis!", "You're welcome, have a good trip!"),
    ],
  },

  /* ══════════ Unit 6 · Thuis & werk ══════════ */
  {
    unit: 6, position: 1, kind: "phrases", cefr: "A2",
    title: "Op het werk", title_en: "At work",
    tip_en: "Dutch offices are informal: first names and 'je' with almost everyone, including your manager.",
    xp: 20, minutes: 5,
    items: [
      m("Zullen we even koffie halen?", "Shall we grab a coffee?"),
      m("Hoe was je weekend?", "How was your weekend?"),
      m("Ik werk vandaag thuis.", "I'm working from home today."),
      m("Kun je dat even naar me mailen?", "Could you email that to me?"),
      m("Ik ben het met je eens.", "I agree with you."),
      m("Daar kom ik later op terug.", "I'll get back to you on that."),
    ],
  },
  {
    unit: 6, position: 2, kind: "phrases", cefr: "A2",
    title: "Problemen in huis", title_en: "Problems at home",
    tip_en: "**Het doet het niet** ('it doesn't work') covers almost every broken appliance.",
    xp: 20, minutes: 5,
    items: [
      m("De verwarming doet het niet.", "The heating isn't working."),
      m("Er is een lekkage in de badkamer.", "There's a leak in the bathroom."),
      m("Wanneer kan de monteur langskomen?", "When can the engineer come round?"),
      m("Ik ben morgen de hele dag thuis.", "I'm home all day tomorrow."),
      m("Kunt u dat per e-mail bevestigen?", "Could you confirm that by email?"),
    ],
  },
  {
    unit: 6, position: 3, kind: "roleplay", cefr: "B1",
    title: "Een lekkage melden", title_en: "Role-play: reporting a leak",
    situation_en: "Water is coming through your bathroom ceiling. You phone your landlord, Mr Van Dijk.",
    tip_en: "Be clear and specific, and always ask for written confirmation of repair appointments.",
    partner: { name: "Meneer Van Dijk", voice: V.MALE },
    xp: 30, minutes: 7,
    items: [
      p("Met Peter van Dijk.", "Peter van Dijk speaking.", "Dutch people answer the phone with their name: 'Met…'."),
      u("Goedemiddag, u spreekt met de huurder van Kerkstraat acht.", "Good afternoon, this is the tenant at Kerkstraat 8.", "Say good afternoon and that you're the tenant at Kerkstraat 8."),
      p("O, hallo. Wat kan ik voor u doen?", "Oh, hello. What can I do for you?"),
      u("Er is een lekkage in de badkamer. Er komt water door het plafond.", "There's a leak in the bathroom. Water is coming through the ceiling.", "Report a leak: water through the bathroom ceiling."),
      p("Dat is vervelend. Sinds wanneer is dat?", "That's annoying. Since when?"),
      u("Sinds gisteravond. Het wordt steeds erger.", "Since last night. It's getting worse.", "Say since last night and it's getting worse."),
      p("Ik stuur morgenochtend een loodgieter. Bent u dan thuis?", "I'll send a plumber tomorrow morning. Will you be home?"),
      u("Ja, ik ben de hele ochtend thuis.", "Yes, I'm home all morning.", "Say you're home all morning."),
      p("Prima, hij komt tussen negen en twaalf.", "Fine, he'll come between nine and twelve."),
      u("Fijn. Kunt u dat even per e-mail bevestigen?", "Great. Could you confirm that by email?", "Ask him to confirm by email."),
      p("Doe ik. Tot ziens.", "Will do. Goodbye."),
      u("Dank u wel, tot ziens.", "Thank you, goodbye.", "Thank him and say goodbye."),
    ],
  },
  {
    unit: 6, position: 4, kind: "roleplay", cefr: "B1",
    title: "Bij de koffieautomaat", title_en: "Role-play: coffee with a colleague",
    situation_en: "Monday morning at the office coffee machine with your colleague Lisa.",
    tip_en: "A 'borrel' is after-work drinks. Saying yes is the fastest way into a Dutch team.",
    partner: { name: "Lisa", voice: V.FEMALE_A },
    xp: 30, minutes: 7,
    items: [
      p("Hé, goedemorgen! Ook koffie?", "Hey, good morning! Coffee too?"),
      u("Ja, lekker. Hoe was je weekend?", "Yes, lovely. How was your weekend?", "Say yes please and ask about her weekend."),
      p("Heel gezellig, we zijn naar het strand geweest. En jij?", "Really nice, we went to the beach. And you?"),
      u("Rustig. Ik heb vooral Nederlands geoefend.", "Quiet. I mostly practised Dutch.", "Say it was quiet and you mostly practised Dutch."),
      p("Echt? Je spreekt het al best goed, hoor!", "Really? You already speak it pretty well!"),
      u("Dank je! Ik vind de g nog steeds lastig.", "Thanks! I still find the g difficult.", "Thank her and say you still find the g hard."),
      p("Haha, dat snap ik. Ga je vrijdag mee naar de borrel?", "Haha, I get that. Are you coming to the drinks on Friday?"),
      u("Ja, leuk! Hoe laat begint het?", "Yes, fun! What time does it start?", "Say yes and ask what time it starts."),
      p("Om vijf uur, in de kantine.", "At five, in the canteen."),
      u("Top, dan zie ik je vrijdag!", "Great, see you Friday then!", "Say great, see you Friday."),
    ],
  },
];

async function main() {
  const { data: existingRaw, error: exErr } = await supabase
    .from("speaking_tasks")
    .select("id, unit, position");
  if (exErr) throw exErr;
  const existing = new Set(
    ((existingRaw ?? []) as { unit: number; position: number }[]).map((r) => `${r.unit}-${r.position}`),
  );

  const toInsert = TASKS.filter((t) => !existing.has(`${t.unit}-${t.position}`));
  console.log(`${existing.size} task(s) already seeded. Inserting ${toInsert.length}…`);

  for (const t of toInsert) {
    const { data, error } = await supabase
      .from("speaking_tasks")
      .insert({
        unit: t.unit,
        position: t.position,
        kind: t.kind,
        cefr: t.cefr,
        title: t.title,
        title_en: t.title_en,
        situation_en: t.situation_en ?? null,
        tip_en: t.tip_en ?? null,
        partner: t.partner ?? null,
        xp_reward: t.xp,
        estimated_minutes: t.minutes,
      })
      .select("id")
      .single();
    if (error || !data) {
      console.error(`✗ U${t.unit}.${t.position} ${t.title}:`, error?.message);
      continue;
    }
    const taskId = (data as { id: number }).id;

    const items = t.items.map((it, idx) => ({
      task_id: taskId,
      position: idx + 1,
      role: it.role,
      text_nl: it.nl,
      text_en: it.en,
      cue_en: it.cue ?? null,
      note_en: it.note ?? null,
      // Partner lines aren't scored, so they carry no sound tags.
      focus_sounds: it.role === "partner" ? [] : it.sounds ?? soundsInText(it.nl),
      voice: it.role === "partner" ? t.partner?.voice ?? null : null,
    }));
    const { error: itemsErr } = await supabase.from("speaking_items").insert(items);
    if (itemsErr) {
      console.error(`✗ items for U${t.unit}.${t.position}:`, itemsErr.message);
      continue;
    }
    console.log(`✓ U${t.unit}.${t.position} ${t.kind.padEnd(8)} ${t.title} (id=${taskId}, ${items.length} items)`);
  }

  console.log("Done. Now generate audio: scripts/generate-speaking-audio.ts");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
