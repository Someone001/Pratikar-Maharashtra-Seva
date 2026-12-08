export type NoteFolder = 'personal' | 'shopping' | 'study';

export interface ChecklistItem {
  id: string;
  text: string;
  checked: boolean;
}

export interface RealisticNote {
  id: string;
  title: string;
  body: string;
  folder: NoteFolder;
  pinned: boolean;
  deleted: boolean;
  deletedAt?: string;
  updatedAt: string;
  checklist?: ChecklistItem[];
}

export const NOTES_APP_STORAGE_KEY = 'pratikar_notes_app_v1';

function daysAgoIso(days: number, hoursOffset = 10): string {
  const d = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  d.setHours(hoursOffset, 15, 0, 0);
  return d.toISOString();
}

export function createSeedNotes(lang: 'en' | 'hi' | 'mr'): RealisticNote[] {
  if (lang === 'mr') {
    return [
      {
        id: 'seed-1',
        title: 'किराणा यादी',
        body: 'सकाळी भाजी मंडईतून आणायचे',
        folder: 'shopping',
        pinned: true,
        deleted: false,
        updatedAt: daysAgoIso(0, 9),
        checklist: [
          { id: 'c1', text: 'तूर डाळ २ किलो', checked: true },
          { id: 'c2', text: 'कांदे आणि बटाटे', checked: true },
          { id: 'c3', text: 'कोथिंबीर, कढीपत्ता', checked: false },
          { id: 'c4', text: 'दही आणि दूध', checked: false },
          { id: 'c5', text: 'शेंगदाणे अर्धा किलो', checked: false },
        ],
      },
      {
        id: 'seed-2',
        title: 'आजची कामे',
        body: 'संध्याकाळपूर्वी पूर्ण करायची कामे',
        folder: 'personal',
        pinned: true,
        deleted: false,
        updatedAt: daysAgoIso(1, 18),
        checklist: [
          { id: 't1', text: 'बँकेचे पासबुक अपडेट करणे', checked: true },
          { id: 't2', text: 'लॉन्ड्रीचे कपडे आणणे', checked: false },
          { id: 't3', text: 'आईला फोन करणे', checked: true },
          { id: 't4', text: 'पाण्याची बाटली स्वच्छ करणे', checked: false },
        ],
      },
      {
        id: 'seed-3',
        title: 'इतिहास वर्ग टिपण - प्रकरण ४',
        body: 'महाराष्ट्रातील समाजसुधारक चळवळींचा अभ्यास करताना तीन मुख्य मुद्दे लक्षात ठेवायचे:\n१. शिक्षणाचा प्रसार आणि मुलींच्या शाळांची सुरुवात.\n२. वर्तमानपत्रे आणि नियतकालिकांमधून झालेली जनजागृती.\n३. समता आणि बंधुता या मूल्यांवर दिलेला भर.\n\nपुढच्या आठवड्यात यावर छोटे सादरीकरण आहे. ग्रंथालयातून संदर्भ पुस्तक घ्यायचे आहे आणि जुन्या प्रश्नपत्रिकांचा सराव करायचा आहे.',
        folder: 'study',
        pinned: false,
        deleted: false,
        updatedAt: daysAgoIso(2, 16),
      },
      {
        id: 'seed-4',
        title: 'कांदा पोहे पाककृती',
        body: 'पोहे धुवून निथळून घ्यायचे. कढईत तेल तापवून मोहरी, जिरे, कढीपत्ता, हिरवी मिरची आणि भरपूर कांदा परतायचा. हळद व मीठ घालून पोहे मिक्स करायचे. वरून ओले खोबरे, कोथिंबीर आणि लिंबू पिळायचे.',
        folder: 'personal',
        pinned: false,
        deleted: false,
        updatedAt: daysAgoIso(4, 11),
      },
      {
        id: 'seed-5',
        title: 'पुणे प्रवास बॅग यादी',
        body: 'दोन दिवसांच्या प्रवासासाठी सामान',
        folder: 'personal',
        pinned: false,
        deleted: false,
        updatedAt: daysAgoIso(6, 20),
        checklist: [
          { id: 'p1', text: 'चार्जर आणि पॉवर बँक', checked: true },
          { id: 'p2', text: 'दोन जोड कपडे', checked: true },
          { id: 'p3', text: 'पाण्याची बाटली', checked: false },
          { id: 'p4', text: 'ओळखपत्र व तिकीट', checked: true },
        ],
      },
      {
        id: 'seed-6',
        title: 'वाढदिवसासाठी भेटवस्तू कल्पना',
        body: '१. हाताने बनवलेले सिरेमिक कप सेट\n२. चांगले प्रवासी थर्मास\n३. आवडत्या लेखकाचे पुस्तक किंवा डायरी पेन सेट',
        folder: 'personal',
        pinned: false,
        deleted: false,
        updatedAt: daysAgoIso(11, 14),
      },
      {
        id: 'seed-7',
        title: 'गट बैठक मुद्दे',
        body: 'शुक्रवारच्या बैठकीत वेळापत्रक ठरले. पुढील काम सोमवारपर्यंत पूर्ण करायचे आहे.',
        folder: 'study',
        pinned: false,
        deleted: false,
        updatedAt: daysAgoIso(15, 15),
      },
      {
        id: 'seed-8',
        title: 'लाईट बिल आणि इंटरनेट रिमाइंडर',
        body: 'दर महिन्याच्या १० तारखेपूर्वी वीज बिल आणि वायफाय रिचार्ज तपासायचे.',
        folder: 'personal',
        pinned: false,
        deleted: false,
        updatedAt: daysAgoIso(21, 9),
      },
      {
        id: 'seed-9',
        title: 'वाचायची पुस्तके आणि चित्रपट',
        body: 'पुस्तके: कोसला, श्यामची आई, व्यक्ती आणि वल्ली.\nचित्रपट: किल्ला, सैराट, कोर्ट.',
        folder: 'personal',
        pinned: false,
        deleted: false,
        updatedAt: daysAgoIso(29, 21),
      },
      {
        id: 'seed-10',
        title: 'छत्री दुरुस्ती',
        body: 'स्टेशनजवळच्या दुकानात छत्रीची काडी दुरुस्त करायला द्यायची.',
        folder: 'personal',
        pinned: false,
        deleted: false,
        updatedAt: daysAgoIso(36, 17),
      },
      {
        id: 'seed-11',
        title: 'स्टेशनरी सामान',
        body: 'दोन निळे पेन, हायलायटर आणि ए-४ कागदाचे पॅकेट घ्यायचे.',
        folder: 'shopping',
        pinned: false,
        deleted: false,
        updatedAt: daysAgoIso(44, 13),
      },
      {
        id: 'seed-12',
        title: 'ग्रंथालय कार्ड नूतनीकरण',
        body: 'महिनाअखेरीस ग्रंथालयात जाऊन सदस्यता फॉर्म जमा करायचा आहे.',
        folder: 'study',
        pinned: false,
        deleted: false,
        updatedAt: daysAgoIso(54, 12),
      },
    ];
  }

  if (lang === 'hi') {
    return [
      {
        id: 'seed-1',
        title: 'राशन और सब्ज़ी की सूची',
        body: 'शाम को बाज़ार से लाना है',
        folder: 'shopping',
        pinned: true,
        deleted: false,
        updatedAt: daysAgoIso(0, 9),
        checklist: [
          { id: 'c1', text: 'अरहर दाल २ किलो', checked: true },
          { id: 'c2', text: 'टमाटर, प्याज़ और आलू', checked: true },
          { id: 'c3', text: 'हरा धनिया और अदरक', checked: false },
          { id: 'c4', text: 'दूध और दही', checked: false },
          { id: 'c5', text: 'सरसों का तेल', checked: false },
        ],
      },
      {
        id: 'seed-2',
        title: 'आज के काम',
        body: 'शाम ६ बजे से पहले निपटाने हैं',
        folder: 'personal',
        pinned: true,
        deleted: false,
        updatedAt: daysAgoIso(1, 18),
        checklist: [
          { id: 't1', text: 'पासबुक में एंट्री करवाना', checked: true },
          { id: 't2', text: 'बिजली का बिल चेक करना', checked: false },
          { id: 't3', text: 'चाचाजी को फोन करना', checked: true },
          { id: 't4', text: 'कपड़े इस्त्री के लिए देना', checked: false },
        ],
      },
      {
        id: 'seed-3',
        title: 'विज्ञान कक्षा नोट्स - ऊर्जा',
        body: 'नवीकरणीय और अनवीकरणीय ऊर्जा स्रोतों में मुख्य अंतर:\n१. सौर और पवन ऊर्जा बार-बार उपयोग में आ सकती हैं और प्रदूषण कम करती हैं।\n२. कोयला और पेट्रोलियम सीमित भंडार हैं।\n३. ऊर्जा बचत के लिए एलईडी बल्ब और सही उपकरणों का इस्तेमाल ज़रूरी है।\n\nअगले मंगलवार को छोटा टेस्ट है, इसलिए सभी चित्र और परिभाषाएं दोबारा पढ़नी हैं।',
        folder: 'study',
        pinned: false,
        deleted: false,
        updatedAt: daysAgoIso(2, 16),
      },
      {
        id: 'seed-4',
        title: 'मसाला चाय और पोहा रेसिपी',
        body: 'अदरक और इलायची कूटकर उबलते पानी में डालें। दो मिनट बाद चायपत्ती, दूध और चीनी डालकर धीमी आंच पर उबालें। पोहे के लिए राई, करी पत्ता, प्याज़ और हल्दी भूनकर ऊपर से नींबू निचोड़ें।',
        folder: 'personal',
        pinned: false,
        deleted: false,
        updatedAt: daysAgoIso(4, 11),
      },
      {
        id: 'seed-5',
        title: 'जयपुर सफ़र का सामान',
        body: 'सप्ताहांत यात्रा के लिए बैग की तैयारी',
        folder: 'personal',
        pinned: false,
        deleted: false,
        updatedAt: daysAgoIso(6, 20),
        checklist: [
          { id: 'p1', text: 'फोन चार्जर और पावर बैंक', checked: true },
          { id: 'p2', text: 'दो जोड़ी आरामदायक कपड़े', checked: true },
          { id: 'p3', text: 'पानी की बोतल और टोपी', checked: false },
          { id: 'p4', text: 'टिकट और पहचान पत्र', checked: true },
        ],
      },
      {
        id: 'seed-6',
        title: 'जन्मदिन के तोहफ़े के विचार',
        body: '१. अच्छी डायरी और फाउंटेन पेन\n२. चाय-कॉफी का सिरेमिक मग सेट\n३. इनडोर पौधा छोटे गमले के साथ',
        folder: 'personal',
        pinned: false,
        deleted: false,
        updatedAt: daysAgoIso(11, 14),
      },
      {
        id: 'seed-7',
        title: 'टीम मीटिंग के मुख्य बिंदु',
        body: 'अगले हफ्ते के प्रोजेक्ट की समय-सीमा तय हुई। शुक्रवार तक सभी फाइलें साझा करनी हैं।',
        folder: 'study',
        pinned: false,
        deleted: false,
        updatedAt: daysAgoIso(15, 15),
      },
      {
        id: 'seed-8',
        title: 'महीने के बिल की याद',
        body: 'हर महीने की १० तारीख से पहले पानी, बिजली और वाई-फाई बिल जमा करना है।',
        folder: 'personal',
        pinned: false,
        deleted: false,
        updatedAt: daysAgoIso(21, 9),
      },
      {
        id: 'seed-9',
        title: 'पढ़ने की किताबें और फिल्में',
        body: 'किताबें: गोदान, गुनाहों का देवता, रश्मिरथी।\nफिल्में: मसान, पान सिंह तोमर, तारे ज़मीन पर।',
        folder: 'personal',
        pinned: false,
        deleted: false,
        updatedAt: daysAgoIso(29, 21),
      },
      {
        id: 'seed-10',
        title: 'साइकिल की हवा और तेल',
        body: 'कल सुबह काम पर जाने से पहले साइकिल की दुकान पर टायर चेक करवाना है।',
        folder: 'personal',
        pinned: false,
        deleted: false,
        updatedAt: daysAgoIso(36, 17),
      },
      {
        id: 'seed-11',
        title: 'स्टेशनरी खरीदनी है',
        body: 'दो नीले पेन, स्पाइरल नोटबुक और चिपकाने वाले स्टिकी नोट्स लेने हैं।',
        folder: 'shopping',
        pinned: false,
        deleted: false,
        updatedAt: daysAgoIso(44, 13),
      },
      {
        id: 'seed-12',
        title: 'लाइब्रेरी कार्ड नवीनीकरण',
        body: 'महीने के आखिरी शनिवार को लाइब्रेरी जाकर फॉर्म और फोटो जमा करने हैं।',
        folder: 'study',
        pinned: false,
        deleted: false,
        updatedAt: daysAgoIso(54, 12),
      },
    ];
  }

  return [
    {
      id: 'seed-1',
      title: 'Weekly grocery list',
      body: 'Pick up on the way back home',
      folder: 'shopping',
      pinned: true,
      deleted: false,
      updatedAt: daysAgoIso(0, 9),
      checklist: [
        { id: 'c1', text: 'Toor dal 2 kg', checked: true },
        { id: 'c2', text: 'Onions, tomatoes, potatoes', checked: true },
        { id: 'c3', text: 'Fresh coriander and ginger', checked: false },
        { id: 'c4', text: 'Milk and curd', checked: false },
        { id: 'c5', text: 'Cooking oil', checked: false },
      ],
    },
    {
      id: 'seed-2',
      title: 'Weekend to-do list',
      body: 'Finish before Sunday evening',
      folder: 'personal',
      pinned: true,
      deleted: false,
      updatedAt: daysAgoIso(1, 18),
      checklist: [
        { id: 't1', text: 'Update bank passbook', checked: true },
        { id: 't2', text: 'Drop off dry cleaning', checked: false },
        { id: 't3', text: 'Call cousin about dinner', checked: true },
        { id: 't4', text: 'Water balcony plants', checked: false },
      ],
    },
    {
      id: 'seed-3',
      title: 'Biology lecture notes - Cell division',
      body: 'Key points from Wednesday morning class:\n1. Mitosis produces two identical daughter cells for growth and tissue repair.\n2. Meiosis produces four gametes with half the chromosome count.\n3. Crossing over during Prophase I creates genetic variation.\n\nReview diagrams from chapter 6 before Friday quiz and solve the last five short-answer questions.',
      folder: 'study',
      pinned: false,
      deleted: false,
      updatedAt: daysAgoIso(2, 16),
    },
    {
      id: 'seed-4',
      title: 'Quick lemon rice recipe',
      body: 'Heat oil in a pan, add mustard seeds, curry leaves, peanuts, and green chillies. Stir in turmeric, salt, and cooked cooled rice. Turn off heat and mix in fresh lemon juice and chopped coriander.',
      folder: 'personal',
      pinned: false,
      deleted: false,
      updatedAt: daysAgoIso(4, 11),
    },
    {
      id: 'seed-5',
      title: 'Train trip packing list',
      body: 'Two-day visit checklist',
      folder: 'personal',
      pinned: false,
      deleted: false,
      updatedAt: daysAgoIso(6, 20),
      checklist: [
        { id: 'p1', text: 'Phone charger and power bank', checked: true },
        { id: 'p2', text: 'Two spare shirts and trousers', checked: true },
        { id: 'p3', text: 'Refillable water bottle', checked: false },
        { id: 'p4', text: 'Train ticket and ID card', checked: true },
      ],
    },
    {
      id: 'seed-6',
      title: 'Gift ideas for aunt',
      body: '1. Handmade ceramic tea mug set\n2. Warm cotton shawl\n3. Small potted jade plant for the window sill',
      folder: 'personal',
      pinned: false,
      deleted: false,
      updatedAt: daysAgoIso(11, 14),
    },
    {
      id: 'seed-7',
      title: 'Study group check-in',
      body: 'Agreed to split slides into three parts. Share draft outline by Thursday evening.',
      folder: 'study',
      pinned: false,
      deleted: false,
      updatedAt: daysAgoIso(15, 15),
    },
    {
      id: 'seed-8',
      title: 'Monthly utility reminders',
      body: 'Check electricity, water, and broadband bills before the 10th of every month.',
      folder: 'personal',
      pinned: false,
      deleted: false,
      updatedAt: daysAgoIso(21, 9),
    },
    {
      id: 'seed-9',
      title: 'Books and movies to watch',
      body: 'Books: Malgudi Days, The White Tiger, Wings of Fire.\nMovies: The Lunchbox, Piku, Swades.',
      folder: 'personal',
      pinned: false,
      deleted: false,
      updatedAt: daysAgoIso(29, 21),
    },
    {
      id: 'seed-10',
      title: 'Fix kitchen tap washer',
      body: 'Pick up a 15mm rubber washer from the hardware store near the bus stop.',
      folder: 'personal',
      pinned: false,
      deleted: false,
      updatedAt: daysAgoIso(36, 17),
    },
    {
      id: 'seed-11',
      title: 'Stationery restock',
      body: 'Need two blue gel pens, A4 ruled sheets, and sticky page flags.',
      folder: 'shopping',
      pinned: false,
      deleted: false,
      updatedAt: daysAgoIso(44, 13),
    },
    {
      id: 'seed-12',
      title: 'Library card renewal',
      body: 'Bring one passport photo and address proof before the end of the month.',
      folder: 'study',
      pinned: false,
      deleted: false,
      updatedAt: daysAgoIso(54, 12),
    },
  ];
}

