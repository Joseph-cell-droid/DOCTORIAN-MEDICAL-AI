import { api } from '../api';
import { computePredictiveTriage } from '../services/predictiveTriageService';
import { normalizeLanguageCode, translate } from './translations';
import { runAutonomousOfflineMedicalAI } from './offlineMedicalAI';
import { sendCallSignal, sendNeuralSignal } from './neuralClient';
import { ClinicianPersona } from './ugandanMedicalLexicon';
import { validatePostCallSoapSummary } from './clinicalSchemas';

export interface CallTranscriptEntry {
  id: string;
  speaker: 'Doctor' | 'Patient' | 'System';
  speakerName: string;
  text: string;
  translatedText?: string;
  time: string;
}

export interface PersistedCallRecord {
  id: string;
  mode: 'video' | 'voice';
  peerName: string;
  peerSpecialty: string;
  language: string;
  durationSec: number;
  startedAt: string;
  roomId: string;
  summary: string;
  transcript: CallTranscriptEntry[];
}

export interface PostCallSoapSummary {
  id: string;
  roomId: string;
  mode: 'voice' | 'video';
  generatedAt: string;
  durationSec: number;
  patientName: string;
  clinicianName: string;
  clinicianSpecialty: string;
  language: string;
  subjective: string;
  objective: string;
  assessment: string;
  plan: string;
  patientAdviceTranslated: string;
  news2Score: number;
  qsofaScore: number;
  trajectory: string;
  recommendedTier: string;
  fullText: string;
}

const CALL_HISTORY_KEY = 'doctorian_call_history_v1';
const SOAP_NOTES_STORAGE_KEY = 'doctorian_soap_notes_v1';

export function parseSystolicDiastolic(bpString: string): { systolic: number; diastolic: number } {
  const match = String(bpString || '').match(/(\d{2,3})\s*\/\s*(\d{2,3})/);
  if (match) {
    return { systolic: Number(match[1]), diastolic: Number(match[2]) };
  }
  return { systolic: 118, diastolic: 76 };
}

