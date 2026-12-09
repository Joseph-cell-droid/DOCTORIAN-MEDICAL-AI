import { useState, useEffect, useCallback } from 'react';
import { isMarianMTModeActive, runMarianInference } from './marianMT';

export const DOCTORIAN_LANGUAGE_EVENT = 'doctorian-language-change';

export type LanguageCode = 
  | 'English (US)' 
  | 'English (UK)' 
  | 'Spanish' 
  | 'French' 
  | 'German' 
  | 'Chinese' 
  | 'Hindi' 
  | 'Arabic' 
  | 'Portuguese' 
  | 'Swahili' 
  | 'Luganda' 
  | 'Runyankole-Rukiga'
  | 'Acholi-Luo'
  | 'Langi'
  | 'Iteso'
  | 'Lusoga'
  | 'Lugbara'
  | 'Runyoro-Rutooro'
  | 'Rukonjo'
  | 'Samia'
  | 'Karamojong'
  | 'Russian'
  | 'Japanese'
  | 'Korean'
  | 'Italian'
  | 'Turkish';

export const ALL_CANONICAL_LANGUAGE_CODES: LanguageCode[] = [
  'English (US)',
  'English (UK)',
  'Spanish',
  'French',
  'German',
  'Chinese',
  'Hindi',
  'Arabic',
  'Portuguese',
  'Swahili',
  'Luganda',
  'Runyankole-Rukiga',
  'Acholi-Luo',
  'Langi',
  'Iteso',
  'Lusoga',
  'Lugbara',
  'Runyoro-Rutooro',
  'Rukonjo',
  'Samia',
  'Karamojong',
  'Russian',
  'Japanese',
  'Korean',
  'Italian',
  'Turkish'
];

export const SUPPORTED_LANGUAGES: Array<{ code: LanguageCode; shortLabel: string; nativeLabel: string }> = [
  { code: 'English (US)', shortLabel: 'English', nativeLabel: 'English (US)' },
  { code: 'English (UK)', shortLabel: 'English (UK)', nativeLabel: 'English (UK)' },
  { code: 'Luganda', shortLabel: 'Luganda', nativeLabel: 'Luganda' },
  { code: 'Swahili', shortLabel: 'Kiswahili', nativeLabel: 'Kiswahili' },
  { code: 'Runyankole-Rukiga', shortLabel: 'Runyankole', nativeLabel: 'Runyankole-Rukiga' },
  { code: 'Acholi-Luo', shortLabel: 'Acholi', nativeLabel: 'Acholi-Luo' },
  { code: 'Langi', shortLabel: 'Langi', nativeLabel: 'Langi' },
  { code: 'Iteso', shortLabel: 'Iteso', nativeLabel: 'Iteso' },
  { code: 'Lusoga', shortLabel: 'Lusoga', nativeLabel: 'Lusoga' },
  { code: 'Lugbara', shortLabel: 'Lugbara', nativeLabel: 'Lugbara' },
  { code: 'Runyoro-Rutooro', shortLabel: 'Runyoro', nativeLabel: 'Runyoro-Rutooro' },
  { code: 'Rukonjo', shortLabel: 'Rukonjo', nativeLabel: 'Rukonjo' },
  { code: 'Samia', shortLabel: 'Samia', nativeLabel: 'Samia' },
  { code: 'Karamojong', shortLabel: 'Karamojong', nativeLabel: 'Ngakarimojong' },
  { code: 'French', shortLabel: 'Français', nativeLabel: 'Français' },
  { code: 'Spanish', shortLabel: 'Español', nativeLabel: 'Español' },
  { code: 'Arabic', shortLabel: 'العربية', nativeLabel: 'العربية' },
  { code: 'German', shortLabel: 'Deutsch', nativeLabel: 'Deutsch' },
  { code: 'Portuguese', shortLabel: 'Português', nativeLabel: 'Português' },
  { code: 'Hindi', shortLabel: 'हिन्दी', nativeLabel: 'हिन्दी' },
  { code: 'Chinese', shortLabel: '中文', nativeLabel: '中文' },
];

export function normalizeLanguageCode(lang?: string | null): LanguageCode {
  if (!lang) return 'English (US)';
  const trimmed = lang.trim();
  if (ALL_CANONICAL_LANGUAGE_CODES.includes(trimmed as LanguageCode)) {
    return trimmed as LanguageCode;
  }
  const lower = trimmed.toLowerCase();
  const aliasMap: Record<string, LanguageCode> = {
    'en': 'English (US)',
    'en-us': 'English (US)',
    'english': 'English (US)',
    'en-gb': 'English (UK)',
    'lg': 'Luganda',
    'lug': 'Luganda',
    'sw': 'Swahili',
    'kiswahili': 'Swahili',
    'runyankole': 'Runyankole-Rukiga',
    'rukiga': 'Runyankole-Rukiga',
    'acholi': 'Acholi-Luo',
    'luo': 'Acholi-Luo',
    'lango': 'Langi',
    'ateso': 'Iteso',
    'lugbara': 'Lugbara',
    'runyoro': 'Runyoro-Rutooro',
    'rutooro': 'Runyoro-Rutooro',
    'rukonzo': 'Rukonjo',
    'lukonzo': 'Rukonjo',
    'lusamia': 'Samia',
    'ngakarimojong': 'Karamojong',
    'fr': 'French',
    'français': 'French',
    'francais': 'French',
    'es': 'Spanish',
    'español': 'Spanish',
    'espanol': 'Spanish',
    'ar': 'Arabic',
    'de': 'German',
    'pt': 'Portuguese',
    'hi': 'Hindi',
    'zh': 'Chinese',
    'ru': 'Russian',
    'ja': 'Japanese',
    'ko': 'Korean',
    'it': 'Italian',
    'tr': 'Turkish'
  };
  if (aliasMap[lower]) return aliasMap[lower];
  const matched = ALL_CANONICAL_LANGUAGE_CODES.find((k) => k.toLowerCase() === lower);
  return matched || 'English (US)';
}

export interface LanguageFontProfile {
  display: string;
  body: string;
  label: string;
  dir: 'ltr' | 'rtl';
  bcp47: string;
}

export const LANGUAGE_FONT_PROFILES: Record<LanguageCode, LanguageFontProfile> = {
  'English (US)': {
    display: "'Outfit', 'Plus Jakarta Sans', 'DM Sans', sans-serif",
    body: "'DM Sans', 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    label: 'Outfit + DM Sans',
    dir: 'ltr',
    bcp47: 'en-US'
  },
  'English (UK)': {
    display: "'Lora', 'Public Sans', Georgia, serif",
    body: "'Public Sans', 'DM Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    label: 'Lora + Public Sans',
    dir: 'ltr',
    bcp47: 'en-GB'
  },
  'Luganda': {
    display: "'Bricolage Grotesque', 'Plus Jakarta Sans', sans-serif",
    body: "'Plus Jakarta Sans', 'DM Sans', sans-serif",
    label: 'Bricolage + Plus Jakarta',
    dir: 'ltr',
    bcp47: 'lg'
  },
  'Swahili': {
    display: "'Plus Jakarta Sans', 'Outfit', sans-serif",
    body: "'Public Sans', 'DM Sans', sans-serif",
    label: 'Plus Jakarta + Public Sans',
    dir: 'ltr',
    bcp47: 'sw'
  },
  'Runyankole-Rukiga': {
    display: "'Bricolage Grotesque', 'Plus Jakarta Sans', sans-serif",
    body: "'Plus Jakarta Sans', 'DM Sans', sans-serif",
    label: 'Bricolage + Plus Jakarta',
    dir: 'ltr',
    bcp47: 'nyn'
  },
  'Acholi-Luo': {
    display: "'Manrope', 'Outfit', sans-serif",
    body: "'Manrope', 'Public Sans', sans-serif",
    label: 'Manrope Clinical',
    dir: 'ltr',
    bcp47: 'ach'
  },
  'Langi': {
    display: "'Manrope', 'Outfit', sans-serif",
    body: "'Manrope', 'Public Sans', sans-serif",
    label: 'Manrope Clinical',
    dir: 'ltr',
    bcp47: 'laj'
  },
  'Iteso': {
    display: "'Manrope', 'Outfit', sans-serif",
    body: "'Manrope', 'Public Sans', sans-serif",
    label: 'Manrope Clinical',
    dir: 'ltr',
    bcp47: 'teo'
  },
  'Lusoga': {
    display: "'Bricolage Grotesque', 'Plus Jakarta Sans', sans-serif",
    body: "'Plus Jakarta Sans', 'DM Sans', sans-serif",
    label: 'Bricolage + Plus Jakarta',
    dir: 'ltr',
    bcp47: 'xog'
  },
  'Lugbara': {
    display: "'Manrope', 'Outfit', sans-serif",
    body: "'Manrope', 'Public Sans', sans-serif",
    label: 'Manrope Clinical',
    dir: 'ltr',
    bcp47: 'lgg'
  },
  'Runyoro-Rutooro': {
    display: "'Bricolage Grotesque', 'Plus Jakarta Sans', sans-serif",
    body: "'Plus Jakarta Sans', 'DM Sans', sans-serif",
    label: 'Bricolage + Plus Jakarta',
    dir: 'ltr',
    bcp47: 'nyo'
  },
  'Rukonjo': {
    display: "'Bricolage Grotesque', 'Plus Jakarta Sans', sans-serif",
    body: "'Plus Jakarta Sans', 'DM Sans', sans-serif",
    label: 'Bricolage + Plus Jakarta',
    dir: 'ltr',
    bcp47: 'koo'
  },
  'Samia': {
    display: "'Bricolage Grotesque', 'Plus Jakarta Sans', sans-serif",
    body: "'Plus Jakarta Sans', 'DM Sans', sans-serif",
    label: 'Bricolage + Plus Jakarta',
    dir: 'ltr',
    bcp47: 'lsm'
  },
  'Karamojong': {
    display: "'Manrope', 'Outfit', sans-serif",
    body: "'Manrope', 'Public Sans', sans-serif",
    label: 'Manrope Clinical',
    dir: 'ltr',
    bcp47: 'kdj'
  },
  'French': {
    display: "'Lora', 'Outfit', Georgia, serif",
    body: "'Public Sans', 'Plus Jakarta Sans', sans-serif",
    label: 'Lora + Public Sans',
    dir: 'ltr',
    bcp47: 'fr'
  },
  'Spanish': {
    display: "'Bricolage Grotesque', 'Outfit', sans-serif",
    body: "'Public Sans', 'DM Sans', sans-serif",
    label: 'Bricolage + Public Sans',
    dir: 'ltr',
    bcp47: 'es'
  },
  'Arabic': {
    display: "'Cairo', 'Noto Sans Arabic', sans-serif",
    body: "'Noto Sans Arabic', 'Cairo', sans-serif",
    label: 'Cairo + Noto Sans Arabic',
    dir: 'rtl',
    bcp47: 'ar'
  },
  'German': {
    display: "'Manrope', 'Outfit', sans-serif",
    body: "'Public Sans', 'Manrope', sans-serif",
    label: 'Manrope + Public Sans',
    dir: 'ltr',
    bcp47: 'de'
  },
  'Portuguese': {
    display: "'Bricolage Grotesque', 'Plus Jakarta Sans', sans-serif",
    body: "'Public Sans', 'Plus Jakarta Sans', sans-serif",
    label: 'Bricolage + Public Sans',
    dir: 'ltr',
    bcp47: 'pt'
  },
  'Hindi': {
    display: "'Noto Sans Devanagari', 'Outfit', sans-serif",
    body: "'Noto Sans Devanagari', 'DM Sans', sans-serif",
    label: 'Noto Sans Devanagari',
    dir: 'ltr',
    bcp47: 'hi'
  },
  'Chinese': {
    display: "'Noto Sans SC', 'Outfit', sans-serif",
    body: "'Noto Sans SC', 'DM Sans', sans-serif",
    label: 'Noto Sans SC',
    dir: 'ltr',
    bcp47: 'zh'
  },
  'Russian': {
    display: "'Outfit', 'Plus Jakarta Sans', sans-serif",
    body: "'DM Sans', 'Public Sans', sans-serif",
    label: 'Outfit + DM Sans',
    dir: 'ltr',
    bcp47: 'ru'
  },
  'Japanese': {
    display: "'Noto Sans SC', 'Outfit', sans-serif",
    body: "'Noto Sans SC', 'DM Sans', sans-serif",
    label: 'Noto Sans Japanese',
    dir: 'ltr',
    bcp47: 'ja'
  },
  'Korean': {
    display: "'Noto Sans SC', 'Outfit', sans-serif",
    body: "'Noto Sans SC', 'DM Sans', sans-serif",
    label: 'Noto Sans Korean',
    dir: 'ltr',
    bcp47: 'ko'
  },
  'Italian': {
    display: "'Lora', 'Public Sans', Georgia, serif",
    body: "'Public Sans', 'DM Sans', sans-serif",
    label: 'Lora + Public Sans',
    dir: 'ltr',
    bcp47: 'it'
  },
  'Turkish': {
    display: "'Manrope', 'Plus Jakarta Sans', sans-serif",
    body: "'Public Sans', 'DM Sans', sans-serif",
    label: 'Manrope + Public Sans',
    dir: 'ltr',
    bcp47: 'tr'
  }
};

export function getLanguageFontProfile(lang?: string | null): LanguageFontProfile {
  const canonical = normalizeLanguageCode(lang);
  return LANGUAGE_FONT_PROFILES[canonical] || LANGUAGE_FONT_PROFILES['English (US)'];
}

export function applyLanguageFontProfile(lang?: string | null): LanguageFontProfile {
  const canonical = normalizeLanguageCode(lang);
  const profile = getLanguageFontProfile(canonical);
  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    root.dir = profile.dir;
    root.lang = profile.bcp47;
    root.dataset.doctorianLang = canonical;
    root.style.setProperty('--doctorian-font-display', profile.display);
    root.style.setProperty('--doctorian-font-body', profile.body);
    root.style.setProperty('--font-sans', profile.body);
    if (document.body) {
      document.body.style.fontFamily = profile.body;
    }
  }
  return profile;
}

export function getAppLanguage(): LanguageCode {
  if (typeof window === 'undefined') return 'English (US)';
  try {
    return normalizeLanguageCode(localStorage.getItem('app_lang'));
  } catch {
    return 'English (US)';
  }
}

export function setAppLanguage(nextLang: string): LanguageCode {
  const canonical = normalizeLanguageCode(nextLang);
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem('app_lang', canonical);
    } catch {}
    applyLanguageFontProfile(canonical);
    window.dispatchEvent(new CustomEvent(DOCTORIAN_LANGUAGE_EVENT, { detail: canonical }));
    window.dispatchEvent(new Event('local_translations_updated'));
  }
  return canonical;
}

// Immediately apply persisted font/direction profile before first paint
if (typeof window !== 'undefined') {
  applyLanguageFontProfile(getAppLanguage());
}

