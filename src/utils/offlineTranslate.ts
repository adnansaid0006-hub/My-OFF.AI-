// Offline phrase & word translator supporting English <-> Urdu <-> Roman Urdu <-> Pashto.
// Runs 100% locally with zero internet required.

interface PhraseEntry {
  en: string;
  ur: string;
  roman: string;
  ps?: string;
}

const PHRASEBOOK: PhraseEntry[] = [
  { en: 'hello', ur: 'سلام', roman: 'salam', ps: 'سلام' },
  { en: 'how are you', ur: 'آپ کیسے ہیں؟', roman: 'aap kaise hain?', ps: 'تاسو څنګه یاست؟' },
  { en: 'i am fine', ur: 'میں ٹھیک ہوں', roman: 'main theek hoon', ps: 'زه ښه یم' },
  { en: 'thank you', ur: 'شکریہ', roman: 'shukriya', ps: 'مننه' },
  { en: 'please', ur: 'برائے مہربانی', roman: 'baraye meherbani', ps: 'مهرباني وکړئ' },
  { en: 'sorry', ur: 'معاف کیجیے', roman: 'maaf kijiye', ps: 'بخښنه غواړم' },
  { en: 'good morning', ur: 'صبح بخیر', roman: 'subah bakhair', ps: 'سهار مو پخیر' },
  { en: 'good night', ur: 'شب بخیر', roman: 'shab bakhair', ps: 'شپه مو پخیر' },
  { en: 'goodbye', ur: 'اللہ حافظ', roman: 'allah hafiz', ps: 'خدای پامان' },
  { en: 'what is your name', ur: 'آپ کا نام کیا ہے؟', roman: 'aap ka naam kya hai?', ps: 'ستا نوم څه دی؟' },
  { en: 'my name is', ur: 'میرا نام ہے', roman: 'mera naam hai', ps: 'زما نوم دی' },
  { en: 'where are you going', ur: 'آپ کہاں جا رہے ہیں؟', roman: 'aap kahan ja rahe hain?', ps: 'ته چیرته ځې؟' },
  { en: 'i need help', ur: 'مجھے مدد چاہیے', roman: 'mujhe madad chahiye', ps: 'زه مرستې ته اړتیا لرم' },
  { en: 'i am studying', ur: 'میں پڑھ رہا ہوں', roman: 'main parh raha hoon', ps: 'زه زده کړه کوم' },
  { en: 'education is important', ur: 'تعلیم بہت ضروری ہے', roman: 'taleem bahut zaroori hai', ps: 'زده کړه ډېره مهمه ده' },
  { en: 'education changes life', ur: 'تعلیم انسانی زندگی کو بدل دیتی ہے', roman: 'taleem insani zindagi ko badal deti hai', ps: 'زده کړه انساني ژوند بدلوي' },
  { en: 'knowledge is power', ur: 'علم ایک طاقت ہے', roman: 'ilm aik taqat hai', ps: 'پوهه یو ځواک دی' },
  { en: 'time is money', ur: 'وقت قیمتی ہے', roman: 'waqt qeemti hai', ps: 'وخت قیمتي دی' },
  { en: 'work hard', ur: 'محنت کرو', roman: 'mehnat karo', ps: 'سخت کار وکړه' },
  { en: 'never give up', ur: 'کبھی ہمت مت ہارو', roman: 'kabhi himmat mat haro', ps: 'هیڅکله مه ناهیلي کیږه' },
  { en: 'i love pakistan', ur: 'مجھے پاکستان سے محبت ہے', roman: 'mujhe pakistan se muhabbat hai', ps: 'زه له پاکستان سره مینه لرم' },
  { en: 'water', ur: 'پانی', roman: 'paani', ps: 'اوبه' },
  { en: 'food', ur: 'کھانا', roman: 'khana', ps: 'خواړه' },
  { en: 'book', ur: 'کتاب', roman: 'kitab', ps: 'کتاب' },
  { en: 'school', ur: 'اسکول', roman: 'school', ps: 'ښوونځی' },
  { en: 'teacher', ur: 'استاد', roman: 'ustad', ps: 'ښوونکی' },
  { en: 'student', ur: 'طالب علم', roman: 'talib-e-ilm', ps: 'زده کوونکی' },
  { en: 'friend', ur: 'دوست', roman: 'dost', ps: 'ملګری' },
  { en: 'family', ur: 'خاندان', roman: 'khandan', ps: 'کورنۍ' },
  { en: 'brother', ur: 'بھائی', roman: 'bhai', ps: 'ورور' },
  { en: 'home', ur: 'گھر', roman: 'ghar', ps: 'کور' },
  { en: 'computer', ur: 'کمپیوٹر', roman: 'computer', ps: 'کمپیوټر' },
  { en: 'cyber security', ur: 'سائبر سکیورٹی', roman: 'cyber security', ps: 'سایبر امنیت' },
  { en: 'internet', ur: 'انٹرنیٹ', roman: 'internet', ps: 'انټرنیټ' },
  { en: 'mobile phone', ur: 'موبائل فون', roman: 'mobile phone', ps: 'موبایل ټلیفون' },
  { en: 'health', ur: 'صحت', roman: 'sehat', ps: 'روغتیا' },
  { en: 'doctor', ur: 'ڈاکٹر', roman: 'doctor', ps: 'ډاکټر' },
  { en: 'medicine', ur: 'دوائی', roman: 'dawai', ps: 'درمل' },
  { en: 'today', ur: 'آج', roman: 'aaj', ps: 'نن' },
  { en: 'tomorrow', ur: 'کل', roman: 'kal', ps: 'سبا' },
  { en: 'yes', ur: 'جی ہاں', roman: 'jee haan', ps: 'هو' },
  { en: 'no', ur: 'نہیں', roman: 'nahi', ps: 'نه' },
  { en: 'good', ur: 'اچھا', roman: 'acha', ps: 'ښه' },
  { en: 'bad', ur: 'برا', roman: 'bura', ps: 'بد' },
  { en: 'big', ur: 'بڑا', roman: 'bara', ps: 'لوی' },
  { en: 'small', ur: 'چھوٹا', roman: 'chota', ps: 'کوچنی' },
  { en: 'happy', ur: 'خوش', roman: 'khush', ps: 'خوشحاله' },
  { en: 'sad', ur: 'اداس', roman: 'udas', ps: 'خپه' },
  { en: 'welcome', ur: 'خوش آمدید', roman: 'khush amdeed', ps: 'ښه راغلاست' },
  { en: 'project', ur: 'منصوبہ', roman: 'project', ps: 'پروژه' },
  { en: 'success', ur: 'کامیابی', roman: 'kamyabi', ps: 'بریالیتوب' },
  { en: 'future', ur: 'مستقبل', roman: 'mustaqbil', ps: 'راتلونکی' },
  { en: 'life', ur: 'زندگی', roman: 'zindagi', ps: 'ژوند' },
  { en: 'peace', ur: 'امن', roman: 'aman', ps: 'سوله' },
  { en: 'love', ur: 'محبت', roman: 'muhabbat', ps: 'مینه' },
  { en: 'work', ur: 'کام', roman: 'kaam', ps: 'کار' },
  { en: 'time', ur: 'وقت', roman: 'waqt', ps: 'وخت' },
  { en: 'money', ur: 'پیسہ', roman: 'paisa', ps: 'پیسې' },
  { en: 'night', ur: 'رات', roman: 'raat', ps: 'شپه' },
  { en: 'day', ur: 'دن', roman: 'din', ps: 'ورځ' },
  { en: 'morning', ur: 'صبح', roman: 'subah', ps: 'سهار' },
  { en: 'question', ur: 'سوال', roman: 'sawal', ps: 'پوښتنه' },
  { en: 'answer', ur: 'جواب', roman: 'jawab', ps: 'ځواب' },
  { en: 'open', ur: 'کھولیں', roman: 'kholo', ps: 'خلاص کړه' },
  { en: 'close', ur: 'بند کریں', roman: 'band karo', ps: 'بند کړه' },
  { en: 'save', ur: 'محفوظ کریں', roman: 'save karo', ps: 'خوندي کړه' },
  { en: 'message', ur: 'پیغام', roman: 'paigham', ps: 'پیغام' },
  { en: 'voice', ur: 'آواز', roman: 'awaaz', ps: 'غږ' },
  { en: 'picture', ur: 'تصویر', roman: 'tasveer', ps: 'انځور' },
  { en: 'video', ur: 'ویڈیو', roman: 'video', ps: 'ویډیو' },
  { en: 'problem', ur: 'مسئلہ', roman: 'masla', ps: 'ستونزه' },
  { en: 'solution', ur: 'حل', roman: 'hal', ps: 'حل' },
  { en: 'education', ur: 'تعلیم', roman: 'taleem', ps: 'زده کړه' },
  { en: 'science', ur: 'سائنس', roman: 'science', ps: 'ساینس' },
  { en: 'technology', ur: 'ٹیکنالوجی', roman: 'technology', ps: 'ټکنالوژي' },
  { en: 'programming', ur: 'پروگرامنگ', roman: 'programming', ps: 'پروګرامینګ' },
  { en: 'music', ur: 'موسیقی', roman: 'music', ps: 'موسیقي' },
  { en: 'weather', ur: 'موسم', roman: 'mausam', ps: 'هوا' },
  { en: 'world', ur: 'دنیا', roman: 'dunya', ps: 'نړۍ' },
  { en: 'pakistan', ur: 'پاکستان', roman: 'pakistan', ps: 'پاکستان' },
];

