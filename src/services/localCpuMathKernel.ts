/**
 * From-Scratch On-Device CPU Neural & Semantic Engine Kernel
 * Pure TypeScript + Float32Array linear algebra — runs on the device CPU
 * (inside a dedicated Web Worker thread or main-thread CPU fallback)
 * with zero external weights, zero cloud dependency, and true online learning.
 */

export const CPU_EMBED_DIM = 256;
export const CPU_HIDDEN_DIM = 128;

export interface CpuTrainingDoc {
  id: string;
  title: string;
  category: string;
  source: string;
  text: string;
  summary: string;
  practicalCare: string;
  cautions: string;
  directAnswer?: string;
  realWorldExample?: string;
  preferredStyle?: string;
  followUpQuestion?: string;
  keywords: string[];
  classIndex: number;
  basePriority?: number;
}

export interface MistakePenaltyRecord {
  id: string;
  queryVec: number[];
  wrongDocId: string;
  wrongTopic: string;
  correctionNote?: string;
  penaltyWeight: number;
  timestamp: string;
}

export interface LearnedEpisodeRecord {
  id: string;
  query: string;
  answer: string;
  category: string;
  source: 'user_correction' | 'user_taught' | 'online_distilled' | 'health_log';
  reinforcements: number;
  penalties: number;
  timestamp: string;
}

export interface SerializedCpuWeights {
  version: number;
  embedDim: number;
  hiddenDim: number;
  numClasses: number;
  categories: string[];
  w1: number[];
  b1: number[];
  w2: number[];
  b2: number[];
  docBiases: Record<string, number>;
  epochsTrained: number;
  samplesTrained: number;
  lastLoss: number;
  lastAccuracy: number;
  lastTrainedAt: string;
}

export interface ExportedInstalledDatasetRecord {
  id: string;
  title: string;
  category: string;
  source: string;
  summary: string;
  practicalCare: string;
  cautions: string;
  directAnswer?: string;
  realWorldExample?: string;
  preferredStyle?: string;
  keywords: string[];
}

export interface ExportedLocalModelBundle {
  modelName: string;
  modelVersion: number;
  architecture: string;
  mlFramework?: string;
  exportedAt: string;
  datasetCount: number;
  huggingfaceDatasets?: string[];
  categories: string[];
  greetingLanguagesSupported: string[];
  weights: SerializedCpuWeights;
  tfjsModel?: any;
  installedDatasets: ExportedInstalledDatasetRecord[];
  learnedEpisodes: LearnedEpisodeRecord[];
  mistakePenalties: MistakePenaltyRecord[];
}

/**
 * Cross-lingual & Clinical Synonym Concept Bridge (English + 12 Ugandan Languages)
 * Maps domain terms & local East African terms into shared conceptual tokens so
 * the neural feature vectors generalize across languages and phrasing variants.
 */