export function useAppLanguage(): [LanguageCode, (lang: string) => void, (text: string) => string] {
  const [language, setLanguageState] = useState<LanguageCode>(() => getAppLanguage());
  const [, setSyncTick] = useState(0);

  useEffect(() => {
    const onLangEvent = (e: Event) => {
      const detail = (e as CustomEvent<string>).detail;
      setLanguageState(normalizeLanguageCode(detail || getAppLanguage()));
    };
    const onTranslationsUpdated = () => {
      setSyncTick((n) => n + 1);
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === 'app_lang') {
        setLanguageState(normalizeLanguageCode(e.newValue));
      } else if (e.key === 'local_translations_cache') {
        setSyncTick((n) => n + 1);
      }
    };
    window.addEventListener(DOCTORIAN_LANGUAGE_EVENT, onLangEvent as EventListener);
    window.addEventListener('local_translations_updated', onTranslationsUpdated);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(DOCTORIAN_LANGUAGE_EVENT, onLangEvent as EventListener);
      window.removeEventListener('local_translations_updated', onTranslationsUpdated);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const changeLanguage = useCallback((nextLang: string) => {
    const canonical = setAppLanguage(nextLang);
    setLanguageState(canonical);
  }, []);

  const t = useCallback(
    (text: string) => translate(text, language),
    [language]
  );

  return [language, changeLanguage, t];
}

export interface TranslationKeys {
  // Page / Tab Titles
  'Dashboard': string;
  'Doctorian Neural Core': string;
  'Genomic Longevity Core': string;
  'Medical Illustrator': string;
  'CognisHub Node': string;
  'Biomatic Sandbox': string;
  'Diagnostic Lab': string;
  'Bio-Monitor Console': string;
  'Health Progress Trace': string;
  'Vitality Matrix': string;
  'Bio-Pharmacy Depot': string;
  'Connect Specialists': string;
  'Systems Information': string;
  'Admin Command Matrix': string;
  'Systems Hub': string;

  // Sidebar Titles
  'Clinical Systems Hub': string;
  'Clinical Core': string;
  'Diagnostics & Labs': string;
  'Clinics & Systems': string;

  // UI Action Words & Placeholders
  'Search System...': string;
  'Active System': string;
  'Cache Core': string;
  'Linguistic Matrix': string;
  'Select primary interface dialect': string;
  'Welcome Dr.': string;
  'Workspace Status: Active': string;
  'Quick Diagnostics Panel': string;
  'Hands-free Listening Active': string;
  'Ask Doctorian Anything...': string;
  'Active Session': string;
  'Settings': string;
  'Emergency SOS': string;
  'Clinical Systems Information': string;
  [key: string]: string;
}

export const translations: Record<LanguageCode, TranslationKeys> = {
  'English (US)': {
    'Dashboard': 'Dashboard',
    'Doctorian Neural Core': 'Doctorian Neural Core',
    'Genomic Longevity Core': 'Genomic Longevity Core',
    'Medical Illustrator': 'Medical Illustrator',
    'CognisHub Node': 'CognisHub Node',
    'Biomatic Sandbox': 'Biomatic Sandbox',
    'Diagnostic Lab': 'Diagnostic Lab',
    'Bio-Monitor Console': 'Bio-Monitor Console',
    'Health Progress Trace': 'Health Progress Trace',
    'Vitality Matrix': 'Vitality Matrix',
    'Bio-Pharmacy Depot': 'Bio-Pharmacy Depot',
    'Connect Specialists': 'Connect Specialists',
    'Systems Information': 'Systems Information',
    'Admin Command Matrix': 'Admin Command Matrix',
    'Systems Hub': 'Systems Hub',
    'Clinical Systems Hub': 'Clinical Systems Hub',
    'Clinical Core': 'Clinical Core',
    'Diagnostics & Labs': 'Diagnostics & Labs',
    'Clinics & Systems': 'Clinics & Systems',
    'Search System...': 'Search System...',
    'Active System': 'Active System',
    'Cache Core': 'Cache Core',
    'Linguistic Matrix': 'Linguistic Matrix',
    'Select primary interface dialect': 'Select primary interface dialect',
    'Welcome Dr.': 'Welcome Dr.',
    'Workspace Status: Active': 'Workspace Status: Active',
    'Quick Diagnostics Panel': 'Quick Diagnostics Panel',
    'Hands-free Listening Active': 'Hands-free Listening Active',
    'Ask Doctorian Anything...': 'Ask Doctorian Anything...',
    'Active Session': 'Active Session',
    'Settings': 'Settings',
    'Emergency SOS': 'Emergency SOS',
    'Clinical Systems Information': 'Clinical Systems Information',
    'Medical Image Analyzer': 'Medical Image Analyzer',
    'Medication Adherence': 'Medication Adherence',
    'Clinical Safety Disclaimer': 'Clinical Safety Disclaimer',
    'Guest Mode': 'Guest Mode',
    'Uganda DPPA 2019': 'Uganda DPPA 2019'
  },
  'English (UK)': {
    'Dashboard': 'Dashboard',
    'Doctorian Neural Core': 'Doctorian Neural Core',
    'Genomic Longevity Core': 'Genomic Longevity Core',
    'Medical Illustrator': 'Medical Illustrator',
    'CognisHub Node': 'CognisHub Node',
    'Biomatic Sandbox': 'Biomatic Sandbox',
    'Diagnostic Lab': 'Diagnostic Lab',
    'Bio-Monitor Console': 'Bio-Monitor Console',
    'Health Progress Trace': 'Health Progress Trace',
    'Vitality Matrix': 'Vitality Matrix',
    'Bio-Pharmacy Depot': 'Bio-Pharmacy Depot',
    'Connect Specialists': 'Connect Specialists',
    'Systems Information': 'Systems Information',
    'Admin Command Matrix': 'Admin Command Matrix',
    'Systems Hub': 'Systems Hub',
    'Clinical Systems Hub': 'Clinical Systems Hub',
    'Clinical Core': 'Clinical Core',
    'Diagnostics & Labs': 'Diagnostics & Labs',
    'Clinics & Systems': 'Clinics & Systems',
    'Search System...': 'Search System...',
    'Active System': 'Active System',
    'Cache Core': 'Cache Core',
    'Linguistic Matrix': 'Linguistic Matrix',
    'Select primary interface dialect': 'Select primary interface dialect',
    'Welcome Dr.': 'Welcome Dr.',
    'Workspace Status: Active': 'Workspace Status: Active',
    'Quick Diagnostics Panel': 'Quick Diagnostics Panel',
    'Hands-free Listening Active': 'Hands-free Listening Active',
    'Ask Doctorian Anything...': 'Ask Doctorian Anything...',
    'Active Session': 'Active Session',
    'Settings': 'Settings',
    'Emergency SOS': 'Emergency SOS',
    'Clinical Systems Information': 'Clinical Systems Information'
  },
  'Luganda': {
    'Dashboard': 'Wwebbulaasi',
    'Doctorian Neural Core': 'Omutima Gwa Doctorian',
    'Genomic Longevity Core': 'Ebikwatagana ku Nsigo',
    'Medical Illustrator': 'Ekifaananyi ky’Eddagala',
    'CognisHub Node': 'Ekitongole kya CognisHub',
    'Biomatic Sandbox': 'Ssanduku ya Biomatic',
    'Diagnostic Lab': 'Ekebezi lya Diagnostics',
    'Bio-Monitor Console': 'Ekyuma kikeba Obulamu',
    'Health Progress Trace': 'Kalonda w’Obulamu',
    'Vitality Matrix': 'Ebizimbuka mu Bulamu',
    'Bio-Pharmacy Depot': 'Ettundiro ly’Eddagala',
    'Connect Specialists': 'Yunga ku Bakugu',
    'Systems Information': 'Ebyemiganyulo gya Diagnostics',
    'Admin Command Matrix': 'Obuyinza obukulu obwa Admin',
    'Systems Hub': 'Ekitongole kya Systems',
    'Clinical Systems Hub': 'Ekisenge kya Systems Hub',
    'Clinical Core': 'Ekitundu kya Clinical Core',
    'Diagnostics & Labs': 'Diagnostics & Makebezi',
    'Clinics & Systems': 'Ddwaliro ne Mikutu',
    'Search System...': 'Noonya mu mikutu...',
    'Active System': 'Okukola Kuli Ku Maanyi',
    'Cache Core': 'Kakebe asigaddevo',
    'Linguistic Matrix': 'Kyusa Olulimi lwo',
    'Select primary interface dialect': 'Ondola n’olulimi lwe weetaaga',
    'Welcome Dr.': 'Nsanyuse okulaba Musawo',
    'Workspace Status: Active': 'Okukola kulungi munda',
    'Quick Diagnostics Panel': 'Makebezi ag’amangu',
    'Hands-free Listening Active': 'Okutu ku mikutu',
    'Ask Doctorian Anything...': 'Yogera ne Doctorian wano...',
    'Active Session': 'Kiseera kya bulamu',
    'Settings': 'Ntegeka',
    'Emergency SOS': 'Amangu ddaala SOS',
    'Clinical Systems Information': 'Ebyemiganyulo eby’Eddagala',
    'Doctorian AI Core': 'Omutima gwa Doctorian AI',
    'Optimal': 'Etuuse bulungi',
    'Cardiac Flux': 'Okukuba kw’Omutima',
    'Neural Energy': 'Amaanyi g’Omubiri',
    'Resets Daily': 'Kizzebwawo Bulijjo',
    'Hydration': 'Okunywamu Amaazzi',
    'Primary clinical reasoning layer. Successfully integrated and synchronizing real-time Uganda Ministry of Health Care Guidance protocols, VHT community registry logs, bio-stethoscope diagnostics, and regional patient telemetry with sub-millisecond latencies.': 'Ekiini ekikulu eky’okuwabula ekituuse. Kikoleddwamu dda pulotokolo z’Obulamu eza Minisitule y’Obulamu eya Uganda, ebiwandiiko bya VHT, ebyuma bya stethoscope, ne mikutu gy’abarwadde mu dakiika mbu.',
    'Change UI Language': 'Kyusa Olulimi lw’Ekyuma',
    'Core Operations': 'Okukola Okusookera ddala',
    "Doctors' Dashboard": 'Wwebbulaasi y’Omusawo',
    'Medical Image Analyzer': 'Ekyuma Ekikebera Ebifaananyi by’Eddagala',
    'Medication Adherence': 'Okugoberera Eddagala',
    'Clinical Safety Disclaimer': 'Okulabula ku Bukuumi bw’Obulamu',
    'Guest Mode': 'Okugezesa kw’Omugenyi',
    'Uganda DPPA 2019': 'Etteeka lya Uganda DPPA 2019'
  },
  'Swahili': {
    'Dashboard': 'Mwangaza',
    'Doctorian Neural Core': 'Kiini Neural cha Doctorian',
    'Genomic Longevity Core': 'Kiini cha Genomic Longevity',
    'Medical Illustrator': 'Mchoro wa Kimatibabu',
    'CognisHub Node': 'Nodi ya CognisHub',
    'Biomatic Sandbox': 'Sanduku la Biomatic',
    'Diagnostic Lab': 'Maabara ya Uchunguzi',
    'Bio-Monitor Console': 'Dashibodi ya Bio-Monitor',
    'Health Progress Trace': 'Ufuatiliaji wa Afya',
    'Vitality Matrix': 'Matrix ya Uhai',
    'Bio-Pharmacy Depot': 'Duka la Dawa',
    'Connect Specialists': 'Wagonjwa na Wataalamu',
    'Systems Information': 'Habari za Mifumo',
    'Admin Command Matrix': 'Matrix ya Amri ya Admin',
    'Systems Hub': 'Mifumo ya Hub',
    'Clinical Systems Hub': 'Mifumo ya Kliniki',
    'Clinical Core': 'Kiini cha Kliniki',
    'Diagnostics & Labs': 'Uchunguzi na Maabara',
    'Clinics & Systems': 'Kliniki na Mifumo',
    'Search System...': 'Tafuta Kwenye Mfumo...',
    'Active System': 'Mfumo Unafanya Kazi',
    'Cache Core': 'Kache ya Ndani',
    'Linguistic Matrix': 'Matunzio ya Lugha',
    'Select primary interface dialect': 'Chagua lugha kuu ya kiolesura',
    'Welcome Dr.': 'Karibu Daktari',
    'Workspace Status: Active': 'Hali ya Kazi: Imewashwa',
    'Quick Diagnostics Panel': 'Jopo la Uchunguzi wa Haraka',
    'Hands-free Listening Active': 'Usikilizaji Bila Mikono',
    'Ask Doctorian Anything...': 'Uliza Doctorian Chochote...',
    'Active Session': 'Kipindi Kinachoendelea',
    'Settings': 'Mipangilio',
    'Emergency SOS': 'Dharura ya SOS',
    'Clinical Systems Information': 'Habari za Mifumo ya Kliniki',
    'Doctorian AI Core': 'Kiini cha Doctorian AI',
    'Optimal': 'Bora Kabisa',
    'Cardiac Flux': 'Kasi ya Moyo',
    'Neural Energy': 'Nguvu ya Ubongo',
    'Resets Daily': 'Hurejeeshwa Kila Siku',
    'Hydration': 'Kiwango cha Maji',
    'Primary clinical reasoning layer. Successfully integrated and synchronizing real-time Uganda Ministry of Health Care Guidance protocols, VHT community registry logs, bio-stethoscope diagnostics, and regional patient telemetry with sub-millisecond latencies.': 'Kiini kikuu cha uchambuzi wa matibabu. Kimeunganishwa kikamilifu na miongozo ya Wizara ya Afya ya Uganda, kumbukumbu za VHT, vipimo vya stethoscope, na telemetry kwa sekunde chache.',
    'Change UI Language': 'Badili Lugha ya Kiolesura',
    'Core Operations': 'Shughuli Kuu',
    "Doctors' Dashboard": 'Mwangaza wa Madaktari'
  },
  'Spanish': {
    'Dashboard': 'Panel Control',
    'Doctorian Neural Core': 'Núcleo Neural Doctorian',
    'Genomic Longevity Core': 'Núcleo de Longevidad Genómica',
    'Medical Illustrator': 'Ilustrador Médico',
    'CognisHub Node': 'Nodo CognisHub',
    'Biomatic Sandbox': 'Arenero Biomático',
    'Diagnostic Lab': 'Laboratorio Diagnóstico',
    'Bio-Monitor Console': 'Consola de Bio-Monitoreo',
    'Health Progress Trace': 'Seguimiento de Progreso',
    'Vitality Matrix': 'Matriz de Vitalidad',
    'Bio-Pharmacy Depot': 'Depósito Bio-Farmacia',
    'Connect Specialists': 'Conectar Especialistas',
    'Systems Information': 'Información del Sistema',
    'Admin Command Matrix': 'Matriz de Comando Admin',
    'Systems Hub': 'Centro de Sistemas',
    'Clinical Systems Hub': 'Centro Clínico de Sistemas',
    'Clinical Core': 'Núcleo Clínico',
    'Diagnostics & Labs': 'Diagnósticos y Labs',
    'Clinics & Systems': 'Clínicas y Sistemas',
    'Search System...': 'Buscar en el sistema...',
    'Active System': 'Sistema Activo',
    'Cache Core': 'Núcleo en Caché',
    'Linguistic Matrix': 'Matriz Lingüística',
    'Select primary interface dialect': 'Seleccione el dialecto de la interfaz principal',
    'Welcome Dr.': 'Bienvenido Dr.',
    'Workspace Status: Active': 'Estado del Área: Activo',
    'Quick Diagnostics Panel': 'Panel de Diagnósticos Rápidos',
    'Hands-free Listening Active': 'Escucha Manos Libres Activa',
    'Ask Doctorian Anything...': 'Pregúntale a Doctorian lo que sea...',
    'Active Session': 'Sesión Activa',
    'Settings': 'Ajustes',
    'Emergency SOS': 'SOS de Emergencia',
    'Clinical Systems Information': 'Información Clínica de Sistemas',
    'Doctorian AI Core': 'Núcleo AI Doctorian',
    'Optimal': 'Óptimo',
    'Cardiac Flux': 'Flujo Cardíaco',
    'Neural Energy': 'Energía Neuronal',
    'Resets Daily': 'Se reinicia diariamente',
    'Hydration': 'Hidratación',
    'Primary clinical reasoning layer. Successfully integrated and synchronizing real-time Uganda Ministry of Health Care Guidance protocols, VHT community registry logs, bio-stethoscope diagnostics, and regional patient telemetry with sub-millisecond latencies.': 'Capa principal de razonamiento clínico. Integrada con éxito y sincronizando protocolos de orientación del Ministerio de Salud de Uganda en tiempo real, registros de VHT, diagnósticos de bioestetoscopio y telemetría de pacientes regionales con latencias de submiliseis.',
    'Change UI Language': 'Cambiar idioma de la interfaz',
    'Core Operations': 'Operaciones principales',
    "Doctors' Dashboard": 'Panel de Médicos'
  },
  'French': {
    'Dashboard': 'Tableau de Bord',
    'Doctorian Neural Core': 'Noyau Neural Doctorian',
    'Genomic Longevity Core': 'Noyau de Longévité Génomique',
    'Medical Illustrator': 'Illustrateur Médical',
    'CognisHub Node': 'Nœud CognisHub',
    'Biomatic Sandbox': 'Bac à Sable Biomatique',
    'Diagnostic Lab': 'Laboratoire Diagnostic',
    'Bio-Monitor Console': 'Console Bio-Moniteur',
    'Health Progress Trace': 'Suivi du Progrès',
    'Vitality Matrix': 'Matrice de Vitalité',
    'Bio-Pharmacy Depot': 'Dépôt Bio-Pharmacie',
    'Connect Specialists': 'Connecter Spécialistes',
    'Systems Information': 'Informations Système',
    'Admin Command Matrix': 'Matrice Commande Admin',
    'Systems Hub': 'Hub des Systèmes',
    'Clinical Systems Hub': 'Hub des Systèmes Cliniques',
    'Clinical Core': 'Noyau Clinique',
    'Diagnostics & Labs': 'Diagnostics & Labos',
    'Clinics & Systems': 'Cliniques & Systèmes',
    'Search System...': 'Rechercher un système...',
    'Active System': 'Système Actif',
    'Cache Core': 'Noyau Cache',
    'Linguistic Matrix': 'Matrice Linguistique',
    'Select primary interface dialect': 'Sélectionnez le dialecte principal',
    'Welcome Dr.': 'Bienvenue Dr.',
    'Workspace Status: Active': 'Statut Espace: Actif',
    'Quick Diagnostics Panel': 'Panneau Diagnostic Rapide',
    'Hands-free Listening Active': 'Écoute Mains Libres Active',
    'Ask Doctorian Anything...': 'Demandez n\'importe quoi à Doctorian...',
    'Active Session': 'Session Active',
    'Settings': 'Paramètres',
    'Emergency SOS': 'SOS Urgence',
    'Clinical Systems Information': 'Informations Cliniques Systèmes',
    'Doctorian AI Core': 'Noyau IA Doctorian',
    'Optimal': 'Optimal',
    'Cardiac Flux': 'Flux Cardiaque',
    'Neural Energy': 'Énergie Neuronale',
    'Resets Daily': 'Réinitialisation quotidienne',
    'Hydration': 'Hydratation',
    'Primary clinical reasoning layer. Successfully integrated and synchronizing real-time Uganda Ministry of Health Care Guidance protocols, VHT community registry logs, bio-stethoscope diagnostics, and regional patient telemetry with sub-millisecond latencies.': 'Couche principale de raisonnement clinique. Intégrée avec succès et synchronisant les protocoles du ministère de la Santé de l’Ouganda, les journaux VHT, les diagnostics de biostéthoscope et la télémétrie des patients.',
    'Change UI Language': 'Changer la langue d’interface',
    'Core Operations': 'Opérations Principales',
    "Doctors' Dashboard": 'Tableau de bord des médecins'
  },
  'German': {
    'Dashboard': 'Dashboard',
    'Doctorian Neural Core': 'Doctorian Neural-Kern',
    'Genomic Longevity Core': 'Genomischer Langlebigkeits-Kern',
    'Medical Illustrator': 'Medizinischer Illustrator',
    'CognisHub Node': 'CognisHub-Knoten',
    'Biomatic Sandbox': 'Biomatische Sandbox',
    'Diagnostic Lab': 'Diagnostisches Labor',
    'Bio-Monitor Console': 'Bio-Monitor-Konsole',
    'Health Progress Trace': 'Gesundheits-Fortschritt',
    'Vitality Matrix': 'Vitalitäts-Matrix',
    'Bio-Pharmacy Depot': 'Bio-Pharmazie-Depot',
    'Connect Specialists': 'Spezialisten verbinden',
    'Systems Information': 'Systeminformationen',
    'Admin Command Matrix': 'Admin-Befehlsmatrix',
    'Systems Hub': 'Systeme-Hub',
    'Clinical Systems Hub': 'Klinisches Systeme-Hub',
    'Clinical Core': 'Klinischer Kern',
    'Diagnostics & Labs': 'Diagnostik & Labore',
    'Clinics & Systems': 'Kliniken & Systeme',
    'Search System...': 'System durchsuchen...',
    'Active System': 'Aktives System',
    'Cache Core': 'Cache-Kern',
    'Linguistic Matrix': 'Linguistische Matrix',
    'Select primary interface dialect': 'Wählen Sie den primären Schnittstellendialekt',
    'Welcome Dr.': 'Willkommen Dr.',
    'Workspace Status: Active': 'Arbeitsbereichs-Status: Aktiv',
    'Quick Diagnostics Panel': 'Schnell-Diagnose-Panel',
    'Hands-free Listening Active': 'Freihändiges Hören Aktiv',
    'Ask Doctorian Anything...': 'Fragen Sie Doctorian alles...',
    'Active Session': 'Aktive Sitzung',
    'Settings': 'Einstellungen',
    'Emergency SOS': 'Notfall-SOS',
    'Clinical Systems Information': 'Klinische Systeminformationen'
  },
  'Chinese': {
    'Dashboard': '仪表盘',
    'Doctorian Neural Core': 'Doctorian 神经核心',
    'Genomic Longevity Core': '基因长寿核心',
    'Medical Illustrator': '医学插画师',
    'CognisHub Node': 'CognisHub 节点',
    'Biomatic Sandbox': '生物沙盒',
    'Diagnostic Lab': '诊断实验室',
    'Bio-Monitor Console': '生物监测控制台',
    'Health Progress Trace': '健康进度追踪',
    'Vitality Matrix': '生命活力矩阵',
    'Bio-Pharmacy Depot': '生物药房仓库',
    'Connect Specialists': '联系专家',
    'Systems Information': '系统信息',
    'Admin Command Matrix': '管理员控制矩阵',
    'Systems Hub': '系统中心',
    'Clinical Systems Hub': '临床系统中心',
    'Clinical Core': '临床核心',
    'Diagnostics & Labs': '诊断与实验室',
    'Clinics & Systems': '诊所与系统',
    'Search System...': '搜索系统...',
    'Active System': '系统运行中',
    'Cache Core': '缓存核心',
    'Linguistic Matrix': '语言矩阵',
    'Select primary interface dialect': '选择主要界面语言',
    'Welcome Dr.': '欢迎，医生',
    'Workspace Status: Active': '工作台状态：激活',
    'Quick Diagnostics Panel': '快速诊断面板',
    'Hands-free Listening Active': '免手持倾听激活',
    'Ask Doctorian Anything...': '咨询 Doctorian 任何问题...',
    'Active Session': '活动会话',
    'Settings': '系统设置',
    'Emergency SOS': '紧急求助 SOS',
    'Clinical Systems Information': '临床系统参考信息'
  },
  'Hindi': {
    'Dashboard': 'डैशबोर्ड',
    'Doctorian Neural Core': 'डॉक्टोरियन न्यूरल कोर',
    'Genomic Longevity Core': 'जीनोमिक दीर्घायु कोर',
    'Medical Illustrator': 'मेडिकल इलस्ट्रेटर',
    'CognisHub Node': 'कॉग्निसहब नोड',
    'Biomatic Sandbox': 'बायोमैटिक सैंडबॉक्स',
    'Diagnostic Lab': 'डायग्नोस्टिक लैब',
    'Bio-Monitor Console': 'बायो-मॉनिटर कंसोल',
    'Health Progress Trace': 'स्वास्थ्य प्रगति ट्रैकर',
    'Vitality Matrix': 'वाइटलिटी मैट्रिक्स',
    'Bio-Pharmacy Depot': 'बायो-फार्मेसी डिपो',
    'Connect Specialists': 'विशेषज्ञों से जुड़ें',
    'Systems Information': 'प्रणाली सूचना',
    'Admin Command Matrix': 'एडमिन कमांड मैट्रिक्स',
    'Systems Hub': 'सिस्टम हब',
    'Clinical Systems Hub': 'क्लिनिकल सिस्टम हब',
    'Clinical Core': 'क्लिनिकल कोर',
    'Diagnostics & Labs': 'डायग्नोस्टिक्स और लैब्स',
    'Clinics & Systems': 'क्लिनिक और सिस्टम',
    'Search System...': 'प्रणाली खोजें...',
    'Active System': 'सक्रिय प्रणाली',
    'Cache Core': 'कैश कोर',
    'Linguistic Matrix': 'भाषाई मैट्रिक्स',
    'Select primary interface dialect': 'प्राथमिक इंटरफ़ेस बोली चुनें',
    'Welcome Dr.': 'स्वागत है डॉ.',
    'Workspace Status: Active': 'कार्यक्षेत्र स्थिति: सक्रिय',
    'Quick Diagnostics Panel': 'त्वरित निदान पैनल',
    'Hands-free Listening Active': 'हैंड्स-फ्री लिसनिंग सक्रिय',
    'Ask Doctorian Anything...': 'डॉक्टोरियन से कुछ भी पूछें...',
    'Active Session': 'सक्रिय सत्र',
    'Settings': 'सेटिंग्स',
    'Emergency SOS': 'आपातकालीन एसओएस',
    'Clinical Systems Information': 'क्लिनिकल प्रणाली जानकारी'
  },
  'Arabic': {
    'Dashboard': 'لوحة التحكم',
    'Doctorian Neural Core': 'النواة العصبية للدكتور',
    'Genomic Longevity Core': 'نواة طول العمر الجيني',
    'Medical Illustrator': 'الرسام الطبي',
    'CognisHub Node': 'عقدة CognisHub',
    'Biomatic Sandbox': 'صندوق الرمل البيولوجي',
    'Diagnostic Lab': 'المختبر التشخيصي',
    'Bio-Monitor Console': 'منصة المراقبة الحيوية',
    'Health Progress Trace': 'تتبع التقدم الصحي',
    'Vitality Matrix': 'مصفوفة الحيوية',
    'Bio-Pharmacy Depot': 'مستودع الصيدلة الحيوية',
    'Connect Specialists': 'اتصال الأخصائيين',
    'Systems Information': 'معلومات الأنظمة',
    'Admin Command Matrix': 'مصفوفة القيادة الإدارية',
    'Systems Hub': 'مركز الأنظمة',
    'Clinical Systems Hub': 'مركز الأنظمة السريرية',
    'Clinical Core': 'النواة السريرية',
    'Diagnostics & Labs': 'التشخيص والمختبرات',
    'Clinics & Systems': 'العيادات والأنظمة',
    'Search System...': 'البحث في النظام...',
    'Active System': 'النظام نشط',
    'Cache Core': 'النواة المخزنة',
    'Linguistic Matrix': 'المصفوفة اللغوية',
    'Select primary interface dialect': 'اختر لغة الواجهة الرئيسية',
    'Welcome Dr.': 'مرحباً دكتور',
    'Workspace Status: Active': 'حالة مساحة العمل: نشط',
    'Quick Diagnostics Panel': 'لوحة التشخيص السريع',
    'Hands-free Listening Active': 'الاستماع اللاسلكي نشط',
    'Ask Doctorian Anything...': 'اسأل دكتور الصيدلة عن أي شيء...',
    'Active Session': 'جلسة نشطة',
    'Settings': 'الإعدادات',
    'Emergency SOS': 'طوارئ SOS',
    'Clinical Systems Information': 'معلومات الأنظمة السريرية'
  },
  'Portuguese': {
    'Dashboard': 'Painel Geral',
    'Doctorian Neural Core': 'Núcleo Neural Doctorian',
    'Genomic Longevity Core': 'Núcleo de Longevidade Genômica',
    'Medical Illustrator': 'Ilustrador Médico',
    'CognisHub Node': 'Nodo CognisHub',
    'Biomatic Sandbox': 'Sandbox Biomática',
    'Diagnostic Lab': 'Laboratório Clínico',
    'Bio-Monitor Console': 'Painel de Bio-Monitoramento',
    'Health Progress Trace': 'Histórico de Progresso',
    'Vitality Matrix': 'Matriz de Vitalidade',
    'Bio-Pharmacy Depot': 'Depósito Bio-Farmácia',
    'Connect Specialists': 'Conectar Especialistas',
    'Systems Information': 'Informações do Sistema',
    'Admin Command Matrix': 'Matriz de Comando Admin',
    'Systems Hub': 'Hub de Sistemas',
    'Clinical Systems Hub': 'Hub de Sistemas Clínicos',
    'Clinical Core': 'Núcleo Clínico',
    'Diagnostics & Labs': 'Diagnósticos & Laboratórios',
    'Clinics & Systems': 'Clínicas & Sistemas',
    'Search System...': 'Buscar no Sistema...',
    'Active System': 'Sistema Ativo',
    'Cache Core': 'Núcleo de Cache',
    'Linguistic Matrix': 'Matriz Linguística',
    'Select primary interface dialect': 'Selecione o idioma principal da interface',
    'Welcome Dr.': 'Bem-vindo Dr.',
    'Workspace Status: Active': 'Workspace Status: Ativo',
    'Quick Diagnostics Panel': 'Painel de Diagnóstico Rápido',
    'Hands-free Listening Active': 'Escuta Viva-Voz Ativa',
    'Ask Doctorian Anything...': 'Pergunte qualquer coisa ao Doctorian...',
    'Active Session': 'Sessão Ativa',
    'Settings': 'Configurações',
    'Emergency SOS': 'SOS de Emergência',
    'Clinical Systems Information': 'Informações Clínicas do Sistema'
  },
  'Russian': {
    'Dashboard': 'Панель управления',
    'Doctorian Neural Core': 'Нейронное ядро Докториан',
    'Genomic Longevity Core': 'Ядро геномного долголетия',
    'Medical Illustrator': 'Медицинский иллюстратор',
    'CognisHub Node': 'Узел CognisHub',
    'Biomatic Sandbox': 'Биоматическая песочница',
    'Diagnostic Lab': 'Диагностическая лаборатория',
    'Bio-Monitor Console': 'Био-монитор консоль',
    'Health Progress Trace': 'График здоровья',
    'Vitality Matrix': 'Матрица жизненных сил',
    'Bio-Pharmacy Depot': 'Био-аптечный склад',
    'Connect Specialists': 'Связаться со специалистами',
    'Systems Information': 'Системная информация',
    'Admin Command Matrix': 'Матрица администратора',
    'Systems Hub': 'Системный хаб',
    'Clinical Systems Hub': 'Клинический системный хаб',
    'Clinical Core': 'Клиническое ядро',
    'Diagnostics & Labs': 'Диагностика и лаборатории',
    'Clinics & Systems': 'Клиники и системы',
    'Search System...': 'Поиск по системе...',
    'Active System': 'Активный режим',
    'Cache Core': 'Локальный кэш',
    'Linguistic Matrix': 'Языковая матрица',
    'Select primary interface dialect': 'Выберите основной рабочий язык',
    'Welcome Dr.': 'Добро пожаловать, док',
    'Workspace Status: Active': 'Рабочая область: Активна',
    'Quick Diagnostics Panel': 'Панель быстрой диагностики',
    'Hands-free Listening Active': 'Голосовой режим активен',
    'Ask Doctorian Anything...': 'Спросите Doctorian о чем угодно...',
    'Active Session': 'Активная сессия',
    'Settings': 'Настройки',
    'Emergency SOS': 'Экстренный SOS',
    'Clinical Systems Information': 'Справочная клиническая информация'
  },
  'Japanese': {
    'Dashboard': 'ダッシュボード',
    'Doctorian Neural Core': 'ドクトリアン・ニューラルコア',
    'Genomic Longevity Core': 'ゲノム長寿コア',
    'Medical Illustrator': 'メディカル・イラストレーター',
    'CognisHub Node': 'CognisHub ノード',
    'Biomatic Sandbox': 'バイオマティック・サンドボックス',
    'Diagnostic Lab': '診断ラボ',
    'Bio-Monitor Console': 'バイオモニター・コンソール',
    'Health Progress Trace': '健康進捗追跡',
    'Vitality Matrix': 'バイタリティ・マトリクス',
    'Bio-Pharmacy Depot': 'バイオ調剤デポ',
    'Connect Specialists': '専門医連携',
    'Systems Information': 'システム情報',
    'Admin Command Matrix': '管理コマンド・マトリクス',
    'Systems Hub': 'システム・ハブ',
    'Clinical Systems Hub': '臨床システム・ハブ',
    'Clinical Core': '臨床コアシステム',
    'Diagnostics & Labs': '診断＆ラボラトリー',
    'Clinics & Systems': 'クリニック＆システム',
    'Search System...': 'システムを検索...',
    'Active System': 'アクティブ・システム',
    'Cache Core': 'キャッシュ・コア',
    'Linguistic Matrix': '言語マトリクス',
    'Select primary interface dialect': '主言語インターフェースの選択',
    'Welcome Dr.': 'ようこそ、医師',
    'Workspace Status: Active': 'ワークスペース：有効',
    'Quick Diagnostics Panel': '簡易診断パネル',
    'Hands-free Listening Active': 'ハンズフリー聞き取り中',
    'Ask Doctorian Anything...': 'ドクトリアンに何でも質問してください...',
    'Active Session': 'アクティブ・セッション',
    'Settings': '設定項目',
    'Emergency SOS': '緊急SOS',
    'Clinical Systems Information': '臨床システム情報'
  },
  'Korean': {
    'Dashboard': '대시보드',
    'Doctorian Neural Core': '닥토리안 뉴럴 코어',
    'Genomic Longevity Core': '게놈 수명 코어',
    'Medical Illustrator': '메디컬 일러스트레이터',
    'CognisHub Node': 'CognisHub 노드',
    'Biomatic Sandbox': '바이오매틱 샌드박스',
    'Diagnostic Lab': '진단 연구소',
    'Bio-Monitor Console': '바이오 모니터 콘솔',
    'Health Progress Trace': '건강 진행 추적',
    'Vitality Matrix': '바이탈리티 매트릭스',
    'Bio-Pharmacy Depot': '바이오 약국 저장소',
    'Connect Specialists': '전문의 네트워킹',
    'Systems Information': '시스템 정보',
    'Admin Command Matrix': '관리 명령 매트릭스',
    'Systems Hub': '시스템 허브',
    'Clinical Systems Hub': '임상 시스템 허브',
    'Clinical Core': '임상 코어',
    'Diagnostics & Labs': '진단 및 실험실',
    'Clinics & Systems': '클리닉 및 시스템',
    'Search System...': '시스템 검색...',
    'Active System': '활성 시스템',
    'Cache Core': '캐시 코어',
    'Linguistic Matrix': '언어 매트릭스',
    'Select primary interface dialect': '기본 인터페이스 언어 선택',
    'Welcome Dr.': '환영합니다, 의사 선생님',
    'Workspace Status: Active': '워크스페이스 상태: 활성',
    'Quick Diagnostics Panel': '신속 진단 패널',
    'Hands-free Listening Active': '핸즈프리 듣기 활성화',
    'Ask Doctorian Anything...': '닥토리안에게 무엇이든 질문하세요...',
    'Active Session': '활성 세션',
    'Settings': '설정',
    'Emergency SOS': '긴급 SOS',
    'Clinical Systems Information': '임상 시스템 정보'
  },
  'Italian': {
    'Dashboard': 'Cruscotto',
    'Doctorian Neural Core': 'Nucleo Neurale Doctorian',
    'Genomic Longevity Core': 'Nucleo Longgevità Genomica',
    'Medical Illustrator': 'Illustratore Medico',
    'CognisHub Node': 'Nodo CognisHub',
    'Biomatic Sandbox': 'Sandbox Biomotica',
    'Diagnostic Lab': 'Laboratorio Diagnostico',
    'Bio-Monitor Console': 'Console Bio-Monitor',
    'Health Progress Trace': 'Tracciamento Salute',
    'Vitality Matrix': 'Matrice della Vitalità',
    'Bio-Pharmacy Depot': 'Deposito Bio-Farmaceutico',
    'Connect Specialists': 'Connetti Specialisti',
    'Systems Information': 'Informazioni di Sistema',
    'Admin Command Matrix': 'Matrice Comando Admin',
    'Systems Hub': 'Centro Sistemi',
    'Clinical Systems Hub': 'Centro Sistemi Clinici',
    'Clinical Core': 'Core Clinico',
    'Diagnostics & Labs': 'Diagnostica e Laboratori',
    'Clinics & Systems': 'Cliniche e Sistemi',
    'Search System...': 'Cerca nel sistema...',
    'Active System': 'Sistema Attivo',
    'Cache Core': 'Nucleo Cache',
    'Linguistic Matrix': 'Matrice Linguistica',
    'Select primary interface dialect': 'Seleziona dialetto di interfaccia principale',
    'Welcome Dr.': 'Benvenuto Dr.',
    'Workspace Status: Active': 'Stato Workspace: Attivo',
    'Quick Diagnostics Panel': 'Pannello Diagnostica Rapida',
    'Hands-free Listening Active': 'Riconoscimento Vocale Attivo',
    'Ask Doctorian Anything...': 'Chiedi qualunque cosa a Doctorian...',
    'Active Session': 'Sessione Attiva',
    'Settings': 'Impostazioni',
    'Emergency SOS': 'SOS Emergenza',
    'Clinical Systems Information': 'Informazioni Cliniche Sistemi'
  },
  'Turkish': {
    'Dashboard': 'Kontrol Paneli',
    'Doctorian Neural Core': 'Doctorian Sinir Çekirdeği',
    'Genomic Longevity Core': 'Genomik Uzun Ömür Çekirdeği',
    'Medical Illustrator': 'Medikal İllüstratör',
    'CognisHub Node': 'CognisHub Düğümü',
    'Biomatic Sandbox': 'Biyomatik Kum Havuzu',
    'Diagnostic Lab': 'Tanı Laboratuvarı',
    'Bio-Monitor Console': 'Biyo-Monitör Konsolu',
    'Health Progress Trace': 'Sağlık İlerleme İzleme',
    'Vitality Matrix': 'Canlılık Matrisi',
    'Bio-Pharmacy Depot': 'Biyo-Eczane Deposu',
    'Connect Specialists': 'Uzmanlarla Bağlantı Kur',
    'Systems Information': 'Sistem Bilgileri',
    'Admin Command Matrix': 'Yönetici Komut Matrisi',
    'Systems Hub': 'Sistemler Merkezi',
    'Clinical Systems Hub': 'Klinik Sistemler Hub',
    'Clinical Core': 'Klinik Çekirdek',
    'Diagnostics & Labs': 'Teşhis ve Laboratuvarlar',
    'Clinics & Systems': 'Klinikler ve Sistemler',
    'Search System...': 'Sistemde ara...',
    'Active System': 'Aktif Sistem',
    'Cache Core': 'Önbellek Çekirdeği',
    'Linguistic Matrix': 'Dil Matrisi',
    'Select primary interface dialect': 'Birincil arayüz dilini seçin',
    'Welcome Dr.': 'Hoş Geldiniz Dr.',
    'Workspace Status: Active': 'Çalışma Alanı Durumu: Aktif',
    'Quick Diagnostics Panel': 'Hızlı Teşhis Paneli',
    'Hands-free Listening Active': 'Mikrofon Dinlemesi Aktif',
    'Ask Doctorian Anything...': 'Doctorian\'a İstediğinizi Sorun...',
    'Active Session': 'Aktif Oturum',
    'Settings': 'Ayarlar',
    'Emergency SOS': 'Acil Durum SOS',
    'Clinical Systems Information': 'Klinik Sistemleri Bilgisi'
  },
  'Runyankole-Rukiga': {
    'Dashboard': 'Ebaandi y\'eMirimo',
    'Doctorian Neural Core': 'Omutima Gwa Doctorian',
    'Genomic Longevity Core': 'Eby\'obusika n\'Obusingye',
    'Medical Illustrator': 'Oshushura Eddagala',
    'CognisHub Node': 'Kitebe kya CognisHub',
    'Biomatic Sandbox': 'Akasanduku ka Biomatic',
    'Diagnostic Lab': 'Kebezi y\'Oburwire',
    'Bio-Monitor Console': 'Enyuma y\'Oburamu',
    'Health Progress Trace': 'Kuronda Oburamu',
    'Vitality Matrix': 'Ebizimbya Oburamu',
    'Bio-Pharmacy Depot': 'Eitundiro ry\'Eddagala',
    'Connect Specialists': 'Yunga n\'Abashaho ba Kugu',
    'Systems Information': 'Makuru ga Sistemu',
    'Admin Command Matrix': 'Obushobozi bwa Admin',
    'Systems Hub': 'Ekitongole kya Sistemu',
    'Clinical Systems Hub': 'Kitebe ky\'Obushaho',
    'Clinical Core': 'Ekitundu ky\'Obushaho',
    'Diagnostics & Labs': 'Kukebera n\'Oburwire',
    'Clinics & Systems': 'Klinika n\'eSistemu',
    'Search System...': 'Sherura Sistemu...',
    'Active System': 'Ekarikukora',
    'Cache Core': 'Akuzaire',
    'Linguistic Matrix': 'Kyusa Emigambire',
    'Select primary interface dialect': 'Toorana Olulimi Rwawe',
    'Welcome Dr.': 'Kasiibo Musawo',
    'Workspace Status: Active': 'Emirimo: Negyenda Gye',
    'Quick Diagnostics Panel': 'Kukebera Kw\'amangu',
    'Hands-free Listening Active': 'Kuhurira Kuri Ku maanyi',
    'Ask Doctorian Anything...': 'Buuza Doctorian Kyona kyona...',
    'Active Session': 'Kiseera Ky\'Omurimo',
    'Settings': 'Entebekesa',
    'Emergency SOS': 'Obusingye SOS',
    'Clinical Systems Information': 'Makuru g\'Eddagala',
    'Doctorian AI Core': 'Omutima gwa Doctorian AI',
    'Optimal': 'Gye Kirungi',
    'Cardiac Flux': 'Okukuba kw’Omutima',
    'Neural Energy': 'Amaanyi g’Omubiri',
    'Resets Daily': 'Kigarurwaho Bulijo',
    'Hydration': 'Okunywa Amaizi',
    'Change UI Language': 'Kyusa Olulimi rwa Sistemu',
    'Core Operations': 'Emirimo y’Ekiini',
    "Doctors' Dashboard": 'Ebaandi y’Omushaho',
    'Medical Image Analyzer': 'Okushwijuma Ebishushani by’Obujanjabi',
    'Medication Adherence': 'Okukuratira Eddagala',
    'Clinical Safety Disclaimer': 'Okurabura ahari Oburingaaniza bw’Obujanjabi',
    'Guest Mode': 'Emiringo y’Omugyenyi',
    'Uganda DPPA 2019': 'Ekiragiro kya Uganda DPPA 2019'
  },
  'Acholi-Luo': {
    'Dashboard': 'Pany kin mogo',
    'Doctorian Neural Core': 'Cwiny Doctorian',
    'Genomic Longevity Core': 'Kwan me Nying',
    'Medical Illustrator': 'Agoy me yat',
    'CognisHub Node': 'Kitebe me CognisHub',
    'Biomatic Sandbox': 'Cogo me Biomatic',
    'Diagnostic Lab': 'Maabara me ngolo bur',
    'Bio-Monitor Console': 'Pany me ngolo kwo',
    'Health Progress Trace': 'Luny kwo pa yat',
    'Vitality Matrix': 'Matrix me kwo',
    'Bio-Pharmacy Depot': 'Kabedo me yat',
    'Connect Specialists': 'Kub ki ludito yat',
    'Systems Information': 'Ngec me lany',
    'Admin Command Matrix': 'Twero pa dako admin',
    'Systems Hub': 'Wi lany dduc',
    'Clinical Systems Hub': 'Kabedo me lany yat',
    'Clinical Core': 'Core me yat',
    'Diagnostics & Labs': 'Ngolo bur ki Maabara',
    'Clinics & Systems': 'Odwac ki Lany',
    'Search System...': 'Yen lany...',
    'Active System': 'Yele ma tye kati',
    'Cache Core': 'Cencor me kodo kwo',
    'Linguistic Matrix': 'Lok leb piny',
    'Select primary interface dialect': 'Yer leb me mabor',
    'Welcome Dr.': 'Marako Musawo',
    'Workspace Status: Active': 'Tic: Tye katice',
    'Quick Diagnostics Panel': 'Ngolo bur mapi',
    'Hands-free Listening Active': 'Winjo bot lok tye katice',
    'Ask Doctorian Anything...': 'Peny Doctorian gin dduc...',
    'Active Session': 'Kawa me bur',
    'Settings': 'Ayuba',
    'Emergency SOS': 'Peke me SOS',
    'Clinical Systems Information': 'Ngec me yat dduc',
    'Doctorian AI Core': 'Cwiny Doctorian AI',
    'Optimal': 'Ber Adada',
    'Cardiac Flux': 'Cwiny ma Kodo',
    'Neural Energy': 'Teko me Kwo',
    'Resets Daily': 'Yubbe nino dduc',
    'Hydration': 'Okodo Pii',
    'Change UI Language': 'Alook leb me lany',
    'Core Operations': 'Tic ma Cal',
    "Doctors' Dashboard": 'Pany pa Musawo',
    'Medical Image Analyzer': 'Kwan me Cal me Yat',
    'Medication Adherence': 'Luboo Cor Yat',
    'Clinical Safety Disclaimer': 'Juk me Gwoko Kwo',
    'Guest Mode': 'Kit me Welo',
    'Uganda DPPA 2019': 'Cik me Uganda DPPA 2019'
  },
  'Langi': {
    'Dashboard': 'Kany me ngol',
    'Doctorian Neural Core': 'Cwiny Doctorian Lango',
    'Genomic Longevity Core': 'Kikok kor obola',
    'Medical Illustrator': 'Acogi me yat',
    'CognisHub Node': 'Otok me CognisHub',
    'Biomatic Sandbox': 'Akasanduk me Biomatic',
    'Diagnostic Lab': 'Kabedo me ngolo bur',
    'Bio-Monitor Console': 'Monitor me kwo',
    'Health Progress Trace': 'Nino kor kwo',
    'Vitality Matrix': 'Teko me kwo',
    'Bio-Pharmacy Depot': 'Karibiti me yat',
    'Connect Specialists': 'Yubu ludito yat',
    'Systems Information': 'Ngec kor lany',
    'Admin Command Matrix': 'Twero pa admin',
    'Systems Hub': 'Sistemu Hub',
    'Clinical Systems Hub': 'Kabedo me lany kwo',
    'Clinical Core': 'Yub me kwo',
    'Diagnostics & Labs': 'Ngolo bur ki Maabara',
    'Clinics & Systems': 'Otit ne Lany',
    'Search System...': 'Yen Lany...',
    'Active System': 'Lany tye katic',
    'Cache Core': 'Cencor me cache',
    'Linguistic Matrix': 'Yub leb piny',
    'Select primary interface dialect': 'Yeri leb i kene',
    'Welcome Dr.': 'Karibu Musawo',
    'Workspace Status: Active': 'Hali: Katic maber',
    'Quick Diagnostics Panel': 'Panel me ngol mapi',
    'Hands-free Listening Active': 'Okoto winjo',
    'Ask Doctorian Anything...': 'Peny Doctorian i kura...',
    'Active Session': 'Ting katic',
    'Settings': 'Apara geyo',
    'Emergency SOS': 'SOS neno mapi',
    'Clinical Systems Information': 'Ngec me yat',
    'Doctorian AI Core': 'Cwiny Doctorian Lango AI',
    'Optimal': 'Ber Maber',
    'Cardiac Flux': 'Kicor me Cwiny',
    'Neural Energy': 'Teko me Kwo',
    'Resets Daily': 'Apara nino dduc',
    'Hydration': 'Okobo Pii',
    'Change UI Language': 'Yub olulimi',
    'Core Operations': 'Tic me Cencor',
    "Doctors' Dashboard": 'Kany me Musawo'
  },
  'Iteso': {
    'Dashboard': 'Ebaandi eupaas',
    'Doctorian Neural Core': 'Omutima loka Doctorian',
    'Genomic Longevity Core': 'Ikaileta loka aijar',
    'Medical Illustrator': 'Airikot nakileta',
    'CognisHub Node': 'Node loka CognisHub',
    'Biomatic Sandbox': 'Akasaduku nako Biomatic',
    'Diagnostic Lab': 'Maabara naka akirukot',
    'Bio-Monitor Console': 'Console naka aijar',
    'Health Progress Trace': 'Aitiit aijar',
    'Vitality Matrix': 'Atorokin naka aijar',
    'Bio-Pharmacy Depot': 'Abisikin naka ekisero',
    'Connect Specialists': 'Aiidudun laka eyaat',
    'Systems Information': 'Ikisila ka asistemu',
    'Admin Command Matrix': 'Apolou ko Admin',
    'Systems Hub': 'Hub loka asistemu',
    'Clinical Systems Hub': 'Clinic loka asistemu',
    'Clinical Core': 'Akeju naka ekisero',
    'Diagnostics & Labs': 'Akiruut ka Maabara',
    'Clinics & Systems': 'Eklinikit ka eSistemu',
    'Search System...': 'Amojun asistemu...',
    'Active System': 'Asistemu naitai',
    'Cache Core': 'Acake kor',
    'Linguistic Matrix': 'Aijul olulimi',
    'Select primary interface dialect': 'Ayer olulimi loka asistemu',
    'Welcome Dr.': 'Yoga Musawo',
    'Workspace Status: Active': 'Eiitai: Elach',
    'Quick Diagnostics Panel': 'Jopo loka akirukot amapi',
    'Hands-free Listening Active': 'Aupokin aitipin',
    'Ask Doctorian Anything...': 'Ingit Doctorian ibore dada...',
    'Active Session': 'Aitai naiton',
    'Settings': 'Aituboorot',
    'Emergency SOS': 'Atoigo SOS',
    'Clinical Systems Information': 'Aituborot naka amedical',
    'Doctorian AI Core': 'Omutima loka Doctorian AI',
    'Optimal': 'Ejokona Bulingo',
    'Cardiac Flux': 'Omutima lok’Aijar',
    'Neural Energy': 'Atorokin naka Aijar',
    'Resets Daily': 'Aituboorot loka nino',
    'Hydration': 'Okunwa Akipi',
    'Change UI Language': 'Aijul olulimi',
    'Core Operations': 'Aitiit naka aijar',
    "Doctors' Dashboard": 'Ebaandi loka Musawo'
  },
  'Lusoga': {
    'Dashboard': 'Ebaandi ya Bulamu',
    'Doctorian Neural Core': 'Omutima gwa Doctorian',
    'Genomic Longevity Core': 'Ekyobukulukuku kya Bulamu',
    'Medical Illustrator': 'Asunira Eddagala',
    'CognisHub Node': 'Kitebe kya CognisHub',
    'Biomatic Sandbox': 'Akasanduko ka Biomatic',
    'Diagnostic Lab': 'Ekebezi lya Obulwaye',
    'Bio-Monitor Console': 'Ekyuma kikeba Obulamu',
    'Health Progress Trace': 'Kwonya Bulamu',
    'Vitality Matrix': 'Amaani ga Bulamu',
    'Bio-Pharmacy Depot': 'Edduuka lya Eddagala',
    'Connect Specialists': 'Yunga ku Bakugu',
    'Systems Information': 'Ebyokumanya Sistemu',
    'Admin Command Matrix': 'Obuyinza bwa Admin',
    'Systems Hub': 'Ekitongole kya Sistemu',
    'Clinical Systems Hub': 'Hub ya Bulamu',
    'Clinical Core': 'Ekitundu kya Clinical Core',
    'Diagnostics & Labs': 'Ebyokukebera ne Maabara',
    'Clinics & Systems': 'Clinica ne Sistemu',
    'Search System...': 'Noonia Sistemu...',
    'Active System': 'Sistemu Ekola',
    'Cache Core': 'Akasige',
    'Linguistic Matrix': 'Kyusa Olulimi',
    'Select primary interface dialect': 'Onda olulimi lw\'oyenda',
    'Welcome Dr.': 'Nsanyuse okukulaba Dr.',
    'Workspace Status: Active': 'Omulimo: Gukola gye',
    'Quick Diagnostics Panel': 'Kukebera kw\'amangu',
    'Hands-free Listening Active': 'Okuwulira kuli ku maanyi',
    'Ask Doctorian Anything...': 'Buuza Doctorian buli kintu...',
    'Active Session': 'Kiseera ekikola',
    'Settings': 'Entegeka',
    'Emergency SOS': 'SOS ya mangu',
    'Clinical Systems Information': 'Ebyokumanya eby\'Eddagala',
    'Doctorian AI Core': 'Omutima gwa Doctorian AI',
    'Optimal': 'Bulungi Inho',
    'Cardiac Flux': 'Okukuba kw’Omutima',
    'Neural Energy': 'Amaani g’Omubiri',
    'Resets Daily': 'Kizibwawo Bulijjo',
    'Hydration': 'Okunywa Amaazzi',
    'Change UI Language': 'Kyusa Olulimi lwa Sistemu',
    'Core Operations': 'Emirimo gy’Ekiini',
    "Doctors' Dashboard": 'Ebaandi y’Omusawo'
  },
  'Lugbara': {
    'Dashboard': 'Tanga be mve',
    'Doctorian Neural Core': 'Bari be Doctorian',
    'Genomic Longevity Core': 'Oca be kile mve',
    'Medical Illustrator': 'Acopi be adi',
    'CognisHub Node': 'Nodo be CognisHub',
    'Biomatic Sandbox': 'Kaso be Biomatic',
    'Diagnostic Lab': 'Mbaara be diagnostic',
    'Bio-Monitor Console': 'Console be okpo',
    'Health Progress Trace': 'Obipi be ada',
    'Vitality Matrix': 'Akpara okpo be',
    'Bio-Pharmacy Depot': 'Kasuro be adi',
    'Connect Specialists': 'Eje drakpi be dda',
    'Systems Information': 'Efofo be sistem',
    'Admin Command Matrix': 'Okpo be admin',
    'Systems Hub': 'Sistem central be',
    'Clinical Systems Hub': 'Klinik be sistem',
    'Clinical Core': 'Core klinik be',
    'Diagnostics & Labs': 'Uvupi ba diagnostic',
    'Clinics & Systems': 'Kliniki be sistem',
    'Search System...': 'Uvupi be sistem...',
    'Active System': 'Edo mve azini',
    'Cache Core': 'Cache be mve',
    'Linguistic Matrix': 'Asupi be ti',
    'Select primary interface dialect': 'Adre ti adipi ba',
    'Welcome Dr.': 'Ali o Musawo',
    'Workspace Status: Active': 'Ozu mve: Edo gwe',
    'Quick Diagnostics Panel': 'Mbaara be uvupi amapi',
    'Hands-free Listening Active': 'Adremve ozu be',
    'Ask Doctorian Anything...': 'Obi Doctorian dri kpi...',
    'Active Session': 'Saawa ozu be',
    'Settings': 'Erepi azini',
    'Emergency SOS': 'Dra be SOS',
    'Clinical Systems Information': 'Efofo be drakpi',
    'Doctorian AI Core': 'Bari be Doctorian AI',
    'Optimal': 'Mve Maber',
    'Cardiac Flux': 'Bari be Doctorian',
    'Neural Energy': 'Akpara okpo be',
    'Resets Daily': 'Erepi niko be',
    'Hydration': 'Unya Iyi',
    'Change UI Language': 'Asupi be ti',
    'Core Operations': 'Ozu mve core',
    "Doctors' Dashboard": 'Tanga be Musawo'
  },
  'Runyoro-Rutooro': {
    'Dashboard': 'Ebaandi y\'eMikorra',
    'Doctorian Neural Core': 'Omutima gwa Doctorian',
    'Genomic Longevity Core': 'Eby\'obusika n\'Obulamuoburaingwa',
    'Medical Illustrator': 'Oshusho y\'Eddagala',
    'CognisHub Node': 'Kitebe kya CognisHub',
    'Biomatic Sandbox': 'Akasanduku ka Biomatic',
    'Diagnostic Lab': 'Kebezi y\'Akeberro',
    'Bio-Monitor Console': 'Ekyuma kikeba Obulamu',
    'Health Progress Trace': 'Okuhondera Obulamu',
    'Vitality Matrix': 'Engarika y\'Obulamu',
    'Bio-Pharmacy Depot': 'Edduuka ly\'Eddagala',
    'Connect Specialists': 'Kwatahanisa n\'Abashaho ba Kugu',
    'Systems Information': 'Ebikwata ha Sistemu',
    'Admin Command Matrix': 'Obuyinza bwa Admin',
    'Systems Hub': 'Ekitongole kya Sistemu',
    'Clinical Systems Hub': 'Kitebe ky\'Eby\'obushaho',
    'Clinical Core': 'Ekitundu ky\'Obushaho',
    'Diagnostics & Labs': 'Kukebera ne Maabara',
    'Clinics & Systems': 'Kliniki ne Sistemu',
    'Search System...': 'Sherreza Sistemu...',
    'Active System': 'Kikora',
    'Cache Core': 'Akasige',
    'Linguistic Matrix': 'Kyusa Olulimi',
    'Select primary interface dialect': 'Onde olulimi Rwawe',
    'Welcome Dr.': 'Kasiibo Dr.',
    'Workspace Status: Active': 'Emikorra: Negyenda Gye',
    'Quick Diagnostics Panel': 'Kukebera kw\'amangu',
    'Hands-free Listening Active': 'Okuhurra kuli ku maanyi',
    'Ask Doctorian Anything...': 'Buuza Doctorian buli kintu...',
    'Active Session': 'Akapatiko Kaseera',
    'Settings': 'Entegereka oburungi',
    'Emergency SOS': 'SOS ya mangu',
    'Clinical Systems Information': 'Enfomo y\'Eddagala',
    'Doctorian AI Core': 'Omutima gwa Doctorian AI',
    'Optimal': 'Kirungi muno',
    'Cardiac Flux': 'Okukuba kw’Omutima',
    'Neural Energy': 'Amaanyi g’Omubiri',
    'Resets Daily': 'Kigarurwaho Bulijo',
    'Hydration': 'Okunywamu Amaizi',
    'Change UI Language': 'Kyusa Olulimi lwa Sistemu',
    'Core Operations': 'Emikorra y’Ekiini',
    "Doctors' Dashboard": 'Ebaandi y’Omushaho'
  },
  'Rukonjo': {
    'Dashboard': 'Ebbende y\'Emibiri',
    'Doctorian Neural Core': 'Omutima gwa Doctorian',
    'Genomic Longevity Core': 'Eriserukya ery\'Obulamu',
    'Medical Illustrator': 'Asusa lyo Eddagala',
    'CognisHub Node': 'Kitebe kya CognisHub',
    'Biomatic Sandbox': 'Akasanduku ko Biomatic',
    'Diagnostic Lab': 'Maabara y\'Erikebera',
    'Bio-Monitor Console': 'Monitor y\'Erilengera',
    'Health Progress Trace': 'Okukwama Obulamu',
    'Vitality Matrix': 'Engabi y\'Obulamu',
    'Bio-Pharmacy Depot': 'Ediru ly\'Eddagala',
    'Connect Specialists': 'Yunga n\'Abakugu b\'Obulamu',
    'Systems Information': 'Ebikwata ha Sistemu',
    'Admin Command Matrix': 'Obuyinza obwo Admin',
    'Systems Hub': 'Ekitongole kyo Sistemu',
    'Clinical Systems Hub': 'Ebbende yo Bulamu',
    'Clinical Core': 'Core yo Bulamu',
    'Diagnostics & Labs': 'Diagnostics ne Maabara',
    'Clinics & Systems': 'Amalwaliro ne Sistemu',
    'Search System...': 'Seza Sistemu...',
    'Active System': 'Ekora lyo',
    'Cache Core': 'Akasige',
    'Linguistic Matrix': 'Akatabo ko Lulimi',
    'Select primary interface dialect': 'Sombola olulimi lwu',
    'Welcome Dr.': 'Wasingya Musawo',
    'Workspace Status: Active': 'Omulimo: Ghukora',
    'Quick Diagnostics Panel': 'Kukebera kw\'omangu',
    'Hands-free Listening Active': 'Eritsipa owatsinga',
    'Ask Doctorian Anything...': 'Bulia Doctorian buli kindu...',
    'Active Session': 'Kaseera ko Molimo',
    'Settings': 'Amategheka',
    'Emergency SOS': 'SOS y\'omangu',
    'Clinical Systems Information': 'Ebikwata ha Ddagala',
    'Doctorian AI Core': 'Omutima gwa Doctorian AI',
    'Optimal': 'Ghilhe Ndolo',
    'Cardiac Flux': 'Okukuba kw’Omutima',
    'Neural Energy': 'Engabi y’Omubiri',
    'Resets Daily': 'Kigarurwaho Bulijo',
    'Hydration': 'Okunywa Amaizi',
    'Change UI Language': 'Kyusa Olulimi lwa Sistemu',
    'Core Operations': 'Emirimo gy’Ekiini',
    "Doctors' Dashboard": 'Ebbende y’Omusawo'
  },
  'Samia': {
    'Dashboard': 'Engalo y\'emilimo',
    'Doctorian Neural Core': 'Omuteyo kwa Doctorian',
    'Genomic Longevity Core': 'Ekikaibeele kya bulamu',
    'Medical Illustrator': 'Omusi sye eddagala',
    'CognisHub Node': 'Ekitebe kya CognisHub',
    'Biomatic Sandbox': 'Akasanduko ka Biomatic',
    'Diagnostic Lab': 'Ekemeero lya bulwaye',
    'Bio-Monitor Console': 'Ekyuma kyola bulamu',
    'Health Progress Trace': 'Okukuunda obulamu',
    'Vitality Matrix': 'Amakani ka bulamu',
    'Bio-Pharmacy Depot': 'Eryoolo lya eddagala',
    'Connect Specialists': 'Khunye n\'abasaho ba makhaba',
    'Systems Information': 'Amang\'ana ka sistemu',
    'Admin Command Matrix': 'Obunikhali bwa Admin',
    'Systems Hub': 'Ekitongole kya Sistemu',
    'Clinical Systems Hub': 'Hub lya bulami',
    'Clinical Core': 'Ekitundu kya Clinical Core',
    'Diagnostics & Labs': 'Diagnostics ne Maabara',
    'Clinics & Systems': 'Amalwalo ne Sistemu',
    'Search System...': 'Nyoola sistemo...',
    'Active System': 'Ekolayo amani',
    'Cache Core': 'Esige',
    'Linguistic Matrix': 'Khusa olulimi',
    'Select primary interface dialect': 'Oonjola olulimi lulala',
    'Welcome Dr.': 'Murembe Musawo',
    'Workspace Status: Active': 'Emilimo: Keekenda bulungi',
    'Quick Diagnostics Panel': 'Khukebera khw\'amangu',
    'Hands-free Listening Active': 'Kuhulira kukhulembeke',
    'Ask Doctorian Anything...': 'Reeba Doctorian buli khindu...',
    'Active Session': 'Ekaari ey\'emilimo',
    'Settings': 'Ametekero',
    'Emergency SOS': 'SOS ya mangu',
    'Clinical Systems Information': 'Amang\'ana ke eddagala',
    'Doctorian AI Core': 'Omuteyo kwa Doctorian AI',
    'Optimal': 'Mulungi muno',
    'Cardiac Flux': 'Okuteera kw’Omuteyo',
    'Neural Energy': 'Amakani g’Omubiri',
    'Resets Daily': 'Khubula buli naye',
    'Hydration': 'Khunywa Amaazi',
    'Change UI Language': 'Khusa olulimi lwa sistu',
    'Core Operations': 'Emilimo gy’ekitebe',
    "Doctors' Dashboard": 'Engalo y’Omusawo'
  },
  'Karamojong': {
    'Dashboard': 'Epeta lotic',
    'Doctorian Neural Core': 'Tau loka Doctorian',
    'Genomic Longevity Core': 'Aponit naka bulamuoburaingwa',
    'Medical Illustrator': 'Egirian loka lamedical',
    'CognisHub Node': 'Kitebe a CognisHub',
    'Biomatic Sandbox': 'Akasaduk naka Biomatic',
    'Diagnostic Lab': 'Maabara naka akirukot',
    'Bio-Monitor Console': 'Epet loting',
    'Health Progress Trace': 'Aiti loka aijar',
    'Vitality Matrix': 'Amoroki naka aijar',
    'Bio-Pharmacy Depot': 'Aropit naka ekisero',
    'Connect Specialists': 'Aiidud ko emuron',
    'Systems Information': 'Ngakiro naka asistem',
    'Admin Command Matrix': 'Apoloy ko Admin',
    'Systems Hub': 'Centr a sistem',
    'Clinical Systems Hub': 'Hub naka emedical',
    'Clinical Core': 'Katik a emedical',
    'Diagnostics & Labs': 'Akiru ka Maabara',
    'Clinics & Systems': 'Amuronit ka asistem',
    'Search System...': 'Aro asistem...',
    'Active System': 'Erai katic',
    'Cache Core': 'Ikaileta',
    'Linguistic Matrix': 'Aijul olulimi',
    'Select primary interface dialect': 'Ayer olulimi loka emedical',
    'Welcome Dr.': 'Mata Emuron',
    'Workspace Status: Active': 'Ekatica: Ejokona',
    'Quick Diagnostics Panel': 'Akir amapi',
    'Hands-free Listening Active': 'Aupoki ekito',
    'Ask Doctorian Anything...': 'Ingit Doctorian ibore dada...',
    'Active Session': 'Kaseera loka tic',
    'Settings': 'Aitelek',
    'Emergency SOS': 'SOS amapi',
    'Clinical Systems Information': 'Ebikwata ka emedical',
    'Doctorian AI Core': 'Tau loka Doctorian AI',
    'Optimal': 'Ejokona Mabor',
    'Cardiac Flux': 'Tau loka Doctorian',
    'Neural Energy': 'Amoroki naka Aijar',
    'Resets Daily': 'Aituboorot loka nino',
    'Hydration': 'Okunywa Ngakipi',
    'Change UI Language': 'Aijul olulimi',
    'Core Operations': 'Epeta lotic core',
    "Doctors' Dashboard": 'Epeta loka Emuron'
  }
};

// Background batched translation queue to translate whole-app UI cleanly with one network round-trip
const pendingTranslations = new Set<string>();
const queuedTranslationsByLang = new Map<string, Set<string>>();
let batchFlushTimer: number | null = null;

function flushQueuedTranslations() {
  batchFlushTimer = null;
  if (typeof window === 'undefined') return;
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    queuedTranslationsByLang.clear();
    return;
  }

  for (const [targetLanguage, queuedSet] of Array.from(queuedTranslationsByLang.entries())) {
    const batch = Array.from(queuedSet).slice(0, 22);
    if (batch.length === 0) {
      queuedTranslationsByLang.delete(targetLanguage);
      continue;
    }
    batch.forEach((item) => queuedSet.delete(item));
    if (queuedSet.size === 0) {
      queuedTranslationsByLang.delete(targetLanguage);
    }

    fetch('/api/public/translate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ texts: batch, targetLang: targetLanguage })
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data || !data.translations || typeof data.translations !== 'object') return;
        let cache: Record<string, Record<string, string>> = {};
        try {
          cache = JSON.parse(localStorage.getItem('local_translations_cache') || '{}');
        } catch {
          cache = {};
        }
        if (!cache[targetLanguage]) cache[targetLanguage] = {};

        let wroteAny = false;
        for (const [src, rawVal] of Object.entries(data.translations as Record<string, unknown>)) {
          if (typeof rawVal !== 'string') continue;
          const cleanedText = rawVal.trim();
          if (
            !cleanedText ||
            cleanedText === src ||
            cleanedText.includes('Clinical Synapse') ||
            cleanedText.length > 220
          ) {
            continue;
          }
          cache[targetLanguage][src] = cleanedText;
          wroteAny = true;
        }

        if (wroteAny) {
          try {
            localStorage.setItem('local_translations_cache', JSON.stringify(cache));
          } catch {
            // ignore storage quota
          }
          window.dispatchEvent(
            new CustomEvent('local_translations_updated', {
              detail: { targetLanguage, batchCount: batch.length }
            })
          );
        }
      })
      .catch(() => {
        // silent offline resilience
      })
      .finally(() => {
        window.setTimeout(() => {
          batch.forEach((item) => pendingTranslations.delete(`${targetLanguage}:::${item}`));
        }, 12000);
        if ((queuedTranslationsByLang.get(targetLanguage)?.size || 0) > 0 && batchFlushTimer === null) {
          batchFlushTimer = window.setTimeout(flushQueuedTranslations, 160);
        }
      });
  }
}

