import { create } from 'zustand';
import { device } from '@/lib/device';
import { partnerHindi } from '@/data/partnerHindi';

export type Lang = { code: string; name: string; native: string };

// English + the 22 languages in the 8th Schedule of the Indian Constitution.
export const LANGUAGES: Lang[] = [
  { code: 'en', name: 'English', native: 'English' },
  { code: 'hi', name: 'Hindi', native: 'हिन्दी' },
  { code: 'bn', name: 'Bengali', native: 'বাংলা' },
  { code: 'mr', name: 'Marathi', native: 'मराठी' },
  { code: 'te', name: 'Telugu', native: 'తెలుగు' },
  { code: 'ta', name: 'Tamil', native: 'தமிழ்' },
  { code: 'gu', name: 'Gujarati', native: 'ગુજરાતી' },
  { code: 'ur', name: 'Urdu', native: 'اردو' },
  { code: 'kn', name: 'Kannada', native: 'ಕನ್ನಡ' },
  { code: 'ml', name: 'Malayalam', native: 'മലയാളം' },
  { code: 'or', name: 'Odia', native: 'ଓଡ଼ିଆ' },
  { code: 'pa', name: 'Punjabi', native: 'ਪੰਜਾਬੀ' },
  { code: 'as', name: 'Assamese', native: 'অসমীয়া' },
  { code: 'mai', name: 'Maithili', native: 'मैथिली' },
  { code: 'sat', name: 'Santali', native: 'ᱥᱟᱱᱛᱟᱲᱤ' },
  { code: 'ks', name: 'Kashmiri', native: 'کٲشُر' },
  { code: 'ne', name: 'Nepali', native: 'नेपाली' },
  { code: 'sd', name: 'Sindhi', native: 'سنڌي' },
  { code: 'kok', name: 'Konkani', native: 'कोंकणी' },
  { code: 'doi', name: 'Dogri', native: 'डोगरी' },
  { code: 'mni', name: 'Manipuri', native: 'ꯃꯤꯇꯩ ꯂꯣꯟ' },
  { code: 'brx', name: 'Bodo', native: 'बड़ो' },
  { code: 'sa', name: 'Sanskrit', native: 'संस्कृतम्' },
];

type Dict = Record<string, string>;

// English is the complete key set and the fallback for every other language.
const en: Dict = {
  tab_home: 'Home',
  tab_bookings: 'Bookings',
  tab_assistant: 'Assistant',
  tab_account: 'Account',

  greeting_morning: 'Good morning',
  greeting_afternoon: 'Good afternoon',
  greeting_evening: 'Good evening',

  acc_edit: 'Edit',
  acc_logout: 'Log out',
  acc_incomplete: 'Your profile is incomplete',
  acc_complete: 'Complete',
  sec_bookings: 'Bookings & services',
  sec_account: 'Account',
  sec_support: 'Support & legal',

  m_bookings: 'My bookings',
  m_saved: 'Saved services',
  m_addresses: 'Saved addresses',
  m_partner: 'Work with Fixora',
  m_reviews: 'My reviews & photos',
  m_warranty: 'Warranty claims',
  m_payment: 'Payment methods',
  m_wallet: 'Fixora wallet & refunds',
  m_gift: 'Gift cards',
  m_rating: 'My rating',
  m_settings: 'Settings',
  m_about: 'About Fixora',
  m_refer: 'Refer a neighbour',
  m_plus: 'Fixora Plus',
  m_language: 'Language',
  m_help: 'Help & support',
  m_terms: 'Terms of Service',
  m_privacy: 'Privacy Policy',
  m_rate: 'Rate the app',

  saved_title: 'Saved services',
  saved_empty: 'Nothing saved yet',
  saved_empty_sub: 'Tap the bookmark on any service to save it here for later.',
  saved_browse: 'Browse services',
  book_now: 'Book now',

  lang_title: 'Language',
  lang_sub: 'Choose your preferred language. It applies across the app.',
};