export function getSavedSoapSummaries(): PostCallSoapSummary[] {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(SOAP_NOTES_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function savePostCallSoapSummary(summary: PostCallSoapSummary): PostCallSoapSummary[] {
  const safeSummary = validatePostCallSoapSummary(summary);
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return [safeSummary];
  try {
    const prev = getSavedSoapSummaries().filter((s) => s.id !== safeSummary.id && s.roomId !== safeSummary.roomId);
    const next = [safeSummary, ...prev].slice(0, 30);
    localStorage.setItem(SOAP_NOTES_STORAGE_KEY, JSON.stringify(next));
    return next;
  } catch {
    return [safeSummary];
  }
}

export function generatePostCallSoapSummary(params: {
  roomId: string;
  mode: 'voice' | 'video';
  durationSec: number;
  patientName: string;
  clinician: ClinicianPersona;
  language: string;
  vitals: { hr: number; spo2: number; bp: string; temp: number };
  transcript: CallTranscriptEntry[];
}): PostCallSoapSummary {
  const { roomId, mode, durationSec, patientName, clinician, language, vitals, transcript } = params;
  const { systolic, diastolic } = parseSystolicDiastolic(vitals.bp);
  const patientStatements = transcript
    .filter((t) => t.speaker === 'Patient' && t.text.trim().length > 0)
    .map((t) => t.text.trim());
  const clinicianStatements = transcript
    .filter((t) => t.speaker === 'Doctor' && t.text.trim().length > 0)
    .map((t) => t.text.trim());

  const symptomSummary =
    patientStatements.length > 0
      ? patientStatements.slice(-4).join(' | ')
      : 'Routine telehealth follow-up and vital sign verification reported by patient.';

  const triage = computePredictiveTriage(
    {
      heartRate: vitals.hr,
      systolicBP: systolic,
      diastolicBP: diastolic,
      spO2: vitals.spo2,
      temperature: vitals.temp,
      respiratoryRate: vitals.spo2 < 94 ? 22 : 16,
      consciousness: 'alert'
    },
    symptomSummary
  );

  const subjective = `Patient (${patientName}) consulted via ${mode.toUpperCase()} Room ${roomId} (${language}): ${symptomSummary}`;
  const objective = `HR ${vitals.hr} bpm, BP ${vitals.bp} mmHg, SpO2 ${vitals.spo2}%, Temp ${vitals.temp}°C · NEWS2 Score ${triage.news2.score}/20 (${triage.news2.riskLevel}) · qSOFA ${triage.qsofa.score}/3.`;
  const assessment = `${triage.compositeTrajectory} (${triage.recommendedFacilityTier}). ${triage.keyRisks.join(' ')}`;

  const latestDoctorPlan =
    clinicianStatements.length > 1
      ? clinicianStatements[clinicianStatements.length - 1]
      : triage.suggestedActions.join(' ');
  const plan = `${latestDoctorPlan} Recommended follow-up: ${triage.suggestedActions[0] || 'Continue hydration and monitor vitals.'}`;

  const canonicalLang = normalizeLanguageCode(language);
  const baseAdvice =
    `Follow-up advice for ${patientName}: ${triage.suggestedActions.slice(0, 2).join(' ')} ` +
    `Contact emergency care immediately if fever exceeds 39°C, breathing worsens, or oxygen drops below 92%.`;

  let patientAdviceTranslated = baseAdvice;
  if (!canonicalLang.startsWith('English')) {
    const localizedCore = localizeSnippet(language, symptomSummary + ' ' + triage.keyRisks.join(' '));
    const localizedDisclaimer = translate(
      'Follow your doctor instructions and drink plenty of clean water.',
      canonicalLang
    );
    patientAdviceTranslated = localizedCore
      ? `${localizedCore} ${localizedDisclaimer}`.trim()
      : translate(baseAdvice, canonicalLang);
  }

  const mins = Math.floor(durationSec / 60);
  const secs = durationSec % 60;
  const durationLabel = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

  const fullText = [
    `DOCTORIAN TELEHEALTH SOAP NOTE — ROOM ${roomId}`,
    `Mode: ${mode.toUpperCase()} (${language}) | Duration: ${durationLabel} | Clinician: ${clinician.name} (${clinician.specialty})`,
    `Patient: ${patientName} | Generated: ${new Date().toLocaleString()}`,
    ``,
    `S (Subjective): ${subjective}`,
    `O (Objective): ${objective}`,
    `A (Assessment): ${assessment}`,
    `P (Plan): ${plan}`,
    ``,
    `Patient Instructions (${canonicalLang}): ${patientAdviceTranslated}`
  ].join('\n');

  return {
    id: `soap_${Date.now()}`,
    roomId,
    mode,
    generatedAt: new Date().toISOString(),
    durationSec,
    patientName,
    clinicianName: clinician.name,
    clinicianSpecialty: clinician.specialty,
    language: canonicalLang,
    subjective,
    objective,
    assessment,
    plan,
    patientAdviceTranslated,
    news2Score: triage.news2.score,
    qsofaScore: triage.qsofa.score,
    trajectory: triage.compositeTrajectory,
    recommendedTier: triage.recommendedFacilityTier,
    fullText
  };
}

export function createCallRoomId(): string {
  const num = Math.floor(1000 + Math.random() * 9000);
  return `DR-${num}`;
}

export function getLocalPatientContext(): { name: string; id: string; district: string; vitals: { hr: number; spo2: number; bp: string; temp: number } } {
  let name = 'Patient';
  let id = 'PT-LOCAL';
  let district = 'Kampala';
  let vitals = { hr: 76, spo2: 98, bp: '118/76', temp: 36.7 };

  if (typeof window === 'undefined') return { name, id, district, vitals };
  try {
    const rawUser = localStorage.getItem('medical_user');
    if (rawUser) {
      const u = JSON.parse(rawUser);
      name = u.displayName || u.name || u.email?.split('@')[0] || 'Patient';
      id = u.patientId || u.id || 'PT-LOCAL';
      district = u.district || u.facility || 'Kampala';
    }
    const rawTelemetry = localStorage.getItem('doctorian_last_telemetry') || localStorage.getItem('arduino_vitals');
    if (rawTelemetry) {
      const v = JSON.parse(rawTelemetry);
      if (v.heartRate || v.bpm) vitals.hr = Number(v.heartRate || v.bpm);
      if (v.spo2) vitals.spo2 = Number(v.spo2);
      if (v.temperature || v.temp) vitals.temp = Number(v.temperature || v.temp);
      if (v.bp) vitals.bp = String(v.bp);
    }
  } catch {
    // keep safe defaults
  }
  return { name, id, district, vitals };
}

export function getCallHistoryRecords(): PersistedCallRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(CALL_HISTORY_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCallHistoryRecord(record: PersistedCallRecord): void {
  if (typeof window === 'undefined') return;
  try {
    const prev = getCallHistoryRecords().filter((r) => r.id !== record.id);
    const next = [record, ...prev].slice(0, 30);
    localStorage.setItem(CALL_HISTORY_KEY, JSON.stringify(next));
  } catch {
    // ignore quota errors
  }
}

export function playSoftCallTone(kind: 'connect' | 'end' | 'ring'): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    const now = ctx.currentTime;
    if (kind === 'connect') {
      osc.frequency.setValueAtTime(523.25, now);
      osc.frequency.exponentialRampToValueAtTime(659.25, now + 0.14);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.start(now);
      osc.stop(now + 0.29);
    } else if (kind === 'end') {
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.exponentialRampToValueAtTime(329.63, now + 0.16);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      osc.start(now);
      osc.stop(now + 0.26);
    } else {
      osc.frequency.setValueAtTime(587.33, now);
      gain.gain.setValueAtTime(0.035, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.start(now);
      osc.stop(now + 0.21);
    }

    setTimeout(() => {
      try {
        void ctx.close();
      } catch {
        // ignore
      }
    }, 500);
  } catch {
    // ignore WebAudio restrictions
  }
}

export function getGreetingForLanguage(clinician: ClinicianPersona, language: string): { primary: string; translation?: string } {
  const lower = language.toLowerCase();
  const inst = clinician.institution.split(',')[0];
  if (lower.includes('luganda')) {
    return { primary: clinician.greetingLuganda, translation: clinician.greetingEnglish };
  }
  if (lower.includes('swahili') || lower.includes('kiswahili')) {
    return { primary: clinician.greetingSwahili, translation: clinician.greetingEnglish };
  }
  if (lower.includes('runyankole') || lower.includes('rukiga')) {
    return {
      primary: `Agandi! Oraire gye? Ndi ${clinician.name} kuruga ${inst}. Ninkuhurira — omubiri gwawe nigwombera guta ebiro ebi?`,
      translation: clinician.greetingEnglish
    };
  }
  if (lower.includes('acholi')) {
    return {
      primary: `Itye nining? An aye ${clinician.name} ki ${inst}. Titini komi tye nining tin?`,
      translation: clinician.greetingEnglish
    };
  }
  if (lower.includes('langi')) {
    return {
      primary: `Itye aber? An aye ${clinician.name} me ${inst}. Konywa tye aber — ngo ame tye atimo komi tin?`,
      translation: clinician.greetingEnglish
    };
  }
  if (lower.includes('iteso') || lower.includes('ateso')) {
    return {
      primary: `Yoga! Ejokona? Araisi eong ${clinician.name} ko ${inst}. Anyoin bo epupi iyong ikapukon lolo?`,
      translation: clinician.greetingEnglish
    };
  }
  if (lower.includes('lusoga')) {
    return {
      primary: `Kodheyo! Oli otya? Ndi ${clinician.name} okuva ku ${inst}. Nkuyambe ntya ku bulamu bwo olwaleero?`,
      translation: clinician.greetingEnglish
    };
  }
  if (lower.includes('lugbara')) {
    return {
      primary: `Mi mi maber? Ama ${clinician.name} ${inst} alia. Mi ma alea ni ngo ra enga drinia?`,
      translation: clinician.greetingEnglish
    };
  }
  if (lower.includes('runyoro') || lower.includes('rutooro')) {
    return {
      primary: `Oraire ota! Ndi ${clinician.name} kuruga ${inst}. Omubiri gwawe niguhurra guta kiro kinu?`,
      translation: clinician.greetingEnglish
    };
  }
  if (lower.includes('rukonjo')) {
    return {
      primary: `Bwakire! Ndi ${clinician.name} erilhua e ${inst}. Wukayowa wuti omu mubiri munabwire?`,
      translation: clinician.greetingEnglish
    };
  }
  if (lower.includes('samia') || lower.includes('lusamia')) {
    return {
      primary: `Mirembe! Ndi ${clinician.name} okhurula e ${inst}. Ohulira otya mu mubiri gwawo leero?`,
      translation: clinician.greetingEnglish
    };
  }
  if (lower.includes('karamojong')) {
    return {
      primary: `Mata! Ejok? Ayong ${clinician.name} alomar ${inst}. Nyon ikoni akwan kon lolo?`,
      translation: clinician.greetingEnglish
    };
  }
  return { primary: clinician.greetingEnglish, translation: clinician.greetingLuganda };
}

function localizeSnippet(language: string, text: string): string | undefined {
  const lower = language.toLowerCase();
  const textLower = text.toLowerCase();
  const isMalariaOrFever = textLower.includes('malaria') || textLower.includes('fever');
  const isVitals = textLower.includes('pressure') || textLower.includes('heart') || textLower.includes('vitals');

  if (lower.includes('luganda')) {
    if (isMalariaOrFever) {
      return 'Kola okukebera omusujja (mRDT), nywa amazzi mangi, era wewalire Coartem ng’omusawo bw’alagidde.';
    }
    if (isVitals) {
      return 'Ebyuma byo biraga omutima gukuba bulungi. Wummula era tova ku ddagala lyo erya pulesa.';
    }
    return 'Ntegedde obubonero bwo. Goberera ebiragiro by’omusawo era nywa amazzi amayonjo agamala.';
  }
  if (lower.includes('swahili') || lower.includes('kiswahili')) {
    if (isMalariaOrFever) {
      return 'Fanya kipimo cha haraka cha malaria (mRDT), kunywa maji mengi, na fuata maagizo ya dawa.';
    }
    if (isVitals) {
      return 'Vipimo vyako vinaonyesha mapigo ya moyo yako shwari. Pumzika na uendelee na dawa zako kama ulivyoelekezwa.';
    }
    return 'Nimepokea dalili zako na vipimo vyako vya moja kwa moja. Endelea kupumzika na kunywa maji.';
  }
  if (lower.includes('runyankole') || lower.includes('rukiga')) {
    return isMalariaOrFever
      ? 'Kora okukyebera omushwija (mRDT), nywa amaizi maingi, kandi ogyendere aha buragizi bwa dakitari.'
      : 'Naahurira obubonero bwawe. Humura gye kandi onywe amaizi maingi amarungi.';
  }
  if (lower.includes('acholi')) {
    return isMalariaOrFever
      ? 'Tim pim me lyeto kom (mRDT), mat pii maleng madwong, ci ilub cik pa daktar i kom yat.'
      : 'Aniang kom lanyut ma itito. Ywe maber ci imat pii maleng madwong.';
  }
  if (lower.includes('langi')) {
    return isMalariaOrFever
      ? 'Tim pim me lyeto (mRDT), mat pii acil adwong, eka ilub cik a daktar.'
      : 'Aniang koppi kede lanyut komi. Wek komi ywe eka imat pii acil.';
  }
  if (lower.includes('iteso') || lower.includes('ateso')) {
    return isMalariaOrFever
      ? 'Kisomaitait akipim naka malaria (mRDT), komat akipi nuipu, kosodi itupit ikisila ke emuron.'
      : 'Apupi eong aomisio kon. Kiyengakin kosodi komat akipi nuipu.';
  }
  if (lower.includes('lusoga')) {
    return isMalariaOrFever
      ? 'Kola okukebera omusudha (mRDT), nywa amaadhi mangi, era ogobere ebiragiro bya dakitari.'
      : 'Ntegeire obubonero bwo. Wummulaku era onywe amaadhi amalonge.';
  }
  if (lower.includes('lugbara')) {
    return 'Ma eri mi ma agapi tro. Mi mvu yi ma driza ku daktari ma azi be.';
  }
  if (lower.includes('runyoro') || lower.includes('rutooro')) {
    return 'Mpulire oburwaire bwawe. Huura kurungi kandi onywe amaizi maingi amarungi.';
  }
  if (lower.includes('rukonjo')) {
    return 'Nabiryowa obulhwere bwawu. Lhuhuka ndeke kandi wunywe amaghetse mangi.';
  }
  if (lower.includes('samia') || lower.includes('lusamia')) {
    return 'Mbulire obulwaye bwao. Humulaho nende onywe amaatsi mangi amalamu.';
  }
  if (lower.includes('karamojong')) {
    return 'Aira ayong ngakiro kon. Kiyengakin kosodi komat ngakipi naalalak.';
  }
  return undefined;
}

export async function generateClinicalCallReply(params: {
  query: string;
  clinician: ClinicianPersona;
  language: string;
  patientName: string;
  vitals: { hr: number; spo2: number; bp: string; temp: number };
  forceOffline?: boolean;
}): Promise<{ reply: string; translation?: string; offlineUsed: boolean }> {
  const { query, clinician, language, patientName, vitals, forceOffline } = params;
  const isOfflineNow =
    Boolean(forceOffline) ||
    (typeof window !== 'undefined' &&
      (localStorage.getItem('medical_forced_offline') === 'true' || navigator.onLine === false));

  if (!isOfflineNow) {
    try {
      const systemInstruction = `You are ${clinician.name} (${clinician.title}, ${clinician.institution}). Answer patient ${patientName} concisely in 2-3 clear spoken sentences suitable for a live voice/video medical consultation in ${language}. Patient live vitals: HR ${vitals.hr} bpm, SpO2 ${vitals.spo2}%, BP ${vitals.bp}, Temp ${vitals.temp}°C.`;
      const res = await api.ai.aiChat([{ role: 'user', text: query }], systemInstruction);
      const rawReply = res?.text || '';
      if (rawReply && rawReply.trim().length > 10 && !rawReply.includes('Connection Unavailable')) {
        const cleanReply = rawReply.replace(/[*_`#]/g, '').trim();
        return {
          reply: cleanReply,
          translation: localizeSnippet(language, cleanReply),
          offlineUsed: false
        };
      }
    } catch {
      // Seamless automatic failover to offline medical AI engine
    }
  }

  // Standalone Offline Medical AI Fallback
  const offlineText = runAutonomousOfflineMedicalAI(query, language);
  const conciseSpoken = offlineText
    .replace(/[*_`#]/g, '')
    .replace(/\n+/g, ' ')
    .split(/(?<=[.!?])\s+/)
    .slice(0, 3)
    .join(' ')
    .trim();

  return {
    reply:
      conciseSpoken ||
      `I hear you clearly, ${patientName}. Based on your current vitals (${vitals.hr} bpm, SpO2 ${vitals.spo2}%), let us monitor these symptoms closely and ensure hydration.`,
    translation: localizeSnippet(language, query),
    offlineUsed: true
  };
}

export async function generateAiVoiceCallReply(params: {
  query: string;
  language: string;
  conversationHistory?: Array<{ role: 'user' | 'assistant'; text: string }>;
  patientName: string;
  vitals: { hr: number; spo2: number; bp: string; temp: number };
  forceOffline?: boolean;
}): Promise<{ reply: string; detectedLanguage?: string; offlineUsed: boolean }> {
  const { query, language, conversationHistory = [], patientName, vitals, forceOffline } = params;
  const isOfflineNow =
    Boolean(forceOffline) ||
    (typeof window !== 'undefined' &&
      (localStorage.getItem('medical_forced_offline') === 'true' || navigator.onLine === false));

  const targetLangLabel =
    !language || language.toLowerCase().includes('auto')
      ? 'the exact same language the user just spoke or wrote in'
      : language;

  if (!isOfflineNow) {
    try {
      const systemInstruction = [
        `You are Doctorian AI, a powerful, compassionate, highly accurate clinical intelligence voice companion (NOT a human doctor persona — you are Doctorian AI).`,
        `Respond naturally in ${targetLangLabel}. Never switch back to English unless ${targetLangLabel} is English or Auto-Detect received English.`,
        `Deliver clear, medically sound, actionable guidance in 2-4 crisp spoken sentences with zero markdown asterisks, bullets, or symbols so text-to-speech sounds warm and human.`,
        `Patient: ${patientName}. Live biometrics: HR ${vitals.hr} bpm, SpO2 ${vitals.spo2}%, BP ${vitals.bp} mmHg, Temp ${vitals.temp}°C.`,
        `If urgent red flags (chest pain, difficulty breathing, SpO2 < 92%, severe bleeding, unconsciousness) appear, advise immediate emergency care while staying calm.`
      ].join(' ');

      const historyMessages = conversationHistory.slice(-8).map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        text: m.text
      }));

      const res = await api.ai.aiChat(
        [...historyMessages, { role: 'user', text: query }],
        systemInstruction
      );
      const rawReply = res?.text || '';
      if (rawReply && rawReply.trim().length > 6 && !rawReply.includes('Connection Unavailable')) {
        const cleanReply = rawReply
          .replace(/[*_`#]/g, '')
          .replace(/\[[^\]]*\]/g, '')
          .replace(/\s+/g, ' ')
          .trim();
        return {
          reply: cleanReply,
          offlineUsed: false
        };
      }
    } catch {
      // Seamless automatic failover to offline medical AI engine
    }
  }

  const fallbackLang = !language || language.toLowerCase().includes('auto') ? 'English' : language;
  const offlineText = runAutonomousOfflineMedicalAI(query, fallbackLang);
  const conciseSpoken = offlineText
    .replace(/[*_`#]/g, '')
    .replace(/\n+/g, ' ')
    .split(/(?<=[.!?])\s+/)
    .slice(0, 3)
    .join(' ')
    .trim();

  const localizedFallback = localizeSnippet(fallbackLang, query);
  return {
    reply:
      (fallbackLang !== 'English' && localizedFallback) ||
      conciseSpoken ||
      `I am Doctorian AI. I hear you clearly, ${patientName}, and recommend staying hydrated and checking a clinician promptly if symptoms persist.`,
    offlineUsed: true
  };
}

export class TelehealthWebRTCSession {
  private pc: RTCPeerConnection | null = null;
  private roomId: string;
  private mode: 'video' | 'voice';
  private localStream: MediaStream | null = null;
  private pendingCandidates: RTCIceCandidateInit[] = [];
  private isNegotiating = false;
  private onRemoteStream: (stream: MediaStream) => void;
  private onRemoteFrame?: (dataUrl: string, fromName?: string) => void;
  private onRemoteMediaState?: (state: { micOn?: boolean; camOn?: boolean; peerName?: string }) => void;
  private onStateChange: (state: 'idle' | 'ringing' | 'connected' | 'ended') => void;
  private signalListener: ((e: Event) => void) | null = null;

  constructor(opts: {
    roomId: string;
    mode: 'video' | 'voice';
    onRemoteStream: (stream: MediaStream) => void;
    onRemoteFrame?: (dataUrl: string, fromName?: string) => void;
    onRemoteMediaState?: (state: { micOn?: boolean; camOn?: boolean; peerName?: string }) => void;
    onStateChange: (state: 'idle' | 'ringing' | 'connected' | 'ended') => void;
  }) {
    this.roomId = opts.roomId;
    this.mode = opts.mode;
    this.onRemoteStream = opts.onRemoteStream;
    this.onRemoteFrame = opts.onRemoteFrame;
    this.onRemoteMediaState = opts.onRemoteMediaState;
    this.onStateChange = opts.onStateChange;
  }

  public isWebRTCConnected(): boolean {
    return Boolean(this.pc && (this.pc.connectionState === 'connected' || this.pc.iceConnectionState === 'connected' || this.pc.iceConnectionState === 'completed'));
  }

  public setLocalStream(stream: MediaStream | null) {
    this.localStream = stream;
    if (this.pc && stream) {
      const senders = this.pc.getSenders();
      let addedNewTrack = false;
      stream.getTracks().forEach((track) => {
        const existing = senders.find((s) => s.track?.kind === track.kind);
        if (existing) {
          void existing.replaceTrack(track);
        } else {
          this.pc?.addTrack(track, stream);
          addedNewTrack = true;
        }
      });
      if (addedNewTrack && this.pc.signalingState === 'stable' && this.pc.remoteDescription) {
        void this.renegotiateOffer();
      }
    }
  }

  private async renegotiateOffer() {
    if (!this.pc || this.isNegotiating) return;
    try {
      this.isNegotiating = true;
      const offer = await this.pc.createOffer();
      await this.pc.setLocalDescription(offer);
      sendCallSignal({
        type: 'call:offer',
        roomId: this.roomId,
        mode: this.mode,
        payload: offer
      });
    } catch {
      // ignore transient negotiation state
    } finally {
      this.isNegotiating = false;
    }
  }

  private ensurePeerConnection(): RTCPeerConnection {
    if (this.pc) return this.pc;
    const pc = new RTCPeerConnection({
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' },
        { urls: 'stun:stun2.l.google.com:19302' }
      ]
    });

    if (this.localStream) {
      this.localStream.getTracks().forEach((track) => pc.addTrack(track, this.localStream!));
    }

    pc.ontrack = (event) => {
      if (event.streams && event.streams[0]) {
        this.onRemoteStream(event.streams[0]);
        this.onStateChange('connected');
      } else if (event.track) {
        const fallbackStream = new MediaStream([event.track]);
        this.onRemoteStream(fallbackStream);
        this.onStateChange('connected');
      }
    };

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        sendCallSignal({
          type: 'call:ice',
          roomId: this.roomId,
          mode: this.mode,
          payload: event.candidate.toJSON()
        });
      }
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'connected') this.onStateChange('connected');
      if (pc.connectionState === 'disconnected' || pc.connectionState === 'closed') {
        this.onStateChange('ended');
      }
    };

    this.pc = pc;
    return pc;
  }

  public sendMediaState(state: { micOn: boolean; camOn: boolean; peerName?: string }) {
    sendCallSignal({
      type: 'call:media_state',
      roomId: this.roomId,
      mode: this.mode,
      fromName: state.peerName,
      payload: state
    });
  }

  public sendFallbackFrame(frameDataUrl: string, fromName?: string) {
    if (!frameDataUrl) return;
    sendCallSignal({
      type: 'call:frame',
      roomId: this.roomId,
      mode: this.mode,
      fromName,
      payload: { frame: frameDataUrl }
    });
  }

  public startListening() {
    if (this.signalListener) return;
    this.signalListener = async (ev: Event) => {
      const detail = (ev as CustomEvent).detail;
      if (!detail || detail.roomId !== this.roomId) return;

      try {
        if (detail.type === 'call:invite') {
          this.onRemoteMediaState?.({ peerName: detail.fromName });
          this.ensurePeerConnection();
          sendCallSignal({
            type: 'call:accept',
            roomId: this.roomId,
            mode: this.mode
          });
        } else if (detail.type === 'call:accept') {
          this.onRemoteMediaState?.({ peerName: detail.fromName });
          const pc = this.ensurePeerConnection();
          if (this.localStream) {
            const senders = pc.getSenders();
            this.localStream.getTracks().forEach((track) => {
              if (!senders.some((s) => s.track?.kind === track.kind)) {
                pc.addTrack(track, this.localStream!);
              }
            });
          }
          await this.renegotiateOffer();
        } else if (detail.type === 'call:offer' && detail.payload) {
          this.onRemoteMediaState?.({ peerName: detail.fromName });
          const pc = this.ensurePeerConnection();
          if (this.localStream) {
            const senders = pc.getSenders();
            this.localStream.getTracks().forEach((track) => {
              if (!senders.some((s) => s.track?.kind === track.kind)) {
                pc.addTrack(track, this.localStream!);
              }
            });
          }
          await pc.setRemoteDescription(new RTCSessionDescription(detail.payload));
          for (const cand of this.pendingCandidates) {
            try {
              await pc.addIceCandidate(new RTCIceCandidate(cand));
            } catch {}
          }
          this.pendingCandidates = [];
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          sendCallSignal({
            type: 'call:answer',
            roomId: this.roomId,
            mode: this.mode,
            payload: answer
          });
          this.onStateChange('connected');
        } else if (detail.type === 'call:answer' && detail.payload && this.pc) {
          this.onRemoteMediaState?.({ peerName: detail.fromName });
          await this.pc.setRemoteDescription(new RTCSessionDescription(detail.payload));
          for (const cand of this.pendingCandidates) {
            try {
              await this.pc.addIceCandidate(new RTCIceCandidate(cand));
            } catch {}
          }
          this.pendingCandidates = [];
          if (this.localStream) {
            const senders = this.pc.getSenders();
            const hasMissingTrack = this.localStream
              .getTracks()
              .some((track) => !senders.some((s) => s.track?.kind === track.kind));
            if (hasMissingTrack) {
              this.setLocalStream(this.localStream);
            }
          }
          this.onStateChange('connected');
        } else if (detail.type === 'call:ice' && detail.payload) {
          if (this.pc && this.pc.remoteDescription) {
            await this.pc.addIceCandidate(new RTCIceCandidate(detail.payload));
          } else {
            this.pendingCandidates.push(detail.payload);
          }
        } else if (detail.type === 'call:media_state' && detail.payload) {
          this.onRemoteMediaState?.({
            micOn: detail.payload.micOn,
            camOn: detail.payload.camOn,
            peerName: detail.fromName || detail.payload.peerName
          });
        } else if (detail.type === 'call:frame' && detail.payload?.frame) {
          this.onRemoteFrame?.(detail.payload.frame, detail.fromName);
          this.onStateChange('connected');
        } else if (detail.type === 'call:hangup') {
          this.onStateChange('ended');
        }
      } catch {
        // Ignore transient SDP/ICE negotiation mismatches
      }
    };

    window.addEventListener('doctorian-call-signal', this.signalListener);
  }

  public sendRoomInvite(
    targetRole: 'doctor' | 'admin' | 'patient' | 'all' = 'all',
    fromName?: string,
    targetUserId?: string
  ) {
    this.startListening();
    this.ensurePeerConnection();
    this.onStateChange('ringing');
    sendCallSignal({
      type: 'call:invite',
      roomId: this.roomId,
      mode: this.mode,
      targetRole,
      targetUserId,
      fromName
    });
    void sendNeuralSignal({
      channel: 'telehealth_calls',
      eventType: 'signal',
      targetRole,
      targetUserId,
      subject: `Live ${this.mode.toUpperCase()} Consultation Room ${this.roomId}`,
      content: `${fromName || 'User'} opened ${this.mode} consultation room ${this.roomId}. Join using Room ID ${this.roomId}.`,
      payload: { roomId: this.roomId, mode: this.mode, targetUserId },
      priority: 'urgent'
    });
  }

  public joinRoom(roomIdToJoin: string, fromName?: string) {
    this.roomId = roomIdToJoin.trim().toUpperCase();
    this.startListening();
    this.ensurePeerConnection();
    this.onStateChange('ringing');
    sendCallSignal({
      type: 'call:accept',
      roomId: this.roomId,
      mode: this.mode,
      fromName
    });
  }

  public close() {
    if (this.signalListener) {
      window.removeEventListener('doctorian-call-signal', this.signalListener);
      this.signalListener = null;
    }
    this.pendingCandidates = [];
    try {
      sendCallSignal({
        type: 'call:hangup',
        roomId: this.roomId,
        mode: this.mode
      });
    } catch {}
    if (this.pc) {
      try {
        this.pc.close();
      } catch {}
      this.pc = null;
    }
  }
}

/**
 * Real-time cross-location voice broadcaster & receiver over /ws/neural WebSocket + BroadcastChannel.
 * Captures 16kHz mono Int16 PCM voice frames (~256ms) and broadcasts live audio across connected devices/locations,
 * playing incoming audio gaplessly via Web Audio API AudioBufferSourceNode across any firewall/NAT.
 */
export class CrossLocationVoiceBroadcaster {
  private roomId: string;
  private channelName: string;
  private captureCtx: AudioContext | null = null;
  private playbackCtx: AudioContext | null = null;
  private processorNode: ScriptProcessorNode | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private micStream: MediaStream | null = null;
  private signalListener: ((e: Event) => void) | null = null;
  private isBroadcasting = false;
  private isMuted = false;
  private isSpeakerEnabled = true;
  private seq = 0;
  private nextPlayTime = 0;
  private pcmAccumulator: number[] = [];
  private onPeerVoiceChunk?: (info: { fromName: string; fromUserId: string; channel: string; ts: number }) => void;

  constructor(opts: {
    roomId: string;
    channelName?: string;
    onPeerVoiceChunk?: (info: { fromName: string; fromUserId: string; channel: string; ts: number }) => void;
  }) {
    this.roomId = opts.roomId;
    this.channelName = opts.channelName || 'global_voice_broadcast';
    this.onPeerVoiceChunk = opts.onPeerVoiceChunk;
  }

  public setMuted(muted: boolean) {
    this.isMuted = muted;
  }

  public setSpeakerEnabled(enabled: boolean) {
    this.isSpeakerEnabled = enabled;
  }

  public updateChannel(channelName: string) {
    this.channelName = channelName || 'global_voice_broadcast';
  }

  private downsampleFloat32ToInt16Base64(samples: number[], inputRate: number, targetRate = 16000): string {
    const ratio = inputRate / targetRate;
    const outLength = Math.max(1, Math.floor(samples.length / ratio));
    const int16 = new Int16Array(outLength);
    for (let i = 0; i < outLength; i++) {
      const idx = Math.min(samples.length - 1, Math.floor(i * ratio));
      const clamped = Math.max(-1, Math.min(1, samples[idx]));
      int16[i] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
    }
    const bytes = new Uint8Array(int16.buffer);
    let binary = '';
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
    }
    return btoa(binary);
  }

  public startListeningForBroadcasts(enabledSpeaker = true) {
    this.isSpeakerEnabled = enabledSpeaker;
    if (typeof window === 'undefined' || this.signalListener) return;

    this.signalListener = (ev: Event) => {
      const detail = (ev as CustomEvent).detail;
      if (!detail || detail.type !== 'call:audio_chunk' || !detail.payload?.chunk) return;
      const sameRoom =
        detail.roomId === this.roomId ||
        detail.payload?.channel === this.channelName ||
        detail.payload?.channel === 'all';
      if (!sameRoom) return;

      this.onPeerVoiceChunk?.({
        fromName: detail.fromName || 'Remote Node',
        fromUserId: detail.fromUserId || 'peer',
        channel: detail.payload?.channel || this.channelName,
        ts: detail.ts || Date.now()
      });

      if (!this.isSpeakerEnabled) return;

      try {
        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        if (!AudioCtx) return;
        if (!this.playbackCtx || this.playbackCtx.state === 'closed') {
          this.playbackCtx = new AudioCtx();
          this.nextPlayTime = this.playbackCtx.currentTime;
        }
        if (this.playbackCtx.state === 'suspended') {
          void this.playbackCtx.resume().catch(() => {});
        }

        const binary = atob(detail.payload.chunk);
        const byteLen = binary.length;
        const buf = new ArrayBuffer(byteLen);
        const view = new Uint8Array(buf);
        for (let i = 0; i < byteLen; i++) {
          view[i] = binary.charCodeAt(i);
        }
        const int16 = new Int16Array(buf);
        if (int16.length === 0) return;

        const sampleRate = Number(detail.payload.sampleRate || 16000);
        const audioBuf = this.playbackCtx.createBuffer(1, int16.length, sampleRate);
        const channelData = audioBuf.getChannelData(0);
        for (let i = 0; i < int16.length; i++) {
          channelData[i] = int16[i] / 0x8000;
        }

        const src = this.playbackCtx.createBufferSource();
        src.buffer = audioBuf;
        src.connect(this.playbackCtx.destination);
        const now = this.playbackCtx.currentTime;
        if (this.nextPlayTime < now || this.nextPlayTime - now > 1.2) {
          this.nextPlayTime = now + 0.04;
        }
        src.start(this.nextPlayTime);
        this.nextPlayTime += audioBuf.duration;
      } catch {
        // Ignore malformed PCM chunk
      }
    };

    window.addEventListener('doctorian-call-signal', this.signalListener);
  }

  public async startBroadcast(opts: {
    fromName?: string;
    targetRole?: string;
    targetUserId?: string;
    channelName?: string;
  }): Promise<boolean> {
    if (typeof window === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      return false;
    }
    if (opts.channelName) this.channelName = opts.channelName;
    if (this.isBroadcasting) return true;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        },
        video: false
      });
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) {
        stream.getTracks().forEach((t) => t.stop());
        return false;
      }

      const ctx = new AudioCtx();
      const source = ctx.createMediaStreamSource(stream);
      const processor = ctx.createScriptProcessor(4096, 1, 1);

      this.micStream = stream;
      this.captureCtx = ctx;
      this.sourceNode = source;
      this.processorNode = processor;
      this.isBroadcasting = true;
      this.pcmAccumulator = [];

      const flushThresholdSamples = Math.round(ctx.sampleRate * 0.25);

      processor.onaudioprocess = (event) => {
        if (!this.isBroadcasting || this.isMuted) {
          this.pcmAccumulator = [];
          return;
        }
        const input = event.inputBuffer.getChannelData(0);
        for (let i = 0; i < input.length; i++) {
          this.pcmAccumulator.push(input[i]);
        }
        if (this.pcmAccumulator.length >= flushThresholdSamples) {
          const chunkSamples = this.pcmAccumulator.splice(0, this.pcmAccumulator.length);
          const base64Pcm = this.downsampleFloat32ToInt16Base64(chunkSamples, ctx.sampleRate, 16000);
          if (base64Pcm && base64Pcm.length <= 96000) {
            this.seq += 1;
            sendCallSignal({
              type: 'call:audio_chunk',
              roomId: this.roomId,
              mode: 'voice',
              targetRole: opts.targetRole || 'all',
              targetUserId: opts.targetUserId,
              fromName: opts.fromName,
              payload: {
                chunk: base64Pcm,
                encoding: 'pcm16',
                sampleRate: 16000,
                seq: this.seq,
                channel: this.channelName
              }
            });
          }
        }
      };

      const silentGain = ctx.createGain();
      silentGain.gain.value = 0;
      source.connect(processor);
      processor.connect(silentGain);
      silentGain.connect(ctx.destination);
      return true;
    } catch {
      this.stopBroadcast();
      return false;
    }
  }

  public stopBroadcast() {
    this.isBroadcasting = false;
    this.pcmAccumulator = [];
    if (this.processorNode) {
      try {
        this.processorNode.disconnect();
      } catch {}
      this.processorNode = null;
    }
    if (this.sourceNode) {
      try {
        this.sourceNode.disconnect();
      } catch {}
      this.sourceNode = null;
    }
    if (this.captureCtx) {
      try {
        void this.captureCtx.close();
      } catch {}
      this.captureCtx = null;
    }
    if (this.micStream) {
      this.micStream.getTracks().forEach((t) => t.stop());
      this.micStream = null;
    }
  }

  public dispose() {
    this.stopBroadcast();
    if (this.signalListener) {
      window.removeEventListener('doctorian-call-signal', this.signalListener);
      this.signalListener = null;
    }
    if (this.playbackCtx) {
      try {
        void this.playbackCtx.close();
      } catch {}
      this.playbackCtx = null;
    }
  }
}