const fetchTranslationInBackground = (text: string, targetLanguage: string) => {
  if (typeof window === 'undefined') return;
  const trimmed = text.trim();
  if (!trimmed || trimmed.length < 2 || trimmed.length > 220) return;
  const cacheKey = `${targetLanguage}:::${trimmed}`;
  if (pendingTranslations.has(cacheKey)) return;
  pendingTranslations.add(cacheKey);

  let setForLang = queuedTranslationsByLang.get(targetLanguage);
  if (!setForLang) {
    setForLang = new Set<string>();
    queuedTranslationsByLang.set(targetLanguage, setForLang);
  }
  setForLang.add(trimmed);

  if (batchFlushTimer === null) {
    batchFlushTimer = window.setTimeout(flushQueuedTranslations, 90);
  }
};

const triggerMarianOfflineTranslation = (text: string, targetLanguage: string) => {
  const cacheKey = `${targetLanguage}:::${text}`;
  if (pendingTranslations.has(cacheKey)) return;
  pendingTranslations.add(cacheKey);

  runMarianInference(text, targetLanguage)
    .then(translatedText => {
      let cache: any = {};
      try {
        cache = JSON.parse(localStorage.getItem("local_translations_cache") || '{}');
      } catch (_) {}

      if (!cache[targetLanguage]) {
        cache[targetLanguage] = {};
      }
      cache[targetLanguage][text] = translatedText;
      localStorage.setItem("local_translations_cache", JSON.stringify(cache));

      // Trigger page translation traversal re-evaluation
      window.dispatchEvent(new CustomEvent("local_translations_updated", {
        detail: { text, targetLanguage, translation: translatedText }
      }));
    })
    .catch(err => {
      console.error("[MarianMT Offline Pipeline Error]", err);
    })
    .finally(() => {
      setTimeout(() => pendingTranslations.delete(cacheKey), 500); // Fast release for fluid offline translation
    });
};

const simplifiedOfflineTranslations: Record<string, Record<string, string>> = {
  'Luganda': {
    'Home Screen': 'Wwebbulaasi',
    'Talk to Doctor': 'Yogera ne Musawo',
    'Long Life Lab': 'Ebikwatagana ku Nsigo',
    'Body Pictures': 'Ebifaananyi by’Eddagala',
    'Train Doctor': 'Tendeka Musawo',
    'Health Simulator': 'Kipimo ky’Obulamu',
    'Check Illness': 'Kebera Obulwaye',
    'Heart & Pulse': 'Okukuba kw’Omutima',
    'Health History': 'Kalonda w’Obulamu',
    'Body Energy': 'Amaanyi g’Omubiri',
    'Doctor Area': 'Ebikwata ku Basawo',
    'Medicine Store': 'Ettundiro ly’Eddagala',
    'Talk to Experts': 'Yunga ku Bakugu',
    'About App': 'Ebikwata ku Pulogulaamu',
    'Admin Panel': 'Obuyinza obwa Admin',
    'Help Center': 'Okuyambibwa',
    'Privacy Vault': 'Kakebe k’Ebyama',
    'Terms & Data': 'Ebiragiro n’Ebiwandiiko'
  },
  'Swahili': {
    'Home Screen': 'Mwangaza',
    'Talk to Doctor': 'Zungumza na Daktari',
    'Long Life Lab': 'Maabara ya Maisha Marefu',
    'Body Pictures': 'Picha za Mwili',
    'Train Doctor': 'Funza Daktari',
    'Health Simulator': 'Kielelezo cha Afya',
    'Check Illness': 'Chunguza Ugonjwa',
    'Heart & Pulse': 'Moyo na Mapigo',
    'Health History': 'Historia ya Afya',
    'Body Energy': 'Nguvu ya Mwili',
    'Doctor Area': 'Eneo la Madaktari',
    'Medicine Store': 'Duka la Dawa',
    'Talk to Experts': 'Ongea na Wataalamu',
    'About App': 'Kuhusu Programu',
    'Admin Panel': 'Jopo la Utawala',
    'Help Center': 'Kituo cha Msaada',
    'Privacy Vault': 'Eneo la Faragha',
    'Terms & Data': 'Vigezo na Data'
  },
  'Spanish': {
    'Home Screen': 'Inicio',
    'Talk to Doctor': 'Hablar con Médico',
    'Long Life Lab': 'Laboratorio de Vida Larga',
    'Body Pictures': 'Imágenes del Cuerpo',
    'Train Doctor': 'Entrenar Médico',
    'Health Simulator': 'Simulador de Salud',
    'Check Illness': 'Comprobar Enfermedad',
    'Heart & Pulse': 'Corazón y Pulso',
    'Health History': 'Historial de Salud',
    'Body Energy': 'Energía del Cuerpo',
    'Doctor Area': 'Área de Médicos',
    'Medicine Store': 'Farmacia',
    'Talk to Experts': 'Hablar con Expertos',
    'About App': 'Sobre la Aplicación',
    'Admin Panel': 'Panel de Control',
    'Help Center': 'Centro de Ayuda',
    'Privacy Vault': 'Bóveda de Privacidad',
    'Terms & Data': 'Términos y Datos'
  },
  'French': {
    'Home Screen': 'Accueil',
    'Talk to Doctor': 'Parler au Docteur',
    'Long Life Lab': 'Labo Vie Longue',
    'Body Pictures': 'Images du Corps',
    'Train Doctor': 'Former le Docteur',
    'Health Simulator': 'Simulateur de Santé',
    'Check Illness': 'Vérifier la Maladie',
    'Heart & Pulse': 'Cœur et Pouls',
    'Health History': 'Historique de Santé',
    'Body Energy': 'Énergie du Corps',
    'Doctor Area': 'Espace Docteurs',
    'Medicine Store': 'Pharmacie',
    'Talk to Experts': 'Parler aux Experts',
    'About App': 'À Propos de l’App',
    'Admin Panel': 'Panneau d’Administration',
    'Help Center': 'Centre d’Aide',
    'Privacy Vault': 'Coffre de Confidentialité',
    'Terms & Data': 'Conditions et Données'
  },
  'German': {
    'Home Screen': 'Startbildschirm',
    'Talk to Doctor': 'Mit Arzt sprechen',
    'Long Life Lab': 'Labor für langes Leben',
    'Body Pictures': 'Körperbilder',
    'Train Doctor': 'Arzt ausbilden',
    'Health Simulator': 'Gesundheitssimulator',
    'Check Illness': 'Krankheit prüfen',
    'Heart & Pulse': 'Herz & Puls',
    'Health History': 'Gesundheitsverlauf',
    'Body Energy': 'Körperenergie',
    'Doctor Area': 'Arztbereich',
    'Medicine Store': 'Apotheke',
    'Talk to Experts': 'Mit Experten sprechen',
    'About App': 'Über die App',
    'Admin Panel': 'Admin-Bereich',
    'Help Center': 'Hilfe-Center',
    'Privacy Vault': 'Datenschutz-Tresor',
    'Terms & Data': 'Nutzungsbedingungen'
  },
  'Chinese': {
    'Home Screen': '主屏幕',
    'Talk to Doctor': '咨询医生',
    'Long Life Lab': '长寿实验室',
    'Body Pictures': '身体图像',
    'Train Doctor': '训练医生',
    'Health Simulator': '健康模拟器',
    'Check Illness': '检查疾病',
    'Heart & Pulse': '心脏与脉搏',
    'Health History': '健康历史',
    'Body Energy': '身体能量',
    'Doctor Area': '医生区域',
    'Medicine Store': '药房',
    'Talk to Experts': '咨询专家',
    'About App': '关于应用',
    'Admin Panel': '管理面板',
    'Help Center': '帮助中心',
    'Privacy Vault': '隐私保险库',
    'Terms & Data': '条款与数据'
  },
  'Hindi': {
    'Home Screen': 'मुख्य स्क्रीन',
    'Talk to Doctor': 'डॉक्टर से बात करें',
    'Long Life Lab': 'दीर्घायु लैब',
    'Body Pictures': 'शरीर के चित्र',
    'Train Doctor': 'डॉक्टर को सिखाएं',
    'Health Simulator': 'स्वास्थ्य सिम्युलेटर',
    'Check Illness': 'बीमारी की जाँच',
    'Heart & Pulse': 'दिल और धड़कन',
    'Health History': 'स्वास्थ्य इतिहास',
    'Body Energy': 'शरीर की ऊर्जा',
    'Doctor Area': 'डॉक्टर क्षेत्र',
    'Medicine Store': 'दवा की दुकान',
    'Talk to Experts': 'विशेषज्ञों से बात करें',
    'About App': 'ऐप के बारे में',
    'Admin Panel': 'एडमिन पैनल',
    'Help Center': 'सहायता केंद्र',
    'Privacy Vault': 'गोपनीयता तिजोरी',
    'Terms & Data': 'नियम और डेटा'
  },
  'Arabic': {
    'Home Screen': 'الشاشة الرئيسية',
    'Talk to Doctor': 'تحدث مع الطبيب',
    'Long Life Lab': 'مختبر العمر الطويل',
    'Body Pictures': 'صور الجسم',
    'Train Doctor': 'تدريب الطبيب',
    'Health Simulator': 'محاكي الصحة',
    'Check Illness': 'فحص المرض',
    'Heart & Pulse': 'القلب والنبض',
    'Health History': 'تاريخ الصحة',
    'Body Energy': 'طاقة الجسم',
    'Doctor Area': 'منطقة الأطباء',
    'Medicine Store': 'مخزن الأدوية',
    'Talk to Experts': 'تحدث مع الخبراء',
    'About App': 'حول التطبيق',
    'Admin Panel': 'لوحة التحكم',
    'Help Center': 'مركز المساعدة',
    'Privacy Vault': 'خزنة الخصوصية',
    'Terms & Data': 'الشروط والبيانات'
  },
  'Portuguese': {
    'Home Screen': 'Tela Inicial',
    'Talk to Doctor': 'Falar com Médico',
    'Long Life Lab': 'Laboratório de Longevidade',
    'Body Pictures': 'Imagens do Corpo',
    'Train Doctor': 'Treinar Médico',
    'Health Simulator': 'Simulador de Saúde',
    'Check Illness': 'Verificar Doença',
    'Heart & Pulse': 'Coração e Pulso',
    'Health History': 'Histórico de Saúde',
    'Body Energy': 'Energia do Corpo',
    'Doctor Area': 'Área Médica',
    'Medicine Store': 'Farmácia',
    'Talk to Experts': 'Falar com Especialistas',
    'About App': 'Sobre o Aplicativo',
    'Admin Panel': 'Painel Administrativo',
    'Help Center': 'Central de Ajuda',
    'Privacy Vault': 'Cofre de Privacidade',
    'Terms & Data': 'Termos e Dados'
  },
  'Runyankole-Rukiga': {
    'Home Screen': 'Ebaandi y’eMirimo',
    'Talk to Doctor': 'Gamba na Musawo',
    'Long Life Lab': 'Oburamu Obureingwa',
    'Body Pictures': 'Ebishushani by’Omubiri',
    'Train Doctor': 'Tunga Musawo',
    'Health Simulator': 'Akasanduku k’Oburamu',
    'Check Illness': 'Kebera Oburwire',
    'Heart & Pulse': 'Omutima n’Okukuba',
    'Health History': 'Ebyafaayo by’Oburamu',
    'Body Energy': 'Amaanyi g’Omubiri',
    'Doctor Area': 'Ekitundu ky’Abashaho',
    'Medicine Store': 'Eitundiro ry’Eddagala',
    'Talk to Experts': 'Gamba n’Abashaho ba Kugu',
    'About App': 'Ebikwata ha Sistemu',
    'Admin Panel': 'Obushobozi bwa Admin'
  },
  'Acholi-Luo': {
    'Home Screen': 'Pany kin mogo',
    'Talk to Doctor': 'Lok ki Musawo',
    'Long Life Lab': 'Kwan me Nying',
    'Body Pictures': 'Cal me Cogo',
    'Train Doctor': 'Pwony Musawo',
    'Health Simulator': 'Cogo me Biomatic',
    'Check Illness': 'Ngolo bur',
    'Heart & Pulse': 'Cwiny ki Cencor',
    'Health History': 'Kwo pa yat',
    'Body Energy': 'Matrix me kwo',
    'Doctor Area': 'Core me yat',
    'Medicine Store': 'Kabedo me yat',
    'Talk to Experts': 'Kub ki ludito yat',
    'About App': 'Ngec me lany',
    'Admin Panel': 'Twero pa admin'
  },
  'Langi': {
    'Home Screen': 'Kany me ngol',
    'Talk to Doctor': 'Lok i kura ne Musawo',
    'Long Life Lab': 'Kikok kor obola',
    'Body Pictures': 'Cal me obola',
    'Train Doctor': 'Pwony Musawo',
    'Health Simulator': 'Akasanduk me Biomatic',
    'Check Illness': 'Ngolo bur',
    'Heart & Pulse': 'Cwiny ki Monitor',
    'Health History': 'Nino kor kwo',
    'Body Energy': 'Teko me kwo',
    'Doctor Area': 'Yub me kwo',
    'Medicine Store': 'Karibiti me yat',
    'Talk to Experts': 'Yubu ludito yat',
    'About App': 'Ngec kor lany',
    'Admin Panel': 'Twero pa admin'
  },
  'Iteso': {
    'Home Screen': 'Ebaandi eupaas',
    'Talk to Doctor': 'Ingit Musawo',
    'Long Life Lab': 'Ikaileta loka aijar',
    'Body Pictures': 'Ebishushani loka aijar',
    'Train Doctor': 'Aitipin Musawo',
    'Health Simulator': 'Akasaduku nako Biomatic',
    'Check Illness': 'Akirukot',
    'Heart & Pulse': 'Omutima loka aijar',
    'Health History': 'Aitiit aijar',
    'Body Energy': 'Atorokin naka aijar',
    'Doctor Area': 'Clinic loka asistemu',
    'Medicine Store': 'Abisikin naka ekisero',
    'Talk to Experts': 'Aiidudun laka eyaat',
    'About App': 'Ikisila ka asistemu',
    'Admin Panel': 'Apolou ko Admin'
  },
  'Lusoga': {
    'Home Screen': 'Ebaandi ya Bulamu',
    'Talk to Doctor': 'Yogera ne Musawo',
    'Long Life Lab': 'Ekyobukulukuku kya Bulamu',
    'Body Pictures': 'Ebifaananyi bya Bulamu',
    'Train Doctor': 'Tendeka Musawo',
    'Health Simulator': 'Akasanduko ka Biomatic',
    'Check Illness': 'Ekebezi lya Obulwaye',
    'Heart & Pulse': 'Omutima gwa Doctorian',
    'Health History': 'Kwonya Bulamu',
    'Body Energy': 'Amaani ga Bulamu',
    'Doctor Area': 'Hub ya Bulamu',
    'Medicine Store': 'Edduuka lya Eddagala',
    'Talk to Experts': 'Yunga ku Bakugu',
    'About App': 'Ebyokumanya Sistemu',
    'Admin Panel': 'Obuyinza bwa Admin'
  },
  'Lugbara': {
    'Home Screen': 'Tanga be mve',
    'Talk to Doctor': 'Obi Musawo dri',
    'Long Life Lab': 'Oca be kile mve',
    'Body Pictures': 'Ebifaananyi be mve',
    'Train Doctor': 'Mbaara be diagnostic',
    'Health Simulator': 'Kaso be Biomatic',
    'Check Illness': 'Uvupi ba diagnostic',
    'Heart & Pulse': 'Bari be Doctorian',
    'Health History': 'Obipi be ada',
    'Body Energy': 'Akpara okpo be',
    'Doctor Area': 'Klinik be sistem',
    'Medicine Store': 'Kasuro be adi',
    'Talk to Experts': 'Eje drakpi be dda',
    'About App': 'Efofo be sistem',
    'Admin Panel': 'Okpo be admin'
  },
  'Runyoro-Rutooro': {
    'Home Screen': "Ebaandi y'eMikorra",
    'Talk to Doctor': 'Gamba na Musawo',
    'Long Life Lab': "Eby'obusika n'Obulamu",
    'Body Pictures': "Ebishushani by'Eddagala",
    'Train Doctor': 'Tendeka Musawo',
    'Health Simulator': 'Akasanduku ka Biomatic',
    'Check Illness': 'Kebera Oburwire',
    'Heart & Pulse': 'Omutima gwa Doctorian',
    'Health History': 'Okuhondera Obulamu',
    'Body Energy': "Engarika y'Obulamu",
    'Doctor Area': "Kitebe ky'Eby'obushaho",
    'Medicine Store': "Edduuka ly'Eddagala",
    'Talk to Experts': 'Kwatahanisa n’Abashaho',
    'About App': 'Ebikwata ha Sistemu',
    'Admin Panel': 'Obuyinza bwa Admin'
  },
  'Rukonjo': {
    'Home Screen': "Ebbende y'Emibiri",
    'Talk to Doctor': 'Bulia Musawo',
    'Long Life Lab': "Eriserukya ery'Obulamu",
    'Body Pictures': "Ebifaananyi by'Eddagala",
    'Train Doctor': 'Tendeka Musawo',
    'Health Simulator': 'Akasanduku ko Biomatic',
    'Check Illness': "Maabara y'Erikebera",
    'Heart & Pulse': 'Omutima gwa Doctorian',
    'Health History': 'Okukwama Obulamu',
    'Body Energy': "Engabi y'Obulamu",
    'Doctor Area': 'Kitebe kya CognisHub',
    'Medicine Store': "Ediru ly'Eddagala",
    'Talk to Experts': 'Yunga n’Abakugu',
    'About App': 'Ebikwata ha Sistemu',
    'Admin Panel': 'Obuyinza obwo Admin'
  },
  'Samia': {
    'Home Screen': "Engalo y'emilimo",
    'Talk to Doctor': 'Reeba Musawo',
    'Long Life Lab': 'Ekikaibeele kya bulamu',
    'Body Pictures': 'Ebifaananyi bye eddagala',
    'Train Doctor': 'Khusa Musawo',
    'Health Simulator': 'Akasanduko ka Biomatic',
    'Check Illness': 'Ekemeero lya bulwaye',
    'Heart & Pulse': 'Omuteyo kwa Doctorian',
    'Health History': 'Okukuunda obulamu',
    'Body Energy': 'Amakani ka bulamu',
    'Doctor Area': 'Hub lya bulami',
    'Medicine Store': 'Eryoolo lya eddagala',
    'Talk to Experts': 'Khunye n’abasaho',
    'About App': "Amang'ana ka sistemu",
    'Admin Panel': 'Obunikhali bwa Admin'
  },
  'Karamojong': {
    'Home Screen': 'Epeta lotic',
    'Talk to Doctor': 'Ingit Emuron',
    'Long Life Lab': 'Aponit naka bulamuoburaingwa',
    'Body Pictures': 'Ebishushani loka emedical',
    'Train Doctor': 'Aitipin Emuron',
    'Health Simulator': 'Akasaduk naka Biomatic',
    'Check Illness': 'Maabara naka akirukot',
    'Heart & Pulse': 'Tau loka Doctorian',
    'Health History': 'Aiti loka aijar',
    'Body Energy': 'Amoroki naka aijar',
    'Doctor Area': 'Hub naka emedical',
    'Medicine Store': 'Aropit naka ekisero',
    'Talk to Experts': 'Aiidud ko emuron',
    'About App': 'Ngakiro naka asistem',
    'Admin Panel': 'Apoloy ko Admin'
  },
  'Russian': {
    'Home Screen': 'Главный экран',
    'Talk to Doctor': 'Чат с врачом',
    'Long Life Lab': 'Лаборатория долголетия',
    'Body Pictures': 'Иллюстрации тела',
    'Train Doctor': 'Обучить врача',
    'Health Simulator': 'Симулятор здоровья',
    'Check Illness': 'Поиск болезней',
    'Heart & Pulse': 'Сердце и пульс',
    'Health History': 'История здоровья',
    'Body Energy': 'Энергия тела',
    'Doctor Area': 'Кабинет врача',
    'Medicine Store': 'Аптека',
    'Talk to Experts': 'Связь с экспертами',
    'About App': 'О приложении',
    'Admin Panel': 'Панель админа'
  },
  'Japanese': {
    'Home Screen': 'ホーム画面',
    'Talk to Doctor': '医師に相談',
    'Long Life Lab': '長寿研究ラボ',
    'Body Pictures': '体のイラスト',
    'Train Doctor': '医師を訓練する',
    'Health Simulator': '健康シミュレーター',
    'Check Illness': '病気を確認する',
    'Heart & Pulse': '心臓と脈拍',
    'Health History': '健康の履歴',
    'Body Energy': '体のエネルギー',
    'Doctor Area': '医師エリア',
    'Medicine Store': '薬局デポ',
    'Talk to Experts': '専門家に相談',
    'About App': 'アプリについて',
    'Admin Panel': '管理パネル'
  },
  'Korean': {
    'Home Screen': '홈 화면',
    'Talk to Doctor': '의사와 상담',
    'Long Life Lab': '장수 연구소',
    'Body Pictures': '인체 그림',
    'Train Doctor': '의사 훈련',
    'Health Simulator': '건강 시뮬레이터',
    'Check Illness': '질병 확인',
    'Heart & Pulse': '심장 및 맥박',
    'Health History': '건강 기록',
    'Body Energy': '신체 에너지',
    'Doctor Area': '의사 전용 영역',
    'Medicine Store': '약국 저장소',
    'Talk to Experts': '전문가 상담',
    'About App': '앱 정보',
    'Admin Panel': '관리자 패널'
  },
  'Italian': {
    'Home Screen': 'Schermata Home',
    'Talk to Doctor': 'Parla con il Medico',
    'Long Life Lab': 'Laboratorio Longevità',
    'Body Pictures': 'Disegni del Corpo',
    'Train Doctor': 'Addestra il Medico',
    'Health Simulator': 'Simulatore di Salute',
    'Check Illness': 'Trova Malatte',
    'Heart & Pulse': 'Cuore e Pulsazioni',
    'Health History': 'Cronologia Salute',
    'Body Energy': 'Energia del Corpo',
    'Doctor Area': 'Area Medici',
    'Medicine Store': 'Deposito Farmaci',
    'Talk to Experts': 'Parla con Esperti',
    'About App': 'Informazioni App',
    'Admin Panel': 'Pannello Amministratore'
  },
  'Turkish': {
    'Home Screen': 'Ana Ekran',
    'Talk to Doctor': 'Doktorla Konuş',
    'Long Life Lab': 'Uzun Yaşam Laboratuvarı',
    'Body Pictures': 'Vücut Resimleri',
    'Train Doctor': 'Doktoru Eğit',
    'Health Simulator': 'Sağlık Simülatörü',
    'Check Illness': 'Hastalık Kontrolü',
    'Heart & Pulse': 'Kalp ve Nabız',
    'Health History': 'Sağlık Geçmişi',
    'Body Energy': 'Vücut Enerjisi',
    'Doctor Area': 'Doktor Bölgesi',
    'Medicine Store': 'Eczane Deposu',
    'Talk to Experts': 'Uzmanlarla Konuş',
    'About App': 'Uygulama Hakkında',
    'Admin Panel': 'Yönetici Paneli'
  }
};

