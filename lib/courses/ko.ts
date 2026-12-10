import { buildCourse } from "./build";
import type { UnitDraft } from "./types";

/**
 * Korean, from zero: standard Seoul Korean in the polite 해요 style.
 *
 * Unit 1 teaches Hangul through real words; romanisation (Revised
 * Romanization, split by syllable, as pronounced) is shown through unit 2
 * and then dropped (see `romanUntilUnit` in lib/languages.ts).
 *
 * Append new lessons and units at the end: keys are positional.
 */
const drafts: UnitDraft[] = [
  /* ───────────────────────── Unit 1 ───────────────────────── */
  {
    title: "한글 첫걸음",
    title_en: "Hangul first steps",
    icon: "pen",
    goal: "Read your first Korean words",
    lessons: [
      {
        title: "아 이 오 우",
        title_en: "First vowels",
        tip: "Hangul builds each syllable as a block. **ㅇ** at the start of a block is silent, a placeholder: **아** is just *a*. Tall vowels (ㅏ ㅣ) sit to the right of the consonant; flat ones (ㅗ ㅜ) sit below it.",
        words: [
          { text: "아이", en: "child", roman: "a-i" },
          { text: "오이", en: "cucumber", roman: "o-i" },
          { text: "우유", en: "milk", roman: "u-yu" },
          { text: "이", en: "two (counting)", roman: "i" },
          { text: "오", en: "five (counting)", roman: "o" },
        ],
        phrases: [],
      },
      {
        title: "나 너 머리",
        title_en: "ㄴ ㅁ ㄹ",
        tip: "**ㄹ** sits between *r* and *l*: an *r* between vowels (머리, *meo-ri*), an *l* at the end of a block. **ㅓ** (*eo*) is an open sound, between the *u* in 'cup' and the *o* in 'hot'.",
        words: [
          { text: "나", en: "I, me (casual)", roman: "na" },
          { text: "너", en: "you (casual)", roman: "neo" },
          { text: "머리", en: "head, hair", roman: "meo-ri" },
          { text: "나라", en: "country", roman: "na-ra" },
          { text: "노래", en: "song", roman: "no-rae" },
          { text: "어머니", en: "mother", roman: "eo-meo-ni" },
        ],
        phrases: [{ text: "노래 좋아요.", en: "The song is good.", roman: "no-rae jo-a-yo" }],
      },
      {
        title: "고기 바다 지도",
        title_en: "ㄱ ㄷ ㅂ ㅅ ㅈ",
        tip: "**ㄱ ㄷ ㅂ ㅈ** are soft. At the start of a word they sound close to *k t p ch*; between vowels they turn into *g d b j*. That's why 고기 is *go-gi*.",
        words: [
          { text: "고기", en: "meat", roman: "go-gi" },
          { text: "바다", en: "sea", roman: "ba-da" },
          { text: "지도", en: "map", roman: "ji-do" },
          { text: "다리", en: "leg; bridge", roman: "da-ri" },
          { text: "소리", en: "sound", roman: "so-ri" },
          { text: "비", en: "rain", roman: "bi" },
        ],
        phrases: [{ text: "비가 와요.", en: "It's raining.", roman: "bi-ga wa-yo" }],
      },
      {
        title: "한국 물 밥",
        title_en: "Final consonants",
        tip: "A consonant under the block is the **받침** (*batchim*), a final sound. In **한**, ㄴ is the batchim: *han*. Finals are clipped: 밥 ends on a closed-lip *p*.",
        words: [
          { text: "한국", en: "Korea", roman: "han-guk" },
          { text: "물", en: "water", roman: "mul" },
          { text: "밥", en: "rice; a meal", roman: "bap" },
          { text: "집", en: "house, home", roman: "jip" },
          { text: "책", en: "book", roman: "chaek" },
          { text: "빵", en: "bread", roman: "ppang" },
        ],
        phrases: [{ text: "집에 가요.", en: "I'm going home.", roman: "ji-be ga-yo" }],
      },
    ],
  },

  /* ───────────────────────── Unit 2 ───────────────────────── */
  {
    title: "인사",
    title_en: "Greetings",
    icon: "wave",
    goal: "Say hello, thanks and sorry",
    lessons: [
      {
        title: "안녕하세요!",
        title_en: "Hello!",
        tip: "Endings in **-요** and **-니다** make speech polite. Use them with anyone you don't know well. **감사합니다** and **고맙습니다** both mean thank you.",
        words: [
          { text: "안녕하세요", en: "hello", roman: "an-nyeong-ha-se-yo" },
          { text: "네", en: "yes", roman: "ne" },
          { text: "아니요", en: "no", roman: "a-ni-yo" },
          { text: "감사합니다", en: "thank you", roman: "gam-sa-ham-ni-da" },
          { text: "고맙습니다", en: "thank you (warmer)", roman: "go-map-seum-ni-da" },
        ],
        phrases: [
          { text: "안녕하세요!", en: "Hello!", roman: "an-nyeong-ha-se-yo" },
          { text: "네, 감사합니다.", en: "Yes, thank you.", roman: "ne, gam-sa-ham-ni-da" },
          { text: "아니요, 괜찮아요.", en: "No, it's okay.", roman: "a-ni-yo, gwaen-cha-na-yo" },
        ],
      },
      {
        title: "저는 민지예요",
        title_en: "I'm Minji",
        tip: "**저는** means 'as for me'. To say 'I am …', add **이에요** after a consonant and **예요** after a vowel: *민지예요*, *학생이에요*.",
        words: [
          { text: "저", en: "I, me (polite)", roman: "jeo" },
          { text: "이름", en: "name", roman: "i-reum" },
          { text: "사람", en: "person", roman: "sa-ram" },
          { text: "학생", en: "student", roman: "hak-saeng" },
          { text: "만나서 반가워요", en: "nice to meet you", roman: "man-na-seo ban-ga-wo-yo" },
        ],
        phrases: [
          { text: "저는 민지예요.", en: "I'm Minji.", roman: "jeo-neun min-ji-ye-yo" },
          { text: "이름이 뭐예요?", en: "What's your name?", roman: "i-reu-mi mwo-ye-yo" },
          { text: "만나서 반가워요.", en: "Nice to meet you.", roman: "man-na-seo ban-ga-wo-yo" },
          { text: "저는 인도 사람이에요.", en: "I'm Indian.", roman: "jeo-neun in-do sa-ra-mi-e-yo" },
          { text: "네덜란드에 살아요.", en: "I live in the Netherlands.", roman: "ne-deol-lan-deu-e sa-ra-yo" },
        ],
      },
      {
        title: "죄송합니다",
        title_en: "Sorry and goodbye",
        tip: "Two goodbyes: **안녕히 가세요** ('go in peace') to someone leaving, **안녕히 계세요** ('stay in peace') to someone staying. **저기요** gets a stranger's or a waiter's attention.",
        words: [
          { text: "죄송합니다", en: "I'm sorry", roman: "joe-song-ham-ni-da" },
          { text: "괜찮아요", en: "it's okay", roman: "gwaen-cha-na-yo" },
          { text: "저기요", en: "excuse me (to get attention)", roman: "jeo-gi-yo" },
          { text: "잠깐만요", en: "just a moment", roman: "jam-kkan-man-yo" },
          { text: "안녕히 가세요", en: "goodbye (to someone leaving)", roman: "an-nyeong-hi ga-se-yo" },
          { text: "안녕히 계세요", en: "goodbye (to someone staying)", roman: "an-nyeong-hi gye-se-yo" },
        ],
        phrases: [
          { text: "죄송합니다.", en: "I'm sorry.", roman: "joe-song-ham-ni-da" },
          { text: "괜찮아요.", en: "It's okay.", roman: "gwaen-cha-na-yo" },
          { text: "저기요, 잠깐만요!", en: "Excuse me, one moment!", roman: "jeo-gi-yo, jam-kkan-man-yo" },
          { text: "안녕히 계세요.", en: "Goodbye. (as you leave)", roman: "an-nyeong-hi gye-se-yo" },
        ],
      },
    ],
  },

  /* ───────────────────────── Unit 3 ───────────────────────── */
  {
    title: "카페와 음식",
    title_en: "Café & food",
    icon: "cup",
    goal: "Order, pay and talk about food",
    lessons: [
      {
        title: "주세요",
        title_en: "At the café",
        tip: "Korean counts things with *counters*: **잔** is for cups and glasses. Before a counter, 하나 shortens to **한** and 둘 to **두**. Put **주세요** ('please give') after anything you want.",
        words: [
          { text: "커피", en: "coffee" },
          { text: "아메리카노", en: "americano" },
          { text: "주세요", en: "please give me" },
          { text: "한 잔", en: "one cup" },
          { text: "두 잔", en: "two cups" },
          { text: "물", en: "water" },
        ],
        phrases: [
          { text: "아메리카노 한 잔 주세요.", en: "One americano, please." },
          { text: "물 주세요.", en: "Water, please." },
          { text: "커피 두 잔 주세요.", en: "Two coffees, please." },
        ],
      },
      {
        title: "얼마예요?",
        title_en: "Paying",
        tip: "**원** is the Korean won. Prices use Sino-Korean numbers: 오천 원 is 5,000 won. **이거** ('this thing') is how you point at what you want.",
        words: [
          { text: "얼마예요?", en: "how much is it?" },
          { text: "이거", en: "this (thing)" },
          { text: "원", en: "won (currency)" },
          { text: "카드", en: "card" },
          { text: "현금", en: "cash" },
          { text: "영수증", en: "receipt" },
        ],
        phrases: [
          { text: "이거 얼마예요?", en: "How much is this?" },
          { text: "카드로 할게요.", en: "I'll pay by card." },
          { text: "영수증 주세요.", en: "A receipt, please." },
          { text: "여기 있어요.", en: "Here you are." },
        ],
      },
      {
        title: "맛있어요!",
        title_en: "Food",
        tip: "**맛있어요** literally means 'taste exists': it's delicious. Its opposite is **맛없어요**. **하나** is 'one' when ordering a dish.",
        words: [
          { text: "김치", en: "kimchi" },
          { text: "비빔밥", en: "bibimbap (mixed rice)" },
          { text: "맛있어요", en: "it's delicious" },
          { text: "매워요", en: "it's spicy" },
          { text: "하나", en: "one (thing)" },
          { text: "좋아해요", en: "I like (it)" },
        ],
        phrases: [
          { text: "맛있어요!", en: "It's delicious!" },
          { text: "이거 매워요?", en: "Is this spicy?" },
          { text: "비빔밥 하나 주세요.", en: "One bibimbap, please." },
          { text: "김치 좋아해요.", en: "I like kimchi." },
        ],
      },
    ],
  },
  /* ───────────────────────── Unit 4 ───────────────────────── */
  {
    title: "숫자와 시간",
    title_en: "Numbers & time",
    icon: "clock",
    goal: "Prices, counting and telling the time",
    lessons: [
      {
        title: "일, 이, 삼",
        title_en: "Numbers for prices and dates",
        tip: "Korean has two sets of numbers. **Sino-Korean** (일, 이, 삼 …) is for prices, dates, phone numbers and minutes. Bigger numbers stack up: 십이 is 12, 이십 is 20, 오천 is 5,000.",
        words: [
          { text: "일", en: "one (Sino-Korean)" },
          { text: "삼", en: "three (Sino-Korean)" },
          { text: "사", en: "four (Sino-Korean)" },
          { text: "육", en: "six (Sino-Korean)" },
          { text: "칠", en: "seven (Sino-Korean)" },
          { text: "팔", en: "eight (Sino-Korean)" },
          { text: "구", en: "nine (Sino-Korean)" },
          { text: "십", en: "ten (Sino-Korean)" },
          { text: "천", en: "thousand" },
        ],
        phrases: [
          { text: "삼천 원이에요.", en: "It's 3,000 won." },
          { text: "전화번호가 뭐예요?", en: "What's your phone number?" },
          { text: "생일이 언제예요?", en: "When is your birthday?" },
        ],
      },
      {
        title: "하나, 둘, 셋",
        title_en: "Counting things",
        tip: "**Native** numbers (하나, 둘, 셋 …) count things and people and tell the hour. Before a counter they shorten: 하나 → **한**, 둘 → **두**, 셋 → **세**, 넷 → **네**. **개** counts things, **명** counts people.",
        words: [
          { text: "둘", en: "two (native)" },
          { text: "셋", en: "three (native)" },
          { text: "넷", en: "four (native)" },
          { text: "다섯", en: "five (native)" },
          { text: "여섯", en: "six (native)" },
          { text: "열", en: "ten (native)" },
          { text: "개", en: "(counter for things)" },
          { text: "명", en: "(counter for people)" },
        ],
        phrases: [
          { text: "사과 세 개 주세요.", en: "Three apples, please." },
          { text: "두 명이에요.", en: "There are two of us." },
          { text: "몇 개예요?", en: "How many are there?" },
        ],
      },
      {
        title: "몇 시예요?",
        title_en: "Telling the time",
        tip: "Hours use native numbers, minutes use Sino-Korean: **세 시 삼십 분** is 3:30. Or say **반** (half): *세 시 반*. **오전** is a.m., **오후** is p.m.",
        words: [
          { text: "시", en: "o'clock" },
          { text: "분", en: "minute(s)" },
          { text: "반", en: "half (past)" },
          { text: "지금", en: "now" },
          { text: "오전", en: "a.m., morning" },
          { text: "오후", en: "p.m., afternoon" },
        ],
        phrases: [
          { text: "지금 몇 시예요?", en: "What time is it now?" },
          { text: "세 시 반이에요.", en: "It's half past three." },
          { text: "오후 두 시에 만나요.", en: "Let's meet at 2 p.m." },
          { text: "열 시 십 분이에요.", en: "It's ten past ten." },
        ],
      },
    ],
  },

  /* ───────────────────────── Unit 5 ───────────────────────── */
  {
    title: "하루",
    title_en: "A normal day",
    icon: "home",
    goal: "Say what you do, where and when",
    lessons: [
      {
        title: "가요, 먹어요",
        title_en: "Everyday verbs",
        tip: "The polite present ends in **-요**: 가다 → *가요*, 먹다 → *먹어요*. The same form is a statement or a question; only your voice changes: *가요?* means 'are you going?'",
        words: [
          { text: "가요", en: "(I) go" },
          { text: "와요", en: "(I) come" },
          { text: "먹어요", en: "(I) eat" },
          { text: "마셔요", en: "(I) drink" },
          { text: "자요", en: "(I) sleep" },
          { text: "일해요", en: "(I) work" },
          { text: "공부해요", en: "(I) study" },
        ],
        phrases: [
          { text: "회사에 가요.", en: "I'm going to the office." },
          { text: "커피 마셔요?", en: "Do you drink coffee?" },
          { text: "저는 한국어를 공부해요.", en: "I study Korean." },
          { text: "밥 먹었어요?", en: "Have you eaten? (a friendly hello)" },
        ],
      },
      {
        title: "어디 가요?",
        title_en: "Places",
        tip: "**에** marks where you're going: *학교에 가요*. **에서** marks where something happens: *식당에서 먹어요*.",
        words: [
          { text: "어디", en: "where" },
          { text: "회사", en: "office, company" },
          { text: "학교", en: "school" },
          { text: "식당", en: "restaurant" },
          { text: "가게", en: "shop" },
          { text: "역", en: "station" },
          { text: "병원", en: "hospital, clinic" },
        ],
        phrases: [
          { text: "어디 가요?", en: "Where are you going?" },
          { text: "역이 어디예요?", en: "Where is the station?" },
          { text: "식당에서 먹어요.", en: "I eat at a restaurant." },
          { text: "가게에 가요.", en: "I'm going to the shop." },
        ],
      },
      {
        title: "오늘, 내일",
        title_en: "Days and meals",
        tip: "**아침** means both 'morning' and 'breakfast', and **저녁** both 'evening' and 'dinner': meals are named after the time you eat them.",
        words: [
          { text: "오늘", en: "today" },
          { text: "내일", en: "tomorrow" },
          { text: "어제", en: "yesterday" },
          { text: "주말", en: "weekend" },
          { text: "아침", en: "morning; breakfast" },
          { text: "저녁", en: "evening; dinner" },
        ],
        phrases: [
          { text: "내일 만나요!", en: "See you tomorrow!" },
          { text: "주말에 뭐 해요?", en: "What are you doing at the weekend?" },
          { text: "아침 먹었어요?", en: "Did you have breakfast?" },
          { text: "오늘 바빠요.", en: "I'm busy today." },
        ],
      },
    ],
  },

  /* ───────────────────────── Unit 6 ───────────────────────── */
  {
    title: "같이 해요",
    title_en: "Plans & feelings",
    icon: "people",
    goal: "Talk about likes, make plans, say how you feel",
    lessons: [
      {
        title: "음악을 좋아해요",
        title_en: "Likes and dislikes",
        tip: "**좋아해요** (I like) and **싫어해요** (I dislike) take an object marked with **을/를**: *음악을 좋아해요*. **재미있어요** means 'it's fun' or 'it's interesting'.",
        words: [
          { text: "싫어해요", en: "(I) dislike" },
          { text: "재미있어요", en: "it's fun, it's interesting" },
          { text: "영화", en: "movie" },
          { text: "음악", en: "music" },
          { text: "운동", en: "exercise, sport" },
          { text: "여행", en: "travel, a trip" },
        ],
        phrases: [
          { text: "음악을 좋아해요.", en: "I like music." },
          { text: "영화 재미있어요?", en: "Is the movie good?" },
          { text: "운동을 싫어해요.", en: "I don't like exercise." },
          { text: "여행을 좋아해요.", en: "I like travelling." },
        ],
      },
      {
        title: "시간 있어요?",
        title_en: "Making plans",
        tip: "**있어요** means both 'there is' and 'I have'; **없어요** is its opposite. *시간 있어요?* is 'Do you have time?' **같이** (*ga-chi*) means 'together'.",
        words: [
          { text: "같이", en: "together" },
          { text: "시간", en: "time" },
          { text: "있어요", en: "there is; (I) have" },
          { text: "없어요", en: "there isn't; (I) don't have" },
          { text: "좋아요", en: "good; okay!" },
          { text: "언제", en: "when" },
        ],
        phrases: [
          { text: "내일 시간 있어요?", en: "Are you free tomorrow?" },
          { text: "같이 커피 마셔요!", en: "Let's get coffee together!" },
          { text: "좋아요!", en: "Sounds good!" },
          { text: "미안해요, 시간이 없어요.", en: "Sorry, I don't have time." },
        ],
      },
      {
        title: "배고파요",
        title_en: "How you feel",
        tip: "Korean usually drops 'I': **배고파요** alone means 'I'm hungry'. Say it with a rising tone to ask: *배고파요?* means 'Are you hungry?'",
        words: [
          { text: "배고파요", en: "(I'm) hungry" },
          { text: "피곤해요", en: "(I'm) tired" },
          { text: "행복해요", en: "(I'm) happy" },
          { text: "바빠요", en: "(I'm) busy" },
          { text: "아파요", en: "it hurts; (I'm) sick" },
          { text: "기분", en: "mood, feeling" },
        ],
        phrases: [
          { text: "배고파요. 밥 먹어요!", en: "I'm hungry. Let's eat!" },
          { text: "오늘 좀 피곤해요.", en: "I'm a bit tired today." },
          { text: "기분이 좋아요.", en: "I'm in a good mood." },
          { text: "머리가 아파요.", en: "I have a headache." },
        ],
      },
    ],
  },
];

export const KOREAN = buildCourse("ko", drafts);