// Partial translations — any missing key falls back to English automatically.
const hi: Dict = {
  tab_home: 'होम', tab_bookings: 'बुकिंग', tab_assistant: 'सहायक', tab_account: 'खाता',
  greeting_morning: 'सुप्रभात', greeting_afternoon: 'नमस्कार', greeting_evening: 'शुभ संध्या',
  acc_edit: 'बदलें', acc_logout: 'लॉग आउट', acc_incomplete: 'आपकी प्रोफ़ाइल अधूरी है', acc_complete: 'पूरी करें',
  sec_bookings: 'बुकिंग और सेवाएँ', sec_account: 'खाता', sec_support: 'सहायता और कानूनी',
  m_bookings: 'मेरी बुकिंग', m_saved: 'सहेजी गई सेवाएँ', m_addresses: 'सहेजे गए पते',
  m_reviews: 'मेरी समीक्षाएँ और फ़ोटो', m_warranty: 'वारंटी दावे', m_payment: 'भुगतान के तरीके',
  m_wallet: 'फ़िक्सोरा वॉलेट और रिफ़ंड', m_refer: 'पड़ोसी को रेफ़र करें', m_plus: 'फ़िक्सोरा प्लस',
  m_gift: 'गिफ़्ट कार्ड', m_rating: 'मेरी रेटिंग', m_settings: 'सेटिंग्स', m_about: 'फ़िक्सोरा के बारे में', m_partner: 'फ़िक्सोरा के साथ काम करें',
  m_language: 'भाषा', m_help: 'मदद और सहायता', m_terms: 'सेवा की शर्तें', m_privacy: 'गोपनीयता नीति', m_rate: 'ऐप को रेट करें',
  saved_title: 'सहेजी गई सेवाएँ', saved_empty: 'अभी कुछ सहेजा नहीं', saved_empty_sub: 'बाद के लिए किसी भी सेवा पर बुकमार्क दबाएँ।',
  saved_browse: 'सेवाएँ देखें', book_now: 'अभी बुक करें',
  lang_title: 'भाषा', lang_sub: 'अपनी पसंदीदा भाषा चुनें। यह पूरे ऐप में लागू होगी।',
};

const bn: Dict = {
  tab_home: 'হোম', tab_bookings: 'বুকিং', tab_assistant: 'সহায়ক', tab_account: 'অ্যাকাউন্ট',
  greeting_morning: 'শুভ সকাল', greeting_afternoon: 'শুভ অপরাহ্ন', greeting_evening: 'শুভ সন্ধ্যা',
  acc_edit: 'সম্পাদনা', acc_logout: 'লগ আউট', m_language: 'ভাষা', lang_title: 'ভাষা',
  saved_title: 'সংরক্ষিত পরিষেবা', book_now: 'এখন বুক করুন',
};

const mr: Dict = {
  tab_home: 'होम', tab_bookings: 'बुकिंग', tab_assistant: 'सहाय्यक', tab_account: 'खाते',
  greeting_morning: 'शुभ सकाळ', greeting_afternoon: 'शुभ दुपार', greeting_evening: 'शुभ संध्याकाळ',
  acc_edit: 'संपादित करा', acc_logout: 'बाहेर पडा', m_language: 'भाषा', lang_title: 'भाषा', book_now: 'आता बुक करा',
};

const te: Dict = {
  tab_home: 'హోమ్', tab_bookings: 'బుకింగ్‌లు', tab_assistant: 'సహాయకుడు', tab_account: 'ఖాతా',
  greeting_morning: 'శుభోదయం', greeting_afternoon: 'శుభ మధ్యాహ్నం', greeting_evening: 'శుభ సాయంత్రం',
  acc_edit: 'సవరించు', acc_logout: 'లాగ్ అవుట్', m_language: 'భాష', lang_title: 'భాష', book_now: 'ఇప్పుడు బుక్ చేయండి',
};

