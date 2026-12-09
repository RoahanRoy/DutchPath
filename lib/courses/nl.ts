import { buildCourse } from "./build";
import type { UnitDraft } from "./types";

/**
 * Everyday Dutch, from zero. Separate from the Inburgering exam lessons
 * (those live in the `lessons` table and stay on the exam path): this course
 * is for daily life, at the pace of the other languages.
 *
 * Append new lessons and units at the end: keys are positional.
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
];

export const DUTCH = buildCourse("nl", drafts);
