/**
 * The Spanish (Español) course: a beginner (A1) path in Spain Spanish.
 *
 * Like KNM's question bank, the content lives in code rather than in
 * reference tables: it is versioned with the UI that renders it, needs no
 * seed step, and audio comes from the device's own Spanish voice, so there is
 * nothing to pre-render. Only the learner's progress is stored
 * (`user_spanish_progress`, `user_spanish_words`), keyed by the stable
 * `lesson.key` ("u1-l1") and `wordKey(word)` strings defined here.
 *
 * Changing a word's `es` text changes its key and orphans its review history,
 * so fix typos sparingly once a lesson has shipped.
 *
 * Pure data + helpers, no React and no Supabase: safe to import from server
 * and client components alike.
 */

export type SpanishWord = {
  es: string;
  en: string;
  /** shown on the intro card: regional variants, gender quirks */
  note?: string;
  /** other Spanish spellings accepted when typing */
  alts?: string[];
};

export type SpanishPhrase = {
  es: string;
  en: string;
};

export type SpanishLesson = {
  key: string;
  unit: number;
  position: number;
  title: string;
  title_en: string;
  /** a short grammar / culture note; supports **bold** and *italic* */
  tip?: string;
  words: SpanishWord[];
  phrases: SpanishPhrase[];
  xp_reward: number;
};

export type SpanishUnit = {
  n: number;
  title: string;
  title_en: string;
  icon: string;
  lessons: SpanishLesson[];
};

type LessonDraft = Omit<SpanishLesson, "key" | "unit" | "position" | "xp_reward">;
type UnitDraft = { title: string; title_en: string; icon: string; lessons: LessonDraft[] };

const XP_PER_LESSON = 15;

