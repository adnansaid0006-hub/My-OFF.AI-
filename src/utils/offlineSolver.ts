// Safe, zero-eval offline problem solver for math, equations, unit conversions,
// averages, percentages, and practical everyday Q&A (English + Roman Urdu).

function formatNumber(value: number): string {
  if (!Number.isFinite(value)) return String(value);
  if (Math.abs(value - Math.round(value)) < 1e-9) return String(Math.round(value));
  return Number(value.toFixed(6)).toString();
}

// Recursive-descent math expression evaluator (supports +, -, *, /, ^, (), sqrt)
function evaluateSafeMath(raw: string): number | null {
  const expr = raw
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/\s+/g, '')
    .toLowerCase();

  if (!expr || !/^[0-9+\-*/^().a-z]+$/.test(expr)) return null;

  let pos = 0;

  function parseExpression(): number | null {
    let left = parseTerm();
    if (left === null) return null;
    while (pos < expr.length && (expr[pos] === '+' || expr[pos] === '-')) {
      const op = expr[pos++];
      const right = parseTerm();
      if (right === null) return null;
      left = op === '+' ? left + right : left - right;
    }
    return left;
  }

  function parseTerm(): number | null {
    let left = parsePower();
    if (left === null) return null;
    while (pos < expr.length && (expr[pos] === '*' || expr[pos] === '/')) {
      const op = expr[pos++];
      const right = parsePower();
      if (right === null) return null;
      if (op === '/' && right === 0) return null;
      left = op === '*' ? left * right : left / right;
    }
    return left;
  }

  function parsePower(): number | null {
    const base = parseUnary();
    if (base === null) return null;
    if (pos < expr.length && expr[pos] === '^') {
      pos++;
      const exponent = parsePower();
      if (exponent === null) return null;
      return Math.pow(base, exponent);
    }
    return base;
  }

  function parseUnary(): number | null {
    if (expr[pos] === '+') {
      pos++;
      return parseUnary();
    }
    if (expr[pos] === '-') {
      pos++;
      const val = parseUnary();
      return val === null ? null : -val;
    }
    return parsePrimary();
  }

  function parsePrimary(): number | null {
    if (expr.startsWith('sqrt(', pos)) {
      pos += 5;
      const inner = parseExpression();
      if (inner === null || inner < 0 || expr[pos] !== ')') return null;
      pos++;
      return Math.sqrt(inner);
    }
    if (expr.startsWith('pi', pos)) {
      pos += 2;
      return Math.PI;
    }
    if (expr[pos] === '(') {
      pos++;
      const inner = parseExpression();
      if (inner === null || expr[pos] !== ')') return null;
      pos++;
      return inner;
    }
    const start = pos;
    let seenDot = false;
    while (
      pos < expr.length &&
      ((expr[pos] >= '0' && expr[pos] <= '9') || (expr[pos] === '.' && !seenDot))
    ) {
      if (expr[pos] === '.') seenDot = true;
      pos++;
    }
    if (pos === start) return null;
    const num = Number(expr.slice(start, pos));
    return Number.isFinite(num) ? num : null;
  }

  const result = parseExpression();
  if (result === null || pos !== expr.length || !Number.isFinite(result)) return null;
  return result;
}

function solveLinearEquation(cleaned: string, isRomanUrdu: boolean): string | null {
  const match = cleaned.match(
    /^([+-]?\d*(?:\.\d+)?)\s*x\s*(?:([+-])\s*(\d+(?:\.\d+)?))?\s*=\s*([+-]?\d+(?:\.\d+)?)$/i
  );
  if (!match) return null;

  const rawA = match[1].replace(/\s+/g, '');
  const a = rawA === '' || rawA === '+' ? 1 : rawA === '-' ? -1 : Number(rawA);
  if (!Number.isFinite(a) || a === 0) return null;

  const sign = match[2] === '-' ? -1 : 1;
  const b = match[3] ? sign * Number(match[3]) : 0;
  const c = Number(match[4]);
  if (!Number.isFinite(b) || !Number.isFinite(c)) return null;

  const rhs = c - b;
  const x = rhs / a;

  if (isRomanUrdu) {
    return [
      `Equation: ${cleaned}`,
      `Step 1: ${formatNumber(a)}x = ${formatNumber(c)} ${b >= 0 ? `- ${formatNumber(b)}` : `+ ${formatNumber(Math.abs(b))}`} = ${formatNumber(rhs)}`,
      `Step 2: x = ${formatNumber(rhs)} / ${formatNumber(a)} = **${formatNumber(x)}**`,
    ].join('\n');
  }

  return [
    `Equation: ${cleaned}`,
    `Step 1: ${formatNumber(a)}x = ${formatNumber(c)} ${b >= 0 ? `- ${formatNumber(b)}` : `+ ${formatNumber(Math.abs(b))}`} = ${formatNumber(rhs)}`,
    `Step 2: x = ${formatNumber(rhs)} / ${formatNumber(a)} = **${formatNumber(x)}**`,
  ].join('\n');
}

