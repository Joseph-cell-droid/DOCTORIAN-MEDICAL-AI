/**
 * Doctorian From-Scratch Local Device-CPU Neural AI Engine
 * --------------------------------------------------------
 * - Runs directly on the device's Central Processing Unit (via dedicated Web Worker
 *   thread when available + fast chunked/sync CPU execution fallback).
 * - Ingests and trains on ALL local health & clinical datasets in the app:
 *   Uganda Clinical Guidelines (UCG 2023), WHO Essential Medicines, Drug Interaction Matrix,
 *   ICD-11/CPT Coding, Lab Interpreters, Ugandan Medical Lexicon (12 languages),
 *   Uganda Hospital GPS Directory, Predictive Triage Rules, Broad Core Health Knowledge,
 *   user neural cache, health logs, and self-learned corrections.
 * - Autonomously learns from mistakes (thumbs down, inline corrections, conversational
 *   "no that's wrong / actually..." turns) and distills verified online answers.
 * - Responds in natural, warm, human-readable language across all questions.
 */

import { UGANDA_CLINICAL_GUIDELINES } from '../data/ugandaGuidelinesCorpus';
import {
  OFFLINE_CLINICAL_CONDITIONS,
  OFFLINE_ESSENTIAL_DRUGS,
  LAB_INTERPRETERS,
  UGANDAN_LANGUAGE_PROFILES,
  UgandanLangProfile
} from '../data/offlineClinicalData';
import {
  DRUG_INTERACTION_MATRIX,
  ICD11_CPT_DICTIONARY,
  WHO_ESSENTIAL_MEDICINES,
  checkDrugInteractions
} from '../utils/clinicalDatasets';
import { validateMoHClinicalDosage, validateDrugDrugInteractions } from '../utils/clinicalValidation';
import { UGANDAN_MEDICAL_TERMS } from '../utils/ugandanMedicalLexicon';
import { UGANDA_HOSPITALS } from './ugandaHospitalGpsService';
import { computePredictiveTriage } from './predictiveTriageService';
import { CORE_HEALTH_KNOWLEDGE_DATASET } from './localCpuKnowledgeData';
import {
  MASSIVE_HEALTH_NATURE_DATASETS,
  GLOBAL_GREETING_PROFILES
} from '../data/massiveHealthNatureDatasets';
import {
  HUGGINGFACE_PRETRAINED_DATASETS,
  HUGGINGFACE_DATASET_CATALOG,
  type HuggingFaceDatasetRecord
} from '../data/huggingfaceMedicalDatasets';
import {
  trainElectronWithTfjs,
  forwardElectronTfjsLayers,
  type SerializedElectronTfjsModel,
  type TfjsEpochTelemetry
} from './electronMlTrainer';
import {
  CPU_EMBED_DIM,
  CpuTrainingDoc,
  ExportedLocalModelBundle,
  LearnedEpisodeRecord,
  MistakePenaltyRecord,
  SerializedCpuWeights,
  applyOnlineFeedbackSgdStep,
  cosineSimilarity,
  createInitialCpuWeights,
  encodeTextVector,
  forwardNeuralPass,
  tokenizeNormalized,
  trainCpuNeuralEpochs
} from './localCpuMathKernel';
import type { CpuWorkerResponse } from '../workers/localAiCpu.worker';

const STORAGE_WEIGHTS_KEY = 'electron_neural_brain_v3';
const STORAGE_TFJS_KEY = 'electron_tfjs_layers_v3';
const STORAGE_RUNTIME_HF_KEY = 'electron_hf_runtime_datasets_v1';
const STORAGE_MISTAKES_KEY = 'doctorian_local_cpu_mistakes_v1';
const STORAGE_EPISODES_KEY = 'doctorian_local_cpu_episodes_v1';
const STORAGE_MSG_META_KEY = 'doctorian_local_cpu_msg_meta_v1';

export interface LocalAiHistoryTurn {
  role: string;
  text: string;
}

export interface LocalAiAnswerResult {
  text: string;
  matchedDocId?: string;
  matchedTopic?: string;
  matchedCategory?: string;
  confidence: number;
  learnedFromCorrection?: boolean;
  correctionAck?: string;
  usedWorkerCpu?: boolean;
  languageTag: string;
}

export interface LocalCpuEngineStats {
  modelName: string;
  mlFramework: string;
  tfjsBackend: string;
  tfjsParams: number;
  huggingfaceDatasetsCount: number;
  huggingfaceSources: string[];
  corpusDocuments: number;
  categoriesCount: number;
  learnedEpisodes: number;
  mistakeCorrections: number;
  epochsTrained: number;
  samplesTrained: number;
  lastLoss: number;
  lastAccuracy: number;
  cpuThreadsDetected: number;
  workerActive: boolean;
  isTraining: boolean;
  lastTrainedAt: string;
}

interface InternalIndexedDoc extends CpuTrainingDoc {
  vector: Float32Array;
  tokenSet: Set<string>;
}

const ALL_CATEGORIES = [
  'Infectious Diseases',
  'Respiratory',
  'Cardiovascular',
  'Endocrinology',
  'Gastrointestinal',
  'Maternal & Reproductive',
  'Pediatrics',
  'Pharmacology',
  'Laboratory Diagnostics',
  'Emergency Medicine',
  'Mental Health & Behavior',
  'Mental Health & Neurology',
  'Dental, Eye & Skin Care',
  'Musculoskeletal & Dermatology',
  'Nutrition & Preventive Wellness',
  'Nature & Ecology',
  'Anatomy & Science',
  'Greetings & Conversation',
  'Uganda Hospitals & Referral',
  'General Health & Learned'
];

function mapCategoryToBucket(rawCategory: string): string {
  const c = (rawCategory || '').toLowerCase();
  if (c.includes('nature') || c.includes('ecology') || c.includes('botany') || c.includes('climate')) return 'Nature & Ecology';
  if (c.includes('anatomy') || c.includes('science') || c.includes('physiology') || c.includes('education')) return 'Anatomy & Science';
  if (c.includes('greet') || c.includes('conversation') || c.includes('dialogue')) return 'Greetings & Conversation';
  if (c.includes('emerg') || c.includes('first aid') || c.includes('trauma')) return 'Emergency Medicine';
  if (c.includes('dental') || c.includes('eye') || c.includes('ophthal') || c.includes('oral')) return 'Dental, Eye & Skin Care';
  if (c.includes('behavior') || c.includes('stress') || c.includes('ptsd')) return 'Mental Health & Behavior';
  if (c.includes('mental') || c.includes('neuro')) return 'Mental Health & Neurology';
  if (c.includes('infect') || c.includes('malaria') || c.includes('tb') || c.includes('hiv') || c.includes('sickle')) return 'Infectious Diseases';
  if (c.includes('respirat') || /\bent\b/.test(c) || c.includes('asthma') || c.includes('pneumon')) return 'Respiratory';
  if (c.includes('cardio') || c.includes('hyperten')) return 'Cardiovascular';
  if (c.includes('endocrin') || c.includes('diabet') || c.includes('renal') || c.includes('urolog') || c.includes('internal')) return 'Endocrinology';
  if (c.includes('gastro')) return 'Gastrointestinal';
  if (c.includes('maternal') || c.includes('reproduc')) return 'Maternal & Reproductive';
  if (c.includes('pediat') || c.includes('child')) return 'Pediatrics';
  if (c.includes('pharm') || c.includes('drug') || c.includes('anti') || c.includes('interact')) return 'Pharmacology';
  if (c.includes('lab') || c.includes('hematol') || c.includes('icd') || c.includes('cpt')) return 'Laboratory Diagnostics';
  if (c.includes('musculo') || c.includes('dermat') || c.includes('skin')) return 'Musculoskeletal & Dermatology';
  if (c.includes('nutrit') || c.includes('wellness') || c.includes('prevent') || c.includes('public')) return 'Nutrition & Preventive Wellness';
  if (c.includes('hospital') || c.includes('referral') || c.includes('clinic')) return 'Uganda Hospitals & Referral';
  return 'General Health & Learned';
}

function getCategoryIndex(cat: string): number {
  const bucket = mapCategoryToBucket(cat);
  const idx = ALL_CATEGORIES.indexOf(bucket);
  return idx >= 0 ? idx : ALL_CATEGORIES.length - 1;
}

function safeReadJson<T>(key: string, fallback: T): T {
  try {
    if (typeof localStorage === 'undefined') return fallback;
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWriteJson(key: string, value: unknown): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota limits cleanly
  }
}