const ta: Dict = {
  tab_home: 'முகப்பு', tab_bookings: 'முன்பதிவுகள்', tab_assistant: 'உதவியாளர்', tab_account: 'கணக்கு',
  greeting_morning: 'காலை வணக்கம்', greeting_afternoon: 'மதிய வணக்கம்', greeting_evening: 'மாலை வணக்கம்',
  acc_edit: 'திருத்து', acc_logout: 'வெளியேறு', m_language: 'மொழி', lang_title: 'மொழி', book_now: 'இப்போது பதிவு செய்',
};

const gu: Dict = {
  tab_home: 'હોમ', tab_bookings: 'બુકિંગ', tab_assistant: 'સહાયક', tab_account: 'એકાઉન્ટ',
  greeting_morning: 'સુપ્રભાત', greeting_afternoon: 'શુભ બપોર', greeting_evening: 'શુભ સાંજ',
  acc_edit: 'ફેરફાર', acc_logout: 'લૉગ આઉટ', m_language: 'ભાષા', lang_title: 'ભાષા', book_now: 'હમણાં બુક કરો',
};

const kn: Dict = {
  tab_home: 'ಮುಖಪುಟ', tab_bookings: 'ಬುಕಿಂಗ್‌ಗಳು', tab_assistant: 'ಸಹಾಯಕ', tab_account: 'ಖಾತೆ',
  greeting_morning: 'ಶುಭೋದಯ', greeting_afternoon: 'ಶುಭ ಮಧ್ಯಾಹ್ನ', greeting_evening: 'ಶುಭ ಸಂಜೆ',
  acc_edit: 'ಸಂಪಾದಿಸಿ', acc_logout: 'ಲಾಗ್ ಔಟ್', m_language: 'ಭಾಷೆ', lang_title: 'ಭಾಷೆ', book_now: 'ಈಗ ಬುಕ್ ಮಾಡಿ',
};

const pa: Dict = {
  tab_home: 'ਹੋਮ', tab_bookings: 'ਬੁਕਿੰਗ', tab_assistant: 'ਸਹਾਇਕ', tab_account: 'ਖਾਤਾ',
  greeting_morning: 'ਸ਼ੁਭ ਸਵੇਰ', greeting_afternoon: 'ਸ਼ੁਭ ਦੁਪਹਿਰ', greeting_evening: 'ਸ਼ੁਭ ਸ਼ਾਮ',
  acc_edit: 'ਸੋਧੋ', acc_logout: 'ਲੌਗ ਆਊਟ', m_language: 'ਭਾਸ਼ਾ', lang_title: 'ਭਾਸ਼ਾ', book_now: 'ਹੁਣੇ ਬੁੱਕ ਕਰੋ',
};

const DICT: Record<string, Dict> = { en, hi, bn, mr, te, ta, gu, kn, pa };

const KEY = 'fixora.lang';

type LangState = {
  code: string;
  setLang: (code: string) => void;
  /** Called once at launch: bring back the language chosen before. */
  restore: () => Promise<void>;
};
export const useLang = create<LangState>((set) => ({
  code: 'en',
  setLang: (code) => {
    set({ code });
    device.set(KEY, code).catch(() => {}); // it still applies until the app closes
  },
  restore: async () => {
    const code = await device.get(KEY).catch(() => null);
    if (LANGUAGES.some((l) => l.code === code)) set({ code: code! });
  },
}));

/** Translate a key for the active language, falling back to English. */
export function t(key: string): string {
  const code = useLang.getState().code;
  return (DICT[code] && DICT[code][key]) || en[key] || key;
}

/** Subscribe a component to language changes and get the translator. */
export function useT(): (key: string) => string {
  useLang((s) => s.code); // re-render on change
  return t;
}

/**
 * The professional app's texts, written in English where they are used. Hindi comes from
 * src/data/partnerHindi.ts; other languages show English for now. `{name}` is filled from `values`.
 */
export function p(english: string, values: Record<string, string | number> = {}): string {
  const text = (useLang.getState().code === 'hi' && partnerHindi[english]) || english;
  return text.replace(/\{(\w+)\}/g, (all, key) => String(values[key] ?? all));
}

export function useP() {
  useLang((s) => s.code); // re-render on change
  return p;
}
