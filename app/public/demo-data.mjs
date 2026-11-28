// All names and village pairings are invented for this practice register.
export const demoWorkers = [
  {
    name: 'Sunita Kumari',
    native: 'सुनीता कुमारी',
    state: 'Bihar',
    code: 'hi',
    dialect: 'bho',
    villages: ['Rampur', 'Belwa'],
  },
  {
    name: 'Meena Devi',
    native: 'मीना देवी',
    state: 'Maharashtra',
    code: 'mr',
    villages: ['फुलवाडी', 'चांदवाडी'],
  },
  {
    name: 'Aarti Singh',
    native: 'ஆர்த்தி சிங்',
    state: 'Tamil Nadu',
    code: 'ta',
    villages: ['மலரூர்', 'நிலவூர்'],
  },
  {
    name: 'Mita Pal',
    native: 'মিতা পাল',
    state: 'West Bengal',
    code: 'bn',
    villages: ['ফুলডাঙা', 'চাঁদডাঙা'],
  },
  {
    name: 'Mili Das',
    native: 'ମିଲି ଦାସ',
    state: 'Odisha',
    code: 'od',
    villages: ['ଫୁଲପୁର', 'ଚାନ୍ଦପୁର'],
  },
];
const names = [
  [
    'Rekha Devi|रेखा देवी',
    'Anita Kumari|अनीता कुमारी',
    'Pooja Devi|पूजा देवी',
    'Sita Devi|सीता देवी',
    'Kavita Kumari|कविता कुमारी',
    'Rani Devi|रानी देवी',
  ],
  [
    'Tara Phule|तारा फुले',
    'Nila Kale|नीला काळे',
    'Uma More|उमा मोरे',
    'Chitra Bhor|चित्रा भोर',
    'Lata Rane|लता राणे',
    'Ira Shinde|इरा शिंदे',
  ],
  [
    'Malar Vani|மலர் வாணி',
    'Nila Mani|நிலா மணி',
    'Thenmozhi Devi|தேன்மொழி தேவி',
    'Kavi Malar|கவி மலர்',
    'Amudha Selvi|அமுதா செல்வி',
    'Vennila Rani|வெண்ணிலா ராணி',
  ],
  [
    'Bina Ray|বীণা রায়',
    'Jhilik Pal|ঝিলিক পাল',
    'Dipa Sen|দীপা সেন',
    'Nila Dhar|নীলা ধর',
    'Soma Das|সোমা দাস',
    'Piya Ghosh|পিয়া ঘোষ',
  ],
  [
    'Lipi Sahu|ଲିପି ସାହୁ',
    'Sumi Das|ସୁମି ଦାସ',
    'Rupa Nayak|ରୂପା ନାୟକ',
    'Ila Seth|ଇଲା ସେଠ',
    'Tuli Behera|ତୁଲି ବେହେରା',
    'Mini Pal|ମିନି ପାଲ',
  ],
];
export const practiceHouseholds = demoWorkers.flatMap((worker, index) =>
  names[index].map((row, i) => {
    const [name, hi] = row.split('|');
    return {
      id: index === 0 ? 'home-' + (i + 1) : 'demo-' + worker.code + '-' + (i + 1),
      name,
      hi,
      native: hi,
      village: worker.villages[i % 2],
      worker: worker.name,
    };
  }),
);
export function sampleVisit(pack) {
  const name = 'Rekha Devi';
  // Use code-mixed measurement names consistently so the fixture also exercises
  // extraction on devices which produce Arabic digits inside native speech.
  const ordinal = pack.ordinals[6].split('|')[0],
    month = pack.fields.month.split('|')[0];
  const joiner = pack.bpJoiners.split('|')[0];
  return name + ', ' + ordinal + ' ' + month + ', BP 128 ' + joiner + ' 84, Hb 9.5.';
}