const SHARED_LOCALIZATIONS: Record<string, Partial<Record<LanguageCode, string>>> = {
  'Morning Ward Rounds': {
    'Luganda': 'Okulambula Abalwadde ku Makya',
    'Swahili': 'Mizunguko ya Asubuhi Wodini',
    'Runyankole-Rukiga': 'Okurambura Abarwaire omu Kasheeshe',
    'Acholi-Luo': 'Remo me Odiko ki Lutwo',
    'Langi': 'Remo me Odiko',
    'Iteso': 'Akiro nu tupuruc',
    'Lusoga': 'Okulambula ku Makya',
    'French': 'Visites Médicales du Matin',
    'Spanish': 'Rondas Médicas Matutinas',
    'Arabic': 'جولة الأجنحة الصباحية',
    'German': 'Morgendliche Visite',
    'Portuguese': 'Rondas Médicas da Manhã',
    'Hindi': 'सुबह का वार्ड राउंड',
    'Chinese': '早间查房'
  },
  'Afternoon Specialized Clinic': {
    'Luganda': 'Edwaliro ly’Akawungeezi',
    'Swahili': 'Kliniki Maalum ya Mchana',
    'Runyankole-Rukiga': 'Kliniki y’Eihangwe',
    'Acholi-Luo': 'Klinik me Otyeno',
    'Langi': 'Klinik me Otyeno',
    'French': 'Clinique Spécialisée de l’Après-Midi',
    'Spanish': 'Clínica Especializada de Tarde',
    'Arabic': 'عيادة التخصصات المسائية',
    'German': 'Nachmittagssprechstunde',
    'Portuguese': 'Clínica Especializada da Tarde',
    'Hindi': 'दोपहर का विशेष क्लिनिक',
    'Chinese': '午间专科门诊'
  },
  'Evening Clinical Handover': {
    'Luganda': 'Okuwaayo Emirimu gy’Ekiseera ky’Akawungeezi',
    'Swahili': 'Makabidhiano ya Kliniki Jioni',
    'French': 'Transmission Clinique du Soir',
    'Spanish': 'Entrega Clínica Vespertina',
    'Arabic': 'تسليم المناوبة المسائية',
    'German': 'Abendübergabe',
    'Portuguese': 'Passagem de Plantão Noturno',
    'Hindi': 'शाम का क्लिनिकल हैंडओवर',
    'Chinese': '晚间临床交班'
  },
  'Night Emergency On-Call': {
    'Luganda': 'Obujjanjabi bw’Ekiseera ky’Ekiro',
    'Swahili': 'Huduma ya Dharura Usiku',
    'French': 'Garde d’Urgence de Nuit',
    'Spanish': 'Guardia de Emergencia Nocturna',
    'Arabic': 'مناوبة الطوارئ الليلية',
    'German': 'Nachtbereitschaft Notfall',
    'Portuguese': 'Plantão de Emergência Noturno',
    'Hindi': 'रात्रि आपातकालीन ड्यूटी',
    'Chinese': '夜间急诊值班'
  },
  'Patients Registered': {
    'Luganda': 'Abalwadde Abawandiisiddwa',
    'Swahili': 'Wagonjwa Waliosajiliwa',
    'Runyankole-Rukiga': 'Abarwaire Abahwandiikirwe',
    'Acholi-Luo': 'Lutwo Ma Kicoyo',
    'Langi': 'Lutwo Me Oco',
    'Iteso': 'Idekak lu iwadikatai',
    'Lusoga': 'Abalwaire Abawandiikibwa',
    'French': 'Patients Enregistrés',
    'Spanish': 'Pacientes Registrados',
    'Arabic': 'المرضى المسجلون',
    'German': 'Registrierte Patienten',
    'Portuguese': 'Pacientes Registrados',
    'Hindi': 'पंजीकृत रोगी',
    'Chinese': '已登记患者'
  },
  'Active Clinicians': {
    'Luganda': 'Abasawo Abakola',
    'Swahili': 'Madaktari Wanaohudumu',
    'Runyankole-Rukiga': 'Abashaho Abari omu Murimo',
    'Acholi-Luo': 'Ludaktar Ma Tye Ka Tic',
    'Langi': 'Ludaktar ame Tye Itic',
    'French': 'Cliniciens Actifs',
    'Spanish': 'Médicos Activos',
    'Arabic': 'الأطباء النشطون',
    'German': 'Aktive Ärzte',
    'Portuguese': 'Médicos Ativos',
    'Hindi': 'सक्रिय चिकित्सक',
    'Chinese': '在岗医生'
  },
  'Appointments': {
    'Luganda': 'Enteekateeka z’Okusisinkana',
    'Swahili': 'Miadi ya Wagonjwa',
    'Runyankole-Rukiga': 'Obwire bw’Okurabwa',
    'Acholi-Luo': 'Cawa me Rwate',
    'Langi': 'Cawa me Rwate',
    'Iteso': 'Apakio nuka akiro',
    'Lusoga': 'Enteekateeka z’Okubona',
    'French': 'Rendez-vous',
    'Spanish': 'Citas Médicas',
    'Arabic': 'المواعيد',
    'German': 'Termine',
    'Portuguese': 'Consultas',
    'Hindi': 'अपॉइंटमेंट्स',
    'Chinese': '预约'
  },
  'Hospital Beds': {
    'Luganda': 'Ebitanda by’Eddwaliro',
    'Swahili': 'Vitanda vya Hospitali',
    'Runyankole-Rukiga': 'Ebitanda by’Eirwariro',
    'Acholi-Luo': 'Kitanda me Ot Yat',
    'Langi': 'Kitanda me Ot Yat',
    'Iteso': 'Ikitandai luka adekis',
    'Lusoga': 'Ebitanda by’Iddwaliro',
    'French': 'Lits d’Hôpital',
    'Spanish': 'Camas de Hospital',
    'Arabic': 'أسرّة المستشفى',
    'German': 'Krankenhausbetten',
    'Portuguese': 'Leitos Hospitalares',
    'Hindi': 'अस्पताल के बिस्तर',
    'Chinese': '医院病床'
  },
  'Live Health Monitoring': {
    'Luganda': 'Okukebera Obulamu mu Kiseera Kino',
    'Swahili': 'Ufuatiliaji wa Afya Moja kwa Moja',
    'Runyankole-Rukiga': 'Okurinda Amagara Ahonaaho',
    'Acholi-Luo': 'Neno Yotkom Kombedi',
    'Langi': 'Neno Yotkom Icawa Ni',
    'French': 'Surveillance Santé en Direct',
    'Spanish': 'Monitoreo de Salud en Vivo',
    'Arabic': 'المراقبة الصحية المباشرة',
    'German': 'Live-Gesundheitsüberwachung',
    'Portuguese': 'Monitoramento de Saúde ao Vivo',
    'Hindi': 'लाइव स्वास्थ्य निगरानी',
    'Chinese': '实时健康监测'
  },
  'Temperature': {
    'Luganda': 'Ebbugumu ly’Omubiri',
    'Swahili': 'Joto la Mwili',
    'Runyankole-Rukiga': 'Obukumu bw’Omubiri',
    'Acholi-Luo': 'Lyeto pa Kom',
    'French': 'Température',
    'Spanish': 'Temperatura',
    'Arabic': 'درجة الحرارة',
    'German': 'Temperatur',
    'Portuguese': 'Temperatura',
    'Hindi': 'तापमान',
    'Chinese': '体温'
  },
  'System Performance': {
    'Luganda': 'Enkola y’Ekikolwa',
    'Swahili': 'Utendaji wa Mfumo',
    'Runyankole-Rukiga': 'Emikorere ya Sistemu',
    'French': 'Performance du Système',
    'Spanish': 'Rendimiento del Sistema',
    'Arabic': 'أداء النظام',
    'German': 'Systemleistung',
    'Portuguese': 'Desempenho do Sistema',
    'Hindi': 'सिस्टम प्रदर्शन',
    'Chinese': '系统性能'
  },
  'Optimal': {
    'Luganda': 'Kirungi Nnyo',
    'Swahili': 'Bora Zaidi',
    'French': 'Optimal',
    'Spanish': 'Óptimo',
    'Arabic': 'مثالي',
    'German': 'Optimal',
    'Portuguese': 'Ótimo',
    'Hindi': 'उत्तम',
    'Chinese': '最佳'
  },
  'Registered Patients': {
    'Luganda': 'Abalwadde Abawandiisiddwa',
    'Swahili': 'Wagonjwa Waliosajiliwa',
    'French': 'Patients Enregistrés',
    'Spanish': 'Pacientes Registrados',
    'Arabic': 'المرضى المسجلون',
    'German': 'Registrierte Patienten',
    'Portuguese': 'Pacientes Registrados',
    'Hindi': 'पंजीकृत मरीज',
    'Chinese': '已登记患者'
  },
  'Lab Results Overview': {
    'Luganda': 'Okulaba Ebyava mu Labu',
    'Swahili': 'Muhtasari wa Matokeo ya Maabara',
    'French': 'Aperçu des Résultats Labo',
    'Spanish': 'Resumen de Laboratorio',
    'Arabic': 'ملخص نتائج المختبر',
    'German': 'Laborergebnisse Übersicht',
    'Portuguese': 'Resumo de Exames',
    'Hindi': 'लैब परिणाम अवलोकन',
    'Chinese': '检验结果概览'
  },
  'Appointments (Live)': {
    'Luganda': 'Okusisinkana (Live)',
    'Swahili': 'Miadi (Moja kwa Moja)',
    'French': 'Rendez-vous (Direct)',
    'Spanish': 'Citas (En Vivo)',
    'Arabic': 'المواعيد (مباشر)',
    'German': 'Termine (Live)',
    'Portuguese': 'Consultas (Ao Vivo)',
    'Hindi': 'अपॉइंटमेंट्स (लाइव)',
    'Chinese': '预约 (实时)'
  },
  'Calendar': {
    'Luganda': 'Kalenda',
    'Swahili': 'Kalenda',
    'French': 'Calendrier',
    'Spanish': 'Calendario',
    'Arabic': 'التقويم',
    'German': 'Kalender',
    'Portuguese': 'Calendário',
    'Hindi': 'कैलेंडर',
    'Chinese': '日历'
  },
  'Normal': {
    'Luganda': 'Kya Bulijjo',
    'Swahili': 'Kawaida',
    'French': 'Normal',
    'Spanish': 'Normal',
    'Arabic': 'طبيعي',
    'German': 'Normal',
    'Portuguese': 'Normal',
    'Hindi': 'सामान्य',
    'Chinese': '正常'
  },
  'New Patient': {
    'Luganda': 'Omulwadde Omuggya',
    'Swahili': 'Mgonjwa Mpya',
    'Runyankole-Rukiga': 'Omurwaire Musya',
    'Acholi-Luo': 'Latwo Manyen',
    'French': 'Nouveau Patient',
    'Spanish': 'Nuevo Paciente',
    'Arabic': 'مريض جديد',
    'German': 'Neuer Patient',
    'Portuguese': 'Novo Paciente',
    'Hindi': 'नया रोगी',
    'Chinese': '新患者'
  },
  'New Prescription': {
    'Luganda': 'Eddagala Eriggya',
    'Swahili': 'Agizo Jipya la Dawa',
    'French': 'Nouvelle Ordonnance',
    'Spanish': 'Nueva Receta',
    'Arabic': 'وصفة جديدة',
    'German': 'Neues Rezept',
    'Portuguese': 'Nova Receita',
    'Hindi': 'नया नुस्खा',
    'Chinese': '新处方'
  },
  'Book Appointment': {
    'Luganda': 'Teekateeka Okusisinkana',
    'Swahili': 'Weka Miadi',
    'French': 'Prendre Rendez-vous',
    'Spanish': 'Reservar Cita',
    'Arabic': 'حجز موعد',
    'German': 'Termin Buchen',
    'Portuguese': 'Agendar Consulta',
    'Hindi': 'अपॉइंटमेंट बुक करें',
    'Chinese': '预约挂号'
  },
  'Run Lab Test': {
    'Luganda': 'Kebera mu Labu',
    'Swahili': 'Fanya Kipimo cha Maabara',
    'French': 'Lancer un Test Labo',
    'Spanish': 'Prueba de Laboratorio',
    'Arabic': 'إجراء فحص مخبري',
    'German': 'Labortest Starten',
    'Portuguese': 'Exame Laboratorial',
    'Hindi': 'लैब टेस्ट चलाएं',
    'Chinese': '运行实验室检查'
  },
  'Start Video Call': {
    'Luganda': 'Tandika Okwogera ku Vidiyo',
    'Swahili': 'Anza Simu ya Video',
    'French': 'Appel Vidéo',
    'Spanish': 'Iniciar Videollamada',
    'Arabic': 'بدء مكالمة فيديو',
    'German': 'Videoanruf Starten',
    'Portuguese': 'Chamada de Vídeo',
    'Hindi': 'वीडियो कॉल शुरू करें',
    'Chinese': '发起视频问诊'
  },
  'View Reports': {
    'Luganda': 'Laba Lipoota',
    'Swahili': 'Tazama Ripoti',
    'French': 'Voir les Rapports',
    'Spanish': 'Ver Informes',
    'Arabic': 'عرض التقارير',
    'German': 'Berichte Ansehen',
    'Portuguese': 'Ver Relatórios',
    'Hindi': 'रिपोर्ट देखें',
    'Chinese': '查看报告'
  },
  'Multilingual Support': {
    'Luganda': 'Ennimi Nnyingi',
    'Swahili': 'Lugha Nyingi',
    'French': 'Support Multilingue',
    'Spanish': 'Soporte Multilingüe',
    'Arabic': 'دعم متعدد اللغات',
    'German': 'Mehrsprachig',
    'Portuguese': 'Suporte Multilíngue',
    'Hindi': 'बहुभाषी समर्थन',
    'Chinese': '多语言支持'
  },
  'Secure & Private': {
    'Luganda': 'Ekikuumiddwa Era kya Kyama',
    'Swahili': 'Salama na Faragha',
    'French': 'Sécurisé et Privé',
    'Spanish': 'Seguro y Privado',
    'Arabic': 'آمن وخاص',
    'German': 'Sicher & Privat',
    'Portuguese': 'Seguro e Privado',
    'Hindi': 'सुरक्षित और निजी',
    'Chinese': '安全与隐私'
  },
  'Doctorian AI Core': {
    'Luganda': 'Omusingi gwa Doctorian AI',
    'Swahili': 'Msingi wa Doctorian AI',
    'French': 'Cœur Doctorian AI',
    'Spanish': 'Núcleo Doctorian AI',
    'Arabic': 'نواة Doctorian AI',
    'German': 'Doctorian AI Kern',
    'Portuguese': 'Núcleo Doctorian AI',
    'Hindi': 'डॉकटरियन AI कोर',
    'Chinese': 'Doctorian AI 核心'
  },
  'Emergency Call 112': {
    'Luganda': 'Kuba Essimu y’Amangu 112',
    'Swahili': 'Piga Simu ya Dharura 112',
    'Runyankole-Rukiga': 'Teera Esimu y’Obujurizi 112',
    'Acholi-Luo': 'Goyo Cim me Oyot 112',
    'French': 'Appel d’Urgence 112',
    'Spanish': 'Llamada de Emergencia 112',
    'Arabic': 'اتصال طوارئ 112',
    'German': 'Notruf 112',
    'Portuguese': 'Chamada de Emergência 112',
    'Hindi': 'आपातकालीन कॉल 112',
    'Chinese': '紧急呼叫 112'
  },
  'Next Generation Features': {
    'Luganda': 'Ebintu Ebirungi eby’Omulembe',
    'Swahili': 'Vipengele vya Kizazi Kipya',
    'Runyankole-Rukiga': 'Ebyoma Ebisya by’Omulembe',
    'French': 'Fonctionnalités Nouvelle Génération',
    'Spanish': 'Funciones de Nueva Generación',
    'Arabic': 'ميزات الجيل القادم',
    'German': 'Funktionen der nächsten Generation',
    'Portuguese': 'Recursos de Nova Geração',
    'Hindi': 'अगली पीढ़ी की सुविधाएं',
    'Chinese': '下一代临床功能'
  },
  'Done vs Pending': {
    'Luganda': 'Ebikoleddwa ne Ebitannakolebwa',
    'Swahili': 'Vilivyokamilika vs Vinavyosubiri',
    'French': 'Terminé vs En attente',
    'Spanish': 'Hecho vs Pendiente',
    'Arabic': 'المنجز مقابل المعلق',
    'German': 'Erledigt vs Ausstehend',
    'Portuguese': 'Concluído vs Pendente',
    'Hindi': 'पूर्ण बनाम लंबित',
    'Chinese': '已完成与待处理'
  },
  'What Is Done vs Pending': {
    'Luganda': 'Ekikoleddwa n’Ekikyaliyo',
    'Swahili': 'Kilichofanyika vs Kisichofanyika',
    'French': 'Réalisé vs À faire',
    'Spanish': 'Qué está hecho vs pendiente',
    'Arabic': 'ما تم إنجازه مقابل المعلق',
    'German': 'Erledigt vs Offen',
    'Portuguese': 'Feito vs Pendente',
    'Hindi': 'क्या हुआ बनाम बाकी',
    'Chinese': '任务完成与待办'
  },
  'Completed': {
    'Luganda': 'Kiwedde',
    'Swahili': 'Imekamilika',
    'French': 'Terminé',
    'Spanish': 'Completado',
    'Arabic': 'مكتمل',
    'German': 'Abgeschlossen',
    'Portuguese': 'Concluído',
    'Hindi': 'पूर्ण',
    'Chinese': '已完成'
  },
  'Steps Goal': {
    'Luganda': 'Ekigendererwa ky’Ebigeere',
    'Swahili': 'Lengo la Hatua',
    'French': 'Objectif de Pas',
    'Spanish': 'Meta de Pasos',
    'Arabic': 'هدف الخطوات',
    'German': 'Schrittziel',
    'Portuguese': 'Meta de Passos',
    'Hindi': 'कदम लक्ष्य',
    'Chinese': '步数目标'
  },
  'Rx Approved': {
    'Luganda': 'Eddagala Likkiriziddwa',
    'Swahili': 'Maagizo Yameidhinishwa',
    'French': 'Ordonnances Approuvées',
    'Spanish': 'Recetas Aprobadas',
    'Arabic': 'الوصفات المعتمدة',
    'German': 'Rezepte Genehmigt',
    'Portuguese': 'Receitas Aprovadas',
    'Hindi': 'स्वीकृत नुस्खे',
    'Chinese': '处方已批'
  },
  'Done': {
    'Luganda': 'Kiwedde',
    'Swahili': 'Tayari',
    'French': 'Fait',
    'Spanish': 'Hecho',
    'Arabic': 'تم',
    'German': 'Fertig',
    'Portuguese': 'Feito',
    'Hindi': 'हो गया',
    'Chinese': '已完成'
  },
  'Not Yet': {
    'Luganda': 'Tewannaba',
    'Swahili': 'Bado',
    'French': 'Pas encore',
    'Spanish': 'Aún no',
    'Arabic': 'ليس بعد',
    'German': 'Noch nicht',
    'Portuguese': 'Ainda não',
    'Hindi': 'अभी नहीं',
    'Chinese': '未完成'
  },
  'Not logged yet': {
    'Luganda': 'Tewannakwatibwa',
    'Swahili': 'Bado haijasajiliwa',
    'French': 'Non enregistré',
    'Spanish': 'Sin registro aún',
    'Arabic': 'لم يسجل بعد',
    'German': 'Noch nicht erfasst',
    'Portuguese': 'Ainda não registrado',
    'Hindi': 'अभी तक दर्ज नहीं',
    'Chinese': '尚未记录'
  },
  'Goal Done': {
    'Luganda': 'Ekigendererwa Kiwedde',
    'Swahili': 'Lengo Limetimia',
    'French': 'Objectif Atteint',
    'Spanish': 'Meta Cumplida',
    'Arabic': 'تم تحقيق الهدف',
    'German': 'Ziel Erreicht',
    'Portuguese': 'Meta Concluída',
    'Hindi': 'लक्ष्य पूर्ण',
    'Chinese': '已达标'
  },
  'Check Symptoms': {
    'Luganda': 'Kebera Obubonero',
    'Swahili': 'Angalia Dalili',
    'French': 'Vérifier Symptômes',
    'Spanish': 'Revisar Síntomas',
    'Arabic': 'فحص الأعراض',
    'German': 'Symptome Prüfen',
    'Portuguese': 'Verificar Sintomas',
    'Hindi': 'लक्षण जांचें',
    'Chinese': '检查症状'
  },
  'Analyze Health Data': {
    'Luganda': 'Weekenneenya Eby’Obulamu',
    'Swahili': 'Chambua Data ya Afya',
    'French': 'Analyser Données Santé',
    'Spanish': 'Analizar Datos de Salud',
    'Arabic': 'تحليل البيانات الصحية',
    'German': 'Gesundheitsdaten Analysieren',
    'Portuguese': 'Analisar Dados de Saúde',
    'Hindi': 'स्वास्थ्य डेटा विश्लेषण',
    'Chinese': '分析健康数据'
  },
  'View My Records': {
    'Luganda': 'Laba Ebiwandiiko Byange',
    'Swahili': 'Tazama Rekodi Zangu',
    'French': 'Voir Mes Dossiers',
    'Spanish': 'Ver Mis Registros',
    'Arabic': 'عرض سجلاتي',
    'German': 'Meine Akten Ansehen',
    'Portuguese': 'Ver Meus Registros',
    'Hindi': 'मेरे रिकॉर्ड देखें',
    'Chinese': '查看我的档案'
  },
  'Your Data is Safe': {
    'Luganda': 'Ebikukwatako Bikuume Bulungi',
    'Swahili': 'Data Yako Iko Salama',
    'French': 'Vos Données Sont Protégées',
    'Spanish': 'Tus Datos Están Seguros',
    'Arabic': 'بياناتك في أمان',
    'German': 'Ihre Daten Sind Sicher',
    'Portuguese': 'Seus Dados Estão Seguros',
    'Hindi': 'आपका डेटा सुरक्षित है',
    'Chinese': '您的数据安全无忧'
  },
  'Learn More': {
    'Luganda': 'Manya Ebisingawo',
    'Swahili': 'Jifunze Zaidi',
    'French': 'En Savoir Plus',
    'Spanish': 'Saber Más',
    'Arabic': 'اعرف المزيد',
    'German': 'Mehr Erfahren',
    'Portuguese': 'Saiba Mais',
    'Hindi': 'अधिक जानें',
    'Chinese': '了解更多'
  },
  'Open': {
    'Luganda': 'Ggulawo',
    'Swahili': 'Fungua',
    'French': 'Ouvrir',
    'Spanish': 'Abrir',
    'Arabic': 'فتح',
    'German': 'Öffnen',
    'Portuguese': 'Abrir',
    'Hindi': 'खोलें',
    'Chinese': '打开'
  },
  'Phone City': {
    'Luganda': 'Ekibuga ky’Essimu',
    'Swahili': 'Mji wa Simu',
    'French': 'Ville Actuelle',
    'Spanish': 'Ciudad Actual',
    'Arabic': 'مدينة الهاتف',
    'German': 'Standort-Stadt',
    'Portuguese': 'Cidade Atual',
    'Hindi': 'फ़ोन शहर',
    'Chinese': '所在城市'
  },
  'Detect My Phone GPS': {
    'Luganda': 'Zuula GPS y’Essimu Yange',
    'Swahili': 'Tambua GPS ya Simu Yangu',
    'French': 'Détecter GPS Téléphone',
    'Spanish': 'Detectar GPS Móvil',
    'Arabic': 'تحديد GPS الهاتف',
    'German': 'Telefon-GPS erkennen',
    'Portuguese': 'Detectar GPS do Celular',
    'Hindi': 'फोन GPS खोजें',
    'Chinese': '检测手机 GPS'
  },
  'Photos & Directions': {
    'Luganda': 'Ebifaananyi n’Ekkubo',
    'Swahili': 'Picha na Maelekezo',
    'French': 'Photos & Itinéraire',
    'Spanish': 'Fotos y Direcciones',
    'Arabic': 'الصور والاتجاهات',
    'German': 'Fotos & Wegbeschreibung',
    'Portuguese': 'Fotos e Direções',
    'Hindi': 'तस्वीरें और दिशा-निर्देश',
    'Chinese': '医院实景与导航'
  },
  'Route Map': {
    'Luganda': 'Maapu y’Ekkubo',
    'Swahili': 'Ramani ya Njia',
    'French': 'Carte d’Itinéraire',
    'Spanish': 'Mapa de Ruta',
    'Arabic': 'خريطة المسار',
    'German': 'Routenkarte',
    'Portuguese': 'Mapa da Rota',
    'Hindi': 'मार्ग मानचित्र',
    'Chinese': '路线地图'
  },
  'GPS Live': {
    'Luganda': 'GPS Ekola',
    'Swahili': 'GPS Moja kwa Moja',
    'French': 'GPS en Direct',
    'Spanish': 'GPS en Vivo',
    'Arabic': 'GPS مباشر',
    'German': 'GPS Live',
    'Portuguese': 'GPS ao Vivo',
    'Hindi': 'GPS लाइव',
    'Chinese': '实时 GPS'
  },
  'Phone Location': {
    'Luganda': 'Ekifo ky’Essimu',
    'Swahili': 'Eneo la Simu',
    'French': 'Position du Téléphone',
    'Spanish': 'Ubicación del Teléfono',
    'Arabic': 'موقع الهاتف',
    'German': 'Telefonstandort',
    'Portuguese': 'Localização',
    'Hindi': 'फ़ोन स्थान',
    'Chinese': '手机位置'
  },
  'Hospital Locator, Photos & Direction Guide': {
    'Luganda': 'Omunoonya w’Amadwaliro, Ebifaananyi n’Ekkubo',
    'Swahili': 'Kitafuta Hospitali, Picha na Mwongozo wa Njia',
    'French': 'Localisateur d’Hôpital, Photos et Itinéraire',
    'Spanish': 'Localizador de Hospitales, Fotos y Guía',
    'Arabic': 'محدد المستشفيات والصور والاتجاهات',
    'German': 'Krankenhausfinder, Fotos & Wegweiser',
    'Portuguese': 'Localizador de Hospitais e Rotas',
    'Hindi': 'अस्पताल लोकेटर, फ़ोटो और मार्गदर्शिका',
    'Chinese': '医院定位、实景与方向引导'
  },
  'What are the symptoms of malaria?': {
    'Luganda': 'Obubonero bw’omusujja gw’ensiri bwe buluwa?',
    'Swahili': 'Dalili za malaria ni zipi?',
    'French': 'Quels sont les symptômes du paludisme ?',
    'Spanish': '¿Cuáles son los síntomas de la malaria?',
    'Arabic': 'ما هي أعراض الملاريا؟',
    'German': 'Was sind die Symptome von Malaria?',
    'Portuguese': 'Quais são os sintomas da malária?',
    'Hindi': 'मलेरिया के लक्षण क्या हैं?',
    'Chinese': '疟疾有哪些症状？'
  },
  'Malaria commonly causes:': {
    'Luganda': 'Omusujja gw’ensiri gutera okuleeta:',
    'Swahili': 'Malaria mara nyingi husababisha:',
    'French': 'Le paludisme provoque généralement :',
    'Spanish': 'La malaria suele causar:',
    'Arabic': 'تسبب الملاريا عادةً:',
    'German': 'Malaria verursacht häufig:',
    'Portuguese': 'A malária geralmente causa:',
    'Hindi': 'मलेरिया के सामान्य लक्षण:',
    'Chinese': '疟疾常见症状包括：'
  },
  'Apps • Tap to expand': {
    'Luganda': 'Ebyuma • Koona okugaziya',
    'Swahili': 'Programu • Gusa kufungua',
    'French': 'Apps • Toucher pour ouvrir',
    'Spanish': 'Apps • Toca para expandir',
    'Arabic': 'التطبيقات • اضغط للتوسيع',
    'German': 'Apps • Tippen zum Öffnen',
    'Portuguese': 'Apps • Toque para expandir',
    'Hindi': 'ऐप्स • विस्तार के लिए टैप करें',
    'Chinese': '应用 • 点击展开'
  },
  'WHO & Uganda MoH Clinical Guidelines Active': {
    'Luganda': 'Amateeka ga WHO ne Minisitule y’Ebyobulamu mu Uganda Gakola',
    'Swahili': 'Miongozo ya WHO na Wizara ya Afya Uganda Inatumika',
    'French': 'Directives Cliniques OMS & Ministère de la Santé Ouganda Actives',
    'Spanish': 'Guías Clínicas OMS y Ministerio de Salud Activas',
    'Arabic': 'إرشادات منظمة الصحة العالمية ووزارة الصحة نشطة',
    'German': 'WHO & MoH Klinische Leitlinien Aktiv',
    'Portuguese': 'Diretrizes Clínicas OMS & Ministério Ativas',
    'Hindi': 'WHO और स्वास्थ्य मंत्रालय दिशानिर्देश सक्रिय',
    'Chinese': 'WHO 与乌干达卫生部临床指南已启用'
  },
  'Clinical & Telemetry Status': {
    'Luganda': 'Embeera y’Obujjanjabi n’Ebyuma',
    'Swahili': 'Hali ya Kliniki na Telemetry',
    'French': 'Statut Clinique & Télémétrie',
    'Spanish': 'Estado Clínico y Telemetría',
    'Arabic': 'الحالة السريرية والقياس عن بعد',
    'German': 'Klinischer & Telemetrie-Status',
    'Portuguese': 'Status Clínico e Telemetria',
    'Hindi': 'क्लिनिकल और टेलीमेट्री स्थिति',
    'Chinese': '临床与遥测状态'
  },
  'AI Health Assistant': {
    'Luganda': 'Omuyambi w’Obulamu wa AI',
    'Swahili': 'Msaidizi wa Afya wa AI',
    'French': 'Assistant Santé IA',
    'Spanish': 'Asistente de Salud IA',
    'Arabic': 'مساعد الصحة بالذكاء الاصطناعي',
    'German': 'KI-Gesundheitsassistent',
    'Portuguese': 'Assistente de Saúde IA',
    'Hindi': 'AI स्वास्थ्य सहायक',
    'Chinese': 'AI 健康助手'
  },
  'Telemedicine': {
    'Luganda': 'Obujjanjabi ku Vidiyo',
    'Swahili': 'Tiba kwa Mtandao',
    'French': 'Télémédecine',
    'Spanish': 'Telemedicina',
    'Arabic': 'الطب عن بعد',
    'German': 'Telemedizin',
    'Portuguese': 'Telemedicina',
    'Hindi': 'टेलीमेडिसिन',
    'Chinese': '远程医疗'
  },
  'Image & Scan Analysis': {
    'Luganda': 'Okukebera Ebifaananyi bya X-Ray',
    'Swahili': 'Uchambuzi wa Picha na X-Ray',
    'French': 'Analyse d’Images & Scans',
    'Spanish': 'Análisis de Imágenes',
    'Arabic': 'تحليل الصور والأشعة',
    'German': 'Bild- & Scan-Analyse',
    'Portuguese': 'Análise de Imagens',
    'Hindi': 'इमेज और स्कैन विश्लेषण',
    'Chinese': '医学影像分析'
  },
  'Health Monitor': {
    'Luganda': 'Omukebera w’Obulamu',
    'Swahili': 'Kifuatiliaji cha Afya',
    'French': 'Moniteur de Santé',
    'Spanish': 'Monitor de Salud',
    'Arabic': 'مراقب الصحة',
    'German': 'Gesundheitsmonitor',
    'Portuguese': 'Monitor de Saúde',
    'Hindi': 'स्वास्थ्य मॉनिटर',
    'Chinese': '健康监测仪'
  },
  'Health Robot': {
    'Luganda': 'Roboti y’Obulamu',
    'Swahili': 'Roboti ya Afya',
    'French': 'Robot de Santé',
    'Spanish': 'Robot de Salud',
    'Arabic': 'روبوت الصحة',
    'German': 'Gesundheitsroboter',
    'Portuguese': 'Robô de Saúde',
    'Hindi': 'स्वास्थ्य रोबोट',
    'Chinese': '健康机器人'
  },
  'Prescription Manager': {
    'Luganda': 'Omuddukanya w’Eddagala',
    'Swahili': 'Meneja wa Maagizo',
    'French': 'Gestion des Ordonnances',
    'Spanish': 'Gestor de Recetas',
    'Arabic': 'إدارة الوصفات الطبية',
    'German': 'Rezeptverwaltung',
    'Portuguese': 'Gestor de Receitas',
    'Hindi': 'नुस्खा प्रबंधक',
    'Chinese': '处方管理'
  },
  'Smart Appointments': {
    'Luganda': 'Enteekateeka Ennungi',
    'Swahili': 'Miadi Mahiri',
    'French': 'Rendez-vous Intelligents',
    'Spanish': 'Citas Inteligentes',
    'Arabic': 'المواعيد الذكية',
    'German': 'Intelligente Termine',
    'Portuguese': 'Consultas Inteligentes',
    'Hindi': 'स्मार्ट अपॉइंटमेंट',
    'Chinese': '智能预约'
  },
  'Preventive Care': {
    'Luganda': 'Okwekuuma Obutalwala',
    'Swahili': 'Huduma ya Kinga',
    'French': 'Soins Préventifs',
    'Spanish': 'Cuidado Preventivo',
    'Arabic': 'الرعاية الوقائية',
    'German': 'Präventivmedizin',
    'Portuguese': 'Cuidado Preventivo',
    'Hindi': 'निवारक देखभाल',
    'Chinese': '预防保健'
  },
  "Check a patient's health": {
    'Luganda': 'Kebera obulamu bw’omulwadde',
    'Swahili': 'Angalia afya ya mgonjwa',
    'French': 'Vérifier la santé du patient',
    'Spanish': 'Revisar salud del paciente',
    'Arabic': 'فحص صحة المريض',
    'German': 'Patientengesundheit prüfen',
    'Portuguese': 'Verificar saúde do paciente',
    'Hindi': 'मरीज के स्वास्थ्य की जाँच करें',
    'Chinese': '检查患者健康状况'
  },
  'Analyze test results': {
    'Luganda': 'Kebera ebyava mu kukebera',
    'Swahili': 'Chambua majibu ya vipimo',
    'French': 'Analyser les résultats',
    'Spanish': 'Analizar resultados de pruebas',
    'Arabic': 'تحليل نتائج الفحوصات',
    'German': 'Testergebnisse analysieren',
    'Portuguese': 'Analisar resultados de exames',
    'Hindi': 'परीक्षण परिणामों का विश्लेषण करें',
    'Chinese': '分析检测结果'
  },
  'Create a prescription': {
    'Luganda': 'Wandiika eddagala',
    'Swahili': 'Andika dawa ya mgonjwa',
    'French': 'Créer une ordonnance',
    'Spanish': 'Crear una receta',
    'Arabic': 'إنشاء وصفة طبية',
    'German': 'Rezept erstellen',
    'Portuguese': 'Criar uma receita',
    'Hindi': 'नुस्खा तैयार करें',
    'Chinese': '开具处方'
  },
  'General medical advice': {
    'Luganda': 'Amagezi ku bujjanjabi obw’awamu',
    'Swahili': 'Ushauri wa jumla wa matibabu',
    'French': 'Conseils médicaux généraux',
    'Spanish': 'Consejo médico general',
    'Arabic': 'نصائح طبية عامة',
    'German': 'Allgemeiner medizinischer Rat',
    'Portuguese': 'Orientação médica geral',
    'Hindi': 'सामान्य चिकित्सा सलाह',
    'Chinese': '一般医疗建议'
  },
  'Thinking...': {
    'Luganda': 'Elowooza...',
    'Swahili': 'Inafikiri...',
    'French': 'Réflexion...',
    'Spanish': 'Pensando...',
    'Arabic': 'جارٍ التفكير...',
    'German': 'Denkt nach...',
    'Portuguese': 'Pensando...',
    'Hindi': 'सोच रहा है...',
    'Chinese': '正在思考...'
  },
  'Quick Inquiries:': {
    'Luganda': 'Ebibuuzo eby’Amangu:',
    'Swahili': 'Maswali ya Haraka:',
    'French': 'Questions rapides :',
    'Spanish': 'Consultas rápidas:',
    'Arabic': 'استفسارات سريعة:',
    'German': 'Schnellanfragen:',
    'Portuguese': 'Consultas rápidas:',
    'Hindi': 'त्वरित प्रश्न:',
    'Chinese': '快速咨询：'
  },
  'Acute Symptom Triage': {
    'Luganda': 'Okukebera Obubonero Obw’amangu',
    'Swahili': 'Uchunguzi wa Dalili za Haraka',
    'French': 'Triage des symptômes aigus',
    'Spanish': 'Triaje de síntomas agudos',
    'Arabic': 'فرز الأعراض الحادة',
    'German': 'Akute Symptom-Triage',
    'Portuguese': 'Triagem de sintomas agudos',
    'Hindi': 'तीव्र लक्षण ट्राइएज',
    'Chinese': '急性症状分诊'
  },
  'Medication & Interaction Check': {
    'Luganda': 'Okukebera Eddagala n’Enkolagana',
    'Swahili': 'Ukaguzi wa Dawa na Mwingiliano',
    'French': 'Vérification des médicaments',
    'Spanish': 'Control de medicamentos',
    'Arabic': 'فحص الأدوية والتداخلات',
    'German': 'Medikamenten- & Interaktionscheck',
    'Portuguese': 'Verificação de medicamentos',
    'Hindi': 'दवा और इंटरैक्शन जाँच',
    'Chinese': '用药与相互作用检查'
  },
  'Vitals & Telemetry Interpretation': {
    'Luganda': 'Okutaputa Obubonero bw’Obulamu',
    'Swahili': 'Tafsiri ya Ishara za Mwili',
    'French': 'Interprétation des constantes',
    'Spanish': 'Interpretación de signos vitales',
    'Arabic': 'تفسير المؤشرات الحيوية',
    'German': 'Vitalwert-Interpretation',
    'Portuguese': 'Interpretação de sinais vitais',
    'Hindi': 'वाइटल्स और टेलीमेट्री व्याख्या',
    'Chinese': '生命体征解读'
  },
  'Maternal & Pediatric Danger Signs': {
    'Luganda': 'Obubonero obw’Obulabe mu Baana n’Abakyala',
    'Swahili': 'Dalili za Hatari kwa Mama na Mtoto',
    'French': 'Signes de danger mère & enfant',
    'Spanish': 'Signos de peligro materno-infantil',
    'Arabic': 'علامات الخطر للأم والطفل',
    'German': 'Warnzeichen Mutter & Kind',
    'Portuguese': 'Sinais de perigo materno-infantil',
    'Hindi': 'मातृ एवं शिशु खतरे के संकेत',
    'Chinese': '孕产妇及儿童危险信号'
  },
  'Free': {
    'Luganda': 'Ebikalu',
    'Swahili': 'Wazi',
    'French': 'Libres',
    'Spanish': 'Libres',
    'Arabic': 'متاح',
    'German': 'Frei',
    'Portuguese': 'Livres',
    'Hindi': 'खाली',
    'Chinese': '空闲'
  },
  'Stable': {
    'Luganda': 'Mulamu',
    'Swahili': 'Imara',
    'French': 'Stable',
    'Spanish': 'Estable',
    'Arabic': 'مستقر',
    'German': 'Stabil',
    'Portuguese': 'Estável',
    'Hindi': 'स्थिर',
    'Chinese': '稳定'
  }
};

