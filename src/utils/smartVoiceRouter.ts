import { runAutonomousOfflineMedicalAI } from './offlineMedicalAI';
import { SUPPORTED_LANGUAGES, normalizeLanguageCode } from './translations';

export type VoiceActionType = 'view' | 'nextgen' | 'popover_lab' | 'event' | 'theme' | 'language' | 'google_research';

export interface SmartVoiceIntent {
  id: string;
  label: string;
  subtitle: string;
  actionType: VoiceActionType;
  target: string;
  category: 'triage' | 'telehealth' | 'diagnostics' | 'pharmacy' | 'system';
  keywords: string[];
  defaultWeight: number;
}

export interface SmartVoiceResolution {
  matched: boolean;
  intent?: SmartVoiceIntent;
  searchQuery?: string;
  confidence: number;
  interpretedSummary?: string;
  offlineAnswer?: string;
  suggestions: SmartVoiceIntent[];
}

export type BrowserVoiceScope = 'all' | 'uganda' | 'who' | 'academic' | 'news' | 'images' | 'videos';

export type BrowserVoiceAction =
  | 'new_tab'
  | 'close_tab'
  | 'reopen_tab'
  | 'split_on'
  | 'split_off'
  | 'bookmark'
  | 'save_offline'
  | 'go_home'
  | 'scroll_down'
  | 'scroll_up'
  | 'read_aloud'
  | 'stop_speaking'
  | 'open_bookmarks'
  | 'open_history'
  | 'open_downloads'
  | 'open_privacy'
  | 'open_settings'
  | 'open_assistant'
  | 'open_agent'
  | 'load_more'
  | 'dark_mode'
  | 'light_mode'
  | 'fullscreen_toggle'
  | 'scope_switch';

export type BrowserVoiceCommand =
  | {
      kind: 'search';
      query: string;
      scope: BrowserVoiceScope;
      mode: 'digest' | 'ai';
      readAloud?: boolean;
      newTab?: boolean;
      confidence: number;
      summary: string;
    }
  | {
      kind: 'open_url';
      url: string;
      title: string;
      inSplit?: boolean;
      confidence: number;
      summary: string;
    }
  | {
      kind: 'browser_action';
      action: BrowserVoiceAction;
      scope?: BrowserVoiceScope;
      confidence: number;
      summary: string;
    };

const INTEREST_STORAGE_KEY = 'doctorian_user_interests_v1';

