const strings = {
  fixture: ['Use a practice transcript', 'अभ्यास का प्रतिलेख खोलें'],
  fixtureHelp: [
    'Check a fictional visit using a prepared transcript. No microphone is needed.',
    'तैयार प्रतिलेख से एक काल्पनिक विज़िट की जाँच करें। माइक्रोफ़ोन की ज़रूरत नहीं है।',
  ],
  fixtureSource: ['Practice transcript', 'अभ्यास का प्रतिलेख'],
  contactNow: [
    'Urgent handover · Contact the ANM or facility now using the local contact route.',
    'तत्काल संपर्क · स्थानीय व्यवस्था से अभी एएनएम या स्वास्थ्य केंद्र से संपर्क करें।',
  ],
  reviewBP: [
    'Elevated BP recorded · Request ANM assessment.',
    'बढ़ा हुआ बीपी दर्ज है · एएनएम से जाँच का अनुरोध करें।',
  ],
  checkSwelling: [
    'Ask the ANM to assess the reported swelling.',
    'बताई गई सूजन की जाँच के लिए एएनएम से संपर्क करें।',
  ],
  facialSwelling: ['Facial swelling', 'चेहरे पर सूजन'],
  generalSwelling: ['Generalized swelling', 'पूरे शरीर पर सूजन'],
  heavyBleeding: ['Heavy bleeding', 'अधिक रक्तस्राव'],
  severeUpperPain: ['Severe upper abdominal pain', 'पेट के ऊपरी भाग में तेज़ दर्द'],
  registerReview: [
    'A register rule needs ANM review · See the flagged reason below.',
    'रजिस्टर का एक नियम एएनएम जाँच माँगता है · नीचे कारण देखें।',
  ],
  checkIron: [
    'Follow up on iron tablet use.',
    'आयरन की गोली लेने के बारे में अगली मुलाकात में पूछें।',
  ],
  checkMissing: [
    'Danger-sign assessment is incomplete.',
    'खतरे के लक्षणों की जाँच अधूरी है।',
  ],
  preview: ['Draft screening', 'मसौदे की जाँच'],
  confirmed: ['Confirmed screening', 'पुष्ट रिकॉर्ड की जाँच'],
  deliveryLocal: [
    'Saved on device · Handover is waiting for connection.',
    'फ़ोन में सुरक्षित · कनेक्शन मिलने पर भेजा जाएगा।',
  ],
  deliveryInbox: ['Available in ANM inbox', 'एएनएम की सूची में उपलब्ध'],
  deliveryAck: ['Acknowledged by ANM', 'एएनएम ने प्राप्ति दर्ज की'],
  plan: ['Assigned follow-ups', 'सौंपे गए फ़ॉलो-अप'],
  urgent: ['Awaiting urgent handover', 'तत्काल संपर्क बाकी'],
  action: ['Next action', 'अगला कार्य'],
  due: ['Due date', 'निर्धारित तारीख'],
  assign: ['Assign to ASHA', 'आशा को कार्य सौंपें'],
  done: ['Mark task complete', 'कार्य पूरा दर्ज करें'],
  completed: ['Task completed', 'कार्य पूरा हुआ'],
  taskListIntro: ['Open follow-ups', 'बाकी फ़ॉलो-अप'],
  noOpenTask: ['No open follow-ups.', 'कोई फ़ॉलो-अप बाकी नहीं है।'],
  whichTask: ['Whose task? Say the name:', 'किसका काम? नाम बोलिए:'],
  confirmDone: ['Is this done? Say yes or no.', 'क्या यह काम पूरा हुआ? हाँ या नहीं बोलिए।'],
  notChanged: ['Task left open.', 'काम खुला छोड़ा गया।'],
  voiceTaskHint: [
    'Say “Rekha ka kaam ho gaya” to close a task, or “mere kaam batao” to hear them.',
    '“रेखा का काम हो गया” बोलकर काम बंद करें, या “मेरे काम बताओ” बोलकर सुनें।',
  ],
  speakTask: ['Speak the task', 'काम बोलकर लिखें'],
  speakTaskHint: [
    'For example: “Kal tak BP dobara check karo” or “Recheck Hb in three days”.',
    'जैसे: “कल तक बीपी दोबारा जाँचें” या “तीन दिन में Hb दोबारा देखें”।',
  ],
  listeningTask: ['Listening for the task…', 'काम सुन रहे हैं…'],
  taskUnclear: ['The task was not clear. Please say it again.', 'काम साफ़ नहीं सुनाई दिया। फिर से बोलिए।'],
  askDue: ['By when? Say today, tomorrow or in how many days.', 'कब तक? आज, कल या कितने दिन में, बोलिए।'],
  dueUnclear: ['The date was not clear. Choose it below.', 'तारीख साफ़ नहीं सुनाई दी। नीचे चुनें।'],
  confirmAssign: ['Assign this to the ASHA? Say yes or no.', 'क्या यह काम आशा को सौंपें? हाँ या नहीं बोलिए।'],
  taskNotAssigned: ['Not assigned. You can edit the fields below.', 'काम नहीं सौंपा गया। नीचे बदल सकते हैं।'],
  exportRch: ['Export for RCH entry', 'आरसीएच प्रविष्टि के लिए निर्यात'],
  taskLocal: ['Saved on device, sends when connected', 'फ़ोन में सुरक्षित, कनेक्शन मिलने पर भेजा जाएगा'],
  tapToFinish: ['Could not hear the answer. Tap “Mark task complete”.', 'जवाब सुनाई नहीं दिया। “कार्य पूरा दर्ज करें” दबाइए।'],
  offlinePlan: [
    'Showing the saved plan. Connect to check for new assignments.',
    'सुरक्षित योजना दिखाई जा रही है। नए कार्यों के लिए कनेक्ट करें।',
  ],
};
export function careText(language, key) {
  return strings[key][language === 'hi' ? 1 : 0];
}

export const careSigns = [
  'facialSwelling',
  'generalSwelling',
  'heavyBleeding',
  'severeUpperPain',
];
