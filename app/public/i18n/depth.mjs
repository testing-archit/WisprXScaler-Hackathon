// Hindi and English text for the mother profile, trend findings, analytics and
// the guided interview. Other languages fall back to English.
const strings = {
  // Trend findings: title, then the plain explanation with its numbers.
  bpPersistent: ['BP raised at two visits in a row', 'लगातार दो विज़िट में बीपी ज़्यादा'],
  bpPersistentWhy: [
    'BP was {from} and then {to}. Two raised readings suggest pregnancy hypertension. Refer for a medical officer check.',
    'बीपी पहले {from} और फिर {to} था। लगातार दो बार बढ़ा बीपी गर्भावस्था में उच्च रक्तचाप का संकेत है। चिकित्सा अधिकारी से जाँच करवाएँ।',
  ],
  bpRising: ['BP rising between visits', 'विज़िट के बीच बीपी बढ़ रहा है'],
  bpRisingWhy: [
    'BP went from {from} to {to}. Not yet 140/90, but rising fast. Recheck within a week.',
    'बीपी {from} से {to} हुआ। अभी 140/90 नहीं, पर तेज़ी से बढ़ रहा है। एक हफ़्ते में दोबारा जाँचें।',
  ],
  hbFalling: ['Haemoglobin falling', 'हीमोग्लोबिन घट रहा है'],
  hbFallingWhy: [
    'Hb dropped from {from} to {to} g/dL. Check iron intake and refer for anaemia treatment.',
    'Hb {from} से घटकर {to} g/dL हुआ। आयरन की गोली की जाँच करें और एनीमिया के इलाज के लिए भेजें।',
  ],
  anaemiaPersistent: ['Anaemia not improving', 'एनीमिया में सुधार नहीं'],
  anaemiaPersistentWhy: [
    'Hb was {from} and then {to} g/dL, below 11 both times. Iron alone may not be enough; refer.',
    'Hb पहले {from} और फिर {to} g/dL, दोनों बार 11 से कम। केवल आयरन काफ़ी नहीं हो सकता; रेफ़र करें।',
  ],
  weightLow: ['Low weight gain', 'वज़न कम बढ़ रहा है'],
  weightLowWhy: [
    'Gained {gain} kg in {weeks} weeks. Expected about 1.5–2 kg a month after the first trimester. Check diet and THR from the anganwadi.',
    '{weeks} हफ़्तों में {gain} kg बढ़ा। पहली तिमाही के बाद हर महीने लगभग 1.5–2 kg बढ़ना चाहिए। खान-पान और आंगनवाड़ी के पोषण आहार की जाँच करें।',
  ],
  weightJump: ['Sudden weight gain', 'अचानक वज़न बढ़ा'],
  weightJumpWhy: [
    'Gained {gain} kg in {weeks} week(s). Sudden gain can mean fluid retention; check BP and swelling.',
    '{weeks} हफ़्ते में {gain} kg बढ़ा। अचानक वज़न बढ़ना सूजन का संकेत हो सकता है; बीपी और सूजन जाँचें।',
  ],
  ironRepeated: ['Iron tablets missed twice', 'दो बार आयरन की गोली नहीं ली'],
  ironRepeatedWhy: [
    'Not taking iron at the last two visits. Ask why: side effects, supply or advice.',
    'पिछली दो विज़िट में आयरन की गोली नहीं ली। कारण पूछें: तकलीफ़, उपलब्धता या सलाह।',
  ],
  ancMissed: ['ANC {n} missed', 'एएनसी {n} छूट गई'],
  ancMissedWhy: [
    'No antenatal check was recorded in the window for contact {n}. Bring her for the next check.',
    'जाँच {n} के समय में कोई प्रसवपूर्व जाँच दर्ज नहीं हुई। अगली जाँच के लिए लाएँ।',
  ],
  ancDue: ['ANC {n} due now', 'एएनसी {n} अभी करनी है'],
  ancDueWhy: ['The window for contact {n} is open until {to}.', 'जाँच {n} का समय {to} तक है।'],
  pastDue: ['Past the due date', 'प्रसव की तारीख निकल गई'],
  pastDueWhy: [
    '{week} weeks pregnant with no delivery recorded. Arrange a facility check today.',
    '{week} हफ़्ते की गर्भावस्था, प्रसव दर्ज नहीं। आज ही स्वास्थ्य केंद्र में जाँच करवाएँ।',
  ],
  birthPlan: ['Birth plan not recorded', 'प्रसव की योजना दर्ज नहीं'],
  birthPlanWhy: [
    '{week} weeks. Confirm the facility, transport (102/108) and escort for delivery.',
    '{week} हफ़्ते। प्रसव के लिए अस्पताल, वाहन (102/108) और साथ जाने वाले की पुष्टि करें।',
  ],
  noLmp: ['LMP not recorded', 'आख़िरी माहवारी की तारीख दर्ज नहीं'],
  noLmpWhy: [
    'Without the LMP the ANC schedule and due date cannot be tracked. Ask and record it.',
    'आख़िरी माहवारी की तारीख के बिना जाँच का समय और प्रसव की तारीख नहीं पता चलेगी। पूछकर दर्ज करें।',
  ],
  sevUrgent: ['Urgent', 'तत्काल'],
  sevReview: ['Review', 'जाँच'],
  sevWatch: ['Watch', 'ध्यान दें'],
  sevOk: ['No flag', 'ठीक'],
  showValues: ['Show values', 'मान देखें'],
  weekAxis: ['Week of pregnancy', 'गर्भावस्था का हफ़्ता'],
  acrossVisits: ['Across visits', 'सभी विज़िट को मिलाकर'],
  nothingAcross: ['No pattern of concern across visits.', 'विज़िट में चिंता का कोई पैटर्न नहीं।'],

  // Mother profile.
  profile: ['Mother profile', 'माँ की प्रोफ़ाइल'],
  openProfile: ['Open full profile', 'पूरी प्रोफ़ाइल खोलें'],
  women: ['Women', 'महिलाएँ'],
  visitsTab: ['Visits', 'विज़िट'],
  weeksPregnant: ['{w} weeks {d} days', '{w} हफ़्ते {d} दिन'],
  trimesterN: ['Trimester {n}', '{n} तिमाही'],
  eddIn: ['Due {date} · in {days} days', 'प्रसव {date} · {days} दिन में'],
  eddPassed: ['Due {date} · {days} days ago', 'प्रसव {date} · {days} दिन पहले'],
  delivered: ['Delivered', 'प्रसव हो गया'],
  noLmpShort: ['LMP not recorded', 'माहवारी तारीख नहीं'],
  ageYears: ['{n} years', '{n} वर्ष'],
  history: ['Pregnancy history', 'पिछली गर्भावस्था'],
  gravida: ['Pregnancy number {n}', '{n}वीं गर्भावस्था'],
  prevCs: ['Previous C-section', 'पिछला सीज़ेरियन'],
  prevStill: ['Previous stillbirth', 'पिछला मृत जन्म'],
  prevMisc: ['Previous miscarriage', 'पिछला गर्भपात'],
  ancSchedule: ['ANC schedule', 'प्रसवपूर्व जाँच का समय'],
  ancN: ['ANC {n}', 'एएनसी {n}'],
  ancWindow: ['{from}–{to} weeks', '{from}–{to} हफ़्ते'],
  done: ['Done', 'हो गई'],
  missed: ['Missed', 'छूट गई'],
  due: ['Due now', 'अभी'],
  upcoming: ['Upcoming', 'आगे'],
  atWeek: ['at {n} weeks', '{n} हफ़्ते पर'],
  trends: ['Trends', 'रुझान'],
  bpChart: ['Blood pressure (mmHg)', 'रक्तचाप (mmHg)'],
  hbChart: ['Haemoglobin (g/dL)', 'हीमोग्लोबिन (g/dL)'],
  weightChart: ['Weight (kg)', 'वज़न (kg)'],
  upper: ['Upper', 'ऊपरी'],
  lower: ['Lower', 'निचला'],
  limit: ['Limit', 'सीमा'],
  notEnough: ['Needs two readings to show a trend.', 'रुझान दिखाने के लिए दो रीडिंग चाहिए।'],
  timeline: ['Timeline', 'समयरेखा'],
  registered: ['Registered', 'पंजीकरण'],
  ancVisit: ['Antenatal visit', 'प्रसवपूर्व विज़िट'],
  pncVisit: ['Postnatal visit', 'प्रसव के बाद विज़िट'],
  immVisit: ['Vaccination', 'टीकाकरण'],
  flagged: ['Flagged', 'चिह्नित'],
  reviewedBy: ['Reviewed by ANM', 'एएनएम ने देखा'],
  referral: ['Referral', 'रेफ़रल'],
  taskAssigned: ['Follow-up assigned', 'फ़ॉलो-अप सौंपा'],
  taskDoneEvent: ['Follow-up completed', 'फ़ॉलो-अप पूरा'],
  recordForHer: ['Record a visit for her', 'इनकी विज़िट दर्ज करें'],
  readProfile: ['Read profile aloud', 'प्रोफ़ाइल सुनें'],
  backToList: ['All women', 'सभी महिलाएँ'],
  riskNow: ['Risk now', 'अभी का जोखिम'],
  noRisk: ['No flag at the latest visit.', 'पिछली विज़िट में कोई जोखिम नहीं।'],
  lastVisit: ['Last visit {date}', 'पिछली विज़िट {date}'],
  noVisitYet: ['No visit yet', 'अभी कोई विज़िट नहीं'],
  searchWomen: ['Search by name or village', 'नाम या गाँव से खोजें'],
  sortRisk: ['Highest risk first', 'ज़्यादा जोखिम पहले'],
  profileSpoken: [
    '{name}, {village}. {week}. {edd}. {anc}. {risk}',
    '{name}, {village}। {week}। {edd}। {anc}। {risk}',
  ],
  ancSpoken: ['{done} of 4 antenatal checks done', '4 में से {done} प्रसवपूर्व जाँच हुई'],
  risksSpoken: ['Concerns: {list}.', 'चिंता: {list}।'],
  noRiskSpoken: ['No concerns.', 'कोई चिंता नहीं।'],
};

const fill = (text, values = {}) => text.replace(/\{(\w+)\}/g, (_, k) => values[k] ?? '');
export function depthText(language, key, values) {
  const row = strings[key];
  if (!row) return key;
  return fill(row[language === 'hi' ? 1 : 0], values);
}
export const hasDepthText = (key) => Object.hasOwn(strings, key);