export const CLINICAL_CONCEPT_BRIDGES: Record<string, string[]> = {
  // Malaria / Fever
  omusujja: ['malaria', 'fever', 'febrile', 'chills'],
  omushwija: ['malaria', 'fever', 'febrile'],
  omuswija: ['malaria', 'fever'],
  omusudha: ['malaria', 'fever'],
  omusutsa: ['malaria', 'fever'],
  emusugut: ['malaria', 'fever'],
  homa: ['malaria', 'fever', 'temperature'],
  lyeto: ['fever', 'malaria', 'hot'],
  coartem: ['malaria', 'artemether', 'lumefantrine', 'antimalarial'],
  lonart: ['malaria', 'artemether', 'lumefantrine'],
  fever: ['temperature', 'pyrexia', 'febrile', 'chills', 'malaria', 'typhoid'],
  chills: ['rigors', 'fever', 'malaria'],

  // Headache / Neurology
  omutwe: ['headache', 'head', 'migraine'],
  kichwa: ['headache', 'head', 'migraine'],
  wic: ['headache', 'head'],
  akou: ['headache', 'head'],
  dri: ['headache', 'head'],
  migraine: ['headache', 'throbbing', 'photophobia'],
  panadol: ['paracetamol', 'acetaminophen', 'pain', 'fever'],
  paracetamol: ['acetaminophen', 'panadol', 'fever', 'pain'],

  // Cardiovascular / Blood Pressure
  puleesa: ['hypertension', 'blood_pressure', 'bp', 'pressure'],
  puresha: ['hypertension', 'blood_pressure', 'bp'],
  presha: ['hypertension', 'blood_pressure', 'bp'],
  bp: ['blood_pressure', 'hypertension', 'systolic', 'diastolic'],
  omusaayi: ['blood', 'anemia', 'hemoglobin', 'hypertension'],
  eshagama: ['blood', 'hemoglobin', 'hypertension'],
  remo: ['blood', 'hemoglobin'],

  // Diabetes / Sugar
  sukaali: ['diabetes', 'glucose', 'blood_sugar', 'insulin'],
  sukari: ['diabetes', 'glucose', 'blood_sugar'],
  kisukari: ['diabetes', 'glucose', 'blood_sugar'],
  glucose: ['blood_sugar', 'diabetes', 'metformin', 'insulin', 'hba1c'],

  // Respiratory / Chest / Cough
  ekifuba: ['cough', 'chest', 'pneumonia', 'respiratory', 'breathing'],
  okukolola: ['cough', 'coughing', 'sputum', 'throat'],
  kikohozi: ['cough', 'chest', 'respiratory'],
  kifua: ['chest', 'pneumonia', 'cough', 'breathing'],
  aona: ['cough', 'chest', 'pneumonia'],
  iwala: ['cough', 'respiratory'],
  sennyiga: ['flu', 'cold', 'catarrh', 'sinus'],
  mafua: ['flu', 'cold', 'nasal'],
  wheezing: ['asthma', 'bronchospasm', 'salbutamol', 'inhaler'],

  // GI / Diarrhea / Ulcer
  okuddukana: ['diarrhea', 'diarrhoea', 'ors', 'dehydration', 'stool'],
  kuharisha: ['diarrhea', 'diarrhoea', 'ors', 'dehydration'],
  okwirukana: ['diarrhea', 'diarrhoea', 'dehydration'],
  okusesema: ['vomiting', 'nausea', 'dehydration'],
  kutapika: ['vomiting', 'nausea'],
  olubuto: ['stomach', 'abdominal', 'ulcer', 'pregnancy'],
  tumbo: ['stomach', 'abdominal', 'ulcer', 'typhoid'],
  heartburn: ['gerd', 'acid', 'ulcer', 'gastritis', 'omeprazole'],

  // Maternal / Child
  mimba: ['pregnancy', 'pregnant', 'antenatal', 'maternal', 'preeclampsia'],
  omwana: ['child', 'baby', 'infant', 'pediatric'],
  mtoto: ['child', 'baby', 'infant', 'pediatric'],
  latin: ['child', 'infant', 'pediatric'],
  ikoku: ['child', 'infant', 'pediatric'],

  // Medications / Care / Facilities
  eddagala: ['medicine', 'drug', 'medication', 'dosage', 'prescription'],
  dawa: ['medicine', 'drug', 'medication', 'dosage'],
  omubazi: ['medicine', 'drug', 'medication'],
  yat: ['medicine', 'drug', 'medication'],
  ddwaliro: ['hospital', 'clinic', 'emergency', 'doctor'],
  hospitali: ['hospital', 'clinic', 'emergency'],
  eirwariro: ['hospital', 'clinic'],
  brufen: ['ibuprofen', 'nsaid', 'pain'],
  augmentin: ['amoxicillin', 'clavulanate', 'antibiotic'],
  amoxil: ['amoxicillin', 'antibiotic'],
  cipro: ['ciprofloxacin', 'antibiotic'],
  ventolin: ['salbutamol', 'inhaler', 'asthma'],

  // Nutrition / General health
  amazzi: ['water', 'hydration', 'fluids'],
  akipi: ['water', 'hydration'],
  emmere: ['food', 'diet', 'nutrition'],
  chakula: ['food', 'diet', 'nutrition'],
  hb: ['hemoglobin', 'haemoglobin', 'anemia', 'blood'],
  spo2: ['oxygen', 'saturation', 'hypoxia', 'breathing'],

  // Nature, Ecology, Botany & Climate Bridges
  trees: ['forest', 'photosynthesis', 'oxygen', 'nature', 'ecology'],
  forest: ['rainforest', 'trees', 'biodiversity', 'ecosystem', 'nature'],
  photosynthesis: ['plants', 'chlorophyll', 'oxygen', 'sunlight', 'leaves'],
  moringa: ['medicinal', 'plant', 'leaves', 'nutrition', 'botany'],
  neem: ['mwarobaini', 'medicinal', 'plant', 'herbal', 'liver'],
  tangawizi: ['ginger', 'nausea', 'sore_throat', 'herbs'],
  sobolo: ['hibiscus', 'antioxidant', 'blood_pressure', 'herbal'],
  wetland: ['papyrus', 'swamp', 'water_cycle', 'ecosystem', 'ecology'],
  rain: ['rainfall', 'water_cycle', 'flood', 'rainy_season', 'watershed'],
  soil: ['compost', 'agriculture', 'microbiome', 'nitrogen', 'legumes'],
  bee: ['bees', 'pollinator', 'pollination', 'honey', 'biodiversity'],
  climate: ['heatwave', 'heatstroke', 'weather', 'environment', 'planet'],
  ocean: ['marine', 'phytoplankton', 'oxygen', 'freshwater', 'lake'],
  rwenzori: ['mountain', 'altitude', 'hypoxia', 'acclimatization'],

  // Extended Clinical Specialties
  stroke: ['fast', 'paralysis', 'slurred_speech', 'face_droop', 'neurology'],
  sickle: ['sickle_cell', 'hydroxyurea', 'anemia', 'pain_crisis'],
  gout: ['uric_acid', 'big_toe', 'arthritis', 'joint_pain'],
  thyroid: ['tsh', 'goiter', 'hypothyroid', 'hyperthyroid'],
  prostate: ['bph', 'urinary', 'nocturia', 'weak_stream'],
  rabies: ['dog_bite', 'animal_bite', 'pep', 'vaccine'],
  snakebite: ['snake', 'venom', 'antivenom', 'emergency'],
  toothache: ['dental', 'cavity', 'gums', 'abscess', 'oral'],
  cataract: ['eye', 'vision', 'glaucoma', 'ophthalmology']
};