export const VOICE_INTENTS: SmartVoiceIntent[] = [
  {
    id: 'ai_nexus',
    label: 'Medbot AI',
    subtitle: 'Offline & live AI doctor',
    actionType: 'view',
    target: 'ai_nexus',
    category: 'triage',
    keywords: [
      'medbot',
      'med bot',
      'care ai',
      'ai',
      'bot',
      'chat',
      'ask doctor',
      'musawo',
      'daktari',
      'omushaho',
      'help me',
      'consultation',
      'advice'
    ],
    defaultWeight: 10
  },
  {
    id: 'symptoms',
    label: 'Symptom Triage',
    subtitle: 'Check fever, pain, cough',
    actionType: 'view',
    target: 'symptoms',
    category: 'triage',
    keywords: [
      'symptom',
      'symptoms',
      'triage',
      'check symptoms',
      'fever',
      'headache',
      'cough',
      'pain',
      'sick',
      'malaria',
      'rash',
      'omusujja',
      'homa',
      'omutwe',
      'diagnose'
    ],
    defaultWeight: 9
  },
  {
    id: 'app_medics',
    label: 'E-Pharmacy',
    subtitle: 'Order safe medicines',
    actionType: 'view',
    target: 'app_medics',
    category: 'pharmacy',
    keywords: [
      'pharmacy',
      'e-pharmacy',
      'epharmacy',
      'medics',
      'buy medicine',
      'order medicine',
      'drugs',
      'medicine',
      'coartem',
      'paracetamol',
      'panadol',
      'refill',
      'dawa',
      'eddagala'
    ],
    defaultWeight: 8
  },
  {
    id: 'server_network',
    label: 'Chat',
    subtitle: 'Direct & group messaging + offline mesh',
    actionType: 'view',
    target: 'server_network',
    category: 'telehealth',
    keywords: [
      'chat',
      'group chat',
      'group',
      'whatsapp',
      'messenger',
      'community chat',
      'team chat',
      'sms',
      'message',
      'messages',
      'text doctor',
      'send sms',
      'network',
      'friend request',
      'chat doctor',
      'sms hub',
      'ujumbe',
      'obubaka'
    ],
    defaultWeight: 8
  },
  {
    id: 'video_call',
    label: 'Video Clinic',
    subtitle: 'Live clinical video call',
    actionType: 'event',
    target: 'doctorian-open-video-call',
    category: 'telehealth',
    keywords: [
      'video call',
      'video clinic',
      'video',
      'start video',
      'call doctor',
      'join call',
      'telehealth',
      'video consult',
      'camera call',
      'face call',
      'doctor video'
    ],
    defaultWeight: 7
  },
  {
    id: 'voice_call',
    label: 'Voice Call',
    subtitle: 'Doctor audio call & SMS',
    actionType: 'event',
    target: 'doctorian-open-voice-call',
    category: 'telehealth',
    keywords: [
      'voice call',
      'audio call',
      'phone call',
      'simu',
      'essimu'
    ],
    defaultWeight: 6
  },
  {
    id: 'doctor_alarm',
    label: 'Ring Doctor Alarm',
    subtitle: 'Trigger loud Doctor call alarm',
    actionType: 'event',
    target: 'doctorian-trigger-doctor-alarm',
    category: 'telehealth',
    keywords: [
      'ring doctor',
      'doctor alarm',
      'call doctor alarm',
      'alert doctor',
      'wake doctor',
      'yita omusawo',
      'musawo alarm',
      'doctor ring'
    ],
    defaultWeight: 8
  },
  {
    id: 'mentor_alarm',
    label: 'Patient Mentor Alarm',
    subtitle: 'Ring Patient Mentor & SMS',
    actionType: 'event',
    target: 'doctorian-trigger-mentor-alarm',
    category: 'telehealth',
    keywords: [
      'patient mentor',
      'mentor alarm',
      'ring mentor',
      'call mentor',
      'alert mentor',
      'caregiver alarm',
      'call caregiver',
      'yita omulabirizi'
    ],
    defaultWeight: 8
  },
  {
    id: 'monitor',
    label: 'Bio-Telemetry',
    subtitle: 'Heart rate, BP & SpO2',
    actionType: 'view',
    target: 'monitor',
    category: 'diagnostics',
    keywords: [
      'monitor',
      'vitals',
      'telemetry',
      'heart rate',
      'heart',
      'bpm',
      'spo2',
      'oxygen',
      'blood pressure',
      'bp',
      'ecg',
      'sensor',
      'pulesa',
      'mutima'
    ],
    defaultWeight: 7
  },
  {
    id: 'optical_pulse',
    label: 'Optical Scan',
    subtitle: 'Contactless camera rPPG',
    actionType: 'nextgen',
    target: 'optical_pulse',
    category: 'diagnostics',
    keywords: ['camera pulse', 'optical', 'optical scan', 'rppg', 'pulse scan', 'face scan', 'camera'],
    defaultWeight: 6
  },
  {
    id: 'stethoscope',
    label: 'Stethoscope',
    subtitle: 'Heart & lung acoustics',
    actionType: 'nextgen',
    target: 'stethoscope',
    category: 'diagnostics',
    keywords: ['stethoscope', 'acoustic', 'lung sound', 'heart sound', 'chest sound', 'breathing'],
    defaultWeight: 5
  },
  {
    id: 'vocal_biomarker',
    label: 'Vocal Lab',
    subtitle: 'Respiratory voice test',
    actionType: 'nextgen',
    target: 'vocal_biomarker',
    category: 'diagnostics',
    keywords: ['vocal', 'biomarker', 'voice check', 'cough test', 'throat'],
    defaultWeight: 4
  },
  {
    id: 'ambient_scribe',
    label: 'Ambient Scribe',
    subtitle: 'Auto SOAP clinical notes',
    actionType: 'view',
    target: 'ambient_scribe',
    category: 'diagnostics',
    keywords: ['scribe', 'soap', 'clinical note', 'notes', 'dictate', 'transcribe'],
    defaultWeight: 5
  },
  {
    id: 'records',
    label: 'Medical Vault',
    subtitle: '1GB records & history',
    actionType: 'view',
    target: 'records',
    category: 'pharmacy',
    keywords: ['records', 'vault', '1gb', 'storage', 'documents', 'files', 'charts', 'history', 'reports'],
    defaultWeight: 6
  },
  {
    id: 'diagnostic_lab',
    label: 'Lab Analyser',
    subtitle: 'mRDT, CBC & urine labs',
    actionType: 'view',
    target: 'diagnostic_lab',
    category: 'diagnostics',
    keywords: ['lab', 'diagnostic lab', 'blood test', 'mrdt', 'cbc', 'test results', 'urine test'],
    defaultWeight: 5
  },
  {
    id: 'meds',
    label: 'Prescriptions',
    subtitle: 'Dosages & Rx schedule',
    actionType: 'view',
    target: 'meds',
    category: 'pharmacy',
    keywords: ['prescription', 'prescriptions', 'rx', 'pills', 'meds', 'dosage schedule'],
    defaultWeight: 5
  },
  {
    id: 'clinical_roadmap',
    label: 'Appointments',
    subtitle: 'Schedule clinic visits',
    actionType: 'view',
    target: 'clinical_roadmap',
    category: 'telehealth',
    keywords: ['appointment', 'appointments', 'schedule', 'visit', 'book doctor', 'calendar'],
    defaultWeight: 5
  },
  {
    id: 'emergency',
    label: 'Emergency SOS',
    subtitle: '999 / 112 rapid alert',
    actionType: 'view',
    target: 'emergency',
    category: 'triage',
    keywords: ['emergency', 'sos', 'ambulance', '999', '112', 'urgent', 'critical'],
    defaultWeight: 6
  },
  {
    id: 'smart_watch',
    label: 'Smart Watch',
    subtitle: 'Wearable & BLE link',
    actionType: 'view',
    target: 'smart_watch',
    category: 'diagnostics',
    keywords: ['watch', 'smart watch', 'wearable', 'bluetooth', 'ble', 'band'],
    defaultWeight: 4
  },
  {
    id: 'qr_pass',
    label: 'QR Health Pass',
    subtitle: 'Offline emergency QR',
    actionType: 'popover_lab',
    target: 'qr',
    category: 'system',
    keywords: ['qr', 'qr pass', 'barcode', 'scan id', 'emergency pass'],
    defaultWeight: 4
  },
  {
    id: 'bedside_calc',
    label: 'MAP & Dose Calc',
    subtitle: 'Bedside clinical math',
    actionType: 'popover_lab',
    target: 'calc',
    category: 'diagnostics',
    keywords: ['calculator', 'calc', 'map', 'dose', 'dosage calculator', 'weight calc'],
    defaultWeight: 4
  },
  {
    id: 'billing',
    label: 'Plans & Billing',
    subtitle: 'Storage & mobile money',
    actionType: 'view',
    target: 'billing',
    category: 'system',
    keywords: ['billing', 'plan', 'upgrade', 'subscription', 'pay', 'mobile money', 'storage plan'],
    defaultWeight: 4
  },
  {
    id: 'download_app',
    label: 'Install App',
    subtitle: 'Offline Android & Windows app',
    actionType: 'event',
    target: 'doctorian-open-install-modal',
    category: 'system',
    keywords: ['install', 'download', 'download app', 'offline app', 'android app', 'windows app', 'play store'],
    defaultWeight: 4
  },
  {
    id: 'settings',
    label: 'Account',
    subtitle: 'Profile, theme & language',
    actionType: 'view',
    target: 'settings',
    category: 'system',
    keywords: ['account', 'settings', 'profile', 'preferences', 'language'],
    defaultWeight: 5
  },
  {
    id: 'home',
    label: 'Dashboard',
    subtitle: 'Main clinical overview',
    actionType: 'view',
    target: 'home',
    category: 'system',
    keywords: ['home', 'dashboard', 'main', 'start', 'ewaka', 'nyumbani', 'omuka'],
    defaultWeight: 5
  },
  {
    id: 'theme_dark',
    label: 'Dark Mode',
    subtitle: 'Switch to night theme',
    actionType: 'theme',
    target: 'dark',
    category: 'system',
    keywords: ['dark mode', 'night mode', 'dark theme', 'turn on dark'],
    defaultWeight: 2
  },
  {
    id: 'theme_light',
    label: 'Light Mode',
    subtitle: 'Switch to daylight theme',
    actionType: 'theme',
    target: 'light',
    category: 'system',
    keywords: ['light mode', 'day mode', 'light theme', 'turn on light'],
    defaultWeight: 2
  },
  {
    id: 'read_vitals',
    label: 'Read Live Vitals',
    subtitle: 'Speak heart rate, BP & SpO2',
    actionType: 'event',
    target: 'doctorian-read-vitals',
    category: 'diagnostics',
    keywords: ['read vitals', 'my vitals', 'what is my heart rate', 'what is my bp', 'check my vitals', 'speak vitals'],
    defaultWeight: 7
  },
  {
    id: 'go_offline',
    label: 'Offline Mode',
    subtitle: 'Switch app to offline mode',
    actionType: 'event',
    target: 'doctorian-toggle-offline',
    category: 'system',
    keywords: ['offline mode', 'go offline', 'work offline', 'online mode', 'go online'],
    defaultWeight: 3
  },
  {
    id: 'google_research',
    label: 'Doctorian World Search',
    subtitle: 'Search all global web, news, scholarly papers, books & clinical sources',
    actionType: 'google_research',
    target: 'biomatic',
    category: 'diagnostics',
    keywords: [
      'google',
      'search google',
      'google search',
      'world search',
      'web search',
      'search web',
      'search everything',
      'look up',
      'find links',
      'research engine',
      'explain online',
      'google links'
    ],
    defaultWeight: 10
  },
  {
    id: 'biomatic',
    label: 'Research & Literature Hub',
    subtitle: 'Clinical studies, PubMed, Google search & guidelines',
    actionType: 'view',
    target: 'biomatic',
    category: 'diagnostics',
    keywords: [
      'research',
      'research hub',
      'biomatic',
      'literature',
      'pubmed',
      'journal',
      'journals',
      'clinical trials',
      'guidelines',
      'study',
      'studies',
      'search engine'
    ],
    defaultWeight: 8
  },
  {
    id: 'specialist',
    label: 'Specialist Directory',
    subtitle: 'Connect with verified specialists',
    actionType: 'view',
    target: 'specialist',
    category: 'telehealth',
    keywords: ['specialist', 'specialists', 'referral', 'cardiologist', 'pediatrician', 'find doctor', 'consult specialist'],
    defaultWeight: 6
  },
  {
    id: 'doctors_dashboard',
    label: 'Doctor Workstation',
    subtitle: 'Clinician triage & Rx console',
    actionType: 'view',
    target: 'doctors_dashboard',
    category: 'telehealth',
    keywords: ['doctor portal', 'doctors dashboard', 'clinician portal', 'workstation', 'doctor workspace'],
    defaultWeight: 5
  },
  {
    id: 'neuro',
    label: 'Neural & Cognitive Research',
    subtitle: 'Brain research & cognitive literature in Research Hub',
    actionType: 'view',
    target: 'biomatic',
    category: 'diagnostics',
    keywords: ['neuro', 'neural lab', 'brain', 'cognitive', 'memory', 'cognis', 'brain research'],
    defaultWeight: 5
  },
  {
    id: 'vitality',
    label: 'Vitality & Metabolic Matrix',
    subtitle: 'Biological age & circadian energy',
    actionType: 'view',
    target: 'vitality',
    category: 'diagnostics',
    keywords: ['vitality', 'metabolic', 'longevity', 'biological age', 'energy matrix'],
    defaultWeight: 4
  },
  {
    id: 'genomic_longevity',
    label: 'Genomic Research Core',
    subtitle: 'DNA & precision medicine protocols',
    actionType: 'view',
    target: 'genomic_longevity',
    category: 'diagnostics',
    keywords: ['genomic', 'dna', 'genetics', 'epigenetic', 'precision medicine'],
    defaultWeight: 4
  },
  {
    id: 'health_trace',
    label: 'Health Progress Timeline',
    subtitle: 'Longitudinal biomarker history',
    actionType: 'view',
    target: 'health_trace',
    category: 'diagnostics',
    keywords: ['health trace', 'timeline', 'progress', 'biomarker history', 'trends'],
    defaultWeight: 5
  },
  {
    id: 'illustrator',
    label: '3D Medical Illustrator',
    subtitle: '3D anatomy & surgical animations',
    actionType: 'view',
    target: 'illustrator',
    category: 'diagnostics',
    keywords: ['3d', 'anatomy', 'illustrator', 'medical animation', 'organs', 'diagram'],
    defaultWeight: 4
  },
  {
    id: 'biosecurity',
    label: 'Biometric & 2FA Vault',
    subtitle: 'Passkeys, 2FA & zero-knowledge privacy',
    actionType: 'view',
    target: 'biosecurity',
    category: 'system',
    keywords: ['biosecurity', '2fa', 'two factor', 'passkey', 'biometric', 'security vault', 'privacy lock'],
    defaultWeight: 5
  },
  {
    id: 'profile',
    label: 'Medical Identity Profile',
    subtitle: 'Blood type, allergies & emergency contacts',
    actionType: 'view',
    target: 'profile',
    category: 'system',
    keywords: ['my profile', 'medical profile', 'allergies', 'blood type', 'emergency contacts'],
    defaultWeight: 5
  },
  {
    id: 'fitness',
    label: 'Fitness & Cardio Protocols',
    subtitle: 'Exercise & VO2 conditioning',
    actionType: 'view',
    target: 'fitness',
    category: 'diagnostics',
    keywords: ['fitness', 'exercise', 'workout', 'vo2', 'cardio protocol'],
    defaultWeight: 4
  },
  {
    id: 'systems_hub',
    label: 'Systems Intelligence Hub',
    subtitle: 'Quick launcher & module matrix',
    actionType: 'view',
    target: 'systems_hub',
    category: 'system',
    keywords: ['systems hub', 'all modules', 'app hub', 'command matrix', 'tools list'],
    defaultWeight: 4
  },
  {
    id: 'gsm_sms_gateway',
    label: 'SMS & GSM Relay',
    subtitle: 'Offline cellular emergency relay',
    actionType: 'view',
    target: 'gsm_sms_gateway',
    category: 'telehealth',
    keywords: ['gsm', 'sms gateway', 'modem', 'at commands', 'sms relay'],
    defaultWeight: 4
  },
  {
    id: 'features',
    label: 'Clinical Features',
    subtitle: 'Full Doctorian capability tour',
    actionType: 'view',
    target: 'features',
    category: 'system',
    keywords: ['features', 'capabilities', 'tour', 'what can you do'],
    defaultWeight: 3
  },
  {
    id: 'admin',
    label: 'Hospital Admin Console',
    subtitle: 'System oversight & Hospital AI manager',
    actionType: 'view',
    target: 'admin',
    category: 'system',
    keywords: ['admin', 'administrator', 'hospital admin', 'directorate', 'ai model manager'],
    defaultWeight: 4
  },
  {
    id: 'about',
    label: 'About Doctorian',
    subtitle: 'Architecture & clinical standards',
    actionType: 'view',
    target: 'about',
    category: 'system',
    keywords: ['about', 'architecture', 'platform info', 'documentation'],
    defaultWeight: 2
  },
  {
    id: 'privacy',
    label: 'Privacy & DPPA 2019',
    subtitle: 'Uganda DPPA data protection policy',
    actionType: 'view',
    target: 'privacy',
    category: 'system',
    keywords: ['privacy', 'privacy policy', 'dppa', 'data protection'],
    defaultWeight: 2
  },
  {
    id: 'terms',
    label: 'Terms of Service',
    subtitle: 'Clinical & telehealth terms',
    actionType: 'view',
    target: 'terms',
    category: 'system',
    keywords: ['terms', 'terms of service', 'legal', 'agreement'],
    defaultWeight: 2
  },
  {
    id: 'tumor_board',
    label: 'AI Tumor Board',
    subtitle: 'Multi-specialist oncology consensus',
    actionType: 'nextgen',
    target: 'tumor_board',
    category: 'diagnostics',
    keywords: ['tumor board', 'oncology', 'cancer consensus'],
    defaultWeight: 3
  },
  {
    id: 'organ_twin',
    label: '4D Organ Twin',
    subtitle: 'Interactive organ digital twin',
    actionType: 'nextgen',
    target: 'organ_twin',
    category: 'diagnostics',
    keywords: ['organ twin', 'digital twin', '4d heart'],
    defaultWeight: 3
  },
  {
    id: 'offline_mesh',
    label: 'Hospital AI Server',
    subtitle: 'Local hospital AI & offline packs',
    actionType: 'nextgen',
    target: 'offline_mesh',
    category: 'system',
    keywords: ['hospital ai', 'language packs', 'translation packs', 'afrislm', 'sunbird', 'local server'],
    defaultWeight: 4
  },
  {
    id: 'marian_translator',
    label: 'Offline Translation Engine',
    subtitle: 'Manage & test clinical translation packs',
    actionType: 'event',
    target: 'doctorian-open-marian',
    category: 'system',
    keywords: ['translator', 'translation engine', 'marian', 'voice translate', 'translate text'],
    defaultWeight: 5
  },
  {
    id: 'open_alerts',
    label: 'Notifications & Alarms',
    subtitle: 'View live clinical notifications',
    actionType: 'event',
    target: 'doctorian-open-alerts',
    category: 'system',
    keywords: ['notifications', 'alerts', 'alarms', 'bell'],
    defaultWeight: 4
  },
  {
    id: 'open_search',
    label: 'Full System Search',
    subtitle: 'Search across every Doctorian page',
    actionType: 'event',
    target: 'doctorian-open-search',
    category: 'system',
    keywords: ['search app', 'global search', 'find page'],
    defaultWeight: 4
  }
];