const UI_SCREEN_DICTIONARY: Partial<Record<LanguageCode, Record<string, string>>> = {
  'Luganda': {
    'Smart Healthcare. Better Life.': 'Obulamu Obulungi n’Obujjanjabi Obw’Omulembe.',
    'Revolutionizing Healthcare Through Artificial Intelligence': 'Okutumbula Obujjanjabi nga Tuyita mu Magezi Agakola (AI)',
    'Initializing Doctorian...': 'Etandika Doctorian...',
    'Enter App': 'Yingira mu App',
    'Welcome Back!': 'Tukusanyukidde Okudda!',
    'Sign in to your account': 'Yingira mu akawunti yo',
    'Email or Phone Number': 'Emeyilo oba Nnamba y’Essimu',
    'Password': 'Akasumuluzo',
    'Remember Me': 'Njijukira',
    'Forgot Password?': 'Werabidde Akasumuluzo?',
    'Log In': 'Yingira',
    'Sign In': 'Yingira',
    'Create Account': 'Kola Akawunti',
    'Sign Up': 'Wewandiise',
    'or continue with': 'oba yingirira ku',
    "Don't have an account?": 'Tolina akawunti?',
    'Continue without Account (Guest Clinical Mode)': 'Weyongerayo nga Omugenyi',
    'Patient': 'Omulwadde',
    'Doctor': 'Omusawo',
    'Admin': 'Admin',
    'Good Morning,': 'Wasuze otya,',
    'Good Afternoon,': 'Osiibye otya,',
    'Good Evening,': 'Osiibye otya,',
    'Good Night,': 'Sula bulungi,',
    'Stay healthy, stay strong!': 'Beera mulamu, beera wamaanyi!',
    'Health Overview': 'Okulaba Obulamu',
    'View Details': 'Laba Ebisingawo',
    'Heart Rate': 'Okukuba kw’Omutima',
    'Blood Pressure': 'Puleesa y’Omusaayi',
    'SpO2': 'Omukka (SpO2)',
    'Temp': 'Ebbugumu',
    'Steps Today': 'Ebigeere Leero',
    'Health Status': 'Embeera y’Obulamu',
    'Excellent': 'Kirungi Nnyo',
    'Quick Actions': 'Ebikolwa eby’Amangu',
    'See All': 'Laba Byonna',
    'AI Assistant': 'Omuyambi wa AI',
    'E-Pharmacy': 'Eddagala ku Mutimbagano',
    'Prescriptions': 'Empapula z’Eddagala',
    'Laboratory': 'Ebyuma bya Labu',
    'Home': 'Ewaka',
    'Health': 'Obulamu',
    'Apps': 'Ebyuma',
    'Records': 'Ebiwandiiko',
    'Profile': 'Ebikukwatako',
    'Close': 'Ggalawo',
    'All Modules': 'Ebitundu Byonna',
    'All Clinical Modules': 'Ebitundu by’Obujjanjabi Byonna',
    'AI Medical Assistant': 'Omuyambi w’Obujjanjabi wa AI',
    'Online': 'Ku Mutimbagano',
    'You can ask me about:': 'Osobola okumbuuza ku:',
    'Symptoms & Treatments': 'Obubonero n’Obujjanjabi',
    'Medication Information': 'Ebikwata ku Ddagala',
    'Health Tips & Advice': 'Amagezi ku Bulamu',
    'Medical Image Analysis': 'Okukebera Ebifaananyi',
    'And much more...': 'N’ebirala bingi...',
    'Type or speak...': 'Wandiika oba yogera...',
    'Type your message...': 'Wandiika obubaka bwo...',
    'My Prescriptions': 'Eddagala Lyange',
    'Medication Tracker': 'Omukebera w’Eddagala',
    'Medication Progress': 'Enkulaakulana y’Eddagala',
    'Track': 'Goberera',
    'Next Dose': 'Eddagala Eddako',
    'Refill': 'Jjuzaayo',
    'Pharmacy': 'Eddagala',
    'History': 'Ebyayita',
    'Active': 'Likola',
    'Laboratory Analyzer': 'Omukebera wa Labu',
    'Upload your test results or scan a laboratory report': 'Teekako ebyava mu kukebera oba sikaani lipoota ya labu',
    'Get AI analysis and understand your results': 'Funa okwekenneenya kwa AI otegeere ebikwata ku lipoota yo',
    'Upload Report': 'Teekako Lipoota',
    'Scan Document': 'Sikaani Ekiwandiiko',
    'Vitality Matrix': 'Ebizimbuka mu Bulamu',
    'Overview': 'Okulaba Okutwalira Awamu',
    'Trends': 'Enkyukakyuka',
    'Health Score': 'Obubonero bw’Obulamu',
    'Steps': 'Ebigeere',
    'Sleep': 'Tulo',
    'Calories': 'Kalori',
    'Health Trend (7 Days)': 'Obulamu (Ennaku 7)',
    'View All': 'Laba Byonna',
    'Doctor Dashboard': 'Ekifo ky’Omusawo',
    'General Physician': 'Omusawo Ow’awamu',
    'Call': 'Kuba Essimu',
    'Message': 'Wereza Obubaka',
    'Patient Live Logs': 'Ebiwandiiko by’Abalwadde',
    'Hospital Info': 'Ebikwata ku Ddwaliro',
    'New Patient': 'Omulwadde Omuggya',
    'Vital Signs Alert': 'Obubonero bw’Obulamu',
    'Prescription Updated': 'Eddagala Liddiddwamu',
    'Settings': 'Nteekateeka',
    'Edit Profile': 'Kyusa Ebikukwatako',
    'Account & Security': 'Akawunti n’Obukuumi',
    'Notifications': 'Obubaka Obujjukiza',
    'Language': 'Olulimi',
    'Appearance': 'Endabika',
    'Dark Mode': 'Ekizikiza',
    'Light Mode': 'Ekitangaala',
    'Offline Mode': 'Okukola Awatali Mutimbagano',
    'Connected Devices': 'Ebyuma Ebiyungiddwa',
    'About Doctorian AI': 'Ebikwata ku Doctorian AI',
    'App Settings & Tools': 'Nteekateeka ya App n’Ebyuma',
    'Search 16 clinical apps...': 'Noonya mu byuma 16...',
    'Connect Sensors': 'Yunga Ebyuma'
  },
  'Swahili': {
    'Smart Healthcare. Better Life.': 'Afya Bora ya Kisasa. Maisha Bora.',
    'Revolutionizing Healthcare Through Artificial Intelligence': 'Kuboresha Huduma za Afya Kupitia Akili Bandia',
    'Initializing Doctorian...': 'Inaanzisha Doctorian...',
    'Enter App': 'Fungua Programu',
    'Welcome Back!': 'Karibu Tena!',
    'Sign in to your account': 'Ingia kwenye akaunti yako',
    'Email or Phone Number': 'Barua pepe au Namba ya Simu',
    'Password': 'Nenosiri',
    'Remember Me': 'Nikumbuke',
    'Forgot Password?': 'Umesahau Nenosiri?',
    'Log In': 'Ingia',
    'Sign In': 'Ingia',
    'Create Account': 'Fungua Akaunti',
    'Sign Up': 'Jisajili',
    'or continue with': 'au endelea na',
    "Don't have an account?": 'Huna akaunti?',
    'Continue without Account (Guest Clinical Mode)': 'Endelea bila Akaunti (Hali ya Mgeni)',
    'Patient': 'Mgonjwa',
    'Doctor': 'Daktari',
    'Admin': 'Msimamizi',
    'Good Morning,': 'Habari za Asubuhi,',
    'Good Afternoon,': 'Habari za Mchana,',
    'Good Evening,': 'Habari za Jioni,',
    'Good Night,': 'Usiku Mwema,',
    'Stay healthy, stay strong!': 'Kaa na afya njema, kaa imara!',
    'Health Overview': 'Muhtasari wa Afya',
    'View Details': 'Tazama Maelezo',
    'Heart Rate': 'Mapigo ya Moyo',
    'Blood Pressure': 'Shinikizo la Damu',
    'SpO2': 'Oksijeni (SpO2)',
    'Temp': 'Joto',
    'Steps Today': 'Hatua Leo',
    'Health Status': 'Hali ya Afya',
    'Excellent': 'Bora Sana',
    'Quick Actions': 'Vitendo vya Haraka',
    'See All': 'Tazama Zote',
    'AI Assistant': 'Msaidizi wa AI',
    'E-Pharmacy': 'Duka la Dawa',
    'Prescriptions': 'Maagizo ya Dawa',
    'Laboratory': 'Maabara',
    'Home': 'Nyumbani',
    'Health': 'Afya',
    'Apps': 'Programu',
    'Records': 'Rekodi',
    'Profile': 'Wasifu',
    'Close': 'Funga',
    'All Modules': 'Moduli Zote',
    'All Clinical Modules': 'Moduli Zote za Kliniki',
    'AI Medical Assistant': 'Msaidizi wa Matibabu wa AI',
    'Online': 'Mtandaoni',
    'You can ask me about:': 'Unaweza kuniuliza kuhusu:',
    'Symptoms & Treatments': 'Dalili na Matibabu',
    'Medication Information': 'Taarifa za Dawa',
    'Health Tips & Advice': 'Vidokezo vya Afya na Ushauri',
    'Medical Image Analysis': 'Uchambuzi wa Picha za Matibabu',
    'And much more...': 'Na mengine mengi...',
    'Type or speak...': 'Andika au zungumza...',
    'Type your message...': 'Andika ujumbe wako...',
    'My Prescriptions': 'Maagizo Yangu',
    'Medication Tracker': 'Kifuatiliaji cha Dawa',
    'Medication Progress': 'Maendeleo ya Dawa',
    'Track': 'Fuatilia',
    'Next Dose': 'Dozi Ijayo',
    'Refill': 'Jaza Tena',
    'Pharmacy': 'Famasia',
    'History': 'Historia',
    'Active': 'Inatumika',
    'Laboratory Analyzer': 'Kichambuzi cha Maabara',
    'Upload your test results or scan a laboratory report': 'Pakia matokeo yako au changanua ripoti ya maabara',
    'Get AI analysis and understand your results': 'Pata uchambuzi wa AI na uelewe matokeo yako',
    'Upload Report': 'Pakia Ripoti',
    'Scan Document': 'Changanua Hati',
    'Vitality Matrix': 'Vipimo vya Uhai',
    'Overview': 'Muhtasari',
    'Trends': 'Mwenendo',
    'Health Score': 'Alama ya Afya',
    'Steps': 'Hatua',
    'Sleep': 'Usingizi',
    'Calories': 'Kalori',
    'Health Trend (7 Days)': 'Mwenendo wa Afya (Siku 7)',
    'View All': 'Tazama Zote',
    'Doctor Dashboard': 'Dashibodi ya Daktari',
    'General Physician': 'Daktari Mkuu',
    'Call': 'Piga Simu',
    'Message': 'Ujumbe',
    'Patient Live Logs': 'Kumbukumbu za Wagonjwa',
    'Hospital Info': 'Taarifa za Hospitali',
    'New Patient': 'Mgonjwa Mpya',
    'Vital Signs Alert': 'Tahadhari ya Dalili Muhimu',
    'Prescription Updated': 'Agizo Limesasishwa',
    'Settings': 'Mipangilio',
    'Edit Profile': 'Hariri Wasifu',
    'Account & Security': 'Akaunti na Usalama',
    'Notifications': 'Arifa',
    'Language': 'Lugha',
    'Appearance': 'Muonekano',
    'Dark Mode': 'Hali ya Giza',
    'Light Mode': 'Hali ya Mwanga',
    'Offline Mode': 'Hali ya Nje ya Mtandao',
    'Connected Devices': 'Vifaa Vilivyounganishwa',
    'About Doctorian AI': 'Kuhusu Doctorian AI',
    'App Settings & Tools': 'Mipangilio ya Programu na Zana',
    'Search 16 clinical apps...': 'Tafuta programu 16 za kliniki...',
    'Connect Sensors': 'Unganisha Vihisi'
  },
  'Runyankole-Rukiga': {
    'Welcome Back!': 'Mwaramutsya! Tugusanyukire',
    'Sign in to your account': 'Taaha omu akawunti yaawe',
    'Log In': 'Taaha',
    'Sign Up': 'Hwandikwa',
    'Good Morning,': 'Oraire gye,',
    'Good Afternoon,': 'Osiibire gye,',
    'Good Evening,': 'Osiibire gye,',
    'Good Night,': 'Raara gye,',
    'Stay healthy, stay strong!': 'Guma oine amagara marungi!',
    'Health Overview': 'Okureeba Amagara',
    'View Details': 'Reeba Ebindi',
    'Heart Rate': 'Okuteera kw’Omutima',
    'Blood Pressure': 'Puresha y’Eshagama',
    'SpO2': 'Omwika (SpO2)',
    'Temp': 'Obukumu',
    'Steps Today': 'Entambwe Erizooba',
    'Health Status': 'Embeera y’Amagara',
    'Excellent': 'Kirungi Munonga',
    'Quick Actions': 'Ebikorwa by’Ahonaaho',
    'See All': 'Reeba Byona',
    'View All': 'Reeba Byona',
    'AI Assistant': 'Omuyambi wa AI',
    'E-Pharmacy': 'Edduuka ry’Emibazi',
    'Prescriptions': 'Empapuro z’Emibazi',
    'Laboratory': 'Laboratori',
    'Home': 'Omuka',
    'Health': 'Amagara',
    'Apps': 'Ebyoma',
    'Records': 'Ebihandiiko',
    'Profile': 'Ebikukwataho',
    'Close': 'Kiinga',
    'Settings': 'Enteekateeka',
    'Language': 'Orurimi',
    'Appearance': 'Endebeka',
    'Offline Mode': 'Okukora hatariho Intaneeti',
    'Doctor Dashboard': 'Obuheereza bwa Musawo',
  },
  'Acholi-Luo': {
    'Welcome Back!': 'Wabino maber!',
    'Sign in to your account': 'Dony i akaunt ni',
    'Log In': 'Dony',
    'Sign Up': 'Coyo nyingi',
    'Good Morning,': 'Ibuto maber,',
    'Good Afternoon,': 'Itye maber,',
    'Good Evening,': 'Ibuto maber,',
    'Good Night,': 'But maber,',
    'Stay healthy, stay strong!': 'Bed ki yotkom maber!',
    'Health Overview': 'Neno Yotkom',
    'View Details': 'Nen Mukene',
    'View All': 'Nen Ducu',
    'See All': 'Nen Ducu',
    'Heart Rate': 'Goyo pa Cwiny',
    'Blood Pressure': 'Tek pa Remo',
    'SpO2': 'Yamo (SpO2)',
    'Temp': 'Lyeto',
    'Steps Today': 'Cako Tin',
    'Health Status': 'Kit Yotkom',
    'Quick Actions': 'Tic ma Oyot',
    'AI Assistant': 'Lakony me AI',
    'E-Pharmacy': 'Duka me Yat',
    'Prescriptions': 'Waraga me Yat',
    'Laboratory': 'Labu',
    'Home': 'Gang',
    'Health': 'Yotkom',
    'Apps': 'Apu',
    'Records': 'Rekod',
    'Profile': 'Ngec ni',
    'Close': 'Lor',
    'Language': 'Leb',
    'Settings': 'Ter',
  },
  'Langi': {
    'Welcome Back!': 'Ibino aber!',
    'Log In': 'Dony iye',
    'Good Morning,': 'Ibuto aber,',
    'Good Afternoon,': 'Iriyo aber,',
    'Good Evening,': 'Iriyo aber,',
    'Good Night,': 'But aber,',
    'Stay healthy, stay strong!': 'Bed kede yotkom aber!',
    'Health Overview': 'Neno Yotkom',
    'View Details': 'Nen Okene',
    'View All': 'Nen Ducu',
    'See All': 'Nen Ducu',
    'Heart Rate': 'Goyo me Cwiny',
    'Blood Pressure': 'Tek me Remo',
    'Steps Today': 'Wot Tin',
    'Quick Actions': 'Tic Oyot',
    'Home': 'Gang',
    'Health': 'Yotkom',
    'Apps': 'Apu',
    'Records': 'Rekod',
    'Profile': 'Ngec ni',
    'Close': 'Lor',
    'Language': 'Leb',
    'Settings': 'Ngec me ter',
  },
  'Iteso': {
    'Welcome Back!': 'Yoga noi!',
    'Log In': 'Loma',
    'Good Morning,': 'Ejokuna,',
    'Good Afternoon,': 'Ejokuna,',
    'Good Evening,': 'Ejokuna,',
    'Health Overview': 'Aanyanikin Angaleu',
    'Quick Actions': 'Aswam Atipet',
    'Home': 'Oreo',
    'Health': 'Angaleu',
    'Apps': 'Apus',
    'Records': 'Akiro',
    'Profile': 'Akiro kon',
    'Close': 'Golok',
    'Language': 'Angajep',
    'Settings': 'Aitengener',
  },
  'Lusoga': {
    'Welcome Back!': 'Tukusanyukidde okwirawo!',
    'Log In': 'Yingira',
    'Good Morning,': 'Wasuze otya,',
    'Good Afternoon,': 'Osiibye otya,',
    'Good Evening,': 'Osiibye otya,',
    'Stay healthy, stay strong!': 'Ba mulamu, ba wa maani!',
    'Health Overview': 'Okubona Obulamu',
    'Quick Actions': 'Ebikolwa eby’Amangu',
    'Home': 'Eka',
    'Health': 'Obulamu',
    'Apps': 'Ebyuma',
    'Records': 'Ebiwandiiko',
    'Profile': 'Ebikukwatako',
    'Close': 'Igalawo',
    'Language': 'Olulimi',
    'Settings': 'Enteekateeka',
  },
  'French': {
    'Smart Healthcare. Better Life.': 'Santé Intelligente. Vie Meilleure.',
    'Revolutionizing Healthcare Through Artificial Intelligence': 'Révolutionner les soins de santé grâce à l’IA',
    'Initializing Doctorian...': 'Initialisation de Doctorian...',
    'Enter App': 'Entrer dans l’app',
    'Welcome Back!': 'Bon Retour !',
    'Sign in to your account': 'Connectez-vous à votre compte',
    'Email or Phone Number': 'E-mail ou Numéro de Téléphone',
    'Password': 'Mot de passe',
    'Remember Me': 'Se souvenir de moi',
    'Forgot Password?': 'Mot de passe oublié ?',
    'Log In': 'Connexion',
    'Sign In': 'Connexion',
    'Create Account': 'Créer un compte',
    'Sign Up': 'S’inscrire',
    'or continue with': 'ou continuer avec',
    "Don't have an account?": 'Pas encore de compte ?',
    'Continue without Account (Guest Clinical Mode)': 'Continuer sans compte (Mode Invité)',
    'Patient': 'Patient',
    'Doctor': 'Médecin',
    'Admin': 'Admin',
    'Good Morning,': 'Bonjour,',
    'Good Afternoon,': 'Bon après-midi,',
    'Good Evening,': 'Bonsoir,',
    'Good Night,': 'Bonne nuit,',
    'Stay healthy, stay strong!': 'Restez en bonne santé, restez fort !',
    'Health Overview': 'Aperçu Santé',
    'View Details': 'Voir Détails',
    'Heart Rate': 'Fréquence Cardiaque',
    'Blood Pressure': 'Tension Artérielle',
    'SpO2': 'SpO2',
    'Temp': 'Temp',
    'Steps Today': 'Pas Aujourd’hui',
    'Health Status': 'État de Santé',
    'Excellent': 'Excellent',
    'Quick Actions': 'Actions Rapides',
    'See All': 'Tout Voir',
    'AI Assistant': 'Assistant IA',
    'E-Pharmacy': 'E-Pharmacie',
    'Prescriptions': 'Ordonnances',
    'Laboratory': 'Laboratoire',
    'Home': 'Accueil',
    'Health': 'Santé',
    'Apps': 'Apps',
    'Records': 'Dossiers',
    'Profile': 'Profil',
    'Close': 'Fermer',
    'All Modules': 'Tous les Modules',
    'All Clinical Modules': 'Tous les Modules Cliniques',
    'AI Medical Assistant': 'Assistant Médical IA',
    'Online': 'En ligne',
    'You can ask me about:': 'Vous pouvez me demander :',
    'Symptoms & Treatments': 'Symptômes et Traitements',
    'Medication Information': 'Informations Médicaments',
    'Health Tips & Advice': 'Conseils Santé',
    'Medical Image Analysis': 'Analyse d’Images Médicales',
    'And much more...': 'Et bien plus encore...',
    'Type or speak...': 'Écrivez ou parlez...',
    'Type your message...': 'Tapez votre message...',
    'My Prescriptions': 'Mes Ordonnances',
    'Medication Tracker': 'Suivi des Traitements',
    'Medication Progress': 'Progrès du Traitement',
    'Track': 'Suivre',
    'Next Dose': 'Prochaine Dose',
    'Refill': 'Renouveler',
    'Pharmacy': 'Pharmacie',
    'History': 'Historique',
    'Active': 'Actif',
    'Laboratory Analyzer': 'Analyseur de Laboratoire',
    'Upload your test results or scan a laboratory report': 'Téléversez vos résultats ou scannez un rapport de laboratoire',
    'Get AI analysis and understand your results': 'Obtenez une analyse IA de vos résultats',
    'Upload Report': 'Importer Rapport',
    'Scan Document': 'Scanner Document',
    'Vitality Matrix': 'Matrice de Vitalité',
    'Overview': 'Aperçu',
    'Trends': 'Tendances',
    'Health Score': 'Score Santé',
    'Steps': 'Pas',
    'Sleep': 'Sommeil',
    'Calories': 'Calories',
    'Health Trend (7 Days)': 'Tendance Santé (7 Jours)',
    'View All': 'Tout Voir',
    'Doctor Dashboard': 'Tableau Médecin',
    'General Physician': 'Médecin Généraliste',
    'Call': 'Appeler',
    'Message': 'Message',
    'Patient Live Logs': 'Journaux Patients en Direct',
    'Hospital Info': 'Infos Hôpital',
    'Settings': 'Paramètres',
    'Edit Profile': 'Modifier le Profil',
    'Account & Security': 'Compte et Sécurité',
    'Notifications': 'Notifications',
    'Language': 'Langue',
    'Appearance': 'Apparence',
    'Dark Mode': 'Mode Sombre',
    'Light Mode': 'Mode Clair',
    'Offline Mode': 'Mode Hors Ligne',
    'Connected Devices': 'Appareils Connectés',
    'About Doctorian AI': 'À propos de Doctorian AI',
    'App Settings & Tools': 'Paramètres et Outils',
    'Connect Sensors': 'Connecter Capteurs'
  },
  'Spanish': {
    'Smart Healthcare. Better Life.': 'Salud Inteligente. Mejor Vida.',
    'Welcome Back!': '¡Bienvenido de nuevo!',
    'Sign in to your account': 'Inicia sesión en tu cuenta',
    'Email or Phone Number': 'Correo o Teléfono',
    'Password': 'Contraseña',
    'Remember Me': 'Recordarme',
    'Forgot Password?': '¿Olvidaste tu contraseña?',
    'Log In': 'Iniciar Sesión',
    'Sign In': 'Iniciar Sesión',
    'Sign Up': 'Registrarse',
    'or continue with': 'o continúa con',
    "Don't have an account?": '¿No tienes cuenta?',
    'Good Morning,': 'Buenos días,',
    'Good Afternoon,': 'Buenas tardes,',
    'Good Evening,': 'Buenas noches,',
    'Good Night,': 'Buenas noches,',
    'Stay healthy, stay strong!': '¡Mantente saludable y fuerte!',
    'Health Overview': 'Resumen de Salud',
    'View Details': 'Ver Detalles',
    'View All': 'Ver Todo',
    'Heart Rate': 'Ritmo Cardíaco',
    'Blood Pressure': 'Presión Arterial',
    'Steps Today': 'Pasos Hoy',
    'Health Status': 'Estado de Salud',
    'Excellent': 'Excelente',
    'Quick Actions': 'Acciones Rápidas',
    'See All': 'Ver Todo',
    'AI Assistant': 'Asistente IA',
    'E-Pharmacy': 'E-Farmacia',
    'Prescriptions': 'Recetas',
    'Laboratory': 'Laboratorio',
    'Home': 'Inicio',
    'Health': 'Salud',
    'Apps': 'Apps',
    'Records': 'Registros',
    'Profile': 'Perfil',
    'Close': 'Cerrar',
    'All Modules': 'Todos los Módulos',
    'All Clinical Modules': 'Todos los Módulos Clínicos',
    'Type your message...': 'Escribe tu mensaje...',
    'Settings': 'Configuración',
    'Language': 'Idioma',
    'Appearance': 'Apariencia',
    'Dark Mode': 'Modo Oscuro',
    'Light Mode': 'Modo Claro',
    'Offline Mode': 'Modo Sin Conexión',
    'Connected Devices': 'Dispositivos Conectados',
    'About Doctorian AI': 'Acerca de Doctorian AI',
    'Doctor Dashboard': 'Panel Médico',
    'Upload Report': 'Subir Informe',
    'Scan Document': 'Escanear Documento',
    'Connect Sensors': 'Conectar Sensores'
  },
  'Arabic': {
    'Smart Healthcare. Better Life.': 'رعاية صحية ذكية. حياة أفضل.',
    'Welcome Back!': 'مرحبًا بعودتك!',
    'Sign in to your account': 'سجّل الدخول إلى حسابك',
    'Email or Phone Number': 'البريد الإلكتروني أو رقم الهاتف',
    'Password': 'كلمة المرور',
    'Remember Me': 'تذكرني',
    'Forgot Password?': 'هل نسيت كلمة المرور؟',
    'Log In': 'تسجيل الدخول',
    'Sign In': 'تسجيل الدخول',
    'Sign Up': 'إنشاء حساب',
    'or continue with': 'أو تابع باستخدام',
    "Don't have an account?": 'ليس لديك حساب؟',
    'Good Morning,': 'صباح الخير،',
    'Good Afternoon,': 'مساء الخير،',
    'Good Evening,': 'مساء الخير،',
    'Good Night,': 'تصبح على خير،',
    'Stay healthy, stay strong!': 'ابق بصحة جيدة وقويًا!',
    'Health Overview': 'نظرة عامة على الصحة',
    'View Details': 'عرض التفاصيل',
    'View All': 'عرض الكل',
    'Heart Rate': 'معدل ضربات القلب',
    'Blood Pressure': 'ضغط الدم',
    'Steps Today': 'خطوات اليوم',
    'Health Status': 'الحالة الصحية',
    'Excellent': 'ممتاز',
    'Quick Actions': 'إجراءات سريعة',
    'See All': 'عرض الكل',
    'AI Assistant': 'مساعد الذكاء الاصطناعي',
    'E-Pharmacy': 'الصيدلية الإلكترونية',
    'Prescriptions': 'الوصفات الطبية',
    'Laboratory': 'المختبر',
    'Home': 'الرئيسية',
    'Health': 'الصحة',
    'Apps': 'التطبيقات',
    'Records': 'السجلات',
    'Profile': 'الملف الشخصي',
    'Close': 'إغلاق',
    'All Modules': 'كل الوحدات',
    'All Clinical Modules': 'جميع الوحدات السريرية',
    'Type your message...': 'اكتب رسالتك...',
    'Settings': 'الإعدادات',
    'Language': 'اللغة',
    'Appearance': 'المظهر',
    'Dark Mode': 'الوضع الداكن',
    'Light Mode': 'الوضع الفاتح',
    'Offline Mode': 'وضع عدم الاتصال',
    'Connected Devices': 'الأجهزة المتصلة',
    'About Doctorian AI': 'حول Doctorian AI',
    'Doctor Dashboard': 'لوحة الطبيب',
    'Upload Report': 'رفع التقرير',
    'Scan Document': 'مسح المستند',
    'Connect Sensors': 'توصيل المستشعرات'
  },
  'German': {
    'Welcome Back!': 'Willkommen zurück!',
    'Log In': 'Anmelden',
    'Good Morning,': 'Guten Morgen,',
    'Good Afternoon,': 'Guten Tag,',
    'Good Evening,': 'Guten Abend,',
    'Good Night,': 'Gute Nacht,',
    'Stay healthy, stay strong!': 'Bleiben Sie gesund und stark!',
    'Health Overview': 'Gesundheitsübersicht',
    'View Details': 'Details anzeigen',
    'View All': 'Alle ansehen',
    'See All': 'Alle ansehen',
    'Heart Rate': 'Herzfrequenz',
    'Blood Pressure': 'Blutdruck',
    'Steps Today': 'Schritte Heute',
    'AI Assistant': 'KI-Assistent',
    'E-Pharmacy': 'E-Apotheke',
    'Prescriptions': 'Rezepte',
    'Laboratory': 'Labor',
    'Quick Actions': 'Schnellaktionen',
    'Home': 'Start',
    'Health': 'Gesundheit',
    'Apps': 'Apps',
    'Records': 'Akten',
    'Profile': 'Profil',
    'Close': 'Schließen',
    'Language': 'Sprache',
    'Settings': 'Einstellungen',
    'Offline Mode': 'Offline-Modus',
  },
  'Portuguese': {
    'Welcome Back!': 'Bem-vindo de volta!',
    'Log In': 'Entrar',
    'Good Morning,': 'Bom dia,',
    'Good Afternoon,': 'Boa tarde,',
    'Good Evening,': 'Boa noite,',
    'Good Night,': 'Boa noite,',
    'Stay healthy, stay strong!': 'Mantenha-se saudável e forte!',
    'Health Overview': 'Visão Geral de Saúde',
    'View Details': 'Ver Detalhes',
    'View All': 'Ver Tudo',
    'See All': 'Ver Tudo',
    'Heart Rate': 'Frequência Cardíaca',
    'Blood Pressure': 'Pressão Arterial',
    'Steps Today': 'Passos Hoje',
    'AI Assistant': 'Assistente IA',
    'E-Pharmacy': 'E-Farmácia',
    'Prescriptions': 'Receitas',
    'Laboratory': 'Laboratório',
    'Quick Actions': 'Ações Rápidas',
    'Home': 'Início',
    'Health': 'Saúde',
    'Apps': 'Apps',
    'Records': 'Registros',
    'Profile': 'Perfil',
    'Close': 'Fechar',
    'Language': 'Idioma',
    'Settings': 'Configurações',
    'Offline Mode': 'Modo Offline',
  },
  'Hindi': {
    'Welcome Back!': 'वापसी पर स्वागत है!',
    'Log In': 'लॉग इन करें',
    'Good Morning,': 'सुप्रभात,',
    'Good Afternoon,': 'नमस्कार,',
    'Good Evening,': 'शुभ संध्या,',
    'Good Night,': 'शुभ रात्रि,',
    'Stay healthy, stay strong!': 'स्वस्थ रहें, मजबूत रहें!',
    'Health Overview': 'स्वास्थ्य अवलोकन',
    'View Details': 'विवरण देखें',
    'View All': 'सभी देखें',
    'See All': 'सभी देखें',
    'Heart Rate': 'हृदय गति',
    'Blood Pressure': 'रक्तचाप',
    'Steps Today': 'आज के कदम',
    'AI Assistant': 'AI सहायक',
    'E-Pharmacy': 'ई-फार्मेसी',
    'Prescriptions': 'नुस्खे',
    'Laboratory': 'प्रयोगशाला',
    'Quick Actions': 'त्वरित कार्य',
    'Home': 'होम',
    'Health': 'स्वास्थ्य',
    'Apps': 'ऐप्स',
    'Records': 'रिकॉर्ड',
    'Profile': 'प्रोफ़ाइल',
    'Close': 'बंद करें',
    'Language': 'भाषा',
    'Settings': 'सेटिंग्स',
    'Offline Mode': 'ऑफ़लाइन मोड',
  },
  'Chinese': {
    'Welcome Back!': '欢迎回来！',
    'Log In': '登录',
    'Good Morning,': '早上好，',
    'Good Afternoon,': '下午好，',
    'Good Evening,': '晚上好，',
    'Good Night,': '晚安，',
    'Stay healthy, stay strong!': '保持健康，保持活力！',
    'Health Overview': '健康概览',
    'View Details': '查看详情',
    'View All': '查看全部',
    'See All': '查看全部',
    'Heart Rate': '心率',
    'Blood Pressure': '血压',
    'Steps Today': '今日步数',
    'AI Assistant': 'AI 助手',
    'E-Pharmacy': '在线药房',
    'Prescriptions': '电子处方',
    'Laboratory': '医学检验',
    'Quick Actions': '快捷操作',
    'Home': '首页',
    'Health': '健康',
    'Apps': '应用',
    'Records': '档案',
    'Profile': '我的',
    'Close': '关闭',
    'Language': '语言',
    'Settings': '设置',
    'Offline Mode': '离线模式',
  },
};

