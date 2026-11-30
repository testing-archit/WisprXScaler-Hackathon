import { normalize } from './i18n/numbers.mjs';

// "Ask Saathi": spoken questions about the guidelines, answered only from this
// fixed, reviewed set. Nothing is generated. A question that matches no entry
// well enough is answered with "ask your ANM". Answers summarise the MCP card,
// MoHFW ANC guidance, Anemia Mukt Bharat, HBNC and JSSK/PMSMA; they are demo
// text, to be reviewed by a clinician before use.
export const answers = [
  {
    id: 'cbacWho',
    keys: ['cbac', 'सीबैक', 'ncd', 'एनसीडी', 'kise bharna', 'किसे भरना', 'tees saal', '30 saal', 'तीस साल', 'checklist', 'jaanch suchi', 'जाँच सूची'],
    hi: 'सीबैक जाँच सूची 30 साल या उससे ज़्यादा उम्र के हर महिला और पुरुष की साल में एक बार भरें। स्कोर 4 से ज़्यादा हो तो उन्हें एनसीडी जाँच के दिन पहले बुलाएँ। भाग बी का कोई भी लक्षण हो, जैसे दो हफ़्ते से ज़्यादा खांसी, तो स्कोर कुछ भी हो, रेफ़र करें।',
    en: 'Fill the CBAC checklist once a year for every woman and man aged 30 or over. If the score is above 4, call them first on the NCD screening day. Any part B sign, such as a cough for more than two weeks, means referral whatever the score.',
    source: 'NP-NCD population based screening; CBAC form',
  },
  {
    id: 'bpLifestyle',
    keys: ['namak', 'नमक', 'salt', 'bp kaise kam', 'बीपी कैसे कम', 'parhez', 'परहेज़', 'bp ki dawa', 'बीपी की दवा', 'lifestyle'],
    hi: 'बीपी की दवा रोज़ एक ही समय पर लें, ठीक लगने पर भी बंद न करें। खाने में नमक कम करें, अचार, पापड़ और नमकीन कम खाएँ। रोज़ 30 मिनट तेज़ चलें। तंबाकू और शराब छोड़ें। हर महीने बीपी जाँच कराएँ और दवा खत्म होने से पहले ले आएँ।',
    en: 'Take BP medicine at the same time every day and do not stop when feeling well. Eat less salt, pickle, papad and namkeen. Walk briskly 30 minutes a day. Stop tobacco and alcohol. Get BP checked every month and collect medicine before it runs out.',
    source: 'NP-NCD hypertension management; NCD ASHA module',
  },
  {
    id: 'sugarSigns',
    keys: ['sugar', 'शुगर', 'diabetes', 'मधुमेह', 'madhumeh', 'sugar ki bimari', 'शुगर की बीमारी', 'sugar ki dawa', 'शुगर की दवा'],
    hi: 'बार-बार पेशाब, ज़्यादा प्यास या भूख, वज़न कम होना, घाव का देर से भरना और धुंधला दिखना शुगर के लक्षण हो सकते हैं। जाँच में शुगर ज़्यादा आए तो पीएचसी पर पक्की जाँच कराएँ। दवा रोज़ लें, मीठा और मैदा कम करें, रोज़ चलें, और पैरों के घाव पर नज़र रखें।',
    en: 'Passing urine often, more thirst or hunger, weight loss, slow-healing wounds and blurred vision can be signs of diabetes. If screening shows high sugar, get it confirmed at the PHC. Take medicine daily, eat less sugar and maida, walk every day, and watch for foot wounds.',
    source: 'NP-NCD diabetes management; NCD ASHA module',
  },
  {
    id: 'tobaccoQuit',
    keys: ['tambaku', 'तंबाकू', 'tobacco', 'gutkha', 'गुटखा', 'bidi', 'बीड़ी', 'cigarette', 'सिगरेट', 'chhodna', 'छोड़ना', 'nasha', 'नशा'],
    hi: 'तंबाकू छोड़ने की सलाह हर मुलाकात में दें। छोड़ने की एक तारीख तय करवाएँ, घर से तंबाकू हटवाएँ, और तलब हो तो पानी, सौंफ़ या इलायची लें। मुँह में न भरने वाला छाला या सफ़ेद-लाल दाग हो तो मुँह के कैंसर की जाँच के लिए भेजें। मुफ़्त मदद के लिए राष्ट्रीय तंबाकू छोड़ो हेल्पलाइन पर बात करवाएँ।',
    en: 'Advise quitting tobacco at every visit. Help set a quit date, remove tobacco from the house, and suggest water, saunf or cardamom for cravings. A mouth ulcer that does not heal or a white or red patch needs an oral cancer check. Connect them to the national tobacco quitline for free help.',
    source: 'National Tobacco Control Programme; NCD ASHA module',
  },
  {
    id: 'tbSigns',
    keys: ['tb', 'टीबी', 'tuberculosis', 'khansi', 'खांसी', 'khaansi', 'balgam', 'बलगम', 'kshay', 'क्षय'],
    hi: 'दो हफ़्ते से ज़्यादा खांसी, बलगम में खून, दो हफ़्ते से ज़्यादा बुखार, वज़न कम होना या रात को पसीना टीबी के लक्षण हैं। बलगम का सैंपल नज़दीकी टीबी जाँच केंद्र भेजें। घर में किसी को टीबी हो तो घर के सभी लोगों की जाँच करवाएँ। टीबी की जाँच और इलाज मुफ़्त है।',
    en: 'A cough for more than two weeks, blood in sputum, fever for more than two weeks, weight loss or night sweats are signs of TB. Send a sputum sample to the nearest TB testing centre. If someone at home has TB, get everyone in the household checked. TB testing and treatment are free.',
    source: 'National TB Elimination Programme; CBAC form part B',
  },
  {
    id: 'bpHigh',
    keys: ['bp', 'blood pressure', 'बीपी', 'ब्लड प्रेशर', 'raktchap', 'रक्तचाप', 'bp zyada', 'high bp', '140', '150', '160', 'बीपी ज़्यादा'],
    hi: 'बीपी 140/90 या उससे ज़्यादा हो तो उसी दिन दोबारा जाँचें और एक दिन के अंदर चिकित्सा अधिकारी को दिखाएँ। बीपी 160/110 या उससे ज़्यादा हो, या साथ में तेज़ सिरदर्द, धुंधला दिखना, सूजन या दौरा हो, तो तुरंत 108 बुलाकर अस्पताल भेजें।',
    en: 'If BP is 140/90 or more, recheck it the same day and have a medical officer see her within a day. If it is 160/110 or more, or she has a severe headache, blurred vision, swelling or a fit, call 108 and send her to hospital at once.',
    source: 'MoHFW ANC guidelines; MCP card',
  },
  {
    id: 'ironWhen',
    keys: ['iron', 'ifa', 'आयरन', 'iron ki goli', 'आयरन की गोली', 'lal goli', 'लाल गोली', 'iron tablet'],
    hi: 'गर्भावस्था के चौथे महीने से रोज़ एक आयरन-फ़ोलिक एसिड की गोली, कम से कम 180 दिन, और प्रसव के बाद भी 180 दिन। रात को खाने के बाद लें, चाय या दूध के साथ नहीं। खून की कमी हो तो डॉक्टर की सलाह से दो गोलियाँ रोज़।',
    en: 'From the fourth month of pregnancy, one iron-folic acid tablet daily for at least 180 days, and for 180 days after delivery. Take it at night after food, not with tea or milk. If she is anaemic, two tablets a day on the doctor’s advice.',
    source: 'Anemia Mukt Bharat; MCP card',
  },
  {
    id: 'calcium',
    keys: ['calcium', 'कैल्शियम', 'calcium ki goli', 'safed goli', 'सफ़ेद गोली'],
    hi: 'चौथे महीने से कैल्शियम की दो गोलियाँ रोज़, दिन में दो बार, 180 दिन तक। आयरन की गोली के साथ एक ही समय पर न लें।',
    en: 'From the fourth month, two calcium tablets a day, taken at two times, for 180 days. Do not take them at the same time as the iron tablet.',
    source: 'MoHFW calcium supplementation guidelines',
  },
  {
    id: 'td',
    keys: ['td', 'tt', 'टीडी', 'टीटी', 'tetanus', 'टिटनेस', 'injection', 'इंजेक्शन', 'teeka', 'टीका'],
    hi: 'पहली गर्भावस्था में टीडी के दो टीके: पहला जल्दी से जल्दी, दूसरा चार हफ़्ते बाद। अगर पिछले तीन साल में दो टीके लग चुके हैं, तो एक बूस्टर काफ़ी है।',
    en: 'In a first pregnancy, two Td injections: the first as early as possible and the second four weeks later. If she had two doses in a pregnancy within the last three years, one booster is enough.',
    source: 'MCP card; Universal Immunization Programme',
  },
  {
    id: 'ancSchedule',
    keys: ['anc', 'jaanch', 'जाँच', 'check up', 'checkup', 'kitni baar', 'कितनी बार', 'prasav purv', 'प्रसवपूर्व'],
    hi: 'कम से कम चार प्रसवपूर्व जाँच: पहली 12 हफ़्ते तक, दूसरी 14 से 26 हफ़्ते, तीसरी 28 से 34 हफ़्ते, और चौथी 36 हफ़्ते से प्रसव तक। हर महीने की 9 तारीख को प्रधानमंत्री सुरक्षित मातृत्व अभियान में डॉक्टर मुफ़्त जाँच करते हैं।',
    en: 'At least four antenatal checks: the first by 12 weeks, the second at 14 to 26 weeks, the third at 28 to 34 weeks, and the fourth from 36 weeks to delivery. On the 9th of every month, PMSMA gives a free check by a doctor.',
    source: 'MoHFW ANC guidelines; PMSMA',
  },
  {
    id: 'dangerSigns',
    keys: ['khatra', 'खतरा', 'danger', 'lakshan', 'लक्षण', 'emergency', 'turant', 'तुरंत', 'kab hospital', 'अस्पताल कब'],
    hi: 'इनमें से कुछ भी हो तो तुरंत 108 बुलाकर अस्पताल भेजें: खून आना, तेज़ सिरदर्द, धुंधला दिखना, दौरा, तेज़ बुखार, साँस फूलना, पेट में तेज़ दर्द, पानी की थैली फटना, या बच्चे की हलचल कम होना।',
    en: 'Call 108 and send her to hospital at once for any of these: bleeding, severe headache, blurred vision, a fit, high fever, breathlessness, severe abdominal pain, leaking water, or the baby moving less.',
    source: 'MCP card danger signs',
  },
  {
    id: 'anaemiaFood',
    keys: ['khoon ki kami', 'खून की कमी', 'anaemia', 'anemia', 'एनीमिया', 'hb kam', 'hemoglobin', 'हीमोग्लोबिन', 'khana', 'खाना', 'diet'],
    hi: 'खून की कमी में आयरन की गोली रोज़ लें। हरी पत्तेदार सब्ज़ी, गुड़, चना, दाल, अंडा और मांस खाएँ। नींबू या आँवला आयरन को शरीर में लगने में मदद करता है। Hb 7 से कम हो तो तुरंत अस्पताल भेजें।',
    en: 'For anaemia, take the iron tablet daily. Eat green leafy vegetables, jaggery, chana, dal, eggs and meat. Lemon or amla helps the body absorb iron. If Hb is below 7, refer to hospital at once.',
    source: 'Anemia Mukt Bharat',
  },
  {
    id: 'breastfeeding',
    keys: ['doodh', 'दूध', 'stanpan', 'स्तनपान', 'breastfeed', 'breast feeding', 'pilana', 'पिलाना', 'pani', 'पानी', 'ghutti', 'घुट्टी'],
    hi: 'जन्म के एक घंटे के अंदर माँ का दूध शुरू करें। छह महीने तक सिर्फ़ माँ का दूध, पानी या घुट्टी भी नहीं। दिन-रात में कम से कम आठ बार पिलाएँ।',
    en: 'Start breastfeeding within one hour of birth. Only breast milk for six months, not even water or ghutti. Feed at least eight times in a day and night.',
    source: 'MCP card; HBNC guidelines',
  },
  {
    id: 'newbornDanger',
    keys: ['bachcha', 'बच्चा', 'navjat', 'नवजात', 'newborn', 'baby', 'shishu', 'शिशु', 'bukhar bachche', 'thanda', 'navjat mein khatra', 'bachche mein khatra', 'नवजात में खतरा', 'newborn danger'],
    hi: 'नवजात में ये लक्षण हों तो तुरंत अस्पताल भेजें: दूध न पीना, तेज़ साँस (मिनट में 60 या ज़्यादा), छाती धँसना, बहुत ठंडा या गर्म शरीर, दौरा, सुस्ती, या पहले दिन पीलिया या हथेली-तलवों तक पीलापन।',
    en: 'Refer a newborn to hospital at once for: not feeding, fast breathing (60 a minute or more), chest in-drawing, a very cold or hot body, a fit, lethargy, or jaundice on the first day or reaching the palms and soles.',
    source: 'HBNC operational guidelines',
  },
  {
    id: 'hbncVisits',
    keys: ['hbnc', 'hbnc visits', 'ghar visit', 'घर विज़िट', 'kitni baar jaana', 'navjat visit', 'नवजात विज़िट'],
    hi: 'अस्पताल में प्रसव हो तो आशा छह बार घर जाती है: दिन 3, 7, 14, 21, 28 और 42। घर पर प्रसव हो तो पहले दिन भी जाएँ।',
    en: 'After a facility birth the ASHA visits six times: on days 3, 7, 14, 21, 28 and 42. After a home birth, also visit on the first day.',
    source: 'HBNC operational guidelines',
  },
  {
    id: 'jssk',
    keys: ['jssk', 'jsy', 'muft', 'मुफ़्त', 'free', 'paisa', 'पैसा', 'yojana', 'योजना', 'janani', 'जननी', 'gaadi', 'गाड़ी', 'ambulance', '102'],
    hi: 'सरकारी अस्पताल में प्रसव, दवा, जाँच, खाना और आने-जाने की गाड़ी (102) जननी शिशु सुरक्षा कार्यक्रम में मुफ़्त हैं। जननी सुरक्षा योजना में अस्पताल में प्रसव पर पैसे मिलते हैं; राशि एएनएम से पूछें।',
    en: 'In a government hospital, delivery, medicines, tests, food and transport (102) are free under JSSK. Janani Suraksha Yojana gives cash for delivering in a facility; check the amount with the ANM.',
    source: 'JSSK; JSY guidelines',
  },
  {
    id: 'spacing',
    keys: ['family planning', 'परिवार नियोजन', 'parivar niyojan', 'antar', 'अंतर', 'copper t', 'कॉपर टी', 'antara', 'अंतरा', 'mala', 'माला', 'chhaya', 'छाया', 'nasbandi', 'नसबंदी', 'condom'],
    hi: 'दो बच्चों के बीच कम से कम तीन साल का अंतर रखें। प्रसव के बाद कॉपर-टी, अंतरा इंजेक्शन (हर तीन महीने), छाया गोली (हफ़्ते में), माला-एन गोली या नसबंदी चुन सकते हैं। सब सरकारी केंद्र पर मुफ़्त है।',
    en: 'Keep at least three years between children. After delivery she can choose a copper-T, the Antara injection (every three months), Chhaya pills (weekly), Mala-N pills, or sterilisation. All are free at government centres.',
    source: 'MoHFW family planning guidelines',
  },
];