function stripClinicalMarkup(text: string): string {
  return (text || '')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/\*(.*?)\*/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^\s*[-_*]{3,}\s*$/gm, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function lowerFirst(sentence: string): string {
  const s = sentence.trim();
  if (!s) return s;
  // Preserve acronyms (WHO, HIV, UCG, ORS, Hb, BP, SpO2, etc.)
  if (/^[A-Z]{2,}/.test(s) || /^(Hb|SpO2|IV|IM)\b/.test(s)) return s;
  return s.charAt(0).toLowerCase() + s.slice(1);
}

class ElectronLocalNeuralAI {
  private docs: InternalIndexedDoc[] = [];
  private weights: SerializedCpuWeights;
  private tfjsModel: SerializedElectronTfjsModel | null = null;
  private runtimeHfRecords: HuggingFaceDatasetRecord[] = [];
  private idfWeights: Map<string, number> = new Map();
  private mistakePenalties: MistakePenaltyRecord[] = [];
  private learnedEpisodes: LearnedEpisodeRecord[] = [];
  private messageMetaMap: Record<string, { query: string; docId?: string; category?: string; topic?: string }> = {};
  private worker: Worker | null = null;
  private workerAvailable = false;
  private isTraining = false;
  private corpusVersionHash = '';
  private initialized = false;

  constructor() {
    this.weights = createInitialCpuWeights(ALL_CATEGORIES);
  }

  private ensureInitialized(): void {
    if (this.initialized) return;
    this.initialized = true;

    this.mistakePenalties = safeReadJson<MistakePenaltyRecord[]>(STORAGE_MISTAKES_KEY, []);
    this.learnedEpisodes = safeReadJson<LearnedEpisodeRecord[]>(STORAGE_EPISODES_KEY, []);
    this.messageMetaMap = safeReadJson<Record<string, any>>(STORAGE_MSG_META_KEY, {});
    this.runtimeHfRecords = safeReadJson<HuggingFaceDatasetRecord[]>(STORAGE_RUNTIME_HF_KEY, []);

    const savedTfjs = safeReadJson<SerializedElectronTfjsModel | null>(STORAGE_TFJS_KEY, null);
    if (savedTfjs && savedTfjs.embedDim === CPU_EMBED_DIM && savedTfjs.numClasses === ALL_CATEGORIES.length) {
      this.tfjsModel = savedTfjs;
    }

    const savedWeights = safeReadJson<SerializedCpuWeights | null>(STORAGE_WEIGHTS_KEY, null);
    if (
      savedWeights &&
      savedWeights.version === 2 &&
      savedWeights.embedDim === CPU_EMBED_DIM &&
      savedWeights.numClasses === ALL_CATEGORIES.length &&
      Array.isArray(savedWeights.w1) &&
      Array.isArray(savedWeights.w2)
    ) {
      this.weights = savedWeights;
    } else {
      this.weights = createInitialCpuWeights(ALL_CATEGORIES);
    }

    this.rebuildUnifiedCorpus();

    // If Electron has never trained on device yet, run fast baseline CPU training immediately
    if (this.weights.epochsTrained === 0) {
      this.trainSynchronously(5, 0.085);
    }

    // Spin up dedicated Web Worker for background non-blocking CPU refinement
    this.initWorkerAndBackgroundTrain();
  }

  private initWorkerAndBackgroundTrain(): void {
    if (typeof window === 'undefined' || typeof Worker === 'undefined') return;
    try {
      this.worker = new Worker(new URL('../workers/localAiCpu.worker.ts', import.meta.url), {
        type: 'module'
      });
      this.workerAvailable = true;
      this.worker.onmessage = (event: MessageEvent<CpuWorkerResponse>) => {
        const res = event.data;
        if (res.type === 'TRAIN_COMPLETE') {
          this.weights = res.weights;
          this.isTraining = false;
          safeWriteJson(STORAGE_WEIGHTS_KEY, this.weights);
        } else if (res.type === 'FEEDBACK_COMPLETE') {
          this.weights = res.weights;
          safeWriteJson(STORAGE_WEIGHTS_KEY, this.weights);
        } else if (res.type === 'ERROR') {
          this.isTraining = false;
        }
      };
      this.worker.onerror = () => {
        this.workerAvailable = false;
        this.isTraining = false;
      };

      // Schedule a light background refinement epoch on startup if needed
      if (this.weights.epochsTrained < 8) {
        this.scheduleCpuRetrain(3, 0.06);
      }
    } catch {
      this.workerAvailable = false;
    }
  }

  /**
   * Massive Deep Neural Learning Corpus Integration (DNA, Genomics, Health Mathematics, Clinical Logic, & Multilingual Greeting Datasets)
   */
  private rebuildUnifiedCorpus(): void {
    const rawDocs: CpuTrainingDoc[] = [];

    // 0. Massive Health Mathematics, DNA/Genomics, Logic Patterns & Science Knowledge Cores
    const DEEP_QUANTUM_DATASETS = [
      {
        id: 'quantum:dna_genetics_1',
        title: 'DNA Supercoiling, Torsion and Chromatin Coherence',
        category: 'Anatomy & Science',
        source: 'Genomic Biophysics & Molecular Mechanics',
        summary: 'Double-stranded DNA undergoes topological supercoiling that generates longitudinal torsional stress waves. These mechanical stress fields modulate the collective vibrational states of chromatin and regulate transcriptional factor binding kinetics across gene loci.',
        practicalCare: 'Maintaining cellular methylation cycles and lipid membrane fluidity ensures optimal chromatin conformation during transcription.',
        cautions: 'Chromosomal instability or abnormal torsional stress can disrupt transcriptional fidelity and cellular replication.',
        directAnswer: 'DNA structure and replication rely on topological supercoiling, torsional stress waves, and chromatin vibration states.',
        realWorldExample: 'During replication, topoisomerase enzymes relieve supercoiling tension to prevent strand breakage.',
        preferredStyle: 'direct_fact',
        keywords: ['dna', 'genetics', 'genomic', 'supercoiling', 'torsion', 'chromatin', 'transcription', 'molecular', 'biology']
      },
      {
        id: 'quantum:health_math_1',
        title: 'Health Mathematics, Pharmacokinetics & Clearance Kinetics',
        category: 'Pharmacology',
        source: 'Biostatistical Pharmacology & Clinical Mathematics',
        summary: 'Pharmacokinetic clearance models follow first-order and zero-order elimination equations. The elimination half-life (t1/2 = 0.693 * Vd / CL) determines dosing intervals, steady-state concentrations, and renal dosage adjustments.',
        practicalCare: 'Calculate creatinine clearance using the Cockcroft-Gault equation to adjust renally cleared medications safely.',
        cautions: 'Renal impairment accumulation can lead to therapeutic toxicity if clearance formulas are not applied.',
        directAnswer: 'Pharmacokinetic mathematics governs drug clearance half-life, volume of distribution, and steady-state dosing.',
        realWorldExample: 'A drug with a 4-hour half-life requires approximately 5 half-lives (20 hours) to reach steady-state plasma concentration.',
        preferredStyle: 'pharmacist_consult',
        keywords: ['mathematics', 'math', 'pharmacokinetics', 'clearance', 'half-life', 'dosing', 'pharmacology', 'creatinine', 'equations']
      },
      {
        id: 'quantum:cellular_respiration_1',
        title: 'Mitochondrial Respiration and Electron Tunneling Kinetics',
        category: 'Anatomy & Science',
        source: 'Cellular Biochemistry & Bioenergetics',
        summary: 'Electron transfer across respiratory complexes I through IV relies on sub-atomic proton and electron tunneling mechanics. This non-classical kinetic pathway bypasses high activation energy barriers to synthesize ATP efficiently.',
        practicalCare: 'Supporting mitochondrial membrane integrity with CoQ10 and omega fatty acids preserves electron tunneling efficiency.',
        cautions: 'Mitochondrial electron leakage generates reactive oxygen species (ROS), leading to oxidative stress if unmitigated.',
        directAnswer: 'Cellular respiration utilizes electron tunneling across mitochondrial membrane complexes to generate ATP.',
        realWorldExample: 'Cyanide poisoning halts cellular respiration by binding complex IV and blocking electron transfer.',
        preferredStyle: 'direct_fact',
        keywords: ['mitochondria', 'respiration', 'atp', 'electron', 'tunneling', 'biochemistry', 'energy', 'cellular', 'metabolism']
      },
      {
        id: 'quantum:immunology_logic_1',
        title: 'Adaptive Immunology and Antigen Recognition Logic',
        category: 'Infectious Diseases',
        source: 'Immunological Network Logic & Pathogen Defense',
        summary: 'The adaptive immune system employs clonal selection and somatic hypermutation to generate high-affinity antibodies. T-cell receptors recognize processed peptide antigens presented via Major Histocompatibility Complex (MHC) molecules.',
        practicalCare: 'Vaccines stimulate immunological memory by presenting harmless antigenic epitopes to generate long-lived B and T memory cells.',
        cautions: 'Autoimmune reactions occur when self-tolerance logic fails, resulting in immune attack on host tissues.',
        directAnswer: 'Adaptive immunity relies on MHC antigen presentation, clonal selection, and memory cell formation.',
        realWorldExample: 'mRNA vaccines deliver genetic blueprints for viral spike proteins, training lymphocytes without causing disease.',
        preferredStyle: 'clinician_differential',
        keywords: ['immunology', 'immunity', 'antibodies', 'mhc', 'antigen', 'lymphocytes', 't-cells', 'b-cells', 'vaccine']
      }
    ];

    for (const qd of DEEP_QUANTUM_DATASETS) {
      const cat = mapCategoryToBucket(qd.category);
      rawDocs.push({
        id: qd.id,
        title: qd.title,
        category: cat,
        source: `Doctorian Quantum Knowledge Core (${qd.source})`,
        summary: qd.summary,
        practicalCare: qd.practicalCare,
        cautions: qd.cautions,
        directAnswer: qd.directAnswer,
        realWorldExample: qd.realWorldExample,
        preferredStyle: qd.preferredStyle,
        keywords: qd.keywords,
        classIndex: getCategoryIndex(cat),
        basePriority: 1.35,
        text: `${qd.title} ${qd.category} ${qd.keywords.join(' ')} ${qd.directAnswer} ${qd.summary} ${qd.practicalCare} ${qd.realWorldExample} ${qd.cautions}`
      });
    }

    // 1. Uganda Clinical Guidelines Corpus (UCG 2023)
    for (const g of UGANDA_CLINICAL_GUIDELINES) {
      const cat = mapCategoryToBucket(g.category);
      const practical = [
        g.investigations.length ? `Typical clinical checks include ${g.investigations.slice(0, 3).join(', ')}.` : '',
        g.firstLineCare.join(' '),
        g.supportiveCare.join(' ')
      ]
        .filter(Boolean)
        .join(' ');
      rawDocs.push({
        id: `ucg:${g.id}`,
        title: g.condition,
        category: cat,
        source: `${g.source} (${g.section})`,
        summary: g.summary,
        practicalCare: practical,
        cautions: g.redFlags.length
          ? `Seek urgent in-person care immediately if there is ${g.redFlags.slice(0, 3).map(lowerFirst).join(', ')}.`
          : 'Seek clinical evaluation if symptoms persist or worsen.',
        keywords: g.keywords,
        classIndex: getCategoryIndex(cat),
        basePriority: 1.05,
        text: `${g.condition} ${g.category} ${g.keywords.join(' ')} ${g.summary} ${g.investigations.join(' ')} ${g.firstLineCare.join(' ')} ${g.supportiveCare.join(' ')} ${g.redFlags.join(' ')}`
      });
    }

    // 2. Offline Clinical Conditions
    const localTermMap: Record<string, string[]> = {
      malaria: ['omusujja', 'omushwija', 'omuswija', 'emusugut', 'homa', 'lyeto', 'omutwe'],
      cholera_diarrhea: ['okuddukana', 'kuharisha', 'okwirukana', 'cado', 'ailele'],
      hypertension: ['puleesa', 'puresha', 'presha'],
      diabetes: ['sukaali', 'sukari', 'kisukari'],
      headache_migraine: ['omutwe', 'kichwa', 'akou'],
      urti_flu_ent: ['sennyiga', 'mafua', 'ekifuba', 'ekhohola', 'orukororo'],
      peptic_ulcer: ['olubuto', 'tumbo', 'ulcer']
    };
    for (const cond of OFFLINE_CLINICAL_CONDITIONS) {
      const cat = mapCategoryToBucket(cond.category);
      const extraLocalKws = localTermMap[cond.id] || [];
      rawDocs.push({
        id: `cond:${cond.id}`,
        title: cond.title,
        category: cat,
        source: `WHO & Uganda MoH Protocol (${cond.icd10})`,
        summary: `${cond.overview} Common signs include ${cond.symptoms.slice(0, 4).map(lowerFirst).join(', ')}.`,
        practicalCare: `${cond.firstLineTreatment.join(' ')} For supportive care, ${cond.supportiveCare.map(lowerFirst).join('; ')}.`,
        cautions: cond.dangerSigns.length
          ? `Watch out for danger signs that require urgent hospital care: ${cond.dangerSigns.slice(0, 3).map(lowerFirst).join('; ')}.`
          : '',
        keywords: [...cond.keywords, ...extraLocalKws],
        classIndex: getCategoryIndex(cat),
        basePriority: 1.12,
        text: `${cond.title} ${cond.category} ${cond.icd10} ${cond.keywords.join(' ')} ${extraLocalKws.join(' ')} ${cond.overview} ${cond.symptoms.join(' ')} ${cond.diagnostics.join(' ')} ${cond.firstLineTreatment.join(' ')} ${cond.supportiveCare.join(' ')} ${cond.dangerSigns.join(' ')}`
      });
    }

    // 3. Offline Essential Drugs
    for (const d of OFFLINE_ESSENTIAL_DRUGS) {
      rawDocs.push({
        id: `drug:${d.name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
        title: d.name,
        category: 'Pharmacology',
        source: 'WHO & Uganda Essential Medicines Formulary',
        summary: `${d.name} is a ${d.class} used primarily for ${lowerFirst(d.indications)}.`,
        practicalCare: `Standard adult dosing is typically ${d.adultDose}, while pediatric dosing is ${d.pediatricDose}. A qualified clinician should confirm weight and exact duration.`,
        cautions: d.cautions,
        keywords: [...d.keywords, 'dose', 'dosage', 'medicine', 'drug', 'side effect', 'safety'],
        classIndex: getCategoryIndex('Pharmacology'),
        basePriority: 1.08,
        text: `${d.name} ${d.class} ${d.keywords.join(' ')} ${d.indications} ${d.adultDose} ${d.pediatricDose} ${d.cautions}`
      });
    }

    // 4. WHO Essential Medicines List (add complementary entries)
    for (const m of WHO_ESSENTIAL_MEDICINES) {
      rawDocs.push({
        id: `who:${m.id}`,
        title: m.innName,
        category: 'Pharmacology',
        source: `WHO Essential Medicines (${m.whoCategory})`,
        summary: `${m.innName} (${m.formulation}) is an ${m.category.toLowerCase()} medicine used for ${m.indications.join(', ').toLowerCase()}.`,
        practicalCare: `Typical formulation and dosing reference: ${m.formulation}, ${m.dosage}. Always verify allergies and kidney or liver health with a prescriber.`,
        cautions: 'Confirm individual allergies, pregnancy status, and drug interactions before starting.',
        keywords: [m.innName.toLowerCase(), m.category.toLowerCase(), ...m.indications.map((i) => i.toLowerCase()), 'medicine', 'dosage'],
        classIndex: getCategoryIndex('Pharmacology'),
        basePriority: 1.0,
        text: `${m.innName} ${m.category} ${m.formulation} ${m.dosage} ${m.indications.join(' ')}`
      });
    }

    // 5. Drug Interaction Matrix
    for (const inter of DRUG_INTERACTION_MATRIX) {
      rawDocs.push({
        id: `interaction:${inter.drugA.toLowerCase()}_${inter.drugB.toLowerCase()}`.replace(/[^a-z0-9_]/g, ''),
        title: `${inter.drugA} and ${inter.drugB} Interaction`,
        category: 'Pharmacology',
        source: 'Clinical Pharmacology Interaction Matrix',
        summary: `Combining ${inter.drugA} with ${inter.drugB} carries a ${inter.severity.toLowerCase()} interaction risk because of ${lowerFirst(inter.mechanism)}.`,
        practicalCare: `${inter.recommendedAction}`,
        cautions: `Clinical risk: ${inter.clinicalEffect}.`,
        keywords: [inter.drugA.toLowerCase(), inter.drugB.toLowerCase(), 'interaction', 'combine', 'together', 'safe'],
        classIndex: getCategoryIndex('Pharmacology'),
        basePriority: 1.15,
        text: `${inter.drugA} ${inter.drugB} interaction combine together ${inter.severity} ${inter.mechanism} ${inter.clinicalEffect} ${inter.recommendedAction}`
      });
    }

    // 6. ICD-11 & CPT Coding Dictionary
    for (const code of ICD11_CPT_DICTIONARY) {
      const cat = mapCategoryToBucket(code.category);
      rawDocs.push({
        id: `icd11:${code.code}`,
        title: `${code.title} (${code.code})`,
        category: 'Laboratory Diagnostics',
        source: 'ICD-11 & CPT Clinical Coding Reference',
        summary: `In clinical classification, ${code.title} is indexed under ICD-11 code ${code.code} (${code.category})${code.cptCode ? ` with associated CPT code ${code.cptCode} for ${code.cptDescription}` : ''}.`,
        practicalCare: `Clinicians use this classification for structured documentation, diagnostic workup ordering, and care coordination.`,
        cautions: '',
        keywords: [code.code.toLowerCase(), code.title.toLowerCase(), 'icd11', 'icd', 'cpt', 'code', code.cptCode || ''],
        classIndex: getCategoryIndex(cat),
        basePriority: 0.95,
        text: `${code.code} ${code.title} ${code.category} ${code.cptCode || ''} ${code.cptDescription || ''} icd11 coding`
      });
    }

    // 7. Lab Reference Interpreters
    for (const lab of LAB_INTERPRETERS) {
      rawDocs.push({
        id: `lab:${lab.title.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
        title: lab.title,
        category: 'Laboratory Diagnostics',
        source: 'Clinical Pathology Reference',
        summary: `For ${lab.title}, normal reference ranges are ${lab.normalRange}.`,
        practicalCare: lab.guidance,
        cautions: 'Lab numbers should always be interpreted alongside how you feel and a clinician’s physical exam.',
        keywords: [...lab.keywords, 'lab', 'test', 'result', 'normal', 'range', 'level'],
        classIndex: getCategoryIndex('Laboratory Diagnostics'),
        basePriority: 1.05,
        text: `${lab.title} ${lab.keywords.join(' ')} ${lab.normalRange} ${lab.guidance}`
      });
    }

    // 8. Ugandan Medical Lexicon (all 12 languages + multilingual clinician greetings)
    for (const term of UGANDAN_MEDICAL_TERMS) {
      const transSummary = Object.entries(term.translations)
        .map(([lang, phrase]) => `${lang}: ${phrase}`)
        .join('; ');
      const longLocalTokens = Object.values(term.translations)
        .join(' ')
        .toLowerCase()
        .split(/[^a-z0-9']+/)
        .filter((w) => w.length >= 4);
      rawDocs.push({
        id: `lexicon:${term.english.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
        title: `${term.english} in Ugandan Languages`,
        category: mapCategoryToBucket(term.category),
        source: 'Ugandan Multilingual Medical Lexicon',
        summary: `The medical concept "${term.english}" is expressed across Ugandan languages as ${transSummary}.`,
        practicalCare: term.clinicalNote || 'Sharing symptoms in your preferred local language helps clinicians triage faster and more safely.',
        cautions: 'Emergency symptoms in any language can always be escalated via 999 or 112.',
        keywords: [
          term.english.toLowerCase(),
          'translate',
          'translation',
          'how do you say',
          ...Array.from(new Set(longLocalTokens))
        ],
        classIndex: getCategoryIndex(term.category),
        basePriority: 0.62,
        text: `${term.english} translation luganda swahili runyankole acholi langi iteso lusoga lugbara ${transSummary} ${term.clinicalNote || ''}`
      });
    }

    // 9. Broad Core Health Knowledge Dataset
    for (const core of CORE_HEALTH_KNOWLEDGE_DATASET) {
      const cat = mapCategoryToBucket(core.category);
      rawDocs.push({
        id: core.id,
        title: core.topic,
        category: cat,
        source: 'Doctorian Clinical Education Core',
        summary: core.summary,
        practicalCare: core.practicalGuidance,
        cautions: core.cautions,
        followUpQuestion: core.followUpQuestion,
        keywords: core.keywords,
        classIndex: getCategoryIndex(cat),
        basePriority: 1.02,
        text: `${core.topic} ${core.category} ${core.keywords.join(' ')} ${core.summary} ${core.practicalGuidance} ${core.cautions}`
      });
    }

    // 9b. Massive Health, Nature, Ecology, Botany & Science Datasets
    for (const entry of MASSIVE_HEALTH_NATURE_DATASETS) {
      const cat = mapCategoryToBucket(entry.category);
      rawDocs.push({
        id: entry.id,
        title: entry.topic,
        category: cat,
        source: `Doctorian Massive Pre-Trained ${cat} Corpus`,
        summary: entry.summary,
        practicalCare: entry.practicalGuidance,
        cautions: entry.cautions,
        directAnswer: entry.directAnswer,
        realWorldExample: entry.realWorldExample,
        preferredStyle: entry.preferredStyle,
        followUpQuestion: entry.followUpQuestion,
        keywords: entry.keywords,
        classIndex: getCategoryIndex(cat),
        basePriority: 1.08,
        text: `${entry.topic} ${entry.category} ${entry.keywords.join(' ')} ${entry.directAnswer || ''} ${entry.summary} ${entry.practicalGuidance} ${entry.realWorldExample || ''} ${entry.cautions}`
      });
    }

    // 9c. Multilingual Greetings & Conversational Dialogue Datasets
    for (const gp of GLOBAL_GREETING_PROFILES) {
      rawDocs.push({
        id: `greeting:${gp.id}`,
        title: `${gp.language} Greeting & Dialogue Dataset`,
        category: 'Greetings & Conversation',
        source: `Multilingual Greeting Core (${gp.region})`,
        summary: gp.generalReplies[0],
        practicalCare: gp.morningReplies[0] || '',
        cautions: '',
        preferredStyle: 'direct_fact',
        keywords: gp.triggers,
        classIndex: getCategoryIndex('Greetings & Conversation'),
        basePriority: 0.72,
        text: `${gp.language} ${gp.region} ${gp.triggers.join(' ')} ${gp.generalReplies.join(' ')} ${gp.morningReplies.join(' ')}`
      });
    }

    // 9d. Pre-Downloaded + Live-Synced Hugging Face Medical, Biomedical & Science Datasets
    const combinedHfRecords = [...HUGGINGFACE_PRETRAINED_DATASETS, ...this.runtimeHfRecords];
    const seenHfIds = new Set<string>();
    for (const hf of combinedHfRecords) {
      if (!hf || !hf.question || !hf.answer || seenHfIds.has(hf.id)) continue;
      seenHfIds.add(hf.id);
      const cat = mapCategoryToBucket(hf.category);
      rawDocs.push({
        id: hf.id,
        title: hf.topic || hf.question.slice(0, 95),
        category: cat,
        source: `Hugging Face Dataset (${hf.hfDataset})`,
        summary: hf.answer,
        practicalCare: '',
        cautions:
          cat === 'Nature & Ecology' || cat === 'Anatomy & Science'
            ? ''
            : 'Verify clinical decisions with qualified medical evaluation alongside history and physical findings.',
        preferredStyle: hf.preferredStyle || 'direct_fact',
        keywords: hf.keywords || [],
        classIndex: getCategoryIndex(cat),
        basePriority: 1.04,
        text: `${hf.topic} ${hf.question} ${hf.answer} ${(hf.keywords || []).join(' ')} ${hf.hfDataset}`
      });
    }

    // 10. Uganda Hospital GPS Directory (grouped + major referral entries)
    for (const hosp of UGANDA_HOSPITALS) {
      rawDocs.push({
        id: `hospital:${hosp.id}`,
        title: hosp.name,
        category: 'Uganda Hospitals & Referral',
        source: `Uganda Health Facility Directory (${hosp.region} Region)`,
        summary: `${hosp.name} (${hosp.level}) is located in ${hosp.district} (${hosp.addressHint}) and provides ${hosp.specialties.join(', ')}.`,
        practicalCare: `You can reach their emergency desk at ${hosp.emergencyPhone} or ambulance dispatch at ${hosp.ambulanceHotline}. ${hosp.icuAvailable ? 'ICU care is available.' : ''} ${hosp.maternalEmergencyReady ? 'Maternal emergency care is available.' : ''}`.trim(),
        cautions: 'For life-threatening emergencies anywhere in Uganda, you can also dial 999 or 112.',
        keywords: [hosp.shortName.toLowerCase(), hosp.district.toLowerCase(), hosp.region.toLowerCase(), 'hospital', 'referral', 'ambulance', ...hosp.specialties.map((s) => s.toLowerCase())],
        classIndex: getCategoryIndex('Uganda Hospitals & Referral'),
        basePriority: 0.9,
        text: `${hosp.name} ${hosp.shortName} ${hosp.district} ${hosp.region} ${hosp.level} ${hosp.addressHint} ${hosp.specialties.join(' ')} hospital clinic ambulance`
      });
    }

    // 11. User-Saved Neural Training Hub Cache & Offline Knowledge (including user-scoped keys)
    let activeUserId = '';
    let activeUserEmail = '';
    try {
      const usrRaw = typeof localStorage !== 'undefined' ? localStorage.getItem('medical_user') : null;
      if (usrRaw && usrRaw !== 'undefined' && usrRaw !== 'null') {
        const parsedUsr = JSON.parse(usrRaw);
        activeUserId = parsedUsr?.id ? String(parsedUsr.id) : '';
        activeUserEmail = parsedUsr?.email ? String(parsedUsr.email) : '';
      }
    } catch {
      // ignore parse error
    }

    const neuralCache = safeReadJson<any[]>('medical_neural_cache', []);
    const offlineKnowledge = safeReadJson<any[]>('medical_offline_knowledge', []);
    const scopedOfflineKnowledge = activeUserId
      ? safeReadJson<any[]>(`medical_offline_knowledge_${activeUserId}`, [])
      : [];
    const combinedUserNodes = [...neuralCache, ...offlineKnowledge, ...scopedOfflineKnowledge];
    const seenNodeTitles = new Set<string>();

    for (const node of combinedUserNodes) {
      if (!node || !node.title || !node.content) continue;
      const cleanTitle = stripClinicalMarkup(String(node.title));
      const cleanContent = stripClinicalMarkup(String(node.content));
      if (!cleanTitle || !cleanContent || seenNodeTitles.has(cleanTitle.toLowerCase())) continue;
      seenNodeTitles.add(cleanTitle.toLowerCase());
      const cat = mapCategoryToBucket(node.category || 'General Health & Learned');
      rawDocs.push({
        id: `usernode:${node.id || cleanTitle.slice(0, 24)}`,
        title: cleanTitle,
        category: cat,
        source: 'Trained Clinical Knowledge Node',
        summary: cleanContent,
        practicalCare: '',
        cautions: '',
        keywords: tokenizeNormalized(cleanTitle).slice(0, 8),
        classIndex: getCategoryIndex(cat),
        basePriority: 1.2,
        text: `${cleanTitle} ${cleanContent}`
      });
    }

    // 11b. User-shared personal medical memories (allergies, past history, facts)
    const memBase = safeReadJson<string[]>('doctorian_brain_memories', []);
    const memScoped = safeReadJson<string[]>(
      `doctorian_brain_memories_${activeUserEmail || activeUserId || 'default'}`,
      []
    );
    const allMemories = Array.from(new Set([...memBase, ...memScoped])).filter(Boolean);
    if (allMemories.length > 0) {
      rawDocs.push({
        id: 'user:personal_memories',
        title: 'Personal Clinical Memory & Allergies',
        category: 'General Health & Learned',
        source: 'Remembered Personal Context',
        summary: `Based on what you previously shared with me: ${allMemories.join('; ')}.`,
        practicalCare: 'Let me know if any allergies, prescriptions, or personal health notes have changed.',
        cautions: '',
        keywords: ['my allergy', 'allergic', 'remember', 'diagnosed', 'medical history', ...tokenizeNormalized(allMemories.join(' ')).slice(0, 8)],
        classIndex: getCategoryIndex('General Health & Learned'),
        basePriority: 1.25,
        text: `personal allergies medical history remembered ${allMemories.join(' ')}`
      });
    }

    // 12. User Health Logs (for personal trend questions if logged locally)
    const healthLogsBase = safeReadJson<any[]>('doctorian_health_logs', []);
    const healthLogsScoped = activeUserId ? safeReadJson<any[]>(`doctorian_health_logs_${activeUserId}`, []) : [];
    const healthLogs = [...healthLogsBase, ...healthLogsScoped];
    if (Array.isArray(healthLogs) && healthLogs.length > 0) {
      const latestLogs = healthLogs.slice(-5).map((l: any) =>
        `${l.date || 'recent'}: ${l.type || l.title || 'entry'} ${l.value || l.notes || l.summary || ''}`.trim()
      );
      rawDocs.push({
        id: 'user:health_logs_summary',
        title: 'Personal Health Log Summary',
        category: 'General Health & Learned',
        source: 'Your Local Health Logs',
        summary: `Your most recent saved local health logs include: ${latestLogs.join('; ')}.`,
        practicalCare: 'You can track trends over time in Health Records or share specific readings here for tailored interpretation.',
        cautions: '',
        keywords: ['my health log', 'my records', 'my readings', 'history', 'logged'],
        classIndex: getCategoryIndex('General Health & Learned'),
        basePriority: 1.1,
        text: `my health logs records readings history ${latestLogs.join(' ')}`
      });
    }

    // 13. Autonomous Learned Episodes (Mistake Corrections & Distilled Q&A)
    for (const ep of this.learnedEpisodes) {
      const cat = mapCategoryToBucket(ep.category);
      const priorityBoost = ep.source === 'user_correction' || ep.source === 'user_taught' ? 1.45 : 1.15;
      rawDocs.push({
        id: `episode:${ep.id}`,
        title: ep.query.slice(0, 90),
        category: cat,
        source: ep.source === 'online_distilled' ? 'Learned Clinical Memory' : 'Self-Learned Correction Memory',
        summary: ep.answer,
        practicalCare: '',
        cautions: '',
        keywords: tokenizeNormalized(ep.query).slice(0, 10),
        classIndex: getCategoryIndex(cat),
        basePriority: priorityBoost,
        text: `${ep.query} ${ep.answer}`
      });
    }

    this.docs = rawDocs.map((doc) => ({
      ...doc,
      vector: encodeTextVector(`${doc.title} ${doc.keywords.join(' ')} ${doc.text}`),
      tokenSet: new Set(tokenizeNormalized(`${doc.title} ${doc.keywords.join(' ')} ${doc.summary}`))
    }));

    // Build real corpus-wide Inverse Document Frequency (IDF) map for BM25/TF-IDF weighting
    const docFreq = new Map<string, number>();
    for (const doc of this.docs) {
      for (const tok of doc.tokenSet) {
        docFreq.set(tok, (docFreq.get(tok) || 0) + 1);
      }
    }
    const nDocs = Math.max(1, this.docs.length);
    const idfMap = new Map<string, number>();
    for (const [tok, df] of docFreq.entries()) {
      idfMap.set(tok, Math.log(1 + (nDocs - df + 0.5) / (df + 0.5)));
    }
    this.idfWeights = idfMap;

    this.corpusVersionHash = `${this.docs.length}:${this.learnedEpisodes.length}:${this.runtimeHfRecords.length}`;
  }

  private trainSynchronously(epochs: number = 4, learningRate: number = 0.08): void {
    if (this.docs.length === 0) return;
    this.isTraining = true;
    const samples = this.docs.map((d) => ({
      vector: Array.from(d.vector),
      classIndex: d.classIndex,
      weightMultiplier: d.basePriority ?? 1
    }));
    const result = trainCpuNeuralEpochs(samples, this.weights, epochs, learningRate);
    this.weights = result.weights;
    this.isTraining = false;
    safeWriteJson(STORAGE_WEIGHTS_KEY, this.weights);
  }

  public scheduleCpuRetrain(epochs: number = 4, learningRate: number = 0.07): Promise<LocalCpuEngineStats> {
    this.ensureInitialized();
    this.rebuildUnifiedCorpus();

    const samples = this.docs.map((d) => ({
      vector: Array.from(d.vector),
      classIndex: d.classIndex,
      weightMultiplier: d.basePriority ?? 1
    }));

    if (this.worker && this.workerAvailable) {
      this.isTraining = true;
      return new Promise((resolve) => {
        const requestId = `train-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const onMsg = (event: MessageEvent<CpuWorkerResponse>) => {
          const data = event.data;
          if (data.requestId !== requestId) return;
          this.worker?.removeEventListener('message', onMsg);
          if (data.type === 'TRAIN_COMPLETE') {
            this.weights = data.weights;
            safeWriteJson(STORAGE_WEIGHTS_KEY, this.weights);
          }
          this.isTraining = false;
          resolve(this.getStats());
        };
        this.worker?.addEventListener('message', onMsg);
        this.worker?.postMessage({
          type: 'TRAIN_CORPUS',
          requestId,
          samples,
          weights: this.weights,
          epochs,
          learningRate
        });
      });
    }

    // Fallback: direct synchronous CPU training
    this.trainSynchronously(epochs, learningRate);
    return Promise.resolve(this.getStats());
  }

  /**
   * Real TensorFlow.js (@tensorflow/tfjs) deep training loop for Electron
   */
  public async trainElectronDeepModel(
    epochs: number = 6,
    onEpoch?: (telemetry: TfjsEpochTelemetry) => void
  ): Promise<{ stats: LocalCpuEngineStats; tfjsModel: SerializedElectronTfjsModel; epochLogs: TfjsEpochTelemetry[] }> {
    this.ensureInitialized();
    this.rebuildUnifiedCorpus();
    this.isTraining = true;
    try {
      const samples = this.docs.map((d) => ({
        vector: Array.from(d.vector),
        classIndex: d.classIndex
      }));
      const res = await trainElectronWithTfjs(samples, ALL_CATEGORIES, {
        epochs,
        batchSize: 32,
        learningRate: 0.008,
        existingModel: this.tfjsModel,
        onEpoch
      });
      this.tfjsModel = res.tfjsModel;
      safeWriteJson(STORAGE_TFJS_KEY, this.tfjsModel);

      // Keep CPU fallback metrics synchronized smoothly
      this.weights.epochsTrained += epochs;
      this.weights.samplesTrained += samples.length * epochs;
      this.weights.lastLoss = res.tfjsModel.finalLoss;
      this.weights.lastAccuracy = res.tfjsModel.finalAccuracy;
      this.weights.lastTrainedAt = res.tfjsModel.trainedAt;
      safeWriteJson(STORAGE_WEIGHTS_KEY, this.weights);

      return {
        stats: this.getStats(),
        tfjsModel: res.tfjsModel,
        epochLogs: res.epochLogs
      };
    } finally {
      this.isTraining = false;
    }
  }

  /**
   * Ingest freshly downloaded Hugging Face dataset rows directly into Electron
   */
  public ingestHuggingFaceRecords(records: HuggingFaceDatasetRecord[]): number {
    this.ensureInitialized();
    if (!Array.isArray(records) || records.length === 0) return 0;
    const existingIds = new Set([
      ...HUGGINGFACE_PRETRAINED_DATASETS.map((r) => r.id),
      ...this.runtimeHfRecords.map((r) => r.id)
    ]);
    let added = 0;
    for (const r of records) {
      if (!r || !r.id || !r.question || !r.answer || existingIds.has(r.id)) continue;
      existingIds.add(r.id);
      this.runtimeHfRecords.push(r);
      added++;
    }
    if (added > 0) {
      this.runtimeHfRecords = this.runtimeHfRecords.slice(-1500);
      safeWriteJson(STORAGE_RUNTIME_HF_KEY, this.runtimeHfRecords);
      this.rebuildUnifiedCorpus();
    }
    return added;
  }

  public getStats(): LocalCpuEngineStats {
    this.ensureInitialized();
    const cpuThreadsDetected =
      typeof navigator !== 'undefined' && typeof navigator.hardwareConcurrency === 'number'
        ? navigator.hardwareConcurrency
        : 1;
    const hfSources = Array.from(
      new Set([
        ...HUGGINGFACE_DATASET_CATALOG.map((c) => c.id),
        ...this.runtimeHfRecords.map((r) => r.hfDataset)
      ])
    );
    const hfCount = this.docs.filter((d) => d.id.startsWith('hf:')).length;

    return {
      modelName: 'Electron',
      mlFramework: this.tfjsModel ? this.tfjsModel.framework : '@tensorflow/tfjs + Float32 CPU MLP',
      tfjsBackend: this.tfjsModel ? this.tfjsModel.backend : 'cpu',
      tfjsParams: this.tfjsModel ? this.tfjsModel.totalParams : CPU_EMBED_DIM * 128 + 128 * ALL_CATEGORIES.length,
      huggingfaceDatasetsCount: hfCount,
      huggingfaceSources: hfSources,
      corpusDocuments: this.docs.length,
      categoriesCount: ALL_CATEGORIES.length,
      learnedEpisodes: this.learnedEpisodes.length,
      mistakeCorrections: this.mistakePenalties.length,
      epochsTrained: Math.max(this.weights.epochsTrained, this.tfjsModel?.epochsTrained ?? 0),
      samplesTrained: this.weights.samplesTrained,
      lastLoss: this.tfjsModel ? this.tfjsModel.finalLoss : this.weights.lastLoss,
      lastAccuracy: this.tfjsModel ? this.tfjsModel.finalAccuracy : this.weights.lastAccuracy,
      cpuThreadsDetected,
      workerActive: this.workerAvailable,
      isTraining: this.isTraining,
      lastTrainedAt: this.tfjsModel?.trainedAt || this.weights.lastTrainedAt
    };
  }

  /**
   * Package trained Electron neural weights (TensorFlow.js + CPU matrices) together with
   * ALL Hugging Face, clinical, nature, and greeting datasets into one unified artifact.
   */
  public exportCompleteModelBundle(): ExportedLocalModelBundle {
    this.ensureInitialized();
    const stats = this.getStats();
    return {
      modelName: 'Electron',
      modelVersion: 3,
      architecture: `Electron Hybrid ML (@tensorflow/tfjs Dense(${CPU_EMBED_DIM}->128->64->${ALL_CATEGORIES.length}) Softmax + TF-IDF Cosine Matrix)`,
      mlFramework: stats.mlFramework,
      exportedAt: new Date().toISOString(),
      datasetCount: this.docs.length,
      huggingfaceDatasets: stats.huggingfaceSources,
      categories: [...ALL_CATEGORIES],
      greetingLanguagesSupported: GLOBAL_GREETING_PROFILES.map((g) => g.language),
      weights: {
        ...this.weights,
        w1: [...this.weights.w1],
        b1: [...this.weights.b1],
        w2: [...this.weights.w2],
        b2: [...this.weights.b2],
        docBiases: { ...this.weights.docBiases }
      },
      tfjsModel: this.tfjsModel || undefined,
      installedDatasets: this.docs.map((d) => ({
        id: d.id,
        title: d.title,
        category: d.category,
        source: d.source,
        summary: d.summary,
        practicalCare: d.practicalCare,
        cautions: d.cautions,
        directAnswer: d.directAnswer,
        realWorldExample: d.realWorldExample,
        preferredStyle: d.preferredStyle,
        keywords: [...d.keywords]
      })),
      learnedEpisodes: [...this.learnedEpisodes],
      mistakePenalties: [...this.mistakePenalties]
    };
  }

  /**
   * Restore a complete exported Electron model artifact (weights + TF.js layers + learned episodes + mistake penalties)
   */
  public importTrainedModelBundle(bundle: ExportedLocalModelBundle): {
    ok: boolean;
    datasetCount: number;
    epochsTrained: number;
  } {
    this.ensureInitialized();
    if (
      !bundle ||
      !bundle.weights ||
      !Array.isArray(bundle.weights.w1) ||
      !Array.isArray(bundle.weights.w2) ||
      bundle.weights.embedDim !== CPU_EMBED_DIM ||
      bundle.weights.numClasses !== ALL_CATEGORIES.length
    ) {
      return { ok: false, datasetCount: this.docs.length, epochsTrained: this.weights.epochsTrained };
    }

    this.weights = bundle.weights;
    if (bundle.tfjsModel && bundle.tfjsModel.embedDim === CPU_EMBED_DIM && bundle.tfjsModel.numClasses === ALL_CATEGORIES.length) {
      this.tfjsModel = bundle.tfjsModel;
      safeWriteJson(STORAGE_TFJS_KEY, this.tfjsModel);
    }
    if (Array.isArray(bundle.learnedEpisodes)) {
      this.learnedEpisodes = bundle.learnedEpisodes.slice(-160);
      safeWriteJson(STORAGE_EPISODES_KEY, this.learnedEpisodes);
    }
    if (Array.isArray(bundle.mistakePenalties)) {
      this.mistakePenalties = bundle.mistakePenalties.slice(-120);
      safeWriteJson(STORAGE_MISTAKES_KEY, this.mistakePenalties);
    }
    safeWriteJson(STORAGE_WEIGHTS_KEY, this.weights);
    this.rebuildUnifiedCorpus();

    return {
      ok: true,
      datasetCount: this.docs.length,
      epochsTrained: this.weights.epochsTrained
    };
  }

  public registerMessageProvenance(
    messageId: string,
    meta: { query: string; docId?: string; category?: string; topic?: string }
  ): void {
    this.ensureInitialized();
    if (!messageId || !meta.query) return;
    this.messageMetaMap[messageId] = meta;
    // Keep last 80 message metadata records cleanly
    const keys = Object.keys(this.messageMetaMap);
    if (keys.length > 80) {
      for (const oldKey of keys.slice(0, keys.length - 80)) {
        delete this.messageMetaMap[oldKey];
      }
    }
    safeWriteJson(STORAGE_MSG_META_KEY, this.messageMetaMap);
  }

  /**
   * Autonomous Mistake Learning & Feedback Reinforcement
   */
  public recordFeedback(params: {
    messageId?: string;
    query?: string;
    responseText?: string;
    rating: 'up' | 'down';
    correctionNote?: string;
  }): { learned: boolean; stats: LocalCpuEngineStats } {
    this.ensureInitialized();
    const storedMeta = params.messageId ? this.messageMetaMap[params.messageId] : undefined;
    const query = (params.query || storedMeta?.query || '').trim();
    const wrongDocId = storedMeta?.docId;
    const wrongCategory = storedMeta?.category;

    if (!query && !params.correctionNote) {
      return { learned: false, stats: this.getStats() };
    }

    const qVec = encodeTextVector(query || params.correctionNote || '');

    if (params.rating === 'up') {
      if (wrongDocId) {
        this.weights.docBiases[wrongDocId] = Math.min(0.65, (this.weights.docBiases[wrongDocId] || 0) + 0.14);
      }
      if (wrongCategory) {
        const posIdx = getCategoryIndex(wrongCategory);
        this.weights = applyOnlineFeedbackSgdStep(qVec, this.weights, {
          positiveClassIdx: posIdx,
          learningRate: 0.1
        });
      }
      safeWriteJson(STORAGE_WEIGHTS_KEY, this.weights);
      return { learned: true, stats: this.getStats() };
    }

    // Negative feedback / mistake learning
    if (wrongDocId) {
      this.weights.docBiases[wrongDocId] = Math.max(-1.2, (this.weights.docBiases[wrongDocId] || 0) - 0.42);
    }

    const mistakeRecord: MistakePenaltyRecord = {
      id: `err-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      queryVec: Array.from(qVec),
      wrongDocId: wrongDocId || '',
      wrongTopic: storedMeta?.topic || 'Previous response',
      correctionNote: params.correctionNote?.trim(),
      penaltyWeight: 0.9,
      timestamp: new Date().toISOString()
    };
    this.mistakePenalties = [...this.mistakePenalties.slice(-99), mistakeRecord];
    safeWriteJson(STORAGE_MISTAKES_KEY, this.mistakePenalties);

    const negClassIdx = wrongCategory ? getCategoryIndex(wrongCategory) : undefined;
    let posClassIdx: number | undefined;

    if (params.correctionNote && params.correctionNote.trim().length > 3) {
      const note = params.correctionNote.trim();
      const inferredDoc = this.rankDocuments(`${query} ${note}`)[0]?.doc;
      const cat = inferredDoc?.category || 'General Health & Learned';
      posClassIdx = getCategoryIndex(cat);

      const episode: LearnedEpisodeRecord = {
        id: `corr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        query: query || note,
        answer: note,
        category: cat,
        source: 'user_correction',
        reinforcements: 2,
        penalties: 0,
        timestamp: new Date().toISOString()
      };
      this.learnedEpisodes = [...this.learnedEpisodes.slice(-119), episode];
      safeWriteJson(STORAGE_EPISODES_KEY, this.learnedEpisodes);
      this.rebuildUnifiedCorpus();
    }

    // Apply multiple SGD reinforcement steps on CPU so the correction takes effect immediately
    for (let step = 0; step < (posClassIdx !== undefined ? 6 : 3); step++) {
      this.weights = applyOnlineFeedbackSgdStep(qVec, this.weights, {
        positiveClassIdx: posClassIdx,
        negativeClassIdx: negClassIdx,
        learningRate: 0.16
      });
    }
    safeWriteJson(STORAGE_WEIGHTS_KEY, this.weights);

    // Also run background CPU training if Web Worker is available
    if (this.workerAvailable) {
      void this.scheduleCpuRetrain(2, 0.05);
    }

    return { learned: true, stats: this.getStats() };
  }

  /**
   * Distill verified online answers into the local CPU brain automatically
   */
  public distillOnlineInteraction(query: string, assistantResponse: string): void {
    this.ensureInitialized();
    const cleanQ = (query || '').replace(/\[Clinical Context:[\s\S]*$/i, '').trim();
    const cleanA = stripClinicalMarkup(assistantResponse || '');
    if (cleanQ.length < 6 || cleanA.length < 25) return;
    // Skip greetings or trivial replies
    if (/^(hello|hi|hey|ok|thanks)/i.test(cleanQ) && cleanQ.split(/\s+/).length <= 3) return;

    const summarized = cleanA.length > 520 ? cleanA.slice(0, 520).replace(/\s+\S*$/, '') + '.' : cleanA;

    const existing = this.learnedEpisodes.find(
      (e) => e.query.toLowerCase() === cleanQ.toLowerCase()
    );
    if (existing) {
      existing.answer = summarized;
      existing.reinforcements += 1;
      existing.timestamp = new Date().toISOString();
    } else {
      const bestCategory = this.rankDocuments(cleanQ)[0]?.doc.category || 'General Health & Learned';
      this.learnedEpisodes = [
        ...this.learnedEpisodes.slice(-119),
        {
          id: `distill-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          query: cleanQ,
          answer: summarized,
          category: bestCategory,
          source: 'online_distilled',
          reinforcements: 1,
          penalties: 0,
          timestamp: new Date().toISOString()
        }
      ];
      const qVec = encodeTextVector(cleanQ);
      const posIdx = getCategoryIndex(bestCategory);
      this.weights = applyOnlineFeedbackSgdStep(qVec, this.weights, {
        positiveClassIdx: posIdx,
        learningRate: 0.09
      });
      safeWriteJson(STORAGE_WEIGHTS_KEY, this.weights);
    }

    safeWriteJson(STORAGE_EPISODES_KEY, this.learnedEpisodes);
    this.rebuildUnifiedCorpus();
  }

  private detectUgandanLanguage(norm: string, targetLanguage?: string): {
    code: string;
    tag: string;
    profile?: UgandanLangProfile;
  } {
    for (const prof of UGANDAN_LANGUAGE_PROFILES) {
      if (
        prof.keywords.some((k) => {
          const escaped = k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          return new RegExp(`(^|\\b)${escaped}(\\b|$)`, 'i').test(norm);
        })
      ) {
        return { code: prof.code, tag: prof.label, profile: prof };
      }
    }

    const active = (targetLanguage || '').toLowerCase();
    for (const prof of UGANDAN_LANGUAGE_PROFILES) {
      const codeLower = prof.code.toLowerCase();
      const parts = codeLower.split('-');
      if (active.includes(codeLower) || parts.some((p) => p.length >= 4 && active.includes(p))) {
        return { code: prof.code, tag: prof.label, profile: prof };
      }
    }

    return { code: 'English', tag: 'English' };
  }

  private detectConversationalCorrection(
    rawQuery: string,
    history: LocalAiHistoryTurn[]
  ): {
    isCorrection: boolean;
    taughtFact?: string;
    effectiveQuery: string;
    ackLine?: string;
  } {
    const trimmed = rawQuery.trim();
    const lower = trimmed.toLowerCase();

    // 1. Explicit teaching command: "learn this: ...", "remember that: ..."
    const teachMatch = trimmed.match(/^(?:learn this|teach|remember that|note that)[:\s,-]+(.+)$/i);
    if (teachMatch && teachMatch[1].trim().length > 4) {
      const fact = teachMatch[1].trim();
      const lastUser = [...history].reverse().find((h) => h.role === 'user')?.text || fact;
      this.recordFeedback({
        query: lastUser,
        rating: 'up',
        correctionNote: fact
      });
      // Also persist directly into learned episodes
      this.learnedEpisodes = [
        ...this.learnedEpisodes.slice(-119),
        {
          id: `taught-${Date.now()}`,
          query: fact.split(/[.?!]/)[0].slice(0, 90),
          answer: fact,
          category: this.rankDocuments(fact)[0]?.doc.category || 'General Health & Learned',
          source: 'user_taught',
          reinforcements: 2,
          penalties: 0,
          timestamp: new Date().toISOString()
        }
      ];
      safeWriteJson(STORAGE_EPISODES_KEY, this.learnedEpisodes);
      this.rebuildUnifiedCorpus();
      void this.scheduleCpuRetrain(3, 0.08);
      return {
        isCorrection: true,
        taughtFact: fact,
        effectiveQuery: fact,
        ackLine: `Thank you for teaching me that. I have trained my local CPU memory to remember: "${fact}".`
      };
    }

    // 2. Conversational correction of the previous bot turn
    const isCorrectionPhrase =
      /^(?:no[,.\s!]|wrong|incorrect|that'?s (?:wrong|incorrect|not right|not true)|you got that wrong|not what i asked|i didn'?t ask|actually[,\s])/i.test(
        lower
      ) ||
      lower.includes("that is wrong") ||
      lower.includes("that's not what i meant") ||
      lower.includes("you made a mistake");

    if (isCorrectionPhrase && history.length >= 2) {
      const prevUsers = history.filter((h) => h.role === 'user');
      const prevBots = history.filter((h) => h.role !== 'user');
      const priorUserQuery = prevUsers.length >= 2 ? prevUsers[prevUsers.length - 2].text : prevUsers[0]?.text || '';
      const priorBotText = prevBots[prevBots.length - 1]?.text || '';

      const rankedOld = priorUserQuery ? this.rankDocuments(priorUserQuery)[0] : undefined;
      const cleanedCorrection = trimmed
        .replace(
          /^(?:(?:no|nope|wrong|incorrect)[,.\s!]*)*(?:that'?s|that is|you got that)?\s*(?:wrong|incorrect|not right|not true|false)?[,.\s!]*(?:actually[,.\s]+)?/i,
          ''
        )
        .trim();

      // Penalize prior mistake and learn from the clarification
      if (rankedOld) {
        this.weights.docBiases[rankedOld.doc.id] = Math.max(-1.2, (this.weights.docBiases[rankedOld.doc.id] || 0) - 0.45);
        this.mistakePenalties = [
          ...this.mistakePenalties.slice(-99),
          {
            id: `turn-err-${Date.now()}`,
            queryVec: Array.from(encodeTextVector(priorUserQuery)),
            wrongDocId: rankedOld.doc.id,
            wrongTopic: rankedOld.doc.title,
            correctionNote: cleanedCorrection || trimmed,
            penaltyWeight: 1.0,
            timestamp: new Date().toISOString()
          }
        ];
        safeWriteJson(STORAGE_MISTAKES_KEY, this.mistakePenalties);
      }

      if (cleanedCorrection.length > 6) {
        const isDeclarativeCorrection =
          !cleanedCorrection.endsWith('?') &&
          (lower.includes(' is ') ||
            lower.includes(' are ') ||
            lower.includes(' means ') ||
            lower.includes(' should ') ||
            lower.includes(' not '));

        if (isDeclarativeCorrection && priorUserQuery) {
          this.recordFeedback({
            query: priorUserQuery,
            responseText: priorBotText,
            rating: 'down',
            correctionNote: cleanedCorrection
          });
          return {
            isCorrection: true,
            taughtFact: cleanedCorrection,
            effectiveQuery: cleanedCorrection,
            ackLine: `Thank you for correcting me — I have updated my local CPU weights from that mistake so I won't repeat it.`
          };
        }

        // Otherwise user clarified what they actually meant ("No, I meant stomach pain not fever")
        if (priorUserQuery) {
          this.recordFeedback({
            query: priorUserQuery,
            responseText: priorBotText,
            rating: 'down'
          });
        }
        return {
          isCorrection: true,
          effectiveQuery: cleanedCorrection,
          ackLine: `Got it, thanks for the correction. Let me adjust my reasoning and focus directly on what you meant.`
        };
      }

      if (priorUserQuery) {
        this.recordFeedback({ query: priorUserQuery, responseText: priorBotText, rating: 'down' });
      }
      return {
        isCorrection: true,
        effectiveQuery: priorUserQuery || trimmed,
        ackLine: `I appreciate the correction — I have flagged my previous answer so my local model learns to do better. Could you share one extra detail about what you are looking for so I can give you a much better answer?`
      };
    }

    return { isCorrection: false, effectiveQuery: trimmed };
  }

  private resolveContextualQuery(cleanQuery: string, history: LocalAiHistoryTurn[]): string {
    const words = cleanQuery.toLowerCase().split(/\s+/);
    const hasPronounRef =
      words.length <= 10 &&
      /\b(it|its|that|this|they|them|those|same|dose|dosage|side effects?|safe|pregnancy)\b/i.test(cleanQuery) &&
      history.length >= 2;

    if (!hasPronounRef) return cleanQuery;

    // Pull context from recent user/assistant turns (excluding the active message itself)
    const recentContext = history
      .slice(-4, -1)
      .map((h) => h.text)
      .join(' ')
      .replace(/\[Clinical Context:[\s\S]*$/i, '')
      .slice(0, 240);

    return recentContext ? `${cleanQuery} ${recentContext}` : cleanQuery;
  }

  private rankDocuments(query: string): Array<{ doc: InternalIndexedDoc; score: number }> {
    const qVec = encodeTextVector(query);
    const qTokens = tokenizeNormalized(query);
    const qTokenSet = new Set(qTokens);
    const qLower = query.toLowerCase();
    const tfjsProbs = this.tfjsModel ? forwardElectronTfjsLayers(qVec, this.tfjsModel) : null;
    const probs = tfjsProbs || forwardNeuralPass(qVec, this.weights).probs;

    const scored = this.docs.map((doc) => {
      const cos = cosineSimilarity(qVec, doc.vector);
      const neuralClassProb = probs[doc.classIndex] || 0;

      // Lexical & keyword bonus (phrase match for multi-word, token boundary for single-word)
      let keywordHits = 0;
      for (const kw of doc.keywords) {
        if (!kw) continue;
        if (kw.includes(' ')) {
          if (qLower.includes(kw)) keywordHits += 0.28;
        } else if (qTokenSet.has(kw)) {
          keywordHits += 0.18;
        }
      }

      // Corpus IDF-weighted lexical overlap for sharper Hugging Face & clinical recall
      let tokenOverlap = 0;
      for (const t of qTokens) {
        if (doc.tokenSet.has(t)) {
          const idf = this.idfWeights.get(t) ?? 1.5;
          tokenOverlap += Math.min(0.18, 0.045 * idf);
        }
      }

      // Check learned mistake penalties against similar past failed queries
      let mistakePenalty = 0;
      for (const err of this.mistakePenalties) {
        if (err.wrongDocId === doc.id) {
          const sim = cosineSimilarity(qVec, err.queryVec);
          if (sim > 0.45) {
            mistakePenalty += sim * err.penaltyWeight;
          }
        }
      }

      const bias = this.weights.docBiases[doc.id] || 0;
      const wantsTranslation =
        qLower.includes('translat') ||
        qLower.includes('how do you say') ||
        qLower.includes('what does') ||
        qLower.includes('mean in ');
      const priority =
        doc.id.startsWith('lexicon:') && wantsTranslation
          ? 1.15
          : doc.basePriority ?? 1;
      const hasSemanticGrounding =
        keywordHits > 0 ||
        tokenOverlap >= 0.16 ||
        cos >= 0.34 ||
        doc.id.startsWith('episode:');
      const rawScore = hasSemanticGrounding
        ? (cos * 1.35 + neuralClassProb * 0.45 + Math.min(0.9, keywordHits) + Math.min(0.75, tokenOverlap)) * priority +
          bias -
          mistakePenalty
        : cos * 0.5 + neuralClassProb * 0.25 - mistakePenalty;

      return { doc, score: rawScore };
    });

    return scored.sort((a, b) => b.score - a.score);
  }

  /**
   * Check for specific numeric vitals or lab measurements inside natural user text
   */
  private analyzeEmbeddedMeasurements(norm: string): string | null {
    const parts: string[] = [];

    // 1. Blood pressure reading (e.g. 150/95 or BP 120/80)
    const bpMatch = norm.match(/\b(\d{2,3})\s*\/\s*(\d{2,3})\b/);
    if (bpMatch) {
      const sys = Number(bpMatch[1]);
      const dia = Number(bpMatch[2]);
      if (sys >= 50 && sys <= 260 && dia >= 30 && dia <= 160 && sys > dia) {
        if (sys >= 180 || dia >= 120) {
          parts.push(
            `A blood pressure reading of ${sys}/${dia} mmHg falls in the hypertensive crisis range. Please sit quietly for 5 minutes and recheck it, and seek emergency hospital care immediately if there is any chest pain, severe headache, blurred vision, difficulty breathing, or weakness.`
          );
        } else if (sys >= 140 || dia >= 90) {
          parts.push(
            `A blood pressure reading of ${sys}/${dia} mmHg is elevated in the hypertension range. Resting quietly for 5 minutes and taking a second reading helps confirm it, and you should discuss consistent control, salt reduction (<5 g/day), and medication options with a clinician.`
          );
        } else if (sys < 90 || dia < 60) {
          parts.push(
            `A blood pressure reading of ${sys}/${dia} mmHg is on the low side (hypotension). If this comes with dizziness, fainting, dehydration, or chest pain, seek urgent medical assessment.`
          );
        } else {
          parts.push(`A blood pressure reading of ${sys}/${dia} mmHg is within a reassuring normal-to-pre-hypertensive range.`);
        }
      }
    }

    // 2. SpO2 / Oxygen
    const spo2Match = norm.match(/(?:spo2|oxygen|sat(?:uration)?)\s*(?:is|of|=|:)?\s*(\d{2,3})\s*%?/i);
    if (spo2Match) {
      const spo2 = Number(spo2Match[1]);
      if (spo2 >= 40 && spo2 <= 100) {
        if (spo2 < 92) {
          parts.push(
            `An oxygen saturation of ${spo2}% is critically low (hypoxemia) and requires urgent medical attention and supplemental oxygen right away.`
          );
        } else if (spo2 < 95) {
          parts.push(
            `An oxygen saturation of ${spo2}% is mildly borderline and warrants close monitoring and a clinician chest assessment.`
          );
        } else {
          parts.push(`An oxygen saturation of ${spo2}% is healthy on room air (normal is 95% to 100%).`);
        }
      }
    }

    // 3. Temperature
    const tempMatch = norm.match(/(?:temp(?:erature)?|fever)\s*(?:is|of|=|:)?\s*(\d{2}(?:\.\d)?)\s*(?:°?c|c\b|celsius)?/i);
    if (tempMatch) {
      const temp = Number(tempMatch[1]);
      if (temp >= 33 && temp <= 43) {
        if (temp >= 39.4) {
          parts.push(
            `A temperature of ${temp}°C is a high-grade fever. Keep hydrated, use tepid sponging and paracetamol if appropriate, and arrange prompt malaria/infection testing.`
          );
        } else if (temp >= 37.8) {
          parts.push(
            `A temperature of ${temp}°C indicates a fever, commonly triggered by malaria, respiratory, or viral/bacterial infections. Staying hydrated and checking a malaria RDT if in an endemic area is wise.`
          );
        } else if (temp <= 35.4) {
          parts.push(`A body temperature of ${temp}°C is low (hypothermia) and needs warming and prompt clinical evaluation.`);
        } else {
          parts.push(`A temperature of ${temp}°C sits right within the normal adult range (36.1°C to 37.4°C).`);
        }
      }
    }

    // 4. Hemoglobin (Hb)
    const hbMatch = norm.match(/(?:\bhb\b|h[ae]?moglobin)\s*(?:is|of|=|:)?\s*(\d{1,2}(?:\.\d)?)/i);
    if (hbMatch) {
      const hb = Number(hbMatch[1]);
      if (hb > 1 && hb < 22) {
        if (hb < 7) {
          parts.push(`A hemoglobin level of ${hb} g/dL indicates severe anemia and needs urgent hospital evaluation for possible blood transfusion and treatment of the underlying cause.`);
        } else if (hb < 11) {
          parts.push(`A hemoglobin level of ${hb} g/dL is below normal (anemia). A clinician can check iron levels, malaria, or hookworm infection and guide iron and folate therapy.`);
        } else {
          parts.push(`A hemoglobin level of ${hb} g/dL is in a healthy range.`);
        }
      }
    }

    // 5. Heart Rate
    const hrMatch = norm.match(/(?:heart rate|\bhr\b|pulse)\s*(?:is|of|=|:)?\s*(\d{2,3})\s*(?:bpm)?/i);
    if (hrMatch) {
      const hr = Number(hrMatch[1]);
      if (hr >= 25 && hr <= 240) {
        const triage = computePredictiveTriage({ heartRate: hr });
        if (hr > 110) {
          parts.push(`A resting heart rate of ${hr} bpm is elevated (tachycardia), which can happen with fever, dehydration, stress, anemia, or cardiac strain (${triage.news2.clinicalImplication}).`);
        } else if (hr < 50) {
          parts.push(`A heart rate of ${hr} bpm is slow (bradycardia) and should be reviewed by a clinician unless you are a conditioned athlete and feel completely well.`);
        } else {
          parts.push(`A resting heart rate of ${hr} bpm falls comfortably within the normal adult range of 60 to 100 bpm.`);
        }
      }
    }

    if (parts.length === 0) return null;
    return parts.join(' ');
  }

  /**
   * Check medication names & dosages mentioned in the user message against real safety rules
   */
  private analyzeMedicationsAndSafety(norm: string): string | null {
    const mentionedDrugs = OFFLINE_ESSENTIAL_DRUGS.filter((d) =>
      d.keywords.some((k) => norm.includes(k)) || norm.includes(d.name.split(' ')[0].toLowerCase())
    );
    const allMentionedNames = [
      ...mentionedDrugs.map((d) => d.name),
      ...['warfarin', 'aspirin', 'lisinopril', 'spironolactone', 'diclofenac', 'clopidogrel', 'simvastatin', 'furosemide', 'sildenafil', 'viagra', 'losartan', 'enalapril'].filter(
        (extra) => norm.includes(extra)
      )
    ];

    const notes: string[] = [];

    if (allMentionedNames.length >= 2) {
      const matrixHits = checkDrugInteractions(allMentionedNames);
      const valHits = validateDrugDrugInteractions(allMentionedNames.map((name) => ({ name })));

      if (matrixHits.length > 0) {
        const top = matrixHits[0];
        notes.push(
          `Important drug interaction check (${top.severity}): combining ${top.drugA} and ${top.drugB} can cause ${lowerFirst(top.clinicalEffect)} due to ${lowerFirst(top.mechanism)}. ${top.recommendedAction}`
        );
      } else if (valHits.hasConflict && valHits.clinicalExplanation) {
        notes.push(valHits.clinicalExplanation);
      }
    }

    // Check explicit dosage mentioned alongside a drug (e.g. "paracetamol 2000mg" or "ibuprofen 1200mg")
    const doseMatch = norm.match(/\b(\d+(?:\.\d+)?)\s*(mg|g|grams?|mcg)\b/i);
    if (doseMatch && mentionedDrugs.length > 0) {
      const doseStr = `${doseMatch[1]}${doseMatch[2]}`;
      const freqHint = norm.includes('twice') || norm.includes('2 times') || norm.includes('bd')
        ? 'Twice daily'
        : norm.includes('3 times') || norm.includes('tds')
        ? 'Three times daily'
        : 'Daily';
      const check = validateMoHClinicalDosage(mentionedDrugs[0].name, doseStr, freqHint);
      if (!check.isValid && check.warning) {
        notes.push(check.warning.replace(/^🚨\s*|^⚠️\s*/, ''));
      }
    }

    return notes.length > 0 ? notes.join('\n\n') : null;
  }

  private findMatchingUgandaHospitals(norm: string): string | null {
    const wantsHospital =
      ['hospital', 'clinic', 'referral', 'ambulance', 'ddwaliro', 'hospitali', 'eirwariro', 'ot yat', 'adekis', 'emergency center', 'nearest'].some(
        (k) => norm.includes(k)
      ) && !norm.includes('side effect');
    if (!wantsHospital) return null;

    const matching = UGANDA_HOSPITALS.filter(
      (h) =>
        norm.includes(h.district.toLowerCase().split('(')[0].trim()) ||
        norm.includes(h.region.toLowerCase()) ||
        norm.includes(h.shortName.toLowerCase().replace(' hospital', ''))
    );

    const list = (matching.length > 0 ? matching : UGANDA_HOSPITALS.slice(0, 4)).slice(0, 4);
    const lines = list
      .map(
        (h) =>
          `${h.name} in ${h.district} (${h.level}, emergency line ${h.emergencyPhone})`
      )
      .join('; ');

    return `For urgent medical care in Uganda, you can call 999 or 112 for national emergency dispatch, or use Doctorian Emergency SOS. Relevant facilities include ${lines}.`;
  }

  private pickVariedLine(options: string[], seedStr: string): string {
    if (!options || options.length === 0) return '';
    let h = 2166136261;
    for (let i = 0; i < seedStr.length; i++) {
      h ^= seedStr.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return options[(h >>> 0) % options.length];
  }

  private handleGreetingOrSmallTalk(
    effectiveInput: string,
    effectiveNorm: string,
    history: LocalAiHistoryTurn[],
    prof: UgandanLangProfile | undefined,
    lang: { code: string; tag: string }
  ): LocalAiAnswerResult | null {
    const clean = effectiveNorm.replace(/[!?.]+$/g, '').trim();
    const wordCount = clean.split(/\s+/).filter(Boolean).length;
    const seed = `${clean}:${history.length}`;

    // A. Global multilingual greetings & "how are you" across 20+ languages
    const isHowAreYou =
      /\b(how are you|how r u|how is it going|how's it going|hows it going|how do you do|you okay|how you doing|oli otya|habari gani|mambo|oraire ota|osibire ota|itye maber|itye aber|comment allez|comment vas|ca va|ça va|kayfa haluk|como estas|amakuru|iska warran|sango nini)\b/i.test(
        clean
      ) && wordCount <= 7;

    const isMorningGreeting =
      /\b(good morning|morning|wasuze otya|habari za asubuhi|oraire ota|ibuto maber|ibuto aber|iriyo aber|sabah al khayr|buenos dias|mwaramutse|subax wanaagsan)\b/i.test(
        clean
      ) && wordCount <= 6;

    const isFarewellOrThanks =
      /\b(bye|goodbye|see you|take care|good night|goodnight|thank|thanks|thank you|webale|asante|apwoyo|eyalama|awadifo|wasingya|orio|alakara|kwaheri|merci|au revoir|shukran|sula bulungi|but maber)\b/i.test(
        clean
      ) && wordCount <= 6;

    for (const gp of GLOBAL_GREETING_PROFILES) {
      const matched = gp.triggers.some(
        (t) => clean === t || clean.startsWith(t + ' ') || clean.endsWith(' ' + t)
      );
      if (matched && wordCount <= 6) {
        if (isFarewellOrThanks) {
          return {
            text: this.pickVariedLine(gp.farewellReplies, seed),
            confidence: 0.98,
            languageTag: gp.language
          };
        }
        if (isHowAreYou) {
          return {
            text: this.pickVariedLine(gp.howAreYouReplies, seed),
            confidence: 0.98,
            languageTag: gp.language
          };
        }
        if (isMorningGreeting && gp.morningReplies.length > 0) {
          return {
            text: this.pickVariedLine(gp.morningReplies, seed),
            confidence: 0.98,
            languageTag: gp.language
          };
        }
        return {
          text: this.pickVariedLine(gp.generalReplies, seed),
          confidence: 0.98,
          languageTag: gp.language
        };
      }
    }

    if (isHowAreYou) {
      return {
        text: this.pickVariedLine(
          [
            'I am doing great here on your device processor and ready to think through anything with you. How are you feeling today?',
            'Running fast and steadily! Tell me how your body and energy are feeling today, or throw any health or nature question my way.'
          ],
          seed
        ),
        confidence: 0.96,
        languageTag: lang.tag
      };
    }

    if (isFarewellOrThanks) {
      return {
        text: prof
          ? `Webale nnyo! ${prof.followUpQuestion}`
          : this.pickVariedLine(
              [
                'You are very welcome! Stay hydrated, rest well, and come back anytime a new question comes up.',
                'Glad I could help. Take gentle care of your health today, and feel free to ask anything else later.',
                'Anytime! Wishing you steady energy and good health.'
              ],
              seed
            ),
        confidence: 0.96,
        languageTag: lang.tag
      };
    }

    // B. Conversational meta / capabilities ("what can you do", "tell me about nature", "help me")
    if (
      /^(what can you do|who are you|what is your name|whats your name|what's your name|help me|what do you know|tell me something interesting|surprise me|what can i ask)/i.test(
        clean
      ) &&
      wordCount <= 8
    ) {
      return {
        text: this.pickVariedLine(
          [
            `I am Electron, Doctorian's local medical and science AI powered by TensorFlow.js and trained directly on your device across ${this.docs.length} Hugging Face biomedical, clinical guideline, pharmacology, nature, and multilingual greeting datasets. Ask me about symptoms, urgent red flags, drug interactions, lab results, botany, or everyday wellness — and correct me anytime so Electron keeps improving.`,
            `My name is Electron! Built directly into your device with Hugging Face medical datasets and TensorFlow.js neural training, I answer questions naturally on clinical care, lab values, nature and climate, and over 20 languages even completely offline. What would you like to ask me?`
          ],
          seed
        ),
        confidence: 0.96,
        languageTag: lang.tag
      };
    }

    return null;
  }

  private chooseResponseStyle(
    query: string,
    doc: InternalIndexedDoc | undefined,
    hasMeasurements: boolean,
    hasMeds: boolean
  ): string {
    const q = query.toLowerCase();

    // Explicit urgency or severe danger triggers
    if (
      /\b(emergency|urgent|chest pain|can't breathe|cannot breathe|unconscious|stroke|face drooping|slurred speech|seizure|convulsion|bleeding heavily|anaphylaxis|poison|snakebite|suicide|self harm|burn)\b/i.test(
        q
      ) ||
      (q.includes('sickle cell') && q.includes('fever')) ||
      doc?.preferredStyle === 'urgent_triage'
    ) {
      return 'urgent_triage';
    }

    // Pharmacology / dosing / interaction / safety-in-pregnancy questions
    if (
      hasMeds ||
      doc?.category === 'Pharmacology' ||
      doc?.preferredStyle === 'pharmacist_consult' ||
      /\b(dose|dosage|tablet|pill|side effect|interact|combine|take with food|antibiotic|herb|safe during pregnancy|safe in pregnancy)\b/i.test(q)
    ) {
      return 'pharmacist_consult';
    }

    // Analytical differential / clinical reasoning ("difference between", "vs", "causes of")
    if (
      doc?.preferredStyle === 'clinician_differential' ||
      /\b(difference between|versus|vs\b|differential|causes of|why would|could it be|compare)\b/i.test(q)
    ) {
      return 'clinician_differential';
    }

    // Nature, botany, climate & ecology
    if (
      doc?.category === 'Nature & Ecology' ||
      doc?.preferredStyle === 'nature_narrative' ||
      /\b(nature|forest|tree|plant|soil|ocean|water cycle|rain|climate|bee|wildlife|photosynthesis|ecosystem|earth|planet|fungus|mushroom)\b/i.test(
        q
      )
    ) {
      return 'nature_narrative';
    }

    // Direct factual or yes/no definition questions (including Anatomy & Science)
    if (
      doc?.preferredStyle === 'direct_fact' ||
      doc?.category === 'Anatomy & Science' ||
      (/^(what is|what are|is |are |does |do |can |why does|why do|how many|define |meaning of)/i.test(q) &&
        q.split(/\s+/).length <= 12)
    ) {
      return 'direct_fact';
    }

    // Coaching & wellness habits
    if (
      doc?.preferredStyle === 'lifestyle_coaching' ||
      doc?.category === 'Nutrition & Preventive Wellness' ||
      doc?.category === 'Mental Health & Behavior' ||
      /\b(diet|sleep|exercise|habit|stress|burnout|water intake|healthy|weight|prevent)\b/i.test(q)
    ) {
      return 'lifestyle_coaching';
    }

    if (hasMeasurements) {
      return 'clinician_differential';
    }

    return doc?.preferredStyle || 'clinical_education';
  }

  private composeMultiStyleNaturalReply(params: {
    style: string;
    query: string;
    doc: InternalIndexedDoc;
    runnerUp?: { doc: InternalIndexedDoc; score: number };
    measurementAnalysis: string | null;
    medicationSafetyNote: string | null;
    hospitalNote: string | null;
    correctionAck?: string;
    prof?: UgandanLangProfile;
    historyLen: number;
  }): string {
    const {
      style,
      query,
      doc,
      runnerUp,
      measurementAnalysis,
      medicationSafetyNote,
      hospitalNote,
      correctionAck,
      prof,
      historyLen
    } = params;
    const seed = `${query}:${doc.id}:${historyLen}:${Date.now() % 997}`;
    const blocks: string[] = [];

    if (correctionAck) blocks.push(correctionAck);

    if (prof) {
      const matchedHintKey = doc.id.replace(/^(cond|ucg):/, '').replace(/-2023$/, '');
      const localHint = matchedHintKey ? prof.localSymptomHints[matchedHintKey] : undefined;
      blocks.push(localHint || prof.greeting);
    }

    if (measurementAnalysis) blocks.push(measurementAnalysis);
    if (medicationSafetyNote) blocks.push(medicationSafetyNote);
    if (hospitalNote && (doc.category === 'Uganda Hospitals & Referral' || !doc.id.startsWith('hospital:'))) {
      blocks.push(hospitalNote);
    }

    const hasRelated =
      runnerUp &&
      runnerUp.score >= 0.45 &&
      runnerUp.doc.id !== doc.id &&
      runnerUp.doc.category === doc.category &&
      !doc.id.startsWith('drug:') &&
      !doc.id.startsWith('interaction:');

    switch (style) {
      case 'nature_narrative': {
        const opener = this.pickVariedLine(
          [
            `Examining ${doc.title.toLowerCase()} from a biological and natural lens:`,
            `Here is how this dynamic unfolds across natural systems:`,
            `When we explore ${doc.title.toLowerCase()}, it reveals fascinating connections to our living environment.`
          ],
          seed
        );
        if (doc.directAnswer) {
          blocks.push(`${opener} ${doc.directAnswer}`);
          blocks.push(doc.summary);
        } else {
          blocks.push(`${opener} ${doc.summary}`);
        }
        if (doc.realWorldExample) {
          blocks.push(`To picture this clearly in real life: ${lowerFirst(doc.realWorldExample)}`);
        }
        if (doc.practicalCare) {
          blocks.push(`In everyday practice, ${lowerFirst(doc.practicalCare)}`);
        }
        if (doc.cautions) {
          blocks.push(`An essential boundary to keep in view: ${lowerFirst(doc.cautions)}`);
        }
        break;
      }

      case 'direct_fact': {
        const factOpeners = [
          `From a clinical and scientific perspective, `,
          `To break this down comprehensively: `,
          `In modern biomedical knowledge, `,
          `Examining the core definition and mechanics: `
        ];
        const lead = this.pickVariedLine(factOpeners, seed);
        if (doc.directAnswer) {
          blocks.push(`${lead}${doc.directAnswer}`);
          blocks.push(doc.summary);
        } else {
          blocks.push(`${lead}${doc.summary}`);
        }
        if (doc.practicalCare) {
          blocks.push(doc.practicalCare);
        }
        if (doc.cautions) {
          blocks.push(`Key clinical consideration: ${lowerFirst(doc.cautions)}`);
        }
        break;
      }

      case 'urgent_triage': {
        const urgentLead = doc.directAnswer || doc.cautions || doc.summary;
        blocks.push(
          `${this.pickVariedLine(['Please treat safety as the absolute top priority here:', 'Immediate safety assessment required:'], seed)} ${urgentLead}`
        );
        if (doc.practicalCare) {
          blocks.push(`Recommended immediate steps: ${doc.practicalCare}`);
        }
        if (doc.cautions && doc.cautions !== urgentLead) {
          blocks.push(doc.cautions);
        }
        break;
      }

      case 'pharmacist_consult': {
        blocks.push(doc.directAnswer ? `${doc.directAnswer} ${doc.summary}` : doc.summary);
        if (doc.practicalCare) {
          blocks.push(`Pharmacotherapeutic administration guidelines: ${lowerFirst(doc.practicalCare)}`);
        }
        if (doc.cautions) {
          blocks.push(`Crucial safety warnings & interactions: ${lowerFirst(doc.cautions)}`);
        }
        break;
      }

      case 'lifestyle_coaching': {
        const coachIntro = this.pickVariedLine(
          [
            `Consistent daily habits compound significantly when supporting ${doc.title.toLowerCase()}.`,
            `Nurturing supportive everyday routines is one of the most effective ways to promote lasting wellness here.`
          ],
          seed
        );
        blocks.push(`${coachIntro} ${doc.summary}`);
        if (doc.practicalCare) {
          blocks.push(`Actionable routine you can adopt today: ${lowerFirst(doc.practicalCare)}`);
        }
        if (doc.cautions) {
          blocks.push(`Consult a healthcare professional promptly if you observe: ${lowerFirst(doc.cautions)}`);
        }
        if (doc.followUpQuestion) {
          blocks.push(doc.followUpQuestion);
        }
        break;
      }

      case 'clinician_differential': {
        if (doc.directAnswer) blocks.push(doc.directAnswer);
        blocks.push(`Core clinical reasoning (${doc.title}): ${doc.summary}`);
        if (hasRelated && runnerUp) {
          blocks.push(
            `Clinicians also evaluate overlapping possibilities such as ${runnerUp.doc.title}, guided by examination findings and chronological timeline.`
          );
        }
        if (doc.practicalCare) {
          blocks.push(`Diagnostic evaluation and next steps: ${lowerFirst(doc.practicalCare)}`);
        }
        if (doc.cautions) {
          blocks.push(`Escalate urgently if: ${lowerFirst(doc.cautions)}`);
        }
        break;
      }

      default: {
        if (!doc.id.startsWith('hospital:') || !hospitalNote) {
          blocks.push(doc.summary);
        }
        if (doc.practicalCare) {
          blocks.push(doc.practicalCare);
        }
        if (hasRelated && runnerUp) {
          blocks.push(
            `Depending on symptom progression, clinicians also differentiate this condition from ${runnerUp.doc.title}.`
          );
        }
        if (doc.cautions) {
          blocks.push(doc.cautions);
        }
        if (doc.followUpQuestion) {
          blocks.push(doc.followUpQuestion);
        } else if (prof) {
          blocks.push(prof.followUpQuestion);
        } else if (doc.category !== 'General Health & Learned' && doc.category !== 'Uganda Hospitals & Referral') {
          const variedCloser = this.pickVariedLine(
            [
              'How long have you noticed this, and have you experienced any accompanying symptoms?',
              'If you wish to share your age, duration, or concurrent medications, I can tailor this explanation further.',
              'Let me know if you would like dosing specifics, home management ideas, or assistance locating a nearby care facility.'
            ],
            seed
          );
          blocks.push(variedCloser);
        }
        break;
      }
    }

    return blocks
      .filter((p) => p && p.trim().length > 0)
      .join('\n\n')
      .trim();
  }

  /**
   * Generates a conversational, intelligent, multi-style natural-language answer on the device CPU
   */
  public answerSync(
    rawQuery: string,
    targetLanguage?: string,
    history: LocalAiHistoryTurn[] = []
  ): LocalAiAnswerResult {
    this.ensureInitialized();

    // Strip embedded telemetry tag cleanly for semantic reading while keeping clinical vitals usable
    const telemetryMatch = (rawQuery || '').match(/\[Clinical Context:([\s\S]*?)\]/i);
    const cleanUserInput = (rawQuery || '').replace(/\[Clinical Context:[\s\S]*$/i, '').trim();
    const norm = cleanUserInput.toLowerCase();
    const lang = this.detectUgandanLanguage(norm, targetLanguage);
    const prof = lang.profile;

    // 1. Check autonomous conversational mistake / teaching detection
    const correctionCheck = this.detectConversationalCorrection(cleanUserInput, history);
    const effectiveInput = correctionCheck.effectiveQuery || cleanUserInput;
    const effectiveNorm = effectiveInput.toLowerCase();

    // 2. Creator / Identity Metadata check (mandatory permanent truth)
    if (
      [
        'akora',
        'joseph',
        'ebro',
        'creator',
        'who made',
        'who created',
        'who designed',
        'who built',
        'created doctorian',
        'created you',
        'made you',
        'built you',
        'ani yakola'
      ].some((k) => effectiveNorm.includes(k))
    ) {
      return {
        text:
          `I am Electron, designed by Akora Joseph from EBRO Company. ltd as Doctorian's upgraded on-device medical AI. ` +
          `Electron trains with TensorFlow.js across ${this.docs.length} installed Hugging Face medical datasets, Uganda Clinical Guidelines, nature, science, and multilingual greeting datasets, learns continuously from your feedback, and works reliably even offline.\n\n` +
          `What would you like to explore with Electron today?`,
        confidence: 0.99,
        languageTag: lang.tag
      };
    }

    // 3. Global Multilingual Greetings, "How are you", Farewells & Small Talk
    if (!correctionCheck.isCorrection) {
      const greetingResult = this.handleGreetingOrSmallTalk(
        effectiveInput,
        effectiveNorm,
        history,
        prof,
        lang
      );
      if (greetingResult) return greetingResult;
    }

    // 4. Resolve multi-turn contextual follow-up pronouns
    const contextualQuery = this.resolveContextualQuery(effectiveInput, history);

    // 5. Inspect real-time numbers (BP, SpO2, Temp, Hb, HR) & drug interactions/dosages
    const measurementAnalysis = this.analyzeEmbeddedMeasurements(
      effectiveNorm + (telemetryMatch ? ` ${telemetryMatch[1].toLowerCase()}` : '')
    );
    const medicationSafetyNote = this.analyzeMedicationsAndSafety(effectiveNorm);
    const hospitalNote = this.findMatchingUgandaHospitals(effectiveNorm);

    // 6. Run Hybrid CPU Neural + Cosine + BM25 + Mistake-Penalized Ranking
    const ranked = this.rankDocuments(contextualQuery);
    const best = ranked[0];
    const runnerUp = ranked[1];

    // Check if the best match is a high-confidence Learned Correction Episode
    const isLearnedCorrectionMatch =
      best &&
      best.doc.id.startsWith('episode:corr-') &&
      best.score >= 0.42;

    if (isLearnedCorrectionMatch) {
      const replyParts: string[] = [];
      if (correctionCheck.ackLine) replyParts.push(correctionCheck.ackLine);
      replyParts.push(best.doc.summary);
      return {
        text: replyParts.join('\n\n'),
        matchedDocId: best.doc.id,
        matchedTopic: best.doc.title,
        matchedCategory: best.doc.category,
        confidence: Math.min(0.99, Math.max(0.55, best.score)),
        learnedFromCorrection: correctionCheck.isCorrection,
        correctionAck: correctionCheck.ackLine,
        usedWorkerCpu: this.workerAvailable,
        languageTag: lang.tag
      };
    }

    const goodMatch = best && best.score >= 0.30;
    if (goodMatch) {
      const chosenStyle = this.chooseResponseStyle(
        effectiveInput,
        best.doc,
        Boolean(measurementAnalysis),
        Boolean(medicationSafetyNote)
      );
      const styledText = this.composeMultiStyleNaturalReply({
        style: chosenStyle,
        query: effectiveInput,
        doc: best.doc,
        runnerUp,
        measurementAnalysis,
        medicationSafetyNote,
        hospitalNote,
        correctionAck: correctionCheck.ackLine,
        prof,
        historyLen: history.length
      });

      return {
        text: styledText,
        matchedDocId: best.doc.id,
        matchedTopic: best.doc.title,
        matchedCategory: best.doc.category,
        confidence: Math.min(0.98, best.score / 1.4),
        learnedFromCorrection: correctionCheck.isCorrection,
        correctionAck: correctionCheck.ackLine,
        usedWorkerCpu: this.workerAvailable,
        languageTag: lang.tag
      };
    }

    // 7. Measurements / Medications / Hospital detected even without primary text topic match
    if (measurementAnalysis || medicationSafetyNote || hospitalNote) {
      const directParts = [
        correctionCheck.ackLine,
        measurementAnalysis,
        medicationSafetyNote,
        hospitalNote
      ].filter((p): p is string => Boolean(p && p.trim()));

      return {
        text: directParts.join('\n\n'),
        confidence: 0.78,
        learnedFromCorrection: correctionCheck.isCorrection,
        correctionAck: correctionCheck.ackLine,
        usedWorkerCpu: this.workerAvailable,
        languageTag: lang.tag
      };
    }

    // 8. Honest, natural, conversational fallback for unknown or cross-domain topics
    const fallbackText = this.pickVariedLine(
      [
        `I do not yet have a dedicated local entry specifically about "${cleanUserInput}", though my device model is trained across ${this.docs.length} health, pharmacology, anatomy, nature, ecology, and multilingual greeting datasets. Give me a bit more context about what you mean, or teach me directly with "Learn this: ..." so my CPU weights remember it next time.`,
        `That specific question about "${cleanUserInput}" sits outside my current offline memory nodes. If it connects to symptoms, medicines, lab tests, plants, climate, or human biology, tell me slightly more and we will reason through it together — or reply starting with "Learn this:" to train me on it.`
      ],
      `${cleanUserInput}:${history.length}`
    );

    return {
      text: [correctionCheck.ackLine, fallbackText].filter(Boolean).join('\n\n'),
      confidence: 0.35,
      learnedFromCorrection: correctionCheck.isCorrection,
      correctionAck: correctionCheck.ackLine,
      usedWorkerCpu: this.workerAvailable,
      languageTag: lang.tag
    };
  }

  /**
   * Multi-Reference Clinical Verification & Cross-Module Collaboration Benchmark
   * Evaluates Electron TF.js + BM25 + Drug Safety across 4 distinct app references.
   */
  public evaluateMultiReferenceDomains(): {
    runAt: string;
    overallScore: number;
    passedChecks: number;
    totalChecks: number;
    corpusSize: number;
    tfjsActive: boolean;
    references: Array<{
      id: string;
      referenceName: string;
      appModule: string;
      prompt: string;
      matchedTopic: string;
      confidence: number;
      passed: boolean;
      evidence: string;
    }>;
  } {
    this.ensureInitialized();
    const probes = [
      {
        id: 'ucg_diagnosis',
        referenceName: 'UCG-2023 & Clinical Diagnosis',
        appModule: 'Medbot & Symptom Checker',
        prompt: 'High fever, chills, and headache suspected malaria management',
        targetLanguage: 'English',
        expectRegex: /malaria|fever|artemether|lumefantrine|rdt|paracetamol/i
      },
      {
        id: 'pharmacology_safety',
        referenceName: 'Pharmacology & Drug Interactions',
        appModule: 'E-Pharmacy & Prescriptions',
        prompt: 'Can a patient combine warfarin and aspirin tablets safely?',
        targetLanguage: 'English',
        expectRegex: /bleed|interact|warfarin|aspirin|caution|avoid|contraindicat/i
      },
      {
        id: 'ugandan_lexicon',
        referenceName: 'Ugandan Languages & Voice Consult',
        appModule: 'Gemini Live Voice & Localization',
        prompt: 'Oli otya omusawo, nnina omusujja',
        targetLanguage: 'Luganda',
        expectRegex: /omusu|musawo|fever|malaria|mpozi|webale|bulungi|check|obulwadde/i
      },
      {
        id: 'telemetry_hospital_triage',
        referenceName: 'Vitals Telemetry & Hospital Referral',
        appModule: 'Bio-Monitor & Nearest Hospital',
        prompt: 'BP 185/120 mmHg and SpO2 88% nearest hospital in Kampala',
        targetLanguage: 'English',
        expectRegex: /hypertensive|oxygen|hypoxemia|mulago|emergency|112|999|hospital/i
      }
    ];

    const references = probes.map((p) => {
      const res = this.answerSync(p.prompt, p.targetLanguage, []);
      const passed = p.expectRegex.test(res.text) && res.confidence >= 0.4;
      return {
        id: p.id,
        referenceName: p.referenceName,
        appModule: p.appModule,
        prompt: p.prompt,
        matchedTopic: res.matchedTopic || p.referenceName,
        confidence: Number((res.confidence * 100).toFixed(1)),
        passed,
        evidence: res.text.replace(/\s+/g, ' ').slice(0, 145) + (res.text.length > 145 ? '...' : '')
      };
    });

    const passedChecks = references.filter((r) => r.passed).length;
    const report = {
      runAt: new Date().toISOString(),
      overallScore: Math.round((passedChecks / references.length) * 100),
      passedChecks,
      totalChecks: references.length,
      corpusSize: this.docs.length,
      tfjsActive: Boolean(this.tfjsModel),
      references
    };

    safeWriteJson('doctorian_hybrid_benchmark_v1', report);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('doctorian-ai-trained', { detail: { type: 'benchmark', report } }));
    }
    return report;
  }

  public getHybridSyncStats(): {
    distilledEpisodes: number;
    userCorrections: number;
    lastDistilledAt: string | null;
    lastDistilledTopic: string | null;
    lastBenchmark: any | null;
  } {
    this.ensureInitialized();
    const distilled = this.learnedEpisodes.filter((e) => e.source === 'online_distilled');
    const corrections = this.learnedEpisodes.filter((e) => e.source === 'user_correction' || e.source === 'user_taught');
    const latest = distilled[distilled.length - 1] || null;
    return {
      distilledEpisodes: distilled.length,
      userCorrections: corrections.length,
      lastDistilledAt: latest?.timestamp || null,
      lastDistilledTopic: latest?.query || null,
      lastBenchmark: safeReadJson<any>('doctorian_hybrid_benchmark_v1', null)
    };
  }
}

export const electronModel = new ElectronLocalNeuralAI();
export const localCpuModel = electronModel;

export function runElectronInference(
  query: string,
  targetLanguage?: string,
  history: LocalAiHistoryTurn[] = []
): LocalAiAnswerResult {
  return electronModel.answerSync(query, targetLanguage, history);
}
export const runLocalCpuInference = runElectronInference;

export function recordElectronFeedback(params: {
  messageId?: string;
  query?: string;
  responseText?: string;
  rating: 'up' | 'down';
  correctionNote?: string;
}): { learned: boolean; stats: LocalCpuEngineStats } {
  const res = electronModel.recordFeedback(params);
  if (typeof window !== 'undefined' && res.learned) {
    window.dispatchEvent(new CustomEvent('doctorian-ai-trained', { detail: { type: 'feedback', stats: res.stats } }));
  }
  return res;
}
export const recordLocalCpuFeedback = recordElectronFeedback;

export function registerElectronMessageMeta(
  messageId: string,
  meta: { query: string; docId?: string; category?: string; topic?: string }
): void {
  electronModel.registerMessageProvenance(messageId, meta);
}
export const registerLocalAiMessageMeta = registerElectronMessageMeta;

export function distillOnlineAnswerToElectron(
  query: string,
  assistantResponse: string,
  sourceProvider: string = 'gemini'
): void {
  electronModel.distillOnlineInteraction(query, assistantResponse);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('doctorian-ai-trained', {
        detail: { type: 'distill', provider: sourceProvider, query: query.slice(0, 80) }
      })
    );
  }
}
export const distillOnlineAnswerToLocalCpu = distillOnlineAnswerToElectron;

export function runElectronMultiReferenceBenchmark() {
  return electronModel.evaluateMultiReferenceDomains();
}

export function getElectronHybridSyncStats() {
  return electronModel.getHybridSyncStats();
}

export function getElectronStats(): LocalCpuEngineStats {
  return electronModel.getStats();
}
export const getLocalCpuStats = getElectronStats;

export function triggerLocalCpuTraining(epochs: number = 5): Promise<LocalCpuEngineStats> {
  return electronModel.scheduleCpuRetrain(epochs, 0.08);
}

export function trainElectronDeepModelWithTfjs(
  epochs: number = 6,
  onEpoch?: (telemetry: TfjsEpochTelemetry) => void
) {
  return electronModel.trainElectronDeepModel(epochs, onEpoch);
}

export function ingestHuggingFaceDatasetsIntoElectron(records: HuggingFaceDatasetRecord[]): number {
  return electronModel.ingestHuggingFaceRecords(records);
}

export function syncAndTrainLocalKnowledge(title?: string, content?: string): Promise<LocalCpuEngineStats> {
  if (title && content) {
    electronModel.distillOnlineInteraction(title, content);
  }
  return electronModel.scheduleCpuRetrain(3, 0.075);
}

export function exportElectronModelBundle(): ExportedLocalModelBundle {
  return electronModel.exportCompleteModelBundle();
}
export const exportLocalCpuModelBundle = exportElectronModelBundle;

export function importElectronModelBundle(bundle: ExportedLocalModelBundle): {
  ok: boolean;
  datasetCount: number;
  epochsTrained: number;
} {
  return electronModel.importTrainedModelBundle(bundle);
}
export const importLocalCpuModelBundle = importElectronModelBundle;