export function loadNotesStore(lang: 'en' | 'hi' | 'mr'): RealisticNote[] {
  try {
    const raw = localStorage.getItem(NOTES_APP_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as RealisticNote[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch {
    // Fall back to fresh seed notes
  }
  const seeded = createSeedNotes(lang);
  saveNotesStore(seeded);
  return seeded;
}

export function saveNotesStore(notes: RealisticNote[]): void {
  try {
    localStorage.setItem(NOTES_APP_STORAGE_KEY, JSON.stringify(notes));
  } catch {
    // Ignore quota errors
  }
}

export function formatRelativeNoteDate(
  iso: string,
  lang: 'en' | 'hi' | 'mr',
  labels: { today: string; yesterday: string },
): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfNote = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const diffDays = Math.round((startOfToday - startOfNote) / (24 * 60 * 60 * 1000));

  if (diffDays === 0) return labels.today;
  if (diffDays === 1) return labels.yesterday;

  const locale = lang === 'mr' ? 'mr-IN' : lang === 'hi' ? 'hi-IN' : 'en-IN';
  if (diffDays > 1 && diffDays < 7) {
    return date.toLocaleDateString(locale, { weekday: 'long' });
  }
  return date.toLocaleDateString(locale, { day: 'numeric', month: 'short' });
}