export type TargetLang = 'en' | 'ur';

export function detectLanguageLabel(text: string): string {
  if (/[ښږځڅڼړټډېۍؤ]/.test(text)) return 'Pashto (پښتو)';
  if (/[\u0600-\u06FF]/.test(text)) return 'Urdu (اردو)';
  if (/\b(yaar|bhai|kaise|kya|haal|shukriya|theek|haan|nahi|acha|bahut|taleem|zindagi|mera|meri|aap|tum|mujhe)\b/i.test(text)) {
    return 'Roman Urdu';
  }
  return 'English';
}

export function translateOffline(
  rawText: string,
  target: TargetLang
): {
  translated: string;
  exactMatch: boolean;
  detectedLanguage: string;
  note: string;
} {
  const text = rawText.trim();
  const normalized = text.toLowerCase().replace(/[?.!,؛؟]/g, '').trim();
  const detectedLanguage = detectLanguageLabel(text);

  if (!text) {
    return {
      translated: '',
      exactMatch: false,
      detectedLanguage,
      note: 'Enter or record text first.',
    };
  }

  // Exact full-phrase match first
  for (const entry of PHRASEBOOK) {
    const enNorm = entry.en.toLowerCase();
    const urNorm = entry.ur.replace(/[?.!,؛؟]/g, '').trim();
    const romNorm = entry.roman.toLowerCase().replace(/[?.!,]/g, '').trim();
    const psNorm = (entry.ps ?? '').replace(/[?.!,؛؟]/g, '').trim();

    if (
      normalized === enNorm ||
      normalized === urNorm ||
      normalized === romNorm ||
      (psNorm && normalized === psNorm)
    ) {
      return {
        translated: target === 'ur' ? entry.ur : entry.en.charAt(0).toUpperCase() + entry.en.slice(1),
        exactMatch: true,
        detectedLanguage,
        note: 'Translated offline via built-in phrasebook.',
      };
    }
  }

  // Word / sub-phrase replacement pass (longest phrases first)
  const sorted = [...PHRASEBOOK].sort((a, b) => b.en.length - a.en.length);
  let output = text;
  let hits = 0;

  for (const entry of sorted) {
    if (target === 'ur') {
      const enRe = new RegExp(`\\b${entry.en.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'gi');
      if (enRe.test(output)) {
        output = output.replace(enRe, entry.ur);
        hits++;
      }
    } else {
      if (output.includes(entry.ur)) {
        output = output.split(entry.ur).join(entry.en);
        hits++;
      }
      if (entry.ps && output.includes(entry.ps)) {
        output = output.split(entry.ps).join(entry.en);
        hits++;
      }
      const romRe = new RegExp(`\\b${entry.roman.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'gi');
      if (romRe.test(output)) {
        output = output.replace(romRe, entry.en);
        hits++;
      }
    }
  }

  if (hits > 0) {
    return {
      translated: output,
      exactMatch: false,
      detectedLanguage,
      note: 'Partial offline dictionary translation. Go online with Gemini for full sentence accuracy.',
    };
  }

  return {
    translated: '',
    exactMatch: false,
    detectedLanguage,
    note: 'I am currently offline and this sentence is outside my compact offline dictionary. Connect to the internet and turn on Gemini Online for full Urdu, Pashto, and English translation.',
  };
}

export function buildOfflineTopicOutline(rawText: string): {
  title: string;
  body: string;
  detectedLanguage: string;
} {
  const detectedLanguage = detectLanguageLabel(rawText);
  const translatedAttempt = translateOffline(rawText, 'en');
  const coreText = translatedAttempt.translated || rawText.trim();
  const shortTitle =
    coreText.split(/\s+/).slice(0, 6).join(' ').replace(/[.,;:!?؟]+$/, '') || 'Offline Topic Outline';
  const title = shortTitle.charAt(0).toUpperCase() + shortTitle.slice(1);

  const body = [
    `Introduction`,
    `This offline topic outline is prepared from your note: "${coreText}".`,
    ``,
    `Key Points`,
    `• Background: Define the main idea clearly in your own words.`,
    `• Importance: Explain why this subject matters in daily life or study.`,
    `• Real-World Example: Share one practical example or observation.`,
    `• Challenge & Solution: Mention one obstacle and a simple way to address it.`,
    ``,
    `Conclusion`,
    `Review these points and turn on Gemini Online when connected to expand this into a full fluent English essay or presentation.`,
  ].join('\n');

  return { title, body, detectedLanguage };
}
