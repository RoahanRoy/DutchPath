import { buildCourse } from "./build";
import type { UnitDraft } from "./types";
import { NL_UNITS_07_28 } from "./nl-units-07-28";
import { NL_UNITS_29_50 } from "./nl-units-29-50";

/**
 * Everyday Dutch, from zero. Separate from the Inburgering exam lessons
 * (those live in the `lessons` table and stay on the exam path): this course
 * is for daily life, at the pace of the other languages.
 *
 * 50 units, zero to B1. Append new lessons and units at the end: keys are
 * positional.
 */
const drafts: UnitDraft[] = [
  /* ───────────────────────── Unit 1 ───────────────────────── */
  {
    title: "Hallo!",
    title_en: "Hello!",
    icon: "wave",
    goal: "Greet people and introduce yourself",
    lessons: [
      {
        title: "Hoi!",
        title_en: "Greetings",
        tip: "**Hoi** and **doei** are casual; **hallo** works everywhere. The Dutch **g** is a throaty breath, like the *ch* in Scottish 'loch'.",
        words: [
          { text: "hallo", en: "hello" },
          { text: "hoi", en: "hi" },
          { text: "goedemorgen", en: "good morning" },
          { text: "goedemiddag", en: "good afternoon" },
          { text: "goedenavond", en: "good evening" },
          { text: "doei", en: "bye (casual)" },
          { text: "tot ziens", en: "goodbye" },
        ],
        phrases: [
          { text: "Hoi, hoe gaat het?", en: "Hi, how are you?" },
          { text: "Goed, dank je.", en: "Good, thanks." },
          { text: "Tot morgen!", en: "See you tomorrow!" },
          { text: "Goedemorgen, mevrouw.", en: "Good morning, madam." },
        ],
      },
      {
        title: "Ik heet …",
        title_en: "About me",
        tip: "Dutch puts the verb second: *Ik woon in Utrecht*. In a question, the verb moves to the front: *Woon jij in Utrecht?*",
        words: [
          { text: "ik", en: "I" },
          { text: "jij", en: "you (casual)" },
          { text: "de naam", en: "the name" },
          { text: "heten", en: "to be called" },
          { text: "komen", en: "to come" },
          { text: "wonen", en: "to live (somewhere)" },
        ],
        phrases: [
          { text: "Ik heet Sam.", en: "My name is Sam." },
          { text: "Hoe heet jij?", en: "What's your name?" },
          { text: "Ik kom uit India.", en: "I'm from India." },
          { text: "Ik woon in Amsterdam.", en: "I live in Amsterdam." },
        ],
      },
      {
        title: "Dank je wel",
        title_en: "Please and thanks",
        tip: "**U** is the polite 'you', for strangers and officials; **je/jij** is for friends and most colleagues. So: *dank u wel* or *dank je wel*. **Alstublieft** also means 'here you are'.",
        words: [
          { text: "alstublieft", en: "please (polite); here you are", alts: ["alsjeblieft"] },
          { text: "alsjeblieft", en: "please (casual)" },
          { text: "dank u wel", en: "thank you (polite)" },
          { text: "dank je wel", en: "thank you (casual)" },
          { text: "pardon", en: "excuse me" },
          { text: "graag gedaan", en: "you're welcome" },
        ],
        phrases: [
          { text: "Dank je wel!", en: "Thank you!" },
          { text: "Graag gedaan.", en: "You're welcome." },
          { text: "Pardon, waar is het station?", en: "Excuse me, where is the station?" },
          { text: "Een koffie, alstublieft.", en: "A coffee, please." },
        ],
      },
      {
        title: "Een, twee, drie",
        title_en: "Numbers 1–10",
        tip: "From 21 on, Dutch numbers flip: 21 is *eenentwintig*, 'one-and-twenty'.",
        words: [
          { text: "een", en: "one" },
          { text: "twee", en: "two" },
          { text: "drie", en: "three" },
          { text: "vier", en: "four" },
          { text: "vijf", en: "five" },
          { text: "zes", en: "six" },
          { text: "zeven", en: "seven" },
          { text: "acht", en: "eight" },
          { text: "negen", en: "nine" },
          { text: "tien", en: "ten" },
        ],
        phrases: [
          { text: "Twee koffie, alstublieft.", en: "Two coffees, please." },
          { text: "Het kost vijf euro.", en: "It costs five euros." },
          { text: "Het is negen uur.", en: "It's nine o'clock." },
        ],
      },
    ],
  },

  /* ───────────────────────── Unit 2 ───────────────────────── */
  {
    title: "In het café",
    title_en: "At the café",
    icon: "cup",
    goal: "Order, pay and talk about food",
    lessons: [
      {
        title: "Ik wil graag …",
        title_en: "Ordering",
        tip: "*Ik wil graag* is the polite 'I'd like'. **Graag** alone means 'gladly' and softens any request: *Een thee, graag.*",
        words: [
          { text: "de koffie", en: "the coffee" },
          { text: "de thee", en: "the tea" },
          { text: "het water", en: "the water" },
          { text: "de melk", en: "the milk" },
          { text: "de suiker", en: "the sugar" },
          { text: "graag", en: "gladly; please" },
        ],
        phrases: [
          { text: "Ik wil graag een koffie.", en: "I'd like a coffee." },
          { text: "Een thee met melk, graag.", en: "A tea with milk, please." },
          { text: "Zonder suiker, alstublieft.", en: "Without sugar, please." },
          { text: "Mag ik een water?", en: "Can I have a water?" },
        ],
      },
      {
        title: "Mag ik de rekening?",
        title_en: "Paying",
        tip: "**Pinnen** is paying by debit card. Plenty of places only take cards: look for *pinnen only* at the till.",
        words: [
          { text: "de rekening", en: "the bill" },
          { text: "betalen", en: "to pay" },
          { text: "pinnen", en: "to pay by card" },
          { text: "contant", en: "(in) cash" },
          { text: "hoeveel", en: "how much, how many" },
          { text: "kosten", en: "to cost" },
        ],
        phrases: [
          { text: "Mag ik de rekening?", en: "Can I have the bill?" },
          { text: "Kan ik pinnen?", en: "Can I pay by card?" },
          { text: "Hoeveel kost het?", en: "How much is it?" },
          { text: "Ik betaal contant.", en: "I'm paying cash." },
        ],
      },
      {
        title: "Lekker!",
        title_en: "Food",
        tip: "Nouns take **de** or **het**. Most take *de*; small things ending in **-je** always take *het*: *het broodje*.",
        words: [
          { text: "het broodje", en: "the (bread) roll" },
          { text: "de kaas", en: "the cheese" },
          { text: "lekker", en: "tasty, nice" },
          { text: "de appeltaart", en: "the apple pie" },
          { text: "het ontbijt", en: "the breakfast" },
          { text: "nemen", en: "to take, to have (food)" },
        ],
        phrases: [
          { text: "Een broodje kaas, graag.", en: "A cheese roll, please." },
          { text: "Dat is lekker!", en: "That's tasty!" },
          { text: "Ik neem de appeltaart.", en: "I'll have the apple pie." },
          { text: "Wat eet je als ontbijt?", en: "What do you have for breakfast?" },
        ],
      },
    ],
  },

  /* ───────────────────────── Unit 3 ───────────────────────── */
  {
    title: "Onderweg",
    title_en: "Getting around",
    icon: "map",
    goal: "Ask the way, take the train, tell the time",
    lessons: [
      {
        title: "Waar is …?",
        title_en: "Directions",
        tip: "Instructions open with the verb: *Ga rechtdoor*, *Neem de tweede straat*.",
        words: [
          { text: "links", en: "left" },
          { text: "rechts", en: "right" },
          { text: "rechtdoor", en: "straight on" },
          { text: "waar", en: "where" },
          { text: "het station", en: "the station" },
          { text: "de straat", en: "the street" },
        ],
        phrases: [
          { text: "Waar is het station?", en: "Where is the station?" },
          { text: "Ga rechtdoor.", en: "Go straight on." },
          { text: "Het is links.", en: "It's on the left." },
          { text: "Neem de tweede straat rechts.", en: "Take the second street on the right." },
        ],
      },
      {
        title: "Met de trein",
        title_en: "Transport",
        tip: "Tap your card when you get on *and* off: **inchecken** and **uitchecken**. Forget to check out and you pay a high boarding fare.",
        words: [
          { text: "de trein", en: "the train" },
          { text: "de tram", en: "the tram" },
          { text: "de bus", en: "the bus" },
          { text: "de fiets", en: "the bike" },
          { text: "inchecken", en: "to check in (tap on)" },
          { text: "de vertraging", en: "the delay" },
        ],
        phrases: [
          { text: "Ik ga met de fiets.", en: "I'm going by bike." },
          { text: "Waar stopt de tram?", en: "Where does the tram stop?" },
          { text: "Vergeet niet in te checken.", en: "Don't forget to check in." },
          { text: "De trein heeft vertraging.", en: "The train is delayed." },
        ],
      },
      {
        title: "Hoe laat is het?",
        title_en: "Time",
        tip: "**Half drie** means *half to three*: 2:30, not 3:30. The Dutch count towards the next hour.",
        words: [
          { text: "vandaag", en: "today" },
          { text: "morgen", en: "tomorrow; morning" },
          { text: "gisteren", en: "yesterday" },
          { text: "laat", en: "late" },
          { text: "vroeg", en: "early" },
          { text: "half", en: "half" },
        ],
        phrases: [
          { text: "Hoe laat is het?", en: "What time is it?" },
          { text: "Het is half drie.", en: "It's half past two." },
          { text: "Ik kom morgen.", en: "I'm coming tomorrow." },
          { text: "Ik ben te laat.", en: "I'm late." },
        ],
      },
    ],
  },
  /* ───────────────────────── Unit 4 ───────────────────────── */
  {
    title: "Thuis",
    title_en: "At home",
    icon: "home",
    goal: "Your day, your home and the weather",
    lessons: [
      {
        title: "Ik sta op",
        title_en: "Daily routine",
        tip: "Some verbs split in two: **opstaan** becomes *Ik sta om zeven uur op*. The small part (*op*) moves to the end of the sentence.",
        words: [
          { text: "opstaan", en: "to get up" },
          { text: "werken", en: "to work" },
          { text: "eten", en: "to eat" },
          { text: "drinken", en: "to drink" },
          { text: "slapen", en: "to sleep" },
          { text: "koken", en: "to cook" },
        ],
        phrases: [
          { text: "Ik sta om zeven uur op.", en: "I get up at seven." },
          { text: "Ik werk vandaag thuis.", en: "I'm working from home today." },
          { text: "Wat eten we vanavond?", en: "What are we eating tonight?" },
          { text: "Ik kook vanavond.", en: "I'm cooking tonight." },
        ],
      },
      {
        title: "Mijn huis",
        title_en: "The home",
        tip: "*Het huis*, but *de keuken*: learn each noun with its article. In the plural every noun takes **de**: *de huizen*.",
        words: [
          { text: "het huis", en: "the house" },
          { text: "de keuken", en: "the kitchen" },
          { text: "de badkamer", en: "the bathroom" },
          { text: "de slaapkamer", en: "the bedroom" },
          { text: "de woonkamer", en: "the living room" },
          { text: "de deur", en: "the door" },
        ],
        phrases: [
          { text: "Waar is de badkamer?", en: "Where is the bathroom?" },
          { text: "De keuken is klein.", en: "The kitchen is small." },
          { text: "Doe de deur dicht, alsjeblieft.", en: "Close the door, please." },
          { text: "Ik woon in een appartement.", en: "I live in a flat." },
        ],
      },
      {
        title: "Het regent",
        title_en: "The weather",
        tip: "Expect weather talk every day. *Het regent* (it's raining) starts with **het**, just like English 'it'.",
        words: [
          { text: "het weer", en: "the weather" },
          { text: "de regen", en: "the rain" },
          { text: "de zon", en: "the sun" },
          { text: "de wind", en: "the wind" },
          { text: "koud", en: "cold" },
          { text: "warm", en: "warm" },
        ],
        phrases: [
          { text: "Het regent weer.", en: "It's raining again." },
          { text: "Wat een mooi weer!", en: "What lovely weather!" },
          { text: "Het is koud vandaag.", en: "It's cold today." },
          { text: "Neem een jas mee.", en: "Take a coat with you." },
        ],
      },
    ],
  },

  /* ───────────────────────── Unit 5 ───────────────────────── */
  {
    title: "Boodschappen",
    title_en: "Errands",
    icon: "euro",
    goal: "Shop, compare and see a doctor",
    lessons: [
      {
        title: "In de supermarkt",
        title_en: "At the supermarket",
        tip: "At the till you'll often hear *Wilt u het bonnetje?* (do you want the receipt?). A friendly *nee, dank u* is all you need.",
        words: [
          { text: "het brood", en: "the bread" },
          { text: "de groente", en: "the vegetables" },
          { text: "het fruit", en: "the fruit" },
          { text: "de appel", en: "the apple" },
          { text: "de tas", en: "the bag" },
          { text: "de kassa", en: "the checkout" },
        ],
        phrases: [
          { text: "Heeft u een tas nodig?", en: "Do you need a bag?" },
          { text: "Waar vind ik de melk?", en: "Where do I find the milk?" },
          { text: "Ik zoek de kassa.", en: "I'm looking for the checkout." },
          { text: "Een kilo appels, graag.", en: "A kilo of apples, please." },
        ],
      },
      {
        title: "Te duur!",
        title_en: "Sizes, prices, colours",
        tip: "An adjective before a noun usually gets **-e**: *een rode jas*, *de grote tas*. After *is* it stays bare: *de jas is rood*.",
        words: [
          { text: "groot", en: "big" },
          { text: "klein", en: "small" },
          { text: "duur", en: "expensive" },
          { text: "goedkoop", en: "cheap" },
          { text: "rood", en: "red" },
          { text: "blauw", en: "blue" },
        ],
        phrases: [
          { text: "Dat is te duur.", en: "That's too expensive." },
          { text: "Heeft u dit in het blauw?", en: "Do you have this in blue?" },
          { text: "Het is te klein.", en: "It's too small." },
          { text: "Is er korting?", en: "Is there a discount?" },
        ],
      },
      {
        title: "Bij de huisarts",
        title_en: "At the doctor's",
        tip: "In the Netherlands you see your **huisarts** (GP) first, and they refer you on. Many practices want you to call in the morning for a same-day appointment.",
        words: [
          { text: "de huisarts", en: "the GP, family doctor" },
          { text: "de apotheek", en: "the pharmacy" },
          { text: "ziek", en: "ill, sick" },
          { text: "de pijn", en: "the pain" },
          { text: "de afspraak", en: "the appointment" },
          { text: "het medicijn", en: "the medicine" },
        ],
        phrases: [
          { text: "Ik wil een afspraak maken.", en: "I'd like to make an appointment." },
          { text: "Ik ben ziek.", en: "I'm ill." },
          { text: "Ik heb pijn in mijn rug.", en: "My back hurts." },
          { text: "Waar is de apotheek?", en: "Where is the pharmacy?" },
        ],
      },
    ],
  },

  /* ───────────────────────── Unit 6 ───────────────────────── */
  {
    title: "Mensen",
    title_en: "People",
    icon: "people",
    goal: "Family, work and small talk",
    lessons: [
      {
        title: "Mijn familie",
        title_en: "Family",
        tip: "**Familie** is your wider family; the people you live with are *het gezin*. The plural of *kind* is *kinderen*.",
        words: [
          { text: "de familie", en: "the (extended) family" },
          { text: "de moeder", en: "the mother" },
          { text: "de vader", en: "the father" },
          { text: "de broer", en: "the brother" },
          { text: "de zus", en: "the sister" },
          { text: "het kind", en: "the child" },
        ],
        phrases: [
          { text: "Ik heb een broer en een zus.", en: "I have a brother and a sister." },
          { text: "Mijn moeder woont in India.", en: "My mother lives in India." },
          { text: "Hoeveel kinderen heeft u?", en: "How many children do you have?" },
          { text: "Dit is mijn vader.", en: "This is my father." },
        ],
      },
      {
        title: "Werk en vrije tijd",
        title_en: "Work and free time",
        tip: "**Graag** after a verb means 'like to': *Ik lees graag* is 'I like reading'. A sentence that starts with a time still keeps the verb second: *In het weekend ga ik …*",
        words: [
          { text: "het werk", en: "the work, the job" },
          { text: "de collega", en: "the colleague" },
          { text: "de hobby", en: "the hobby" },
          { text: "sporten", en: "to work out, do sport" },
          { text: "lezen", en: "to read" },
          { text: "het weekend", en: "the weekend" },
        ],
        phrases: [
          { text: "Wat voor werk doe je?", en: "What do you do for work?" },
          { text: "Ik werk als ingenieur.", en: "I work as an engineer." },
          { text: "In het weekend ga ik sporten.", en: "At the weekend I go to the gym." },
          { text: "Ik lees graag.", en: "I like reading." },
        ],
      },
      {
        title: "Gezellig!",
        title_en: "Small talk",
        tip: "**Gezellig** has no English twin: cosy, friendly, a good time together. Use it for a café, an evening or a person.",
        words: [
          { text: "leuk", en: "nice, fun" },
          { text: "gezellig", en: "cosy, sociable, fun together" },
          { text: "ook", en: "also, too" },
          { text: "natuurlijk", en: "of course" },
          { text: "misschien", en: "maybe" },
          { text: "zin hebben in", en: "to feel like (something)" },
        ],
        phrases: [
          { text: "Wat gezellig!", en: "How lovely!" },
          { text: "Heb je zin in koffie?", en: "Do you feel like a coffee?" },
          { text: "Ja, natuurlijk!", en: "Yes, of course!" },
          { text: "Misschien morgen.", en: "Maybe tomorrow." },
        ],
      },
    ],
  },
];

// Units 7–50 (A1 → B1) live in their own files; order is the key order.
export const DUTCH = buildCourse("nl", [...drafts, ...NL_UNITS_07_28, ...NL_UNITS_29_50]);