const STOP_WORDS = new Set([
  'the', 'is', 'at', 'which', 'on', 'a', 'an', 'and', 'or', 'to', 'of', 'in',
  'for', 'with', 'that', 'this', 'it', 'as', 'are', 'was', 'were', 'be', 'been',
  'have', 'has', 'had', 'do', 'does', 'did', 'can', 'could', 'would', 'should',
  'my', 'me', 'i', 'you', 'your', 'we', 'our', 'they', 'their', 'from', 'by',
  'about', 'into', 'please', 'tell', 'what', 'when', 'where', 'why', 'how',
  'am', 'if', 'so', 'very', 'just', 'some', 'any', 'also', 'but', 'not'
]);

/**
 * Deterministic 32-bit FNV-1a string hash
 */
export function fnv1aHash(str: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export function tokenizeNormalized(text: string): string[] {
  const clean = (text || '')
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9/_-]+/g, ' ')
    .trim();
  if (!clean) return [];
  const rawTokens = clean.split(/\s+/).filter((t) => t.length >= 2);
  const expanded: string[] = [];

  for (const tok of rawTokens) {
    if (!STOP_WORDS.has(tok)) {
      expanded.push(tok);
      // Lightweight morphological stem for English suffixes
      if (tok.length > 5 && tok.endsWith('ing')) expanded.push(tok.slice(0, -3));
      else if (tok.length > 5 && tok.endsWith('ies')) expanded.push(tok.slice(0, -3) + 'y');
      else if (tok.length > 4 && tok.endsWith('ed')) expanded.push(tok.slice(0, -2));
      else if (tok.length > 4 && tok.endsWith('s') && !tok.endsWith('ss')) expanded.push(tok.slice(0, -1));
    }
    const bridge = CLINICAL_CONCEPT_BRIDGES[tok];
    if (bridge) {
      for (const b of bridge) expanded.push(b);
    }
  }
  return expanded;
}

/**
 * Encodes text into a normalized Float32Array dense feature vector of size `dim`
 * using signed feature hashing over word unigrams, word bigrams, and char trigrams.
 */
export function encodeTextVector(text: string, dim: number = CPU_EMBED_DIM): Float32Array {
  const vec = new Float32Array(dim);
  const tokens = tokenizeNormalized(text);
  if (tokens.length === 0) return vec;

  const addFeature = (feat: string, weight: number) => {
    const h = fnv1aHash(feat);
    const idx = h % dim;
    const sign = ((h >>> 8) & 1) === 0 ? 1 : -1;
    vec[idx] += sign * weight;
  };

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    addFeature(`w:${tok}`, 1.4);

    // Character trigrams for spelling & typo resilience
    if (tok.length >= 3) {
      const padded = `_${tok}_`;
      for (let c = 0; c <= padded.length - 3; c++) {
        addFeature(`c3:${padded.slice(c, c + 3)}`, 0.45);
      }
    }

    // Word bigrams for phrase semantics ("chest pain", "blood pressure", etc.)
    if (i + 1 < tokens.length) {
      addFeature(`bg:${tok}_${tokens[i + 1]}`, 1.15);
    }
  }

  // L2 normalize so dot products stay well-scaled in [-1, 1]
  let normSq = 0;
  for (let i = 0; i < dim; i++) normSq += vec[i] * vec[i];
  const norm = Math.sqrt(normSq);
  if (norm > 1e-8) {
    for (let i = 0; i < dim; i++) vec[i] /= norm;
  }
  return vec;
}