// Merge SHARED_LOCALIZATIONS into UI_SCREEN_DICTIONARY so every language inherits shared clinical translations cleanly
for (const [phrase, langMap] of Object.entries(SHARED_LOCALIZATIONS)) {
  for (const [langCode, translated] of Object.entries(langMap) as Array<[LanguageCode, string]>) {
    if (!UI_SCREEN_DICTIONARY[langCode]) {
      UI_SCREEN_DICTIONARY[langCode] = {};
    }
    if (translated && !(phrase in UI_SCREEN_DICTIONARY[langCode]!)) {
      UI_SCREEN_DICTIONARY[langCode]![phrase] = translated;
    }
  }
}

/**
 * Synchronous multi-language lexicon (phrases + UI nouns/verbs) across all 12 Ugandan languages
 * and global languages so every header, card, modal, placeholder, button, and sidebar item translates
 * instantly on first pass without leaving half of the UI in English.
 */
const UNIVERSAL_PHRASE_GLOSSARY: Partial<Record<LanguageCode, Record<string, string>>> = {
  'Luganda': {
    'medbot': 'Medbot (Musawo AI)',
    'care ai': 'Medbot (Musawo AI)',
    'menu': 'Menyu',
    'home': 'Ewaka',
    'sms hub': 'Obubaka bwa SMS',
    'profile': 'Ebikukwatako',
    'install app': 'Teekako App',
    'download app': 'Wanula App',
    'download': 'Wanula',
    'install': 'Teekako',
    'offline': 'Awatali Mutimbagano',
    'online': 'Ku Mutimbagano',
    'live telemetry': 'Ebipimo by’Obulamu',
    'live health': 'Obulamu mu Kiseera Kino',
    'quick actions': 'Ebikolwa eby’Amangu',
    'quick': 'Amangu',
    'clinical lab': 'Labu y’Obujjanjabi',
    'voice command': 'Ekiragiro ky’Eddoboozi',
    'voice': 'Eddoboozi',
    'search': 'Noonya',
    'filter clinical apps': 'Noonya mu byuma by’obujjanjabi',
    'call/sms': 'Kuba / SMS',
    'call & sms': 'Kuba & SMS',
    '1gb vault': 'Kakebe ka 1GB',
    'detailed list': 'Olukalala Olujjuvu',
    'compact grid': 'Obubokisi Obutono',
    'sign in': 'Yingira',
    'sign out': 'Fuluma',
    'log out': 'Fuluma',
    'dark': 'Ekizikiza',
    'light': 'Ekitangaala',
    'save': 'Tereka',
    'cancel': 'Sazaamu',
    'send': 'Wereza',
    'back': 'Ddayo',
    'next': 'Ekiddako',
    'previous': 'Ekiyise',
    'close': 'Ggalawo',
    'submit': 'Wereza',
    'update': 'Ddabiriza',
    'delete': 'Gyawo',
    'edit': 'Kyusa',
    'add': 'Gattako',
    'view': 'Laba',
    'open': 'Ggulawo',
    'ready': 'Kiwedde',
    'active': 'Kikola',
    'pending': 'Kirindiridde',
    'connected': 'Kiyungiddwa',
    'disconnected': 'Tekiyungiddwa',
    'connect': 'Yunga',
    'symptoms': 'Obubonero',
    'symptom triage': 'Okukebera Obubonero',
    'triage': 'Okukebera',
    'prescriptions': 'Empapula z’Eddagala',
    'prescription': 'Eddagala',
    'e-pharmacy': 'Eddagala ku Mutimbagano',
    'pharmacy': 'Eddagala',
    'appointments': 'Okusisinkana',
    'appointment': 'Okusisinkana',
    'medical records': 'Ebiwandiiko by’Obujjanjabi',
    'records': 'Ebiwandiiko',
    'vitals': 'Ebipimo by’Obulamu',
    'vitality matrix': 'Ebipimo by’Amaanyi',
    'bio-telemetry': 'Ebipimo by’Omubiri',
    'ambient scribe': 'Omuwandiisi w’Eddoboozi',
    'lab analyser': 'Omukebera wa Labu',
    'genomic timeline': 'Olukalala lw’Obulamu',
    'neural lab': 'Labu y’Obwongo',
    'hospital admin': 'Obufuzi bw’Eddwaliro',
    'smart watch': 'Essaawa y’Omulembe',
    'plans & billing': 'Enteekateeka n’Okusasula',
    'app installers': 'Ebyuma Ebiwanula App',
    'account': 'Akawunti',
    'notifications': 'Obubaka Obujjukiza',
    'emergency': 'Amangu Ddala',
    'video call': 'Okwogera ku Vidiyo',
    'voice call': 'Essimu y’Eddoboozi',
    'end call': 'Ggalawo Essimu',
    'captions': 'Ebigambo',
    'dialogue': 'Okwogerezeganya',
    'vitals & rx': 'Ebipimo n’Eddagala',
    'peer & log': 'Abasawo n’Ebiwandiiko',
    'mic on': 'Akazindaalo Kaggule',
    'mic off': 'Akazindaalo Kaggale',
    'camera': 'Kkamera',
    'cam off': 'Kkamera Nzigale',
    'share': 'Gaba',
    'consultation feed': 'Vidiyo y’Omusawo',
    'cardiac echo': 'Ekifaananyi ky’Omutima',
    'care guide': 'Endagiriro y’Obujjanjabi',
    'play': 'Zannya',
    'pause': 'Yimiriza',
    'doctor': 'Omusawo',
    'doctors': 'Abasawo',
    'patient': 'Omulwadde',
    'patients': 'Abalwadde',
    'hospital': 'Eddwaliro',
    'clinic': 'Kliniki',
    'health': 'Obulamu',
    'medication': 'Eddagala',
    'medicine': 'Eddagala',
    'fever': 'Omusujja',
    'pain': 'Obulumi',
    'blood': 'Omusaayi',
    'heart': 'Omutima',
    'oxygen': 'Omukka (Oxygen)',
    'temperature': 'Ebbugumu',
    'today': 'Leero',
    'status': 'Embeera',
    'settings': 'Nteekateeka',
    'storage': 'Etterekero',
    'welcome': 'Tukusanyukidde',
    'loading': 'Kigenda...',
    'new consultation': 'Okwebuuza Okupya',
    'type your message': 'Wandiika obubaka bwo',
    'ask medbot anything': 'Buuza Medbot Kyonna Ky’Oyagala',
    'log in': 'Yingira',
    'register': 'Wewandiise',
    'create account': 'Ggulawo Akawunti',
    'sign up': 'Wewandiise',
    'admin': 'Admin',
    'password': 'Ekigambo ky’Ekyama',
    'confirm password': 'Kakasa Ekigambo ky’Ekyama',
    'full name': 'Amannya Go Gonna',
    'phone number': 'Namba y’Essimu',
    'email or phone number': 'Email oba Namba y’Essimu',
    'remember me': 'Nzijukira',
    'forgot password?': 'Weerabidde Ekigambo ky’Ekyama?',
    'continue without account (guest clinical mode)': 'Weyongereyo awatali Akawunti (Omugenyi)',
    'voice cmd': 'Eddoboozi',
    'telemetry': 'Ebipimo',
    'optical scan': 'Okukebera n’Amaaso'
  },
  'Swahili': {
    'medbot': 'Medbot (Daktari AI)',
    'care ai': 'Medbot (Daktari AI)',
    'menu': 'Menyu',
    'home': 'Nyumbani',
    'sms hub': 'Kituo cha SMS',
    'profile': 'Wasifu',
    'install app': 'Sakinisha Programu',
    'download app': 'Pakua Programu',
    'download': 'Pakua',
    'install': 'Sakinisha',
    'offline': 'Nje ya Mtandao',
    'online': 'Mtandaoni',
    'live telemetry': 'Vipimo vya Moja kwa Moja',
    'live health': 'Afya Moja kwa Moja',
    'quick actions': 'Vitendo vya Haraka',
    'quick': 'Haraka',
    'clinical lab': 'Maabara ya Kliniki',
    'voice command': 'Amri ya Sauti',
    'voice': 'Sauti',
    'search': 'Tafuta',
    'filter clinical apps': 'Chuja programu za kliniki',
    'call/sms': 'Piga / SMS',
    'call & sms': 'Piga & SMS',
    '1gb vault': 'Hifadhi ya 1GB',
    'detailed list': 'Orodha ya Kina',
    'compact grid': 'Gridi Fupi',
    'sign in': 'Ingia',
    'sign out': 'Ondoka',
    'log out': 'Ondoka',
    'dark': 'Giza',
    'light': 'Mwanga',
    'save': 'Hifadhi',
    'cancel': 'Ghairi',
    'send': 'Tuma',
    'back': 'Rudi',
    'next': 'Inayofuata',
    'previous': 'Iliyopita',
    'close': 'Funga',
    'submit': 'Wasilisha',
    'update': 'Sasisha',
    'delete': 'Futa',
    'edit': 'Hariri',
    'add': 'Ongeza',
    'view': 'Tazama',
    'open': 'Fungua',
    'ready': 'Tayari',
    'active': 'Inatumika',
    'pending': 'Inasubiri',
    'connected': 'Imeunganishwa',
    'disconnected': 'Imekatwa',
    'connect': 'Unganisha',
    'symptoms': 'Dalili',
    'symptom triage': 'Uchunguzi wa Dalili',
    'triage': 'Uchambuzi',
    'prescriptions': 'Maagizo ya Dawa',
    'prescription': 'Dawa Iliyoandikwa',
    'e-pharmacy': 'Duka la Dawa',
    'pharmacy': 'Famasia',
    'appointments': 'Miadi',
    'appointment': 'Miadi',
    'medical records': 'Rekodi za Matibabu',
    'records': 'Rekodi',
    'vitals': 'Vipimo Muhimu',
    'vitality matrix': 'Vipimo vya Uhai',
    'bio-telemetry': 'Vipimo vya Mwili',
    'ambient scribe': 'Mwandishi wa Sauti',
    'lab analyser': 'Kichambuzi cha Maabara',
    'genomic timeline': 'Historia ya Afya',
    'neural lab': 'Maabara ya Akili',
    'hospital admin': 'Utawala wa Hospitali',
    'smart watch': 'Saa Janja',
    'plans & billing': 'Mipango na Malipo',
    'app installers': 'Visakinishi vya Programu',
    'account': 'Akaunti',
    'notifications': 'Arifa',
    'emergency': 'Dharura',
    'video call': 'Simu ya Video',
    'voice call': 'Simu ya Sauti',
    'end call': 'Kata Simu',
    'captions': 'Manukuu',
    'dialogue': 'Mazungumzo',
    'vitals & rx': 'Vipimo na Dawa',
    'peer & log': 'Madaktari na Kumbukumbu',
    'mic on': 'Maikrofoni Imewashwa',
    'mic off': 'Maikrofoni Imezimwa',
    'camera': 'Kamera',
    'cam off': 'Kamera Imezimwa',
    'share': 'Shiriki',
    'consultation feed': 'Video ya Daktari',
    'cardiac echo': 'Picha ya Moyo',
    'care guide': 'Mwongozo wa Huduma',
    'play': 'Cheza',
    'pause': 'Simamisha',
    'doctor': 'Daktari',
    'doctors': 'Madaktari',
    'patient': 'Mgonjwa',
    'patients': 'Wagonjwa',
    'hospital': 'Hospitali',
    'clinic': 'Kliniki',
    'health': 'Afya',
    'medication': 'Dawa',
    'medicine': 'Dawa',
    'fever': 'Homa',
    'pain': 'Maumivu',
    'blood': 'Damu',
    'heart': 'Moyo',
    'oxygen': 'Oksijeni',
    'temperature': 'Joto',
    'today': 'Leo',
    'status': 'Hali',
    'settings': 'Mipangilio',
    'storage': 'Hifadhi',
    'welcome': 'Karibu',
    'loading': 'Inapakia...',
    'new consultation': 'Ushauri Mpya',
    'type your message': 'Andika ujumbe wako',
    'ask medbot anything': 'Uliza Medbot Chochote',
    'log in': 'Ingia',
    'register': 'Jisajili',
    'create account': 'Fungua Akaunti',
    'sign up': 'Jisajili',
    'admin': 'Msimamizi',
    'password': 'Nenosiri',
    'confirm password': 'Thibitisha Nenosiri',
    'full name': 'Jina Kamili',
    'phone number': 'Namba ya Simu',
    'email or phone number': 'Barua pepe au Simu',
    'remember me': 'Nikumbuke',
    'forgot password?': 'Umesahau Nenosiri?',
    'continue without account (guest clinical mode)': 'Endelea bila Akaunti (Hali ya Mgeni)',
    'voice cmd': 'Amri ya Sauti',
    'telemetry': 'Vipimo',
    'optical scan': 'Uchunguzi wa Macho'
  },
  'Runyankole-Rukiga': {
    'medbot': 'Medbot (Omushaho AI)',
    'care ai': 'Medbot (Omushaho AI)',
    'menu': 'Menyu',
    'home': 'Omuka',
    'sms hub': 'Obuhereza bwa SMS',
    'profile': 'Ebikukwataho',
    'install app': 'Taaha App',
    'download app': 'Iha App',
    'download': 'Iha',
    'install': 'Taaha',
    'offline': 'Hatariho Intaneeti',
    'online': 'Ha Mutimbagano',
    'live telemetry': 'Ebipimo by’Amagara',
    'quick actions': 'Ebikorwa by’Ahonaaho',
    'clinical lab': 'Laboratori',
    'voice command': 'Ekiragiro ky’Eiraka',
    'search': 'Sherura',
    'call/sms': 'Teera / SMS',
    '1gb vault': 'Ebiibo bya 1GB',
    'detailed list': 'Olukalala Rwijwire',
    'compact grid': 'Obubokisi Bukye',
    'sign in': 'Taaha',
    'sign out': 'Shohoka',
    'dark': 'Omwirima',
    'light': 'Ekyererezi',
    'save': 'Biika',
    'cancel': 'Reka',
    'send': 'Tuma',
    'back': 'Garuka',
    'next': 'Ekindi',
    'close': 'Kiinga',
    'symptoms': 'Obubonero',
    'symptom triage': 'Okukebera Obubonero',
    'prescriptions': 'Empapuro z’Emibazi',
    'e-pharmacy': 'Edduuka ry’Emibazi',
    'appointments': 'Obwire bw’Okurabwa',
    'medical records': 'Ebihandiiko by’Obujanjabi',
    'vitals': 'Ebipimo by’Omubiri',
    'emergency': 'Obujurizi bw’Ahonaaho',
    'video call': 'Esimu ya Vidiyo',
    'voice call': 'Esimu y’Eiraka',
    'end call': 'Kiinga Esimu',
    'captions': 'Ebigambo',
    'doctor': 'Omushaho',
    'doctors': 'Abashaho',
    'patient': 'Omurwaire',
    'patients': 'Abarwaire',
    'hospital': 'Eirwariro',
    'health': 'Amagara',
    'medication': 'Omubazi',
    'fever': 'Omushwija',
    'blood': 'Eshagama',
    'heart': 'Omutima',
    'today': 'Erizooba',
    'settings': 'Enteekateeka',
    'welcome': 'Tukusanyukire'
  },
  'Acholi-Luo': {
    'medbot': 'Medbot (Daktari AI)',
    'care ai': 'Medbot (Daktari AI)',
    'menu': 'Menyu',
    'home': 'Gang',
    'sms hub': 'Kabedo me SMS',
    'profile': 'Ngec ni',
    'install app': 'Ket App',
    'download app': 'Gam App',
    'download': 'Gam',
    'install': 'Ket',
    'offline': 'Intanet Peke',
    'online': 'Intanet Tye',
    'live telemetry': 'Pimo Yotkom',
    'quick actions': 'Tic ma Oyot',
    'clinical lab': 'Labu me Yat',
    'voice command': 'Cik me Dwan',
    'search': 'Yeny',
    'call/sms': 'Goy Cim / SMS',
    '1gb vault': 'Kabedo 1GB',
    'sign in': 'Dony',
    'sign out': 'Kat Woko',
    'dark': 'Col',
    'light': 'Ler',
    'save': 'Gwok',
    'cancel': 'Juki',
    'send': 'Cwal',
    'back': 'Dok Cen',
    'next': 'Manyen',
    'close': 'Lor',
    'symptoms': 'Lanyut me Two',
    'symptom triage': 'Ngolo Lanyut me Two',
    'prescriptions': 'Waraga me Yat',
    'e-pharmacy': 'Duka me Yat',
    'appointments': 'Cawa me Rwate',
    'medical records': 'Rekod me Yat',
    'vitals': 'Pimo Kom',
    'emergency': 'Peko ma Oyot',
    'video call': 'Cim me Video',
    'voice call': 'Cim me Dwan',
    'end call': 'Lor Cim',
    'doctor': 'Daktari',
    'doctors': 'Ludaktar',
    'patient': 'Latwo',
    'patients': 'Lutwo',
    'hospital': 'Ot Yat',
    'health': 'Yotkom',
    'medication': 'Yat',
    'fever': 'Lyeto',
    'blood': 'Remo',
    'heart': 'Cwiny',
    'today': 'Tin',
    'settings': 'Ter',
    'welcome': 'Wabino Maber'
  },
  'Langi': {
    'medbot': 'Medbot (Daktari AI)',
    'care ai': 'Medbot (Daktari AI)',
    'menu': 'Menyu',
    'home': 'Gang',
    'sms hub': 'Kabedo me SMS',
    'profile': 'Ngec ni',
    'install app': 'Ket App',
    'download app': 'Gam App',
    'download': 'Gam',
    'offline': 'Intanet Pe',
    'online': 'Tye i Intanet',
    'quick actions': 'Tic Oyot',
    'search': 'Yeny',
    'call/sms': 'Goy Cim / SMS',
    'sign in': 'Dony',
    'sign out': 'Kat',
    'save': 'Gwok',
    'cancel': 'Juki',
    'send': 'Cwal',
    'close': 'Lor',
    'symptoms': 'Anyut me Two',
    'prescriptions': 'Waraga me Yat',
    'e-pharmacy': 'Duka me Yat',
    'records': 'Rekod',
    'doctor': 'Daktari',
    'patient': 'Latwo',
    'hospital': 'Ot Yat',
    'health': 'Yotkom',
    'today': 'Tin',
    'settings': 'Ngec me ter'
  },
  'Iteso': {
    'medbot': 'Medbot (Dokta AI)',
    'care ai': 'Medbot (Dokta AI)',
    'menu': 'Menyu',
    'home': 'Oreo',
    'sms hub': 'Etem loka SMS',
    'profile': 'Akiro kon',
    'install app': 'Kibwa App',
    'download app': 'Kodowun App',
    'download': 'Kodowun',
    'offline': 'Mam Intanet',
    'online': 'Ejai Intanet',
    'quick actions': 'Aswam Atipet',
    'search': 'Komoo',
    'call/sms': 'Kiram / SMS',
    'sign in': 'Loma',
    'sign out': 'Lomara',
    'save': 'Kidar',
    'cancel': 'Kibwa',
    'send': 'Kijuk',
    'close': 'Golok',
    'symptoms': 'Aanyuneta nuka Adeka',
    'prescriptions': 'Akiro nuka Iyatun',
    'e-pharmacy': 'Ekurukuru loka Iyatun',
    'records': 'Akiro',
    'doctor': 'Dokta',
    'patient': 'Ekauran',
    'hospital': 'Adekis',
    'health': 'Angaleu',
    'today': 'Lolo',
    'settings': 'Aitengener'
  },
  'Lusoga': {
    'medbot': 'Medbot (Musawo AI)',
    'care ai': 'Medbot (Musawo AI)',
    'menu': 'Menyu',
    'home': 'Eka',
    'sms hub': 'Ekifo kya SMS',
    'profile': 'Ebikukwatako',
    'install app': 'Teekako App',
    'download app': 'Wanula App',
    'download': 'Wanula',
    'offline': 'Tewali Mutimbagano',
    'online': 'Ku Mutimbagano',
    'quick actions': 'Ebikolwa eby’Amangu',
    'search': 'Noonya',
    'call/sms': 'Kuba / SMS',
    'sign in': 'Yingira',
    'sign out': 'Fuluma',
    'save': 'Tereka',
    'cancel': 'Sazaamu',
    'send': 'Wereza',
    'close': 'Igalawo',
    'symptoms': 'Obubonero',
    'prescriptions': 'Empapula z’Eddagala',
    'e-pharmacy': 'Edduuka ly’Eddagala',
    'records': 'Ebiwandiiko',
    'doctor': 'Omusawo',
    'patient': 'Omulwaire',
    'hospital': 'Iddwaliro',
    'health': 'Obulamu',
    'today': 'Lero',
    'settings': 'Enteekateeka'
  },
  'Lugbara': {
    'medbot': 'Medbot (Drakpi AI)',
    'care ai': 'Medbot (Drakpi AI)',
    'menu': 'Menyu',
    'home': 'Jo Alia',
    'sms hub': 'SMS Alia',
    'profile': 'Mi Ma Ta',
    'install app': 'Di App',
    'download app': 'Oku App',
    'offline': 'Intanet Ku',
    'online': 'Intanet Be',
    'quick actions': 'Tic Amapi',
    'search': 'Ndi',
    'call/sms': 'Ece / SMS',
    'sign in': 'Mu Alia',
    'sign out': 'Fu',
    'save': 'Gbo',
    'cancel': 'Ede',
    'send': 'Pe',
    'close': 'Pi',
    'symptoms': 'Azo Ma Etu',
    'prescriptions': 'Ari Ma Waraga',
    'e-pharmacy': 'Kasuro be Adi',
    'records': 'Obipi',
    'doctor': 'Drakpi',
    'patient': 'Baju',
    'hospital': 'Otuu Yat',
    'health': 'Idri',
    'settings': 'Ter'
  },
  'Runyoro-Rutooro': {
    'medbot': 'Medbot (Omushaho AI)',
    'care ai': 'Medbot (Omushaho AI)',
    'menu': 'Menyu',
    'home': 'Omuka',
    'sms hub': 'Ekifo kya SMS',
    'profile': 'Ebikukwataho',
    'install app': 'Taaha App',
    'download app': 'Iha App',
    'offline': 'Hataroho Intaneeti',
    'online': 'Ha Intaneeti',
    'quick actions': 'Ebikorwa by’Ahonaaho',
    'search': 'Serura',
    'call/sms': 'Teera / SMS',
    'sign in': 'Taaha',
    'sign out': 'Fuluma',
    'save': 'Biika',
    'cancel': 'Reka',
    'send': 'Tuma',
    'close': 'Kiinga',
    'symptoms': 'Oburorero',
    'prescriptions': 'Empapuro z’Emibazi',
    'e-pharmacy': 'Edduuka ly’Eddagala',
    'records': 'Ebihandiiko',
    'doctor': 'Omushaho',
    'patient': 'Omurwaire',
    'hospital': 'Eirwariro',
    'health': 'Obwomeezi',
    'settings': 'Enteekateeka'
  },
  'Rukonjo': {
    'medbot': 'Medbot (Omusaho AI)',
    'care ai': 'Medbot (Omusaho AI)',
    'menu': 'Menyu',
    'home': 'Eka',
    'sms hub': 'Ekiharo kya SMS',
    'profile': 'Ebyawe',
    'install app': 'Hiraho App',
    'download app': 'Ihayo App',
    'offline': 'Hatali Intaneeti',
    'online': 'Kuli Intaneeti',
    'quick actions': 'Emikolere y’Aluba',
    'search': 'Sondya',
    'call/sms': 'Birikira / SMS',
    'sign in': 'Ingira',
    'sign out': 'Huluka',
    'save': 'Bika',
    'cancel': 'Leka',
    'send': 'Tuma',
    'close': 'Kinga',
    'symptoms': 'Ebirorero',
    'prescriptions': 'Emibatsi',
    'e-pharmacy': 'Ediru ly’Eddagala',
    'records': 'Ebihandiiko',
    'doctor': 'Omusaho',
    'patient': 'Omulhwere',
    'hospital': 'Eddwaliro',
    'health': 'Obulamu',
    'settings': 'Entegeka'
  },
  'Samia': {
    'medbot': 'Medbot (Omusawo AI)',
    'care ai': 'Medbot (Omusawo AI)',
    'menu': 'Menyu',
    'home': 'Eka',
    'sms hub': 'Ekifo kya SMS',
    'profile': 'Ebikukwatako',
    'install app': 'Teekako App',
    'download app': 'Wanula App',
    'offline': 'Bula Intaneeti',
    'online': 'Ne Intaneeti',
    'quick actions': 'Ebikolwa Bwangu',
    'search': 'Saka',
    'call/sms': 'Langa / SMS',
    'sign in': 'Ingira',
    'sign out': 'Fuma',
    'save': 'Bika',
    'cancel': 'Leka',
    'send': 'Tuma',
    'close': 'Igalawo',
    'symptoms': 'Obubonero',
    'prescriptions': 'Eddagala',
    'e-pharmacy': 'Eryoolo lya Eddagala',
    'records': 'Ebiwandiiko',
    'doctor': 'Omusawo',
    'patient': 'Omulwaye',
    'hospital': 'Iddwaliro',
    'health': 'Obulamu',
    'settings': 'Ametekero'
  },
  'Karamojong': {
    'medbot': 'Medbot (Emuron AI)',
    'care ai': 'Medbot (Emuron AI)',
    'menu': 'Menyu',
    'home': 'Oreo',
    'sms hub': 'Akiro ka SMS',
    'profile': 'Ngakiro kon',
    'install app': 'Kibwa App',
    'download app': 'Koya App',
    'offline': 'Mam Intanet',
    'online': 'Ejai Intanet',
    'quick actions': 'Etic Atipet',
    'search': 'Kirik',
    'call/sms': 'Kiram / SMS',
    'sign in': 'Loma',
    'sign out': 'Lomara',
    'save': 'Kidar',
    'cancel': 'Kibwa',
    'send': 'Kijuk',
    'close': 'Golok',
    'symptoms': 'Aanyuneta nuka Adeka',
    'prescriptions': 'Ekitoi',
    'e-pharmacy': 'Aropit naka Ekisero',
    'records': 'Ngakiro',
    'doctor': 'Emuron',
    'patient': 'Ekadekan',
    'hospital': 'Adekis',
    'health': 'Aijar',
    'settings': 'Aitelek'
  },
  'French': {
    'medbot': 'Medbot',
    'care ai': 'Medbot',
    'sign in': 'Se connecter',
    'log in': 'Connexion',
    'register': 'S’inscrire',
    'create account': 'Créer un compte',
    'sign up': 'S’inscrire',
    'welcome back!': 'Bon retour !',
    'sign in to your account': 'Connectez-vous à votre compte',
    'smart healthcare. better life.': 'Santé intelligente. Vie meilleure.',
    'patient': 'Patient',
    'doctor': 'Médecin',
    'admin': 'Admin',
    'password': 'Mot de passe',
    'confirm password': 'Confirmer le mot de passe',
    'full name': 'Nom complet',
    'phone number': 'Numéro de téléphone',
    'email or phone number': 'E-mail ou téléphone',
    'remember me': 'Se souvenir de moi',
    'forgot password?': 'Mot de passe oublié ?',
    'continue without account (guest clinical mode)': 'Continuer sans compte (Mode invité)',
    'voice cmd': 'Voix',
    'telemetry': 'Télémétrie',
    'optical scan': 'Scan optique',
    'account': 'Compte',
    'ready': 'Prêt',
    'install': 'Installer',
    'menu': 'Menu',
    'sms hub': 'Centre SMS',
    'install app': 'Installer l’app',
    'download app': 'Télécharger l’app',
    'live telemetry': 'Télémétrie en direct',
    'quick actions': 'Actions rapides',
    'clinical lab': 'Labo clinique',
    'voice command': 'Commande vocale',
    'filter clinical apps': 'Filtrer les modules cliniques',
    'call/sms': 'Appel / SMS',
    '1gb vault': 'Coffre 1 Go',
    'detailed list': 'Liste détaillée',
    'compact grid': 'Grille compacte',
    'sign out': 'Déconnexion',
    'end call': 'Raccrocher',
    'captions': 'Sous-titres'
  },
  'Spanish': {
    'medbot': 'Medbot',
    'care ai': 'Medbot',
    'sign in': 'Iniciar sesión',
    'log in': 'Acceder',
    'register': 'Registrarse',
    'create account': 'Crear cuenta',
    'sign up': 'Registrarse',
    'welcome back!': '¡Bienvenido!',
    'sign in to your account': 'Inicia sesión en tu cuenta',
    'smart healthcare. better life.': 'Salud inteligente. Vida mejor.',
    'patient': 'Paciente',
    'doctor': 'Médico',
    'admin': 'Admin',
    'password': 'Contraseña',
    'confirm password': 'Confirmar contraseña',
    'full name': 'Nombre completo',
    'phone number': 'Teléfono',
    'email or phone number': 'Correo o teléfono',
    'remember me': 'Recordarme',
    'forgot password?': '¿Olvidaste tu contraseña?',
    'continue without account (guest clinical mode)': 'Continuar sin cuenta (Modo invitado)',
    'voice cmd': 'Voz',
    'telemetry': 'Telemetría',
    'optical scan': 'Escáner óptico',
    'account': 'Cuenta',
    'ready': 'Listo',
    'install': 'Instalar',
    'menu': 'Menú',
    'sms hub': 'Centro SMS',
    'install app': 'Instalar app',
    'download app': 'Descargar app',
    'live telemetry': 'Telemetría en vivo',
    'quick actions': 'Acciones rápidas',
    'clinical lab': 'Lab clínico',
    'voice command': 'Comando de voz',
    'filter clinical apps': 'Filtrar módulos clínicos',
    'call/sms': 'Llamar / SMS',
    '1gb vault': 'Bóveda 1GB',
    'detailed list': 'Lista detallada',
    'compact grid': 'Cuadrícula',
    'sign out': 'Cerrar sesión',
    'end call': 'Colgar',
    'captions': 'Subtítulos'
  },
  'Arabic': {
    'medbot': 'Medbot',
    'care ai': 'Medbot',
    'sign in': 'تسجيل الدخول',
    'log in': 'دخول',
    'register': 'إنشاء حساب',
    'create account': 'إنشاء حساب',
    'sign up': 'تسجيل',
    'welcome back!': 'مرحبًا بعودتك!',
    'sign in to your account': 'سجّل الدخول إلى حسابك',
    'smart healthcare. better life.': 'رعاية صحية ذكية. حياة أفضل.',
    'patient': 'مريض',
    'doctor': 'طبيب',
    'admin': 'مسؤول',
    'password': 'كلمة المرور',
    'confirm password': 'تأكيد كلمة المرور',
    'full name': 'الاسم الكامل',
    'phone number': 'رقم الهاتف',
    'email or phone number': 'البريد الإلكتروني أو الهاتف',
    'remember me': 'تذكرني',
    'forgot password?': 'هل نسيت كلمة المرور؟',
    'continue without account (guest clinical mode)': 'المتابعة كضيف (الوضع السريري)',
    'voice cmd': 'أمر صوتي',
    'telemetry': 'القياس الحيوي',
    'optical scan': 'فحص بصري',
    'account': 'الحساب',
    'ready': 'جاهز',
    'install': 'تثبيت',
    'menu': 'القائمة',
    'sms hub': 'مركز الرسائل',
    'install app': 'تثبيت التطبيق',
    'download app': 'تنزيل التطبيق',
    'live telemetry': 'القياس المباشر',
    'quick actions': 'إجراءات سريعة',
    'clinical lab': 'المختبر السريري',
    'voice command': 'أمر صوتي',
    'call/sms': 'اتصال / SMS',
    '1gb vault': 'خزنة 1 جيجابايت',
    'sign out': 'تسجيل الخروج',
    'end call': 'إنهاء المكالمة',
    'captions': 'الترجمة النصية'
  },
  'German': {
    'medbot': 'Medbot',
    'sign in': 'Anmelden',
    'log in': 'Anmelden',
    'register': 'Registrieren',
    'create account': 'Konto erstellen',
    'sign up': 'Registrieren',
    'patient': 'Patient',
    'doctor': 'Arzt',
    'admin': 'Admin',
    'password': 'Passwort',
    'voice cmd': 'Sprachbefehl',
    'telemetry': 'Telemetrie',
    'optical scan': 'Optischer Scan',
    'clinical lab': 'Klinisches Labor',
    'account': 'Konto',
    'settings': 'Einstellungen',
    'sign out': 'Abmelden'
  },
  'Portuguese': {
    'medbot': 'Medbot',
    'sign in': 'Entrar',
    'log in': 'Entrar',
    'register': 'Registar',
    'create account': 'Criar conta',
    'sign up': 'Registar',
    'patient': 'Paciente',
    'doctor': 'Médico',
    'admin': 'Admin',
    'password': 'Senha',
    'voice cmd': 'Voz',
    'telemetry': 'Telemetria',
    'optical scan': 'Leitura Óptica',
    'clinical lab': 'Laboratório',
    'account': 'Conta',
    'settings': 'Definições',
    'sign out': 'Sair'
  },
  'Hindi': {
    'medbot': 'मेडबॉट',
    'sign in': 'साइन इन करें',
    'log in': 'लॉग इन',
    'register': 'पंजीकरण करें',
    'create account': 'खाता बनाएँ',
    'sign up': 'पंजीकरण',
    'patient': 'मरीज़',
    'doctor': 'डॉक्टर',
    'admin': 'एडमिन',
    'password': 'पासवर्ड',
    'voice cmd': 'वॉइस कमांड',
    'telemetry': 'टेलीमेट्री',
    'optical scan': 'ऑप्टिकल स्कैन',
    'clinical lab': 'क्लिनिकल लैब',
    'account': 'खाता',
    'settings': 'सेटिंग्स',
    'sign out': 'लॉग आउट'
  },
  'Chinese': {
    'medbot': 'Medbot 医助',
    'sign in': '登录',
    'log in': '登录',
    'register': '注册',
    'create account': '创建账号',
    'sign up': '注册',
    'patient': '患者',
    'doctor': '医生',
    'admin': '管理员',
    'password': '密码',
    'voice cmd': '语音指令',
    'telemetry': '生命体征',
    'optical scan': '光学扫描',
    'clinical lab': '临床实验室',
    'account': '账户',
    'settings': '设置',
    'sign out': '退出登录'
  }
};