interface InterestMap {
  [id: string]: {
    count: number;
    lastUsed: number;
  };
}

function readInterestMap(): InterestMap {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(INTEREST_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function recordUserInterest(intentOrViewId: string): void {
  if (typeof window === 'undefined' || !intentOrViewId) return;
  try {
    const matched = VOICE_INTENTS.find((it) => it.id === intentOrViewId || it.target === intentOrViewId);
    const key = matched ? matched.id : intentOrViewId;
    const map = readInterestMap();
    const prev = map[key] || { count: 0, lastUsed: 0 };
    map[key] = {
      count: prev.count + 1,
      lastUsed: Date.now()
    };
    localStorage.setItem(INTEREST_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage quota errors
  }
}

export function getUserInterestScore(intent: SmartVoiceIntent): number {
  const map = readInterestMap();
  const entry = map[intent.id] || map[intent.target];
  if (!entry) return intent.defaultWeight;
  const ageHours = Math.max(0, (Date.now() - entry.lastUsed) / (1000 * 60 * 60));
  const recencyBoost = ageHours < 24 ? 6 : ageHours < 168 ? 3 : 1;
  return intent.defaultWeight + Math.min(25, entry.count * 2.5) + recencyBoost;
}

export function getInterestRankedCommands(limit = 6): SmartVoiceIntent[] {
  return [...VOICE_INTENTS]
    .filter((i) => i.actionType !== 'theme')
    .sort((a, b) => getUserInterestScore(b) - getUserInterestScore(a))
    .slice(0, limit);
}

export function getVoiceIntentById(intentId: string): SmartVoiceIntent | undefined {
  if (!intentId) return undefined;
  return VOICE_INTENTS.find((it) => it.id === intentId || it.target === intentId);
}

export function getTopUserInterestIds(limit = 5): string[] {
  return getInterestRankedCommands(limit).map((it) => it.id);
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  const curr = new Array<number>(b.length + 1);
  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= b.length; j++) prev[j] = curr[j];
  }
  return prev[b.length];
}

function cleanCommandPhrase(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^\w\s-]/g, ' ')
    .replace(/\b(please|open|launch|start|go to|navigate to|show me|show|take me to|check my|check|i want to|i want|switch to|use)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function phoneticNorm(s: string): string {
  return s.replace(/ph/g, 'f').replace(/ck/g, 'k').replace(/z/g, 's');
}

export function getSmartVoiceSuggestions(partialInput: string, limit = 5): SmartVoiceIntent[] {
  const cleaned = cleanCommandPhrase(partialInput);
  if (!cleaned) {
    return getInterestRankedCommands(limit);
  }
  const tokens = cleaned.split(' ').filter(Boolean);
  const scored = VOICE_INTENTS.map((intent) => {
    let score = 0;
    const labelLow = intent.label.toLowerCase();
    const subLow = intent.subtitle.toLowerCase();
    if (labelLow.startsWith(cleaned) || intent.keywords.some((k) => k.startsWith(cleaned))) {
      score += 45;
    }
    if (labelLow.includes(cleaned) || subLow.includes(cleaned)) {
      score += 30;
    }
    for (const kw of intent.keywords) {
      if (cleaned.includes(kw)) score += 35;
      else if (kw.includes(cleaned) && cleaned.length >= 2) score += 22;
      const kwPhon = phoneticNorm(kw.split(' ')[0]);
      for (const tok of tokens) {
        if (tok.length < 2) continue;
        const tokPhon = phoneticNorm(tok);
        if (kw === tok || kwPhon === tokPhon) score += 28;
        else if (kw.includes(tok) || kwPhon.includes(tokPhon)) score += 14;
        else if (tok.length >= 4 && levenshtein(tokPhon, kwPhon) <= 1) score += 18;
      }
    }
    score += getUserInterestScore(intent) * 0.25;
    return { intent, score };
  })
    .filter((s) => s.score > 8)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((s) => s.intent);

  return scored.length > 0 ? scored : getInterestRankedCommands(limit);
}

export function extractGoogleSearchQuery(rawInput: string): string {
  const stripped = rawInput
    .trim()
    .replace(/^(please\s+)?(open|run|search|look\s*up|find|google|research|explain)\s+(on\s+google\s+|google\s+|the\s+web\s+|online\s+)?(for|about)?\s*/i, '')
    .replace(/\b(on\s+google|in\s+google|google\s+links|and\s+explain(\s+it)?(\s+in\s+research(\s+hub)?)?)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  return stripped || rawInput.trim();
}

export function searchAppEverything(query: string, limit = 8): SmartVoiceIntent[] {
  const q = cleanCommandPhrase(query);
  if (!q) return getInterestRankedCommands(limit);
  const low = query.trim().toLowerCase();
  const tokens = q.split(' ').filter(Boolean);

  return VOICE_INTENTS.map((intent) => {
    let score = 0;
    const labelLow = intent.label.toLowerCase();
    const subLow = intent.subtitle.toLowerCase();
    if (labelLow === low || labelLow === q) score += 120;
    else if (labelLow.includes(q) || labelLow.includes(low)) score += 65;
    if (subLow.includes(q) || subLow.includes(low)) score += 35;

    for (const kw of intent.keywords) {
      if (low === kw || q === kw) score += 90;
      else if (low.includes(kw) || kw.includes(q)) score += 40;
      for (const tok of tokens) {
        if (tok.length < 2) continue;
        if (kw.includes(tok) || labelLow.includes(tok)) score += 20;
        else if (tok.length >= 4 && levenshtein(phoneticNorm(tok), phoneticNorm(kw.split(' ')[0])) <= 1) {
          score += 14;
        }
      }
    }
    return { intent, score };
  })
    .filter((entry) => entry.score >= 16)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((entry) => entry.intent);
}

export function resolveSmartVoiceCommand(rawInput: string, activeLanguage = 'English'): SmartVoiceResolution {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      matched: false,
      confidence: 0,
      suggestions: getInterestRankedCommands(5)
    };
  }

  const low = trimmed.toLowerCase();

  // 0. Direct Google Web Search & Research Hub Explanation Intent
  const explicitGoogleTrigger =
    /\b(google|web search|online search|find links|google links|research hub|explain .* research)\b/i.test(low) ||
    /^(google|research|search web|look up)\b/i.test(low);
  if (explicitGoogleTrigger) {
    const googleIntent = VOICE_INTENTS.find((it) => it.id === 'google_research');
    const cleanQuery = extractGoogleSearchQuery(trimmed);
    if (googleIntent && cleanQuery) {
      recordUserInterest('google_research');
      return {
        matched: true,
        intent: googleIntent,
        searchQuery: cleanQuery,
        confidence: 0.96,
        interpretedSummary: `Search Google & explain "${cleanQuery}" in Research Hub`,
        suggestions: getSmartVoiceSuggestions(cleanQuery, 4)
      };
    }
  }

  // 1. Direct spoken language switching (e.g. "switch to Luganda", "speak Swahili")
  if (/\b(language|speak|translate|switch to|use)\b/.test(low) || SUPPORTED_LANGUAGES.some((l) => low === l.code.toLowerCase())) {
    const foundLang = SUPPORTED_LANGUAGES.find((l) => {
      const codeLow = l.code.toLowerCase();
      const parts = codeLow.split(/[-\s]/);
      return low.includes(codeLow) || parts.some((p) => p.length >= 4 && low.includes(p)) || low.includes(l.nativeLabel.toLowerCase());
    });
    if (foundLang) {
      const syntheticIntent: SmartVoiceIntent = {
        id: `lang_${foundLang.code}`,
        label: `Language: ${foundLang.nativeLabel}`,
        subtitle: 'Switch full app language',
        actionType: 'language',
        target: foundLang.code,
        category: 'system',
        keywords: [foundLang.code.toLowerCase()],
        defaultWeight: 10
      };
      return {
        matched: true,
        intent: syntheticIntent,
        confidence: 1,
        interpretedSummary: `Switch full app display language to ${foundLang.nativeLabel}`,
        suggestions: getInterestRankedCommands(4)
      };
    }
  }

  // 2. Score all clinical & navigation intents with user interest tie-breaking
  const cleaned = cleanCommandPhrase(trimmed);
  const tokens = (cleaned || low).split(/\s+/).filter(Boolean);
  let bestIntent: SmartVoiceIntent | undefined;
  let bestScore = 0;

  for (const intent of VOICE_INTENTS) {
    let score = 0;
    for (const kw of intent.keywords) {
      const kwPhon = phoneticNorm(kw);
      if (low === kw || cleaned === kw || phoneticNorm(cleaned) === kwPhon) {
        score += 100;
      } else if (low.includes(kw) || phoneticNorm(low).includes(kwPhon)) {
        score += 50 + kw.length;
      } else {
        for (const tok of tokens) {
          if (tok.length < 2) continue;
          const tokPhon = phoneticNorm(tok);
          const kwHeadPhon = phoneticNorm(kw.split(' ')[0]);
          if (kw === tok || kwHeadPhon === tokPhon) score += 45;
          else if ((kw.includes(tok) || kwHeadPhon.includes(tokPhon)) && tok.length >= 3) score += 22;
          else if (tok.length >= 4) {
            const dist = levenshtein(tokPhon, kwHeadPhon);
            if (dist <= 1) score += 30;
            else if (dist === 2 && tok.length >= 6) score += 19;
          }
        }
      }
    }

    if (score > 0) {
      // Personal user interest boost so frequent modules win ties
      score += Math.min(18, getUserInterestScore(intent) * 0.6);
      if (score > bestScore) {
        bestScore = score;
        bestIntent = intent;
      }
    }
  }

  if (bestIntent && bestScore >= 18) {
    recordUserInterest(bestIntent.id);
    return {
      matched: true,
      intent: bestIntent,
      confidence: Math.min(1, bestScore / 70),
      interpretedSummary: `Open ${bestIntent.label} (${bestIntent.subtitle})`,
      suggestions: getSmartVoiceSuggestions(trimmed, 4)
    };
  }

  // Offline / Always-On Clinical Question Resolution right inside Voice Command!
  const isQuestionPhrase =
    trimmed.includes('?') ||
    /^(what|how|why|when|where|can|should|is|does|njagala okumanya|nina|ninaki|niambie)\b/i.test(trimmed);

  if (isQuestionPhrase || tokens.length >= 3) {
    const canonicalLang = normalizeLanguageCode(activeLanguage);
    const offlineAnswer = runAutonomousOfflineMedicalAI(trimmed, canonicalLang)
      .replace(/[*_`#]/g, '')
      .trim();
    return {
      matched: false,
      confidence: 0.72,
      interpretedSummary: `Clinical health question interpreted in ${canonicalLang}`,
      offlineAnswer,
      suggestions: getSmartVoiceSuggestions(trimmed, 4)
    };
  }

  if (bestIntent && bestScore >= 12) {
    recordUserInterest(bestIntent.id);
    return {
      matched: true,
      intent: bestIntent,
      confidence: Math.min(0.85, bestScore / 60),
      interpretedSummary: `Launch ${bestIntent.label} based on your frequent interest`,
      suggestions: getSmartVoiceSuggestions(trimmed, 4)
    };
  }

  return {
    matched: false,
    confidence: 0.65,
    interpretedSummary: 'Clinical knowledge interpretation via offline Medbot engine',
    offlineAnswer: runAutonomousOfflineMedicalAI(trimmed, normalizeLanguageCode(activeLanguage))
      .replace(/[*_`#]/g, '')
      .trim(),
    suggestions: getSmartVoiceSuggestions(trimmed, 5)
  };
}

const KNOWN_VOICE_SITES: Array<{ aliases: string[]; url: string; title: string }> = [
  { aliases: ['youtube', 'you tube'], url: 'https://www.youtube.com', title: 'YouTube' },
  { aliases: ['google'], url: 'https://www.google.com', title: 'Google' },
  { aliases: ['wikipedia', 'wiki'], url: 'https://en.wikipedia.org', title: 'Wikipedia' },
  { aliases: ['github', 'git hub'], url: 'https://github.com', title: 'GitHub' },
  { aliases: ['gmail', 'google mail'], url: 'https://mail.google.com', title: 'Gmail' },
  { aliases: ['google maps', 'maps'], url: 'https://maps.google.com', title: 'Google Maps' },
  { aliases: ['google drive', 'drive'], url: 'https://drive.google.com', title: 'Google Drive' },
  { aliases: ['play store', 'google play'], url: 'https://play.google.com', title: 'Play Store' },
  { aliases: ['bing'], url: 'https://www.bing.com', title: 'Bing' },
  { aliases: ['bbc', 'bbc news'], url: 'https://www.bbc.com/news', title: 'BBC News' },
  { aliases: ['reuters'], url: 'https://www.reuters.com', title: 'Reuters' },
  { aliases: ['al jazeera', 'aljazeera'], url: 'https://www.aljazeera.com', title: 'Al Jazeera' },
  { aliases: ['who', 'world health organization'], url: 'https://www.who.int', title: 'WHO' },
  { aliases: ['pubmed'], url: 'https://pubmed.ncbi.nlm.nih.gov', title: 'PubMed' },
  { aliases: ['arxiv'], url: 'https://arxiv.org', title: 'arXiv' },
  { aliases: ['open library', 'openlibrary'], url: 'https://openlibrary.org', title: 'Open Library' },
  { aliases: ['internet archive', 'archive'], url: 'https://archive.org', title: 'Internet Archive' },
  { aliases: ['stack overflow', 'stackoverflow'], url: 'https://stackoverflow.com', title: 'Stack Overflow' },
  { aliases: ['hacker news', 'hackernews'], url: 'https://news.ycombinator.com', title: 'Hacker News' },
  { aliases: ['reddit'], url: 'https://www.reddit.com', title: 'Reddit' },
];

export function parseBrowserVoiceCommand(rawInput: string): BrowserVoiceCommand | null {
  const original = rawInput.trim().replace(/\s+/g, ' ');
  if (!original) return null;
  const low = original.toLowerCase().replace(/[?.!]+$/, '').trim();

  // 1. Direct browser workspace & speech actions
  if (/^(stop speaking|stop reading|shut up|be quiet|mute voice|stop voice)$/i.test(low)) {
    return { kind: 'browser_action', action: 'stop_speaking', confidence: 0.99, summary: 'Stop reading aloud' };
  }
  if (/^(read this|read aloud|read answer|read result|speak answer|read it out loud|read summary)$/i.test(low)) {
    return { kind: 'browser_action', action: 'read_aloud', confidence: 0.98, summary: 'Read current answer aloud' };
  }
  if (/^(new tab|open new tab|open a new tab|create tab|create new tab)$/i.test(low)) {
    return { kind: 'browser_action', action: 'new_tab', confidence: 0.98, summary: 'Open a new browser tab' };
  }
  if (/^(close tab|close this tab|close current tab)$/i.test(low)) {
    return { kind: 'browser_action', action: 'close_tab', confidence: 0.98, summary: 'Close active tab' };
  }
  if (/^(reopen tab|undo close tab|reopen closed tab|restore tab)$/i.test(low)) {
    return { kind: 'browser_action', action: 'reopen_tab', confidence: 0.97, summary: 'Reopen last closed tab' };
  }
  if (/^(split screen|open split screen|enable split view|side by side)$/i.test(low)) {
    return { kind: 'browser_action', action: 'split_on', confidence: 0.97, summary: 'Enable split-screen workspace' };
  }
  if (/^(exit split screen|close split screen|single view|turn off split)$/i.test(low)) {
    return { kind: 'browser_action', action: 'split_off', confidence: 0.97, summary: 'Exit split-screen mode' };
  }
  if (/^(bookmark|bookmark this|bookmark page|save bookmark|add bookmark)$/i.test(low)) {
    return { kind: 'browser_action', action: 'bookmark', confidence: 0.96, summary: 'Bookmark active page' };
  }
  if (/^(save offline|save page offline|download for offline|archive page)$/i.test(low)) {
    return { kind: 'browser_action', action: 'save_offline', confidence: 0.96, summary: 'Save page to Offline Archive' };
  }
  if (/^(go home|search home|home screen|reset search|clear search|back to home)$/i.test(low)) {
    return { kind: 'browser_action', action: 'go_home', confidence: 0.96, summary: 'Return to Search Home' };
  }
  if (/^(scroll down|page down|go down)$/i.test(low)) {
    return { kind: 'browser_action', action: 'scroll_down', confidence: 0.95, summary: 'Scroll down page' };
  }
  if (/^(scroll up|page up|go up|back to top)$/i.test(low)) {
    return { kind: 'browser_action', action: 'scroll_up', confidence: 0.95, summary: 'Scroll up page' };
  }
  if (/^(load more|show more results|more results|next page)$/i.test(low)) {
    return { kind: 'browser_action', action: 'load_more', confidence: 0.95, summary: 'Load more world results' };
  }
  if (/^(open bookmarks|show bookmarks|my bookmarks)$/i.test(low)) {
    return { kind: 'browser_action', action: 'open_bookmarks', confidence: 0.96, summary: 'Open Bookmarks' };
  }
  if (/^(open history|show history|search history|browsing history)$/i.test(low)) {
    return { kind: 'browser_action', action: 'open_history', confidence: 0.96, summary: 'Open Browsing History' };
  }
  if (/^(open downloads|show downloads|offline archive)$/i.test(low)) {
    return { kind: 'browser_action', action: 'open_downloads', confidence: 0.95, summary: 'Open Downloads & Offline Archive' };
  }
  if (/^(privacy shield|open privacy shield|security shield|tracker blocker)$/i.test(low)) {
    return { kind: 'browser_action', action: 'open_privacy', confidence: 0.96, summary: 'Open Privacy Shield' };
  }
  if (/^(browser settings|search settings|search preferences)$/i.test(low)) {
    return { kind: 'browser_action', action: 'open_settings', confidence: 0.95, summary: 'Open Search Preferences' };
  }
  if (/^(open ai assistant|ai assistant|open assistant)$/i.test(low)) {
    return { kind: 'browser_action', action: 'open_assistant', confidence: 0.95, summary: 'Open AI Assistant' };
  }
  if (/^(open browsing agent|autonomous agent|browser agent)$/i.test(low)) {
    return { kind: 'browser_action', action: 'open_agent', confidence: 0.95, summary: 'Open Autonomous Browsing Agent' };
  }
  if (/^(dark mode|enable dark mode|switch to dark mode)$/i.test(low)) {
    return { kind: 'browser_action', action: 'dark_mode', confidence: 0.97, summary: 'Switch to Dark Mode' };
  }
  if (/^(light mode|enable light mode|switch to light mode)$/i.test(low)) {
    return { kind: 'browser_action', action: 'light_mode', confidence: 0.97, summary: 'Switch to Light Mode' };
  }
  if (/^(fullscreen|toggle fullscreen|enter fullscreen|exit fullscreen)$/i.test(low)) {
    return { kind: 'browser_action', action: 'fullscreen_toggle', confidence: 0.95, summary: 'Toggle Fullscreen' };
  }

  // 2. Scope switch commands without a query
  const scopeOnlyMap: Array<{ re: RegExp; scope: BrowserVoiceScope; label: string }> = [
    { re: /^(switch to |show |open )?(news|news tab|world news)$/i, scope: 'news', label: 'News' },
    { re: /^(switch to |show |open )?(images|images tab|pictures)$/i, scope: 'images', label: 'Images' },
    { re: /^(switch to |show |open )?(videos|videos tab)$/i, scope: 'videos', label: 'Videos' },
    { re: /^(switch to |show |open )?(academic|academic tab|scholarly|papers)$/i, scope: 'academic', label: 'Academic' },
    { re: /^(switch to |show |open )?(clinical guidelines|uganda guidelines|guidelines tab)$/i, scope: 'uganda', label: 'Clinical Guidelines' },
    { re: /^(switch to |show |open )?(all web|web tab|all results)$/i, scope: 'all', label: 'All Web' },
  ];
  for (const s of scopeOnlyMap) {
    if (s.re.test(low)) {
      return {
        kind: 'browser_action',
        action: 'scope_switch',
        scope: s.scope,
        confidence: 0.92,
        summary: `Switch to ${s.label}`,
      };
    }
  }

  // 3. Open URL / Known Portal command
  const inSplit = /\b(in split screen|on the side|split screen)\b/i.test(low);
  const openSiteMatch = original.match(/^(?:please\s+)?(?:open|go to|visit|launch|load)\s+(.+?)(?:\s+in split screen|\s+on the side)?$/i);
  if (openSiteMatch) {
    const target = openSiteMatch[1].trim();
    const targetLow = target.toLowerCase();
    for (const site of KNOWN_VOICE_SITES) {
      if (site.aliases.includes(targetLow)) {
        return {
          kind: 'open_url',
          url: site.url,
          title: site.title,
          inSplit,
          confidence: 0.96,
          summary: `Open ${site.title}${inSplit ? ' in split screen' : ''}`,
        };
      }
    }
    if (/^(https?:\/\/)?[a-z0-9-]+(\.[a-z0-9-]+)+(\/.*)?$/i.test(target) && !target.includes(' ')) {
      const fullUrl = /^https?:\/\//i.test(target) ? target : `https://${target}`;
      return {
        kind: 'open_url',
        url: fullUrl,
        title: target.replace(/^https?:\/\//i, ''),
        inSplit,
        confidence: 0.95,
        summary: `Navigate to ${target}`,
      };
    }
  }
  if (/^(https?:\/\/)?[a-z0-9-]+(\.[a-z]{2,})(\/.*)?$/i.test(original) && !original.includes(' ')) {
    const fullUrl = /^https?:\/\//i.test(original) ? original : `https://${original}`;
    return {
      kind: 'open_url',
      url: fullUrl,
      title: original.replace(/^https?:\/\//i, ''),
      confidence: 0.95,
      summary: `Navigate to ${original}`,
    };
  }

  // 4. Scoped World Searches with optional spoken modifiers ("... in a new tab", "... and read aloud")
  let working = original;
  let readAloud = false;
  let newTab = false;
  if (/\b(and read( it)?( out)?( aloud| loud)?|speak( the)? answer)\s*$/i.test(working)) {
    readAloud = true;
    working = working.replace(/\b(and read( it)?( out)?( aloud| loud)?|speak( the)? answer)\s*$/i, '').trim();
  }
  if (/\b(in a new tab|new tab)\s*$/i.test(working)) {
    newTab = true;
    working = working.replace(/\b(in a new tab|new tab)\s*$/i, '').trim();
  }

  let scope: BrowserVoiceScope = 'all';
  let mode: 'digest' | 'ai' = 'digest';

  const aiSearchPrefix = working.match(/^(?:please\s+)?(?:deep ai search|ai search|deep search|ask ai(?:\s+about)?)\s+(?:for\s+|about\s+)?(.+)$/i);
  const imagesPrefix = working.match(/^(?:please\s+)?(?:search|find|show|get|look up)\s+(?:me\s+)?(?:images|pictures|photos|illustrations)\s+(?:of|for|about)\s+(.+)$/i);
  const videosPrefix = working.match(/^(?:please\s+)?(?:search|find|show|watch|look up)\s+(?:me\s+)?(?:videos|lectures|tutorials|clips)\s+(?:of|for|about|on)\s+(.+)$/i);
  const newsPrefix = working.match(/^(?:please\s+)?(?:search|find|show|get|what is the|what's the)?\s*(?:latest|breaking|world|global)?\s*news\s+(?:on|about|for|in)\s+(.+)$/i);
  const academicPrefix = working.match(/^(?:please\s+)?(?:search|find|show|look up)\s+(?:academic papers|research papers|scholarly papers|studies|papers|books|literature)\s+(?:on|about|for)\s+(.+)$/i);
  const guidelinePrefix = working.match(/^(?:please\s+)?(?:search|find|check)?\s*(?:uganda\s+)?(?:clinical\s+)?guidelines?\s+(?:for|on|about)\s+(.+)$/i);
  const whoPrefix = working.match(/^(?:please\s+)?(?:search|find|check)?\s*(?:who|world health organization)\s+(?:guidelines?|advisory|protocol)\s+(?:for|on|about)\s+(.+)$/i);

  if (aiSearchPrefix) {
    mode = 'ai';
    working = aiSearchPrefix[1].trim();
  } else if (imagesPrefix) {
    scope = 'images';
    working = imagesPrefix[1].trim();
  } else if (videosPrefix) {
    scope = 'videos';
    working = videosPrefix[1].trim();
  } else if (newsPrefix) {
    scope = 'news';
    working = newsPrefix[1].trim();
  } else if (academicPrefix) {
    scope = 'academic';
    working = academicPrefix[1].trim();
  } else if (guidelinePrefix) {
    scope = 'uganda';
    working = guidelinePrefix[1].trim();
  } else if (whoPrefix) {
    scope = 'who';
    working = whoPrefix[1].trim();
  } else {
    working = extractGoogleSearchQuery(working);
  }

  if (!working) return null;

  const explicitSearchTrigger =
    Boolean(aiSearchPrefix || imagesPrefix || videosPrefix || newsPrefix || academicPrefix || guidelinePrefix || whoPrefix) ||
    /^(search|find|google|look up|research|explore|what|who|where|when|why|how|tell me|explain|compare|define|calculate|convert|latest)\b/i.test(low) ||
    original.includes('?') ||
    original.split(/\s+/).length >= 3;

  if (explicitSearchTrigger || readAloud || newTab) {
    const scopeLabel =
      scope === 'images' ? 'Images' :
      scope === 'videos' ? 'Videos' :
      scope === 'news' ? 'Global News' :
      scope === 'academic' ? 'Academic & Books' :
      scope === 'uganda' ? 'Clinical Guidelines' :
      scope === 'who' ? 'WHO' :
      mode === 'ai' ? 'AI Deep Search' : 'World Search';

    return {
      kind: 'search',
      query: working,
      scope,
      mode,
      readAloud,
      newTab,
      confidence: 0.92,
      summary: `${scopeLabel}: "${working}"${readAloud ? ' + Read Aloud' : ''}`,
    };
  }

  return null;
}

export function getSpeechRecognitionLocale(appLang: string): string {
  const norm = normalizeLanguageCode(appLang).toLowerCase();
  if (norm.includes('swahili')) return 'sw-KE';
  if (norm.includes('french')) return 'fr-FR';
  if (norm.includes('spanish')) return 'es-ES';
  if (norm.includes('arabic')) return 'ar-SA';
  return 'en-UG';
}