export function cosineSimilarity(a: Float32Array | number[], b: Float32Array | number[]): number {
  const len = Math.min(a.length, b.length);
  let dot = 0;
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i];
  }
  return dot;
}

function deterministicRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function createInitialCpuWeights(categories: string[]): SerializedCpuWeights {
  const numClasses = Math.max(1, categories.length);
  const w1 = new Array<number>(CPU_HIDDEN_DIM * CPU_EMBED_DIM);
  const b1 = new Array<number>(CPU_HIDDEN_DIM).fill(0);
  const w2 = new Array<number>(numClasses * CPU_HIDDEN_DIM);
  const b2 = new Array<number>(numClasses).fill(0);

  const rand = deterministicRand(20260401);
  const scale1 = Math.sqrt(2 / CPU_EMBED_DIM);
  const scale2 = Math.sqrt(2 / CPU_HIDDEN_DIM);

  for (let i = 0; i < w1.length; i++) w1[i] = (rand() * 2 - 1) * scale1;
  for (let i = 0; i < w2.length; i++) w2[i] = (rand() * 2 - 1) * scale2;

  return {
    version: 2,
    embedDim: CPU_EMBED_DIM,
    hiddenDim: CPU_HIDDEN_DIM,
    numClasses,
    categories: [...categories],
    w1,
    b1,
    w2,
    b2,
    docBiases: {},
    epochsTrained: 0,
    samplesTrained: 0,
    lastLoss: 1.0,
    lastAccuracy: 0,
    lastTrainedAt: new Date().toISOString()
  };
}

export function forwardNeuralPass(
  x: Float32Array,
  weights: SerializedCpuWeights
): { hidden: Float32Array; probs: Float32Array; logits: Float32Array } {
  const { embedDim, hiddenDim, numClasses, w1, b1, w2, b2 } = weights;
  const hidden = new Float32Array(hiddenDim);
  const logits = new Float32Array(numClasses);

  // Layer 1: hidden = ReLU(W1 * x + b1)
  for (let h = 0; h < hiddenDim; h++) {
    let sum = b1[h] || 0;
    const rowOffset = h * embedDim;
    for (let i = 0; i < embedDim; i++) {
      sum += (w1[rowOffset + i] || 0) * x[i];
    }
    hidden[h] = sum > 0 ? sum : 0;
  }

  // Layer 2: logits = W2 * hidden + b2
  let maxLogit = -Infinity;
  for (let c = 0; c < numClasses; c++) {
    let sum = b2[c] || 0;
    const rowOffset = c * hiddenDim;
    for (let h = 0; h < hiddenDim; h++) {
      sum += (w2[rowOffset + h] || 0) * hidden[h];
    }
    logits[c] = sum;
    if (sum > maxLogit) maxLogit = sum;
  }

  // Numerically stable softmax
  const probs = new Float32Array(numClasses);
  let sumExp = 0;
  for (let c = 0; c < numClasses; c++) {
    const e = Math.exp(Math.max(-30, Math.min(30, logits[c] - maxLogit)));
    probs[c] = e;
    sumExp += e;
  }
  const inv = sumExp > 0 ? 1 / sumExp : 1 / numClasses;
  for (let c = 0; c < numClasses; c++) probs[c] *= inv;

  return { hidden, probs, logits };
}

/**
 * Real Stochastic Gradient Descent Backpropagation on Device CPU
 */