export function findEnglishSourceForTranslatedText(text: string, activeLanguage?: string): string | null {
  const trimmed = (text || '').trim();
  if (!trimmed || trimmed.length < 2) return null;
  const candidateLangs: LanguageCode[] = activeLanguage
    ? [normalizeLanguageCode(activeLanguage)]
    : (Object.keys(UNIVERSAL_PHRASE_GLOSSARY) as LanguageCode[]);

  const lower = trimmed.toLowerCase();
  for (const lang of candidateLangs) {
    if (lang.startsWith('English')) continue;
    const screenDict = UI_SCREEN_DICTIONARY[lang];
    if (screenDict) {
      for (const [eng, trans] of Object.entries(screenDict)) {
        if (trans && trans.trim().toLowerCase() === lower) return eng;
      }
    }
    const simpDict = simplifiedOfflineTranslations[lang];
    if (simpDict) {
      for (const [eng, trans] of Object.entries(simpDict)) {
        if (trans && trans.trim().toLowerCase() === lower) return eng;
      }
    }
    const univDict = UNIVERSAL_PHRASE_GLOSSARY[lang];
    if (univDict) {
      for (const [eng, trans] of Object.entries(univDict)) {
        if (trans && trans.trim().toLowerCase() === lower) return eng;
      }
    }
    const sysDict = translations[lang];
    if (sysDict) {
      for (const [eng, trans] of Object.entries(sysDict)) {
        if (trans && trans.trim().toLowerCase() === lower) return eng;
      }
    }
  }
  return null;
}

// High-speed lazy caches for O(1) translation lookups & zero per-render JSON.parse / RegExp overhead
const lowercaseDictCache = new Map<LanguageCode, Map<string, string>>();
const deepPhraseLowerCache = new Map<LanguageCode, Map<string, string>>();
const compiledComposerRulesCache = new Map<
  LanguageCode,
  Array<{ lowerKey: string; regex: RegExp; replacement: string }>
>();
const mergedLexiconCache = new Map<LanguageCode, Record<string, string>>();
const translateResultCache = new Map<string, string>();
const MAX_TRANSLATE_RESULT_CACHE = 2500;

let memoryLocalTranslationsCache: Record<string, Record<string, string>> | null = null;

function isPoisonedTranslationValue(val: unknown): boolean {
  return (
    typeof val === 'string' &&
    (val.includes('Clinical Synapse') ||
      val.includes('🧠') ||
      val.includes('🩺') ||
      val.startsWith('Yotkom: ') ||
      /^\[[A-Za-z\-]+\]:\s/.test(val) ||
      val.length > 260)
  );
}

function getLocalTranslationsCacheMemory(): Record<string, Record<string, string>> {
  if (memoryLocalTranslationsCache) return memoryLocalTranslationsCache;
  const cleaned: Record<string, Record<string, string>> = {};
  if (typeof window === 'undefined' || !window.localStorage) {
    memoryLocalTranslationsCache = cleaned;
    return memoryLocalTranslationsCache;
  }
  try {
    const raw = localStorage.getItem('local_translations_cache');
    if (raw) {
      const parsed = JSON.parse(raw);
      let modified = false;
      if (parsed && typeof parsed === 'object') {
        for (const lang of Object.keys(parsed)) {
          const langMap = parsed[lang];
          if (langMap && typeof langMap === 'object') {
            const nextLangMap: Record<string, string> = {};
            for (const key of Object.keys(langMap)) {
              const val = langMap[key];
              if (typeof val === 'string' && !isPoisonedTranslationValue(val)) {
                nextLangMap[key] = val;
              } else {
                modified = true;
              }
            }
            cleaned[lang] = nextLangMap;
          } else {
            modified = true;
          }
        }
      }
      if (modified) {
        try {
          localStorage.setItem('local_translations_cache', JSON.stringify(cleaned));
        } catch {}
      }
    }
  } catch {
    // ignore corrupt storage cleanly
  }
  memoryLocalTranslationsCache = cleaned;
  return memoryLocalTranslationsCache;
}

function setTranslateResultCacheEntry(key: string, value: string): void {
  if (translateResultCache.size >= MAX_TRANSLATE_RESULT_CACHE) {
    const oldest = translateResultCache.keys().next().value;
    if (oldest !== undefined) translateResultCache.delete(oldest);
  }
  translateResultCache.set(key, value);
}

function getLowercaseDictMap(langKey: LanguageCode): Map<string, string> {
  const cached = lowercaseDictCache.get(langKey);
  if (cached) return cached;

  const map = new Map<string, string>();
  const addDict = (dict?: Record<string, string>, skipFallbackIfPresent = true) => {
    if (!dict) return;
    for (const [k, v] of Object.entries(dict)) {
      if (!v) continue;
      const low = k.toLowerCase();
      if (!skipFallbackIfPresent || !map.has(low)) {
        map.set(low, v);
      }
    }
  };

  // Precedence order matches original lookupExactDictionaryTranslation:
  // UI_SCREEN_DICTIONARY -> simplifiedOfflineTranslations -> translations -> UNIVERSAL_PHRASE_GLOSSARY
  addDict(UI_SCREEN_DICTIONARY[langKey]);
  addDict(simplifiedOfflineTranslations[langKey]);
  addDict(translations[langKey]);
  addDict(UNIVERSAL_PHRASE_GLOSSARY[langKey]);

  lowercaseDictCache.set(langKey, map);
  return map;
}

function getDeepPhraseLowerMap(langKey: LanguageCode): Map<string, string> {
  const cached = deepPhraseLowerCache.get(langKey);
  if (cached) return cached;
  const map = new Map<string, string>();
  for (const [key, translationsByLang] of Object.entries(DEEP_CLINICAL_UI_PHRASES)) {
    const val = translationsByLang[langKey];
    if (val) {
      map.set(key.toLowerCase(), val);
    }
  }
  deepPhraseLowerCache.set(langKey, map);
  return map;
}

function getCompiledComposerRules(langKey: LanguageCode) {
  const cached = compiledComposerRulesCache.get(langKey);
  if (cached) return cached;

  const univDict = UNIVERSAL_PHRASE_GLOSSARY[langKey];
  const screenDict = UI_SCREEN_DICTIONARY[langKey];
  if (!univDict && !screenDict) {
    compiledComposerRulesCache.set(langKey, []);
    return [];
  }

  const combinedMap: Record<string, string> = {};
  if (screenDict) {
    for (const [k, v] of Object.entries(screenDict)) {
      if (v) combinedMap[k.toLowerCase()] = v;
    }
  }
  if (univDict) {
    for (const [k, v] of Object.entries(univDict)) {
      if (v) combinedMap[k.toLowerCase()] = v;
    }
  }

  const rules = Object.keys(combinedMap)
    .filter((k) => k.length >= 3)
    .sort((a, b) => b.length - a.length)
    .map((key) => {
      const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      return {
        lowerKey: key,
        regex: new RegExp(`(?<![A-Za-z])${escaped}(?![A-Za-z])`, 'gi'),
        replacement: combinedMap[key]
      };
    });

  compiledComposerRulesCache.set(langKey, rules);
  return rules;
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === 'local_translations_cache') {
      memoryLocalTranslationsCache = null;
      translateResultCache.clear();
    }
  });
}

function lookupExactDictionaryTranslation(phrase: string, langKey: LanguageCode): string | null {
  const screenDict = UI_SCREEN_DICTIONARY[langKey];
  if (screenDict && phrase in screenDict) return screenDict[phrase];
  const simpDict = simplifiedOfflineTranslations[langKey];
  if (simpDict && phrase in simpDict) return simpDict[phrase];
  const sysDict = translations[langKey];
  if (sysDict && phrase in sysDict) return sysDict[phrase];

  const lower = phrase.toLowerCase();
  const univDict = UNIVERSAL_PHRASE_GLOSSARY[langKey];
  if (univDict && univDict[lower]) return univDict[lower];

  return getLowercaseDictMap(langKey).get(lower) || null;
}

function composeSynchronousUiTranslation(trimmed: string, langKey: LanguageCode): string | null {
  const rules = getCompiledComposerRules(langKey);
  if (rules.length === 0) return null;

  let working = trimmed;
  let workingLower = working.toLowerCase();
  let replacedAny = false;

  for (let i = 0; i < rules.length; i++) {
    const rule = rules[i];
    if (!workingLower.includes(rule.lowerKey)) continue;
    rule.regex.lastIndex = 0;
    if (rule.regex.test(working)) {
      rule.regex.lastIndex = 0;
      working = working.replace(rule.regex, rule.replacement);
      workingLower = working.toLowerCase();
      replacedAny = true;
    }
  }

  return replacedAny ? working : null;
}

const OLD_KEY_FALLBACK_MAP: Record<string, string> = {
  'Home Dashboard': 'Home Screen',
  'AI Consultation': 'Medbot',
  'Care AI': 'Medbot',
  'Longevity & DNA Lab': 'Long Life Lab',
  'Anatomy Illustrator': 'Body Pictures',
  'Neural Core Trainer': 'Train Doctor',
  'Clinical Hub': 'Clinical Hub (Research & References)',
  'Diagnostic Lab Analyser': 'Check Illness',
  'Real-time Bio-Monitor': 'Heart & Pulse',
  'Clinical History Trace': 'Health History',
  'Vitality Bio-Energy': 'Body Energy',
  'Doctors\' Portal': 'Doctor Area',
  'Clinical Pharmacy': 'Medicine Store',
  'Specialist Referral Network': 'Talk to Experts',
  'System & App Info': 'About App',
  'Admin Command Center': 'Admin Panel'
};

export const translate = (text: string, selectedLanguage: string, depth: number = 0): string => {
  if (!text) return text;
  const trimmed = text.trim();
  if (!trimmed) return text;

  if (/^[\d.,+\-/%°]+(\s?(MB|GB|KB|ms|bpm|mmHg|°C|kg))?$/i.test(trimmed)) return text;

  const lookupKey = OLD_KEY_FALLBACK_MAP[trimmed] || trimmed;
  const langKey = normalizeLanguageCode(selectedLanguage);

  if (langKey.startsWith('English')) {
    return trimmed === 'Care AI' ? 'Medbot' : text;
  }

  const memoKey = depth === 0 ? `${langKey}:::${trimmed}` : '';
  if (memoKey) {
    const memoHit = translateResultCache.get(memoKey);
    if (memoHit !== undefined) return memoHit;
  }

  // 1. O(1) Exact / Case-insensitive match across UI Dictionaries & Formal Clinical UI Phrases
  const exactHit = lookupExactDictionaryTranslation(lookupKey, langKey) || lookupDeepClinicalUiPhrase(lookupKey, langKey);
  if (exactHit) {
    if (memoKey) setTranslateResultCacheEntry(memoKey, exactHit);
    return exactHit;
  }

  // 2. Strip trailing punctuation (: / ... / ! / ?) and retry exact dictionary match
  const punctMatch = lookupKey.match(/^(.+?)([:!?…]+)$/);
  if (punctMatch && depth < 2) {
    const baseKey = punctMatch[1].trim();
    const baseHit = lookupExactDictionaryTranslation(baseKey, langKey) || lookupDeepClinicalUiPhrase(baseKey, langKey);
    if (baseHit) {
      const combined = `${baseHit}${punctMatch[2]}`;
      if (memoKey) setTranslateResultCacheEntry(memoKey, combined);
      return combined;
    }
  }

  // 3. Compound separator splitting (e.g. "HR 72 bpm · SpO2 98%" or "Doctor Consultation / Offline")
  if (depth < 2) {
    for (const sep of [' · ', ' • ', ' | ', ' / ', ': ', ' - ']) {
      if (lookupKey.includes(sep)) {
        const parts = lookupKey.split(sep);
        if (parts.length > 1 && parts.length <= 5) {
          const translatedParts = parts.map((p) => translate(p.trim(), langKey, depth + 1));
          if (translatedParts.some((tp, i) => tp !== parts[i].trim())) {
            const joined = translatedParts.join(sep);
            if (memoKey) setTranslateResultCacheEntry(memoKey, joined);
            return joined;
          }
        }
      }
    }
  }

  // 4. In-memory mirror of localStorage dynamic cache (zero JSON.parse per render)
  const localCache = getLocalTranslationsCacheMemory();
  const cachedLangHit = localCache[langKey]?.[trimmed] || localCache[selectedLanguage]?.[trimmed];
  if (cachedLangHit) {
    if (memoKey) setTranslateResultCacheEntry(memoKey, cachedLangHit);
    return cachedLangHit;
  }

  // 5. Dynamic Prefix Translation ("Welcome Dr. ...")
  if (trimmed.toLowerCase().startsWith('welcome dr.')) {
    const welcomeTrans = lookupExactDictionaryTranslation('Welcome Dr.', langKey) || 'Welcome Dr.';
    const out = `${welcomeTrans} ${trimmed.substring(11).trim()}`;
    if (memoKey) setTranslateResultCacheEntry(memoKey, out);
    return out;
  }

  // 6. Queue live online Google / Gemini batch translation in background (updates React immediately on arrival)
  queueOnlineBatchTranslation(trimmed, langKey);

  // 7. Synchronous Multi-Word Phrase & Gloss Composer chained with Morpho-Lexical Translator
  if (depth < 2) {
    const composed = composeSynchronousUiTranslation(lookupKey, langKey);
    if (composed && composed !== lookupKey) {
      const refined = translatePhraseLexicallyOffline(composed, langKey);
      if (!hasUntranslatedEnglishRemainder(refined, lookupKey)) {
        if (memoKey) setTranslateResultCacheEntry(memoKey, refined);
        return refined;
      }
      if (!hasUntranslatedEnglishRemainder(composed, lookupKey)) {
        if (memoKey) setTranslateResultCacheEntry(memoKey, composed);
        return composed;
      }
    }
  }

  // 8. Offline Zero-Leakage Morpho-Lexical Translator
  const finalResult = translatePhraseLexicallyOffline(trimmed, langKey);
  if (memoKey) setTranslateResultCacheEntry(memoKey, finalResult);
  return finalResult;
};