function solveUnitConversion(input: string, isRomanUrdu: boolean): string | null {
  const match = input.match(
    /(?:convert\s+)?(-?\d+(?:\.\d+)?)\s*(km|kilometers?|mi|miles?|m|meters?|cm|in|inches?|ft|feet|kg|kilograms?|g|grams?|lb|lbs|pounds?|c|celsius|f|fahrenheit|hr|hrs|hours?|min|mins|minutes?|sec|secs|seconds?|gb|mb|kb)\s+(?:to|in|mein|into)\s+(km|kilometers?|mi|miles?|m|meters?|cm|in|inches?|ft|feet|kg|kilograms?|g|grams?|lb|lbs|pounds?|c|celsius|f|fahrenheit|hr|hrs|hours?|min|mins|minutes?|sec|secs|seconds?|gb|mb|kb)\b/i
  );
  if (!match) return null;

  const val = Number(match[1]);
  const normalize = (u: string) => {
    const l = u.toLowerCase();
    if (l.startsWith('km') || l.startsWith('kilometer')) return 'km';
    if (l === 'mi' || l.startsWith('mile')) return 'mi';
    if (l === 'm' || l.startsWith('meter')) return 'm';
    if (l === 'cm') return 'cm';
    if (l === 'in' || l.startsWith('inch')) return 'in';
    if (l === 'ft' || l === 'feet') return 'ft';
    if (l === 'kg' || l.startsWith('kilogram')) return 'kg';
    if (l === 'g' || l.startsWith('gram')) return 'g';
    if (l === 'lb' || l === 'lbs' || l.startsWith('pound')) return 'lb';
    if (l === 'c' || l.startsWith('celsius')) return 'c';
    if (l === 'f' || l.startsWith('fahrenheit')) return 'f';
    if (l.startsWith('hr') || l.startsWith('hour')) return 'hr';
    if (l.startsWith('min')) return 'min';
    if (l.startsWith('sec')) return 'sec';
    if (l === 'gb') return 'gb';
    if (l === 'mb') return 'mb';
    if (l === 'kb') return 'kb';
    return l;
  };

  const from = normalize(match[2]);
  const to = normalize(match[3]);
  let result: number | null = null;

  // Temperature
  if (from === 'c' && to === 'f') result = (val * 9) / 5 + 32;
  else if (from === 'f' && to === 'c') result = ((val - 32) * 5) / 9;
  // Length via meters
  else if (['km', 'mi', 'm', 'cm', 'in', 'ft'].includes(from) && ['km', 'mi', 'm', 'cm', 'in', 'ft'].includes(to)) {
    const toMeters: Record<string, number> = { km: 1000, mi: 1609.344, m: 1, cm: 0.01, in: 0.0254, ft: 0.3048 };
    result = (val * toMeters[from]) / toMeters[to];
  }
  // Weight via kg
  else if (['kg', 'g', 'lb'].includes(from) && ['kg', 'g', 'lb'].includes(to)) {
    const toKg: Record<string, number> = { kg: 1, g: 0.001, lb: 0.45359237 };
    result = (val * toKg[from]) / toKg[to];
  }
  // Time via seconds
  else if (['hr', 'min', 'sec'].includes(from) && ['hr', 'min', 'sec'].includes(to)) {
    const toSec: Record<string, number> = { hr: 3600, min: 60, sec: 1 };
    result = (val * toSec[from]) / toSec[to];
  }
  // Data via MB
  else if (['gb', 'mb', 'kb'].includes(from) && ['gb', 'mb', 'kb'].includes(to)) {
    const toMb: Record<string, number> = { gb: 1024, mb: 1, kb: 1 / 1024 };
    result = (val * toMb[from]) / toMb[to];
  }

  if (result === null) return null;
  return isRomanUrdu
    ? `${formatNumber(val)} ${from.toUpperCase()} = **${formatNumber(result)} ${to.toUpperCase()}**`
    : `${formatNumber(val)} ${from.toUpperCase()} = **${formatNumber(result)} ${to.toUpperCase()}**`;
}