export function trainCpuNeuralEpochs(
  samples: Array<{ vector: number[]; classIndex: number; weightMultiplier?: number }>,
  weights: SerializedCpuWeights,
  epochs: number = 6,
  learningRate: number = 0.08
): { weights: SerializedCpuWeights; loss: number; accuracy: number; durationMs: number } {
  const start = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const { embedDim, hiddenDim, numClasses, w1, b1, w2, b2 } = weights;
  const reg = 0.0005;

  let finalLoss = weights.lastLoss || 1.0;
  let finalAcc = weights.lastAccuracy || 0;

  if (samples.length === 0 || numClasses === 0) {
    return { weights, loss: 0, accuracy: 1, durationMs: 0 };
  }

  const dHidden = new Float32Array(hiddenDim);
  const xBuf = new Float32Array(embedDim);

  for (let ep = 0; ep < epochs; ep++) {
    let totalLoss = 0;
    let correct = 0;
    const stepLr = learningRate / (1 + 0.08 * ep);

    for (let sIdx = 0; sIdx < samples.length; sIdx++) {
      // Pseudo-shuffle order cleanly per epoch
      const idx = (sIdx * 17 + ep * 7) % samples.length;
      const sample = samples[idx];
      const target = Math.max(0, Math.min(numClasses - 1, sample.classIndex));
      const mult = sample.weightMultiplier ?? 1;

      for (let i = 0; i < embedDim; i++) xBuf[i] = sample.vector[i] || 0;

      const { hidden, probs } = forwardNeuralPass(xBuf, weights);

      const pTarget = Math.max(1e-7, probs[target]);
      totalLoss += -Math.log(pTarget);

      let pred = 0;
      for (let c = 1; c < numClasses; c++) {
        if (probs[c] > probs[pred]) pred = c;
      }
      if (pred === target) correct++;

      // Backprop output -> hidden
      dHidden.fill(0);
      const effectiveLr = stepLr * mult;

      for (let c = 0; c < numClasses; c++) {
        const dLogit = probs[c] - (c === target ? 1 : 0);
        b2[c] -= effectiveLr * dLogit;
        const rowOffset = c * hiddenDim;
        for (let h = 0; h < hiddenDim; h++) {
          const wVal = w2[rowOffset + h];
          dHidden[h] += dLogit * wVal;
          w2[rowOffset + h] = wVal - effectiveLr * (dLogit * hidden[h] + reg * wVal);
        }
      }

      // Backprop hidden -> input (ReLU derivative)
      for (let h = 0; h < hiddenDim; h++) {
        if (hidden[h] <= 0) continue;
        const gradH = dHidden[h];
        b1[h] -= effectiveLr * gradH;
        const rowOffset = h * embedDim;
        for (let i = 0; i < embedDim; i++) {
          const xi = xBuf[i];
          if (xi !== 0) {
            const wVal = w1[rowOffset + i];
            w1[rowOffset + i] = wVal - effectiveLr * (gradH * xi + reg * wVal);
          }
        }
      }
    }

    finalLoss = totalLoss / samples.length;
    finalAcc = correct / samples.length;
    weights.epochsTrained += 1;
    weights.samplesTrained += samples.length;
  }

  weights.lastLoss = Number(finalLoss.toFixed(4));
  weights.lastAccuracy = Number(finalAcc.toFixed(4));
  weights.lastTrainedAt = new Date().toISOString();

  const end = typeof performance !== 'undefined' ? performance.now() : Date.now();
  return {
    weights,
    loss: weights.lastLoss,
    accuracy: weights.lastAccuracy,
    durationMs: Math.max(1, Math.round(end - start))
  };
}

/**
 * Immediate Online Mistake-Correction / Positive Reinforcement SGD Step
 * Penalizes a mistakenly predicted class/doc and shifts weights toward the right concept.
 */
export function applyOnlineFeedbackSgdStep(
  queryVec: Float32Array,
  weights: SerializedCpuWeights,
  options: {
    positiveClassIdx?: number;
    negativeClassIdx?: number;
    learningRate?: number;
  }
): SerializedCpuWeights {
  const { embedDim, hiddenDim, numClasses, w1, b1, w2, b2 } = weights;
  const lr = options.learningRate ?? 0.14;
  const { hidden, probs } = forwardNeuralPass(queryVec, weights);
  const dHidden = new Float32Array(hiddenDim);

  for (let c = 0; c < numClasses; c++) {
    let grad = 0;
    if (options.positiveClassIdx !== undefined) {
      grad += probs[c] - (c === options.positiveClassIdx ? 1 : 0);
    }
    // If negatively rated without an explicit replacement target, actively push down wrong class logit
    if (options.negativeClassIdx !== undefined && c === options.negativeClassIdx) {
      grad += 0.65 * (0.2 + probs[c]);
    }
    if (Math.abs(grad) < 1e-6) continue;

    b2[c] -= lr * grad;
    const rowOffset = c * hiddenDim;
    for (let h = 0; h < hiddenDim; h++) {
      const wVal = w2[rowOffset + h];
      dHidden[h] += grad * wVal;
      w2[rowOffset + h] = wVal - lr * (grad * hidden[h]);
    }
  }

  for (let h = 0; h < hiddenDim; h++) {
    if (hidden[h] <= 0 || Math.abs(dHidden[h]) < 1e-6) continue;
    const gradH = dHidden[h];
    b1[h] -= lr * gradH;
    const rowOffset = h * embedDim;
    for (let i = 0; i < embedDim; i++) {
      if (queryVec[i] !== 0) {
        w1[rowOffset + i] -= lr * gradH * queryVec[i];
      }
    }
  }

  weights.samplesTrained += 1;
  weights.lastTrainedAt = new Date().toISOString();
  return weights;
}
