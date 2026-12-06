/**
 * Pre-Downloaded Hugging Face Open Medical, Biomedical & Science Datasets
 * ----------------------------------------------------------------------
 * Sourced live via Hugging Face Datasets Server API:
 * - medalpaca/medical_meadow_medical_flashcards
 * - medalpaca/medical_meadow_wikidoc
 * - qiaojin/PubMedQA
 * - openlifescienceai/medmcqa
 * - allenai/sciq
 * - ruslanmv/ai-medical-chatbot
 *
 * Installed directly into the Electron Medical Local AI Model & TensorFlow.js Trainer.
 */

export interface HuggingFaceDatasetRecord {
  id: string;
  hfDataset: string;
  category: string;
  topic: string;
  question: string;
  answer: string;
  keywords: string[];
  preferredStyle: string;
}

export const HUGGINGFACE_DATASET_CATALOG = [
  {
    id: 'medalpaca/medical_meadow_medical_flashcards',
    label: 'Medical Meadow Flashcards (MedAlpaca)',
    config: 'default',
    split: 'train',
    domain: 'Clinical Medicine & Physiology'
  },
  {
    id: 'medalpaca/medical_meadow_wikidoc',
    label: 'WikiDoc Clinical Encyclopedia (MedAlpaca)',
    config: 'default',
    split: 'train',
    domain: 'Clinical Conditions & Pathology'
  },
  {
    id: 'qiaojin/PubMedQA',
    label: 'PubMedQA Biomedical Research (NCBI)',
    config: 'pqa_labeled',
    split: 'train',
    domain: 'Evidence-Based Medicine & Biology'
  },
  {
    id: 'openlifescienceai/medmcqa',
    label: 'MedMCQA Specialty Board Reasoning',
    config: 'default',
    split: 'train',
    domain: 'Pharmacology, Surgery, Pediatrics & Internal Medicine'
  },
  {
    id: 'allenai/sciq',
    label: 'SciQ Natural Science, Biology & Ecology (AllenAI)',
    config: 'default',
    split: 'train',
    domain: 'Biology, Nature, Chemistry & Earth Science'
  },
  {
    id: 'ruslanmv/ai-medical-chatbot',
    label: 'AI Medical Chatbot Physician Consultations',
    config: 'default',
    split: 'train',
    domain: 'Patient Triage & Physician Counseling'
  }
] as const;