const ANM = {
  hi: 'इसका जाँचा हुआ जवाब मेरे पास नहीं है। कृपया एएनएम दीदी से पूछें।',
  en: 'I do not have a checked answer for that. Please ask your ANM.',
};

// Scores each answer by the question words it contains; longer key phrases
// count more. Below the bar, there is no answer.
export function ask(question) {
  const text = ' ' + normalize(question) + ' ';
  const scored = answers
    .map((a) => ({
      a,
      score: a.keys.reduce((n, k) => {
        const key = normalize(k);
        return text.includes(' ' + key + ' ') || (key.length > 3 && text.includes(key)) ? n + key.split(' ').length + (key.length > 6 ? 1 : 0) : n;
      }, 0),
    }))
    .filter((x) => x.score >= 1)
    .sort((x, y) => y.score - x.score);
  return { best: scored[0]?.a || null, others: scored.slice(1, 3).map((x) => x.a) };
}

export function answerText(entry, lang) {
  if (!entry) return lang === 'hi' ? ANM.hi : ANM.en;
  return lang === 'hi' ? entry.hi : entry.en;
}

const wake = ['saathi', 'sathi', 'साथी', 'ask saathi', 'saathi batao', 'सवाल'];
// "Saathi, BP 150 ho to kya karein?" — questions are addressed to Saathi by name.
export function askIntent(words) {
  const text = normalize(words);
  const hit = wake.find((w) => text.startsWith(normalize(w) + ' ') || text === normalize(w));
  return hit ? text.slice(normalize(hit).length).trim() || null : null;
}