interface OfflineKnowledgeEntry {
  pattern: RegExp;
  replyEn: string;
  replyUr: string;
}

const OFFLINE_KNOWLEDGE: OfflineKnowledgeEntry[] = [
  {
    pattern: /(phone|mobile).*(slow|hang|lag|freeze|storage|memory)|mobile\s+hang|phone\s+slow/i,
    replyEn:
      'Quick offline fixes for a slow phone:\n• Restart the phone to clear temporary memory.\n• Delete unused apps, old videos, and large WhatsApp media.\n• Clear cache for heavy apps in Settings > Apps.\n• Keep at least 15% free storage so updates and apps run smoothly.\n• Lower background app refresh and keep brightness on auto.',
    replyUr:
      'Slow ya hang mobile theek karne ke offline tips:\n• Phone ek dafa restart karo taake RAM fresh ho jaye.\n• Faltu apps, purani videos, aur heavy WhatsApp media delete karo.\n• Settings > Apps mein ja kar bari apps ka cache clear karo.\n• Kam az kam 15% storage khali rakho.\n• Background mein chalne wali unused apps band rakho.',
  },
  {
    pattern: /(wifi|wi-fi|internet|network|data).*(not\s+working|slow|issue|problem|disconnect|nahi\s+chal|masla)/i,
    replyEn:
      'Quick internet / Wi-Fi troubleshooting steps:\n• Toggle Airplane Mode on for 10 seconds, then turn it off.\n• Restart your router/modem (unplug for 20 seconds).\n• Forget the Wi-Fi network and reconnect with the password.\n• Check if mobile data works on another app to confirm whether it is a router or carrier issue.',
    replyUr:
      'Internet / Wi-Fi masla hal karne ke steps:\n• 10 second ke liye Airplane Mode ON kar ke OFF karo.\n• Router/modem ko 20 second ke liye off kar ke dobara chalao.\n• Wi-Fi ko "Forget" kar ke password se dobara connect karo.\n• Check karo ke dusre phone par net chal raha hai ya nahi.',
  },
  {
    pattern: /(battery).*(drain|fast|low|jaldi\s+khatam|charging|charge)/i,
    replyEn:
      'How to improve battery life:\n• Turn on Battery Saver mode and lower screen brightness.\n• Turn off Bluetooth, GPS, and Hotspot when not needed.\n• Avoid using the phone while charging or leaving it in high heat.\n• Check Settings > Battery to see which app is draining the most power.',
    replyUr:
      'Battery bachane ke asaan tips:\n• Battery Saver ON karo aur screen brightness kam rakho.\n• Bluetooth, GPS aur Hotspot jab zaroorat na ho band rakho.\n• Charging ke dauran phone ka heavy istemal na karo.\n• Settings > Battery mein dekho kaunsi app sabse zyada charge le rahi hai.',
  },
  {
    pattern: /(headache|sar\s+dard|fever|bukhar|cold|zukam|cough|khansi|flu)/i,
    replyEn:
      'General self-care tips for mild fever, cold, or headache:\n• Rest well and drink plenty of water, warm soup, or ORS.\n• Keep the room comfortable and reduce bright screen time if you have a headache.\n• A cool damp cloth on the forehead can ease discomfort.\n• Consult a qualified doctor immediately if fever is high, lasts more than 2–3 days, or symptoms worsen.',
    replyUr:
      'Halkay bukhar, zukam ya sar dard mein basic care:\n• Khoob paani, yakhni ya ORS piyo aur aaram karo.\n• Sar dard ho toh mobile screen aur tez roshni se thoda door raho.\n• Thanday paani ki patti se aaram mil sakta hai.\n• Agar bukhar tez ho ya 2–3 din se zyada rahe toh foran doctor se mashwara karo.',
  },
  {
    pattern: /(study|exam|parhai|padhai|focus|concentrat|yaad\s+nahi|memoriz)/i,
    replyEn:
      'Proven offline study method:\n• Study in focused 25-minute blocks with 5-minute breaks (Pomodoro).\n• Write short key points in your own words instead of re-reading passively.\n• Test yourself with quick questions after each topic.\n• Keep your phone in another room or on Do Not Disturb.\n• Review tough topics right before sleep for better recall.',
    replyUr:
      'Behtareen parhai aur focus ka tareeqa:\n• 25 minute pure focus se parho, phir 5 minute break lo (Pomodoro).\n• Sirf reading ke bajaye apne alfaz mein chote notes banao.\n• Har topic ke baad khud se 2–3 sawal pooch kar test karo.\n• Parhai ke waqt notifications aur social media band rakho.\n• Mushkil topics sone se pehle ek dafa revise karo.',
  },
  {
    pattern: /(sleep|neend|insomnia|so\s+nahi)/i,
    replyEn:
      'Better sleep habits:\n• Avoid bright screens and caffeine 1 hour before bed.\n• Keep your bedroom dark, cool, and quiet.\n• Sleep and wake up around the same time every day.\n• Try slow deep breathing (inhale 4s, hold 4s, exhale 6s).',
    replyUr:
      'Achi neend ke liye tips:\n• Sone se 1 ghanta pehle mobile screen aur chai/coffee avoid karo.\n• Kamra thanda, khamosh aur dark rakho.\n• Rozana taqreeban aik hi waqt par sone ki aadat banao.\n• Gehri saans lo (4 sec andar, 4 sec hold, 6 sec bahar).',
  },
  {
    pattern: /(password|hack|security|safe|scam)/i,
    replyEn:
      'Strong account security tips:\n• Use a unique 12+ character passphrase with letters, numbers, and symbols.\n• Turn on Two-Factor Authentication (2FA) on email and banking apps.\n• Never share OTP codes with anyone on call, SMS, or WhatsApp.\n• Avoid clicking unknown prize or verification links.',
    replyUr:
      'Account aur mobile security tips:\n• Kam az kam 12 letters/numbers wala strong aur unique password rakho.\n• Email aur banking apps par Two-Factor Authentication (2FA) ON karo.\n• Kisi ko bhi OTP code call ya message par kabhi mat do.\n• Unknown inaam ya verification links par click mat karo.',
  },
  {
    pattern: /(gravity|newton|photosynthesis|solar\s+system|planets|boiling\s+point|speed\s+of\s+light)/i,
    replyEn:
      'Quick science reference:\n• Gravity: force pulling masses together (Earth gravity ≈ 9.8 m/s²).\n• Photosynthesis: plants use sunlight, water, and CO₂ to make glucose and release oxygen.\n• Boiling point of water: 100°C (212°F) at sea level.\n• Speed of light: ≈ 299,792 km/s.\n• Solar system planets (8): Mercury, Venus, Earth, Mars, Jupiter, Saturn, Uranus, Neptune.',
    replyUr:
      'Basic science facts:\n• Gravity: zameen ki kashish-e-saqal ≈ 9.8 m/s².\n• Photosynthesis: poday dhoop, paani aur CO₂ se khurak banate hain aur oxygen chortay hain.\n• Paani ka boiling point: 100°C (212°F).\n• Roshni ki raftaar: taqreeban 299,792 km/s.\n• Solar system ke 8 planets: Mercury, Venus, Earth, Mars, Jupiter, Saturn, Uranus, Neptune.',
  },
  {
    pattern: /(html|css|javascript|python|coding|programming)\b/i,
    replyEn:
      'Quick coding overview:\n• HTML defines the structure of a webpage (headings, buttons, inputs).\n• CSS controls colors, layout, spacing, and responsive design.\n• JavaScript adds interactivity, logic, and offline storage in the browser.\n• Python is great for automation, AI, data science, and beginners.',
    replyUr:
      'Coding basics ka short intro:\n• HTML webpage ka structure banata hai (headings, buttons, forms).\n• CSS rang, design, aur mobile responsive layout set karta hai.\n• JavaScript website mein logic aur interactive features dalta hai.\n• Python automation, AI, aur beginners ke liye best language hai.',
  },
];