export const HUGGINGFACE_PRETRAINED_DATASETS: HuggingFaceDatasetRecord[] = [
  {
    "id": "hf:flashcards:0",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Anatomy & Science",
    "topic": "What is the relationship between very low Mg2+ levels, PTH levels, and Ca2+ levels",
    "question": "What is the relationship between very low Mg2+ levels, PTH levels, and Ca2+ levels?",
    "answer": "Very low Mg2+ levels correspond to low PTH levels which in turn results in low Ca2+ levels.",
    "keywords": [
      "medical",
      "flashcard",
      "relationship",
      "very",
      "levels"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:1",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Anatomy & Science",
    "topic": "What leads to genitourinary syndrome of menopause (atrophic vaginitis)",
    "question": "What leads to genitourinary syndrome of menopause (atrophic vaginitis)?",
    "answer": "Low estradiol production leads to genitourinary syndrome of menopause (atrophic vaginitis).",
    "keywords": [
      "medical",
      "flashcard",
      "genitourinary",
      "syndrome",
      "menopause",
      "atrophic",
      "vaginitis"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:2",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Anatomy & Science",
    "topic": "What does low REM sleep latency and experiencing hallucinations/sleep paralysis suggest",
    "question": "What does low REM sleep latency and experiencing hallucinations/sleep paralysis suggest?",
    "answer": "Low REM sleep latency and experiencing hallucinations/sleep paralysis suggests narcolepsy.",
    "keywords": [
      "medical",
      "flashcard",
      "sleep",
      "latency",
      "experiencing",
      "hallucinations",
      "paralysis",
      "suggest"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:3",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Endocrinology",
    "topic": "What are some possible causes of low PTH and high calcium levels",
    "question": "What are some possible causes of low PTH and high calcium levels?",
    "answer": "PTH-independent hypercalcemia, which can be caused by cancer, granulomatous disease, or vitamin D intoxication.",
    "keywords": [
      "medical",
      "flashcard",
      "some",
      "possible",
      "high",
      "calcium",
      "levels"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:4",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Endocrinology",
    "topic": "How does the level of anti-müllerian hormone relate to ovarian reserve",
    "question": "How does the level of anti-müllerian hormone relate to ovarian reserve?",
    "answer": "The level of anti-müllerian hormone is directly related to ovarian reserve - a lower level indicates a lower ovarian reserve.",
    "keywords": [
      "medical",
      "flashcard",
      "level",
      "anti-m",
      "llerian",
      "hormone",
      "relate",
      "ovarian",
      "reserve"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:5",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Anatomy & Science",
    "topic": "What does low Mobility and bulging of TM suggest",
    "question": "What does low Mobility and bulging of TM suggest?",
    "answer": "Low Mobility and bulging of TM is suggestive of Acute otitis media.",
    "keywords": [
      "medical",
      "flashcard",
      "mobility",
      "bulging",
      "suggest"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:6",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Anatomy & Science",
    "topic": "What are the possible causes of low glucose and high C-peptide levels",
    "question": "What are the possible causes of low glucose and high C-peptide levels?",
    "answer": "Low glucose and high C-peptide levels can be caused by an insulinoma or the use of sulfonylurea drugs.",
    "keywords": [
      "medical",
      "flashcard",
      "possible",
      "glucose",
      "high",
      "c-peptide",
      "levels"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:7",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Anatomy & Science",
    "topic": "What can cause low Glucose and high C-peptide levels",
    "question": "What can cause low Glucose and high C-peptide levels?",
    "answer": "Insulinoma or sulfonylurea drugs can cause low Glucose and high C-peptide levels.",
    "keywords": [
      "medical",
      "flashcard",
      "cause",
      "glucose",
      "high",
      "c-peptide",
      "levels"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:8",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Anatomy & Science",
    "topic": "What is the relationship between low Ejection fraction and dysfunction",
    "question": "What is the relationship between low Ejection fraction and dysfunction?",
    "answer": "Low Ejection fraction is commonly associated with systolic dysfunction.",
    "keywords": [
      "medical",
      "flashcard",
      "relationship",
      "ejection",
      "fraction",
      "dysfunction"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:10",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Endocrinology",
    "topic": "What is the relationship between low dietary calcium and the risk of calcium oxalate stones",
    "question": "What is the relationship between low dietary calcium and the risk of calcium oxalate stones?",
    "answer": "Low dietary calcium is associated with a higher risk of calcium oxalate stones.",
    "keywords": [
      "medical",
      "flashcard",
      "relationship",
      "dietary",
      "calcium",
      "risk",
      "oxalate",
      "stones"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:11",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Pediatrics",
    "topic": "What condition is suggested by low Cortisol, low Na+ and high K+ in an infant",
    "question": "What condition is suggested by low Cortisol, low Na+ and high K+ in an infant?",
    "answer": "The suggested condition is 21-hydroxylase deficiency (CAH).",
    "keywords": [
      "medical",
      "flashcard",
      "condition",
      "suggested",
      "cortisol",
      "high",
      "infant"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:12",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Anatomy & Science",
    "topic": "What conditions are associated with low Ca2+ and low PTH",
    "question": "What conditions are associated with low Ca2+ and low PTH?",
    "answer": "Low Ca2+ and low PTH is seen in primary hypoparathyroidism.",
    "keywords": [
      "medical",
      "flashcard",
      "conditions",
      "associated"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:13",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Endocrinology",
    "topic": "What is the relationship between low Albumin and serum total calcium levels",
    "question": "What is the relationship between low Albumin and serum total calcium levels?",
    "answer": "Low Albumin is associated with low serum total calcium levels.",
    "keywords": [
      "medical",
      "flashcard",
      "relationship",
      "albumin",
      "serum",
      "total",
      "calcium",
      "levels"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:14",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Anatomy & Science",
    "topic": "What is the term used to describe a condition of low sodium levels and very high proteins or li",
    "question": "What is the term used to describe a condition of low sodium levels and very high proteins or lipids?",
    "answer": "The term used to describe a condition of low sodium levels and very high proteins or lipids is pseudohyponatremia.",
    "keywords": [
      "medical",
      "flashcard",
      "term",
      "used",
      "describe",
      "condition",
      "sodium",
      "levels",
      "very",
      "high"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:15",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Endocrinology",
    "topic": "What are the causes of secondary hyperparathyroidism in relation to low calcium, low phosphate,",
    "question": "What are the causes of secondary hyperparathyroidism in relation to low calcium, low phosphate, high PTH and low calcium, high phosphate, high PTH?",
    "answer": "Secondary hyperparathyroidism can be caused by vitamin D deficiency in the case of low calcium, low phosphate, high PTH, and chronic kidney disease in the case of low calcium, high phosphate, high PTH.",
    "keywords": [
      "medical",
      "flashcard",
      "secondary",
      "hyperparathyroidism",
      "relation",
      "calcium",
      "phosphate",
      "high"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:16",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Anatomy & Science",
    "topic": "What is the relationship between high levels of hCG and the occurrence of a complete hydatidifo",
    "question": "What is the relationship between high levels of hCG and the occurrence of a complete hydatidiform mole?",
    "answer": "A very high level of hCG is indicative of a complete hydatidiform mole.",
    "keywords": [
      "medical",
      "flashcard",
      "relationship",
      "high",
      "levels",
      "occurrence",
      "complete",
      "hydatidiform",
      "mole"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:17",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Anatomy & Science",
    "topic": "What does a combination of very high Hematocrit and low EPO suggest",
    "question": "What does a combination of very high Hematocrit and low EPO suggest?",
    "answer": "The combination of very high Hematocrit and low EPO is suggestive of polycythemia vera.",
    "keywords": [
      "medical",
      "flashcard",
      "combination",
      "very",
      "high",
      "hematocrit",
      "suggest"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:18",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Anatomy & Science",
    "topic": "What are potential effects of very high hCG in a choriocarcinoma on males, and how is this rela",
    "question": "What are potential effects of very high hCG in a choriocarcinoma on males, and how is this related to alpha subunit homology?",
    "answer": "Very high hCG in a choriocarcinoma can cause gynecomastia in males, and can also lead to hyperthyroidism due to alpha subunit homology between hCG and TSH, FSH, and LH.",
    "keywords": [
      "medical",
      "flashcard",
      "potential",
      "effects",
      "very",
      "high",
      "choriocarcinoma",
      "males",
      "related",
      "alpha"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:19",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Anatomy & Science",
    "topic": "What are the potential effects of very high hCG in a choriocarcinoma",
    "question": "What are the potential effects of very high hCG in a choriocarcinoma?",
    "answer": "Very high hCG in a choriocarcinoma can cause gynecomastia in males and hyperthyroidism due to α-subunit homology between hCG and TSH, FSH, and LH.",
    "keywords": [
      "medical",
      "flashcard",
      "potential",
      "effects",
      "very",
      "high",
      "choriocarcinoma"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:20",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Anatomy & Science",
    "topic": "What are the potential effects of very high hCG levels in a choriocarcinoma, particularly in ma",
    "question": "What are the potential effects of very high hCG levels in a choriocarcinoma, particularly in males, and what is the mechanism behind these effects?",
    "answer": "Very high hCG levels in a choriocarcinoma can cause gynecomastia in males or hyperthyroidism due to the α-subunit homology between hCG and TSH, FSH, and LH.",
    "keywords": [
      "medical",
      "flashcard",
      "potential",
      "effects",
      "very",
      "high",
      "levels",
      "choriocarcinoma",
      "particularly",
      "males"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:21",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Anatomy & Science",
    "topic": "What does high VMA and high HVA in infants suggest",
    "question": "What does high VMA and high HVA in infants suggest?",
    "answer": "High VMA and high HVA in infants are suggestive of neuroblastoma.",
    "keywords": [
      "medical",
      "flashcard",
      "high",
      "infants",
      "suggest"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:22",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Endocrinology",
    "topic": "What are the conditions that can be suggested by the presence of crystals in joints",
    "question": "What are the conditions that can be suggested by the presence of crystals in joints?",
    "answer": "The presence of monosodium urate crystals in joints can be suggestive of gout, while the presence of calcium pyrophosphate crystals in joints can be suggestive of pseudogout.",
    "keywords": [
      "medical",
      "flashcard",
      "conditions",
      "suggested",
      "presence",
      "crystals",
      "joints"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:23",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Anatomy & Science",
    "topic": "How does high preload affect the intensity of HOCM murmur",
    "question": "How does high preload affect the intensity of HOCM murmur?",
    "answer": "High preload leads to a decrease in the intensity of HOCM murmur.",
    "keywords": [
      "medical",
      "flashcard",
      "high",
      "preload",
      "affect",
      "intensity",
      "hocm",
      "murmur"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:24",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Anatomy & Science",
    "topic": "What is suggested by high PCWP worsening after IVF and arrhythmias",
    "question": "What is suggested by high PCWP worsening after IVF and arrhythmias?",
    "answer": "High PCWP worsening after IVF and arrhythmias is suggestive of myocardial contusion.",
    "keywords": [
      "medical",
      "flashcard",
      "suggested",
      "high",
      "pcwp",
      "worsening",
      "after",
      "arrhythmias"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:25",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Cardiovascular",
    "topic": "How can high levels of Oxytocin affect fetal heart rate",
    "question": "How can high levels of Oxytocin affect fetal heart rate?",
    "answer": "High levels of Oxytocin can lead to late decelerations in fetal heart rate. This is because uterine tachysystole caused by high Oxytocin levels can compress blood flow to the baby and result in hypoxia.",
    "keywords": [
      "medical",
      "flashcard",
      "high",
      "levels",
      "oxytocin",
      "affect",
      "fetal",
      "heart",
      "rate"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:26",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Cardiovascular",
    "topic": "What are the potential effects of high Oxytocin levels during childbirth? Why do these effects ",
    "question": "What are the potential effects of high Oxytocin levels during childbirth? Why do these effects occur?",
    "answer": "High Oxytocin levels during childbirth can lead to late decelerations in fetal heart rate. This is because uterine tachysystole causes compression of blood flow to the baby, leading to hypoxia.",
    "keywords": [
      "medical",
      "flashcard",
      "potential",
      "effects",
      "high",
      "oxytocin",
      "levels",
      "childbirth",
      "these",
      "occur"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:27",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Anatomy & Science",
    "topic": "What is the relationship between high Mitral stenosis severity and the gap between S2 and openi",
    "question": "What is the relationship between high Mitral stenosis severity and the gap between S2 and opening snap?",
    "answer": "High Mitral stenosis severity is associated with a low gap between S2 and opening snap.",
    "keywords": [
      "medical",
      "flashcard",
      "relationship",
      "high",
      "mitral",
      "stenosis",
      "severity",
      "opening",
      "snap"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:28",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Pharmacology",
    "topic": "What is the relationship between high levels of insulin, β-agonist, and alkalosis",
    "question": "What is the relationship between high levels of insulin, β-agonist, and alkalosis?",
    "answer": "High levels of insulin, β-agonist, and alkalosis are associated with hypokalemia.",
    "keywords": [
      "medical",
      "flashcard",
      "relationship",
      "high",
      "levels",
      "insulin",
      "-agonist",
      "alkalosis"
    ],
    "preferredStyle": "pharmacist_consult"
  },
  {
    "id": "hf:flashcards:29",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Anatomy & Science",
    "topic": "How is high FSH with absent breast development and no pubic hair managed",
    "question": "How is high FSH with absent breast development and no pubic hair managed?",
    "answer": "High FSH with absent breast development and no pubic hair is managed with karyotype testing.",
    "keywords": [
      "medical",
      "flashcard",
      "high",
      "absent",
      "breast",
      "development",
      "pubic",
      "hair",
      "managed"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:30",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Respiratory",
    "topic": "What does a high FEV1 by > 15% after bronchodilator suggest",
    "question": "What does a high FEV1 by > 15% after bronchodilator suggest?",
    "answer": "A high FEV1 by > 15% after bronchodilator suggests a diagnosis of asthma.",
    "keywords": [
      "medical",
      "flashcard",
      "high",
      "fev1",
      "after",
      "bronchodilator",
      "suggest"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:31",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Endocrinology",
    "topic": "How does high estrogen, such as during pregnancy or OCP use, affect thyroxine-binding globulin ",
    "question": "How does high estrogen, such as during pregnancy or OCP use, affect thyroxine-binding globulin (TBG) and thyroid hormone levels?",
    "answer": "High estrogen levels lead to high thyroxine-binding globulin (TBG) levels, which in turn lead to high total T3/T4 levels and potentially unchanged free T3/T4 levels.",
    "keywords": [
      "medical",
      "flashcard",
      "high",
      "estrogen",
      "such",
      "pregnancy",
      "affect",
      "thyroxine-binding",
      "globulin",
      "thyroid"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:32",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Musculoskeletal & Dermatology",
    "topic": "What conditions are suggested by high ESR/CK and bilateral proximal muscle weakness, and high E",
    "question": "What conditions are suggested by high ESR/CK and bilateral proximal muscle weakness, and high ESR/CRP with stiffness/pain in the shoulders, hip, and neck?",
    "answer": "High ESR/CK and bilateral proximal muscle weakness suggest myositis, while high ESR/CRP and stiffness/pain in the shoulders, hip, and neck suggest polymyalgia rheumatica.",
    "keywords": [
      "medical",
      "flashcard",
      "conditions",
      "suggested",
      "high",
      "bilateral",
      "proximal",
      "muscle",
      "weakness",
      "stiffness"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:33",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Musculoskeletal & Dermatology",
    "topic": "What conditions present with high CK and bilateral proximal muscle weakness",
    "question": "What conditions present with high CK and bilateral proximal muscle weakness?",
    "answer": "Myositis is a condition that presents with high CK and bilateral proximal muscle weakness.",
    "keywords": [
      "medical",
      "flashcard",
      "conditions",
      "present",
      "high",
      "bilateral",
      "proximal",
      "muscle",
      "weakness"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:34",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Anatomy & Science",
    "topic": "What is the relationship between high Aldosterone levels and urine sodium levels",
    "question": "What is the relationship between high Aldosterone levels and urine sodium levels?",
    "answer": "High Aldosterone levels are associated with low urine sodium levels.",
    "keywords": [
      "medical",
      "flashcard",
      "relationship",
      "high",
      "aldosterone",
      "levels",
      "urine",
      "sodium"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:500",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Anatomy & Science",
    "topic": "What is pleomorphic adenoma and what are its components",
    "question": "What is pleomorphic adenoma and what are its components?",
    "answer": "Pleomorphic adenoma is a type of salivary gland tumor that consists of chondromyxoid stroma and epithelium. This tumor can cause swelling, pain, and other symptoms depending on its location and size.",
    "keywords": [
      "medical",
      "flashcard",
      "pleomorphic",
      "adenoma",
      "components"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:501",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Anatomy & Science",
    "topic": "What is pleomorphic adenoma and what are the two main components of this type of salivary gland",
    "question": "What is pleomorphic adenoma and what are the two main components of this type of salivary gland tumor?",
    "answer": "Pleomorphic adenoma is a type of salivary gland tumor that is composed of chondromyxoid stroma and epithelium. This tumor is usually benign but can cause symptoms such as pain, swelling, and difficulty with eating or speaking, depending on its location in the body.",
    "keywords": [
      "medical",
      "flashcard",
      "pleomorphic",
      "adenoma",
      "main",
      "components",
      "type",
      "salivary",
      "gland",
      "tumor"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:502",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Anatomy & Science",
    "topic": "What is the composition of pleomorphic adenoma, a type of tumor that can occur in the salivary ",
    "question": "What is the composition of pleomorphic adenoma, a type of tumor that can occur in the salivary glands?",
    "answer": "Pleomorphic adenoma is composed of chondromyxoid stroma and epithelium. This type of tumor is usually benign and can cause symptoms such as swelling, pain, or difficulty with eating or speaking, depending on its location in the body.",
    "keywords": [
      "medical",
      "flashcard",
      "composition",
      "pleomorphic",
      "adenoma",
      "type",
      "tumor",
      "occur",
      "salivary",
      "glands"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:503",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Endocrinology",
    "topic": "What is pinealoma and how can it affect males, specifically in relation to puberty",
    "question": "What is pinealoma and how can it affect males, specifically in relation to puberty?",
    "answer": "Pinealoma is a type of brain tumor that may cause precocious puberty in males due to the production of β-hCG. This hormone can cause the early onset of puberty and its associated physical changes, such as growth spurts, development of body hair, and voice changes. Pinealoma can also cause other symptoms, depending on its location and size in the brain.",
    "keywords": [
      "medical",
      "flashcard",
      "pinealoma",
      "affect",
      "males",
      "specifically",
      "relation",
      "puberty"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:504",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Endocrinology",
    "topic": "How can pinealoma, a type of brain tumor, affect male patients in relation to their puberty",
    "question": "How can pinealoma, a type of brain tumor, affect male patients in relation to their puberty?",
    "answer": "Pinealoma can cause precocious puberty in males due to the production of β-hCG. This hormone can cause the early onset of puberty and its associated physical changes, such as growth spurts, development of body hair, and voice changes. Other symptoms may also occur depending on the size and location of the tumor in the brain.",
    "keywords": [
      "medical",
      "flashcard",
      "pinealoma",
      "type",
      "brain",
      "tumor",
      "affect",
      "male",
      "patients",
      "relation"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:505",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Endocrinology",
    "topic": "What is the relationship between pinealoma, a type of brain tumor, and the onset of puberty in ",
    "question": "What is the relationship between pinealoma, a type of brain tumor, and the onset of puberty in male patients?",
    "answer": "Pinealoma may cause precocious puberty in males due to the production of β-hCG. This hormone can trigger early puberty and its associated physical changes, such as growth spurts, development of body hair, and voice changes. The symptoms of pinealoma may vary depending on the size and location of the tumor in the brain.",
    "keywords": [
      "medical",
      "flashcard",
      "relationship",
      "pinealoma",
      "type",
      "brain",
      "tumor",
      "onset",
      "puberty",
      "male"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:506",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Anatomy & Science",
    "topic": "What is the relationship between phenylalanine and tyrosine, and which enzyme and cofactor are ",
    "question": "What is the relationship between phenylalanine and tyrosine, and which enzyme and cofactor are involved in the conversion process?",
    "answer": "Phenylalanine can be converted to tyrosine via the enzyme phenylalanine hydroxylase, which requires tetrahydrobiopterin as a cofactor. This conversion is an important step in the biosynthesis of tyrosine, which is an essential amino acid that plays a critical role in protein synthesis and other metabolic processes in the body.",
    "keywords": [
      "medical",
      "flashcard",
      "relationship",
      "phenylalanine",
      "tyrosine",
      "enzyme",
      "cofactor",
      "involved",
      "conversion",
      "process"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:507",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Anatomy & Science",
    "topic": "What is the process by which phenylalanine is converted to tyrosine, and which enzyme and cofac",
    "question": "What is the process by which phenylalanine is converted to tyrosine, and which enzyme and cofactor are involved in this process?",
    "answer": "Phenylalanine can be converted to tyrosine via the enzyme phenylalanine hydroxylase, which requires tetrahydrobiopterin as a cofactor. This conversion is an important step in the biosynthesis of tyrosine, which is an essential amino acid that plays a critical role in protein synthesis and other metabolic processes in the body.",
    "keywords": [
      "medical",
      "flashcard",
      "process",
      "phenylalanine",
      "converted",
      "tyrosine",
      "enzyme",
      "cofactor",
      "involved"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:508",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Anatomy & Science",
    "topic": "What is the role of phenylalanine hydroxylase and tetrahydrobiopterin in the conversion of phen",
    "question": "What is the role of phenylalanine hydroxylase and tetrahydrobiopterin in the conversion of phenylalanine to tyrosine?",
    "answer": "Phenylalanine hydroxylase is the enzyme responsible for converting phenylalanine to tyrosine, and this process requires the presence of tetrahydrobiopterin as a cofactor. This conversion is crucial for the biosynthesis of tyrosine, which is an essential amino acid that plays a vital role in many metabolic processes in the body.",
    "keywords": [
      "medical",
      "flashcard",
      "phenylalanine",
      "hydroxylase",
      "tetrahydrobiopterin",
      "conversion",
      "tyrosine"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:509",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Anatomy & Science",
    "topic": "What is the conversion process and what are the required enzyme and cofactor involved in the bi",
    "question": "What is the conversion process and what are the required enzyme and cofactor involved in the biosynthesis of tyrosine from phenylalanine?",
    "answer": "The conversion of phenylalanine to tyrosine is carried out by the enzyme phenylalanine hydroxylase, which requires the presence of tetrahydrobiopterin as a cofactor. This process is an essential step in the biosynthesis of tyrosine, which is an amino acid that plays a crucial role in protein synthesis and other metabolic processes in the body.",
    "keywords": [
      "medical",
      "flashcard",
      "conversion",
      "process",
      "required",
      "enzyme",
      "cofactor",
      "involved",
      "biosynthesis",
      "tyrosine"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:510",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Pharmacology",
    "topic": "What is phenobarbital used for in the acute treatment of seizures, and what type of seizures is",
    "question": "What is phenobarbital used for in the acute treatment of seizures, and what type of seizures is it effective against?",
    "answer": "Phenobarbital is a barbiturate medication that is used in the acute treatment of seizures. It is particularly effective against partial and tonic-clonic seizures, which are types of seizures that involve abnormal electrical activity in different regions of the brain.",
    "keywords": [
      "medical",
      "flashcard",
      "phenobarbital",
      "used",
      "acute",
      "treatment",
      "seizures",
      "type",
      "effective",
      "against"
    ],
    "preferredStyle": "pharmacist_consult"
  },
  {
    "id": "hf:flashcards:511",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Pharmacology",
    "topic": "What medication is used for the acute treatment of seizures, and what types of seizures is it e",
    "question": "What medication is used for the acute treatment of seizures, and what types of seizures is it effective against?",
    "answer": "Phenobarbital is a barbiturate medication that is used for the acute treatment of seizures. It is particularly effective against two types of seizures: partial seizures and tonic-clonic seizures. These types of seizures involve abnormal electrical activity in different regions of the brain, and phenobarbital can help to control this activity and prevent seizures from occurring.",
    "keywords": [
      "medical",
      "flashcard",
      "medication",
      "used",
      "acute",
      "treatment",
      "seizures",
      "types",
      "effective",
      "against"
    ],
    "preferredStyle": "pharmacist_consult"
  },
  {
    "id": "hf:flashcards:512",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Pharmacology",
    "topic": "What is the name of the barbiturate medication that is used for the acute treatment of seizures",
    "question": "What is the name of the barbiturate medication that is used for the acute treatment of seizures, and what specific types of seizures is it effective against?",
    "answer": "The medication used for the acute treatment of seizures is called phenobarbital, which is a barbiturate. It is particularly effective against two types of seizures: partial seizures and tonic-clonic seizures. These types of seizures involve abnormal electrical activity in different regions of the brain, and phenobarbital can help to control this activity and prevent seizures from occurring.",
    "keywords": [
      "medical",
      "flashcard",
      "name",
      "barbiturate",
      "medication",
      "used",
      "acute",
      "treatment",
      "seizures",
      "specific"
    ],
    "preferredStyle": "pharmacist_consult"
  },
  {
    "id": "hf:flashcards:513",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Anatomy & Science",
    "topic": "What is the mechanism of action of pertussis toxin, and what specific protein and cells does it",
    "question": "What is the mechanism of action of pertussis toxin, and what specific protein and cells does it target? Additionally, what is the result of this inhibition in terms of intracellular levels of a certain molecule?",
    "answer": "Pertussis toxin is a bacterial toxin that inhibits a specific type of protein called Gi protein within neutrophils. This inhibition results in increased levels of cAMP within the neutrophils. In other words, pertussis toxin interferes with the normal signaling pathway within the cells, leading to an increase in the levels of a signaling molecule called cAMP.",
    "keywords": [
      "medical",
      "flashcard",
      "mechanism",
      "action",
      "pertussis",
      "toxin",
      "specific",
      "protein",
      "cells",
      "target"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:514",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Anatomy & Science",
    "topic": "What is the target of pertussis toxin, and what effect does it have on intracellular levels of ",
    "question": "What is the target of pertussis toxin, and what effect does it have on intracellular levels of a certain molecule in neutrophils?",
    "answer": "Pertussis toxin targets a specific type of protein called Gi protein within neutrophils, and its inhibition leads to increased levels of cAMP within the neutrophils. This can interfere with normal signaling pathways and have various effects on the cells and the immune response.",
    "keywords": [
      "medical",
      "flashcard",
      "target",
      "pertussis",
      "toxin",
      "effect",
      "intracellular",
      "levels",
      "certain",
      "molecule"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:515",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Anatomy & Science",
    "topic": "What is the mode of action of pertussis toxin, and what is the specific effect of this toxin on",
    "question": "What is the mode of action of pertussis toxin, and what is the specific effect of this toxin on the levels of cAMP within neutrophils?",
    "answer": "Pertussis toxin acts by inhibiting a specific type of protein known as Gi protein within neutrophils. This inhibition leads to an increase in the levels of cAMP within the neutrophils. This effect can have various consequences on the cells and the immune response.",
    "keywords": [
      "medical",
      "flashcard",
      "mode",
      "action",
      "pertussis",
      "toxin",
      "specific",
      "effect",
      "levels",
      "camp"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:516",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Anatomy & Science",
    "topic": "What are the characteristics of peripheral vertigo, and what type of nystagmus is typically obs",
    "question": "What are the characteristics of peripheral vertigo, and what type of nystagmus is typically observed with positional testing?",
    "answer": "Peripheral vertigo is typically characterized by delayed nystagmus in the horizontal direction with positional testing. This type of nystagmus can help differentiate peripheral vertigo from other types of vertigo.",
    "keywords": [
      "medical",
      "flashcard",
      "characteristics",
      "peripheral",
      "vertigo",
      "type",
      "nystagmus",
      "typically",
      "observed",
      "positional"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:517",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Anatomy & Science",
    "topic": "What is the specific type of nystagmus that is typically observed with positional testing in pa",
    "question": "What is the specific type of nystagmus that is typically observed with positional testing in patients with peripheral vertigo, and how is peripheral vertigo characterized?",
    "answer": "Patients with peripheral vertigo typically exhibit delayed nystagmus in the horizontal direction with positional testing. Peripheral vertigo is characterized by a dysfunction in the peripheral vestibular system, which can result in symptoms such as dizziness, vertigo, and balance problems.",
    "keywords": [
      "medical",
      "flashcard",
      "specific",
      "type",
      "nystagmus",
      "typically",
      "observed",
      "positional",
      "testing",
      "patients"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:519",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Anatomy & Science",
    "topic": "What is Pellagra, and what type of complication is associated with this vitamin deficiency? Add",
    "question": "What is Pellagra, and what type of complication is associated with this vitamin deficiency? Additionally, what is the distribution of dermatitis observed in patients with Pellagra?",
    "answer": "Pellagra is a condition caused by a deficiency in vitamin B3 (niacin). One of the complications associated with this deficiency is dermatitis, which is typically observed in a C3/C4 dermatome distribution.",
    "keywords": [
      "medical",
      "flashcard",
      "pellagra",
      "type",
      "complication",
      "associated",
      "vitamin",
      "deficiency",
      "additionally",
      "distribution"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:520",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Anatomy & Science",
    "topic": "What is Pellagra, and how is it related to a vitamin deficiency? Additionally, what type of der",
    "question": "What is Pellagra, and how is it related to a vitamin deficiency? Additionally, what type of dermatome distribution is typically observed in patients with Pellagra who experience dermatitis?",
    "answer": "Pellagra is a disease that is caused by a deficiency in vitamin B3 (niacin). One of the complications associated with this deficiency is dermatitis, which is typically observed in a C3/C4 dermatome distribution in affected patients.",
    "keywords": [
      "medical",
      "flashcard",
      "pellagra",
      "related",
      "vitamin",
      "deficiency",
      "additionally",
      "type",
      "dermatome",
      "distribution"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:521",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Anatomy & Science",
    "topic": "What is Pellagra, and what specific complication is associated with this condition? Furthermore",
    "question": "What is Pellagra, and what specific complication is associated with this condition? Furthermore, in what type of dermatome distribution is dermatitis typically observed in patients with Pellagra?",
    "answer": "Pellagra is a condition that arises due to a deficiency in vitamin B3 (niacin). One of the complications associated with this condition is dermatitis, which is typically observed in a C3/C4 dermatome distribution in affected patients.",
    "keywords": [
      "medical",
      "flashcard",
      "pellagra",
      "specific",
      "complication",
      "associated",
      "condition",
      "furthermore",
      "type",
      "dermatome"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:522",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Anatomy & Science",
    "topic": "What are PDE-5 inhibitors, and how do they help maintain an erection? Specifically, which molec",
    "question": "What are PDE-5 inhibitors, and how do they help maintain an erection? Specifically, which molecule's breakdown is decreased by these inhibitors to achieve this effect, and what is one example of a PDE-5 inhibitor?",
    "answer": "PDE-5 inhibitors are a class of drugs that are used to treat erectile dysfunction. These drugs work by decreasing the breakdown of cGMP, a molecule that is involved in the relaxation of smooth muscle in the penis. One example of a PDE-5 inhibitor is sildenafil (Viagra).",
    "keywords": [
      "medical",
      "flashcard",
      "pde-5",
      "inhibitors",
      "they",
      "help",
      "maintain",
      "erection",
      "specifically",
      "molecule"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:523",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Anatomy & Science",
    "topic": "What is the mechanism of action of PDE-5 inhibitors, and how do they help treat erectile dysfun",
    "question": "What is the mechanism of action of PDE-5 inhibitors, and how do they help treat erectile dysfunction? Can you provide an example of a PDE-5 inhibitor, and which molecule's breakdown is decreased by these drugs to maintain an erection?",
    "answer": "PDE-5 inhibitors are drugs that are used to treat erectile dysfunction. These drugs work by decreasing the breakdown of cGMP, a molecule that is involved in the relaxation of smooth muscle in the penis. One example of a PDE-5 inhibitor is sildenafil (Viagra).",
    "keywords": [
      "medical",
      "flashcard",
      "mechanism",
      "action",
      "pde-5",
      "inhibitors",
      "they",
      "help",
      "treat",
      "erectile"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:524",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Anatomy & Science",
    "topic": "How do PDE-5 inhibitors work to treat erectile dysfunction, and which molecule's breakdown is d",
    "question": "How do PDE-5 inhibitors work to treat erectile dysfunction, and which molecule's breakdown is decreased by these drugs to maintain an erection? Can you provide an example of a PDE-5 inhibitor?",
    "answer": "PDE-5 inhibitors are a class of drugs used to treat erectile dysfunction. These drugs work by decreasing the breakdown of cGMP, a molecule that is involved in the relaxation of smooth muscle in the penis. One example of a PDE-5 inhibitor is sildenafil (Viagra).",
    "keywords": [
      "medical",
      "flashcard",
      "pde-5",
      "inhibitors",
      "work",
      "treat",
      "erectile",
      "dysfunction",
      "molecule",
      "breakdown"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:525",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Anatomy & Science",
    "topic": "What are the histological characteristics of Parkinson's disease, and what are Lewy bodies comp",
    "question": "What are the histological characteristics of Parkinson's disease, and what are Lewy bodies composed of?",
    "answer": "Parkinson's disease is characterized histologically by the presence of Lewy bodies, which are round, eosinophilic inclusions composed of α-synuclein.",
    "keywords": [
      "medical",
      "flashcard",
      "histological",
      "characteristics",
      "parkinson",
      "disease",
      "lewy",
      "bodies",
      "composed"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:527",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Anatomy & Science",
    "topic": "What are the histological features that are used to characterize Parkinson's disease, and what ",
    "question": "What are the histological features that are used to characterize Parkinson's disease, and what is the composition of Lewy bodies, which are commonly observed in Parkinson's disease?",
    "answer": "Parkinson's disease is characterized histologically by the presence of Lewy bodies, which are round, eosinophilic inclusions composed of α-synuclein.",
    "keywords": [
      "medical",
      "flashcard",
      "histological",
      "features",
      "used",
      "characterize",
      "parkinson",
      "disease",
      "composition",
      "lewy"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:528",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Mental Health & Neurology",
    "topic": "What are the key features that characterize Parkinson's disease with regards to the degeneratio",
    "question": "What are the key features that characterize Parkinson's disease with regards to the degeneration of neurons, and where does this degeneration occur in the brain?",
    "answer": "Parkinson's disease is characterized by the degeneration of dopaminergic neurons in the substantia nigra of the basal ganglia.",
    "keywords": [
      "medical",
      "flashcard",
      "features",
      "characterize",
      "parkinson",
      "disease",
      "regards",
      "degeneration",
      "neurons",
      "occur"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:529",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Anatomy & Science",
    "topic": "What type of neurons are affected by degeneration in Parkinson's disease, and where in the basa",
    "question": "What type of neurons are affected by degeneration in Parkinson's disease, and where in the basal ganglia does this degeneration occur?",
    "answer": "Parkinson's disease is characterized by the degeneration of dopaminergic neurons in the substantia nigra of the basal ganglia.",
    "keywords": [
      "medical",
      "flashcard",
      "type",
      "neurons",
      "affected",
      "degeneration",
      "parkinson",
      "disease",
      "basal",
      "ganglia"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:530",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Anatomy & Science",
    "topic": "What specific type of neurons undergo degeneration in Parkinson's disease, and in which region ",
    "question": "What specific type of neurons undergo degeneration in Parkinson's disease, and in which region of the basal ganglia does this degeneration occur?",
    "answer": "Parkinson's disease is characterized by the degeneration of dopaminergic neurons in the substantia nigra of the basal ganglia.",
    "keywords": [
      "medical",
      "flashcard",
      "specific",
      "type",
      "neurons",
      "undergo",
      "degeneration",
      "parkinson",
      "disease",
      "region"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:531",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Anatomy & Science",
    "topic": "What is the specific type of neurons that undergo degeneration in Parkinson's disease, and wher",
    "question": "What is the specific type of neurons that undergo degeneration in Parkinson's disease, and where in the basal ganglia does this degeneration occur?",
    "answer": "Parkinson's disease is characterized by the degeneration of dopaminergic neurons in the substantia nigra of the basal ganglia.",
    "keywords": [
      "medical",
      "flashcard",
      "specific",
      "type",
      "neurons",
      "undergo",
      "degeneration",
      "parkinson",
      "disease",
      "basal"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:532",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Anatomy & Science",
    "topic": "Which specific type of neurons experience degeneration in Parkinson's disease, and in which reg",
    "question": "Which specific type of neurons experience degeneration in Parkinson's disease, and in which region of the basal ganglia does this degeneration occur?",
    "answer": "Parkinson's disease is characterized by the degeneration of dopaminergic neurons in the substantia nigra of the basal ganglia.",
    "keywords": [
      "medical",
      "flashcard",
      "specific",
      "type",
      "neurons",
      "experience",
      "degeneration",
      "parkinson",
      "disease",
      "region"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:533",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Laboratory Diagnostics",
    "topic": "What are the serum tumor markers associated with pancreatic adenocarcinoma, and which one is le",
    "question": "What are the serum tumor markers associated with pancreatic adenocarcinoma, and which one is less specific?",
    "answer": "Pancreatic adenocarcinoma is associated with the serum tumor markers CA 19-9 and CEA (less specific).",
    "keywords": [
      "medical",
      "flashcard",
      "serum",
      "tumor",
      "markers",
      "associated",
      "pancreatic",
      "adenocarcinoma",
      "less",
      "specific"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:534",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Laboratory Diagnostics",
    "topic": "What are the serum tumor markers that are associated with pancreatic adenocarcinoma, and which ",
    "question": "What are the serum tumor markers that are associated with pancreatic adenocarcinoma, and which one of these markers is considered less specific?",
    "answer": "Pancreatic adenocarcinoma is associated with the serum tumor markers CA 19-9 and CEA (less specific).",
    "keywords": [
      "medical",
      "flashcard",
      "serum",
      "tumor",
      "markers",
      "associated",
      "pancreatic",
      "adenocarcinoma",
      "these",
      "considered"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:2000",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Infectious Diseases",
    "topic": "What combination of medications is used for the treatment of cryptococcal meningitis",
    "question": "What combination of medications is used for the treatment of cryptococcal meningitis?",
    "answer": "The combination of Amphotericin B and Flucytosine is used for the treatment of cryptococcal meningitis.",
    "keywords": [
      "medical",
      "flashcard",
      "combination",
      "medications",
      "used",
      "treatment",
      "cryptococcal",
      "meningitis"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:2001",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Endocrinology",
    "topic": "What are Ammonium magnesium phosphate kidney stones, and how are they characterized",
    "question": "What are Ammonium magnesium phosphate kidney stones, and how are they characterized?",
    "answer": "Ammonium magnesium phosphate kidney stones are characterized by urine crystals in the shape of a coffin lid.",
    "keywords": [
      "medical",
      "flashcard",
      "ammonium",
      "magnesium",
      "phosphate",
      "kidney",
      "stones",
      "they",
      "characterized"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:2002",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Pharmacology",
    "topic": "What is Amiodarone, and why may it have many drug interactions",
    "question": "What is Amiodarone, and why may it have many drug interactions?",
    "answer": "Amiodarone is a class III antiarrhythmic that functions as an inhibitor of cytochrome P450, which may result in many drug interactions.",
    "keywords": [
      "medical",
      "flashcard",
      "amiodarone",
      "many",
      "drug",
      "interactions"
    ],
    "preferredStyle": "pharmacist_consult"
  },
  {
    "id": "hf:flashcards:2003",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Pharmacology",
    "topic": "What is Amiodarone, and what are the potential thyroid-related side effects of taking it",
    "question": "What is Amiodarone, and what are the potential thyroid-related side effects of taking it?",
    "answer": "Amiodarone is a class III antiarrhythmic medication that can cause both hyper- and hypothyroidism as potential side effects.",
    "keywords": [
      "medical",
      "flashcard",
      "amiodarone",
      "potential",
      "thyroid-related",
      "side",
      "effects",
      "taking"
    ],
    "preferredStyle": "pharmacist_consult"
  },
  {
    "id": "hf:flashcards:2004",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Anatomy & Science",
    "topic": "What are Amiodarone and Sotalol, and what condition are they used to treat",
    "question": "What are Amiodarone and Sotalol, and what condition are they used to treat?",
    "answer": "Amiodarone and Sotalol are both class III antiarrhythmic medications that may be used to treat ventricular tachycardia.",
    "keywords": [
      "medical",
      "flashcard",
      "amiodarone",
      "sotalol",
      "condition",
      "they",
      "used",
      "treat"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:2005",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Respiratory",
    "topic": "What are Aminoglycosides, and why do they not work on obligate anaerobic bacteria",
    "question": "What are Aminoglycosides, and why do they not work on obligate anaerobic bacteria?",
    "answer": "Aminoglycosides are a type of antibiotics that require oxygen to work, which is why they are not effective against obligate anaerobic bacteria.",
    "keywords": [
      "medical",
      "flashcard",
      "aminoglycosides",
      "they",
      "work",
      "obligate",
      "anaerobic",
      "bacteria"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:2006",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Anatomy & Science",
    "topic": "What are Amiloride and Triamterene, and what condition are they used to treat",
    "question": "What are Amiloride and Triamterene, and what condition are they used to treat?",
    "answer": "Amiloride and Triamterene are both K+ sparing diuretics that may be used to treat Liddle's syndrome, which is characterized by overactive ENaCs.",
    "keywords": [
      "medical",
      "flashcard",
      "amiloride",
      "triamterene",
      "condition",
      "they",
      "used",
      "treat"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:2007",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Anatomy & Science",
    "topic": "What is Alzheimer's disease, and what is a histological feature that it may present with",
    "question": "What is Alzheimer's disease, and what is a histological feature that it may present with?",
    "answer": "Alzheimer's disease is a neurodegenerative disorder that may present histologically with Hirano bodies, which are eosinophilic proteinaceous rods in the hippocampus.",
    "keywords": [
      "medical",
      "flashcard",
      "alzheimer",
      "disease",
      "histological",
      "feature",
      "present"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:2008",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Pharmacology",
    "topic": "What is all-trans-retinoic acid, and what condition is it used to treat",
    "question": "What is all-trans-retinoic acid, and what condition is it used to treat?",
    "answer": "All-trans-retinoic acid, also known as vitamin A, is a medication used to treat acute promyelocytic leukemia.",
    "keywords": [
      "medical",
      "flashcard",
      "all-trans-retinoic",
      "acid",
      "condition",
      "used",
      "treat"
    ],
    "preferredStyle": "pharmacist_consult"
  },
  {
    "id": "hf:flashcards:2009",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Anatomy & Science",
    "topic": "What is alkaptonuria, and what is a characteristic symptom associated with this condition",
    "question": "What is alkaptonuria, and what is a characteristic symptom associated with this condition?",
    "answer": "Alkaptonuria is a metabolic disorder that is associated with black-colored urine after prolonged exposure to air.",
    "keywords": [
      "medical",
      "flashcard",
      "alkaptonuria",
      "characteristic",
      "symptom",
      "associated",
      "condition"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:2010",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Pharmacology",
    "topic": "What is aliskiren, and what type of inhibitor is it",
    "question": "What is aliskiren, and what type of inhibitor is it?",
    "answer": "Aliskiren is a medication that is a direct renin inhibitor.",
    "keywords": [
      "medical",
      "flashcard",
      "aliskiren",
      "type",
      "inhibitor"
    ],
    "preferredStyle": "pharmacist_consult"
  },
  {
    "id": "hf:flashcards:2011",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Gastrointestinal",
    "topic": "What is alcoholic hepatitis, and how are elevated liver enzymes typically characterized in this",
    "question": "What is alcoholic hepatitis, and how are elevated liver enzymes typically characterized in this condition?",
    "answer": "Alcoholic hepatitis is a liver disease that is typically characterized by elevated liver enzymes, with ALT levels lower than AST levels.",
    "keywords": [
      "medical",
      "flashcard",
      "alcoholic",
      "hepatitis",
      "elevated",
      "liver",
      "enzymes",
      "typically",
      "characterized",
      "condition"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:2012",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Anatomy & Science",
    "topic": "What is adult T-cell leukemia/lymphoma, and what virus is known to cause this condition",
    "question": "What is adult T-cell leukemia/lymphoma, and what virus is known to cause this condition?",
    "answer": "Adult T-cell leukemia/lymphoma is a type of cancer that is caused by the HTLV-1 virus.",
    "keywords": [
      "medical",
      "flashcard",
      "adult",
      "t-cell",
      "leukemia",
      "lymphoma",
      "virus",
      "known",
      "cause",
      "condition"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:2013",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Pediatrics",
    "topic": "For whom is the adenovirus vaccine commonly reserved",
    "question": "For whom is the adenovirus vaccine commonly reserved?",
    "answer": "The adenovirus vaccine is commonly reserved for military recruits.",
    "keywords": [
      "medical",
      "flashcard",
      "whom",
      "adenovirus",
      "vaccine",
      "commonly",
      "reserved"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:2014",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Infectious Diseases",
    "topic": "What is the most common cause of infection of the tonsils and adenoids",
    "question": "What is the most common cause of infection of the tonsils and adenoids?",
    "answer": "Adenovirus is the most common cause of infection of the tonsils and adenoids.",
    "keywords": [
      "medical",
      "flashcard",
      "cause",
      "infection",
      "tonsils",
      "adenoids"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:2015",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Infectious Diseases",
    "topic": "What type of infection of the eye is commonly caused by adenovirus",
    "question": "What type of infection of the eye is commonly caused by adenovirus?",
    "answer": "Adenovirus commonly causes viral conjunctivitis of the eye.",
    "keywords": [
      "medical",
      "flashcard",
      "type",
      "infection",
      "commonly",
      "caused",
      "adenovirus"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:2016",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Anatomy & Science",
    "topic": "What is the recommended first line agent for the acute treatment of supraventricular arrhythmia",
    "question": "What is the recommended first line agent for the acute treatment of supraventricular arrhythmias?",
    "answer": "Adenosine is the first line agent for acute treatment of supraventricular arrhythmias.",
    "keywords": [
      "medical",
      "flashcard",
      "recommended",
      "first",
      "line",
      "agent",
      "acute",
      "treatment",
      "supraventricular",
      "arrhythmias"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:2017",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Anatomy & Science",
    "topic": "What type of arrhythmias is adenosine recommended as a first line agent for acute treatment",
    "question": "What type of arrhythmias is adenosine recommended as a first line agent for acute treatment?",
    "answer": "Adenosine is a first line agent for acute treatment of supraventricular arrhythmias.",
    "keywords": [
      "medical",
      "flashcard",
      "type",
      "arrhythmias",
      "adenosine",
      "recommended",
      "first",
      "line",
      "agent",
      "acute"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:2018",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Respiratory",
    "topic": "What lung condition is associated with hypertrophic osteoarthropathy (clubbing)",
    "question": "What lung condition is associated with hypertrophic osteoarthropathy (clubbing)?",
    "answer": "Adenocarcinoma of the lung is associated with hypertrophic osteoarthropathy (clubbing).",
    "keywords": [
      "medical",
      "flashcard",
      "lung",
      "condition",
      "associated",
      "hypertrophic",
      "osteoarthropathy",
      "clubbing"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:2019",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Anatomy & Science",
    "topic": "What type of cancer of the bladder usually arises from an urachal remnant",
    "question": "What type of cancer of the bladder usually arises from an urachal remnant?",
    "answer": "Adenocarcinoma is a cancer of the bladder that usually arises from an urachal remnant.",
    "keywords": [
      "medical",
      "flashcard",
      "type",
      "cancer",
      "bladder",
      "usually",
      "arises",
      "urachal",
      "remnant"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:2020",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Respiratory",
    "topic": "What type of lung condition presents similarly to pneumonia on CXR with hazy infiltrates and co",
    "question": "What type of lung condition presents similarly to pneumonia on CXR with hazy infiltrates and consolidation?",
    "answer": "Adenocarcinoma in situ of the lung presents similarly to pneumonia on CXR with hazy infiltrates and consolidation.",
    "keywords": [
      "medical",
      "flashcard",
      "type",
      "lung",
      "condition",
      "presents",
      "similarly",
      "pneumonia",
      "hazy",
      "infiltrates"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:2021",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Respiratory",
    "topic": "What type of cancer is characterized histologically by columnar cells containing mucus that gro",
    "question": "What type of cancer is characterized histologically by columnar cells containing mucus that grow along pre-existing bronchioles and alveoli?",
    "answer": "Adenocarcinoma in situ is characterized histologically by columnar cells containing mucus that grow along pre-existing bronchioles and alveoli.",
    "keywords": [
      "medical",
      "flashcard",
      "type",
      "cancer",
      "characterized",
      "histologically",
      "columnar",
      "cells",
      "containing",
      "mucus"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:2022",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Anatomy & Science",
    "topic": "What subtype of adenocarcinoma typically arises from club (Clara) cells",
    "question": "What subtype of adenocarcinoma typically arises from club (Clara) cells?",
    "answer": "Adenocarcinoma in situ is a subtype of adenocarcinoma that typically arises from club (Clara) cells.",
    "keywords": [
      "medical",
      "flashcard",
      "subtype",
      "adenocarcinoma",
      "typically",
      "arises",
      "club",
      "clara",
      "cells"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:2023",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Endocrinology",
    "topic": "What disease is most commonly caused by autoimmune destruction of all three zones of the adrena",
    "question": "What disease is most commonly caused by autoimmune destruction of all three zones of the adrenal cortex, leading to acute adrenal crisis?",
    "answer": "Addison disease is most commonly caused by autoimmune destruction of all three zones of the adrenal cortex, which causes acute adrenal crisis.",
    "keywords": [
      "medical",
      "flashcard",
      "disease",
      "commonly",
      "caused",
      "autoimmune",
      "destruction",
      "three",
      "zones",
      "adrenal"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:2024",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Anatomy & Science",
    "topic": "What type of transplant rejection can be prevented or reversed with immunosuppressants",
    "question": "What type of transplant rejection can be prevented or reversed with immunosuppressants?",
    "answer": "Acute transplant rejection can be prevented or reversed with immunosuppressants.",
    "keywords": [
      "medical",
      "flashcard",
      "type",
      "transplant",
      "rejection",
      "prevented",
      "reversed",
      "immunosuppressants"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:2025",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Anatomy & Science",
    "topic": "What type of mesenteric ischemia may occur due to a thrombotic or embolic occlusion of the supe",
    "question": "What type of mesenteric ischemia may occur due to a thrombotic or embolic occlusion of the superior mesenteric artery?",
    "answer": "Acute mesenteric ischemia may occur due to a thrombotic or embolic occlusion of the superior mesenteric artery.",
    "keywords": [
      "medical",
      "flashcard",
      "type",
      "mesenteric",
      "ischemia",
      "occur",
      "thrombotic",
      "embolic",
      "occlusion",
      "superior"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:2026",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Anatomy & Science",
    "topic": "What type of mesenteric ischemia may occur due to a thrombosis of the mesenteric vein",
    "question": "What type of mesenteric ischemia may occur due to a thrombosis of the mesenteric vein?",
    "answer": "Acute mesenteric ischemia may occur due to a thrombosis of the mesenteric vein.",
    "keywords": [
      "medical",
      "flashcard",
      "type",
      "mesenteric",
      "ischemia",
      "occur",
      "thrombosis",
      "vein"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:2027",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Musculoskeletal & Dermatology",
    "topic": "Among whom is acute gastritis especially common, along with patients taking daily NSAIDs (e.g. ",
    "question": "Among whom is acute gastritis especially common, along with patients taking daily NSAIDs (e.g. rheumatoid arthritis patients)?",
    "answer": "Acute gastritis is especially common among alcoholics and patients taking daily NSAIDs (e.g. rheumatoid arthritis patients).",
    "keywords": [
      "medical",
      "flashcard",
      "among",
      "whom",
      "acute",
      "gastritis",
      "especially",
      "along",
      "patients",
      "taking"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:2028",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Anatomy & Science",
    "topic": "What is the most common cause of acute bacterial endocarditis",
    "question": "What is the most common cause of acute bacterial endocarditis?",
    "answer": "The most common cause of acute bacterial endocarditis is Staphylococcus aureus.",
    "keywords": [
      "medical",
      "flashcard",
      "cause",
      "acute",
      "bacterial",
      "endocarditis"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:2029",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Anatomy & Science",
    "topic": "What type of casts in the urine are associated with acute tubular necrosis",
    "question": "What type of casts in the urine are associated with acute tubular necrosis?",
    "answer": "Granular \"muddy brown\" casts in the urine are associated with acute tubular necrosis.",
    "keywords": [
      "medical",
      "flashcard",
      "type",
      "casts",
      "urine",
      "associated",
      "acute",
      "tubular",
      "necrosis"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:2030",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Anatomy & Science",
    "topic": "What disorder is characterized by symptoms of PTSD that last between 3 days and 1 month",
    "question": "What disorder is characterized by symptoms of PTSD that last between 3 days and 1 month?",
    "answer": "Acute stress disorder is characterized by symptoms of PTSD that last between 3 days and 1 month.",
    "keywords": [
      "medical",
      "flashcard",
      "disorder",
      "characterized",
      "symptoms",
      "ptsd",
      "last",
      "days",
      "month"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:2031",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Musculoskeletal & Dermatology",
    "topic": "What is acute lymphoblastic lymphoma defined as in terms of neoplastic proliferation of blasts ",
    "question": "What is acute lymphoblastic lymphoma defined as in terms of neoplastic proliferation of blasts in the bone marrow and lymphoid mass?",
    "answer": "Acute lymphoblastic lymphoma is defined as a neoplastic proliferation of blasts < 25% in the bone marrow + lymphoid mass.",
    "keywords": [
      "medical",
      "flashcard",
      "acute",
      "lymphoblastic",
      "lymphoma",
      "defined",
      "terms",
      "neoplastic",
      "proliferation",
      "blasts"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:2032",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Anatomy & Science",
    "topic": "What causes acute intermittent porphyria",
    "question": "What causes acute intermittent porphyria?",
    "answer": "Acute intermittent porphyria is caused by deficiency of the enzyme porphobilinogen deaminase.",
    "keywords": [
      "medical",
      "flashcard",
      "acute",
      "intermittent",
      "porphyria"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:2033",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Dental, Eye & Skin Care",
    "topic": "What is acute closed-angle glaucoma characterized by in terms of sudden vision loss and visual ",
    "question": "What is acute closed-angle glaucoma characterized by in terms of sudden vision loss and visual symptoms?",
    "answer": "Acute closed-angle glaucoma is characterized by sudden vision loss with halos around lights.",
    "keywords": [
      "medical",
      "flashcard",
      "acute",
      "closed-angle",
      "glaucoma",
      "characterized",
      "terms",
      "sudden",
      "vision",
      "loss"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:flashcards:2034",
    "hfDataset": "medalpaca/medical_meadow_medical_flashcards",
    "category": "Infectious Diseases",
    "topic": "What are the symptoms of acute appendicitis and what is the recommended course of action",
    "question": "What are the symptoms of acute appendicitis and what is the recommended course of action?",
    "answer": "Acute appendicitis may precipitate bacterial overgrowth/invasion causing leukocytosis with fever, nausea/vomiting and warrants immediate surgery.",
    "keywords": [
      "medical",
      "flashcard",
      "symptoms",
      "acute",
      "appendicitis",
      "recommended",
      "course",
      "action"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:wikidoc:0",
    "hfDataset": "medalpaca/medical_meadow_wikidoc",
    "category": "Anatomy & Science",
    "topic": "the lung's squamous cell carcinoma",
    "question": "Can you provide an overview of the lung's squamous cell carcinoma?",
    "answer": "Squamous cell carcinoma of the lung may be classified according to the WHO histological classification system into 4 main types: papillary, clear cell, small cell, and basaloid.",
    "keywords": [
      "wikidoc",
      "clinical",
      "lung",
      "squamous",
      "cell",
      "carcinoma"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:wikidoc:1",
    "hfDataset": "medalpaca/medical_meadow_wikidoc",
    "category": "Anatomy & Science",
    "topic": "What does \"Clear: cell\" mean",
    "question": "What does \"Clear: cell\" mean?",
    "answer": "Clear cell tumors are part of the surface epithelial-stromal tumor group of Ovarian cancers, accounting for 6% of these neoplastic cases. Clear cell tumors are also associated with the pancreas and salivary glands. Benign and borderline variants of this neoplasm are rare, and most cases are malignant. Typically, they are cystic neoplasms with polypoid masses that protrude into the cyst. On microscopic pathological examination, they are composed of cells with clear cytoplasm (that contains glycogen) and hob nail cells (from which the glycogen has been secreted). The pattern ",
    "keywords": [
      "wikidoc",
      "clinical",
      "clear",
      "cell",
      "mean"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:wikidoc:2",
    "hfDataset": "medalpaca/medical_meadow_wikidoc",
    "category": "Anatomy & Science",
    "topic": "Can you provide me with information regarding statins",
    "question": "Can you provide me with information regarding statins?",
    "answer": "Two Japanese scientists commenced research into inhibitors of HMG-CoA reductase in 1971 reasoning that organisms might produce such products as the enzyme is important in some essential cell wall components. This work lead to the identification of the first clinically useful compound lovastatin(mevinolin) from a mould in the mid 1970's. This agent was first used in the more severe forms of hypercholesteraemia in the 1980s followed by landmark trials with simvastatin that showed the potential for cardio-prevention. Cerivastatin was withdrawn in 2001 because of a ten times hi",
    "keywords": [
      "wikidoc",
      "clinical",
      "information",
      "regarding",
      "statins"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:wikidoc:3",
    "hfDataset": "medalpaca/medical_meadow_wikidoc",
    "category": "Anatomy & Science",
    "topic": "What are the historical background and symptoms of Candida-induced vulvovaginitis",
    "question": "What are the historical background and symptoms of Candida-induced vulvovaginitis?",
    "answer": "Symptoms of vulvovaginitis caused by Candida species are indistinguishable and include the following: Pruritus is the most significant symptom Change in the amount and the color of vaginal discharge: It is characterized by a thick, white \"cottage cheese-like\" vaginal discharge Pain on urination (dysuria) Pain on sexual intercourse (dyspareunia) Vulvovaginal soreness Symptoms aggravate a week before the menses",
    "keywords": [
      "wikidoc",
      "clinical",
      "historical",
      "background",
      "symptoms",
      "candida-induced",
      "vulvovaginitis"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:wikidoc:4",
    "hfDataset": "medalpaca/medical_meadow_wikidoc",
    "category": "Cardiovascular",
    "topic": "What does the \"Hypotension: Resident Survival Guide\" refer to",
    "question": "What does the \"Hypotension: Resident Survival Guide\" refer to?",
    "answer": "Hypotension is the term for low blood pressure (BP). A systolic BP measuring less than 90mmHg and/ or diastolic BP of less than 60mmHg is considered hypotension. A difference of 20 mmHg systolic BP and 10 mmHg diastolic BP is considered orthostatic hypotension (OH). Orthostatic hypotension is the most common type of hypotension, and neurogenic hypotension is demonstrated among 1/3rd of the individuals with OH. A decrease in blood pressure can be life-threatening in conditions such as anaphylaxis and addisonian crisis, and requires prompt treatment. It is important to access",
    "keywords": [
      "wikidoc",
      "clinical",
      "hypotension",
      "resident",
      "survival",
      "guide",
      "refer"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:wikidoc:5",
    "hfDataset": "medalpaca/medical_meadow_wikidoc",
    "category": "Anatomy & Science",
    "topic": "How prepared are hospitals for Ebola",
    "question": "How prepared are hospitals for Ebola?",
    "answer": "Acute healthcare facilities can serve one of three roles: frontline healthcare facilities, Ebola assessment hospitals, and Ebola treatment centers. To create a coordinated, networked approach, state and local health officials, in collaboration with hospital and healthcare facility executives, may designate healthcare facilities across the state to serve in one of three suggested roles outlined in this guidance document. Whereas a three-tiered approach is not obligatory, it strongly encouraged to identify Ebola assessment hospitals that can successfully manage PUIs until an ",
    "keywords": [
      "wikidoc",
      "clinical",
      "prepared",
      "hospitals",
      "ebola"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:wikidoc:6",
    "hfDataset": "medalpaca/medical_meadow_wikidoc",
    "category": "Anatomy & Science",
    "topic": "Can you provide a brief summary of Hashimoto's thyroiditis",
    "question": "Can you provide a brief summary of Hashimoto's thyroiditis?",
    "answer": "Hashimoto's thyroiditis must be differentiated from other causes of thyroiditis, such as De Quervain's thyroiditis, Riedel's thyroiditis, and suppurative thyroiditis. Hashimoto's thyroiditis must be differentiated from other causes of thyroiditis, such as De Quervain's thyroiditis, Riedel's thyroiditis, and suppurative thyroiditis. Hashimoto's thyroiditis must also be differentiated from other diseases which cause hypothyroidism. As Hashimoto's thyroiditis may cause transient thyrotoxic symptoms, the diseases causing thyrotoxicosis must also be considered in the differentia",
    "keywords": [
      "wikidoc",
      "clinical",
      "brief",
      "summary",
      "hashimoto",
      "thyroiditis"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:wikidoc:7",
    "hfDataset": "medalpaca/medical_meadow_wikidoc",
    "category": "Gastrointestinal",
    "topic": "the information regarding storage disease type II and glycogen",
    "question": "What is the information regarding storage disease type II and glycogen?",
    "answer": "The health care provider will perform a physical exam. There may be signs of: Delayed puberty Cardiomegaly Stunted growth or failure to grow Cardiomyopathy Muscle weakness Tests that may be done include: Genetic testing Liver function test Creatine kinase levels Lactate dehydrogenase levels Urinary glc4 Acid alpha-glucosidase in fibroblasts Testing reveals high levels of creatine kinase, liver enzymes, lactate dehydrogenase, urinary glc4 and decreased levels of acid alpha-glucosidase in fibroblasts.",
    "keywords": [
      "wikidoc",
      "clinical",
      "information",
      "regarding",
      "storage",
      "disease",
      "type",
      "glycogen"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:wikidoc:8",
    "hfDataset": "medalpaca/medical_meadow_wikidoc",
    "category": "Anatomy & Science",
    "topic": "the proper treatment for Lymphangioma",
    "question": "What is the proper treatment for Lymphangioma?",
    "answer": "The mainstay of therapy for lymphangioma is surgery. Treatment for lymphangioma involves the removal of the abnormal tissue; however complete removal may be impossible without removing other normal areas. Most patients need at least two procedures done for the removal process to be achieved.",
    "keywords": [
      "wikidoc",
      "clinical",
      "proper",
      "treatment",
      "lymphangioma"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:wikidoc:9",
    "hfDataset": "medalpaca/medical_meadow_wikidoc",
    "category": "Pharmacology",
    "topic": "the definition of community-acquired pneumonia",
    "question": "What is the definition of community-acquired pneumonia?",
    "answer": "Complications, including sepsis, respiratory failure, pleural effusion, and empyema, may occur despite appropriate antibiotic treatment. Complications are associated with bacterial pneumonia more frequently than they are with viral pneumonia. Most types of bacterial pneumonia can be cured within one to two weeks of appropriate medication. Viral pneumonia may last longer, and mycoplasmal pneumonia may take four to six weeks to resolve completely. The eventual outcome of an episode of pneumonia depends on how ill the person is when he or she is first diagnosed.",
    "keywords": [
      "wikidoc",
      "clinical",
      "definition",
      "community-acquired",
      "pneumonia"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:wikidoc:10",
    "hfDataset": "medalpaca/medical_meadow_wikidoc",
    "category": "Pharmacology",
    "topic": "typhoid fever and what are its symptoms, specifically those related to high temperature",
    "question": "What is typhoid fever and what are its symptoms, specifically those related to high temperature?",
    "answer": "Fluids and electrolytes may be given through a vein (intravenously). Appropriate antibiotics are given to kill the bacteria. There are increasing rates of antibiotic resistance throughout the world, so your health care provider will check current recommendations before choosing an antibiotic. Three commonly prescribed antibiotics are ampicillin, trimethoprim-sulfamethoxazole, and ciprofloxacin. Persons given antibiotics usually begin to feel better within 2 to 3 days, and deaths rarely occur. However, persons who do not get treatment may continue to have fever for weeks or ",
    "keywords": [
      "wikidoc",
      "clinical",
      "typhoid",
      "fever",
      "symptoms",
      "specifically",
      "those",
      "related",
      "high",
      "temperature"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:wikidoc:11",
    "hfDataset": "medalpaca/medical_meadow_wikidoc",
    "category": "Gastrointestinal",
    "topic": "the typical progression and course of Hepatitis E",
    "question": "What is the typical progression and course of Hepatitis E?",
    "answer": "Hepatitis E is self-limited in most immunocompetent patients. For these cases the prognosis is good. Immunocompromised patients, and those with end-stage liver disease are at higher risk of developing chronic hepatitis and other complications. This last group of patients has poor prognosis. The mortality rate of hospitalized patients with hepatitis E is 0.5 - 4%. In developing countries, mortality rate during epidemics is 0.2 - 4.0%. In these countries, mortality rate in pregnant women ranges from 10 - 25%, and is often due to fulminant hepatic failure, hemorrhage or eclamp",
    "keywords": [
      "wikidoc",
      "clinical",
      "typical",
      "progression",
      "course",
      "hepatitis"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:wikidoc:12",
    "hfDataset": "medalpaca/medical_meadow_wikidoc",
    "category": "Cardiovascular",
    "topic": "the connection or relationship between Zenker's diverticulum and electrocardiogram",
    "question": "What is the connection or relationship between Zenker's diverticulum and electrocardiogram?",
    "answer": "There are no ECG findings associated with ZD.",
    "keywords": [
      "wikidoc",
      "clinical",
      "connection",
      "relationship",
      "zenker",
      "diverticulum",
      "electrocardiogram"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:wikidoc:13",
    "hfDataset": "medalpaca/medical_meadow_wikidoc",
    "category": "Infectious Diseases",
    "topic": "the history of leiomyosarcoma and what are its symptoms",
    "question": "What is the history of leiomyosarcoma and what are its symptoms?",
    "answer": "The majority of patients with leiomyosarcoma remain asymptomatic for decades. General symptoms associated with cancer may occur including fatigue, fever, weight loss, nausea and vomiting, vaginal bleeding, vaginal discharge, feeling of pressure in abdomen or pelvic, painless growing lump in abdomen or pelvic cavity.",
    "keywords": [
      "wikidoc",
      "clinical",
      "history",
      "leiomyosarcoma",
      "symptoms"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:wikidoc:14",
    "hfDataset": "medalpaca/medical_meadow_wikidoc",
    "category": "Gastrointestinal",
    "topic": "What diagnostic tests are required for an individual with liver disease who is struggling with ",
    "question": "What diagnostic tests are required for an individual with liver disease who is struggling with alcoholism?",
    "answer": "Liver biopsy is used to confirm the diagnosis when alcoholic hepatitis is suspected, and to help in guiding medical treatment. Microscopic findings on biopsy that indicate alcoholic hepatitis are: Polymorphonuclear infiltration of cells, hepatic necrosis, ballooning hepatocytes, Mallory bodies within cells, and perivenular and perisinusoidal fibrosis.",
    "keywords": [
      "wikidoc",
      "clinical",
      "diagnostic",
      "tests",
      "required",
      "individual",
      "liver",
      "disease",
      "struggling",
      "alcoholism"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:wikidoc:15",
    "hfDataset": "medalpaca/medical_meadow_wikidoc",
    "category": "Anatomy & Science",
    "topic": "Are echocardiography or ultrasound used to detect pericarditis in cases of malignancy",
    "question": "Are echocardiography or ultrasound used to detect pericarditis in cases of malignancy?",
    "answer": "Echocardiography facilitates the visualization of the the fluid accumulating within the pericardial cavity. Pericardial or myocardial tumors, if present, can also be noted. The echocardiogram below demonstrates pericardial effusion and a myocardial tumor. {{#ev:youtube|sGTttwrx2xw}}",
    "keywords": [
      "wikidoc",
      "clinical",
      "echocardiography",
      "ultrasound",
      "used",
      "detect",
      "pericarditis",
      "cases",
      "malignancy"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:wikidoc:16",
    "hfDataset": "medalpaca/medical_meadow_wikidoc",
    "category": "Pharmacology",
    "topic": "What are the roles of echocardiography and ultrasound in the diagnosis of Endocarditis",
    "question": "What are the roles of echocardiography and ultrasound in the diagnosis of Endocarditis?",
    "answer": "Various radionuclide scans using, for example, gallium Ga 67–tagged white cells and indium in 111–tagged white cells, have proven to be of little use in diagnosing IE. Radionuclide scans of the spleen are useful to help rule out a splenic abscess, which is a cause of bacteremia that is refractory to antibiotic therapy.",
    "keywords": [
      "wikidoc",
      "clinical",
      "roles",
      "echocardiography",
      "ultrasound",
      "diagnosis",
      "endocarditis"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:wikidoc:17",
    "hfDataset": "medalpaca/medical_meadow_wikidoc",
    "category": "Cardiovascular",
    "topic": "secondary prevention for bacterial pneumonia",
    "question": "What is secondary prevention for bacterial pneumonia?",
    "answer": "Secondary prevention occurs once the disease has occurred and aims to prevent progression and complication development. Protective measures include controlling the tidal volume, plateau pressure, PEEP, and FiO2. Measures taken to reduce the risk of aspiration such as elevation of the head end of bed and maintaining oral hygiene also help preventing aspiration pneumonia. Common complications that can develop due to bacterial pneumonia include acute respiratory distress, pleural effusion, heart failure due to pneumonia, sepsis, and septic shock.",
    "keywords": [
      "wikidoc",
      "clinical",
      "secondary",
      "prevention",
      "bacterial",
      "pneumonia"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:wikidoc:18",
    "hfDataset": "medalpaca/medical_meadow_wikidoc",
    "category": "Anatomy & Science",
    "topic": "the physiological basis or mechanism behind Ebstein's anomaly affecting the tricuspid valve",
    "question": "What is the physiological basis or mechanism behind Ebstein's anomaly affecting the tricuspid valve?",
    "answer": "Till now the genetic basis for this condition is largely unknown or very little is known about this. Mutations in MYH7, which a sarcomere gene encoding the cardiac beta -myosin heavy chain have been linked in the occurence of familial Ebstein anomaly. It is formulated that embryonic cell migration may be impaired by these MYH7 mutations. Cardiac transcription factors NK2 homeobox 5 (NKX2-5) and GATA binding protein 4 (GATA4) mutations have also been described in some cases.",
    "keywords": [
      "wikidoc",
      "clinical",
      "physiological",
      "basis",
      "mechanism",
      "behind",
      "ebstein",
      "anomaly",
      "affecting",
      "tricuspid"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:wikidoc:19",
    "hfDataset": "medalpaca/medical_meadow_wikidoc",
    "category": "Cardiovascular",
    "topic": "Could you please explain what fractional flow reserve means",
    "question": "Could you please explain what fractional flow reserve means?",
    "answer": "Ensure that there is no pressure gradient between the pressure wire (placed at the tip of the guide) and the guiding catheter. The pressures should be equalized at the onset. The two pressures should be compared and noted before inducing coronary hyperemia. Use a standard wire first to cross difficult lesions. The pressure wire may not be the most suitable in complex lesions. Pressure wire may track under a plaque and cause a dissection. Repeated attempts in trying to negotiate tortuous anatomy may cause trauma to intact endothelium and promote thrombosis and dissection.",
    "keywords": [
      "wikidoc",
      "clinical",
      "could",
      "please",
      "fractional",
      "flow",
      "reserve",
      "means"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:wikidoc:20",
    "hfDataset": "medalpaca/medical_meadow_wikidoc",
    "category": "Gastrointestinal",
    "topic": "Could you provide me with the text that needs to be rephrased",
    "question": "Could you provide me with the text that needs to be rephrased?",
    "answer": "According to the American Joint Committee on Cancer, there are 4 stages of stomach cancer based on the tumor spread. Staging can be done via EUS, CT, MRI or laparoscopy, which has the advantage of directly visualizing liver, peritoneum and local lymph nodes.",
    "keywords": [
      "wikidoc",
      "clinical",
      "could",
      "text",
      "needs",
      "rephrased"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:wikidoc:21",
    "hfDataset": "medalpaca/medical_meadow_wikidoc",
    "category": "Anatomy & Science",
    "topic": "the role or importance of protein C",
    "question": "What is the role or importance of protein C?",
    "answer": "Protein C's anticoagulant role in the human body was first noted by Seegers et al. in 1960, who gave protein C its original name, autoprothrombin II-a. : 6822 Protein C was first isolated by Johan Stenflo from bovine plasma in 1976, and Stenflo determined it to be a vitamin K-dependent protein. He named it protein C because it was the third protein (\"peak C\") that eluted from a DEAE-Sepharose ion-exchange chromotograph. Seegers was, at the time, searching for vitamin K-dependent coagulation factors undetected by clotting assays, which measure global clotting function. Soon ",
    "keywords": [
      "wikidoc",
      "clinical",
      "importance",
      "protein"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:wikidoc:22",
    "hfDataset": "medalpaca/medical_meadow_wikidoc",
    "category": "Anatomy & Science",
    "topic": "Can surgery be considered as a treatment option for Hemoptysis",
    "question": "Can surgery be considered as a treatment option for Hemoptysis?",
    "answer": "Interventional techniques are used to stop bleeding which include: Bronchial arterial embolization which is: Considered as a first line therapy for both new and recurrent hemoptysis Less invasive and reliable procedure Operator-dependent technique Excellent outcome with immediate control of bleeding reaching 80-94% {{#ev:youtube|kLO6UXaVb9w}} {{#ev:youtube|zJ85gIjGOzY}} Other bronchoscopic strategies that are used to stop bleeding in a patient with hemoptysis include: Cold saline lavage Topical vasoconstrictor agents Balloon tamponade Endobronchial stent placement Endobronc",
    "keywords": [
      "wikidoc",
      "clinical",
      "surgery",
      "considered",
      "treatment",
      "option",
      "hemoptysis"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:wikidoc:23",
    "hfDataset": "medalpaca/medical_meadow_wikidoc",
    "category": "Anatomy & Science",
    "topic": "What information is available for individuals with allergies regarding conjunctivitis",
    "question": "What information is available for individuals with allergies regarding conjunctivitis?",
    "answer": "There are no serious complications, although discomfort is common",
    "keywords": [
      "wikidoc",
      "clinical",
      "information",
      "available",
      "individuals",
      "allergies",
      "regarding",
      "conjunctivitis"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:wikidoc:24",
    "hfDataset": "medalpaca/medical_meadow_wikidoc",
    "category": "Maternal & Reproductive",
    "topic": "Could you please provide me with the context in which you want me to rephrase this? Who is the ",
    "question": "Could you please provide me with the context in which you want me to rephrase this? Who is the intended audience?",
    "answer": "Compliance with avoidance is important. The key to avoidance is proper evaluation and detection of causative allergen. Wear appropriate clothing to protect against irritants at home and in a work environment. Surgery is the mainstay of therapy for adenomyosis . Hysterectomy with preservation of the ovaries is the most common approach to the treatment of adenomyosis, and it is done via abdominal, transvaginal, laparoscopic approach, or robotic surgery. . Unlike Leiomyoma, there is no plane of cleavage to excise adenomyomas and preserve the uterus. Uterus sparing resection is",
    "keywords": [
      "wikidoc",
      "clinical",
      "could",
      "please",
      "context",
      "want",
      "rephrase",
      "intended",
      "audience"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:wikidoc:25",
    "hfDataset": "medalpaca/medical_meadow_wikidoc",
    "category": "Infectious Diseases",
    "topic": "the natural progression, complications, and prognosis of neoplastic meningitis",
    "question": "What is the natural progression, complications, and prognosis of neoplastic meningitis?",
    "answer": "Complications of neoplastic meningitis include: Hydrocephalus Encephalopathy Subdural empyema​ Epidural empyema Cerebritis Cerebral abscess Stroke Ventriculitis Dural sinus thrombosis",
    "keywords": [
      "wikidoc",
      "clinical",
      "natural",
      "progression",
      "complications",
      "prognosis",
      "neoplastic",
      "meningitis"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:wikidoc:26",
    "hfDataset": "medalpaca/medical_meadow_wikidoc",
    "category": "Pharmacology",
    "topic": "What information is accessible regarding Carvedilol",
    "question": "What information is accessible regarding Carvedilol?",
    "answer": "Keep all appointments with your doctor and the laboratory. Your doctor may order certain laboratory tests to check your body's response to carvedilol. Do not let anyone else take your medication. Ask your pharmacist any questions you have about refilling your prescription.",
    "keywords": [
      "wikidoc",
      "clinical",
      "information",
      "accessible",
      "regarding",
      "carvedilol"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:wikidoc:27",
    "hfDataset": "medalpaca/medical_meadow_wikidoc",
    "category": "Anatomy & Science",
    "topic": "typhus",
    "question": "Can you provide an overview of typhus?",
    "answer": "Treatments for most rickettsial illnesses are similar and include administration of appropriate antibiotics (e.g., tetracyclines, chloramphenicol, azithromycin, fluoroquinolones, and rifampin) and supportive care. Treatment should usually be given empirically prior to disease confirmation, and the particular antimicrobial agent and the length of treatment are dependent upon the disease and the host. Surgical intervention is not recommended for the management of typhus. No licensed vaccines for prevention of rickettsial infections are commercially available in the United Sta",
    "keywords": [
      "wikidoc",
      "clinical",
      "typhus"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:wikidoc:28",
    "hfDataset": "medalpaca/medical_meadow_wikidoc",
    "category": "Anatomy & Science",
    "topic": "What other diagnostic tests are conducted for lymphangitis",
    "question": "What other diagnostic tests are conducted for lymphangitis?",
    "answer": "In some rare cases, lymphangiography and lymphscintigraphy can be used to study the anatomical abnoramalities of the lymphantic system.",
    "keywords": [
      "wikidoc",
      "clinical",
      "other",
      "diagnostic",
      "tests",
      "conducted",
      "lymphangitis"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:wikidoc:29",
    "hfDataset": "medalpaca/medical_meadow_wikidoc",
    "category": "Anatomy & Science",
    "topic": "the underlying physiological mechanism of penile carcinoma",
    "question": "What is the underlying physiological mechanism of penile carcinoma?",
    "answer": "HPV-related Penile Carcinoma Basaloid SCC Occurs most frequently the glans or the foreskin Flat ulcerated masses, which are deeply invasive and sometimes necrotic Metastasis is seen in about 50% of cases; lymph nodes most common Closely packed small basophilic cells; mitosis is frequent with central keratinization “Starry sky” like features; displays close features to neuroendocrine tumors p16 positive Hyalinization of the stroma is frequent Local recurrence is high; mortality is high, depends on the extension at time of treatment Papillary basaloid carcinoma Rare and affec",
    "keywords": [
      "wikidoc",
      "clinical",
      "underlying",
      "physiological",
      "mechanism",
      "penile",
      "carcinoma"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:wikidoc:30",
    "hfDataset": "medalpaca/medical_meadow_wikidoc",
    "category": "Pediatrics",
    "topic": "Tay-Sachs disease and what information is currently available regarding it",
    "question": "What is Tay-Sachs disease and what information is currently available regarding it?",
    "answer": "Mate selection Preimplantation genetic diagnosis. By retrieving the mother's eggs for in vitro fertilization and conceiving a child outside the womb, it is possible to test the embryo prior to implantation. Prenatal diagnosis and selective abortion.",
    "keywords": [
      "wikidoc",
      "clinical",
      "tay-sachs",
      "disease",
      "information",
      "currently",
      "available",
      "regarding"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:wikidoc:31",
    "hfDataset": "medalpaca/medical_meadow_wikidoc",
    "category": "Laboratory Diagnostics",
    "topic": "Can you provide information on the epidemiology and demographics of chancroid",
    "question": "Can you provide information on the epidemiology and demographics of chancroid?",
    "answer": "UNAIDS and the World Health Organization estimate the global incidence of chancroid to be approximately 6 million cases per year. A true incidence is difficult to determine due to lack of readily available diagnostic testing. H. ducreyi is difficult to culture so chancroid may be under-diagnosed. Since 1987, reported cases of chancroid declined steadily until 2001. Since then, the number of cases reported has fluctuated, but still appearing to decline overall. Chancroid may develop in individuals of any age but is typically found in sexually active individuals with a mean p",
    "keywords": [
      "wikidoc",
      "clinical",
      "information",
      "epidemiology",
      "demographics",
      "chancroid"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:wikidoc:32",
    "hfDataset": "medalpaca/medical_meadow_wikidoc",
    "category": "Pediatrics",
    "topic": "\"What is childhood disintegrative disorder, and what information is associated with it?\"",
    "question": "\"What is childhood disintegrative disorder, and what information is associated with it?\"",
    "answer": "The health care provider will determine whether the child has this disorder, or a similar condition such as childhood schizophrenia or pervasive developmental disorder (autism). The most important sign of childhood disintegrative disorder is the loss of developmental milestones. Generally, the diagnosis is made if the child has lost function in at least two areas of development.",
    "keywords": [
      "wikidoc",
      "clinical",
      "childhood",
      "disintegrative",
      "disorder",
      "information",
      "associated"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:wikidoc:33",
    "hfDataset": "medalpaca/medical_meadow_wikidoc",
    "category": "Cardiovascular",
    "topic": "the main coronary artery on the left",
    "question": "What is the main coronary artery on the left?",
    "answer": "A bad vagal reaction in a freshly implanted stent or in a patient awaiting PCI who has a significant LM lesion can be very hazardous (risk of thrombosis, or a downward spiral of poor perfusion leading to subendocardial ischemia leading to poorer LV function, leading to poorer forward output). Some operators will preemptively administer an ampule of atropine prior to the sheath pull or will have a low threshold to administer a full ampule of atropine.",
    "keywords": [
      "wikidoc",
      "clinical",
      "main",
      "coronary",
      "artery",
      "left"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:wikidoc:34",
    "hfDataset": "medalpaca/medical_meadow_wikidoc",
    "category": "Cardiovascular",
    "topic": "the explanation for the increased risk of Proarrhythmia",
    "question": "What is the explanation for the increased risk of Proarrhythmia?",
    "answer": "Presence of structural heart disease, especially LV systolic dysfunction. Class IC agents. Increased age. Females.",
    "keywords": [
      "wikidoc",
      "clinical",
      "explanation",
      "increased",
      "risk",
      "proarrhythmia"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:wikidoc:800",
    "hfDataset": "medalpaca/medical_meadow_wikidoc",
    "category": "Anatomy & Science",
    "topic": "What does carotid stenting mean",
    "question": "What does carotid stenting mean?",
    "answer": "Informed consent obtained and local anaesthetic administered Preparation of both groins with antiseptic and draped Puncture into femoral artery and access through short sheath Guidewire passed through aorta and into arch Arch aortogram obtained if not previously performed to confirm suitability to continue Carotid and cerebral angiogram performed Long access sheath placed after cannulation of common carotid artery (CCA) Guidewire passed through area of carotid narrowing Placement of embolic protection device above the area of narrowing Angioplasty of carotid narrowing, but ",
    "keywords": [
      "wikidoc",
      "clinical",
      "carotid",
      "stenting",
      "mean"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:wikidoc:801",
    "hfDataset": "medalpaca/medical_meadow_wikidoc",
    "category": "Cardiovascular",
    "topic": "Could you provide me with the current text that needs to be rephrased",
    "question": "Could you provide me with the current text that needs to be rephrased?",
    "answer": "Pericardial changes are the most common cardiac complications of radiation therapy . Incidence of radiation-induced pericarditis has significantly decreased with the use of lower doses and newer radiotherapy techniques . In a study, incidence decreased from 20% to 2.5% with the changes in methods of RT administration In a study among pediatric population with various cancers, radiation therapy with ≥15 GY increased the risk of developing pericarditis by two to six times",
    "keywords": [
      "wikidoc",
      "clinical",
      "could",
      "current",
      "text",
      "needs",
      "rephrased"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:wikidoc:802",
    "hfDataset": "medalpaca/medical_meadow_wikidoc",
    "category": "Anatomy & Science",
    "topic": "surgery for Paget's disease of the breast",
    "question": "What is surgery for Paget's disease of the breast?",
    "answer": "Surgery is the mainstay treatment for Paget's disease of the breast.The indication for surgery depends on: Presence of palpable breast mass. Stage, clinical, radiological and histopathological features of the underlying breast cancer. Metastatic involvement of lymph nodes. Presence of Invasive breast cancer is and indication for axillary lymph node dissection. Mastectomy is considered as the standard therapy for Paget's disease of the breast. However, breast-conserving surgery that includes removal of the nipple areola complex and lumpectomy, followed by whole- breast or mo",
    "keywords": [
      "wikidoc",
      "clinical",
      "surgery",
      "paget",
      "disease",
      "breast"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:wikidoc:803",
    "hfDataset": "medalpaca/medical_meadow_wikidoc",
    "category": "Anatomy & Science",
    "topic": "the importance of DNA in humans",
    "question": "What is the importance of DNA in humans?",
    "answer": "The \"calibration of radiocarbon dates at approximately 2500-2450 BP 2500-2450 b2k is problematic due to a \"plateau\" (known as the \"Hallstatt-plateau\") in the calibration curve ... A decrease in solar activity caused an increase in production of 14 C, and thus a sharp rise in Δ 14 C, beginning at approximately 850 cal (calendar years) BC ... Between approximately 760 and 420 cal BC (corresponding to 2500-2425 BP 2500-2425 b2k), the concentration of 14 C returned to \"normal\" values.\"",
    "keywords": [
      "wikidoc",
      "clinical",
      "importance",
      "humans"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:wikidoc:804",
    "hfDataset": "medalpaca/medical_meadow_wikidoc",
    "category": "Anatomy & Science",
    "topic": "What are the laboratory results for Polyarteritis nodosa",
    "question": "What are the laboratory results for Polyarteritis nodosa?",
    "answer": "There are no specific lab tests for diagnosing polyarteritis nodosa. Diagnosis is generally based upon the physical examination and a few laboratory studies that help to confirm the diagnosis. Laboratory findings helpful in the diagnosis of polyarteritis nodosa include CBC, ESR, C-reactive protein, p-ANCA, Hepatitis B surface antigen and hepatitic C serologies, elevated levels of liver enzymes, elevated creatinine level and hypergammaglobulinemia.",
    "keywords": [
      "wikidoc",
      "clinical",
      "laboratory",
      "results",
      "polyarteritis",
      "nodosa"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:wikidoc:805",
    "hfDataset": "medalpaca/medical_meadow_wikidoc",
    "category": "Anatomy & Science",
    "topic": "What does the Cardiology Board Review cover on cardiomyopathy",
    "question": "What does the Cardiology Board Review cover on cardiomyopathy?",
    "answer": "Diastolic dysfun in 100% 70% have dynamic obstruction Suendo ischemia MR proportion to gradient Gradient reduces forward CO Sx vary from day to day due to graient, Na intake, temperature. AS sx are constant with constant graient Mitarl vale like your hand hanging out a car and gets pulled back MR anteriorly directed means there may be a primary problemw ith the mitral voalve Sx with reduced pre load and increased contractily",
    "keywords": [
      "wikidoc",
      "clinical",
      "cardiology",
      "board",
      "review",
      "cover",
      "cardiomyopathy"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:wikidoc:806",
    "hfDataset": "medalpaca/medical_meadow_wikidoc",
    "category": "Pediatrics",
    "topic": "What does the term acute bronchitis mean",
    "question": "What does the term acute bronchitis mean?",
    "answer": "Age, season of the year, and the immunization statusare the main determining risk factors for acquiring acute bronchitis.",
    "keywords": [
      "wikidoc",
      "clinical",
      "term",
      "acute",
      "bronchitis",
      "mean"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:wikidoc:807",
    "hfDataset": "medalpaca/medical_meadow_wikidoc",
    "category": "Dental, Eye & Skin Care",
    "topic": "Could you please provide the current wording of the sentence you would like me to rephrase",
    "question": "Could you please provide the current wording of the sentence you would like me to rephrase?",
    "answer": "In mucous membrane pemphigoid, the autoimmune reaction occurs in the skin specifically at the level of the basement membrane, the layer that holds the skin to the underlying tissue. When the condition is active, the basement membrane is dissolved by the antibodies produced, and areas of skin lift away at the base, causing hard blisters which scar if they burst. In other words, this is a desquamating/blistering disease in which the epithelium \"unzips\" from the underlying connective tissue, allowing fluid to gather that subsequently manifest as bullae, or blisters.",
    "keywords": [
      "wikidoc",
      "clinical",
      "could",
      "please",
      "current",
      "wording",
      "sentence",
      "would",
      "like",
      "rephrase"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:wikidoc:808",
    "hfDataset": "medalpaca/medical_meadow_wikidoc",
    "category": "Infectious Diseases",
    "topic": "What classification does Leptospirosis fall under",
    "question": "What classification does Leptospirosis fall under?",
    "answer": "More common but serious illness is uncommon Most of cases present either subclinical or of very mild severity. Few cases present with a febrile illness of sudden onset. Other symptoms include chills, headache (severe with retro-orbital pain and photophobia), myalgia, abdominal pain, conjunctival suffusion, and skin rash (transient and last < 24 hours) May progress to aseptic meningitis in ≤ 25% of patients and more common in younger age group than the patients with icteric leptospirosis. Mortality is very less when compared to icteric leptospirosis Rapidly progressive and s",
    "keywords": [
      "wikidoc",
      "clinical",
      "classification",
      "leptospirosis",
      "fall",
      "under"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:wikidoc:809",
    "hfDataset": "medalpaca/medical_meadow_wikidoc",
    "category": "Anatomy & Science",
    "topic": "What information is obtainable regarding bacterial vaginosis",
    "question": "What information is obtainable regarding bacterial vaginosis?",
    "answer": "Although BV will sometimes clear up without treatment, all women with symptoms of BV should be treated to avoid complications. Male partners generally do not need to be treated. However, BV may spread between female sex partners. Treatment is especially important for pregnant women. All pregnant women who have ever had a premature delivery or low birth weight baby should be considered for a BV examination, regardless of symptoms, and should be treated if they have BV. All pregnant women who have symptoms of BV should be checked and treated. Some physicians recommend that al",
    "keywords": [
      "wikidoc",
      "clinical",
      "information",
      "obtainable",
      "regarding",
      "bacterial",
      "vaginosis"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:wikidoc:810",
    "hfDataset": "medalpaca/medical_meadow_wikidoc",
    "category": "Pharmacology",
    "topic": "What type of information is available regarding miscarriage",
    "question": "What type of information is available regarding miscarriage?",
    "answer": "When a miscarriage occurs, the tissue passed from the vagina should be examined to determine if it was a normal placenta or a hydatidiform mole. It is also important to determine whether any pregnancy tissue remains in the uterus. If the pregnancy tissue does not naturally exit the body, the woman may be closely watched for up to 2 weeks. Surgery (D and C) or medication (such as misoprostol) may be needed to remove the remaining contents from the womb. After treatment, the woman usually resumes her normal menstrual cycle within 4 - 6 weeks. Any further vaginal bleeding shou",
    "keywords": [
      "wikidoc",
      "clinical",
      "type",
      "information",
      "available",
      "regarding",
      "miscarriage"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:wikidoc:811",
    "hfDataset": "medalpaca/medical_meadow_wikidoc",
    "category": "Mental Health & Neurology",
    "topic": "What medical therapy is utilized for treating malignant peripheral nerve sheath tumors",
    "question": "What medical therapy is utilized for treating malignant peripheral nerve sheath tumors?",
    "answer": "In the setting of localized disease, as is the case with all soft tissue sarcomas, complete surgical extirpation with clear margins is the treatment of choice.The predominant therapy for malignant peripheral nerve sheath tumor is surgical resection.In the setting of advanced or metastatic MPNST, outcomes are generally poor. Doxorubicin and ifosfamide are the most active agents in unselected soft tissue sarcomas, with a Response Evaluation Criteria in Solid Tumors (RECIST) response rate of approximately 25% for the combination. Adjunctive chemotherapy and radiation therapy m",
    "keywords": [
      "wikidoc",
      "clinical",
      "medical",
      "therapy",
      "utilized",
      "treating",
      "malignant",
      "peripheral",
      "nerve",
      "sheath"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:wikidoc:812",
    "hfDataset": "medalpaca/medical_meadow_wikidoc",
    "category": "Anatomy & Science",
    "topic": "the score for Rockall",
    "question": "What is the score for Rockall?",
    "answer": "Total score is calculated by simple addition. A score less than 3 carries good prognosis but total score more than 8 carries high risk of mortality .",
    "keywords": [
      "wikidoc",
      "clinical",
      "score",
      "rockall"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:wikidoc:813",
    "hfDataset": "medalpaca/medical_meadow_wikidoc",
    "category": "Anatomy & Science",
    "topic": "Can you explain the connection between polycythemia vera and ultrasound",
    "question": "Can you explain the connection between polycythemia vera and ultrasound?",
    "answer": "Abdominal and extremities ultrasound may be helpful in the diagnosis of polycythemia vera. Findings on an ultrasound suggestive of polycythemia vera include: Splenomegaly Hepatomegaly Ascites Deep vein thrombosis",
    "keywords": [
      "wikidoc",
      "clinical",
      "connection",
      "polycythemia",
      "vera",
      "ultrasound"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:wikidoc:814",
    "hfDataset": "medalpaca/medical_meadow_wikidoc",
    "category": "Endocrinology",
    "topic": "What does Secondary Amenorrhea mean",
    "question": "What does Secondary Amenorrhea mean?",
    "answer": "A physical exam and pelvic exam must be done to rule out pregnancy. A pregnancy test will be done. Blood tests may be done to check hormone levels, including: Estradiol levels Follicle stimulating hormone (FSH level) Luteinizing hormone (LH level) Prolactin level Serum hormone levels such as testosterone levels Thyroid stimulating hormone (TSH) Other tests that may be performed include: CT scan of the head Endometrial biopsy Genetic testing MRI of the head Ultrasound of the pelvis or hysterosonogram",
    "keywords": [
      "wikidoc",
      "clinical",
      "secondary",
      "amenorrhea",
      "mean"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:wikidoc:815",
    "hfDataset": "medalpaca/medical_meadow_wikidoc",
    "category": "Respiratory",
    "topic": "When diagnosing a lung abscess, what information does an MRI provide",
    "question": "When diagnosing a lung abscess, what information does an MRI provide?",
    "answer": "MRI lung is the least accepted modality in diagnosing lung abscess.",
    "keywords": [
      "wikidoc",
      "clinical",
      "diagnosing",
      "lung",
      "abscess",
      "information"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:wikidoc:816",
    "hfDataset": "medalpaca/medical_meadow_wikidoc",
    "category": "Anatomy & Science",
    "topic": "the mechanism by which ovarian cancer develops",
    "question": "What is the mechanism by which ovarian cancer develops?",
    "answer": "Shown below is a video of clear cell adenocarcinoma of the vagina. {{#ev:youtube|qO2w8VLf690}}",
    "keywords": [
      "wikidoc",
      "clinical",
      "mechanism",
      "ovarian",
      "cancer",
      "develops"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:wikidoc:817",
    "hfDataset": "medalpaca/medical_meadow_wikidoc",
    "category": "Anatomy & Science",
    "topic": "Could you please explain the meaning of the term \"cutaneous abscess\"",
    "question": "Could you please explain the meaning of the term \"cutaneous abscess\"?",
    "answer": "Alexander Ogston, a scottish surgeon first described the pyogenic abscess in the late 19th century.",
    "keywords": [
      "wikidoc",
      "clinical",
      "could",
      "please",
      "meaning",
      "term",
      "cutaneous",
      "abscess"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:wikidoc:818",
    "hfDataset": "medalpaca/medical_meadow_wikidoc",
    "category": "Anatomy & Science",
    "topic": "Can you provide information on the natural history, potential complications, and prognosis asso",
    "question": "Can you provide information on the natural history, potential complications, and prognosis associated with impetigo?",
    "answer": "The prognosis of non-bullous impetigo is very good.",
    "keywords": [
      "wikidoc",
      "clinical",
      "information",
      "natural",
      "history",
      "potential",
      "complications",
      "prognosis",
      "associated",
      "impetigo"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:wikidoc:819",
    "hfDataset": "medalpaca/medical_meadow_wikidoc",
    "category": "Mental Health & Neurology",
    "topic": "What does humeral shaft fracture mean",
    "question": "What does humeral shaft fracture mean?",
    "answer": "The injuries of the ball-and-socket shoulder joint considered as the Humeral shaft fracture. It is more common among the elderly population following a low energy trauma such as falling. Meanwhile, A few people experience the axillary nerve damage such as reduced sensation around the middle deltoid and/or axillary artery involvement.",
    "keywords": [
      "wikidoc",
      "clinical",
      "humeral",
      "shaft",
      "fracture",
      "mean"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:wikidoc:820",
    "hfDataset": "medalpaca/medical_meadow_wikidoc",
    "category": "Infectious Diseases",
    "topic": "What are the possible causes or conditions that can be mistaken for Marburg hemorrhagic fever",
    "question": "What are the possible causes or conditions that can be mistaken for Marburg hemorrhagic fever?",
    "answer": "Marburg hemorrhagic fever must be differentiated from other viral hemorrhagic fevers that may cause fever, abdominal pain,and bleeding such as Ebola, Crimean-Congo hemorrhagic fever (CCHF), Hantavirus Infection, Rift Valley fever, Lujo hemorrhagic fever and Lassa fever. SInce many of the signs and symptoms of marburg hemorrhagic fever are similar to those of other infectious diseases such as malaria or typhoid fever, leptospirosis, marburg hemorrhagic fever must also be differentiated from those infections. Virus Disease Incubation Period Symptoms Laboratory findings Prodro",
    "keywords": [
      "wikidoc",
      "clinical",
      "possible",
      "conditions",
      "mistaken",
      "marburg",
      "hemorrhagic",
      "fever"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:wikidoc:821",
    "hfDataset": "medalpaca/medical_meadow_wikidoc",
    "category": "Anatomy & Science",
    "topic": "the physiological explanation for a femoral hernia",
    "question": "What is the physiological explanation for a femoral hernia?",
    "answer": "Ehlers-Danlos syndrome Appendicitis Meckel's diverticulum Intestinal obstruction Intestinal volvulus Intussusception",
    "keywords": [
      "wikidoc",
      "clinical",
      "physiological",
      "explanation",
      "femoral",
      "hernia"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:wikidoc:822",
    "hfDataset": "medalpaca/medical_meadow_wikidoc",
    "category": "Anatomy & Science",
    "topic": "What does the physical examination for esthesioneuroblastoma entail",
    "question": "What does the physical examination for esthesioneuroblastoma entail?",
    "answer": "Common physical examination findings of esthesioneuroblastoma include a reddish-gray, polypoid mass located in the upper nasal fossa, epistaxis, nasal discharge, nasal pain, facial swelling, trismus, proptosis, diplopia, anosmia, serous otitis media, cervical lymphadenopathy, retropharyngeal lymphadenopathy, decreased visual acuity, extraocular movement paralysis, altered mental status, and frontal headaches.",
    "keywords": [
      "wikidoc",
      "clinical",
      "physical",
      "examination",
      "esthesioneuroblastoma",
      "entail"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:wikidoc:823",
    "hfDataset": "medalpaca/medical_meadow_wikidoc",
    "category": "Anatomy & Science",
    "topic": "a glucagonoma and what are the risk factors linked to it",
    "question": "What is a glucagonoma and what are the risk factors linked to it?",
    "answer": "The most common risk factor in the development of glucagonoma is a positive family history of multiple endocrine neoplasia type1 which is characterized by the presence of pituitary adenomas, islet cell tumors of the pancreas, and hyperparathyroidism.",
    "keywords": [
      "wikidoc",
      "clinical",
      "glucagonoma",
      "risk",
      "factors",
      "linked"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:wikidoc:824",
    "hfDataset": "medalpaca/medical_meadow_wikidoc",
    "category": "Nature & Ecology",
    "topic": "What are zoonoses and which infectious agents cause them? Can you give some examples",
    "question": "What are zoonoses and which infectious agents cause them? Can you give some examples?",
    "answer": "Zoonoses can be listed according to the infective agent: Parasites which includes protozoa, helminths, cestodes and trematodes Bacteria Viruses Fungi Prions",
    "keywords": [
      "wikidoc",
      "clinical",
      "zoonoses",
      "infectious",
      "agents",
      "cause",
      "them",
      "give",
      "some",
      "examples"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:wikidoc:825",
    "hfDataset": "medalpaca/medical_meadow_wikidoc",
    "category": "Anatomy & Science",
    "topic": "the DNA of a human being",
    "question": "What is the DNA of a human being?",
    "answer": "\"The genome of... the Denisovans that once interbred with us has been sequenced... About 100,000 recent changes in our genome have occurred after the split from the Denisovans.... DNA from fossils unearthed in Denisova Cave in southern Siberia in 2008 revealed a lineage unlike us and closely related to Neanderthals. The precise age of the Denisovan material remains uncertain — anywhere from 30,000 to 80,000 years of age.... The Denisovans lived in a vast range from Siberia to Southeast Asia. The Denisovans share more genes with people from Papua New Guinea than any other mo",
    "keywords": [
      "wikidoc",
      "clinical",
      "human",
      "being"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:wikidoc:826",
    "hfDataset": "medalpaca/medical_meadow_wikidoc",
    "category": "Anatomy & Science",
    "topic": "the explanation for delayed puberty in terms of its pathophysiology",
    "question": "What is the explanation for delayed puberty in terms of its pathophysiology?",
    "answer": "Delayed puberty is the result of disturbances in hypothalamus-pituitary-gonadal (HPG) axis. Genetics plays an important role in the development of delayed puberty. In case of constitutional delay of growth and puberty (CDGP), 50-75% of patients have a positive family history of delayed puberty. About 25 various genes, in 3 different group of Kallmann syndrome -related genes, hypothalamus - pituitary - gonadal (HPG) axis related genes, and obesity- related genes play roles in delayed puberty. On gross pathology, lack of testicular enlargement in boys or breast development in",
    "keywords": [
      "wikidoc",
      "clinical",
      "explanation",
      "delayed",
      "puberty",
      "terms",
      "pathophysiology"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:wikidoc:828",
    "hfDataset": "medalpaca/medical_meadow_wikidoc",
    "category": "Pharmacology",
    "topic": "Can you provide a summary of the Bourbon virus infection",
    "question": "Can you provide a summary of the Bourbon virus infection?",
    "answer": "There is no specific treatment, cure, or vaccine for Bourbon virus infection. Early diagnosis, hospitalization, and supportive therapy are fundamentals of treatment. Surgical intervention is not recommended for the management of Bourbon virus infection. There is no vaccine or drug to prevent Bourbon virus disease. Therefore, preventing bites from ticks and other insects is the best way to prevent infection. Secondary preventive measures for Bourbon virus infection are similar to primary prevention.",
    "keywords": [
      "wikidoc",
      "clinical",
      "summary",
      "bourbon",
      "virus",
      "infection"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:wikidoc:830",
    "hfDataset": "medalpaca/medical_meadow_wikidoc",
    "category": "Laboratory Diagnostics",
    "topic": "In cases of Amyloidosis, what information does an X-ray provide",
    "question": "In cases of Amyloidosis, what information does an X-ray provide?",
    "answer": "An x-ray may be helpful in the diagnosis of secondary amyloidosis. Findings suggestive of amyloid deposition may include nodular densities.",
    "keywords": [
      "wikidoc",
      "clinical",
      "cases",
      "amyloidosis",
      "information",
      "x-ray"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:wikidoc:831",
    "hfDataset": "medalpaca/medical_meadow_wikidoc",
    "category": "Cardiovascular",
    "topic": "the physical examination conducted to diagnose portal hypertension",
    "question": "What is the physical examination conducted to diagnose portal hypertension?",
    "answer": "Patients with portal hypertension are usually asymptomatic at early stages of the disease. Physical examination of patients with portal hypertension is usually remarkable for splenomegaly, caput medusae, and thrombocytopenia. The presence of jaundice on physical examination is highly suggestive of cirrhosis. Patients with portal hypertension usually appear ill and icteric. Low-grade fever High-grade fever in spontaneous bacterial peritonitis (SBP) Tachypnea in congestive heart failure (CHF) Bounding pulse Arterial hypotension Jaundice Spider angiomas Pallor in severe intern",
    "keywords": [
      "wikidoc",
      "clinical",
      "physical",
      "examination",
      "conducted",
      "diagnose",
      "portal",
      "hypertension"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:wikidoc:832",
    "hfDataset": "medalpaca/medical_meadow_wikidoc",
    "category": "Pharmacology",
    "topic": "the explanation for policosanol and the studies conducted on it",
    "question": "What is the explanation for policosanol and the studies conducted on it?",
    "answer": "Published studies have come to conflicting conclusions regarding the efficacy of policosanol in lowering LDL (i.e., \"bad cholesterol\") or raising HDL (i.e., \"good cholesterol\")., despite a number of studies funded by the Cuban government, which produces and markets the drug. Older independent clinical trials found no evidence of the efficacy of policosanol, while more recent studies have found effect.",
    "keywords": [
      "wikidoc",
      "clinical",
      "explanation",
      "policosanol",
      "studies",
      "conducted"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:wikidoc:833",
    "hfDataset": "medalpaca/medical_meadow_wikidoc",
    "category": "Gastrointestinal",
    "topic": "the guide for residents to survive constipation",
    "question": "What is the guide for residents to survive constipation?",
    "answer": "Constipation is a syndrome that is characterized by either difficulty in passing stool, infrequent bowel movements, hard stool, or a feeling of incomplete evacuation that occurs either in isolation or secondary to another underlying disorder.",
    "keywords": [
      "wikidoc",
      "clinical",
      "guide",
      "residents",
      "survive",
      "constipation"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:wikidoc:834",
    "hfDataset": "medalpaca/medical_meadow_wikidoc",
    "category": "Pharmacology",
    "topic": "What are the different possible diagnoses for hypercalcemia",
    "question": "What are the different possible diagnoses for hypercalcemia?",
    "answer": "Different causes of hypecalcemia should be differentiated from each other. Common causes of hypercalcemia to be differentiaetd include: Parathyroid related Hyperparathyroidism Primary hyperparathyroidism Secondary hyperparathyroidism Tertiary hyperparathyroidism Familial hypocalciuric hypercalcemia Non-parathyroid related Malignancy Humoral hypercalcemia of malignancy Osteolytic tumors Production of calcitriol by tumors Ectopic parathyroid hormone production Medication-induced Thiazide diuretics Lithium Nutritional Milk-alkali syndrome Vitamin D toxicity Granulomatous disea",
    "keywords": [
      "wikidoc",
      "clinical",
      "different",
      "possible",
      "diagnoses",
      "hypercalcemia"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:pubmedqa:0",
    "hfDataset": "qiaojin/PubMedQA",
    "category": "Nature & Ecology",
    "topic": "Do mitochondria play a role in remodelling lace plant leaves during programmed cell death",
    "question": "Do mitochondria play a role in remodelling lace plant leaves during programmed cell death?",
    "answer": "Evidence verdict (yes): Results depicted mitochondrial dynamics in vivo as PCD progresses within the lace plant, and highlight the correlation of this organelle with other organelles during developmental PCD. To the best of our knowledge, this is the first report of mitochondria and chloroplasts moving on transvacuolar strands to form a ring structure surrounding the nucleus during developmental PCD. Also, for the first time, we have shown the feasibility for the use of CsA in a whole plant system. Overall, our findings implicate the mitochondria as playing a critical and early role in development",
    "keywords": [
      "pubmed",
      "evidence",
      "yes",
      "mitochondria",
      "remodelling",
      "lace",
      "plant",
      "leaves",
      "programmed",
      "cell"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:pubmedqa:1",
    "hfDataset": "qiaojin/PubMedQA",
    "category": "Anatomy & Science",
    "topic": "Landolt C and snellen e acuity: differences in strabismus amblyopia",
    "question": "Landolt C and snellen e acuity: differences in strabismus amblyopia?",
    "answer": "Evidence verdict (no): Using the charts described, there was only a slight overestimation of visual acuity by the Snellen E compared to the Landolt C, even in strabismus amblyopia. Small differences in the lower visual acuity range have to be considered.",
    "keywords": [
      "pubmed",
      "evidence",
      "no",
      "landolt",
      "snellen",
      "acuity",
      "differences",
      "strabismus",
      "amblyopia"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:pubmedqa:2",
    "hfDataset": "qiaojin/PubMedQA",
    "category": "Pediatrics",
    "topic": "Syncope during bathing in infants, a pediatric form of water-induced urticaria",
    "question": "Syncope during bathing in infants, a pediatric form of water-induced urticaria?",
    "answer": "Evidence verdict (yes): \"Aquagenic maladies\" could be a pediatric form of the aquagenic urticaria.",
    "keywords": [
      "pubmed",
      "evidence",
      "yes",
      "syncope",
      "bathing",
      "infants",
      "pediatric",
      "form",
      "water-induced",
      "urticaria"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:pubmedqa:3",
    "hfDataset": "qiaojin/PubMedQA",
    "category": "Anatomy & Science",
    "topic": "Are the long-term results of the transanal pull-through equal to those of the transabdominal pu",
    "question": "Are the long-term results of the transanal pull-through equal to those of the transabdominal pull-through?",
    "answer": "Evidence verdict (no): Our long-term study showed significantly better (2-fold) results regarding the continence score for the abdominal approach compared with the transanal pull-through. The stool pattern and enterocolitis scores were somewhat better for the TERPT group. These findings raise an important issue about the current surgical management of HD; however, more cases will need to be studied before a definitive conclusion can be drawn.",
    "keywords": [
      "pubmed",
      "evidence",
      "no",
      "long-term",
      "results",
      "transanal",
      "pull-through",
      "equal",
      "those",
      "transabdominal"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:pubmedqa:4",
    "hfDataset": "qiaojin/PubMedQA",
    "category": "Anatomy & Science",
    "topic": "Can tailored interventions increase mammography use among HMO women",
    "question": "Can tailored interventions increase mammography use among HMO women?",
    "answer": "Evidence verdict (yes): The effects of the intervention were most pronounced after the first intervention. Compared to usual care, telephone counseling seemed particularly effective at promoting change among nonadherent women, the group for whom the intervention was developed. These results suggest that telephone counseling, rather than tailored print, might be the preferred first-line intervention for getting nonadherent women on schedule for mammography screening. Many questions would have to be answered about why the tailored print intervention was not more powerful. Nevertheless, it is clear t",
    "keywords": [
      "pubmed",
      "evidence",
      "yes",
      "tailored",
      "interventions",
      "increase",
      "mammography",
      "among",
      "women"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:pubmedqa:5",
    "hfDataset": "qiaojin/PubMedQA",
    "category": "Anatomy & Science",
    "topic": "Double balloon enteroscopy: is it efficacious and safe in a community setting",
    "question": "Double balloon enteroscopy: is it efficacious and safe in a community setting?",
    "answer": "Evidence verdict (yes): DBE appears to be equally safe and effective when performed in the community setting as compared to a tertiary referral center with a comparable yield, efficacy, and complication rate.",
    "keywords": [
      "pubmed",
      "evidence",
      "yes",
      "double",
      "balloon",
      "enteroscopy",
      "efficacious",
      "safe",
      "community",
      "setting"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:pubmedqa:6",
    "hfDataset": "qiaojin/PubMedQA",
    "category": "Emergency Medicine",
    "topic": "30-Day and 1-year mortality in emergency general surgery laparotomies: an area of concern and n",
    "question": "30-Day and 1-year mortality in emergency general surgery laparotomies: an area of concern and need for improvement?",
    "answer": "Evidence verdict (maybe): Emergency laparotomy carries a high rate of mortality, especially in those over the age of 70 years, and more needs to be done to improve outcomes, particularly in this group. This could involve increasing acute surgical care manpower, early recognition of patients requiring emergency surgery, development of clear management protocols for such patients or perhaps even considering centralisation of emergency surgical services to specialist centres with multidisciplinary teams involving emergency surgeons and care of the elderly physicians in hospital and related community ou",
    "keywords": [
      "pubmed",
      "evidence",
      "maybe",
      "30-day",
      "1-year",
      "mortality",
      "emergency",
      "general",
      "surgery",
      "laparotomies"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:pubmedqa:7",
    "hfDataset": "qiaojin/PubMedQA",
    "category": "Anatomy & Science",
    "topic": "Is adjustment for reporting heterogeneity necessary in sleep disorders",
    "question": "Is adjustment for reporting heterogeneity necessary in sleep disorders?",
    "answer": "Evidence verdict (no): Sleep disorders are common in the general adult population of Japan. Correction for reporting heterogeneity using anchoring vignettes is not a necessary tool for proper management of sleep and energy related problems among Japanese adults. Older age, gender differences in communicating sleep-related problems, the presence of multiple morbidities, and regular exercise should be the focus of policies and clinical practice to improve sleep and energy management in Japan.",
    "keywords": [
      "pubmed",
      "evidence",
      "no",
      "adjustment",
      "reporting",
      "heterogeneity",
      "necessary",
      "sleep",
      "disorders"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:pubmedqa:8",
    "hfDataset": "qiaojin/PubMedQA",
    "category": "Anatomy & Science",
    "topic": "Do mutations causing low HDL-C promote increased carotid intima-media thickness",
    "question": "Do mutations causing low HDL-C promote increased carotid intima-media thickness?",
    "answer": "Evidence verdict (no): Genetic variants identified in the present study may be insufficient to promote early carotid atherosclerosis.",
    "keywords": [
      "pubmed",
      "evidence",
      "no",
      "mutations",
      "causing",
      "hdl-c",
      "promote",
      "increased",
      "carotid",
      "intima-media"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:pubmedqa:9",
    "hfDataset": "qiaojin/PubMedQA",
    "category": "Pediatrics",
    "topic": "A short stay or 23-hour ward in a general and academic children's hospital: are they effective",
    "question": "A short stay or 23-hour ward in a general and academic children's hospital: are they effective?",
    "answer": "Evidence verdict (yes): This data demonstrates the robust nature of the short stay ward. At these two very different institutions we have shown improved bed efficient and patient care in a cost-effective way. We have also reported on greater parental satisfaction and early return of the child with their family to the community.",
    "keywords": [
      "pubmed",
      "evidence",
      "yes",
      "short",
      "stay",
      "23-hour",
      "ward",
      "general",
      "academic",
      "children"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:pubmedqa:10",
    "hfDataset": "qiaojin/PubMedQA",
    "category": "Anatomy & Science",
    "topic": "Did Chile's traffic law reform push police enforcement",
    "question": "Did Chile's traffic law reform push police enforcement?",
    "answer": "Evidence verdict (yes): Findings suggest that traffic law reforms in order to have an effect on both traffic fatality and injury rates reduction require changes in police enforcement practices. Last, this case also illustrates how the diffusion of successful road safety practices globally promoted by WHO and World Bank can be an important influence for enhancing national road safety practices.",
    "keywords": [
      "pubmed",
      "evidence",
      "yes",
      "chile",
      "traffic",
      "reform",
      "push",
      "police",
      "enforcement"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:pubmedqa:11",
    "hfDataset": "qiaojin/PubMedQA",
    "category": "Emergency Medicine",
    "topic": "Therapeutic anticoagulation in the trauma patient: is it safe",
    "question": "Therapeutic anticoagulation in the trauma patient: is it safe?",
    "answer": "Evidence verdict (no): Trauma patients have a significant complication rate related to anticoagulation therapy, and predicting which patients will develop a complication remains unclear. Prospective studies are needed to determine which treatment regimen, if any, is appropriate to safely anticoagulate this high risk population.",
    "keywords": [
      "pubmed",
      "evidence",
      "no",
      "therapeutic",
      "anticoagulation",
      "trauma",
      "safe"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:pubmedqa:12",
    "hfDataset": "qiaojin/PubMedQA",
    "category": "Gastrointestinal",
    "topic": "Differentiation of nonalcoholic from alcoholic steatohepatitis: are routine laboratory markers ",
    "question": "Differentiation of nonalcoholic from alcoholic steatohepatitis: are routine laboratory markers useful?",
    "answer": "Evidence verdict (yes): Higher MCVs and AST/ALT ratios in ASH reflect the severity of underlying liver disease and do not differentiate NASH from ASH. Instead, these biomarkers might prove useful in guiding selection of patients for liver biopsy and in targeting therapy.",
    "keywords": [
      "pubmed",
      "evidence",
      "yes",
      "differentiation",
      "nonalcoholic",
      "alcoholic",
      "steatohepatitis",
      "routine",
      "laboratory",
      "markers"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:pubmedqa:13",
    "hfDataset": "qiaojin/PubMedQA",
    "category": "Anatomy & Science",
    "topic": "Prompting Primary Care Providers about Increased Patient Risk As a Result of Family History: Do",
    "question": "Prompting Primary Care Providers about Increased Patient Risk As a Result of Family History: Does It Work?",
    "answer": "Evidence verdict (no): No change occurred upon instituting simple, at-the-visit family history prompts geared to improve PCPs' ability to identify patients at high risk for 6 common conditions. The results are both surprising and disappointing. Further studies should examine physicians' perception of the utility of prompts for family history risk.",
    "keywords": [
      "pubmed",
      "evidence",
      "no",
      "prompting",
      "primary",
      "care",
      "providers",
      "increased",
      "risk",
      "result"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:pubmedqa:14",
    "hfDataset": "qiaojin/PubMedQA",
    "category": "Emergency Medicine",
    "topic": "Do emergency ultrasound fellowship programs impact emergency medicine residents' ultrasound edu",
    "question": "Do emergency ultrasound fellowship programs impact emergency medicine residents' ultrasound education?",
    "answer": "Evidence verdict (yes): Emergency US fellowship programs had a positive impact on residents' US educational experiences. Emergency medicine residents performed more scans overall and also used bedside US for more advanced applications in programs with EUS fellowships.",
    "keywords": [
      "pubmed",
      "evidence",
      "yes",
      "emergency",
      "ultrasound",
      "fellowship",
      "programs",
      "impact",
      "medicine",
      "residents"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:pubmedqa:15",
    "hfDataset": "qiaojin/PubMedQA",
    "category": "Anatomy & Science",
    "topic": "Patient-Controlled Therapy of Breathlessness in Palliative Care: A New Therapeutic Concept for ",
    "question": "Patient-Controlled Therapy of Breathlessness in Palliative Care: A New Therapeutic Concept for Opioid Administration?",
    "answer": "Evidence verdict (yes): Opioid PCT is a feasible and acceptable therapeutic method to reduce refractory breathlessness in palliative care patients.",
    "keywords": [
      "pubmed",
      "evidence",
      "yes",
      "patient-controlled",
      "therapy",
      "breathlessness",
      "palliative",
      "care",
      "therapeutic",
      "concept"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:pubmedqa:16",
    "hfDataset": "qiaojin/PubMedQA",
    "category": "Gastrointestinal",
    "topic": "Is there still a need for living-related liver transplantation in children",
    "question": "Is there still a need for living-related liver transplantation in children?",
    "answer": "Evidence verdict (yes): The short- and long-term outcomes after LRT and SLT did not differ significantly. To avoid the risk for the donor in LRT, SLT represents the first-line therapy in pediatric liver transplantation in countries where cadaveric organs are available. LRT provides a solution for urgent cases in which a cadaveric graft cannot be found in time or if the choice of the optimal time point for transplantation is vital.",
    "keywords": [
      "pubmed",
      "evidence",
      "yes",
      "there",
      "still",
      "need",
      "living-related",
      "liver",
      "transplantation",
      "children"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:pubmedqa:17",
    "hfDataset": "qiaojin/PubMedQA",
    "category": "Anatomy & Science",
    "topic": "Do patterns of knowledge and attitudes exist among unvaccinated seniors",
    "question": "Do patterns of knowledge and attitudes exist among unvaccinated seniors?",
    "answer": "Evidence verdict (yes): Findings suggest that cluster analyses may be useful in identifying groups for targeted health messages.",
    "keywords": [
      "pubmed",
      "evidence",
      "yes",
      "patterns",
      "knowledge",
      "attitudes",
      "exist",
      "among",
      "unvaccinated",
      "seniors"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:pubmedqa:18",
    "hfDataset": "qiaojin/PubMedQA",
    "category": "Anatomy & Science",
    "topic": "Is there a model to teach and practice retroperitoneoscopic nephrectomy",
    "question": "Is there a model to teach and practice retroperitoneoscopic nephrectomy?",
    "answer": "Evidence verdict (yes): RPN in a porcine model is feasible and could be very useful for teaching and practicing retroperitoneoscopy.",
    "keywords": [
      "pubmed",
      "evidence",
      "yes",
      "there",
      "model",
      "teach",
      "practice",
      "retroperitoneoscopic",
      "nephrectomy"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:pubmedqa:19",
    "hfDataset": "qiaojin/PubMedQA",
    "category": "Cardiovascular",
    "topic": "Cardiovascular risk in a rural adult West African population: is resting heart rate also releva",
    "question": "Cardiovascular risk in a rural adult West African population: is resting heart rate also relevant?",
    "answer": "Evidence verdict (yes): Significant associations were observed between RHR and several established cardiovascular risk factors. Prospective studies are needed in sub-Saharan African populations to establish the potential value of RHR in cardiovascular risk assessment.",
    "keywords": [
      "pubmed",
      "evidence",
      "yes",
      "cardiovascular",
      "risk",
      "rural",
      "adult",
      "west",
      "african",
      "population"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:pubmedqa:20",
    "hfDataset": "qiaojin/PubMedQA",
    "category": "Emergency Medicine",
    "topic": "Israeli hospital preparedness for terrorism-related multiple casualty incidents: can the surge ",
    "question": "Israeli hospital preparedness for terrorism-related multiple casualty incidents: can the surge capacity and injury severity distribution be better predicted?",
    "answer": "Evidence verdict (yes): Hospital preparedness can be better defined by a fixed number of casualties rather than a percentile of its bed capacity. Only 20% of the arriving casualties will require immediate medical treatment. Implementation of this concept may improve the utilisation of national emergency health resources both in the preparation phase and on real time.",
    "keywords": [
      "pubmed",
      "evidence",
      "yes",
      "israeli",
      "hospital",
      "preparedness",
      "terrorism-related",
      "multiple",
      "casualty",
      "incidents"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:pubmedqa:21",
    "hfDataset": "qiaojin/PubMedQA",
    "category": "Respiratory",
    "topic": "Acute respiratory distress syndrome in children with malignancy--can we predict outcome",
    "question": "Acute respiratory distress syndrome in children with malignancy--can we predict outcome?",
    "answer": "Evidence verdict (yes): Peak inspiratory pressure, PEEP, and ventilation index values could distinguish survivors from nonsurvivors by day 3. This may assist in early application of supportive nonconventional therapies in children with malignancy and ARDS.",
    "keywords": [
      "pubmed",
      "evidence",
      "yes",
      "acute",
      "respiratory",
      "distress",
      "syndrome",
      "children",
      "malignancy--can",
      "predict"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:pubmedqa:22",
    "hfDataset": "qiaojin/PubMedQA",
    "category": "Anatomy & Science",
    "topic": "Secondhand smoke risk in infants discharged from an NICU: potential for significant health disp",
    "question": "Secondhand smoke risk in infants discharged from an NICU: potential for significant health disparities?",
    "answer": "Evidence verdict (yes): The most disadvantaged families were least likely to have protective health behaviors in place to reduce SHSe and, consequently, are most at-risk for tobacco exposure and subsequent tobacco-related health disparities. Innovative SHSe interventions for this vulnerable population are sorely needed.",
    "keywords": [
      "pubmed",
      "evidence",
      "yes",
      "secondhand",
      "smoke",
      "risk",
      "infants",
      "discharged",
      "nicu",
      "potential"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:pubmedqa:23",
    "hfDataset": "qiaojin/PubMedQA",
    "category": "Anatomy & Science",
    "topic": "Do nomograms designed to predict biochemical recurrence (BCR) do a better job of predicting mor",
    "question": "Do nomograms designed to predict biochemical recurrence (BCR) do a better job of predicting more clinically relevant prostate cancer outcomes than BCR?",
    "answer": "Evidence verdict (yes): Currently available nomograms used to predict BCR accurately predict PCSM and other more clinically relevant endpoints. Moreover, not only do they significantly predict PCSM, but do so with generally greater accuracy than BCR.",
    "keywords": [
      "pubmed",
      "evidence",
      "yes",
      "nomograms",
      "designed",
      "predict",
      "biochemical",
      "recurrence",
      "better",
      "predicting"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:pubmedqa:24",
    "hfDataset": "qiaojin/PubMedQA",
    "category": "Anatomy & Science",
    "topic": "Are reports of mechanical dysfunction in chronic oro-facial pain related to somatisation",
    "question": "Are reports of mechanical dysfunction in chronic oro-facial pain related to somatisation?",
    "answer": "Evidence verdict (yes): Self-reported mechanical factors associated with chronic oro-facial pain are confounded, in part, by psychological factors and are equally common across other frequently unexplained syndromes. They may represent another feature of somatisation. Therefore the use of extensive invasive therapy such as occlusal adjustments and surgery to change mechanical factors may not be justified in many cases.",
    "keywords": [
      "pubmed",
      "evidence",
      "yes",
      "reports",
      "mechanical",
      "dysfunction",
      "chronic",
      "oro-facial",
      "pain",
      "related"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:pubmedqa:25",
    "hfDataset": "qiaojin/PubMedQA",
    "category": "Dental, Eye & Skin Care",
    "topic": "Amblyopia: is visual loss permanent",
    "question": "Amblyopia: is visual loss permanent?",
    "answer": "Evidence verdict (no): Older people with a history of amblyopia who develop visual loss in the previously normal eye can experience recovery of visual function in the amblyopic eye over a period of time. This recovery in visual function occurs in the wake of visual loss in the fellow eye and the improvement appears to be sustained.",
    "keywords": [
      "pubmed",
      "evidence",
      "no",
      "amblyopia",
      "visual",
      "loss",
      "permanent"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:pubmedqa:26",
    "hfDataset": "qiaojin/PubMedQA",
    "category": "Anatomy & Science",
    "topic": "Implementation of epidural analgesia for labor: is the standard of effective analgesia reachabl",
    "question": "Implementation of epidural analgesia for labor: is the standard of effective analgesia reachable in all women?",
    "answer": "Evidence verdict (yes): Present audit shows that the process of implementation of labor analgesia was quick, successful and safe, notwithstanding the identification of one cluster of women with suboptimal response to epidural analgesia that need to be further studies, overall pregnant womens'adhesion to labor analgesia was satisfactory.",
    "keywords": [
      "pubmed",
      "evidence",
      "yes",
      "implementation",
      "epidural",
      "analgesia",
      "labor",
      "standard",
      "effective",
      "reachable"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:pubmedqa:27",
    "hfDataset": "qiaojin/PubMedQA",
    "category": "Anatomy & Science",
    "topic": "Does HER2 immunoreactivity provide prognostic information in locally advanced urothelial carcin",
    "question": "Does HER2 immunoreactivity provide prognostic information in locally advanced urothelial carcinoma patients receiving adjuvant M-VEC chemotherapy?",
    "answer": "Evidence verdict (maybe): HER2 immunoreactivity might have a limited prognostic value for advanced urothelial carcinoma patients with adjuvant M-VEC.",
    "keywords": [
      "pubmed",
      "evidence",
      "maybe",
      "her2",
      "immunoreactivity",
      "prognostic",
      "information",
      "locally",
      "advanced",
      "urothelial"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:pubmedqa:28",
    "hfDataset": "qiaojin/PubMedQA",
    "category": "Pharmacology",
    "topic": "Is halofantrine ototoxic",
    "question": "Is halofantrine ototoxic?",
    "answer": "Evidence verdict (yes): Halofantrine has mild to moderate pathological effects on cochlea histology, and can be considered an ototoxic drug.",
    "keywords": [
      "pubmed",
      "evidence",
      "yes",
      "halofantrine",
      "ototoxic"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:pubmedqa:29",
    "hfDataset": "qiaojin/PubMedQA",
    "category": "Anatomy & Science",
    "topic": "Visceral adipose tissue area measurement at a single level: can it represent visceral adipose t",
    "question": "Visceral adipose tissue area measurement at a single level: can it represent visceral adipose tissue volume?",
    "answer": "Evidence verdict (yes): VAT area measurement at a single level 3 cm above the lower margin of the L3 vertebra is feasible and can reflect changes in VAT volume and body weight. Advances in knowledge: As VAT area at a CT slice 3cm above the lower margin of L3 can best reflect interval changes in VAT volume and body weight, VAT area measurement should be selected at this location.",
    "keywords": [
      "pubmed",
      "evidence",
      "yes",
      "visceral",
      "adipose",
      "tissue",
      "area",
      "measurement",
      "single",
      "level"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:pubmedqa:30",
    "hfDataset": "qiaojin/PubMedQA",
    "category": "Anatomy & Science",
    "topic": "Necrotizing fasciitis: an indication for hyperbaric oxygenation therapy",
    "question": "Necrotizing fasciitis: an indication for hyperbaric oxygenation therapy?",
    "answer": "Evidence verdict (no): The results of this study cast doubt on the suggested advantage of HBO in reducing patient mortality and morbidity when used as adjuvant therapy for NF.",
    "keywords": [
      "pubmed",
      "evidence",
      "no",
      "necrotizing",
      "fasciitis",
      "indication",
      "hyperbaric",
      "oxygenation",
      "therapy"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:pubmedqa:31",
    "hfDataset": "qiaojin/PubMedQA",
    "category": "Anatomy & Science",
    "topic": "Is the Hawkins sign able to predict necrosis in fractures of the neck of the astragalus",
    "question": "Is the Hawkins sign able to predict necrosis in fractures of the neck of the astragalus?",
    "answer": "Evidence verdict (maybe): A positive Hawkins sign rules out that the fractured talus has developed avascular necrosis, but its absence does not confirm it.",
    "keywords": [
      "pubmed",
      "evidence",
      "maybe",
      "hawkins",
      "sign",
      "able",
      "predict",
      "necrosis",
      "fractures",
      "neck"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:pubmedqa:32",
    "hfDataset": "qiaojin/PubMedQA",
    "category": "Anatomy & Science",
    "topic": "Is a mandatory general surgery rotation necessary in the surgical clerkship",
    "question": "Is a mandatory general surgery rotation necessary in the surgical clerkship?",
    "answer": "Evidence verdict (no): Effective undergraduate surgical education can be offered in many specialty settings. Removal of the requirement for general surgery in clerkship may lead to a more effective use of all educational opportunities. A careful analysis of local programs and facilities is necessary before suggesting this change to other institutions.",
    "keywords": [
      "pubmed",
      "evidence",
      "no",
      "mandatory",
      "general",
      "surgery",
      "rotation",
      "necessary",
      "surgical",
      "clerkship"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:pubmedqa:33",
    "hfDataset": "qiaojin/PubMedQA",
    "category": "Anatomy & Science",
    "topic": "Is Acupuncture Efficacious for Treating Phonotraumatic Vocal Pathologies",
    "question": "Is Acupuncture Efficacious for Treating Phonotraumatic Vocal Pathologies?",
    "answer": "Evidence verdict (yes): The findings showed that acupuncture of voice-related acupoints could bring about improvement in vocal function and healing of vocal fold lesions.",
    "keywords": [
      "pubmed",
      "evidence",
      "yes",
      "acupuncture",
      "efficacious",
      "treating",
      "phonotraumatic",
      "vocal",
      "pathologies"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:pubmedqa:34",
    "hfDataset": "qiaojin/PubMedQA",
    "category": "Emergency Medicine",
    "topic": "Is aneurysm repair justified for the patients aged 80 or older after aneurysmal subarachnoid he",
    "question": "Is aneurysm repair justified for the patients aged 80 or older after aneurysmal subarachnoid hemorrhage?",
    "answer": "Evidence verdict (yes): Better prognosis was obtained when ruptured aneurysm was repaired in the elderly than it was treated conservatively. From the results of this study, we should not hesitate to offer the definitive surgery for the elderly with aSAH.",
    "keywords": [
      "pubmed",
      "evidence",
      "yes",
      "aneurysm",
      "repair",
      "justified",
      "patients",
      "aged",
      "older",
      "after"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:pubmedqa:35",
    "hfDataset": "qiaojin/PubMedQA",
    "category": "Endocrinology",
    "topic": "Do general practice characteristics influence uptake of an information technology (IT) innovati",
    "question": "Do general practice characteristics influence uptake of an information technology (IT) innovation in primary care?",
    "answer": "Evidence verdict (no): The analyses show that structural characteristics of a practice are not associated with uptake of a new IT facility, but that its use may be influenced by post-graduate education in the relevant clinical condition. For this diabetes system at least, practice nurse use was critical in spreading uptake beyond initial GP enthusiasts and for sustained and rising use in subsequent years.",
    "keywords": [
      "pubmed",
      "evidence",
      "no",
      "general",
      "practice",
      "characteristics",
      "influence",
      "uptake",
      "information",
      "technology"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:pubmedqa:36",
    "hfDataset": "qiaojin/PubMedQA",
    "category": "Anatomy & Science",
    "topic": "Prognosis of well differentiated small hepatocellular carcinoma--is well differentiated hepatoc",
    "question": "Prognosis of well differentiated small hepatocellular carcinoma--is well differentiated hepatocellular carcinoma clinically early cancer?",
    "answer": "Evidence verdict (no): W-d HCCs were clinically demonstrated not to be early cancer, because there was no significant difference in disease free survival between the patients with w-d and l-d HCCs.",
    "keywords": [
      "pubmed",
      "evidence",
      "no",
      "prognosis",
      "well",
      "differentiated",
      "small",
      "hepatocellular",
      "carcinoma--is",
      "carcinoma"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:pubmedqa:37",
    "hfDataset": "qiaojin/PubMedQA",
    "category": "Anatomy & Science",
    "topic": "Do follow-up recommendations for abnormal Papanicolaou smears influence patient adherence",
    "question": "Do follow-up recommendations for abnormal Papanicolaou smears influence patient adherence?",
    "answer": "Evidence verdict (no): Adherence to follow-up was low in this family planning clinic population, no matter what type of follow-up was advised. Adherence was improved by the use of up to 3 reminders. Allocating resources to effective methods for improving adherence to follow-up of abnormal results may be more important than which follow-up procedure is recommended.",
    "keywords": [
      "pubmed",
      "evidence",
      "no",
      "follow-up",
      "recommendations",
      "abnormal",
      "papanicolaou",
      "smears",
      "influence",
      "adherence"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:pubmedqa:38",
    "hfDataset": "qiaojin/PubMedQA",
    "category": "Anatomy & Science",
    "topic": "Biomolecular identification of allergenic pollen: a new perspective for aerobiological monitori",
    "question": "Biomolecular identification of allergenic pollen: a new perspective for aerobiological monitoring?",
    "answer": "Evidence verdict (yes): The real-time PCR approach revealed promising results in pollen identification and quantification, even when analyzing pollen mixes. Future perspectives could concern the development of multiplex real-time PCR for the simultaneous detection of different taxa in the same reaction tube and the application of high-throughput molecular methods.",
    "keywords": [
      "pubmed",
      "evidence",
      "yes",
      "biomolecular",
      "identification",
      "allergenic",
      "pollen",
      "perspective",
      "aerobiological",
      "monitoring"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:pubmedqa:39",
    "hfDataset": "qiaojin/PubMedQA",
    "category": "Endocrinology",
    "topic": "Does diabetes mellitus influence the efficacy of FDG-PET in the diagnosis of cervical cancer",
    "question": "Does diabetes mellitus influence the efficacy of FDG-PET in the diagnosis of cervical cancer?",
    "answer": "Evidence verdict (no): In comparison with its accuracy in non-DM patients, the accuracy of PET in cervical cancer patients with mild to moderate DM was not significantly reduced.",
    "keywords": [
      "pubmed",
      "evidence",
      "no",
      "diabetes",
      "mellitus",
      "influence",
      "efficacy",
      "fdg-pet",
      "diagnosis",
      "cervical"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:pubmedqa:40",
    "hfDataset": "qiaojin/PubMedQA",
    "category": "Anatomy & Science",
    "topic": "Biomechanical and wound healing characteristics of corneas after excimer laser keratorefractive",
    "question": "Biomechanical and wound healing characteristics of corneas after excimer laser keratorefractive surgery: is there a difference between advanced surface ablation and sub-Bowman's keratomileusis?",
    "answer": "Evidence verdict (yes): Ophthalmic pathology and basic science research show that SBK and ASA are improvements in excimer laser keratorefractive surgery compared to conventional LASIK or PRK, particularly with regard to maintaining corneal biomechanics and perhaps moderately reducing the risk of corneal haze. However, most of the disadvantages caused by wound healing issues remain.",
    "keywords": [
      "pubmed",
      "evidence",
      "yes",
      "biomechanical",
      "wound",
      "healing",
      "characteristics",
      "corneas",
      "after",
      "excimer"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:pubmedqa:41",
    "hfDataset": "qiaojin/PubMedQA",
    "category": "Anatomy & Science",
    "topic": "Does radiotherapy of the primary rectal cancer affect prognosis after pelvic exenteration for r",
    "question": "Does radiotherapy of the primary rectal cancer affect prognosis after pelvic exenteration for recurrent rectal cancer?",
    "answer": "Evidence verdict (yes): Patients who previously received radiotherapy for primary rectal cancer treatment have worse oncologic outcomes than those who had not received radiotherapy after pelvic exenteration for locally recurrent rectal cancer.",
    "keywords": [
      "pubmed",
      "evidence",
      "yes",
      "radiotherapy",
      "primary",
      "rectal",
      "cancer",
      "affect",
      "prognosis",
      "after"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:pubmedqa:42",
    "hfDataset": "qiaojin/PubMedQA",
    "category": "Anatomy & Science",
    "topic": "Can a practicing surgeon detect early lymphedema reliably",
    "question": "Can a practicing surgeon detect early lymphedema reliably?",
    "answer": "Evidence verdict (maybe): An increase of 5% in circumference measurements identified the most potential lymphedema cases compared with an academic trial.",
    "keywords": [
      "pubmed",
      "evidence",
      "maybe",
      "practicing",
      "surgeon",
      "detect",
      "early",
      "lymphedema",
      "reliably"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:pubmedqa:43",
    "hfDataset": "qiaojin/PubMedQA",
    "category": "Gastrointestinal",
    "topic": "Colorectal cancer with synchronous liver metastases: does global management at the same centre ",
    "question": "Colorectal cancer with synchronous liver metastases: does global management at the same centre improve results?",
    "answer": "Evidence verdict (no): GM of CRC and SLM was associated with fewer procedures but did not influence overall survival. SM was associated with a longer delay and increased use of chemotherapy between procedures, suggesting that more rigorous selection of SM patients for surgery may explain the higher disease-free survival after SLM resection.",
    "keywords": [
      "pubmed",
      "evidence",
      "no",
      "colorectal",
      "cancer",
      "synchronous",
      "liver",
      "metastases",
      "global",
      "management"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:pubmedqa:44",
    "hfDataset": "qiaojin/PubMedQA",
    "category": "Dental, Eye & Skin Care",
    "topic": "Is motion perception deficit in schizophrenia a consequence of eye-tracking abnormality",
    "question": "Is motion perception deficit in schizophrenia a consequence of eye-tracking abnormality?",
    "answer": "Evidence verdict (yes): Speed discrimination, per se, is not impaired in schizophrenia patients. The observed abnormality appears to be a consequence of impairment in generating or integrating the feedback information from eye movements. This study introduces a novel approach to motion perception studies and highlights the importance of concurrently measuring eye movements to understand interactions between these two systems; the results argue for a conceptual revision regarding motion perception abnormality in schizophrenia.",
    "keywords": [
      "pubmed",
      "evidence",
      "yes",
      "motion",
      "perception",
      "deficit",
      "schizophrenia",
      "consequence",
      "eye-tracking",
      "abnormality"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:pubmedqa:45",
    "hfDataset": "qiaojin/PubMedQA",
    "category": "Anatomy & Science",
    "topic": "Transgastric endoscopic splenectomy: is it possible",
    "question": "Transgastric endoscopic splenectomy: is it possible?",
    "answer": "Evidence verdict (yes): Transgastric endoscopic splenectomy in a porcine model appears technically feasible. Additional long-term survival experiments are planned.",
    "keywords": [
      "pubmed",
      "evidence",
      "yes",
      "transgastric",
      "endoscopic",
      "splenectomy",
      "possible"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:pubmedqa:46",
    "hfDataset": "qiaojin/PubMedQA",
    "category": "Emergency Medicine",
    "topic": "It's Fournier's gangrene still dangerous",
    "question": "It's Fournier's gangrene still dangerous?",
    "answer": "Evidence verdict (yes): The interval from the onset of clinical symptoms to the initial surgical intervention seems to be the most important prognostic factor with a significant impact on outcome. Despite extensive therapeutic efforts, Fournier's gangrene remains a surgical emergency and early recognition with prompt radical debridement is the mainstays of management.",
    "keywords": [
      "pubmed",
      "evidence",
      "yes",
      "fournier",
      "gangrene",
      "still",
      "dangerous"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:pubmedqa:47",
    "hfDataset": "qiaojin/PubMedQA",
    "category": "Endocrinology",
    "topic": "Is it appropriate to implant kidneys from elderly donors in young recipients",
    "question": "Is it appropriate to implant kidneys from elderly donors in young recipients?",
    "answer": "Evidence verdict (yes): We conclude that patient and graft survival on transplanting kidneys from elderly donors to young recipients is superimposable on that obtained with young donors. However, renal function is better in the group of young donors.",
    "keywords": [
      "pubmed",
      "evidence",
      "yes",
      "appropriate",
      "implant",
      "kidneys",
      "elderly",
      "donors",
      "young",
      "recipients"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:pubmedqa:48",
    "hfDataset": "qiaojin/PubMedQA",
    "category": "Anatomy & Science",
    "topic": "Do provider service networks result in lower expenditures compared with HMOs or primary care ca",
    "question": "Do provider service networks result in lower expenditures compared with HMOs or primary care case management in Florida's Medicaid program?",
    "answer": "Evidence verdict (yes): The Medicaid Demonstration in Florida appears to result in lower PMPM expenditures. Demonstration PSNs generated slightly greater reductions in expenditures compared to Demonstration HMOs. PSNs appear to be a promising model for delivering care to Medicaid enrollees.",
    "keywords": [
      "pubmed",
      "evidence",
      "yes",
      "provider",
      "service",
      "networks",
      "result",
      "lower",
      "expenditures",
      "compared"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:pubmedqa:49",
    "hfDataset": "qiaojin/PubMedQA",
    "category": "Cardiovascular",
    "topic": "Assessment of carotid artery stenosis before coronary artery bypass surgery. Is it always neces",
    "question": "Assessment of carotid artery stenosis before coronary artery bypass surgery. Is it always necessary?",
    "answer": "Evidence verdict (no): In our cohort, selective screening of patients aged>70 years, with carotid bruit, a history of cerebrovascular disease, diabetes mellitus or PVD would have reduced the screening load by 40%, with trivial impact on surgical management or neurological outcomes.",
    "keywords": [
      "pubmed",
      "evidence",
      "no",
      "assessment",
      "carotid",
      "artery",
      "stenosis",
      "before",
      "coronary",
      "bypass"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:medmcqa:0",
    "hfDataset": "openlifescienceai/medmcqa",
    "category": "Endocrinology",
    "topic": "Urinary tract",
    "question": "Chronic urethral obstruction due to benign prismatic hyperplasia can lead to the following change in kidney parenchyma",
    "answer": "Answer: Atrophy. Chronic urethral obstruction because of urinary calculi, prostatic hyperophy, tumors, normal pregnancy, tumors, uterine prolapse or functional disorders cause hydronephrosis which by definition is used to describe dilatation of renal pelvis and calculus associated with progressive atrophy of the kidney due to obstruction to the outflow of urine Refer Robbins 7yh/9,1012,9/e. P950",
    "keywords": [
      "anatomy",
      "medmcqa",
      "chronic",
      "urethral",
      "obstruction",
      "benign",
      "prismatic",
      "hyperplasia",
      "lead",
      "change"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:medmcqa:1",
    "hfDataset": "openlifescienceai/medmcqa",
    "category": "Pharmacology",
    "topic": "Vitamins and Minerals",
    "question": "Which vitamin is supplied from only animal source:",
    "answer": "Answer: Vitamin B12. Ans. (c) Vitamin B12 Ref: Harrison's 19th ed. P 640* Vitamin B12 (Cobalamin) is synthesized solely by microorganisms.* In humans, the only source for humans is food of animal origin, e.g., meat, fish, and dairy products.* Vegetables, fruits, and other foods of nonanimal origin doesn't contain Vitamin B12 .* Daily requirements of vitamin Bp is about 1-3 pg. Body stores are of the order of 2-3 mg, sufficient for 3-4 years if supplies are completely cut off.",
    "keywords": [
      "biochemistry",
      "medmcqa",
      "vitamin",
      "supplied",
      "only",
      "animal",
      "source"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:medmcqa:2",
    "hfDataset": "openlifescienceai/medmcqa",
    "category": "Gastrointestinal",
    "topic": "Surgical Treatment Obesity",
    "question": "All of the following are surgical options for morbid obesity except -",
    "answer": "Answer: Roux en Y Duodenal By pass. Ans. is 'd' i.e., Roux en Y Duodenal Bypass Bariatric surgical procedures include:a. Vertical banded gastroplastyb. Adjustable gastric bandingc. Roux-en Y gastric bypass (Not - Roux-en Y Duodenal Bypass)d. Biliopancreatic diversione. Duodenal switcho The surgical treatment of morbid obesity is known as bariatric surgery.o Morbid obesity is defined as body mass index of 35 kg/m2 or more with obesity related comorbidity, or BMI of 40 kg/m2 or greater without comorbidity.o Bariatric operations produce weight loss as a result of 2 factors. On",
    "keywords": [
      "surgery",
      "medmcqa",
      "surgical",
      "options",
      "morbid",
      "obesity",
      "except"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:medmcqa:3",
    "hfDataset": "openlifescienceai/medmcqa",
    "category": "Mental Health & Neurology",
    "topic": "Ophthalmology",
    "question": "Following endaerectomy on the right common carotid, a patient is found to be blind in the right eye. It is appears that a small thrombus embolized during surgery and lodged in the aery supplying the optic nerve. Which aery would be blocked?",
    "answer": "Answer: Central aery of the retina. The central aery of the retina is a branch of the ophthalmic aery. It is the sole blood supply to the retina; it has no significant collateral circulation and blockage of this vessel leads to blindness. The branches of this aery are what you view during a fundoscopic exam. Note: The infraorbital aery is a branch of the maxillary aery. It comes through the infraorbital foramen, inferior to the eye. It supplies the maxillary sinus, the maxillary incisors, canine and premolar teeth, and the skin of the cheek below the orbit. The supraorbital",
    "keywords": [
      "ophthalmology",
      "medmcqa",
      "endaerectomy",
      "right",
      "carotid",
      "found",
      "blind",
      "appears",
      "small",
      "thrombus"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:medmcqa:4",
    "hfDataset": "openlifescienceai/medmcqa",
    "category": "Endocrinology",
    "topic": "Physiology",
    "question": "Growth hormone has its effect on growth through?",
    "answer": "Answer: IG1-1. Ans. is 'b' i.e., IGI-1GH has two major functions :-i) Growth of skeletal system :- The growth is mediated by somatomedins (IGF). Increased deposition of cailage (including chondroitin sulfate) and bone with increased proliferation of chondrocytes and osteocytes.ii) Metabolic effects :- Most of the metabolic effects are due to direct action of GH. These include gluconeogenesis, decreased peripheral utilization of glucose (decreased uptake), lipolysis and anabolic effect on proteins.",
    "keywords": [
      "physiology",
      "medmcqa",
      "growth",
      "hormone",
      "effect",
      "through"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:medmcqa:6",
    "hfDataset": "openlifescienceai/medmcqa",
    "category": "Anatomy & Science",
    "topic": "Gynaecology & Obstetrics",
    "question": "Abnormal vascular patterns seen with colposcopy in case of cervical intraepithelial neoplasia are all except",
    "answer": "Answer: Satellite lesions. Abnormal vascular pattern include punctation, mosaicism and atypical vessels.",
    "keywords": [
      "gynaecology & obstetrics",
      "medmcqa",
      "abnormal",
      "vascular",
      "patterns",
      "seen",
      "colposcopy",
      "case",
      "cervical",
      "intraepithelial"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:medmcqa:7",
    "hfDataset": "openlifescienceai/medmcqa",
    "category": "Dental, Eye & Skin Care",
    "topic": "Urology",
    "question": "Per rectum examination is not a useful test for diagnosis of",
    "answer": "Answer: Pilonidal sinus. PILONIDAL SINUS/DISEASE (Jeep Bottom; Driver's Bottom) Pilus--hair; Nidus--nest It is epithelium lined tract, situated sho distance behind the anus, containing hairs and unhealthy diseased granula- tion tissue. It is due to penetration of hairs through the skin into subcutaneous tissue. It forms granuloma/unhealthy granulation tissue in the deeper plane. It is of infective origin and occurs in sacral region between the buttocks, umbilicus, axilla. Other indications of per rectal examination are:Carcinoma rectum, Stricture rectum, Polyps, BPH and car",
    "keywords": [
      "surgery",
      "medmcqa",
      "rectum",
      "examination",
      "useful",
      "test",
      "diagnosis"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:medmcqa:8",
    "hfDataset": "openlifescienceai/medmcqa",
    "category": "Pharmacology",
    "topic": "Anaesthesia",
    "question": "Characteristics of Remifentanyl – a) Metabolised by plasma esteraseb) Short half lifec) More potent than Alfentanyld) Dose reduced in hepatic and renal diseasee) Duration of action more than Alfentanyl",
    "answer": "Answer: abc. Remifentanil is the shortest acting opioid due to its metabolism by plasma esterase → dose adjustment is not needed in liver or kidney disease. It is more potent than alfentanil : Order of potency is Sufentanil > Fentanyl = Remifentanil > Alfentanil.",
    "keywords": [
      "anaesthesia",
      "medmcqa",
      "characteristics",
      "remifentanyl",
      "metabolised",
      "plasma",
      "esteraseb",
      "short",
      "half",
      "lifec"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:medmcqa:9",
    "hfDataset": "openlifescienceai/medmcqa",
    "category": "Anatomy & Science",
    "topic": "Psychiatry",
    "question": "Hypomimia is ?",
    "answer": "Answer: Deficit of expression by gesture. Ans. C. Deficit of expression by gestureHypomimiaHypomimia or amimia is a deficit or absence of expression by gesture or mimicry.This is usually most obvious as a lack of facial expressive mobility (mask - like facies).This is a feature of frontal subcoical disease.",
    "keywords": [
      "psychiatry",
      "medmcqa",
      "hypomimia"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:medmcqa:10",
    "hfDataset": "openlifescienceai/medmcqa",
    "category": "Laboratory Diagnostics",
    "topic": "Bacteriology",
    "question": "Naglers reaction is shown by",
    "answer": "Answer: Clostridium perfringens. Nagler's reaction - when Clostridium perfringens is grown in media containing 6 % agar, 5% Fildes peptic digest of sheep blood and 20% human serum, with antitoxin spread on one half of plate, colonies in the other half without antitoxin will be surrounded by a zone of opacity. No opacity around the colonies on the half of plate with antitoxin, this is due to the specific neutralization of the alpha-toxin. This specific lecithinase effect, known as the Nagler's reaction. Reference: Textbook of Microbiology; Anathanarayan and paniker's; 10th e",
    "keywords": [
      "microbiology",
      "medmcqa",
      "naglers",
      "reaction",
      "shown"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:medmcqa:11",
    "hfDataset": "openlifescienceai/medmcqa",
    "category": "Endocrinology",
    "topic": "Medicine",
    "question": "Which of the following statements are True/False? 1. Hirsutism, which is defined as androgen-dependent excessive male pattern hair growth, affects approximately 25% of women. 2. Virilization refers to a condition in which androgen levels are sufficiently high to cause additional signs and symptoms. 3. Frequently, patients with growth hormone excess (i.e., acromegaly) present with hirsutism. 4. A simple and commonly used method to grade hair growth is the modified scale of Ferriman and Gallwey. 5. Scores above 8 suggest excess androgen-mediated hair growth.",
    "answer": "Answer: 2, 4, 5 True & 1, 3 false. Here statement 1 & 3 are wrong. It is actually a direct pick from harrison, an impoant topic for entrance examinations hirsutism is seen in 10% of woman. Acromegaly rarely causes hirsutism. Ref: Harrisons Principles of Medicine, 18th Edition, Pages 380-382",
    "keywords": [
      "medicine",
      "medmcqa",
      "statements",
      "true",
      "false",
      "hirsutism",
      "defined",
      "androgen-dependent",
      "excessive",
      "male"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:medmcqa:12",
    "hfDataset": "openlifescienceai/medmcqa",
    "category": "Endocrinology",
    "topic": "General anatomy",
    "question": "The pharmakokinetic change occurring in geriatric patient is due to",
    "answer": "Answer: Renal clearance. One of the most impoant pharmacokinetic changes associated with aging is decreased renal elimination of drugs. After age 40, creatinine clearance decreases an average of 8 mL/min/1.73 m2/decade; however, the age-related decrease varies substantially from person to person. Serum creatinine levels often remain within normal limits despite a decrease in GFR because older adults generally have less muscle mass and are generally less physically active than younger adults and thus produce less creatinine. Maintenance of normal serum creatinine levels can ",
    "keywords": [
      "anatomy",
      "medmcqa",
      "pharmakokinetic",
      "change",
      "occurring",
      "geriatric"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:medmcqa:13",
    "hfDataset": "openlifescienceai/medmcqa",
    "category": "Anatomy & Science",
    "topic": "general microbiology",
    "question": "True regarding lag phase is?",
    "answer": "Answer: Time taken to adpt in the new environment. Lag phase: Immediately following the seeding of a culture medium, there is no appreciable number, though there may be an increase in the size of the cells. This initial period is the time required for the adaptation to the new environment, during which the necessary enzymes and metabolic intermediates are built up in adequate quantities for multiplication to proceed. The duration of the lag phase varies with the species, sizes of the inoculation, nature of the culture media and the environmental factors such as temperature ",
    "keywords": [
      "microbiology",
      "medmcqa",
      "true",
      "regarding",
      "phase"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:medmcqa:14",
    "hfDataset": "openlifescienceai/medmcqa",
    "category": "Anatomy & Science",
    "topic": "Surgery",
    "question": "A 60 yr old chronic smoker presents with painless gross hematuria of 1 day duration. Investigation of choice to know the cause of hematuria",
    "answer": "Answer: Urine microscopy for malignant cytology cells. Urine microscopy for malignant cytology \"Painless haematuria is by far the most common symptom of bladder cancer and should be regarded as indicative of a bladder carcinoma until proven otherwise.\" Bailey & Love 25/e p1336 (24/e p1363) Cigarette smoking is the main etiological factor and accounts ,for about 50% of bladder cancers Among the given options 'urine microscopy' is the best choice for investigating a pt. with high suspicion for bladder ca. This is not a good screening test but a positive result is highly speci",
    "keywords": [
      "surgery",
      "medmcqa",
      "chronic",
      "smoker",
      "presents",
      "painless",
      "gross",
      "hematuria",
      "duration",
      "investigation"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:medmcqa:16",
    "hfDataset": "openlifescienceai/medmcqa",
    "category": "Laboratory Diagnostics",
    "topic": "General anatomy",
    "question": "Hyper viscosity is seen in",
    "answer": "Answer: Cryoglobulinemia. Ref William hematology 6/e p1268 The term cryoglobulinemia refers to the presence in the serum of proteins that precipitate at temperatures below 37 degrees C and redissolve on rewarming. ... The elective treatment for hyperviscosity syndrome, whether associated with monoclonal, mixed, or polyclonalcryoglobulinemia, is plasma exchange.",
    "keywords": [
      "anatomy",
      "medmcqa",
      "hyper",
      "viscosity",
      "seen"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:medmcqa:17",
    "hfDataset": "openlifescienceai/medmcqa",
    "category": "Anatomy & Science",
    "topic": "Biostatistics",
    "question": "For a positively skewed curve which measure of central tendency is largest",
    "answer": "Answer: Mean. A distribution is negatively skewed, or skewed to the left, if the scores fall toward the higher side of the scale and there are very few low scores. In positively skewed distributions, the mean is usually greater than the median, which is always greater than the mode. Ref :",
    "keywords": [
      "social & preventive medicine",
      "medmcqa",
      "positively",
      "skewed",
      "curve",
      "measure",
      "central",
      "tendency",
      "largest"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:medmcqa:18",
    "hfDataset": "openlifescienceai/medmcqa",
    "category": "Dental, Eye & Skin Care",
    "topic": "Dental",
    "question": "The process of hardening a cement matrix through hydration with oral fluids to achieve greater mechanical strength is known as:",
    "answer": "Answer: Maturation. Maturation (cement)—The process of hardening a cement matrix through hydration with oral fluids to achieve greater mechanical strength. Ref: Phillip’s Science of Dental Materials ed 12 pg 309",
    "keywords": [
      "dental",
      "medmcqa",
      "process",
      "hardening",
      "cement",
      "matrix",
      "through",
      "hydration",
      "oral",
      "fluids"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:medmcqa:19",
    "hfDataset": "openlifescienceai/medmcqa",
    "category": "Anatomy & Science",
    "topic": "Embryology",
    "question": "Superior vena cava is derived from:",
    "answer": "Answer: Cardinal vein. Ans. C Cardinal veinRef; hangman's essesntial medical Embroyology pg. 57# During early embryonic development (through 4th week), paired cardinal veins drain the body. Anterior cardinal veins drain the head and upper limb buds, while posterior cardinal veins drain the body. Both the anterior and posterior veins on each side unite at the common cardinal veins that flow into the sinus venosus and ultimately into the common atrium (Image).# Anterior cardinal veins are retained. An anastomosis between the two forms the left brachiocephalic vein, and anteri",
    "keywords": [
      "anatomy",
      "medmcqa",
      "superior",
      "vena",
      "cava",
      "derived"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:medmcqa:20",
    "hfDataset": "openlifescienceai/medmcqa",
    "category": "Endocrinology",
    "topic": "Testis & Scrotum",
    "question": "Testicular artery usually arises from",
    "answer": "Answer: Abdominal aorta below renal artery. Ans) a (Abdominal aorta ....) Ref Chaurasia vol 2 pg 186Testicular artery is a branch of abdominal aorta given off at the level of vertebrae L2.Venous drainageVeins emerging from the testis forms pampiniform plexus. Plexus condenses into 4 veins at the superficial inguinal ring & into 2 veins at the deep inguinal ring.Ultimately one vein is formed which drains into IVC (on right side) or left renal vein (on left side).",
    "keywords": [
      "surgery",
      "medmcqa",
      "testicular",
      "artery",
      "usually",
      "arises"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:medmcqa:21",
    "hfDataset": "openlifescienceai/medmcqa",
    "category": "Anatomy & Science",
    "topic": "ENT",
    "question": "Position of vocal cord in cadaver is:",
    "answer": "Answer: Intermediate. The vocal fold of the excised larynx is known to be located at an intermediate position(the so-called cadaver position).",
    "keywords": [
      "ent",
      "medmcqa",
      "position",
      "vocal",
      "cord",
      "cadaver"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:medmcqa:23",
    "hfDataset": "openlifescienceai/medmcqa",
    "category": "Anatomy & Science",
    "topic": "Non communicable diseases",
    "question": "Normal waist hip ratio of a female is below",
    "answer": "Answer: 0.8. WHO CUT-OFF POINTS OF WHR Indicator CUT-OFF points Risk of metabolic complications Waist circumference >94 cm (M) >80 cm (W) Increased Hip cirrcumference >102 cm (M) >88 cm (W) Substantially increased Waist-Hip ratio >= 0.95(M) >= 0.80(W) Substantially increased Ref: Park 23rd edition Pgno : 400 WC & WHR, WHO Consultation 2008",
    "keywords": [
      "social & preventive medicine",
      "medmcqa",
      "normal",
      "waist",
      "ratio",
      "female",
      "below"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:medmcqa:24",
    "hfDataset": "openlifescienceai/medmcqa",
    "category": "Cardiovascular",
    "topic": "Kidney",
    "question": "The most common cause of renal scaring in a 3 year old child is -",
    "answer": "Answer: Vesicoureteral reflux induced pyelonephritis. Chronic pyelonephritis is characterized by renal inflammation and scarring induced by recurrent or persistent renal infection, vesicoureteral reflux, or other causes of urinary tract obstruction. VUR is a congenital condition that results from incompetence of the ureterovesical valve due to a sho intramural segment Ref Harrison20th edition pg 234",
    "keywords": [
      "medicine",
      "medmcqa",
      "cause",
      "renal",
      "scaring",
      "year",
      "child"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:medmcqa:25",
    "hfDataset": "openlifescienceai/medmcqa",
    "category": "Laboratory Diagnostics",
    "topic": "Poisoning",
    "question": "A 6hours old snake bite patient comes to emergency with mild local edema at the injury site. On examination no abnormalities detected and lab repos are normal. Most appropriate management is",
    "answer": "Answer: Wait and watch. All patients with a history of snake bite should be observed for 8-12 h after the bite, if the skin is broken and the offending snake cannot be positively identified as non-poisonous. Ref: Krishnan vij ; 5th ed; Page no: 484",
    "keywords": [
      "forensic medicine",
      "medmcqa",
      "6hours",
      "snake",
      "bite",
      "comes",
      "emergency",
      "mild",
      "local",
      "edema"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:medmcqa:26",
    "hfDataset": "openlifescienceai/medmcqa",
    "category": "Anatomy & Science",
    "topic": "Pediatrics",
    "question": "Which of the following agents is most commonly associated with recurrent meningitis due to CSF leaks?",
    "answer": "Answer: Pneumococci. Intracranial CSF leaks cause bacterial meningitis, about 80% are caused by S. Pneumoniae. Other causative organisms are meningococcus, Hemophilus species and S.aurues. Ref: Clinical Pediatric Neurology By Ronald B. David, Page 217",
    "keywords": [
      "pediatrics",
      "medmcqa",
      "agents",
      "commonly",
      "associated",
      "recurrent",
      "meningitis",
      "leaks"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:medmcqa:27",
    "hfDataset": "openlifescienceai/medmcqa",
    "category": "Mental Health & Neurology",
    "topic": "Facial Nerve And Its Disorders",
    "question": "Treatment of choice in traumatic facial nerve injury is:",
    "answer": "Answer: Facial nerve repair. (b) Facial nerve repair(Ref. Scott Brown, 6th ed., 1404)Since generally following trauma the facial nerve injury occurs as sudden onset. Facial decompression should be the best option.",
    "keywords": [
      "ent",
      "medmcqa",
      "treatment",
      "choice",
      "traumatic",
      "facial",
      "nerve",
      "injury"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:medmcqa:28",
    "hfDataset": "openlifescienceai/medmcqa",
    "category": "Anatomy & Science",
    "topic": "Social & Preventive Medicine",
    "question": "What is the best method of informing the rural population about Oral rehydration technique: March 2013 (d, f)",
    "answer": "Answer: Demonstrations. Ans. B i.e. Demonstrations Demonstration involves showing by reason or proof explaining or making clear by use of examples or experiments. Put more simply, demonstration means to clearly show",
    "keywords": [
      "social & preventive medicine",
      "medmcqa",
      "best",
      "method",
      "informing",
      "rural",
      "population",
      "oral",
      "rehydration",
      "technique"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:medmcqa:30",
    "hfDataset": "openlifescienceai/medmcqa",
    "category": "Emergency Medicine",
    "topic": "Anaesthesia",
    "question": "Risk factors associated with post-operative nausea and vomiting following strabismus surgery are all except -",
    "answer": "Answer: Age < 3years. Ans. is 'a' i.e., Age < 3 years Post operative nausea and vomiting (PONY) following strabismus surgery It can cause post - op wound dehiscence, hematoma, orbital hemorrhage and aspiration. 30 % of all procedures are associated with PONV. Major risk factors are: Age > 3years Duration of anesthesia > 30 mins Personal or family history of post - op nausea and vomiting Personal or family history of motion sickness Medical management of PONV includes: dimenhydrinate, metoclopramide, droperidol, dexamethasone, ondansatron",
    "keywords": [
      "anaesthesia",
      "medmcqa",
      "risk",
      "factors",
      "associated",
      "post-operative",
      "nausea",
      "vomiting",
      "strabismus",
      "surgery"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:medmcqa:32",
    "hfDataset": "openlifescienceai/medmcqa",
    "category": "Musculoskeletal & Dermatology",
    "topic": "Spos Injury",
    "question": "Anterolateral ahroscopy of knee is for:",
    "answer": "Answer: To see patellofemoral aiculation. Standard poals in knee ahroscopy Anterolateral poal Almost all the structures within the knee joint can be seen except- posterior cruciate ligament anterior poion of the lateral meniscus periphery of the posterior horn of the medial meniscus in tight knees. Anteromedial poal Additional viewing of lateral compament Posteromedial poal Used for viewing the posteromedial structures For repair or removal of the displaced posterior horn of meniscal tears Superolateral poal Used for diagnostically viewing the dynamics of patella-femoral jo",
    "keywords": [
      "orthopaedics",
      "medmcqa",
      "anterolateral",
      "ahroscopy",
      "knee"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:medmcqa:33",
    "hfDataset": "openlifescienceai/medmcqa",
    "category": "Anatomy & Science",
    "topic": "Miscellaneous (Obs)",
    "question": "Regarding vaginal candidiasis which one of the following is false:",
    "answer": "Answer: Most common in non-pregnant women. Ans. C. Most common in non-pregnant womenCandidiasis is caused by Candida albinism which thrives in an acidic medium with an abundant supply of carbohydrates. It is found commonly in pregnancy, and in patients on oral contraceptives, antibiotics and. corticosteroids. It is also seen in patients with diabetes. It causes a profuse discharge and intense pruritus with soreness of vagina and dysuria. Vagina and vulva are edematous and excoriated and the white patches of cheesy material on the vagina and vulva can be easily identified. A",
    "keywords": [
      "gynaecology & obstetrics",
      "medmcqa",
      "regarding",
      "vaginal",
      "candidiasis",
      "false"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:medmcqa:34",
    "hfDataset": "openlifescienceai/medmcqa",
    "category": "Gastrointestinal",
    "topic": "Radiology",
    "question": "25 year old patient Suspected to have a pneumoperitoneum. Patient is unable to stand. Best x-ray view is",
    "answer": "Answer: Left lateral decubitus view. Left lateral decubitus view demonstrates the air between dense shadow of liver and the abdominal wall.",
    "keywords": [
      "radiology",
      "medmcqa",
      "year",
      "suspected",
      "pneumoperitoneum",
      "unable",
      "stand",
      "best",
      "x-ray",
      "view"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:medmcqa:35",
    "hfDataset": "openlifescienceai/medmcqa",
    "category": "Anatomy & Science",
    "topic": "Mycology",
    "question": "What is the most probable poal of entry of Aspergillus?",
    "answer": "Answer: Lungs. Aspergillus species are widely distributed on decaying plants, producing chains of conidia. Aspergillus species unlike Candida species do not form the pa of normal flora of humans. They are ubiquitous in the environment; hence transmission of infection is mostly exogenous. Aspergillus transmission occurs by inhalation of airborne conidia. Risk Factors for invasive aspergillosis are: Glucocoicoid use (the most impoant risk factor) Profound neutropenia or Neutrophil dysfunction Underlying pneumonia or COPD, tuberculosis or sarcoidosis Antitumor necrosis factor ",
    "keywords": [
      "microbiology",
      "medmcqa",
      "probable",
      "poal",
      "entry",
      "aspergillus"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:medmcqa:36",
    "hfDataset": "openlifescienceai/medmcqa",
    "category": "Cardiovascular",
    "topic": "Pediatrics",
    "question": "For TOF management in antenatal period includes ?",
    "answer": "Answer: Karyotyping. Ans. is 'c' i.e., KaryotypingTOF has been associated with untreated maternal diabetes, phenylketonuria, and intake of retinoic acid.Associated chromosomal anomalies occur in 30% cases and include trisomies 21, 18, 13 and 22q11 microdeletion, especially in pulmonary atresia and absent pulmonary valve syndrome (APVS).There is also a high association with extra - cardiac anomalies in paicular, abdominal and thoracic abnormalities.When a TOF is diagnosed during fetal life, karyotyping and targeted morphologic ultrasound examination should be offered.Isolate",
    "keywords": [
      "pediatrics",
      "medmcqa",
      "management",
      "antenatal",
      "period",
      "includes"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:medmcqa:37",
    "hfDataset": "openlifescienceai/medmcqa",
    "category": "Musculoskeletal & Dermatology",
    "topic": "Anatomy of Bone & Fracture Healing",
    "question": "What change will be seen in vertebral column in ochronosis-",
    "answer": "Answer: Calcification of disc. Ans. is 'a' i.e., Calcification of discAlkaptonuria# It is due to deficiency of homogentisate oxidase. As a result homogentisic acid (homogentisate) is excreted execessively in urine, There are three important characteristic features in alkaptonuria-Urine becomes dark after being exposed to air. It is due spontaneous oxidation of homogentisate into benzoquinone acetate, which polvmerse to form black-brown pigment alkapton which imparts a characteristic black-brown colour to urine.Alkapton deposition occurs in sclera, ear, nose, cheeks and inte",
    "keywords": [
      "orthopaedics",
      "medmcqa",
      "change",
      "seen",
      "vertebral",
      "column",
      "ochronosis-"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:medmcqa:39",
    "hfDataset": "openlifescienceai/medmcqa",
    "category": "Anatomy & Science",
    "topic": "Social & Preventive Medicine",
    "question": "Pearsonian measure of skewness -",
    "answer": "Answer: Mean - Mode/ SD. Ans. is b' i.e., Mean-Mode Measures of Skewness o There are following measures of skewness 1. Karl pearson's measure The formula for measuring skewness is divided into a) absolute measure Skewness = Mean - Mode b) relative measure The relative measure is known as the Coefficient of Skewness and is more frequently used than the absolute measure of skewness. Fuher, when a comparison between two or more distributions is involved, it is the relative measure of Skewness which is used.",
    "keywords": [
      "social & preventive medicine",
      "medmcqa",
      "pearsonian",
      "measure",
      "skewness"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:medmcqa:41",
    "hfDataset": "openlifescienceai/medmcqa",
    "category": "Anatomy & Science",
    "topic": "General anatomy",
    "question": "All of the following are features of Lymph node histology except",
    "answer": "Answer: Red pulp and White pulp are present. Red pulp and White pulp are present in spleenHistologically, a lymph node is subdivided into three regions: coex, paracoex, and medulla. All three regions have a rich supply of sinusoids, enlarged endothelially lined spaces through which lymph percolates.The afferent lymph vessels pierce the capsule on the convex surface of the node and empty their lymph into the subcapsular sinus. This sinus is continuous with the coical sinuses and delivers the lymph into the medullary sinuses, eventually to enter the efferent lymphatic vessels",
    "keywords": [
      "anatomy",
      "medmcqa",
      "features",
      "lymph",
      "node",
      "histology",
      "except"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:medmcqa:42",
    "hfDataset": "openlifescienceai/medmcqa",
    "category": "Mental Health & Neurology",
    "topic": "Cerebrum",
    "question": "During Sx for meningioma, the left paracentral lobule was injured. It would lead to paresis of",
    "answer": "Answer: Rt. Leg and perineus. Ans. is 'a' i.e Rt. Leg and perineum Paracentral lobule:On the medial surface of cerebral hemisphere, the U shaped gyrus around the end of the central sulcus is the paracentral lobule.Motor cortex is located in the precentral gyrus on the superolateral surface of the hemisphere and in the anterior part of the paracentral lobule.Stimulation in this area results in movements in the opposite half of the body.The body is represented upside down in this area.A look at the motor homunculus in Ganong will show that the leg and perineum are represented",
    "keywords": [
      "anatomy",
      "medmcqa",
      "meningioma",
      "left",
      "paracentral",
      "lobule",
      "injured",
      "would",
      "lead",
      "paresis"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:medmcqa:43",
    "hfDataset": "openlifescienceai/medmcqa",
    "category": "Cardiovascular",
    "topic": "Trauma",
    "question": "Which of the following bacterial meningitis is associated with sudural effusion?",
    "answer": "Answer: H. influenza. Chronic Subdural Empyema It may be primary infection of subdural space from sinusitis focus causing suppuration and pus formation. It can be complication of the chronic subdural haematoma. It is due to secondary bacterial infection of collected clot/fluid. Infection is from sinusitis scalp (common)/through earlier trauma wound/haematogenous. Commonly Gram positive organisms cause empyema like streptococci (viridans/milleri) but other virulent organisms like Gram negative bacteria (H.influenzae) occasionally can cause. There is coical venous thrombophle",
    "keywords": [
      "surgery",
      "medmcqa",
      "bacterial",
      "meningitis",
      "associated",
      "sudural",
      "effusion"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:medmcqa:44",
    "hfDataset": "openlifescienceai/medmcqa",
    "category": "Anatomy & Science",
    "topic": "Reversible Cell Injury",
    "question": "All of the following statements are true regarding hyperophy, except:",
    "answer": "Answer: There is an increase in the number of cells.. The increased size of the cells is due to the synthesis and assembly of additional intracellular structural components. Hyperophy refers to an increase in the size of cells, which results in an increase in the size of the affected organ. Cells capable of division may respond to stress by undergoing both hyperplasia and hyperophy. The hyperophied organ has no new cells, just larger cells.",
    "keywords": [
      "pathology",
      "medmcqa",
      "statements",
      "true",
      "regarding",
      "hyperophy",
      "except"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:medmcqa:48",
    "hfDataset": "openlifescienceai/medmcqa",
    "category": "Anatomy & Science",
    "topic": "Biosynthesis of Fatty Acids and Eicosanoids",
    "question": "In chronic alcoholism the rate limiting component for alcohol metabolism excluding enzymes is/are : (PGI Dec 2008)",
    "answer": "Answer: NAD+. Ans : B (NAD+) & C (NADPH) In chronic alcoholism rate limiting component for alcohol metabolism is NAD* & NADPHOxidation of ethanol by alcohol dehydrogenaseQ & NADQ leads to excess production of NADHSome metabolism of ethanol takes place via a cytochrome P450 dependent microsomal ethanol oxidising systme (MEOS) Q involving NADPH & O2:, This system increase in activity in chronic alcoholism & may account for the increased metabolic clearnce in this condition.Ethanol + NADPH + H+ O2 MEOS Acetaldehyde",
    "keywords": [
      "biochemistry",
      "medmcqa",
      "chronic",
      "alcoholism",
      "rate",
      "limiting",
      "component",
      "alcohol",
      "metabolism",
      "excluding"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:medmcqa:49",
    "hfDataset": "openlifescienceai/medmcqa",
    "category": "Pediatrics",
    "topic": "Other NHPs",
    "question": "Minimum level of iodine iodized salt reaching the consumer level according to iodine programme should be:-",
    "answer": "Answer: 15 ppm. National Iodine deficiency disorder programme , 1992: - National goitre control programme, 1962 is conveed to NIDDCP, 1992 - Impact indicators: Major indicator - Urinary iodine excretion levels ( generally measured in pregnant women over 24hrs) Others - Neonatal hypothyroidism , Goitre - Level of salt iodinisation: 30 ppm at production level 15 ppm at consumer level - Two-in-one salt: 40mcg iodine + 1mg iron/gm of salt MBI kits- Field Test Kits that allow Iodised salt manufacturers, quality controllers, health inspectors, social workers, NGO activists and ev",
    "keywords": [
      "social & preventive medicine",
      "medmcqa",
      "minimum",
      "level",
      "iodine",
      "iodized",
      "salt",
      "reaching",
      "consumer",
      "according"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:medmcqa:50",
    "hfDataset": "openlifescienceai/medmcqa",
    "category": "Anatomy & Science",
    "topic": "Concept of Health and Disease",
    "question": "True statement regarding specific death rates",
    "answer": "Answer: All of the above. (A1I of the above) (54- Park 20th)Specific death rates - may be (a) cause or disease specific e.g. TB, cancer, accidents (b) Related to specific groups e.g. age specific, sex specific, age and sex specific etc.* Rates can also be made specific for many others variables such as income, religion, race, housing etc.* Specific death rates can help us to identify particular groups or groups \"at risk\" for preventive action. They permit comparisons between different causes within the same populations* Specific death rates are obtained mainly in countries ",
    "keywords": [
      "social & preventive medicine",
      "medmcqa",
      "true",
      "statement",
      "regarding",
      "specific",
      "death",
      "rates"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:medmcqa:51",
    "hfDataset": "openlifescienceai/medmcqa",
    "category": "Pharmacology",
    "topic": "Communicable diseases",
    "question": "Pre-exposure prophylaxis for rabies is given on days",
    "answer": "Answer: 0, 7, 28. New recommended regimen/Schedule (New guidelines( Type of prophylaxis Regimen Post exposure Intramuscular Essen Regimen (1-1-1-1-1) Day 0,3,7,14,28 Post exposure intradermal Updated Thai Red Cross Regimen (2-2-2-0-2) Day 0,3,7,28 Post exposure in vaccinated individuals Day 0,3 Pre-exposure prophylaxis Day 0,7,21/28 Minimum potency: 2.5 IU per IM dose Zagreb regimen of rabies Vaccine (Intramuscular Post-exposure) : 1. 4-dose abbreted multisite regimen 2-0-1-0-1 (2 doses on Day 0,1 dose on Day 7, 1 dose on day 21 Ref: Park 25th edition Pgno : 297-298",
    "keywords": [
      "social & preventive medicine",
      "medmcqa",
      "pre-exposure",
      "prophylaxis",
      "rabies",
      "given",
      "days"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:medmcqa:52",
    "hfDataset": "openlifescienceai/medmcqa",
    "category": "Gastrointestinal",
    "topic": "Ophthalmology",
    "question": "Regarding Sjogren's syndrome, all are true except: September 2010",
    "answer": "Answer: Epiphora. Ans. C: Epiphora SjOgren's syndrome (also known as \"Mikulicz disease\" and \"Sicca syndrome\", is a systemic autoimmune disease in which immune cells attack and destroy the exocrine glands that produce tears and saliva SjOgren's syndrome can exist as a disorder in its own right (Primary Sjogren's syndrome) or it may develop years after the onset of an associated rheumatic disorder such as rheumatoid ahritis, systemic lupus erythematosus, scleroderma, primary biliary cirrhosis etc. (Secondary SjOgren's syndrome)",
    "keywords": [
      "ophthalmology",
      "medmcqa",
      "regarding",
      "sjogren",
      "syndrome",
      "true",
      "except",
      "september",
      "2010"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:medmcqa:54",
    "hfDataset": "openlifescienceai/medmcqa",
    "category": "Anatomy & Science",
    "topic": "Pathology",
    "question": "Splenomegaly may be a feature of: March 2013",
    "answer": "Answer: Sickle cell anemia. Ans. B i.e. Sickle cell anemia Splenomegaly Splenomegaly refers strictly to spleen enlargement, and is distinct from hyperspineism , which connotes overactive function by a spleen of any size. Splenomegaly and hypersplenism should not be confused. Each may be found separately, or they may coexist. Clinically if a spleen is palpable, it means it is enlarged as it has to undergo enlargement by at least two folds to become palpable. However, the tip of the spleen may be palpable in a newborn baby up to 3 months of age Early sickle cell anemia may pr",
    "keywords": [
      "pathology",
      "medmcqa",
      "splenomegaly",
      "feature",
      "march",
      "2013"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:medmcqa:55",
    "hfDataset": "openlifescienceai/medmcqa",
    "category": "Pharmacology",
    "topic": "Antiplatelets and Fibrinolytics",
    "question": "Gp2b3A inhibitors are all except -",
    "answer": "Answer: Prasugrel. Ans. is 'd' i.e., Prasugrel Glycoproteins lIb / IIIa inhibitorso The platelet glycoprotein mediates platelet aggregation via binding of adhesive proteins such as fibrinogen and Von Willebrand factor.o GP lib / Ilia inhibitors, inhibit platelet aggregation by blocking GPIIb / IlIa.o They are more complete inhibitors than either aspirin or clopidogrel / ticlopidinejj because they inhibit final pathway in platelet aggregation (whether it is mediated by ADP or TXA2), while aspirin blocks only TXA2 pathway and clopidogrel blocks only ADP pathway,o Drugs are -o",
    "keywords": [
      "pharmacology",
      "medmcqa",
      "gp2b3a",
      "inhibitors",
      "except"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:medmcqa:57",
    "hfDataset": "openlifescienceai/medmcqa",
    "category": "Anatomy & Science",
    "topic": "Biochemistry",
    "question": "All of the following could include the mechanism or function of oxigenases, EXCEPT:",
    "answer": "Answer: Required for carboxylation of drugs. Carboxylation is a function of carboxylase enzymes which belong to the class of 'Ligases'. It is not a function of oxygenase enzymes. Monoxygenases incorporate one atom of oxygen and play an impoant role in hydroxylation of steroids. Dioxygenases incorporate 2 atoms of oxygen into the substrate. Ref: Harper's Illustrated Biochemistry 27th Edition, Page 96, 97; Enzyme Assays: High-Throughput Screening, Genetic Selection and Fingerprinting edited by Jean-Louis Reymond, 2006, Page 85.",
    "keywords": [
      "biochemistry",
      "medmcqa",
      "could",
      "include",
      "mechanism",
      "function",
      "oxigenases",
      "except"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:medmcqa:59",
    "hfDataset": "openlifescienceai/medmcqa",
    "category": "Anatomy & Science",
    "topic": "Immunology",
    "question": "Which of the following is very difficult to induce antibody -",
    "answer": "Answer: Polysaccharide. An antigen is any substance that causes an immune system to produce antibodies against it. Antigens are usually peptides, polysaccharides or lipids. In general, molecules other than peptides (saccharides and lipids) qualify as antigens but not as immunogens since they cannot elicit an immune response on their own. Ref: Ananthanarayan & Panikers textbook of microbiology 9th edition pg:88",
    "keywords": [
      "microbiology",
      "medmcqa",
      "very",
      "difficult",
      "induce",
      "antibody"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:medmcqa:60",
    "hfDataset": "openlifescienceai/medmcqa",
    "category": "Anatomy & Science",
    "topic": "Epidemiology",
    "question": "Prevalence is a:",
    "answer": "Answer: Propoion. Tools of measurement in epidemics: - Rate = x 1000/ 10000/ 100000 ; a is pa of b - Ratio = a/b ; a is not a pa of b - Propoion = x 100 = % ; a is pa of b Prevalence = No. of all current cases of a disease at a time /Estimated total population at that time X 100 Hence, Prevalence is a propoion (Prevalence is NOT a Ratio): Numerator is a pa of denominator & is always expressed in percentage. Incidence is rate.",
    "keywords": [
      "social & preventive medicine",
      "medmcqa",
      "prevalence"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:medmcqa:61",
    "hfDataset": "openlifescienceai/medmcqa",
    "category": "Cardiovascular",
    "topic": "General",
    "question": "S2 is best appreciated in -",
    "answer": "Answer: 3rd left intercostal space. Ans. is 'a' i.e., 3rd left intercostal space o Best areas to auscultate for both components of the second heart sound (A2 and P2) are either the left sternal border at the level of second intercostal space (Pulmonic area) or the left sternal border at the level of third intercostal space (Erb s point).",
    "keywords": [
      "medicine",
      "medmcqa",
      "best",
      "appreciated"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:medmcqa:62",
    "hfDataset": "openlifescienceai/medmcqa",
    "category": "Anatomy & Science",
    "topic": "Congenital Dislocation of Hip (C.D.H.)",
    "question": "Position of limb in posterior dislocation of hip -",
    "answer": "Answer: Flexion, adduction & internal rotation. Ans. is 'b' i.e., Flexion, adduction & internal rotation Hip conditionDeformitySynovitisArthritisPosterior dislocationAnterior dislocationFemoral neck fractureIntertrochantric fractureFlexion, abduction, external rotation, apparent lengtheningFlexion, adduction, internal rotation, true shorteningFlexion, adduction, internal rotation, apparent & true shorteningFlexion, abduction, external rotation, true lengtheningExternal rotation, later adduction & flexionMarked external rotation, later adduction & flexion",
    "keywords": [
      "orthopaedics",
      "medmcqa",
      "position",
      "limb",
      "posterior",
      "dislocation"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:medmcqa:63",
    "hfDataset": "openlifescienceai/medmcqa",
    "category": "Pharmacology",
    "topic": "Complications Of Anaesthesia",
    "question": "Drug causing malignant hyperthermia:(Asked twice in the exam)",
    "answer": "Answer: Suxamethonium. Ans. b. SuxamethoniumSuxamethonium is the drug most commonly responsible for causing malignant hyperthermia.'Drugs causing malignant hyperthermia are- succinylcholine (most common cause), halothane (MC inhalational agent), iso/des/sevo/methoxy- fluranes, lignocaine, TCA, MAO inhibitors and phenothiazines.''Thiopentone and pancuronium are protective drugs for malignant hyperthermia, as these raise the triggering threshold.''In malignant hyperthermia susceptible patients, safe anesthetics are N2O, Non-depolarizing muscle relaxants (atracurium), opiates,",
    "keywords": [
      "anaesthesia",
      "medmcqa",
      "drug",
      "causing",
      "malignant",
      "hyperthermia",
      "asked",
      "twice",
      "exam"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:medmcqa:64",
    "hfDataset": "openlifescienceai/medmcqa",
    "category": "Infectious Diseases",
    "topic": "Environment and Health",
    "question": "Household insectiside used for malaria-",
    "answer": "Answer: Malathion. Ans. is 'a' i.e., Malathion* Insectisides used for control of malaria are-i) Residual sprapy-# In residual spray, spraying of houses with residual insectisides is done. Residual insectisides remains active over extended periods i.e., they have residual action even after the time of spray.# Commonly used residual insectisides are - Malathion, DDT, Lindane, propoxure (OMS-33).ToxicantDosage in g/m2Average duration of effectiveness (months)DDT1 to 26 to 12Lindane0-53Malathion23OMS-3323ii) Space spray# Space sprays are those where the insecticidal formation i",
    "keywords": [
      "social & preventive medicine",
      "medmcqa",
      "household",
      "insectiside",
      "used",
      "malaria-"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:medmcqa:65",
    "hfDataset": "openlifescienceai/medmcqa",
    "category": "Anatomy & Science",
    "topic": "G.I.T",
    "question": "False about obstructive jaundice",
    "answer": "Answer: Unconjugated bilirubin. Obstructive jaundice Most common surgical cause of obstructive jaundice is CBD stones Characterized by dark urine, pale coloured stools, icterus and Pruritus Presence of urobilinogen in urine rules out obstructive jaundice USG is the best test to differentiate medical from surgical jaundice Unconjugated bilirubin is normal Ref: Harrison's 19th edition Pg no : 1998",
    "keywords": [
      "anatomy",
      "medmcqa",
      "false",
      "obstructive",
      "jaundice"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:medmcqa:66",
    "hfDataset": "openlifescienceai/medmcqa",
    "category": "Mental Health & Neurology",
    "topic": "Head and neck",
    "question": "All of the following structure lies outside the cavernous sinus except",
    "answer": "Answer: Maxillary nerve. structures outside the sinus: 1. Superiorly: optic tract, optic chiasma, olfactory tract, internal carotid aery and anterior perforated substance. 2.inferiorly: foramen lacerum and the junction of the body and greater wing of the sphenoid bone 3.medically: hypophysis cerebri and sphenoidal air sinus 4.laterally: temporal lobe with uncus 5.below laterally: mandibular nerve 6.anteriorly: superior orbital fissure and apex of the orbit 7.posteriorly: apex of the petrous temporal and the crus cerebri of the midbrain Ref BDC volume 3:sixth edition pg 193",
    "keywords": [
      "anatomy",
      "medmcqa",
      "structure",
      "lies",
      "outside",
      "cavernous",
      "sinus",
      "except"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:medmcqa:67",
    "hfDataset": "openlifescienceai/medmcqa",
    "category": "Maternal & Reproductive",
    "topic": "Intra Uterine Growth Restriction, Intrapaum and Antepaum Fetal Surviellance",
    "question": "Which of the following is the best procedure done for intrapaum fetal monitoring:",
    "answer": "Answer: Continuous electrical fetal hea monitoring. Electrical Fetal hea monitoring is useful as: (1) Provides accurate information, (2) Helpful in diagnosing fetal distress, (3) Directs about intervention to prevent fetal death or morbidity, (4) It is superior to intermittent monitoring methods.",
    "keywords": [
      "gynaecology & obstetrics",
      "medmcqa",
      "best",
      "procedure",
      "done",
      "intrapaum",
      "fetal",
      "monitoring"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:medmcqa:68",
    "hfDataset": "openlifescienceai/medmcqa",
    "category": "Respiratory",
    "topic": "Physiology",
    "question": "Which of the following is measured by the device, Bellow's spirometer?",
    "answer": "Answer: ERV. The spirometer is a simple device for measuring gas volumes. The frequently used water spirometer, rolling seal spirometer and bellows spirometer. The last two are not water-filled and are more poable. The VT, IRV, ERV, IC, and VC can all be measured with a spirometer (as can the forced expiratory volume in 1 second , forced vital capacity , and forced expiratory flow ). The RV, the FRC, and the TLC, however, cannot be determined with a spirometer because the subject cannot exhale all the gas in the lungs. The lung volumes not measurable with spirometry can be ",
    "keywords": [
      "physiology",
      "medmcqa",
      "measured",
      "device",
      "bellow",
      "spirometer"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:medmcqa:69",
    "hfDataset": "openlifescienceai/medmcqa",
    "category": "Anatomy & Science",
    "topic": "Enterobecteriaceae",
    "question": "Which of the following is a newly emerging food poisoning organism",
    "answer": "Answer: Salmonella typhimurium. Ans: a (Salmonella typhimurium) Ref: Ananathanarayan,7th ed, p. 303Of the above given, S. typhimurium causes food poisoningSalmonella gastroenteritisS. typhimurium is the most common cause of food poisoning due to salmonella species.Incubation period--6-24 hrsFood poisoning is never caused by S. typhi. Source of transmission: poultry, meat, milk and milk products.C/F-nausea, vomiting, diarrhoea, abdominal cramps, fever.Blood culture is usually negativeNoteS. aureus is the most common cause of food poisoning in the westIP and clinical features",
    "keywords": [
      "microbiology",
      "medmcqa",
      "newly",
      "emerging",
      "food",
      "poisoning",
      "organism"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:medmcqa:70",
    "hfDataset": "openlifescienceai/medmcqa",
    "category": "Anatomy & Science",
    "topic": "Pathology",
    "question": "Atherosclerosis initiation by fibroblast plaque is mediated by injury to ?",
    "answer": "Answer: Endothelium. Ans. is 'd' i.e., Endothelium The most acceptable hypothesis for the pathogenesis of atherosclerosis is \"the response to injury hypothesis\". According to this hypothesis, atherosclerosis is a chronic inflammatory response of the aerial wall initiated by injury to endothelium. Pathogenesis of atherosclerosis Following stages occurs in the pathogenesis of Atherosclerosis: Endothelial injury Earliest stages of the development of atherosclerosis are mediated by the inflammatory cascade. Inflammation mediated injury to endothelium is the cornestone in the de",
    "keywords": [
      "pathology",
      "medmcqa",
      "atherosclerosis",
      "initiation",
      "fibroblast",
      "plaque",
      "mediated",
      "injury"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:medmcqa:71",
    "hfDataset": "openlifescienceai/medmcqa",
    "category": "Infectious Diseases",
    "topic": "Physiology",
    "question": "The WBC that is considered “second line of defence” is:",
    "answer": "Answer: Monocyte. Monocyte is considered as the second line of defence. Phagocytosis by Macrophages. Macrophages are the end-stage product of monocytes that enter the tissues from the blood. When activated by the immune system, they are much more powerful phagocytes than neutrophils, often capable of phagocytizing as many as 100 bacteria. They also have the ability to engulf much larger particles, even whole RBCs or, occasionally, malarial parasites, whereas neutrophils are not capable of phagocytizing particles much larger than bacteria. Also, after digesting particles, ma",
    "keywords": [
      "physiology",
      "medmcqa",
      "considered",
      "second",
      "line",
      "defence"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:medmcqa:72",
    "hfDataset": "openlifescienceai/medmcqa",
    "category": "Pharmacology",
    "topic": "Psychiatric Illness",
    "question": "Mark the true statement regarding use of Lithium in maniac-depressive psychosis?",
    "answer": "Answer: Can result in leucocytosis. Lithium Use : Prophylaxis of mania alone, with sedatives in acute mania. Monitoring of S. concentration is significant to know the toxicity of drug S/E of Lithium Lithium use for a long time causes benign and reversible T-wave flattening Seizures Polyuria and compensatory polydipsia Dermatitis, folliculitis, vasculitis Weight gain",
    "keywords": [
      "pharmacology",
      "medmcqa",
      "mark",
      "true",
      "statement",
      "regarding",
      "lithium",
      "maniac-depressive",
      "psychosis"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:medmcqa:73",
    "hfDataset": "openlifescienceai/medmcqa",
    "category": "Pharmacology",
    "topic": "Dental",
    "question": "Determination of Pulp vitality by pulse oximeter based on:",
    "answer": "Answer: Beer's law.. Pulse oxymetry- Based on Beer Lambert law Utilization of a probe that transmits red (640 mm) and infrared light Photo detector as a receptor site Different absorption ability of light by oxygenated and deoxygenated haemoglobin leads to changes in the amount of light differently absorbed by the vascular bed before reaching the photo detector.",
    "keywords": [
      "dental",
      "medmcqa",
      "determination",
      "pulp",
      "vitality",
      "pulse",
      "oximeter",
      "based"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:medmcqa:75",
    "hfDataset": "openlifescienceai/medmcqa",
    "category": "Pediatrics",
    "topic": "All India exam",
    "question": "All of the following are causes of congenital blindness Except",
    "answer": "Answer: Vitamin A deficiency. Causes of congenital blindness:ToxoplasmosisCongenital cataractsGenetic diseaseCongenital rubellaCongenital glaucomaUsher syndrome(Refer: Nelson's Textbook of Pediatrics, SAE, 1st edition, pg no. 318 - 319)",
    "keywords": [
      "pediatrics",
      "medmcqa",
      "congenital",
      "blindness",
      "except"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:medmcqa:76",
    "hfDataset": "openlifescienceai/medmcqa",
    "category": "Anatomy & Science",
    "topic": "Ophthalmology",
    "question": "Hypersecretory glaucoma is seen in –",
    "answer": "Answer: Epidemic dropsy. \"In epidemic dropsy, glaucoma is wide angle glaucoma, with normal chamber and angle. Outflow is within normal limits. The queous shows raised level of histamin, prostaglandin and protein suggesting that glaucoma is hypersecretory\". _ Mukherjee",
    "keywords": [
      "ophthalmology",
      "medmcqa",
      "hypersecretory",
      "glaucoma",
      "seen"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:medmcqa:77",
    "hfDataset": "openlifescienceai/medmcqa",
    "category": "Pediatrics",
    "topic": "Myasthenia Gravis and Muscular dystrophy",
    "question": "A 14-year-old girl presents with quadriparesis, facial palsy, winging of scapula and ptosis. There is h/o similar illness in father and brother but less severe. Her CPK level is also raised (500IU/L). She is probably suffering from?",
    "answer": "Answer: Scapulofaciohumeral dystrophy. Facial muscle involvement is not seen with Becker and Limb-girdle muscular dystrophy Emery Dreifuss and Becker are XLR disease so can't be present in a girl child. Hence by exclusion the diagnosis is Dx: Scapulo-Faciohumeraldystrophy. Facio-Scapulo-humeral dystrophy Autosomal dominant inheritance and has an onset in childhood or young adulthood. Facial weakness is the initial manifestation-->inability to smile, whistle or fully close the eyes. Weakness of the shoulder girdles-->makes arm elevation difficult. Scapular winging becomes ap",
    "keywords": [
      "medicine",
      "medmcqa",
      "14-year-old",
      "girl",
      "presents",
      "quadriparesis",
      "facial",
      "palsy",
      "winging",
      "scapula"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:medmcqa:78",
    "hfDataset": "openlifescienceai/medmcqa",
    "category": "Dental, Eye & Skin Care",
    "topic": "Anatomy",
    "question": "Which of the following is true statement regarding human eye",
    "answer": "Answer: Normal eye medium will permit wavelength of 400- 700 nm. Ans. b (normal rye medium will permit wavelength of 400- 700 ntn) Ref: yanoff 3rd ed p 383, internet sitesCornea and lens act as special filters absorbing the more energetic wavelength of the electromagnetic spectrum that can damage the retina. Cornea absorbs wavelength below 295nm where as lens absorbs strongly in the long U V B (300 - 315) and most of the UV A (315 - 400) wave-lengths. Eye light transmittance is relatively high in the 400nm-700nm range.",
    "keywords": [
      "ophthalmology",
      "medmcqa",
      "true",
      "statement",
      "regarding",
      "human"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:medmcqa:79",
    "hfDataset": "openlifescienceai/medmcqa",
    "category": "Mental Health & Neurology",
    "topic": "Surgery",
    "question": "Which of the following muscle is not a hybrid muscle",
    "answer": "Answer: Extensor digitorum. Extensor digitorum Hybrid muscles are the muscles having more than one nerve supply Pctoralis major: lateral & medial pectoral nerves Brachialis: additional proprioceptive fibres from radial nerve, in addition to its muscular nerve, musculocutaneous nerve. Extensor digitorum is supplied by the posterior interosseous nerve only.",
    "keywords": [
      "surgery",
      "medmcqa",
      "muscle",
      "hybrid"
    ],
    "preferredStyle": "clinician_differential"
  },
  {
    "id": "hf:sciq:0",
    "hfDataset": "allenai/sciq",
    "category": "Anatomy & Science",
    "topic": "What type of organism is commonly used in preparation of foods such as cheese and yogurt",
    "question": "What type of organism is commonly used in preparation of foods such as cheese and yogurt?",
    "answer": "mesophilic organisms. Mesophiles grow best in moderate temperature, typically between 25°C and 40°C (77°F and 104°F). Mesophiles are often found living in or on the bodies of humans or other animals. The optimal growth temperature of many pathogenic mesophiles is 37°C (98°F), the normal human body temperature. Mesophilic organisms have important uses in food preparation, including cheese, yogurt, beer and wine.",
    "keywords": [
      "mesophilic organisms",
      "science",
      "type",
      "organism",
      "commonly",
      "used",
      "preparation",
      "foods",
      "such",
      "cheese"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:sciq:1",
    "hfDataset": "allenai/sciq",
    "category": "Anatomy & Science",
    "topic": "What phenomenon makes global winds blow northeast to southwest or the reverse in the northern h",
    "question": "What phenomenon makes global winds blow northeast to southwest or the reverse in the northern hemisphere and northwest to southeast or the reverse in the southern hemisphere?",
    "answer": "coriolis effect. Without Coriolis Effect the global winds would blow north to south or south to north. But Coriolis makes them blow northeast to southwest or the reverse in the Northern Hemisphere. The winds blow northwest to southeast or the reverse in the southern hemisphere.",
    "keywords": [
      "coriolis effect",
      "science",
      "phenomenon",
      "makes",
      "global",
      "winds",
      "blow",
      "northeast",
      "southwest",
      "reverse"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:sciq:2",
    "hfDataset": "allenai/sciq",
    "category": "Anatomy & Science",
    "topic": "Changes from a less-ordered state to a more-ordered state (such as a liquid to a solid) are alw",
    "question": "Changes from a less-ordered state to a more-ordered state (such as a liquid to a solid) are always what?",
    "answer": "exothermic. Summary Changes of state are examples of phase changes, or phase transitions. All phase changes are accompanied by changes in the energy of a system. Changes from a more-ordered state to a less-ordered state (such as a liquid to a gas) areendothermic. Changes from a less-ordered state to a more-ordered state (such as a liquid to a solid) are always exothermic. The conversion of a solid to a liquid is called fusion (or melting). The energy required to melt 1 mol of a substance is its enthalpy of fusion (ΔHfus). The energy change required to va",
    "keywords": [
      "exothermic",
      "science",
      "changes",
      "less-ordered",
      "state",
      "more-ordered",
      "such",
      "liquid",
      "solid",
      "always"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:sciq:3",
    "hfDataset": "allenai/sciq",
    "category": "Anatomy & Science",
    "topic": "What is the least dangerous radioactive decay",
    "question": "What is the least dangerous radioactive decay?",
    "answer": "alpha decay. All radioactive decay is dangerous to living things, but alpha decay is the least dangerous.",
    "keywords": [
      "alpha decay",
      "science",
      "least",
      "dangerous",
      "radioactive",
      "decay"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:sciq:4",
    "hfDataset": "allenai/sciq",
    "category": "Anatomy & Science",
    "topic": "Kilauea in hawaii is the world’s most continuously active volcano. very active volcanoes charac",
    "question": "Kilauea in hawaii is the world’s most continuously active volcano. very active volcanoes characteristically eject red-hot rocks and lava rather than this?",
    "answer": "smoke and ash. Example 3.5 Calculating Projectile Motion: Hot Rock Projectile Kilauea in Hawaii is the world’s most continuously active volcano. Very active volcanoes characteristically eject red-hot rocks and lava rather than smoke and ash. Suppose a large rock is ejected from the volcano with a speed of 25.0 m/s and at an angle 35.0º above the horizontal, as shown in Figure 3.40. The rock strikes the side of the volcano at an altitude 20.0 m lower than its starting point. (a) Calculate the time it takes the rock to follow this path. (b) What are the ma",
    "keywords": [
      "smoke and ash",
      "science",
      "kilauea",
      "hawaii",
      "world",
      "continuously",
      "active",
      "volcano",
      "very",
      "volcanoes"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:sciq:5",
    "hfDataset": "allenai/sciq",
    "category": "Anatomy & Science",
    "topic": "When a meteoroid reaches earth, what is the remaining object called",
    "question": "When a meteoroid reaches earth, what is the remaining object called?",
    "answer": "meteorite. Meteoroids are smaller than asteroids, ranging from the size of boulders to the size of sand grains. When meteoroids enter Earth’s atmosphere, they vaporize, creating a trail of glowing gas called a meteor. If any of the meteoroid reaches Earth, the remaining object is called a meteorite.",
    "keywords": [
      "meteorite",
      "science",
      "meteoroid",
      "reaches",
      "earth",
      "remaining",
      "object",
      "called"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:sciq:6",
    "hfDataset": "allenai/sciq",
    "category": "Respiratory",
    "topic": "What kind of a reaction occurs when a substance reacts quickly with oxygen",
    "question": "What kind of a reaction occurs when a substance reacts quickly with oxygen?",
    "answer": "combustion reaction. A combustion reaction occurs when a substance reacts quickly with oxygen (O 2 ). For example, in the Figure below , charcoal is combining with oxygen. Combustion is commonly called burning, and the substance that burns is usually referred to as fuel. The products of a complete combustion reaction include carbon dioxide (CO 2 ) and water vapor (H 2 O). The reaction typically gives off heat and light as well. The general equation for a complete combustion reaction is:.",
    "keywords": [
      "combustion reaction",
      "science",
      "kind",
      "reaction",
      "occurs",
      "substance",
      "reacts",
      "quickly",
      "oxygen"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:sciq:7",
    "hfDataset": "allenai/sciq",
    "category": "Anatomy & Science",
    "topic": "Organisms categorized by what species descriptor demonstrate a version of allopatric speciation",
    "question": "Organisms categorized by what species descriptor demonstrate a version of allopatric speciation and have limited regions of overlap with one another, but where they overlap they interbreed successfully?.",
    "answer": "ring species. Ring species Ring species demonstrate a version of allopatric speciation. Imagine populations of the species A. Over the geographic range of A there exist a number of subpopulations. These subpopulations (A1 to A5) and (Aa to Ae) have limited regions of overlap with one another but where they overlap they interbreed successfully. But populations A5 and Ae no longer interbreed successfully – are these populations separate species? In this case, there is no clear-cut answer, but it is likely that in the link between the various populations wi",
    "keywords": [
      "ring species",
      "science",
      "organisms",
      "categorized",
      "species",
      "descriptor",
      "demonstrate",
      "version",
      "allopatric",
      "speciation"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:sciq:8",
    "hfDataset": "allenai/sciq",
    "category": "Anatomy & Science",
    "topic": "Alpha emission is a type of what",
    "question": "Alpha emission is a type of what?",
    "answer": "radioactivity. One type of radioactivity is alpha emission. What is an alpha particle? What happens to an alpha particle after it is emitted from an unstable nucleus?.",
    "keywords": [
      "radioactivity",
      "science",
      "alpha",
      "emission",
      "type"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:sciq:9",
    "hfDataset": "allenai/sciq",
    "category": "Anatomy & Science",
    "topic": "What is the stored food in a seed called",
    "question": "What is the stored food in a seed called?",
    "answer": "endosperm. The stored food in a seed is called endosperm . It nourishes the embryo until it can start making food on its own.",
    "keywords": [
      "endosperm",
      "science",
      "stored",
      "food",
      "seed",
      "called"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:sciq:10",
    "hfDataset": "allenai/sciq",
    "category": "Anatomy & Science",
    "topic": "Zinc is more easily oxidized than iron because zinc has a lower reduction potential. since zinc",
    "question": "Zinc is more easily oxidized than iron because zinc has a lower reduction potential. since zinc has a lower reduction potential, it is a more what?",
    "answer": "active metal. One way to keep iron from corroding is to keep it painted. The layer of paint prevents the water and oxygen necessary for rust formation from coming into contact with the iron. As long as the paint remains intact, the iron is protected from corrosion. Other strategies include alloying the iron with other metals. For example, stainless steel is mostly iron with a bit of chromium. The chromium tends to collect near the surface, where it forms an oxide layer that protects the iron. Zinc-plated or galvanized iron uses a different strategy. Zinc",
    "keywords": [
      "active metal",
      "science",
      "zinc",
      "more",
      "easily",
      "oxidized",
      "than",
      "iron",
      "because",
      "lower"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:sciq:11",
    "hfDataset": "allenai/sciq",
    "category": "Anatomy & Science",
    "topic": "What is controlled by both genes and experiences in a given envionment",
    "question": "What is controlled by both genes and experiences in a given envionment?",
    "answer": "animal behaviors. Most animal behaviors are controlled by both genes and experiences in a given environment.",
    "keywords": [
      "animal behaviors",
      "science",
      "controlled",
      "both",
      "genes",
      "experiences",
      "given",
      "envionment"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:sciq:12",
    "hfDataset": "allenai/sciq",
    "category": "Anatomy & Science",
    "topic": "What tells you how much of the food you should eat to get the nutrients listed on the label",
    "question": "What tells you how much of the food you should eat to get the nutrients listed on the label?",
    "answer": "serving size. The information listed at the right of the label tells you what to look for. At the top of the label, look for the serving size. The serving size tells you how much of the food you should eat to get the nutrients listed on the label. A cup of food from the label pictured below is a serving. The calories in one serving are listed next. In this food, there are 250 calories per serving.",
    "keywords": [
      "serving size",
      "science",
      "tells",
      "much",
      "food",
      "should",
      "nutrients",
      "listed",
      "label"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:sciq:13",
    "hfDataset": "allenai/sciq",
    "category": "Anatomy & Science",
    "topic": "What are used to write nuclear equations for radioactive decay",
    "question": "What are used to write nuclear equations for radioactive decay?",
    "answer": "nuclear symbols. Nuclear symbols are used to write nuclear equations for radioactive decay. Let’s consider the example of the beta-minus decay of thorium-234 to protactinium-234. This reaction is represented by the equation:.",
    "keywords": [
      "nuclear symbols",
      "science",
      "used",
      "write",
      "nuclear",
      "equations",
      "radioactive",
      "decay"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:sciq:14",
    "hfDataset": "allenai/sciq",
    "category": "Anatomy & Science",
    "topic": "What is controlled by regulatory proteins that bind to regulatory elements on dna",
    "question": "What is controlled by regulatory proteins that bind to regulatory elements on dna?",
    "answer": "gene transcription. Gene transcription is controlled by regulatory proteins that bind to regulatory elements on DNA. The proteins usually either activate or repress transcription.",
    "keywords": [
      "gene transcription",
      "science",
      "controlled",
      "regulatory",
      "proteins",
      "bind",
      "elements"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:sciq:15",
    "hfDataset": "allenai/sciq",
    "category": "Respiratory",
    "topic": "Boron only occurs naturally in compounds with what element",
    "question": "Boron only occurs naturally in compounds with what element?",
    "answer": "oxygen. Occurrence, Preparation, and Compounds of Boron and Silicon Boron constitutes less than 0.001% by weight of the earth’s crust. In nature, it only occurs in compounds with oxygen. Boron is widely distributed in volcanic regions as boric acid, B(OH)3, and in dry lake regions, including the desert areas of California, as borates and salts of boron oxyacids, such as borax, Na2B4O7⋅10H2O. Elemental boron is chemically inert at room temperature, reacting with only fluorine and oxygen to form boron trifluoride, BF3, and boric oxide, B2O3, respectively. ",
    "keywords": [
      "oxygen",
      "science",
      "boron",
      "only",
      "occurs",
      "naturally",
      "compounds",
      "element"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:sciq:16",
    "hfDataset": "allenai/sciq",
    "category": "Anatomy & Science",
    "topic": "What organ systems link exchange surfaces with cells throughout the body",
    "question": "What organ systems link exchange surfaces with cells throughout the body?",
    "answer": "circulatory. 42.1 Circulatory systems link exchange surfaces with cells throughout the body.",
    "keywords": [
      "circulatory",
      "science",
      "organ",
      "systems",
      "link",
      "exchange",
      "surfaces",
      "cells",
      "throughout",
      "body"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:sciq:17",
    "hfDataset": "allenai/sciq",
    "category": "Anatomy & Science",
    "topic": "What occurs when the immune system attacks a harmless substance that enters the body from the o",
    "question": "What occurs when the immune system attacks a harmless substance that enters the body from the outside?",
    "answer": "allergy. An allergy occurs when the immune system attacks a harmless substance that enters the body from the outside. A substance that causes an allergy is called an allergen. It is the immune system, not the allergen, that causes the symptoms of an allergy.",
    "keywords": [
      "allergy",
      "science",
      "occurs",
      "immune",
      "system",
      "attacks",
      "harmless",
      "substance",
      "enters",
      "body"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:sciq:18",
    "hfDataset": "allenai/sciq",
    "category": "Anatomy & Science",
    "topic": "Fertilization is the union of a sperm and egg, resulting in the formation of what",
    "question": "Fertilization is the union of a sperm and egg, resulting in the formation of what?",
    "answer": "a zygote. Fertilization is the union of a sperm and egg, resulting in the formation of a zygote.",
    "keywords": [
      "a zygote",
      "science",
      "fertilization",
      "union",
      "sperm",
      "resulting",
      "formation"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:sciq:19",
    "hfDataset": "allenai/sciq",
    "category": "Nature & Ecology",
    "topic": "The plants alternation between haploid and diploud generations allow it to do what",
    "question": "The plants alternation between haploid and diploud generations allow it to do what?",
    "answer": "reproduce asexually and sexually. All plants have a characteristic life cycle that includes alternation of generations . Plants alternate between haploid and diploid generations. Alternation of generations allows for both asexual and sexual reproduction. Asexual reproduction with spores produces haploid individuals called gametophytes . Sexual reproduction with gametes and fertilization produces diploid individuals called sporophytes . A typical plant’s life cycle is diagrammed in Figure below .",
    "keywords": [
      "reproduce asexually and sexually",
      "science",
      "plants",
      "alternation",
      "haploid",
      "diploud",
      "generations",
      "allow"
    ],
    "preferredStyle": "nature_narrative"
  },
  {
    "id": "hf:sciq:20",
    "hfDataset": "allenai/sciq",
    "category": "Anatomy & Science",
    "topic": "Most of the chemical reactions in the body are facilitated by what",
    "question": "Most of the chemical reactions in the body are facilitated by what?",
    "answer": "enzymes. Enzymes are critical to the body’s healthy functioning. They assist, for example, with the breakdown of food and its conversion to energy. In fact, most of the chemical reactions in the body are facilitated by enzymes.",
    "keywords": [
      "enzymes",
      "science",
      "chemical",
      "reactions",
      "body",
      "facilitated"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:sciq:22",
    "hfDataset": "allenai/sciq",
    "category": "Anatomy & Science",
    "topic": "Cutting down on the use of chemical fertilizers and preserving wetlands are ways to prevent wha",
    "question": "Cutting down on the use of chemical fertilizers and preserving wetlands are ways to prevent what \"unlivable\" regions in bodies of water?",
    "answer": "dead zones. Cutting down on the use of chemical fertilizers is one way to prevent dead zones in bodies of water. Preserving wetlands is also important. Wetlands are habitats such as swamps, marshes, and bogs where the ground is soggy or covered with water much of the year. Wetlands slow down and filter runoff before it reaches bodies of water. Wetlands also provide breeding grounds for many different species of organisms.",
    "keywords": [
      "dead zones",
      "science",
      "cutting",
      "down",
      "chemical",
      "fertilizers",
      "preserving",
      "wetlands",
      "ways",
      "prevent"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:sciq:23",
    "hfDataset": "allenai/sciq",
    "category": "Anatomy & Science",
    "topic": "Which muscles allow your fingers to also make precise movements for actions",
    "question": "Which muscles allow your fingers to also make precise movements for actions?",
    "answer": "intrinsic muscles. Intrinsic Muscles of the Hand The intrinsic muscles of the hand both originate and insert within it (Figure 11.28). These muscles allow your fingers to also make precise movements for actions, such as typing or writing. These muscles are divided into three groups. The thenar muscles are on the radial aspect of the palm. The hypothenar muscles are on the medial aspect of the palm, and the intermediate muscles are midpalmar. The thenar muscles include the abductor pollicis brevis, opponens pollicis, flexor pollicis brevis, and the adduct",
    "keywords": [
      "intrinsic muscles",
      "science",
      "muscles",
      "allow",
      "fingers",
      "also",
      "make",
      "precise",
      "movements",
      "actions"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:sciq:24",
    "hfDataset": "allenai/sciq",
    "category": "Anatomy & Science",
    "topic": "Testing what usually requires making observations or performing experiments",
    "question": "Testing what usually requires making observations or performing experiments?",
    "answer": "hypothesis. Usually, testing a hypothesis requires making observations or performing experiments. In this case, we will look into existing scientific literature to see if either of these hypotheses can be disproved, or if one or both can be supported by the data.",
    "keywords": [
      "hypothesis",
      "science",
      "testing",
      "usually",
      "requires",
      "making",
      "observations",
      "performing",
      "experiments"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:sciq:25",
    "hfDataset": "allenai/sciq",
    "category": "Anatomy & Science",
    "topic": "This sharing of electrons produces what is known as a covalent bond. covalent bonds are ~20 to ",
    "question": "This sharing of electrons produces what is known as a covalent bond. covalent bonds are ~20 to 50 times stronger than what?",
    "answer": "van der waals interactions. any other electron, they become a part of the molecule’s electron system.204 This sharing of electrons produces what is known as a covalent bond. Covalent bonds are ~20 to 50 times stronger than van der Waals interactions. What exactly does that mean? Basically, it takes 20 to 50 times more energy to break a covalent bond compared to a van der Waals interaction. While the bonded form of atoms in a molecule is always more stable than the unbounded form, it may not be stable enough to withstand the energy delivered through colli",
    "keywords": [
      "van der waals interactions",
      "science",
      "sharing",
      "electrons",
      "produces",
      "known",
      "covalent",
      "bond",
      "bonds",
      "times"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:sciq:26",
    "hfDataset": "allenai/sciq",
    "category": "Respiratory",
    "topic": "Water molecules move about continuously due to what type of energy",
    "question": "Water molecules move about continuously due to what type of energy?",
    "answer": "kinetic. Water molecules move about continuously due to their kinetic energy. When a crystal of sodium chloride is placed into water, the water’s molecules collide with the crystal lattice. Recall that the crystal lattice is composed of alternating positive and negative ions. Water is attracted to the sodium chloride crystal because water is polar and has both a positive and a negative end. The positively charged sodium ions in the crystal attract the oxygen end of the water molecules because they are partially negative. The negatively charged chloride i",
    "keywords": [
      "kinetic",
      "science",
      "water",
      "molecules",
      "move",
      "continuously",
      "type",
      "energy"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:sciq:27",
    "hfDataset": "allenai/sciq",
    "category": "Anatomy & Science",
    "topic": "A small scale version of what type of map displays individual rock units",
    "question": "A small scale version of what type of map displays individual rock units?",
    "answer": "geologic map. Geologic maps display rock units and geologic features. A small scale map displays individual rock units while a large scale map shows geologic provinces.",
    "keywords": [
      "geologic map",
      "science",
      "small",
      "scale",
      "version",
      "type",
      "displays",
      "individual",
      "rock",
      "units"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:sciq:28",
    "hfDataset": "allenai/sciq",
    "category": "Anatomy & Science",
    "topic": "What is defined as a change in the inherited traits of organisms over time",
    "question": "What is defined as a change in the inherited traits of organisms over time?",
    "answer": "evolution. One idea is that evolution happens. Evolution is a change in the inherited traits of organisms over time. Living things have changed as descendants diverged from common ancestors in the past.",
    "keywords": [
      "evolution",
      "science",
      "defined",
      "change",
      "inherited",
      "traits",
      "organisms",
      "over",
      "time"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:sciq:29",
    "hfDataset": "allenai/sciq",
    "category": "Anatomy & Science",
    "topic": "What hormone, which is associated with luteinizing hormone and male sexuality, helps bring abou",
    "question": "What hormone, which is associated with luteinizing hormone and male sexuality, helps bring about physical changes in puberty?",
    "answer": "testosterone. What causes puberty to begin? The hypothalamus in the brain “tells” the pituitary gland to secrete hormones that target the testes. The main pituitary hormone involved is luteinizing hormone (LH) . It stimulates the testes to secrete testosterone. Testosterone, in turn, promotes protein synthesis and growth. It brings about most of the physical changes of puberty, some of which are shown in Figure below . In addition to the changes shown below, during puberty male facial hair begins to grow, the shoulders broaden, and the male voice deepens",
    "keywords": [
      "testosterone",
      "science",
      "hormone",
      "associated",
      "luteinizing",
      "male",
      "sexuality",
      "helps",
      "bring",
      "physical"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:sciq:30",
    "hfDataset": "allenai/sciq",
    "category": "Anatomy & Science",
    "topic": "Where do angiosperms produce seeds in flowers",
    "question": "Where do angiosperms produce seeds in flowers?",
    "answer": "ovaries. Seed plants called angiosperms produce seeds in the ovaries of flowers.",
    "keywords": [
      "ovaries",
      "science",
      "angiosperms",
      "produce",
      "seeds",
      "flowers"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:sciq:31",
    "hfDataset": "allenai/sciq",
    "category": "Anatomy & Science",
    "topic": "In order to create food, what do photosynthetic protists use",
    "question": "In order to create food, what do photosynthetic protists use?",
    "answer": "light energy. Photosynthetic protists use light energy to make food. They are major producers in aquatic ecosystems.",
    "keywords": [
      "light energy",
      "science",
      "order",
      "create",
      "food",
      "photosynthetic",
      "protists"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:sciq:32",
    "hfDataset": "allenai/sciq",
    "category": "Endocrinology",
    "topic": "What type of vertebrates are birds",
    "question": "What type of vertebrates are birds?",
    "answer": "endothermic tetrapod. Birds are endothermic tetrapod vertebrates. They are bipedal, which means they walk on two legs. Birds also lay amniotic eggs, and the eggs have hard, calcium carbonate shells. Although birds are the most recent class of vertebrates to evolve, they are now the most numerous vertebrates on Earth. Why have birds been so successful? What traits allowed them to increase and diversify so rapidly?.",
    "keywords": [
      "endothermic tetrapod",
      "science",
      "type",
      "vertebrates",
      "birds"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:sciq:33",
    "hfDataset": "allenai/sciq",
    "category": "Anatomy & Science",
    "topic": "What type of ions do ionic compounds contain",
    "question": "What type of ions do ionic compounds contain?",
    "answer": "positive and negative. An ionic compound contains positive and negative ions.",
    "keywords": [
      "positive and negative",
      "science",
      "type",
      "ions",
      "ionic",
      "compounds",
      "contain"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:sciq:35",
    "hfDataset": "allenai/sciq",
    "category": "Anatomy & Science",
    "topic": "The cells of all eukarya have a what",
    "question": "The cells of all eukarya have a what?",
    "answer": "nucleus. Some Eukarya are also single-celled, but many are multicellular. Some have a cell wall; others do not. However, the cells of all Eukarya have a nucleus and other organelles.",
    "keywords": [
      "nucleus",
      "science",
      "cells",
      "eukarya"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:sciq:36",
    "hfDataset": "allenai/sciq",
    "category": "Nature & Ecology",
    "topic": "What type of plate boundaries produce huge mountain ranges in the ocean basin",
    "question": "What type of plate boundaries produce huge mountain ranges in the ocean basin?",
    "answer": "divergent. Divergent plate boundaries produce huge mountain ranges under water in every ocean basin.",
    "keywords": [
      "divergent",
      "science",
      "type",
      "plate",
      "boundaries",
      "produce",
      "huge",
      "mountain",
      "ranges",
      "ocean"
    ],
    "preferredStyle": "nature_narrative"
  },
  {
    "id": "hf:sciq:37",
    "hfDataset": "allenai/sciq",
    "category": "Endocrinology",
    "topic": "Interstitial carbides are produced by the reaction of most transition metals at high temperatur",
    "question": "Interstitial carbides are produced by the reaction of most transition metals at high temperatures with what element?",
    "answer": "carbon. temperatures with electropositive metals such as those of groups 1 and 2 and aluminum produces ionic carbides, which contain discrete metal cations and carbon anions. The identity of the anions depends on the size of the second element. For example, smaller elements such as beryllium and aluminum give methides such as Be2C and Al4C3, which formally contain the C4− ion derived from methane (CH4) by losing all four H atoms as protons. In contrast, larger metals such as sodium and calcium give carbides with stoichiometries of Na2C2 and CaC2. Because",
    "keywords": [
      "carbon",
      "science",
      "interstitial",
      "carbides",
      "produced",
      "reaction",
      "transition",
      "metals",
      "high",
      "temperatures"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:sciq:38",
    "hfDataset": "allenai/sciq",
    "category": "Nature & Ecology",
    "topic": "Fungus-like protist saprobes play what role in a food chain and are specialized to absorb nutri",
    "question": "Fungus-like protist saprobes play what role in a food chain and are specialized to absorb nutrients from nonliving organic matter, such as dead organisms or their wastes?",
    "answer": "decomposers. Agents of Decomposition The fungus-like protist saprobes are specialized to absorb nutrients from nonliving organic matter, such as dead organisms or their wastes. For instance, many types of oomycetes grow on dead animals or algae. Saprobic protists have the essential function of returning inorganic nutrients to the soil and water. This process allows for new plant growth, which in turn generates sustenance for other organisms along the food chain. Indeed, without saprobe species, such as protists, fungi, and bacteria, life would cease to e",
    "keywords": [
      "decomposers",
      "science",
      "fungus-like",
      "protist",
      "saprobes",
      "food",
      "chain",
      "specialized",
      "absorb",
      "nutrients"
    ],
    "preferredStyle": "nature_narrative"
  },
  {
    "id": "hf:sciq:39",
    "hfDataset": "allenai/sciq",
    "category": "Anatomy & Science",
    "topic": "What are the sites of protein synthesis or assembly",
    "question": "What are the sites of protein synthesis or assembly?",
    "answer": "ribosomes. Ribosomes are small organelles and are the sites of protein synthesis (or assembly). They are made of ribosomal protein and ribosomal RNA, and are found in both eukaryotic and prokaryotic cells. Unlike other organelles, ribosomes are not surrounded by a membrane. Each ribosome has two parts, a large and a small subunit, as shown in Figure below . The subunits are attached to one another. Ribosomes can be found alone or in groups within the cytoplasm. Some ribosomes are attached to the endoplasmic reticulum (ER) (as shown in Figure below ), and",
    "keywords": [
      "ribosomes",
      "science",
      "sites",
      "protein",
      "synthesis",
      "assembly"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:sciq:40",
    "hfDataset": "allenai/sciq",
    "category": "Anatomy & Science",
    "topic": "What must replicate in the cell cycle before meiosis i takes place",
    "question": "What must replicate in the cell cycle before meiosis i takes place?",
    "answer": "dna. Meiosis I begins after DNA replicates during interphase of the cell cycle. In both meiosis I and meiosis II , cells go through the same four phases as mitosis - prophase, metaphase, anaphase and telophase. However, there are important differences between meiosis I and mitosis. The eight stages of meiosis are summarized below. The stages will be described for a human cell, starting with 46 chromosomes.",
    "keywords": [
      "dna",
      "science",
      "must",
      "replicate",
      "cell",
      "cycle",
      "before",
      "meiosis",
      "takes",
      "place"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:sciq:41",
    "hfDataset": "allenai/sciq",
    "category": "Anatomy & Science",
    "topic": "What phenomenon is primarily the result of plate tectonic motions",
    "question": "What phenomenon is primarily the result of plate tectonic motions?",
    "answer": "earthquake. Earthquakes are primarily the result of plate tectonic motions. What type of stress would cause earthquakes at each of the three types of plate boundaries?.",
    "keywords": [
      "earthquake",
      "science",
      "phenomenon",
      "primarily",
      "result",
      "plate",
      "tectonic",
      "motions"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:sciq:42",
    "hfDataset": "allenai/sciq",
    "category": "Anatomy & Science",
    "topic": "What is a group of neuron cell bodies in the periphery called",
    "question": "What is a group of neuron cell bodies in the periphery called?",
    "answer": "ganglion. Ganglia A ganglion is a group of neuron cell bodies in the periphery. Ganglia can be categorized, for the most part, as either sensory ganglia or autonomic ganglia, referring to their primary functions. The most common type of sensory ganglion is a dorsal (posterior) root ganglion. These ganglia are the cell bodies of neurons with axons that are sensory endings in the periphery, such as in the skin, and that extend into the CNS through the dorsal nerve root. The ganglion is an enlargement of the nerve root. Under microscopic inspection, it can ",
    "keywords": [
      "ganglion",
      "science",
      "group",
      "neuron",
      "cell",
      "bodies",
      "periphery",
      "called"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:sciq:44",
    "hfDataset": "allenai/sciq",
    "category": "Anatomy & Science",
    "topic": "Gases are most ideal at high temperature and what pressure",
    "question": "Gases are most ideal at high temperature and what pressure?",
    "answer": "low. Under what conditions then, do gases behave least ideally? When a gas is put under high pressure, its molecules are forced closer together as the empty space between the particles is diminished. A decrease in the empty space means that the assumption that the volume of the particles themselves is negligible is less valid. When a gas is cooled, the decrease in kinetic energy of the particles causes them to slow down. If the particles are moving at slower speeds, the attractive forces between them are more prominent. Another way to view it is that con",
    "keywords": [
      "low",
      "science",
      "gases",
      "ideal",
      "high",
      "temperature",
      "pressure"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:sciq:45",
    "hfDataset": "allenai/sciq",
    "category": "Anatomy & Science",
    "topic": "Hard igneous rocks and easily dissolved sedimentary rocks respond very differently to what natu",
    "question": "Hard igneous rocks and easily dissolved sedimentary rocks respond very differently to what natural force?",
    "answer": "weathering. Each type of rock weathers in its own way. Certain types of rock are very resistant to weathering. Igneous rocks tend to weather slowly because they are hard. Water cannot easily penetrate them. Granite is a very stable igneous rock. Other types of rock are easily weathered because they dissolve easily in weak acids. Limestone is a sedimentary rock that dissolves easily. When softer rocks wear away, the more resistant rocks form ridges or hills.",
    "keywords": [
      "weathering",
      "science",
      "hard",
      "igneous",
      "rocks",
      "easily",
      "dissolved",
      "sedimentary",
      "respond",
      "very"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:sciq:46",
    "hfDataset": "allenai/sciq",
    "category": "Endocrinology",
    "topic": "A diet rich in calcium and what vitamin may reduce the risk of osteoporosis and related bone fr",
    "question": "A diet rich in calcium and what vitamin may reduce the risk of osteoporosis and related bone fractures?",
    "answer": "vitamin d. Skeletal system problems include osteoporosis, bone fractures, and ligament sprains. A diet rick in calcium and vitamin D may reduce the risk of osteoporosis and related bone fractures. Following safe practices may also reduce the risk of fractures as well as sprains.",
    "keywords": [
      "vitamin d",
      "science",
      "diet",
      "rich",
      "calcium",
      "vitamin",
      "reduce",
      "risk",
      "osteoporosis",
      "related"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:sciq:47",
    "hfDataset": "allenai/sciq",
    "category": "Respiratory",
    "topic": "How many people die from air pollution each year",
    "question": "How many people die from air pollution each year?",
    "answer": "22 million. Air pollution is harmful to human beings and other living things. About 22 million people die from air pollution each year. Breathing polluted air increases the risk of developing lung diseases such as asthma and lung cancer. Breathing bad air also increases the chances of dying from other diseases. Children are most likely to be affected by air pollution. That’s because their lungs are still developing and growing. Children also take in more air for their size than adults do. Some air pollutants damage the environment as well as the health o",
    "keywords": [
      "22 million",
      "science",
      "many",
      "people",
      "pollution",
      "each",
      "year"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:sciq:48",
    "hfDataset": "allenai/sciq",
    "category": "Anatomy & Science",
    "topic": "What substances serve as catalysts in most of the biochemical reactions that take place in orga",
    "question": "What substances serve as catalysts in most of the biochemical reactions that take place in organisms?",
    "answer": "enzymes. Enzymes are involved in most of the biochemical reactions that take place in organisms. About 4,000 such reactions are known to be catalyzed by enzymes, but the number may be even higher. Enzymes allow reactions to occur at the rate necessary for life.",
    "keywords": [
      "enzymes",
      "science",
      "substances",
      "serve",
      "catalysts",
      "biochemical",
      "reactions",
      "take",
      "place",
      "organisms"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:sciq:49",
    "hfDataset": "allenai/sciq",
    "category": "Anatomy & Science",
    "topic": "The formation of an amalgam allows the metal to react with what",
    "question": "The formation of an amalgam allows the metal to react with what?",
    "answer": "air and water. The metals of group 13 (Al, Ga, In, and Tl) are all reactive. However, passivation occurs as a tough, hard, thin film of the metal oxide forms upon exposure to air. Disruption of this film may counter the passivation, allowing the metal to react. One way to disrupt the film is to expose the passivated metal to mercury. Some of the metal dissolves in the mercury to form an amalgam, which sheds the protective oxide layer to expose the metal to further reaction. The formation of an amalgam allows the metal to react with air and water.",
    "keywords": [
      "air and water",
      "science",
      "formation",
      "amalgam",
      "allows",
      "metal",
      "react"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:sciq:50",
    "hfDataset": "allenai/sciq",
    "category": "Anatomy & Science",
    "topic": "A pulley changes the direction of the force t exerted by the cord without changing its what",
    "question": "A pulley changes the direction of the force t exerted by the cord without changing its what?",
    "answer": "magnitude. automobile axle drives a wheel, which has a much larger diameter than the axle. The MA is less than 1. (c) An ordinary pulley is used to lift a heavy load. The pulley changes the direction of the force T exerted by the cord without changing its magnitude. Hence, this machine has an MA of 1.",
    "keywords": [
      "magnitude",
      "science",
      "pulley",
      "changes",
      "direction",
      "force",
      "exerted",
      "cord",
      "without",
      "changing"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:sciq:51",
    "hfDataset": "allenai/sciq",
    "category": "Pharmacology",
    "topic": "What is the name of the small bumps that contain taste buds and covers the tongue",
    "question": "What is the name of the small bumps that contain taste buds and covers the tongue?",
    "answer": "papillae. Figure 14.3 The Tongue The tongue is covered with small bumps, called papillae, which contain taste buds that are sensitive to chemicals in ingested food or drink. Different types of papillae are found in different regions of the tongue. The taste buds contain specialized gustatory receptor cells that respond to chemical stimuli dissolved in the saliva. These receptor cells activate sensory neurons that are part of the facial and glossopharyngeal nerves. LM × 1600. (Micrograph provided by the Regents of University of Michigan Medical School © 2",
    "keywords": [
      "papillae",
      "science",
      "name",
      "small",
      "bumps",
      "contain",
      "taste",
      "buds",
      "covers",
      "tongue"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:sciq:52",
    "hfDataset": "allenai/sciq",
    "category": "Anatomy & Science",
    "topic": "In the absence of air resistance, all falling objects accelerate at the same rate due to what f",
    "question": "In the absence of air resistance, all falling objects accelerate at the same rate due to what force?",
    "answer": "gravity. What if you were to drop a bowling ball and a soccer ball at the same time from the same distance above the ground? The bowling ball has greater mass than the basketball, so the pull of gravity on it is greater. Would it fall to the ground faster? No, the bowling ball and basketball would reach the ground at the same time. The reason? The more massive bowling ball is also harder to move because of its greater mass, so it ends up moving at the same acceleration as the soccer ball. This is true of all falling objects. They all accelerate at the sa",
    "keywords": [
      "gravity",
      "science",
      "absence",
      "resistance",
      "falling",
      "objects",
      "accelerate",
      "same",
      "rate",
      "force"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:sciq:53",
    "hfDataset": "allenai/sciq",
    "category": "Anatomy & Science",
    "topic": "The ability for a plasma membrane to only allow certain molecules in or out of the cell is refe",
    "question": "The ability for a plasma membrane to only allow certain molecules in or out of the cell is referred to as what?",
    "answer": "selective permeability. The plasma membrane forms a barrier between the cytoplasm inside the cell and the environment outside the cell. It protects and supports the cell and also controls everything that enters and leaves the cell. It allows only certain substances to pass through, while keeping others in or out. The ability to allow only certain molecules in or out of the cell is referred to as selective permeability or semipermeability. To understand how the plasma membrane controls what crosses into or out of the cell, you need to know its composition",
    "keywords": [
      "selective permeability",
      "science",
      "ability",
      "plasma",
      "membrane",
      "only",
      "allow",
      "certain",
      "molecules",
      "cell"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:sciq:54",
    "hfDataset": "allenai/sciq",
    "category": "Respiratory",
    "topic": "In the presence of oxygen, hydrogen can interact to make what",
    "question": "In the presence of oxygen, hydrogen can interact to make what?",
    "answer": "water. A pile of leaves slowly rots in the backyard. In the presence of oxygen, hydrogen can interact to make water. Gold can be stretched into very thin wires.",
    "keywords": [
      "water",
      "science",
      "presence",
      "oxygen",
      "hydrogen",
      "interact",
      "make"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:sciq:55",
    "hfDataset": "allenai/sciq",
    "category": "Anatomy & Science",
    "topic": "What galaxy is our solar system a part of",
    "question": "What galaxy is our solar system a part of?",
    "answer": "milky way. Compared to Earth, the solar system is a big place. But galaxies are bigger - a lot bigger. A galaxy is a very large group of stars held together by gravity. How enormous a galaxy is and how many stars it contains are impossible for us to really understand. A galaxy contains up to a few billion stars! Our solar system is in the Milky Way Galaxy. It is so large that if our solar system were the size of your fist, the galaxy’s disk would be wider than the entire United States! There are several different types of galaxies, and there are billions",
    "keywords": [
      "milky way",
      "science",
      "galaxy",
      "solar",
      "system",
      "part"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:sciq:56",
    "hfDataset": "allenai/sciq",
    "category": "Anatomy & Science",
    "topic": "The angle at which light bends when it enters a different medium is known as what",
    "question": "The angle at which light bends when it enters a different medium is known as what?",
    "answer": "refraction. The angle at which light bends when it enters a different medium depends on its change in speed. The greater the change in speed, the greater the angle of refraction is. For example, light refracts more when it passes from air to diamond than it does when it passes from air to water. That’s because the speed of light is slower in diamond than it is in water.",
    "keywords": [
      "refraction",
      "science",
      "angle",
      "light",
      "bends",
      "enters",
      "different",
      "medium",
      "known"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:sciq:57",
    "hfDataset": "allenai/sciq",
    "category": "Nature & Ecology",
    "topic": "Whether the organism is a bacterium, plant, or animal, all living things access energy by break",
    "question": "Whether the organism is a bacterium, plant, or animal, all living things access energy by breaking down these?",
    "answer": "carbohydrate molecules. The Energy Cycle Whether the organism is a bacterium, plant, or animal, all living things access energy by breaking down carbohydrate molecules. But if plants make carbohydrate molecules, why would they need to break them down, especially when it has been shown that the gas organisms release as a “waste product” (CO2) acts as a substrate for the formation of more food in photosynthesis? Remember, living things need energy to perform life functions. In addition, an organism can either make its own food or eat another organism—eithe",
    "keywords": [
      "carbohydrate molecules",
      "science",
      "whether",
      "organism",
      "bacterium",
      "plant",
      "animal",
      "living",
      "things",
      "access"
    ],
    "preferredStyle": "nature_narrative"
  },
  {
    "id": "hf:sciq:58",
    "hfDataset": "allenai/sciq",
    "category": "Anatomy & Science",
    "topic": "Increasing the temperature of n2 molecules increases what energy of motion",
    "question": "Increasing the temperature of n2 molecules increases what energy of motion?",
    "answer": "kinetic energy. Increasing the temperature increases the average kinetic energy of the N2molecules.",
    "keywords": [
      "kinetic energy",
      "science",
      "increasing",
      "temperature",
      "molecules",
      "increases",
      "energy",
      "motion"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:sciq:59",
    "hfDataset": "allenai/sciq",
    "category": "Anatomy & Science",
    "topic": "Which radio frequency should you listen to if you want less noise",
    "question": "Which radio frequency should you listen to if you want less noise?",
    "answer": "fm. FM radio is inherently less subject to noise from stray radio sources than AM radio. The reason is that amplitudes of waves add. So an AM receiver would interpret noise added onto the amplitude of its carrier wave as part of the information. An FM receiver can be made to reject amplitudes other than that of the basic carrier wave and only look for variations in frequency. It is thus easier to reject noise from FM, since noise produces a variation in amplitude. Television is also broadcast on electromagnetic waves. Since the waves must carry a great d",
    "keywords": [
      "fm",
      "science",
      "radio",
      "frequency",
      "should",
      "listen",
      "want",
      "less",
      "noise"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:sciq:60",
    "hfDataset": "allenai/sciq",
    "category": "Anatomy & Science",
    "topic": "What form of radiation is the energy emitted by the sun",
    "question": "What form of radiation is the energy emitted by the sun?",
    "answer": "electromagnetic. Figure 8.11 The sun emits energy in the form of electromagnetic radiation. This radiation exists at different wavelengths, each of which has its own characteristic energy. All electromagnetic radiation, including visible light, is characterized by its wavelength.",
    "keywords": [
      "electromagnetic",
      "science",
      "form",
      "radiation",
      "energy",
      "emitted"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:sciq:61",
    "hfDataset": "allenai/sciq",
    "category": "Anatomy & Science",
    "topic": "What is the suns innermost layer called",
    "question": "What is the suns innermost layer called?",
    "answer": "core. The core is the Sun's innermost layer. The core is plasma. It has a temperature of around 15 million degrees Celsius (C). Nuclear fusion reactions create the immense temperature. In these reactions, hydrogen atoms fuse to form helium. This releases vast amounts of energy. The energy moves towards the outer layers of the Sun. Energy from the Sun's core powers most of the solar system.",
    "keywords": [
      "core",
      "science",
      "suns",
      "innermost",
      "layer",
      "called"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:sciq:62",
    "hfDataset": "allenai/sciq",
    "category": "Anatomy & Science",
    "topic": "A growth spurt requires constant divisions of what",
    "question": "A growth spurt requires constant divisions of what?",
    "answer": "cells. To grow and develop, you must form new cells. Imagine how often your cells must divide during a growth spurt. Growing just an inch requires countless cell divisions. Your body must produce new bone cells, new skin cells, new cells in your blood vessels and so on.",
    "keywords": [
      "cells",
      "science",
      "growth",
      "spurt",
      "requires",
      "constant",
      "divisions"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:sciq:63",
    "hfDataset": "allenai/sciq",
    "category": "Nature & Ecology",
    "topic": "What's the term for the gradual progression from simple plants to larger more complex ones in a",
    "question": "What's the term for the gradual progression from simple plants to larger more complex ones in an area?",
    "answer": "primary succession. The pioneer species is soon replaced by other populations. Abiotic factors such as soil quality, water, and climate will determine the species that continue the process of succession. Mosses and grasses will be able to grow in the newly created soil. During early succession, plant species like grasses that grow and reproduce quickly will take over the landscape. Over time, these plants improve the soil and a few shrubs can begin to grow. Slowly, the shrubs are replaced by small trees. Small trees then are succeeded by larger trees. Si",
    "keywords": [
      "primary succession",
      "science",
      "term",
      "gradual",
      "progression",
      "simple",
      "plants",
      "larger",
      "more",
      "complex"
    ],
    "preferredStyle": "nature_narrative"
  },
  {
    "id": "hf:sciq:65",
    "hfDataset": "allenai/sciq",
    "category": "Nature & Ecology",
    "topic": "Which cycle tracks the flow of nitrogen through an ecosystem",
    "question": "Which cycle tracks the flow of nitrogen through an ecosystem?",
    "answer": "nitrogen cycle. Mariana Ruiz Villarreal (LadyofHats) for CK-12 Foundation. The nitrogen cycle tracks the flow of nitrogen through an ecosystem . CC BY-NC 3.0.",
    "keywords": [
      "nitrogen cycle",
      "science",
      "cycle",
      "tracks",
      "flow",
      "nitrogen",
      "through",
      "ecosystem"
    ],
    "preferredStyle": "nature_narrative"
  },
  {
    "id": "hf:sciq:66",
    "hfDataset": "allenai/sciq",
    "category": "Anatomy & Science",
    "topic": "What consequence of a tornado is responsible for most injuries and deaths",
    "question": "What consequence of a tornado is responsible for most injuries and deaths?",
    "answer": "flying debris. A tornado only strikes a small area. But it can destroy everything in its path. Most injuries and deaths from tornadoes are caused by flying debris ( Figure below ). In the United States, an average of 90 people are killed by tornadoes each year. The most violent two percent of tornadoes account for 70% of the deaths by tornadoes.",
    "keywords": [
      "flying debris",
      "science",
      "consequence",
      "tornado",
      "responsible",
      "injuries",
      "deaths"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:sciq:67",
    "hfDataset": "allenai/sciq",
    "category": "Anatomy & Science",
    "topic": "What are the only truly innate behaviors in humans called",
    "question": "What are the only truly innate behaviors in humans called?",
    "answer": "reflexes. All animals have innate behaviors, even human beings. Can you think of human behaviors that do not have to be learned? Chances are, you will have a hard time thinking of any. The only truly innate behaviors in humans are called reflex behaviors . They occur mainly in babies. Like innate behaviors in other animals, reflex behaviors in human babies may help them survive.",
    "keywords": [
      "reflexes",
      "science",
      "only",
      "truly",
      "innate",
      "behaviors",
      "humans",
      "called"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:sciq:68",
    "hfDataset": "allenai/sciq",
    "category": "Anatomy & Science",
    "topic": "What happens to the density of air as the altitude decreases",
    "question": "What happens to the density of air as the altitude decreases?",
    "answer": "decreases. The pressure of the earth’s atmosphere, as with any fluid, increases with the height of the column of air. In the case of earth’s atmosphere, there are some complications. The density of the air is not uniform but decreases with altitude. Additionally there is no distinct top surface from which height can be measured. We can, however, calculate the approximate difference in pressure between two altitudes using the equation . The average pressure of the atmosphere at sea level is 1.013 × 10 5 Pa. This pressure is often expressed as 101.3 kPa.",
    "keywords": [
      "decreases",
      "science",
      "happens",
      "density",
      "altitude"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:sciq:69",
    "hfDataset": "allenai/sciq",
    "category": "Nature & Ecology",
    "topic": "How do some animals change their depth",
    "question": "How do some animals change their depth?",
    "answer": "by changing their density. Some animals change their depth by changing their density. Recall that things that are denser than their surroundings sink while those that are less dense than their surroundings float. Most fish have a swim bladder, a special sac that is filled with gases from their blood. When the fish's swim bladder is full, it is less dense than the surrounding water and the fish will rise towards the surface. Another property of water that affects lakes is the unique changes in density during phase changes. The density of most substances i",
    "keywords": [
      "by changing their density",
      "science",
      "some",
      "animals",
      "change",
      "their",
      "depth"
    ],
    "preferredStyle": "nature_narrative"
  },
  {
    "id": "hf:sciq:70",
    "hfDataset": "allenai/sciq",
    "category": "Anatomy & Science",
    "topic": "What phenomenon is crowding out other species and making all the other causes of extinction wor",
    "question": "What phenomenon is crowding out other species and making all the other causes of extinction worse?",
    "answer": "human overpopulation. Human overpopulation, which is crowding out other species. It also makes all the other causes of extinction worse.",
    "keywords": [
      "human overpopulation",
      "science",
      "phenomenon",
      "crowding",
      "other",
      "species",
      "making",
      "extinction",
      "worse"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:sciq:72",
    "hfDataset": "allenai/sciq",
    "category": "Cardiovascular",
    "topic": "Internal and external forms of what life process occur as simple diffusion due to a partial pre",
    "question": "Internal and external forms of what life process occur as simple diffusion due to a partial pressure gradient?",
    "answer": "respiration. Internal Respiration Internal respiration is gas exchange that occurs at the level of body tissues (Figure 22.23). Similar to external respiration, internal respiration also occurs as simple diffusion due to a partial pressure gradient. However, the partial pressure gradients are opposite of those present at the respiratory membrane. The partial pressure of oxygen in tissues is low, about 40 mm Hg, because oxygen is continuously used for cellular respiration. In contrast, the partial pressure of oxygen in the blood is about 100 mm Hg. This c",
    "keywords": [
      "respiration",
      "science",
      "internal",
      "external",
      "forms",
      "life",
      "process",
      "occur",
      "simple",
      "diffusion"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:sciq:73",
    "hfDataset": "allenai/sciq",
    "category": "Anatomy & Science",
    "topic": "The fossil record shows that this type of event is followed by the evolution of new species to ",
    "question": "The fossil record shows that this type of event is followed by the evolution of new species to fill the habitats where old species lived?",
    "answer": "mass extinction. After each mass extinction, new species evolve to fill the habitats where old species lived. This is well documented in the fossil record.",
    "keywords": [
      "mass extinction",
      "science",
      "fossil",
      "record",
      "shows",
      "type",
      "event",
      "followed",
      "evolution",
      "species"
    ],
    "preferredStyle": "direct_fact"
  },
  {
    "id": "hf:sciq:74",
    "hfDataset": "allenai/sciq",
    "category": "Nature & Ecology",
    "topic": "Soluble minerals and clays accumulate in what soil layer, allowing it to hold more water",
    "question": "Soluble minerals and clays accumulate in what soil layer, allowing it to hold more water?",
    "answer": "subsoil. Below the topsoil is the “B” horizon. This is also called the subsoil . Soluble minerals and clays accumulate in the subsoil. Because it has less organic material, this layer is lighter brown in color than topsoil. It also holds more water due to the presence of iron and clay. There is less organic material in this layer.",
    "keywords": [
      "subsoil",
      "science",
      "soluble",
      "minerals",
      "clays",
      "accumulate",
      "soil",
      "layer",
      "allowing",
      "hold"
    ],
    "preferredStyle": "nature_narrative"
  },
  {
    "id": "hf:medchat:0",
    "hfDataset": "ruslanmv/ai-medical-chatbot",
    "category": "Mental Health & Neurology",
    "topic": "What does abutment of the nerve root mean",
    "question": "What does abutment of the nerve root mean?",
    "answer": "Hi. I have gone through your query with diligence and would like you to know that I am here to help you. For further information consult a neurologist online -->",
    "keywords": [
      "consultation",
      "doctor",
      "abutment",
      "nerve",
      "root",
      "mean"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:medchat:1",
    "hfDataset": "ruslanmv/ai-medical-chatbot",
    "category": "Endocrinology",
    "topic": "What should I do to reduce my weight gained due to genetic hypothyroidism",
    "question": "What should I do to reduce my weight gained due to genetic hypothyroidism?",
    "answer": "Hi. You have really done well with the hypothyroidism problem. Your levels are normal with less medications which are very good. As it is genetically induced, it is very difficult to lose weight. My advice to you is, you should focus on maintaining normal levels of TSH (thyroid-stimulating hormone) and try to remain active, having a positive outlook in life. Or else, it will become very difficult to balance your life with the symptoms of hypothyroidism. Even though your weight has not reduced, be very careful in not putting on weight here afterward. Ever",
    "keywords": [
      "consultation",
      "doctor",
      "should",
      "reduce",
      "weight",
      "gained",
      "genetic",
      "hypothyroidism"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:medchat:2",
    "hfDataset": "ruslanmv/ai-medical-chatbot",
    "category": "Anatomy & Science",
    "topic": "I have started to get lots of acne on my face, particularly on my forehead. Please help me.",
    "question": "I have started to get lots of acne on my face, particularly on my forehead. Please help me.",
    "answer": "Hi there Acne has multifactorial etiology. Only acne soap does not improve if ypu have grade 2 or more grade acne. You need to have oral and topical medications. This before writing medicines i need to confirm your grade of acne. For mild grade topical clindamycin or retenoic acud derivative would suffice whereas for higher grade acne you need oral medicines aluke doxycycline azithromycin or isotretinoin. Acne vulgaris Cleansing face with antiacne face wash",
    "keywords": [
      "consultation",
      "doctor",
      "started",
      "lots",
      "acne",
      "face",
      "particularly",
      "forehead",
      "please",
      "help"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:medchat:3",
    "hfDataset": "ruslanmv/ai-medical-chatbot",
    "category": "Musculoskeletal & Dermatology",
    "topic": "Why do I have uncomfortable feeling between the middle of my spine and left shoulder blade",
    "question": "Why do I have uncomfortable feeling between the middle of my spine and left shoulder blade?",
    "answer": "Hello. The popping and discomfort what you felt is either because of improper scapulothoracic mobility or may be due to facet joint irritation in the neck with intervertebral hypermobility. Which could have caused due to stiffness in the chest muscles, shoulder stiffness, etc. I would recommend you to do a lot of icing in the chest and back muscles. Maintain your neck and upper back posture by doing some back retraction work. Gently stretch your neck and chest. Gently massage your chest and shoulders to relieve tension in the muscles. I hope this is help",
    "keywords": [
      "consultation",
      "doctor",
      "uncomfortable",
      "feeling",
      "middle",
      "spine",
      "left",
      "shoulder",
      "blade"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:medchat:4",
    "hfDataset": "ruslanmv/ai-medical-chatbot",
    "category": "Anatomy & Science",
    "topic": "My symptoms after intercourse threatns me even after having negative HIV result. Kindly help.",
    "question": "My symptoms after intercourse threatns me even after having negative HIV result. Kindly help.",
    "answer": "Hello. The HIV test uses a finger prick blood sample, with results given within 20 minutes, and is 99 % accurate at detecting any HIV exposure that may have occurred more than 12 weeks ago. However, it can potentially pick up HIV infection from as little as four weeks ago. There is nothing to worry nothing will happen, and please repeat your test after 12 weeks. If you want accurate results to get, it has done RNA PCR which will give actual results within 10days. Antigen detection like P24 gives best results with in two to four weeks. Probably your suffe",
    "keywords": [
      "consultation",
      "doctor",
      "symptoms",
      "after",
      "intercourse",
      "threatns",
      "even",
      "having",
      "negative",
      "result"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:medchat:5",
    "hfDataset": "ruslanmv/ai-medical-chatbot",
    "category": "Mental Health & Neurology",
    "topic": "I had a surgery which ended up with some failures. What can I do to fix it",
    "question": "I had a surgery which ended up with some failures. What can I do to fix it?",
    "answer": "Hello. If you are saying it is already six months since the surgery and if you are doing regular physiotherapy, still has not gained much of the actions, then it is not worth waiting anymore. There are many muscle transfer surgeries which can give you the desired movements and help you in day today activities. But you have to remember that post such operations you will require time to train the brain and get the full use of such movements. That will take time. Do not want to demotivate you, but tremendous training and hard work might be required to reach",
    "keywords": [
      "consultation",
      "doctor",
      "surgery",
      "ended",
      "some",
      "failures"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:medchat:6",
    "hfDataset": "ruslanmv/ai-medical-chatbot",
    "category": "Infectious Diseases",
    "topic": "Kindly explain about Beta Strep.",
    "question": "Kindly explain about Beta Strep.",
    "answer": "Hello. There are lots of bacteria and other organisms that colonize healthy skin. Yeast a fungus also is a commensal in our body. Just the presence of these organisms is of no significance. The colony count is needed, which is high, will need a course of antibiotics, which can be decided by culture and sensitivity. But after a surgery like what you had, or any significant stress or use of lots of antibiotics (as would have happened after surgery) or use of steroids or diabetes, all infections show an altered balance between good and bad bacteria. You do ",
    "keywords": [
      "consultation",
      "doctor",
      "kindly",
      "beta",
      "strep"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:medchat:7",
    "hfDataset": "ruslanmv/ai-medical-chatbot",
    "category": "Anatomy & Science",
    "topic": "Kindly suggest a homeopathic medicine to stop hairfall and promote hair growth.",
    "question": "Kindly suggest a homeopathic medicine to stop hairfall and promote hair growth.",
    "answer": "Hello. I checked the attached photo (attachment removed to protect patient identity) and read your description. It seems you have been suffering from hair loss problem for a longtime. Do you eat healthy food like vegetables and fruits every day? Sometimes lack of nutrition is also the reason for hair loss. Do you know if your father also differed from hair loss issue at this young age? Did you suffer from severe health issues or chronic illnesses? If you do not think above mentioned is the cause for your hair fall, then the only reason I can think is tha",
    "keywords": [
      "consultation",
      "doctor",
      "kindly",
      "suggest",
      "homeopathic",
      "medicine",
      "stop",
      "hairfall",
      "promote",
      "hair"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:medchat:10",
    "hfDataset": "ruslanmv/ai-medical-chatbot",
    "category": "Laboratory Diagnostics",
    "topic": "Every time I eat spicy food, I poop blood. Why",
    "question": "Every time I eat spicy food, I poop blood. Why?",
    "answer": "Hello. I have gone through your information and test reports (attachment removed to protect patient identity). So, in view of that, there are a couple of things that I can opine upon: Hope that helps. For more information consult a general surgeon online -->",
    "keywords": [
      "consultation",
      "doctor",
      "every",
      "time",
      "spicy",
      "food",
      "poop",
      "blood"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:medchat:11",
    "hfDataset": "ruslanmv/ai-medical-chatbot",
    "category": "Maternal & Reproductive",
    "topic": "Will Kalarchikai cure multiple ovarian cysts in PCOD",
    "question": "Will Kalarchikai cure multiple ovarian cysts in PCOD?",
    "answer": "Hello. I just read your query. See Kalarachi Kai choornam is helpful in amenorrhea. As far as small cysts are concerned they are unmatured eggs which failed to induce menstrual cycle previously, as a result, they got collected in the ovary and they will remain in the ovary. Now, you have got your periods you can start trying for conception. But I advise you to do it under the supervision of a nearby gynecologist because egg size is important while conception and that you can know by ovulation study. Ovulation study is performed under the supervision of a",
    "keywords": [
      "consultation",
      "doctor",
      "kalarchikai",
      "cure",
      "multiple",
      "ovarian",
      "cysts",
      "pcod"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:medchat:13",
    "hfDataset": "ruslanmv/ai-medical-chatbot",
    "category": "Pharmacology",
    "topic": "I have stomach pain and bloating after taking Augmentin 625. Why",
    "question": "I have stomach pain and bloating after taking Augmentin 625. Why?",
    "answer": "Hello. I welcome you to icliniq. Well it is not uncommon to have Gastric upsets after a course of antibiotic. And antibiotic like augmentin are notorious to cause this. This occur secondary to effect of augmentin on decreasing the amount of lactobacillus microorganism which are normally present in the human gut and help digest the food. You should take yougurt, Kefir (fermented yougurt), Kefir. and there are certain diets with probiotic activity you can start taking it. Plus take Tab Ecotec twice daily for 4 weeks, and Tab Levosulpiride 75 mg once daily ",
    "keywords": [
      "consultation",
      "doctor",
      "stomach",
      "pain",
      "bloating",
      "after",
      "taking",
      "augmentin"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:medchat:14",
    "hfDataset": "ruslanmv/ai-medical-chatbot",
    "category": "Dental, Eye & Skin Care",
    "topic": "Can a painless tooth be extracted since it has a hole in it",
    "question": "Can a painless tooth be extracted since it has a hole in it?",
    "answer": "Hello. I had gone through your question, and I can understand your concern. If the pain occurs only when you eat food and it gets stuck into it, it is reversible pulpitis. For that, you do not need to get it extracted. You need to get it filled, and it will cost you less than that of pulling (extraction). Second, you will save your tooth too. My suggestion is to get dental filling done as soon as possible. If you want to get it removed, you need to visit a doctor (dentist), and there will be no pain because during extraction local anesthesia is given.",
    "keywords": [
      "consultation",
      "doctor",
      "painless",
      "tooth",
      "extracted",
      "since",
      "hole"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:medchat:15",
    "hfDataset": "ruslanmv/ai-medical-chatbot",
    "category": "Pharmacology",
    "topic": "What does the darker pigmentation at the armpits indicate",
    "question": "What does the darker pigmentation at the armpits indicate?",
    "answer": "Hello. I understand your concern. The pictures are a bit hazy. But from the given images, it looks like a fungal infection by the name of pityriasis versicolor. I would also need to see your chest, upper back, and shoulders to be sure. Kindly send clear photos of the same to make a conclusive diagnosis. Meanwhile, you can start using the following medicines. 1. Tab Fluconazole 400 mg start and repeat once after a week. 2. 2 % Ketoconazole lotion apply for 5-7 mins and wash off once a day.",
    "keywords": [
      "consultation",
      "doctor",
      "darker",
      "pigmentation",
      "armpits",
      "indicate"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:medchat:16",
    "hfDataset": "ruslanmv/ai-medical-chatbot",
    "category": "Respiratory",
    "topic": "I get fever during rainy and winter season. Why",
    "question": "I get fever during rainy and winter season. Why?",
    "answer": "Hello. I need to know a few things, 1. Do you feel feverish, or does the thermometer record a temperature? 2. What other symptoms do you get? Runny or blocked nose, sore throat, throat pain with swallowing, headaches, body pains, etc. 3. Does anyone else around you (family members, co-workers, etc.) develop similar symptoms before or after you do? 4. Do you get any tests done like blood tests or X-rays during those episodes? From your description, it appears that you are getting frequent viral upper respiratory tract infections. These are acquired from o",
    "keywords": [
      "consultation",
      "doctor",
      "fever",
      "rainy",
      "winter",
      "season"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:medchat:17",
    "hfDataset": "ruslanmv/ai-medical-chatbot",
    "category": "Anatomy & Science",
    "topic": "Why does one develop swelling after snake bite",
    "question": "Why does one develop swelling after snake bite?",
    "answer": "Hi. I could understand your crisis. For further information consult a toxicologist online -->",
    "keywords": [
      "consultation",
      "doctor",
      "develop",
      "swelling",
      "after",
      "snake",
      "bite"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:medchat:18",
    "hfDataset": "ruslanmv/ai-medical-chatbot",
    "category": "Anatomy & Science",
    "topic": "Why is there a continuous rise in temperature despite taking antibiotics",
    "question": "Why is there a continuous rise in temperature despite taking antibiotics?",
    "answer": "Hi. I went through your post and investigation (attachment removed to protect patient identity). Regards. For further queries consult an internal medicine physician online -->",
    "keywords": [
      "consultation",
      "doctor",
      "there",
      "continuous",
      "rise",
      "temperature",
      "despite",
      "taking",
      "antibiotics"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:medchat:19",
    "hfDataset": "ruslanmv/ai-medical-chatbot",
    "category": "Infectious Diseases",
    "topic": "Can my 3 year old son lead a normal life after sepsis",
    "question": "Can my 3 year old son lead a normal life after sepsis?",
    "answer": "Hello. Regards. For more information consult a paediatrician online -->",
    "keywords": [
      "consultation",
      "doctor",
      "year",
      "lead",
      "normal",
      "life",
      "after",
      "sepsis"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:medchat:20",
    "hfDataset": "ruslanmv/ai-medical-chatbot",
    "category": "Infectious Diseases",
    "topic": "What is the main reason for sepsis in a newborn",
    "question": "What is the main reason for sepsis in a newborn?",
    "answer": "Hi. For further information consult a paediatrician online -->",
    "keywords": [
      "consultation",
      "doctor",
      "main",
      "reason",
      "sepsis",
      "newborn"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:medchat:21",
    "hfDataset": "ruslanmv/ai-medical-chatbot",
    "category": "Endocrinology",
    "topic": "I have bulging eye problem for a year even after some treatment. Why",
    "question": "I have bulging eye problem for a year even after some treatment. Why?",
    "answer": "Hello. The condition you have described is called proptosis. The most common cause of proptosis is thyroid abnormality (hyperthyroidism) and called thyroid eye disease (TED). In this condition, eye muscle gets enlarged due to GAG (glycosaminoglycans) material deposition. This condition usually resolves after active and quiet phase that takes up to five to seven years. During this time the actual cause is treated (hyperthyroidism) and for proptosis steroids may be given (that you have already taken). Enlarged muscles can compress the optic nerve and can c",
    "keywords": [
      "consultation",
      "doctor",
      "bulging",
      "problem",
      "year",
      "even",
      "after",
      "some",
      "treatment"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:medchat:22",
    "hfDataset": "ruslanmv/ai-medical-chatbot",
    "category": "Cardiovascular",
    "topic": "Why are my hands and feet cold and sweaty always",
    "question": "Why are my hands and feet cold and sweaty always?",
    "answer": "Hello. Cold and sweaty hands and feet can happen in heart failure, anxiety, hyperthyroidism and shock. Numb feet, which are painful while walking can be due to neuropathy, nerve root compression at lumbosacral spine, or arterial occlusion in legs. The half closed eyelids can be ptosis, or something else. I suggest you get the following tests done: Since when you are having these problems? Do you have any impending doom, palpitation, breathlessness? I suggest you meet a neurologist in-person for proper clinical examination and better judgment. Revert with",
    "keywords": [
      "consultation",
      "doctor",
      "hands",
      "feet",
      "cold",
      "sweaty",
      "always"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:medchat:23",
    "hfDataset": "ruslanmv/ai-medical-chatbot",
    "category": "Endocrinology",
    "topic": "Can thyroid problem cause excessive hair fall",
    "question": "Can thyroid problem cause excessive hair fall?",
    "answer": "Hi. For further doubts consult an obstetrician and gynaecologist online -->",
    "keywords": [
      "consultation",
      "doctor",
      "thyroid",
      "problem",
      "cause",
      "excessive",
      "hair",
      "fall"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:medchat:24",
    "hfDataset": "ruslanmv/ai-medical-chatbot",
    "category": "Anatomy & Science",
    "topic": "Why do I face difficulty in losing weight",
    "question": "Why do I face difficulty in losing weight?",
    "answer": "Hello. I have gone through the reports (attachment removed to protect patient identity). For further information consult an obstetrician and gynaecologist online -->",
    "keywords": [
      "consultation",
      "doctor",
      "face",
      "difficulty",
      "losing",
      "weight"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:medchat:30",
    "hfDataset": "ruslanmv/ai-medical-chatbot",
    "category": "Endocrinology",
    "topic": "Suffering from subclinical hyperthyroidism with anxiety and palpitations.",
    "question": "Suffering from subclinical hyperthyroidism with anxiety and palpitations.",
    "answer": "Hi, It is really sad to know about your daughter. 1. As a matter of fact your daughter seems to have acute thyroiditis. Though the thyroid profile has not shown full blown thyrotoxic state, she has subclinical hyperthyroidism with TSH being suppressed. Since how long has she been like this? Thyroiditis might take 8-12 weeks to settle. How old are the reports? Thyroiditis might leave the patient hypothyroid. 2. Secondly she is 15, puberty is another phase of major hormonal and emotional change over. How are her periods? Has she put on weight? or lost some",
    "keywords": [
      "consultation",
      "doctor",
      "suffering",
      "subclinical",
      "hyperthyroidism",
      "anxiety",
      "palpitations"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:medchat:31",
    "hfDataset": "ruslanmv/ai-medical-chatbot",
    "category": "Anatomy & Science",
    "topic": "Is PAP test valid for screening prostatitis symptoms",
    "question": "Is PAP test valid for screening prostatitis symptoms?",
    "answer": "Hi. I have gone through your query. Prostatic acid phosphatase (PAP) has been replaced by PSA (prostate-specific antigen test). It is better in the detection of prostate cancer compared to PAP. The elevation of PAP levels alone is not a cause for concern. I hope your treating doctor has done a rectal exam to find out any prostate nodules. If it is normal, then it is not necessary to repeat the tests. Hope this helps you. Feel free to revert back with any questions. For more information consult an urologist online -->",
    "keywords": [
      "consultation",
      "doctor",
      "test",
      "valid",
      "screening",
      "prostatitis",
      "symptoms"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:medchat:32",
    "hfDataset": "ruslanmv/ai-medical-chatbot",
    "category": "Anatomy & Science",
    "topic": "Why is my free PSA abnormal",
    "question": "Why is my free PSA abnormal?",
    "answer": "Hi. Free PSA should be more than 15 % to rule out prostate cancer. Free PSA is an additional tool used when PSA is above 2.5 and we want to check whether high PSA is due to benign prostate growth or due to prostate cancer. Some laboratories use 25 % cutoff, but most have 15 % cutoff value. Since your total PSA is quite low and free PSA is above 15 %, you should not worry. If in doubt, repeat after a few months.",
    "keywords": [
      "consultation",
      "doctor",
      "free",
      "abnormal"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:medchat:33",
    "hfDataset": "ruslanmv/ai-medical-chatbot",
    "category": "Infectious Diseases",
    "topic": "I have frequent urination and minimal calcification. Does it mean prostate cancer",
    "question": "I have frequent urination and minimal calcification. Does it mean prostate cancer?",
    "answer": "Hi. I have gone through your query. It is extremely unlikely for you to develop prostate cancer at your age. Even in families with hereditary prostate cancer, the usual age people develop cancer is above 40 years of age at the lowest, though it is usually between 50 to 60 years. That said, in your case, it is too early to jump to conclusions of having prostate cancer in your family. The most likely explanation for your symptoms could be a mild urinary tract infection or even your increased fluid intake. Prostatic calcification is commonly seen and does n",
    "keywords": [
      "consultation",
      "doctor",
      "frequent",
      "urination",
      "minimal",
      "calcification",
      "mean",
      "prostate",
      "cancer"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:medchat:34",
    "hfDataset": "ruslanmv/ai-medical-chatbot",
    "category": "Laboratory Diagnostics",
    "topic": "Please enlighten me on non-invasive procedures to detect prostate cancer.",
    "question": "Please enlighten me on non-invasive procedures to detect prostate cancer.",
    "answer": "Hi. I have gone through your query. I concur with your urologist in the need for a biopsy. Any PSA (prostate-specific antigen) more than 4 or abnormal findings on DRE (digital rectal examination) needs evaluation to rule out prostate cancer. None of the non-invasive techniques are sufficiently accurate as a biopsy at present. The closest is an MRI which, if positive, needs to be confirmed by a biopsy, and if negative does not exactly rule out a malignancy, you will need a biopsy nevertheless. Many blood tests are available but those are only if the DRE i",
    "keywords": [
      "consultation",
      "doctor",
      "please",
      "enlighten",
      "non-invasive",
      "procedures",
      "detect",
      "prostate",
      "cancer"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:medchat:35",
    "hfDataset": "ruslanmv/ai-medical-chatbot",
    "category": "Dental, Eye & Skin Care",
    "topic": "What is the reason for continuous eye allergy and irritation",
    "question": "What is the reason for continuous eye allergy and irritation?",
    "answer": "Hi. For further information consult an eye care ophthalmologist online -->",
    "keywords": [
      "consultation",
      "doctor",
      "reason",
      "continuous",
      "allergy",
      "irritation"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:medchat:36",
    "hfDataset": "ruslanmv/ai-medical-chatbot",
    "category": "Pharmacology",
    "topic": "When should I stop Clexane and Ecosprin should before delivery",
    "question": "When should I stop Clexane and Ecosprin should before delivery?",
    "answer": "Hello. I feel that it would be the best if you do not stop these medicines without the advice of your doctor who recommended these and made a plan for your pregnancy because self-treatment strategy will lead to no benefits. And both of these drugs are safe to use, so you do not have to worry. Furthermore, for your knowledge, aspirin is usually stopped at 35 to 36 weeks of pregnancy, and Clexane (Enoxaparin sodium) is being continued until delivery, and even after that. So I would again say that please take advice from your particular doctor before stoppi",
    "keywords": [
      "consultation",
      "doctor",
      "should",
      "stop",
      "clexane",
      "ecosprin",
      "before",
      "delivery"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:medchat:37",
    "hfDataset": "ruslanmv/ai-medical-chatbot",
    "category": "Infectious Diseases",
    "topic": "Are my symptoms due to HIV infection? I had a high-risk exposure 15 months ago.",
    "question": "Are my symptoms due to HIV infection? I had a high-risk exposure 15 months ago.",
    "answer": "Hi. The test kits used to diagnose HIV are highly sensitive and specific and gives accurate results. The majority of the people who are infected with HIV (human immunodeficiency virus) develop antibodies by three months, and even in the rare instances of late seroconversions, they develop HIV antibodies by six months. You can rely on your HIV screening test results. If there had been no other exposure other than that, you do not require any further test. The symptoms which you mentioned could be due to various reasons and cannot be attributed to HIV. In ",
    "keywords": [
      "consultation",
      "doctor",
      "symptoms",
      "infection",
      "high-risk",
      "exposure",
      "months"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:medchat:39",
    "hfDataset": "ruslanmv/ai-medical-chatbot",
    "category": "Pediatrics",
    "topic": "My husband is over-possessive and controlling. Please help me.",
    "question": "My husband is over-possessive and controlling. Please help me.",
    "answer": "Hi. Most of the persons who are over-possessive of their partner show certain kinds of behavior that is uncommon in the general population. They feel less secure and this sense of insecurity is the driving force for the over-possessive nature. Someone who is insecure may doubt their partner's dedication and may, therefore, try to control them. In short, they feel vulnerable and will do anything to make sure they are not hurt. The sense of insecurity can stem from a number of situations including parents leaving a child, a past romantic partner who was un",
    "keywords": [
      "consultation",
      "doctor",
      "husband",
      "over-possessive",
      "controlling",
      "please",
      "help"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:medchat:40",
    "hfDataset": "ruslanmv/ai-medical-chatbot",
    "category": "Anatomy & Science",
    "topic": "What can cause pimples near penis",
    "question": "What can cause pimples near penis?",
    "answer": "Hi. It is very difficult to say what disease you have, because pimple does not come over penile area. It could be molluscum which looks like a pimple. If you can send me the photos, then I can definitely diagnose it. Explain the lesion properly like itching, pain, duration, pus filled, etc? Are you sexually active? Revert back with the photos to a dermatologist online -->",
    "keywords": [
      "consultation",
      "doctor",
      "cause",
      "pimples",
      "near",
      "penis"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:medchat:46",
    "hfDataset": "ruslanmv/ai-medical-chatbot",
    "category": "Anatomy & Science",
    "topic": "How to calculate the number of days of pregnancy",
    "question": "How to calculate the number of days of pregnancy?",
    "answer": "Hi. For further information consult an obstetrician and gynaecologist online -->",
    "keywords": [
      "consultation",
      "doctor",
      "calculate",
      "number",
      "days",
      "pregnancy"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:medchat:47",
    "hfDataset": "ruslanmv/ai-medical-chatbot",
    "category": "Endocrinology",
    "topic": "As I am having a history of miscarriages, will taking hCG injections help me to continue pregna",
    "question": "As I am having a history of miscarriages, will taking hCG injections help me to continue pregnancy?",
    "answer": "Hello. Unfortunately what your doctor has said is right. Spotting in early pregnancy is normal. But a fall or no rise beta HCG is a poor sign. Beta hCG is a hormone produced from fetal tissue. At a level of 25 mIU/mL urine test is positive it doubles in 48 hours. So if the result of 7th is 125, then on 9th it should have been around 250 or more. Only healthy fetal tissue can produce an adequate amount of this hormone, so indirectly we get to know the health of the embryo even without seeing it. So it just means the fetal tissue is not growing. There can ",
    "keywords": [
      "consultation",
      "doctor",
      "having",
      "history",
      "miscarriages",
      "taking",
      "injections",
      "help",
      "continue",
      "pregnancy"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:medchat:48",
    "hfDataset": "ruslanmv/ai-medical-chatbot",
    "category": "Anatomy & Science",
    "topic": "How to increase my height?I am 23 years old.",
    "question": "How to increase my height?I am 23 years old.",
    "answer": "Hello. Consult a nutritionist online for further follow up --->",
    "keywords": [
      "consultation",
      "doctor",
      "increase",
      "height",
      "years"
    ],
    "preferredStyle": "clinical_education"
  },
  {
    "id": "hf:medchat:49",
    "hfDataset": "ruslanmv/ai-medical-chatbot",
    "category": "Anatomy & Science",
    "topic": "Is it safe to take Clenbuterol being overweight and asthmatic",
    "question": "Is it safe to take Clenbuterol being overweight and asthmatic?",
    "answer": "Hello. For further information consult an internal medicine physician online -->",
    "keywords": [
      "consultation",
      "doctor",
      "safe",
      "take",
      "clenbuterol",
      "being",
      "overweight",
      "asthmatic"
    ],
    "preferredStyle": "clinical_education"
  }
];
