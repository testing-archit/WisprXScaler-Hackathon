import { findFlags } from './rules.config.mjs';
import { trendFindings } from './trends.mjs';
import { gestationAt, ancSchedule } from './pregnancy.mjs';

// Advice the ASHA plays to the woman herself, chosen from her own findings.
// Wording follows the standard messages of the MCP card and ANC guidance; it is
// demo text, to be reviewed by a clinician, and never replaces a referral.
export const counsellingSource =
  'Based on the MCP card and MoHFW ANC counselling messages. Demo text, to be reviewed by a clinician.';

const messages = {
  dangerNow: {
    hi: '{name} जी, आपकी जाँच में कुछ ऐसा मिला है जिसे आज ही डॉक्टर को दिखाना ज़रूरी है। देर मत कीजिए, आशा दीदी आपके साथ अस्पताल जाने का इंतज़ाम कर रही हैं।',
    en: '{name}, something in your check needs a doctor today. Please do not wait; your ASHA is arranging for you to go to the hospital.',
  },
  bp: {
    hi: '{name} जी, आपका बीपी ज़्यादा है। अगर तेज़ सिरदर्द हो, धुंधला दिखे, चेहरे या हाथों में सूजन आए, या दौरा पड़े, तो तुरंत 108 पर फ़ोन करें। आराम करें और डॉक्टर की बताई दवा समय पर लें।',
    en: '{name}, your blood pressure is high. If you get a severe headache, blurred vision, swelling of the face or hands, or a fit, call 108 at once. Rest, and take any medicine the doctor gives you on time.',
  },
  anaemia: {
    hi: '{name} जी, आपके खून की कमी है। रोज़ आयरन की गोली रात को खाने के बाद लें, चाय के साथ नहीं। हरी पत्तेदार सब्ज़ी, गुड़, चना और दाल खाएँ। नींबू या आँवला आयरन को शरीर में लगने में मदद करता है।',
    en: '{name}, your blood is low in iron. Take your iron tablet every night after food, not with tea. Eat green leafy vegetables, jaggery, chana and dal. Lemon or amla helps your body take in the iron.',
  },
  severeAnaemia: {
    hi: '{name} जी, आपका हीमोग्लोबिन बहुत कम है। इससे आपको और बच्चे को ख़तरा है। आज ही स्वास्थ्य केंद्र जाकर जाँच और इलाज करवाएँ।',
    en: '{name}, your haemoglobin is very low, which is a risk for you and your baby. Please go to the health centre today for treatment.',
  },
  iron: {
    hi: '{name} जी, आयरन की गोली रोज़ लेना बहुत ज़रूरी है। इससे काला मल या थोड़ी उलटी जैसा लगना आम बात है, घबराएँ नहीं। गोली खत्म हो जाए तो आशा दीदी को बताइए।',
    en: '{name}, taking your iron tablet every day matters a lot. Black stools or mild nausea are common and nothing to worry about. Tell your ASHA when the tablets run out.',
  },
  nutrition: {
    hi: '{name} जी, आपका वज़न कम बढ़ रहा है। दिन में एक बार ज़्यादा खाना खाएँ, और आंगनवाड़ी से मिलने वाला पोषण आहार ज़रूर लें। दूध, दाल, अंडा या मूँगफली अच्छे हैं।',
    en: '{name}, your weight is going up too slowly. Eat one extra meal a day and take the nutrition supplement from the anganwadi. Milk, dal, eggs or groundnuts are good.',
  },
  birthPlan: {
    hi: '{name} जी, प्रसव का समय पास है। तय कर लीजिए कि किस अस्पताल जाएँगी, कौन साथ जाएगा, और 102 या 108 का नंबर पास रखें। ज़रूरी कपड़े और कागज़ एक थैले में तैयार रखें।',
    en: '{name}, your delivery is near. Decide which hospital you will go to and who will go with you, and keep the 102 or 108 number handy. Pack clothes and papers in one bag.',
  },
  ancNext: {
    hi: '{name} जी, आपकी अगली प्रसवपूर्व जाँच का समय आ गया है। जाँच में बीपी, खून और बच्चे की बढ़त देखी जाती है, इसलिए ज़रूर आइए।',
    en: '{name}, it is time for your next antenatal check. It looks at your BP, your blood and the baby’s growth, so please come.',
  },
  dangerSigns: {
    hi: '{name} जी, इनमें से कुछ भी हो तो तुरंत अस्पताल जाएँ: खून आना, तेज़ सिरदर्द, धुंधला दिखना, दौरा पड़ना, तेज़ बुखार, या बच्चे की हलचल कम होना।',
    en: '{name}, go to the hospital at once if you have bleeding, a severe headache, blurred vision, a fit, high fever, or the baby moving less.',
  },
  newborn: {
    hi: '{name} जी, बच्चे को सिर्फ़ माँ का दूध पिलाएँ, पानी या घुट्टी नहीं। बच्चे को गर्म रखें और नाल पर कुछ न लगाएँ। अगर बच्चा दूध न पिए, तेज़ साँस ले, या ठंडा या बहुत गर्म लगे, तो तुरंत बताइए।',
    en: '{name}, give the baby only breast milk, no water or ghutti. Keep the baby warm and put nothing on the cord. If the baby will not feed, breathes fast, or feels cold or very hot, tell your ASHA at once.',
  },
};

// The messages that fit this woman now, most important first, at most four.
export function counsellingFor(visits, household = {}, now = new Date()) {
  const ordered = [...visits].sort((a, b) => a.at.localeCompare(b.at));
  const latest = ordered.at(-1);
  if (!latest) return [];
  if (latest.type === 'pnc' || household.delivered) return ['newborn'];
  const flags = new Set(findFlags(latest).map((r) => r.id));
  const trends = new Set(trendFindings(ordered, household, now).map((f) => f.id));
  const picked = [];
  const add = (id, when) => when && !picked.includes(id) && picked.push(id);
  const urgent = findFlags(latest).some((r) => r.severity === 'urgent');
  add('dangerNow', urgent);
  add('severeAnaemia', flags.has('severeHb'));
  add('bp', flags.has('bp') || flags.has('swellingBp') || trends.has('bpPersistent') || trends.has('bpRising'));
  add('anaemia', !flags.has('severeHb') && (flags.has('lowHb') || trends.has('hbFalling') || trends.has('anaemiaPersistent')));
  add('iron', latest.iron === false || trends.has('ironRepeated'));
  add('nutrition', trends.has('weightLow'));
  const week = household.lmp ? gestationAt(household.lmp, now)?.weeks : null;
  add('birthPlan', week != null && week >= 32);
  add('ancNext', household.lmp && ancSchedule(household.lmp, ordered, now).some((c) => c.status === 'due'));
  add('dangerSigns', true);
  return picked.slice(0, 4);
}

// Text in Hindi or English; other languages are translated on the server when
// a translation key is set, and otherwise fall back to English.
export function counsellingText(id, lang, name) {
  const row = messages[id];
  if (!row) return '';
  return (row[lang] || row.en).replace('{name}', name);
}
export const counsellingIds = Object.keys(messages);
