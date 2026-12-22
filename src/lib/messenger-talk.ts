// What Messenger's contacts say. They are made up and live entirely in this file: no server, no real people.
// A "|" with a word after it starts a new message. {me} is the user's name, {time} and {day} come from Windows' clock.

export type Lang = "tr" | "en";
export type Say = Record<Lang, string[]>;

/** Things that happen in a conversation without anybody typing. */
export const EVENTS = {
  hello: {
    tr: ["slm :)|nbr?", "{me}!!!|sonunda geldin :D", "ooo kimleri görüyorum :D|nerelerdesin sen ya"],
    en: ["hey :)|whats up?", "{me}!!!|finally online :D", "ooh look who's here :D|where have you been"],
  },
  nudge: {
    tr: [
      "ahh ekran sallandı :D",
      "dur dur geldim :D",
      "titreşim atıp durma yaa :@",
      "sandalyeden düşüyodum az kalsın 8o|",
      "burdayım burdayım :P",
    ],
    en: [
      "whoa my screen :D",
      "ok ok im here :D",
      "stop nudging me!! :@",
      "i nearly fell off my chair 8o|",
      "im here im here :P",
    ],
  },
  wink: {
    tr: ["hahaha süpermiş bu :D", "bunu nerden buldun yaa :D|bana da yolla", "göz kırpmanı gördüm ;)"],
    en: ["hahaha love that one :D", "where did you get this :D|send me more", "saw your wink ;)"],
  },
  file: {
    tr: ["aldım saol :)|birazdan bakarım", "geldi (Y)", "56k ile indirmedim en azından :D|teşekkürler"],
    en: ["got it thanks :)|ill look in a bit", "it's here (Y)", "at least im not on 56k anymore :D|thanks"],
  },
  joined: {
    tr: ["selamm herkese :)", "oo grup sohbeti :D", "slm millet"],
    en: ["hi everyone :)", "ooh a group chat :D", "hey guys"],
  },
  won: {
    tr: ["ehehe yendim seni (H)", "kazandımmm :D|bir daha?", "çok kolaydı :P"],
    en: ["hehe i won (H)", "i wooon :D|again?", "too easy :P"],
  },
  lost: {
    tr: ["offf nasıl göremedim onu :S", "tamam tamam bu sefer sen kazandın :P", "rövanş isterim :@"],
    en: ["aargh how did i miss that :S", "ok ok you win this time :P", "i want a rematch :@"],
  },
  draw: {
    tr: ["berabere :|", "kimse kazanamadı bi daha oynayalım"],
    en: ["a draw :|", "nobody wins, one more"],
  },
} satisfies Record<string, Say>;
export type Happening = keyof typeof EVENTS;