export function solveOfflineProblem(rawInput: string, isRomanUrdu: boolean): string | null {
  const cleanedPrefix = rawInput
    .replace(/^(?:offline\s+problem|solve\s+problem|problem|solve|calculate|compute|math|saw?al)\s*[:\-]\s*/i, '')
    .replace(/\?+$/, '')
    .trim();

  if (!cleanedPrefix) return null;

  // 1. Percentages: "15% of 200" or "200 ka 15%"
  const pctEn = cleanedPrefix.match(/(-?\d+(?:\.\d+)?)\s*%\s*(?:of|x)\s*(-?\d+(?:\.\d+)?)/i);
  if (pctEn) {
    const pct = Number(pctEn[1]);
    const total = Number(pctEn[2]);
    const ans = (pct / 100) * total;
    return isRomanUrdu
      ? `${formatNumber(total)} ka ${formatNumber(pct)}% = **${formatNumber(ans)}** hota hai.`
      : `${formatNumber(pct)}% of ${formatNumber(total)} = **${formatNumber(ans)}**.`;
  }
  const pctUr = cleanedPrefix.match(/(-?\d+(?:\.\d+)?)\s+ka\s+(-?\d+(?:\.\d+)?)\s*%/i);
  if (pctUr) {
    const total = Number(pctUr[1]);
    const pct = Number(pctUr[2]);
    const ans = (pct / 100) * total;
    return `${formatNumber(total)} ka ${formatNumber(pct)}% = **${formatNumber(ans)}** hota hai.`;
  }

  // 2. Average / Sum of list of numbers
  const avgMatch = cleanedPrefix.match(/^(?:average|avg|mean|sum|total)\s+(?:of\s+)?([0-9.,\s\-]+)$/i);
  if (avgMatch) {
    const nums = avgMatch[1]
      .split(/[,\s]+/)
      .map(Number)
      .filter((n) => Number.isFinite(n));
    if (nums.length >= 2) {
      const sum = nums.reduce((acc, n) => acc + n, 0);
      const isSum = /^(?:sum|total)/i.test(cleanedPrefix);
      if (isSum) {
        return isRomanUrdu
          ? `Sum (${nums.join(' + ')}) = **${formatNumber(sum)}**`
          : `Sum (${nums.join(' + ')}) = **${formatNumber(sum)}**`;
      }
      const avg = sum / nums.length;
      return isRomanUrdu
        ? `Average of ${nums.length} numbers = **${formatNumber(avg)}** (Total: ${formatNumber(sum)})`
        : `Average of ${nums.length} numbers = **${formatNumber(avg)}** (Sum: ${formatNumber(sum)})`;
    }
  }

  // 3. Linear equation (e.g., "2x + 4 = 10")
  const eqResult = solveLinearEquation(cleanedPrefix, isRomanUrdu);
  if (eqResult) return eqResult;

  // 4. Unit conversion
  const convResult = solveUnitConversion(cleanedPrefix, isRomanUrdu);
  if (convResult) return convResult;

  // 5. General math expression (e.g., "(25 + 15) * 4", "sqrt(144)", "what is 12 * 8")
  const exprCandidate = cleanedPrefix
    .replace(/^(?:what\s+is|kitna\s+hota\s+hai|kitna\s+hai|equals|equal\s+to)\s+/i, '')
    .replace(/\s+(?:kitna\s+hota\s+hai|kitna\s+hai|kya\s+hoga)$/i, '')
    .trim();

  if (/[+\-*/^×÷()]|sqrt\(/i.test(exprCandidate) && /^[0-9+\-*/^().×÷−\s,sqrtpi]+$/i.test(exprCandidate)) {
    const mathAnswer = evaluateSafeMath(exprCandidate);
    if (mathAnswer !== null) {
      return isRomanUrdu
        ? `${exprCandidate} = **${formatNumber(mathAnswer)}**`
        : `${exprCandidate} = **${formatNumber(mathAnswer)}**`;
    }
  }

  // 6. Offline practical Q&A knowledge base
  for (const entry of OFFLINE_KNOWLEDGE) {
    if (entry.pattern.test(cleanedPrefix)) {
      return isRomanUrdu ? entry.replyUr : entry.replyEn;
    }
  }

  return null;
}
