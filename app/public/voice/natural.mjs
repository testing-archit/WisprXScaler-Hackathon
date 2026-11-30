// Spoken read-back in full, conversational sentences, the way an ANM would say
// it back, instead of clipped field labels. Hindi and English have their own
// phrasing; other languages keep their language-pack templates.
const hindiOrdinals = ['', 'पहला', 'दूसरा', 'तीसरा', 'चौथा', 'पाँचवाँ', 'छठा', 'सातवाँ', 'आठवाँ', 'नौवाँ', 'दसवाँ'];
const hindiOrdinal = (n) => hindiOrdinals[n] || n + 'वाँ';
const englishOrdinal = (n) => n + (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th');

const raisedBp = (v) => v.systolic >= 140 || v.diastolic >= 90;
const phrases = {
  hi: {
    person: (v, n) => n.person + ' जी की विज़िट सुनिए',
    age: (v) => 'उम्र ' + v.age + ' साल है',
    month: (v) => hindiOrdinal(v.month) + ' महीना चल रहा है',
    bp: (v) =>
      'बीपी ' + v.systolic + ' बाय ' + v.diastolic + ' है' + (raisedBp(v) ? ', जो ज़्यादा है' : ', जो ठीक है'),
    hb: (v) => 'हीमोग्लोबिन ' + v.hb + ' है' + (v.hb < 7 ? ', जो बहुत कम है' : v.hb < 11 ? ', जो कम है' : ''),
    weight: (v) => 'वज़न ' + v.weight + ' किलो है',
    next: (v) => 'अगली मुलाकात ' + v.next + ' को है',
    symptoms: (v, n) => 'उन्होंने बताया: ' + n.symptoms,
    iron: (v) => (v.iron ? 'आयरन की गोली ले रही हैं' : 'आयरन की गोली नहीं ले रही हैं'),
    confirm: 'क्या सब सही है? हाँ बोलिए, या जो गलत है वह बताइए।',
  },
  en: {
    person: (v, n) => "Here is " + n.person + "'s visit",
    age: (v) => 'She is ' + v.age + ' years old',
    month: (v) => 'She is in her ' + englishOrdinal(v.month) + ' month',
    bp: (v) =>
      'BP is ' + v.systolic + ' by ' + v.diastolic + (raisedBp(v) ? ', which is high' : ', which is normal'),
    hb: (v) => 'Haemoglobin is ' + v.hb + (v.hb < 7 ? ', which is very low' : v.hb < 11 ? ', which is low' : ''),
    weight: (v) => 'Her weight is ' + v.weight + ' kilos',
    next: (v) => 'The next visit is on ' + v.next,
    symptoms: (v, n) => 'She reported ' + n.symptoms,
    iron: (v) => (v.iron ? 'She is taking her iron tablets' : 'She is not taking her iron tablets'),
    confirm: 'Is everything right? Say yes, or tell me what to change.',
  },
};

export function naturalSentence(key, visit, code, names) {
  const fn = phrases[code]?.[key];
  return fn ? fn(visit, names) + (code === 'hi' ? '।' : '.') : null;
}
export function naturalConfirm(code) {
  return phrases[code]?.confirm || null;
}

// Text as it should be heard: symbols and short forms become words, and the
// list separators used on screen become pauses.
export function speakable(text, code = 'en') {
  const hi = code === 'hi';
  return String(text)
    .replace(/(\d{2,3})\s*\/\s*(\d{2,3})/g, hi ? '$1 बाय $2' : '$1 by $2')
    .replace(/\bHb\b/g, hi ? 'हीमोग्लोबिन' : 'haemoglobin')
    .replace(/\bg\/dL\b/gi, hi ? 'ग्राम' : 'grams')
    .replace(/\bkg\b/gi, hi ? 'किलो' : 'kilos')
    .replace(/\bANC\b/g, hi ? 'प्रसवपूर्व जाँच' : 'antenatal check')
    .replace(/\bANM\b/g, hi ? 'ए एन एम' : 'A N M')
    .replace(/\s*·\s*/g, ', ')
    .replace(/\s*→\s*/g, hi ? ', फिर ' : ', then ')
    .replace(/\s+/g, ' ')
    .trim();
}