const DRAFT: UnitDraft[] = [
  /* ───────────────────────── Unit 1 ───────────────────────── */
  {
    title: "Saludos",
    title_en: "Greetings",
    icon: "waving_hand",
    lessons: [
      {
        title: "¡Hola!",
        title_en: "Hello!",
        tip: "Spanish questions and exclamations open with an upside-down mark: **¿** and **¡**. Spelling is phonetic, so every letter is said, except **h**, which is always silent: *hola* sounds like 'ola'.",
        words: [
          { es: "hola", en: "hello / hi" },
          { es: "adiós", en: "goodbye" },
          { es: "gracias", en: "thank you / thanks" },
          { es: "por favor", en: "please" },
          { es: "sí", en: "yes", note: "With an accent. Without one, *si* means 'if'." },
          { es: "no", en: "no / not" },
          { es: "y", en: "and" },
        ],
        phrases: [
          { es: "Sí, por favor.", en: "Yes, please." },
          { es: "No, gracias.", en: "No, thank you." },
          { es: "Hola y adiós.", en: "Hello and goodbye." },
          { es: "Gracias, adiós.", en: "Thanks, goodbye." },
        ],
      },
      {
        title: "Buenos días",
        title_en: "Good morning",
        tip: "Say *buenos días* until lunch (around 2 pm in Spain), *buenas tardes* until it gets dark, and *buenas noches* after that, both to greet someone and to say good night.",
        words: [
          { es: "buenos días", en: "good morning" },
          { es: "buenas tardes", en: "good afternoon" },
          { es: "buenas noches", en: "good evening / good night" },
          { es: "señor", en: "sir / Mr" },
          { es: "señora", en: "madam / Mrs" },
          { es: "hasta luego", en: "see you later" },
        ],
        phrases: [
          { es: "Buenos días, señor.", en: "Good morning, sir." },
          { es: "Buenas tardes, señora.", en: "Good afternoon, madam." },
          { es: "Buenas noches y gracias.", en: "Good night and thank you." },
          { es: "Adiós, hasta luego.", en: "Goodbye, see you later." },
        ],
      },
      {
        title: "¿Qué tal?",
        title_en: "How are you?",
        tip: "**Estoy** comes from *estar*, the verb for how you are right now: *estoy bien* = I'm fine. You'll meet its sibling *ser*, for what you are, in the next lessons.",
        words: [
          { es: "¿qué tal?", en: "how are you? / how's it going?" },
          { es: "bien", en: "well / fine" },
          { es: "muy", en: "very" },
          { es: "mal", en: "badly / unwell" },
          { es: "¿y tú?", en: "and you?" },
          { es: "estoy", en: "I am (feeling)" },
        ],
        phrases: [
          { es: "Hola, ¿qué tal?", en: "Hi, how are you?" },
          { es: "Estoy muy bien, gracias.", en: "I'm very well, thank you." },
          { es: "Bien, ¿y tú?", en: "Fine, and you?" },
          { es: "Estoy mal.", en: "I'm not well." },
        ],
      },
      {
        title: "Me llamo…",
        title_en: "My name is…",
        tip: "*Me llamo* literally means 'I call myself'. Spanish usually drops **yo**: *soy Pablo* sounds more natural than *yo soy Pablo*. Use **tú** with friends, family and people your age.",
        words: [
          { es: "me llamo", en: "my name is" },
          { es: "¿cómo te llamas?", en: "what's your name?" },
          { es: "mucho gusto", en: "nice to meet you" },
          { es: "soy", en: "I am" },
          { es: "yo", en: "I" },
          { es: "tú", en: "you", note: "With an accent. Without one, *tu* means 'your'." },
        ],
        phrases: [
          { es: "Me llamo Ana.", en: "My name is Ana." },
          { es: "Hola, soy Pablo.", en: "Hi, I'm Pablo." },
          { es: "¿Cómo te llamas?", en: "What's your name?" },
          { es: "Mucho gusto, Ana.", en: "Nice to meet you, Ana." },
        ],
      },
    ],
  },

  /* ───────────────────────── Unit 2 ───────────────────────── */
  {
    title: "Personas",
    title_en: "People",
    icon: "group",
    lessons: [
      {
        title: "¿De dónde eres?",
        title_en: "Where are you from?",
        tip: "**Eres** is the *tú* form of *ser* (to be): *soy* (I am), *eres* (you are), *es* (he / she is). Use *ser* for where you're from: *soy de España*.",
        words: [
          { es: "¿de dónde eres?", en: "where are you from?" },
          { es: "de", en: "from / of" },
          { es: "España", en: "Spain" },
          { es: "la India", en: "India", note: "Spanish often keeps the article: *la India*.", alts: ["India"] },
          { es: "los Países Bajos", en: "the Netherlands", note: "In everyday speech many people say *Holanda*." },
          { es: "vivo en", en: "I live in" },
        ],
        phrases: [
          { es: "¿De dónde eres?", en: "Where are you from?" },
          { es: "Soy de España.", en: "I'm from Spain." },
          { es: "Soy de la India.", en: "I'm from India." },
          { es: "Vivo en los Países Bajos.", en: "I live in the Netherlands." },
        ],
      },
      {
        title: "La familia",
        title_en: "Family",
        tip: "Every noun is masculine or feminine. **El** goes with masculine nouns (*el padre*), **la** with feminine ones (*la madre*). Learn each noun together with its article.",
        words: [
          { es: "la familia", en: "the family" },
          { es: "la madre", en: "the mother" },
          { es: "el padre", en: "the father" },
          { es: "el hermano", en: "the brother" },
          { es: "la hermana", en: "the sister" },
          { es: "mi", en: "my" },
          { es: "es", en: "is / he is / she is" },
        ],
        phrases: [
          { es: "Es mi madre.", en: "She's my mother." },
          { es: "Es mi hermano.", en: "He's my brother." },
          { es: "Mi padre y mi hermana.", en: "My father and my sister." },
          { es: "Mi familia es de la India.", en: "My family is from India." },
        ],
      },
      {
        title: "Los amigos",
        title_en: "Friends",
        tip: "**Un** and **una** both mean 'a'. Match them to the noun: *un amigo*, *una amiga*. Many nouns for people switch **-o** to **-a** for women.",
        words: [
          { es: "el amigo", en: "the friend (male)" },
          { es: "la amiga", en: "the friend (female)" },
          { es: "tengo", en: "I have" },
          { es: "¿tienes?", en: "do you have?" },
          { es: "un", en: "a (masculine)" },
          { es: "una", en: "a (feminine)" },
        ],
        phrases: [
          { es: "Tengo un hermano.", en: "I have a brother." },
          { es: "¿Tienes una hermana?", en: "Do you have a sister?" },
          { es: "Es mi amiga Ana.", en: "She's my friend Ana." },
          { es: "Tengo una amiga de España.", en: "I have a friend from Spain." },
        ],
      },
      {
        title: "¿Cómo es?",
        title_en: "What's he like?",
        tip: "Adjectives come **after** the noun and agree with it: *un amigo alto*, *una amiga alta*. Adjectives that end in **-e** or a consonant (*grande*, *joven*) are the same for both.",
        words: [
          { es: "alto", en: "tall" },
          { es: "simpático", en: "nice / friendly" },
          { es: "grande", en: "big" },
          { es: "pequeño", en: "small" },
          { es: "joven", en: "young" },
          { es: "también", en: "also / too" },
        ],
        phrases: [
          { es: "Mi hermano es alto.", en: "My brother is tall." },
          { es: "Mi amiga es muy simpática.", en: "My friend is very nice." },
          { es: "Mi familia es grande.", en: "My family is big." },
          { es: "Es joven y simpático.", en: "He's young and friendly." },
        ],
      },
    ],
  },

  /* ───────────────────────── Unit 3 ───────────────────────── */
  {
    title: "Comer y beber",
    title_en: "Food & drink",
    icon: "restaurant",
    lessons: [
      {
        title: "En el café",
        title_en: "At the café",
        tip: "*Quiero* (I want) sounds blunt in English but is perfectly polite in Spain with *por favor*. The opposite of *con* (with) is *sin* (without): *café sin azúcar*.",
        words: [
          { es: "el café", en: "the coffee / the café" },
          { es: "el agua", en: "the water", note: "Feminine, but takes *el* because it starts with a stressed *a*." },
          { es: "el té", en: "the tea" },
          { es: "la leche", en: "the milk" },
          { es: "quiero", en: "I want / I'd like" },
          { es: "con", en: "with" },
        ],
        phrases: [
          { es: "Quiero un café, por favor.", en: "I'd like a coffee, please." },
          { es: "Un café con leche.", en: "A coffee with milk." },
          { es: "Quiero agua, por favor.", en: "I'd like water, please." },
          { es: "Un té, gracias.", en: "A tea, thanks." },
        ],
      },
      {
        title: "La comida",
        title_en: "Food",
        tip: "Present-tense 'I' forms usually end in **-o**: *como* (I eat), *bebo* (I drink), *vivo* (I live), *quiero* (I want).",
        words: [
          { es: "el pan", en: "the bread" },
          { es: "la fruta", en: "the fruit" },
          { es: "la manzana", en: "the apple" },
          { es: "el queso", en: "the cheese" },
          { es: "como", en: "I eat" },
          { es: "bebo", en: "I drink" },
        ],
        phrases: [
          { es: "Como pan con queso.", en: "I eat bread with cheese." },
          { es: "Bebo agua.", en: "I drink water." },
          { es: "Quiero una manzana.", en: "I'd like an apple." },
          { es: "Como fruta.", en: "I eat fruit." },
        ],
      },
      {
        title: "En el restaurante",
        title_en: "At the restaurant",
        tip: "Ask for **la cuenta** when you're ready: in Spain the waiter won't bring the bill until you do. *Para mí* means 'for me'.",
        words: [
          { es: "la mesa", en: "the table" },
          { es: "la cuenta", en: "the bill" },
          { es: "el menú", en: "the menu" },
          { es: "para", en: "for" },
          { es: "¿qué desea?", en: "what would you like?" },
          { es: "la cerveza", en: "the beer" },
        ],
        phrases: [
          { es: "Una mesa, por favor.", en: "A table, please." },
          { es: "La cuenta, por favor.", en: "The bill, please." },
          { es: "¿Qué desea, señora?", en: "What would you like, madam?" },
          { es: "Para mí, una cerveza.", en: "A beer for me." },
        ],
      },
      {
        title: "Me gusta",
        title_en: "I like it",
        tip: "*Me gusta* means 'it pleases me', so the thing you like keeps its article: *me gusta **el** café*. Ask someone with *¿te gusta…?*",
        words: [
          { es: "me gusta", en: "I like" },
          { es: "no me gusta", en: "I don't like" },
          { es: "mucho", en: "a lot / much" },
          { es: "el chocolate", en: "the chocolate" },
          { es: "el pescado", en: "the fish (food)" },
          { es: "la carne", en: "the meat" },
        ],
        phrases: [
          { es: "Me gusta mucho el chocolate.", en: "I like chocolate a lot." },
          { es: "No me gusta el pescado.", en: "I don't like fish." },
          { es: "¿Te gusta la carne?", en: "Do you like meat?" },
          { es: "Me gusta el café con leche.", en: "I like coffee with milk." },
        ],
      },
    ],
  },

  /* ───────────────────────── Unit 4 ───────────────────────── */
  {
    title: "Números y tiempo",
    title_en: "Numbers & time",
    icon: "schedule",
    lessons: [
      {
        title: "Uno, dos, tres",
        title_en: "One, two, three",
        tip: "*Uno* shortens to **un** before a masculine noun (*un café*) and becomes **una** before a feminine one (*una mesa*). Plurals add **-s**, or **-es** after a consonant: *dos hermanos*.",
        words: [
          { es: "uno", en: "one" },
          { es: "dos", en: "two" },
          { es: "tres", en: "three" },
          { es: "cuatro", en: "four" },
          { es: "cinco", en: "five" },
          { es: "¿cuántos?", en: "how many?" },
        ],
        phrases: [
          { es: "Tengo dos hermanos.", en: "I have two brothers." },
          { es: "Un café y dos tés.", en: "One coffee and two teas." },
          { es: "¿Cuántos amigos tienes?", en: "How many friends do you have?" },
          { es: "Tres manzanas, por favor.", en: "Three apples, please." },
        ],
      },
      {
        title: "Seis a diez",
        title_en: "Six to ten",
        tip: "*¿Cuánto cuesta?* asks about one thing; for several, say *¿cuánto cuestan?* The answer often starts with *son*: *son ocho euros* (that's eight euros).",
        words: [
          { es: "seis", en: "six" },
          { es: "siete", en: "seven" },
          { es: "ocho", en: "eight" },
          { es: "nueve", en: "nine" },
          { es: "diez", en: "ten" },
          { es: "¿cuánto cuesta?", en: "how much is it?" },
        ],
        phrases: [
          { es: "¿Cuánto cuesta el café?", en: "How much is the coffee?" },
          { es: "Son ocho euros.", en: "That's eight euros." },
          { es: "Cuesta siete euros.", en: "It costs seven euros." },
          { es: "Diez manzanas, por favor.", en: "Ten apples, please." },
        ],
      },
      {
        title: "Los días",
        title_en: "Days of the week",
        tip: "Days aren't capitalised in Spanish. *El lunes* means 'on Monday'; *los lunes* means 'on Mondays'.",
        words: [
          { es: "hoy", en: "today" },
          { es: "lunes", en: "Monday" },
          { es: "martes", en: "Tuesday" },
          { es: "miércoles", en: "Wednesday" },
          { es: "jueves", en: "Thursday" },
          { es: "viernes", en: "Friday" },
        ],
        phrases: [
          { es: "Hoy es viernes.", en: "Today is Friday." },
          { es: "Hoy es miércoles.", en: "Today is Wednesday." },
          { es: "¿Hoy es jueves?", en: "Is today Thursday?" },
          { es: "El martes como con mi madre.", en: "On Tuesday I eat with my mother." },
        ],
      },
      {
        title: "El fin de semana",
        title_en: "The weekend",
        tip: "*Mañana* means 'tomorrow', and *la mañana* means 'the morning': *mañana por la mañana* is 'tomorrow morning'.",
        words: [
          { es: "sábado", en: "Saturday" },
          { es: "domingo", en: "Sunday" },
          { es: "mañana", en: "tomorrow" },
          { es: "la semana", en: "the week" },
          { es: "el fin de semana", en: "the weekend" },
          { es: "¿qué día es hoy?", en: "what day is it today?" },
        ],
        phrases: [
          { es: "¿Qué día es hoy?", en: "What day is it today?" },
          { es: "Hoy es domingo.", en: "Today is Sunday." },
          { es: "Mañana es sábado.", en: "Tomorrow is Saturday." },
          { es: "El sábado como con mi familia.", en: "On Saturday I eat with my family." },
        ],
      },
      {
        title: "¿Qué hora es?",
        title_en: "What time is it?",
        tip: "Use **es la** for one o'clock and **son las** for every other hour, then add *y media* (half past) or *y cuarto* (quarter past). Spain eats late: lunch around 2 pm, dinner after 9.",
        words: [
          { es: "¿qué hora es?", en: "what time is it?" },
          { es: "es la una", en: "it's one o'clock" },
          { es: "son las dos", en: "it's two o'clock" },
          { es: "y media", en: "half past" },
          { es: "y cuarto", en: "quarter past" },
          { es: "a las", en: "at (a time)" },
        ],
        phrases: [
          { es: "¿Qué hora es?", en: "What time is it?" },
          { es: "Son las tres y media.", en: "It's half past three." },
          { es: "Es la una y cuarto.", en: "It's quarter past one." },
          { es: "Como a las dos.", en: "I eat at two." },
        ],
      },
    ],
  },

  /* ───────────────────────── Unit 5 ───────────────────────── */
  {
    title: "Por la ciudad",
    title_en: "Around town",
    icon: "location_city",
    lessons: [
      {
        title: "¿Dónde está?",
        title_en: "Where is it?",
        tip: "Use **está** (from *estar*) for where something is: *el baño está aquí*. Open with **perdón** to get a stranger's attention.",
        words: [
          { es: "¿dónde está?", en: "where is?" },
          { es: "perdón", en: "excuse me / sorry" },
          { es: "el baño", en: "the bathroom / the toilet" },
          { es: "la estación", en: "the station" },
          { es: "el hotel", en: "the hotel", note: "The *h* is silent: 'otel'." },
          { es: "aquí", en: "here" },
          { es: "allí", en: "there" },
        ],
        phrases: [
          { es: "¿Dónde está el baño?", en: "Where is the bathroom?" },
          { es: "Perdón, ¿dónde está la estación?", en: "Excuse me, where is the station?" },
          { es: "El hotel está aquí.", en: "The hotel is here." },
          { es: "La estación está allí.", en: "The station is over there." },
        ],
      },
      {
        title: "A la derecha",
        title_en: "Directions",
        tip: "*Cerca de* and *lejos de* link to a place: *cerca de la estación*. **De + el** contracts to **del**: *cerca del hotel*.",
        words: [
          { es: "a la derecha", en: "on the right / to the right" },
          { es: "a la izquierda", en: "on the left / to the left" },
          { es: "todo recto", en: "straight ahead" },
          { es: "cerca", en: "near / close" },
          { es: "lejos", en: "far" },
          { es: "la calle", en: "the street" },
        ],
        phrases: [
          { es: "El hotel está a la derecha.", en: "The hotel is on the right." },
          { es: "Todo recto y a la izquierda.", en: "Straight ahead and to the left." },
          { es: "¿Está lejos?", en: "Is it far?" },
          { es: "No, está muy cerca.", en: "No, it's very close." },
        ],
      },
      {
        title: "En tren",
        title_en: "By train",
        tip: "**A + el** contracts to **al**: *voy al aeropuerto*, but *voy a la estación*.",
        words: [
          { es: "el tren", en: "the train" },
          { es: "el autobús", en: "the bus", note: "Mexico says *el camión*; Argentina, *el colectivo*." },
          { es: "el billete", en: "the ticket", note: "In Latin America: *el boleto*." },
          { es: "voy a", en: "I'm going to" },
          { es: "ida y vuelta", en: "return (ticket)" },
          { es: "el aeropuerto", en: "the airport" },
        ],
        phrases: [
          { es: "Un billete para Madrid, por favor.", en: "A ticket to Madrid, please." },
          { es: "Voy a la estación.", en: "I'm going to the station." },
          { es: "Un billete de ida y vuelta.", en: "A return ticket." },
          { es: "¿Dónde está el autobús al aeropuerto?", en: "Where is the bus to the airport?" },
        ],
      },
      {
        title: "De compras",
        title_en: "Shopping",
        tip: "*¿Puedo…?* (can I…?) is followed by a verb in its basic form: *¿puedo pagar?* Basic forms end in **-ar**, **-er** or **-ir**.",
        words: [
          { es: "la tienda", en: "the shop" },
          { es: "caro", en: "expensive" },
          { es: "barato", en: "cheap" },
          { es: "la tarjeta", en: "the card" },
          { es: "en efectivo", en: "in cash" },
          { es: "pagar", en: "to pay" },
        ],
        phrases: [
          { es: "¿Puedo pagar con tarjeta?", en: "Can I pay by card?" },
          { es: "Pago en efectivo.", en: "I'll pay in cash." },
          { es: "Es muy barato.", en: "It's very cheap." },
          { es: "La tienda está cerca.", en: "The shop is close by." },
        ],
      },
    ],
  },

  /* ───────────────────────── Unit 6 ───────────────────────── */
  {
    title: "Mi vida",
    title_en: "My life",
    icon: "home",
    lessons: [
      {
        title: "Mi casa",
        title_en: "My home",
        tip: "**Tu** (your) has no accent; **tú** (you) does. *Mi casa es tu casa* is something people really say to make a guest feel welcome.",
        words: [
          { es: "la casa", en: "the house / home" },
          { es: "el piso", en: "the flat / apartment", note: "In Latin America: *el departamento* or *el apartamento*." },
          { es: "la cocina", en: "the kitchen" },
          { es: "el dormitorio", en: "the bedroom" },
          { es: "en casa", en: "at home" },
          { es: "bonito", en: "pretty / nice" },
        ],
        phrases: [
          { es: "Vivo en un piso pequeño.", en: "I live in a small flat." },
          { es: "La cocina es muy bonita.", en: "The kitchen is very nice." },
          { es: "Estoy en casa.", en: "I'm at home." },
          { es: "Mi casa es tu casa.", en: "My home is your home." },
        ],
      },
      {
        title: "El trabajo",
        title_en: "Work",
        tip: "*Trabajo* is both a noun (*el trabajo*, the job) and a verb (*trabajo*, I work). Languages are masculine and lower-case: *el español*, *el neerlandés*.",
        words: [
          { es: "el trabajo", en: "the job / work" },
          { es: "trabajo", en: "I work" },
          { es: "la oficina", en: "the office" },
          { es: "el ordenador", en: "the computer", note: "In Latin America: *la computadora*." },
          { es: "estudio", en: "I study" },
          { es: "el español", en: "Spanish (the language)" },
          { es: "¿a qué te dedicas?", en: "what do you do (for work)?" },
        ],
        phrases: [
          { es: "¿A qué te dedicas?", en: "What do you do for work?" },
          { es: "Trabajo en una oficina.", en: "I work in an office." },
          { es: "Trabajo con un ordenador.", en: "I work with a computer." },
          { es: "Estudio español.", en: "I'm studying Spanish." },
        ],
      },
      {
        title: "Mi día",
        title_en: "My day",
        tip: "*Me levanto* is reflexive: literally 'I raise myself'. Many daily-routine verbs work this way: *me ducho* (I shower), *me acuesto* (I go to bed).",
        words: [
          { es: "me levanto", en: "I get up" },
          { es: "desayuno", en: "I have breakfast" },
          { es: "ceno", en: "I have dinner" },
          { es: "duermo", en: "I sleep" },
          { es: "por la mañana", en: "in the morning" },
          { es: "por la noche", en: "at night" },
        ],
        phrases: [
          { es: "Me levanto a las siete.", en: "I get up at seven." },
          { es: "Desayuno café con pan.", en: "I have coffee and bread for breakfast." },
          { es: "Ceno a las nueve.", en: "I have dinner at nine." },
          { es: "Por la mañana bebo café.", en: "In the morning I drink coffee." },
        ],
      },
      {
        title: "El tiempo libre",
        title_en: "Free time",
        tip: "After *me gusta*, use a verb's basic form: *me gusta leer* (I like reading). Spanish uses the infinitive where English uses '-ing'.",
        words: [
          { es: "el tiempo libre", en: "free time" },
          { es: "leer", en: "to read" },
          { es: "escuchar", en: "to listen (to)" },
          { es: "la música", en: "the music" },
          { es: "el fútbol", en: "football" },
          { es: "jugar", en: "to play (a game or sport)" },
        ],
        phrases: [
          { es: "Me gusta leer.", en: "I like reading." },
          { es: "Me gusta mucho escuchar música.", en: "I really like listening to music." },
          { es: "¿Te gusta el fútbol?", en: "Do you like football?" },
          { es: "En mi tiempo libre, leo.", en: "In my free time, I read." },
        ],
      },
    ],
  },
];