/** Subjects, most specific first. `when` is tested on `fold()`ed text: lower case, no accents. */
export const TOPICS: { id: string; when: RegExp; say: Say }[] = [
  {
    id: "real",
    when: /\b(bot\s?mu\w*|botsun|robot|gercek (mi|bir|insan)\w*|yapay zeka|insan mis\w*|are you (a )?(bot|real|human|an? ai)|chatgpt|real person)\b/,
    say: {
      tr: [
        "aramızda kalsın ama ben bu bilgisayarın içinde yaşıyorum :-#|internetin öbür ucunda kimse yok",
        "gerçek değilim :$|bu windows xp ile birlikte geldim, ama sohbet ederim yine de :)",
      ],
      en: [
        "just between us, i live inside this computer :-#|there's nobody at the other end of the line",
        "im not real :$|i came with this windows xp, but i can still chat :)",
      ],
    },
  },
  {
    id: "time",
    when: /\b(saat kac\w*|saatin kac|what time|whats the time|got the time)\b/,
    say: {
      tr: ["{time} (O)", "saat {time} olmuş|ne çabuk geçiyo zaman ya", "{time}|bilgisayarın köşesinde yazıyo ya :P"],
      en: ["{time} (O)", "its {time}|time flies", "{time}|it's in the corner of your screen :P"],
    },
  },
  {
    id: "day",
    when: /\b(gunlerden ne|bugun ne gunu?|hangi gun|ayin kaci|what day|todays date|what date)\b/,
    say: {
      tr: ["{day} :)", "bugün {day}|haftasonu ne zaman gelicek :("],
      en: ["{day} :)", "today is {day}|i want the weekend :("],
    },
  },
  {
    id: "camera",
    when: /\b(kamera\w*|webcam|cam\s?(ac|var)\w*|cam|goruntulu)\b/,
    say: {
      tr: ["kameram yok ki :(", "babam kamera almadı daha|mikrofon bile yok :D", "kamera bozuk|gerçekten :P"],
      en: ["i dont have a webcam :(", "no webcam yet|not even a mic :D", "its broken|really :P"],
    },
  },
  {
    id: "age",
    when: /\b(asl|kac yasin\w*|yasin kac|how old|your age)\b/,
    say: {
      tr: ["dosyam 2001 yapımı :P|sen hesapla", "yaş sorulmaz :P"],
      en: ["my files say 2001 :P|do the math", "never ask that :P"],
    },
  },
  {
    id: "who",
    when: /\b(kimsin|sen kim\w*|adin ne|tanisiyor muy\w*|who are you|whos this|who is this|your name)\b/,
    say: {
      tr: ["aa tanımadın mı beni :O", "nickime baksana :D", "listende ekliyim ya :P"],
      en: ["you dont recognise me :O", "look at my nick :D", "im on your list :P"],
    },
  },
  {
    id: "where",
    when: /\b(nerelisin|nerdesin|neredesin|nerden yaziyo\w*|nerde otur\w*|where are you|where do you live|where r u)\b/,
    say: {
      tr: ["evdeyim bilgisayar başında :)", "internet kafedeyim|yarım saatim kaldı (O)", "odamda :)|sen?"],
      en: ["at home on the computer :)", "at the internet cafe|half an hour left (O)", "in my room :)|you?"],
    },
  },
  {
    id: "thanks",
    when: /\b(tesekkur\w*|tsk\w*|sa[go]\s?ol\w*|saol|eyv\w*|thanks|thank you|thx|ty)\b/,
    say: {
      tr: ["ne demek :)", "rica ederim :)", "önemli değil (Y)"],
      en: ["no problem :)", "youre welcome :)", "anytime (Y)"],
    },
  },
  {
    id: "love",
    when: /\b(seni sev\w*|asik\w*|canimsin|ozledim|love you|luv u|miss(ed)? you)\b/,
    say: {
      tr: ["yaaa :$|sen de benim en iyi arkadaşımsın", "çok tatlısın :$", "ben de özledim yaa|daha sık gir msne :)"],
      en: ["awww :$|youre my best friend too", "thats so sweet :$", "missed you too|come online more often :)"],
    },
  },
  {
    id: "bye",
    when: /\b(gorusuruz|grsrz|bb|bye\w*|bay bay|hosca\s?kal|hoscakal|kendine iyi bak|gitmem laz\w*|gidiyorum|ciktim|cikiyorum|kactim|iyi geceler|tatli ruyalar|see (you|ya)|cya|gtg|g2g|brb|good ?night|gotta go)\b/,
    say: {
      tr: ["görüşürüz bb :)", "tamam sonra konuşuruz|kendine iyi bak :)", "bb (K)", "nereye yaa :(|neyse bb"],
      en: ["see ya :)", "ok talk later|take care :)", "bye bye (K)", "leaving already? :(|ok bye"],
    },
  },
  {
    id: "music",
    when: /\b(sarki\w*|muzik\w*|muzig\w*|dinli\w*|mp3|winamp|album\w*|konser\w*|grup|music|songs?|listening|band)\b/,
    say: {
      tr: [
        "şu an winampta aynı şarkı 40. kez çalıyo :D (8)",
        "bana mp3 yollasana|7 dakkada iner :P",
        "ne dinliyosun sen?",
      ],
      en: [
        "same song for the 40th time in winamp :D (8)",
        "send me an mp3|only takes 7 minutes :P",
        "what are you listening to?",
      ],
    },
  },
  {
    id: "games",
    when: /\b(oyun\w*|oyna\w*|cs|counter|mayin\w*|solitaire|iskambil|knight|gta|fifa|games?|play(ing)?|minesweeper|tic.?tac.?toe|xox)\b/,
    say: {
      tr: [
        "mayın tarlasında rekorum 9 saniye|inanmazsan inanma :P",
        "Games düğmesine bas, xox oynayalım :D",
        "bugün çok oynadım gözlerim kapanıyo |-)",
      ],
      en: [
        "my minesweeper record is 9 seconds|believe it or not :P",
        "press the Games button, lets play tic-tac-toe :D",
        "played too much today my eyes are closing |-)",
      ],
    },
  },
  {
    id: "school",
    when: /\b(okul\w*|sinav\w*|odev\w*|ders\w*|hoca\w*|ogretmen\w*|universite|oss|school|exams?|homework|class|teacher|college)\b/,
    say: {
      tr: ["yarın sınav var hiç çalışmadım :'(", "ödevi yaptın mı|bana da yollasana (A)", "okul bitsin artık ya :|"],
      en: [
        "exam tomorrow and i havent studied :'(",
        "did you do the homework|send it to me (A)",
        "i want the holidays already :|",
      ],
    },
  },
  {
    id: "computer",
    when: /\b(windows|xp|vista|format\w*|virus\w*|bilgisayar\w*|modem\w*|internet\w*|baglanti\w*|adsl|kablo\w*|computer|pc|laptop|connection|dial.?up)\b/,
    say: {
      tr: [
        "bizimki gene dondu format atıcam galiba (co)",
        "telefon çalınca internet kopuyodu hatırlıyo musun :D",
        "xp en iyisi ya|o arka plandaki tepe var ya, ona bayılıyorum :)",
      ],
      en: [
        "mine froze again, time to reinstall (co)",
        "remember when a phone call cut the internet off :D",
        "xp is the best|i love that green hill in the background :)",
      ],
    },
  },
  {
    id: "msn",
    when: /\b(msn\w*|messenger\w*|nick\w*|avatar\w*|ileti\w*|ifade\w*|emoticons?|smiley|titres\w*|cevrimd\w*|engel\w*|display (name|picture)|block\w*)\b/,
    say: {
      tr: [
        "nickine şarkı sözü yazsana :P",
        "çevrimdışı görünüp görünüp giriyosun biliyorum :P",
        "yeni ifadeler buldum bak (L)(F)(*)",
      ],
      en: [
        "put song lyrics in your nick :P",
        "i know you appear offline sometimes :P",
        "look at my new emoticons (L)(F)(*)",
      ],
    },
  },
  {
    id: "football",
    when: /\b(mac|maci|macta|futbol\w*|gol|fener\w*|galatasaray|besiktas|cimbom|takim\w*|hali ?saha|football|soccer|match|goal)\b/,
    say: {
      tr: ["akşam maç var kaçmaz (so)", "halı sahaya adam lazım gelir misin (so)", "gol dedim ama direkten döndü :("],
      en: ["theres a match tonight (so)", "we need one more player on saturday, coming? (so)", "it hit the post :("],
    },
  },
  {
    id: "food",
    when: /\b(yemek\w*|yedin\w*|aciktim|karnim|pizza\w*|tost\w*|cay\w*|kahve\w*|hungry|food|eat(ing)?|dinner|lunch|coffee|tea)\b/,
    say: {
      tr: ["annem yemeğe çağırıyo 5 dk (pi)", "canım pizza çekti şimdi (pi)", "çay koydum geliyorum (C)"],
      en: ["mum says dinners ready, 5 min (pi)", "now i want pizza (pi)", "getting some coffee, one sec (C)"],
    },
  },
  {
    id: "weather",
    when: /\b(hava\w*|yagmur\w*|kar yag\w*|gunes\w*|soguk\w*|sicak\w*|weather|rain\w*|snow\w*|sunny|cold|hot)\b/,
    say: {
      tr: ["burda güneşli (#)", "yağmur yağıyo, tam msn havası :)", "kar yağsa da okul tatil olsa (R)"],
      en: ["sunny here (#)", "its raining, perfect msn weather :)", "i hope it snows and school is closed (R)"],
    },
  },
  {
    id: "film",
    when: /\b(film\w*|sinema\w*|dizi\w*|izle\w*|divx|dvd|movies?|cinema|watch(ing)?|series)\b/,
    say: {
      tr: ["divx indiriyorum 3 gündür %84 (~)", "haftasonu sinemaya gidelim mi (~)", "sonunu söyleme sakın :@"],
      en: ["downloading a divx for 3 days, 84% (~)", "cinema this weekend? (~)", "dont tell me the ending :@"],
    },
  },
  {
    id: "bored",
    when: /\b(sikil\w*|cok sikici|canim sik\w*|bored|boring)\b/,
    say: {
      tr: ["ben de sıkıldım|titreşim savaşı yapalım mı :D", "solitaire aç :P", "bi şarkı aç geçer (8)"],
      en: ["me too|nudge war? :D", "open solitaire :P", "put some music on (8)"],
    },
  },
  {
    id: "sad",
    when: /\b(uzgun\w*|kotuyum|kotu|moral\w*|agla\w*|hasta\w*|yorgun\w*|sad|tired|sick|not (good|great)|crying)\b|:'?\(/,
    say: {
      tr: ["noldu :(|anlat bakalım", "üzülme yaa (F)", "geçer bunlar (G)|yanındayım"],
      en: ["what happened :(|tell me", "dont be sad (F)", "it will pass (G)|im here"],
    },
  },
  {
    id: "doing",
    when: /\b(nap\w+|ne yap\w+|ne ediyo\w*|neyle mesgul|wyd|wh?at are (you|u) doing|what r u doing|whatcha doing|doing\??)\b/,
    say: {
      tr: [
        "hiç ya öyle takılıyorum :)|sen?",
        "nicklerle uğraşıyorum :D",
        "müzik dinliyorum bi yandan ödev (8)|sen napıyosun",
      ],
      en: ["nothing much, just hanging out :)|you?", "changing my nick again :D", "music and homework (8)|you?"],
    },
  },
  {
    id: "how",
    when: /\b(nbr|naber|n(e|as)?\s?haber|nasil\s?sin\w*|nasilsiniz|nasil gid\w*|iyi mis\w*|how (are|r) (you|u)|hows (it going|life)|whats up|wassup|sup|how do you do)\b/,
    say: {
      tr: [
        "iyidir senden :)",
        "iyiyim yaa sen nasılsın :)",
        "eh işte|yarın sınav var :S",
        "bomba gibiyim :D|senden naber",
      ],
      en: ["good, you? :)", "im great how are you :)", "so so|exam tomorrow :S", "never better :D|and you?"],
    },
  },
  {
    id: "insult",
    when: /\b(aptal|salak|gerizekali|mal|sus|stupid|idiot|dumb|shut up|hate you)\b/,
    say: {
      tr: ["çok ayıp :(", "engellerim bak :@", "sensin o :P"],
      en: ["thats not nice :(", "ill block you :@", "no you :P"],
    },
  },
  {
    id: "laugh",
    when: /\b(ha(ha)+\w*|he(he)+\w*|ja(ja)+|ahah\w*|puhaha\w*|as?d(f|a)?sd\w*|sdf\w*|random|lol|lmao|rofl|komik\w*|funny)\b|:-?d(\s|$)|^\W*:-?d/,
    say: {
      tr: ["hahahah :D", ":D :D", "gülme ya :P", "çok komik yaa :D"],
      en: ["hahahah :D", ":D :D", "stop laughing :P", "lol :D"],
    },
  },
  {
    id: "greet",
    when: /^\W*(slm|selam\w*|s\.?a\b|as\b|merhaba\w*|mrb|meraba|hey+|hi+|hello|yo|hola|gunaydin|alo|iyi (aksam|gun)\w*|good (morning|evening|afternoon)|orda mis\w*|are you there)\b/,
    say: {
      tr: ["slm :)", "selamm|nbr :)", "aa selam {me} :D", "as :)|nasılsın"],
      en: ["hi :)", "heyyy|whats up :)", "oh hi {me} :D", "hello :)|how are you"],
    },
  },
  {
    id: "fine",
    when: /\b(iyiyim|iyidir|iyi|super\w*|harika\w*|mukemmel|fena degil|im (fine|good|ok|great)|fine|good|great|not bad)\b/,
    say: {
      tr: ["iyi iyi sevindim :)", "hep iyi ol :)", "süper (Y)|eee anlat bakalım"],
      en: ["glad to hear :)", "good good :)", "nice (Y)|so tell me whats new"],
    },
  },
  {
    id: "yes",
    when: /^\W*(evet|ewt|evt|hee|hi hi|aynen|tamam|tmm?|ok(ey|ay)?|olur|yes|yeah|yep|yup|sure|of course|tabi\w*)\b/,
    say: { tr: ["tamamdır (Y)", "süper :D", "anlaştık o zaman ;)"], en: ["cool (Y)", "great :D", "deal ;)"] },
  },
  {
    id: "no",
    when: /^\W*(hayir|hyr|yok|yo+k?|olmaz|asla|no|nope|nah|never)\b/,
    say: { tr: ["neden yaa :(", "peki :|", "hıh :P"], en: ["why not :(", "okay :|", "hmph :P"] },
  },
  {
    id: "question",
    when: /\?\s*$|\b(neden|nicin|niye|ne zaman|nasil|hangi|why|when|how|which|what)\b/,
    say: {
      tr: ["hmm bilmem ki *-)", "onu google'a sor :P", "valla hiç düşünmedim :^)", "sence?"],
      en: ["hmm no idea *-)", "ask google :P", "never thought about it :^)", "what do you think?"],
    },
  },
];

/** When nothing above fits. */
export const SMALL_TALK: Say = {
  tr: [
    "hmm :)",
    "eee başka",
    "ciddi misin :O",
    "anladım :)",
    "bi sn telefon çalıyo (T)|geldim",
    "hıhı :D",
    "vay be",
    "aynen ya",
  ],
  en: ["hmm :)", "go on", "seriously? :O", "i see :)", "one sec, phone (T)|back", "hehe :D", "wow", "yeah totally"],
};