const DEEP_CLINICAL_UI_PHRASES: Record<string, Partial<Record<LanguageCode, string>>> = {
  'Quick Clinical Actions': {
    'Acholi-Luo': 'Tic me Yat ma Oyot',
    'Luganda': 'Ebikolwa by’Obujjanjabi Amangu',
    'Swahili': 'Hatua za Haraka za Kliniki',
    'Runyankole-Rukiga': 'Ebikorwa by’Obujanjabi Ahonaaho',
    'Langi': 'Tic Oyot me Yat',
    'Iteso': 'Aswam Atipet nuka Adekis',
    'Lusoga': 'Ebikolwa by’Obujjanjabi Bwangu',
    'French': 'Actions Cliniques Rapides',
    'Spanish': 'Acciones Clínicas Rápidas',
    'Arabic': 'إجراءات سريرية سريعة',
    'German': 'Klinische Schnellaktionen',
    'Portuguese': 'Ações Clínicas Rápidas',
    'Hindi': 'त्वरित नैदानिक कार्य',
    'Chinese': '快速临床操作'
  },
  'Direct triage and consultation shortcuts': {
    'Acholi-Luo': 'Yo ma oyot me ngolo two ki lok ki daktari',
    'Luganda': 'Amakubo amangu ag’okukebera n’okwebuuza',
    'Swahili': 'Njia za mkato za uchunguzi na ushauri wa moja kwa moja',
    'Runyankole-Rukiga': 'Emihanda y’ahonaaho y’okukyebeera n’okubuuza',
    'Langi': 'Yo oyot me ngolo two ki lok',
    'Iteso': 'Erot loatipet loka aanyun adeka',
    'French': 'Raccourcis directs de triage et consultation',
    'Spanish': 'Accesos directos de triaje y consulta',
    'Arabic': 'اختصارات الفرز والاستشارة المباشرة'
  },
  'AI Assistant': {
    'Acholi-Luo': 'Lakony me AI',
    'Luganda': 'Omuyambi wa AI',
    'Swahili': 'Msaidizi wa AI',
    'Runyankole-Rukiga': 'Omuyambi wa AI',
    'Langi': 'Akony me AI',
    'Iteso': 'Ekengarakinan loka AI',
    'Lusoga': 'Omuyambi wa AI',
    'French': 'Assistant IA',
    'Spanish': 'Asistente IA',
    'Arabic': 'المساعد الذكي'
  },
  'Bio-Telemetry': {
    'Acholi-Luo': 'Pimo Kom',
    'Luganda': 'Ebipimo by’Omubiri',
    'Swahili': 'Vipimo vya Mwili',
    'Runyankole-Rukiga': 'Ebipimo by’Omubiri',
    'Langi': 'Pimo Kom',
    'Iteso': 'Aipim Akuan',
    'French': 'Bio-Télémétrie',
    'Spanish': 'Biotelemetría',
    'Arabic': 'القياس الحيوي'
  },
  'Laboratory': {
    'Acholi-Luo': 'Ot Pimo Remo',
    'Luganda': 'Labu y’Okukebera',
    'Swahili': 'Maabara',
    'Runyankole-Rukiga': 'Laboratori',
    'Langi': 'Kabedo Pimo Two',
    'Iteso': 'Akiro nuka Adekis',
    'French': 'Laboratoire',
    'Spanish': 'Laboratorio',
    'Arabic': 'المختبر'
  },
  'Bio-Resonance Active': {
    'Acholi-Luo': 'Pimo Kom Tye ka Tic',
    'Luganda': 'Enkola y’Omubiri Ekola',
    'Swahili': 'Mfumo wa Mwili Unafanya Kazi',
    'Runyankole-Rukiga': 'Enkola y’Omubiri Ekukora',
    'Langi': 'Tic me Kom Tye',
    'Iteso': 'Aswam naka Akuan Ejai',
    'French': 'Bio-Résonance Active',
    'Spanish': 'Biorresonancia Activa',
    'Arabic': 'الرنين الحيوي نشط'
  },
  'Connect Sensors': {
    'Acholi-Luo': 'Kub Masini Pimo Kom',
    'Luganda': 'Yunga Ebyuma Ebipima',
    'Swahili': 'Unganisha Vihisi',
    'Runyankole-Rukiga': 'Gaita Ebyoma Ebipima',
    'Langi': 'Kub Masini me Pimo',
    'Iteso': 'Morikik Ibore Ipimet',
    'French': 'Connecter Capteurs',
    'Spanish': 'Conectar Sensores',
    'Arabic': 'توصيل المستشعرات'
  },
  'GPS Live': {
    'Acholi-Luo': 'Kabedo Kombedi',
    'Luganda': 'Ekifo Kati',
    'Swahili': 'Mahali Halisi',
    'Runyankole-Rukiga': 'Omwanya Hati',
    'Langi': 'Kabedo Tin',
    'French': 'GPS en Direct',
    'Spanish': 'GPS en Vivo',
    'Arabic': 'الموقع المباشر'
  },
  'Phone Location': {
    'Acholi-Luo': 'Kabedo pa Cim',
    'Luganda': 'Ekifo ky’Essimu',
    'Swahili': 'Eneo la Simu',
    'Runyankole-Rukiga': 'Omwanya gw’Esimu',
    'French': 'Position Téléphone',
    'Spanish': 'Ubicación Móvil',
    'Arabic': 'موقع الهاتف'
  },
  'Optimal hydration (2.5L - 3L daily) maintains cellular perfusion, vascular elasticity, and renal clearance.': {
    'Acholi-Luo': 'Mato pii ma romo (2.5L - 3L nino ducu) gwoko remo ma mol maber i ler kom ki tic pa ola.',
    'Luganda': 'Okunywa amazzi agamala (2.5L - 3L buli lunaku) kukuuma okutambula kw’omusaayi n’obulamu bw’ensigo.',
    'Swahili': 'Kunywa maji ya kutosha (2.5L - 3L kwa siku) hudumisha mtiririko wa damu na usafi wa figo.',
    'Runyankole-Rukiga': 'Okunywa amaizi agarikumara (2.5L - 3L buri izooba) kukuuma obuyonjo bw’enshigo n’eshagama.',
    'French': 'Une hydratation optimale (2,5 à 3 L/jour) préserve la perfusion cellulaire et la fonction rénale.',
    'Spanish': 'La hidratación óptima (2.5L - 3L diarios) mantiene la perfusión celular y la depuración renal.',
    'Arabic': 'الترطيب المثالي (2.5 إلى 3 لتر يومياً) يحافظ على تروية الخلايا وصحة الكلى.'
  },
  'Regular 30-minute aerobic cardiovascular activity reduces resting systolic blood pressure and systemic inflammation.': {
    'Acholi-Luo': 'Tuku me kom pi dakika 30 nino ducu dwoko piny dic pa remo ki lit kom.',
    'Luganda': 'Okukola dduyiro wa dakika 30 buli lunaku kukendeeza puleesa y’omusaayi n’okuzimba mu mubiri.',
    'Swahili': 'Mazoezi ya dakika 30 mara kwa mara hupunguza shinikizo la damu na uvimbe mwilini.',
    'Runyankole-Rukiga': 'Emyeka ya dakika 30 buri izooba neekyendeza amaani g’eshagama n’oburwaire.',
    'French': '30 minutes d’activité aérobie régulière réduisent la tension systolique et l’inflammation.',
    'Spanish': '30 minutos regulares de actividad aeróbica reducen la presión sistólica y la inflamación.',
    'Arabic': 'ممارسة 30 دقيقة من النشاط الهوائي بانتظام تقلل ضغط الدم الانقباضي والالتهاب.'
  },
  'Sufficient 7-9 hours of restorative sleep consolidates memory and regulates metabolic endocrine homeostasis.': {
    'Acholi-Luo': 'Nino ma romo cawa 7-9 jingo wic ki tero tic pa kom maber.',
    'Luganda': 'Okwebaka essaawa 7-9 buli kiro kunyweza obwongo era ne kutereeza enkola y’omubiri.',
    'Swahili': 'Usingizi wa saa 7 hadi 9 huimarisha kumbukumbu na kusawazisha homoni za mwili.',
    'Runyankole-Rukiga': 'Okubyama eshaaha 7-9 kihamya obwongo kandi kutereeza enkora y’omubiri.',
    'French': 'Un sommeil réparateur de 7 à 9 heures consolide la mémoire et régule l’équilibre endocrinien.',
    'Spanish': 'Dormir 7 a 9 horas consolida la memoria y regula el equilibrio metabólico y endocrino.',
    'Arabic': 'النوم المريح من 7 إلى 9 ساعات يقوي الذاكرة وينظم التوازن الهرموني والأيضي.'
  },
  'Balanced dietary fiber intake promotes gastrointestinal microbiome diversity and lipid profile stability.': {
    'Acholi-Luo': 'Camo cam ma tye ki nyig yat ki pot dek konyo ic me tic maber ki gwoko remo.',
    'Luganda': 'Okulya emmere erimu ebiwuzi biyamba olubuto okukola obulungi n’okukuuma amasavu mu musaayi.',
    'Swahili': 'Ulaji wa vyakula vyenye nyuzinyuzi huboresha mfumo wa mmeng’enyo na kudhibiti mafuta mwilini.',
    'Runyankole-Rukiga': 'Okurya ebyokurya ebirimu ebihuzi biyamba enda kukora gye n’okurinda amashavu g’eshagama.',
    'French': 'Un apport équilibré en fibres soutient le microbiote intestinal et stabilise le bilan lipidique.',
    'Spanish': 'Una ingesta equilibrada de fibra favorece la microbiota intestinal y estabiliza los lípidos.',
    'Arabic': 'تناول الألياف الغذائية المتوازن يدعم صحة الجهاز الهضمي واستقرار دهون الدم.'
  },
  'Routine vital sign telemetry screening prevents silent hypertension and early cardiovascular complications.': {
    'Acholi-Luo': 'Pimo dic pa remo ki cwiny kare ki kare gengo two cwiny ma pe nen oyot.',
    'Luganda': 'Okukebera ebipimo by’omubiri buli kiseera kiziyiza obulwadde bwa puleesa n’omutima.',
    'Swahili': 'Uchunguzi wa mara kwa mara wa vipimo muhimu huzuia shinikizo la damu na matatizo ya moyo.',
    'Runyankole-Rukiga': 'Okupima amagara buri kaire kuzibira endwara z’omutima n’eshagama.',
    'French': 'Le dépistage régulier des constantes vitales prévient l’hypertension silencieuse.',
    'Spanish': 'El control rutinario de signos vitales previene la hipertensión silenciosa y riesgos cardíacos.',
    'Arabic': 'الفحص الدوري للعلامات الحيوية يقي من ارتفاع الضغط الصامت ومضاعفات القلب.'
  },
  'Mindful stress management and deep breathing modulate sympathetic nervous system tone and cortisol levels.': {
    'Acholi-Luo': 'Yweyo malac ki kweyo cwiny konyo kom me bedo mot ki dwoko piny par.',
    'Luganda': 'Okukkakkanya ebirowoozo n’okussa omukka ogw’omunda biyamba obwongo okukkakkana.',
    'Swahili': 'Kudhibiti msongo wa mawazo na kupumua kwa kina hutuliza mfumo wa neva na kupunguza kortisoli.',
    'Runyankole-Rukiga': 'Okutereeza ebiteekateeko n’okuhumura gye biyamba obwongo kuhuumura.',
    'French': 'La gestion du stress et la respiration profonde apaisent le système nerveux et le cortisol.',
    'Spanish': 'Manejar el estrés y respirar profundo regula el sistema nervioso simpático y el cortisol.',
    'Arabic': 'إدارة التوتر والتنفس العميق يهدئان الجهاز العصبي ويخففان مستوى الكورتيزول.'
  },
  'Regular physical stretching preserves joint articulation, muscle tone, and microvascular blood circulation.': {
    'Acholi-Luo': 'Ywayo kom kare ki kare jingo cogo, ler kom, ki mol pa remo maber.',
    'Luganda': 'Okugolola emisuwa n’ebinywa buli kiseera kikuuma ennyingo n’okutambula kw’omusaayi.',
    'Swahili': 'Kunyoosha mwili mara kwa mara huhifadhi viungo, misuli na mzunguko mzuri wa damu.',
    'Runyankole-Rukiga': 'Okugorora omubiri buri kaire kukuuma engingo n’okutambura kw’eshagama.',
    'French': 'Les étirements réguliers préservent la souplesse articulaire et la microcirculation.',
    'Spanish': 'El estiramiento regular preserva las articulaciones, el tono muscular y la circulación.',
    'Arabic': 'تمارين التمدد المنتظمة تحافظ على مرونة المفاصل وقوة العضلات والدورة الدموية.'
  },
  'Routine preventive health checkups and vaccinations establish robust herd immunity and early disease detection.': {
    'Acholi-Luo': 'Ngiyo kom ki gamo yat agweng gengo two ki nongo two con ma peya odoko rac.',
    'Luganda': 'Okwekebeza n’okugemebwa buli kiseera biziyiza endwadde ne bikwata obulwadde nga bukyali.',
    'Swahili': 'Uchunguzi wa kinga na chanjo hujenga kinga imara na kugundua magonjwa mapema.',
    'Runyankole-Rukiga': 'Okwekyebeza n’okugemwa kurinda endwara kandi kureeba oburwaire kare.',
    'French': 'Les bilans préventifs et vaccinations renforcent l’immunité et le dépistage précoce.',
    'Spanish': 'Los chequeos preventivos y vacunas fortalecen la inmunidad y la detección temprana.',
    'Arabic': 'الفحوصات الوقائية والتطعيمات تبني مناعة قوية وتكشف الأمراض مبكراً.'
  },
  'Cardiorespiratory endurance training enhances myocardial efficiency and maximum oxygen uptake (VO2 max).': {
    'Acholi-Luo': 'Tuku ma jingo cwiny ki obwo konyo kom me tiyo ki yamo (oxygen) maber.',
    'Luganda': 'Dduyiro w’omutima n’amawuggwe ayongera amaanyi g’omutima n’okussa omukka ogumala.',
    'Swahili': 'Mazoezi ya uvumilivu wa moyo na mapafu huongeza ufanisi wa moyo na matumizi ya oksijeni.',
    'Runyankole-Rukiga': 'Emyeka y’omutima n’ebihaha eyongyera amaani g’omutima n’okwiha omwuka gye.',
    'French': 'L’entraînement cardiorespiratoire améliore l’efficacité cardiaque et la capacité d’oxygène.',
    'Spanish': 'El entrenamiento cardiorrespiratorio mejora la eficiencia del corazón y el consumo de oxígeno.',
    'Arabic': 'تمارين التحمل القلبي التنفسي تعزز كفاءة القلب واستيعاب الأكسجين.'
  },
  'Maintaining electrolyte equilibrium (sodium, potassium, calcium) ensures optimal neuromuscular electrical impulse conduction.': {
    'Acholi-Luo': 'Gwoko kado ki minerol i kom (sodium, potassium, calcium) konyo ler ki wic me tic maber.',
    'Luganda': 'Okukuuma obwenkanya bw’omunnyo mu mubiri kuyamba ebinywa n’obwongo okukola obulungi.',
    'Swahili': 'Kudumisha usawa wa madini mwilini huhakikisha utendaji bora wa neva na misuli.',
    'Runyankole-Rukiga': 'Okurinda oburinganiza bw’omwonyo omu mubiri kiyamba emitsi n’ebinywa kukora gye.',
    'French': 'L’équilibre électrolytique assure une conduction neuromusculaire optimale.',
    'Spanish': 'El equilibrio de electrolitos asegura una conducción neuromuscular óptima.',
    'Arabic': 'الحفاظ على توازن الأملاح والمعادن يضمن سلامة الإشارات العصبية والعضلية.'
  }
};

function lookupDeepClinicalUiPhrase(phrase: string, langKey: LanguageCode): string | null {
  const direct = DEEP_CLINICAL_UI_PHRASES[phrase]?.[langKey];
  if (direct) return direct;
  return getDeepPhraseLowerMap(langKey).get(phrase.toLowerCase()) || null;
}

const TOKEN_WORD_LEXICON: Partial<Record<LanguageCode, Record<string, string>>> = {
  'Acholi-Luo': {
    the: '', a: '', an: '', is: 'tye', are: 'tye', be: 'bedo', of: 'me', for: 'pi', to: 'bot',
    and: 'ki', or: 'onongo', in: 'i', on: 'i kom', with: 'ki', without: 'labongo', your: 'ni', my: 'na',
    our: 'wa', all: 'ducu', this: 'man', that: 'meno', from: 'ki bot', by: 'ki', at: 'i',
    health: 'yotkom', healthy: 'yotkom maber', medical: 'me yat', clinical: 'me ot yat', care: 'gwoko',
    patient: 'latwo', patients: 'lutwo', doctor: 'daktari', doctors: 'ludaktar', nurse: 'nasi',
    hospital: 'ot yat', clinic: 'ot yat', pharmacy: 'duka me yat', medicine: 'yat', medication: 'yat',
    drug: 'yat', drugs: 'yat', prescription: 'waraga me yat', prescriptions: 'waraga me yat',
    symptom: 'lanyut me two', symptoms: 'lanyut me two', fever: 'lyeto', pain: 'arem', blood: 'remo',
    heart: 'cwiny', pressure: 'dic', rate: 'dwiro', pulse: 'goyo cwiny', oxygen: 'yamo',
    temperature: 'lyeto kom', weight: 'pek', height: 'bor', sleep: 'nino', water: 'pii', food: 'cam',
    step: 'tyel', steps: 'tyele', today: 'tin', daily: 'nino ducu', weekly: 'cabit ducu',
    emergency: 'peko ma oyot', urgent: 'oyotoyot', alert: 'ciko', alarm: 'olarm', alert_s: 'ciko',
    call: 'goy cim', voice: 'dwan', video: 'video', message: 'kwena', messages: 'kwena',
    chat: 'lok', network: 'kube', server: 'kabedo me kube', room: 'ot', hub: 'kabedo',
    search: 'yeny', filter: 'yer', check: 'ngi', scan: 'ngi', test: 'pimo', lab: 'ot pimo',
    records: 'rekod', record: 'rekod', history: 'lok mukato', report: 'ripot', summary: 'ngec ma cek',
    profile: 'ngec ni', account: 'akaunt', login: 'dony', sign: 'dony', settings: 'ter',
    save: 'gwok', send: 'cwal', submit: 'cwal', cancel: 'juki', close: 'lor', back: 'dok cen',
    next: 'manyen', open: 'yab', view: 'nen', start: 'cak', stop: 'juk', connect: 'kub',
    connected: 'okube', active: 'tye ka tic', live: 'kombedi', offline: 'peke i intanet', online: 'i intanet',
    smart: 'ryek', neural: 'me wic', brain: 'adam', model: 'kodi', training: 'pwonyo', train: 'pwony',
    language: 'leb', translate: 'lok leb', translation: 'loko leb', update: 'yub', download: 'gam',
    upload: 'ket malo', delete: 'kwany', edit: 'yub', verify: 'moko', verification: 'moko ada',
    code: 'namba', password: 'nyig mung', security: 'gwoko kuc', biometric: 'me kom', crystal: 'kristal',
    quick: 'oyot', actions: 'tic', assistant: 'lakony', guide: 'yo', help: 'kony', status: 'kit ma tye',
    monitor: 'ngiyo', tracker: 'lanyut', sensor: 'masini pimo', sensors: 'masini pimo',
    normal: 'maber', high: 'malo', low: 'lapiny', critical: 'rac tutwal', stable: 'mot', ready: 'oyube',
    good: 'maber', morning: 'odiko', afternoon: 'odyeceng', evening: 'otyeno', night: 'dyewor',
    recovery: 'cango', immune: 'gengo two', nutrition: 'cam maber', breathing: 'yweyo'
  },
  'Luganda': {
    the: '', a: '', an: '', is: 'kiri', are: 'biri', of: 'kya', for: 'olwa', to: 'eri',
    and: 'ne', or: 'oba', in: 'mu', on: 'ku', with: 'ne', your: 'yo', my: 'ange', all: 'byonna',
    health: 'obulamu', healthy: 'mulamu', medical: 'eby’obujjanjabi', clinical: 'by’obusawo',
    patient: 'mulwadde', doctor: 'musawo', hospital: 'ddwaliro', pharmacy: 'duuka ly’eddagala',
    medicine: 'eddagala', prescription: 'ekiwandiiko ky’eddagala', symptoms: 'obubonero',
    fever: 'omusujja', pain: 'obulumi', blood: 'omusaayi', heart: 'omutima', pressure: 'puleesa',
    oxygen: 'omukka', temperature: 'ebbugumu', sleep: 'otulo', water: 'amazzi', food: 'emmere',
    steps: 'ebigere', today: 'leero', daily: 'buli lunaku', emergency: 'obulabe obw’amangu',
    urgent: 'by’amangu', alert: 'okulabula', alarm: 'omulanga', call: 'kuba essimu',
    voice: 'eddoboozi', video: 'vidiyo', message: 'obubaka', network: 'omutimbagano',
    search: 'noonya', check: 'kebera', scan: 'kebera', lab: 'labu', records: 'ebiwandiiko',
    history: 'ebyafaayo', profile: 'ebikukwatako', account: 'akawunti', settings: 'enteekateeka',
    save: 'tereka', send: 'wereza', cancel: 'sazaamu', close: 'ggalawo', view: 'laba',
    start: 'tandika', stop: 'lekera awo', connect: 'yunga', active: 'kikola', live: 'kati',
    offline: 'awatali mutimbagano', online: 'ku mutimbagano', smart: 'eky’amagezi',
    language: 'olulimi', verify: 'kakasa', code: 'ennamba', security: 'obukuumi',
    quick: 'amangu', actions: 'ebikolwa', assistant: 'omuyambi', status: 'embeera',
    sensor: 'ekyuma ekipima', sensors: 'ebyuma ebipima', normal: 'kya bulijjo', stable: 'kinywevu'
  },
  'Swahili': {
    the: '', a: '', an: '', is: 'ni', are: 'ni', of: 'ya', for: 'kwa', to: 'kwa',
    and: 'na', or: 'au', in: 'katika', on: 'kwenye', with: 'na', your: 'yako', my: 'yangu', all: 'zote',
    health: 'afya', healthy: 'yenye afya', medical: 'ya matibabu', clinical: 'ya kliniki',
    patient: 'mgonjwa', doctor: 'daktari', hospital: 'hospitali', pharmacy: 'duka la dawa',
    medicine: 'dawa', prescription: 'cheti cha dawa', symptoms: 'dalili', fever: 'homa',
    pain: 'maumivu', blood: 'damu', heart: 'moyo', pressure: 'shinikizo', oxygen: 'oksijeni',
    temperature: 'joto', sleep: 'usingizi', water: 'maji', food: 'chakula', steps: 'hatua',
    today: 'leo', daily: 'kila siku', emergency: 'dharura', urgent: 'haraka', alert: 'tahadhari',
    alarm: 'kengele', call: 'piga simu', voice: 'sauti', video: 'video', message: 'ujumbe',
    network: 'mtandao', search: 'tafuta', check: 'kagua', scan: 'changanua', lab: 'maabara',
    records: 'kumbukumbu', history: 'historia', profile: 'wasifu', account: 'akaunti',
    settings: 'mipangilio', save: 'hifadhi', send: 'tuma', cancel: 'ghairi', close: 'funga',
    view: 'tazama', start: 'anza', stop: 'simamisha', connect: 'unganisha', active: 'inatumika',
    live: 'moja kwa moja', offline: 'nje ya mtandao', online: 'mtandaoni', smart: 'erevu',
    language: 'lugha', verify: 'thibitisha', code: 'msimbo', security: 'usalama',
    quick: 'haraka', actions: 'hatua', assistant: 'msaidizi', status: 'hali',
    sensor: 'kihisi', sensors: 'vihisi', normal: 'kawaida', stable: 'imara'
  },
  'Runyankole-Rukiga': {
    the: '', a: '', an: '', is: 'ni', are: 'ni', of: 'bya', for: 'ahabwa', to: 'ahari',
    and: 'kandi', or: 'oba', in: 'omu', with: 'na', your: 'yaawe', my: 'yangye', all: 'byona',
    health: 'amagara', healthy: 'amagara marungi', medical: 'by’obujanjabi', clinical: 'by’omushaho',
    patient: 'omurwaire', doctor: 'omushaho', hospital: 'eirwariro', pharmacy: 'edduuka ry’emibazi',
    medicine: 'omubazi', symptoms: 'obubonero', fever: 'omushwija', pain: 'obusaasi',
    blood: 'eshagama', heart: 'omutima', water: 'amaizi', sleep: 'oturo', food: 'ebyokurya',
    today: 'erizooba', daily: 'buri izooba', emergency: 'obujurizi bw’ahonaaho', urgent: 'ahonaaho',
    alert: 'okurabura', call: 'teera esimu', voice: 'eiraka', video: 'vidiyo', message: 'obubaka',
    search: 'sherura', check: 'kyebeera', lab: 'laboratori', records: 'ebihandiiko',
    settings: 'enteekateeka', save: 'biika', send: 'tuma', cancel: 'reka', close: 'kiinga',
    connect: 'gaita', active: 'ekukora', live: 'hati', offline: 'hatariho intaneeti',
    online: 'ha intaneeti', smart: 'ry’obwengye', language: 'orurimi', verify: 'hamya',
    security: 'oburinzi', quick: 'ahonaaho', actions: 'ebikorwa', assistant: 'omuyambi'
  },
  'French': {
    the: 'le', a: 'un', an: 'un', is: 'est', are: 'sont', of: 'de', for: 'pour', to: 'à',
    and: 'et', or: 'ou', in: 'dans', with: 'avec', your: 'votre', my: 'mon', all: 'tout',
    health: 'santé', healthy: 'sain', medical: 'médical', clinical: 'clinique',
    patient: 'patient', doctor: 'médecin', hospital: 'hôpital', pharmacy: 'pharmacie',
    medicine: 'médicament', symptoms: 'symptômes', fever: 'fièvre', pain: 'douleur',
    blood: 'sang', heart: 'cœur', pressure: 'pression', oxygen: 'oxygène', temperature: 'température',
    sleep: 'sommeil', water: 'eau', today: 'aujourd’hui', emergency: 'urgence', alert: 'alerte',
    call: 'appeler', voice: 'voix', video: 'vidéo', message: 'message', network: 'réseau',
    search: 'rechercher', check: 'vérifier', lab: 'laboratoire', records: 'dossiers',
    settings: 'paramètres', save: 'enregistrer', send: 'envoyer', cancel: 'annuler', close: 'fermer',
    connect: 'connecter', active: 'actif', live: 'en direct', offline: 'hors ligne',
    online: 'en ligne', smart: 'intelligent', language: 'langue', verify: 'vérifier',
    security: 'sécurité', quick: 'rapide', actions: 'actions', assistant: 'assistant', status: 'statut'
  },
  'Spanish': {
    the: 'el', a: 'un', an: 'un', is: 'es', are: 'son', of: 'de', for: 'para', to: 'a',
    and: 'y', or: 'o', in: 'en', with: 'con', your: 'tu', my: 'mi', all: 'todo',
    health: 'salud', healthy: 'saludable', medical: 'médico', clinical: 'clínico',
    patient: 'paciente', doctor: 'médico', hospital: 'hospital', pharmacy: 'farmacia',
    medicine: 'medicina', symptoms: 'síntomas', fever: 'fiebre', pain: 'dolor',
    blood: 'sangre', heart: 'corazón', pressure: 'presión', oxygen: 'oxígeno',
    today: 'hoy', emergency: 'emergencia', alert: 'alerta', call: 'llamar', voice: 'voz',
    video: 'video', message: 'mensaje', search: 'buscar', check: 'revisar', lab: 'laboratorio',
    records: 'registros', settings: 'ajustes', save: 'guardar', send: 'enviar',
    cancel: 'cancelar', close: 'cerrar', connect: 'conectar', active: 'activo',
    live: 'en vivo', offline: 'sin conexión', online: 'en línea', smart: 'inteligente',
    language: 'idioma', verify: 'verificar', security: 'seguridad', quick: 'rápido', actions: 'acciones'
  }
};

function hasUntranslatedEnglishRemainder(candidate: string, source: string): boolean {
  if (!candidate || candidate.toLowerCase() === source.toLowerCase()) return true;
  const engStop = /\b(the|with|your|from|shortcuts|maintains|reduces|maintaining|assesses|clinical|dashboard)\b/i;
  return engStop.test(candidate);
}

const pendingOnlineSyncQueue = new Set<string>();
let pendingOnlineTimer: number | null = null;
const inflightLangQueues = new Map<LanguageCode, Set<string>>();

function queueOnlineBatchTranslation(trimmed: string, langKey: LanguageCode): void {
  if (typeof window === 'undefined' || !trimmed || trimmed.length > 210) return;
  try {
    if (!navigator.onLine || localStorage.getItem('medical_forced_offline') === 'true') return;
  } catch {
    return;
  }

  const dedupeKey = `${langKey}:::${trimmed}`;
  if (pendingOnlineSyncQueue.has(dedupeKey)) return;
  pendingOnlineSyncQueue.add(dedupeKey);

  let set = inflightLangQueues.get(langKey);
  if (!set) {
    set = new Set<string>();
    inflightLangQueues.set(langKey, set);
  }
  set.add(trimmed);

  if (pendingOnlineTimer !== null) return;
  pendingOnlineTimer = window.setTimeout(async () => {
    pendingOnlineTimer = null;
    const entries = Array.from(inflightLangQueues.entries());
    inflightLangQueues.clear();

    const results = await Promise.allSettled(
      entries.map(async ([targetLang, stringsSet]) => {
        const batch = Array.from(stringsSet).slice(0, 40);
        if (batch.length === 0) return null;
        const res = await fetch('/api/public/translate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ targetLang, texts: batch })
        });
        if (!res.ok) return null;
        const data = await res.json();
        return { targetLang, translatedMap: data?.translations as Record<string, string> | undefined };
      })
    );

    const memCache = getLocalTranslationsCacheMemory();
    let anyChanged = false;
    for (const outcome of results) {
      if (outcome.status !== 'fulfilled' || !outcome.value?.translatedMap) continue;
      const { targetLang, translatedMap } = outcome.value;
      if (!memCache[targetLang]) memCache[targetLang] = {};
      for (const [src, dst] of Object.entries(translatedMap)) {
        if (typeof dst === 'string' && dst.trim() && dst.trim().length <= 240 && !isPoisonedTranslationValue(dst)) {
          const cleanDst = dst.trim();
          memCache[targetLang][src] = cleanDst;
          setTranslateResultCacheEntry(`${targetLang}:::${src}`, cleanDst);
          anyChanged = true;
        }
      }
    }

    if (anyChanged) {
      try {
        localStorage.setItem('local_translations_cache', JSON.stringify(memCache));
      } catch {}
      window.dispatchEvent(new Event('local_translations_updated'));
    }
  }, 180);
}

function getMergedLexiconForLang(langKey: LanguageCode): Record<string, string> {
  const cached = mergedLexiconCache.get(langKey);
  if (cached) return cached;

  const merged: Record<string, string> = {};
  const addFrom = (src?: Record<string, string>) => {
    if (!src) return;
    for (const [k, v] of Object.entries(src)) {
      if (v && !k.includes(' ') && k.length >= 2) {
        merged[k.toLowerCase()] = v;
      }
    }
  };
  addFrom(TOKEN_WORD_LEXICON[langKey]);
  addFrom(UNIVERSAL_PHRASE_GLOSSARY[langKey]);
  addFrom(UI_SCREEN_DICTIONARY[langKey]);
  addFrom(simplifiedOfflineTranslations[langKey]);

  if (langKey === 'Langi') {
    addFrom(TOKEN_WORD_LEXICON['Acholi-Luo']);
  }
  if (langKey === 'Lusoga' || langKey === 'Samia') {
    addFrom(TOKEN_WORD_LEXICON['Luganda']);
  }
  if (langKey === 'Runyoro-Rutooro' || langKey === 'Rukonjo') {
    addFrom(TOKEN_WORD_LEXICON['Runyankole-Rukiga']);
  }

  mergedLexiconCache.set(langKey, merged);
  return merged;
}

function translatePhraseLexicallyOffline(trimmed: string, langKey: LanguageCode): string {
  const lexicon = getMergedLexiconForLang(langKey);
  const tokens = trimmed.split(/(\s+|[.,!?;:/()\-–—])/);
  let replacedCount = 0;

  const outTokens = tokens.map((tok) => {
    if (!tok || /^(\s+|[.,!?;:/()\-–—])$/.test(tok)) return tok;
    if (/^[\d.%°]+$/.test(tok) || /^(Doctorian|Medbot|Gemini|Electron|SMS|SpO2|ECG|HR|BP|EAT|API|AI)$/i.test(tok)) {
      return tok;
    }

    const lower = tok.toLowerCase();
    const direct =
      lexicon[lower] ??
      (lower.endsWith('s') ? lexicon[lower.slice(0, -1)] : undefined) ??
      (lower.endsWith('ing') ? lexicon[lower.slice(0, -3)] : undefined) ??
      (lower.endsWith('ed') ? lexicon[lower.slice(0, -2)] : undefined);

    if (direct !== undefined) {
      replacedCount++;
      if (direct === '') return '';
      if (tok[0] === tok[0].toUpperCase() && tok[0] !== tok[0].toLowerCase()) {
        return direct.charAt(0).toUpperCase() + direct.slice(1);
      }
      return direct;
    }
    return tok;
  });

  if (replacedCount > 0) {
    const joined = outTokens
      .join('')
      .replace(/\s{2,}/g, ' ')
      .replace(/\s+([.,!?;:])/g, '$1')
      .trim();
    if (joined) {
      return joined.charAt(0).toUpperCase() + joined.slice(1);
    }
  }

  return trimmed;
}