export const SPANISH_COURSE: SpanishUnit[] = DRAFT.map((u, ui) => ({
  n: ui + 1,
  title: u.title,
  title_en: u.title_en,
  icon: u.icon,
  lessons: u.lessons.map((l, li) => ({
    ...l,
    key: `u${ui + 1}-l${li + 1}`,
    unit: ui + 1,
    position: li + 1,
    xp_reward: XP_PER_LESSON,
  })),
}));

/** Every lesson in course order. */
export const SPANISH_LESSONS: SpanishLesson[] = SPANISH_COURSE.flatMap((u) => u.lessons);

/** The stored key for a word: its Spanish text, lower-cased. */
export function wordKey(w: Pick<SpanishWord, "es">): string {
  return w.es.normalize("NFC").toLowerCase();
}

/** Every word in the course by key (first lesson that teaches it wins). */
export const SPANISH_WORDS: Map<string, SpanishWord> = (() => {
  const m = new Map<string, SpanishWord>();
  for (const l of SPANISH_LESSONS) for (const w of l.words) if (!m.has(wordKey(w))) m.set(wordKey(w), w);
  return m;
})();

export function lessonByKey(key: string): SpanishLesson | null {
  return SPANISH_LESSONS.find((l) => l.key === key) ?? null;
}

/**
 * Words and phrases a learner has met up to and including `key`: the pool
 * that distractors and extra word tiles are drawn from.
 */
export function poolUpTo(key: string): { words: SpanishWord[]; phrases: SpanishPhrase[] } {
  const idx = SPANISH_LESSONS.findIndex((l) => l.key === key);
  const upto = SPANISH_LESSONS.slice(0, idx === -1 ? SPANISH_LESSONS.length : idx + 1);
  return { words: upto.flatMap((l) => l.words), phrases: upto.flatMap((l) => l.phrases) };
}
