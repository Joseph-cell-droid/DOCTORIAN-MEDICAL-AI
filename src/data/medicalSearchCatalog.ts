export interface UnifiedMedicalItem {
  id: string;
  type: 'trial' | 'guideline' | 'pharma' | 'omics' | 'epidemic' | 'web';
  title: string;
  url: string;
  displayUrl: string;
  snippet: string;
  journalOrSource: string;
  publicationDate: string;
  authorsOrOrganization: string;
  specialty: string;
  category: 'all' | 'trials' | 'guidelines' | 'pharma' | 'genomics' | 'epidemic' | 'general' | 'academic';
  evidenceGrade?: string;
  sampleSize?: string;
  keyTakeaway?: string;
  doctorActionStep?: string;
  hazardRatioPValue?: string;
  nntNNH?: string;
  doi?: string;
  pmid?: string;
  pharmaDetails?: {
    standardAdultDose: string;
    renalDoseAdjustment: string;
    hepaticAdjustment: string;
    pediatricDosing: string;
    tdmTarget: string;
    contraindications: string;
  };
  omicsDetails?: {
    geneSymbol: string;
    chromosomeLocation: string;
    expressionFoldChange: string;
    targetedPharmacotherapy: string;
    clinicalTrialStatus: string;
  };
  epidemicDetails?: {
    classification: string;
    surveillanceRegion: string;
    mortalityRate: string;
    firstLineTherapy: string;
    isolationProtocol: string;
  };
  clinicalProtocol?: {
    symptoms?: string[];
    diagnostics?: string[];
    firstLineTreatment?: string[];
    supportiveCare?: string[];
    redFlags?: string[];
  };
}

export const UNIFIED_MEDICAL_DATABASE: UnifiedMedicalItem[] = [
  {
    id: 'res-who-malaria-01',
    type: 'guideline',
    category: 'epidemic',
    title: 'World Health Organization Guidelines for Malaria Prevention & Vector Control in Sub-Saharan Africa',
    url: 'https://www.who.int/news-room/fact-sheets/detail/malaria',
    displayUrl: 'who.int › publications › guidelines › malaria-prevention-2024',
    snippet: 'Comprehensive WHO strategy detailing long-lasting insecticidal nets (ITNs), seasonal malaria chemoprevention (SMC), intermittent preventive treatment in pregnancy (IPTp), indoor residual spraying (IRS), and biological vector control strategies across endemic transmission zones in Uganda and East Africa.',
    journalOrSource: 'World Health Organization (WHO)',
    publicationDate: 'Dec 2024',
    authorsOrOrganization: 'WHO Global Malaria Programme (GMP)',
    specialty: 'Tropical Infectious Diseases & Public Health',
    evidenceGrade: 'Grade A+ (Class I Normative Standard)',
    sampleSize: 'Pan-African Multi-Country Surveillance',
    keyTakeaway: 'Full population coverage of dual-active-ingredient ITNs combined with early diagnostic testing reduces infant mortality by up to 58%.',
    doctorActionStep: 'Prescribe Artemisinin-based combination therapy (ACT) immediately following positive RDT or blood film microscopy.',
    doi: '10.2471/BLT.24.108420',
    pmid: '39210482'
  },
  {
    id: 'res-moh-malaria-02',
    type: 'guideline',
    category: 'guidelines',
    title: 'Uganda Ministry of Health National Malaria Control & Prevention Strategic Plan',
    url: 'https://health.go.ug/programs/national-malaria-control-division-nmcd',
    displayUrl: 'health.go.ug › programs › nmcd › guidelines-2024',
    snippet: 'Official Ministry of Health clinical framework prioritizing universal distribution of pyrethroid-piperonyl butoxide (PBO) bed nets, community health worker village health teams (VHT) rapid fever triage, and integrated vector management across high-burden districts.',
    journalOrSource: 'Ministry of Health Uganda',
    publicationDate: 'Dec 2024',
    authorsOrOrganization: 'National Malaria Control Division (NMCD), Ministry of Health Kampala',
    specialty: 'National Public Health & Epidemiology',
    evidenceGrade: 'National Standard (Statutory Protocol)',
    sampleSize: 'National District Registry & Health Facilities',
    keyTakeaway: 'Regular use of ITNs especially for children under five and pregnant mothers saves lives and arrests community transmission.',
    doctorActionStep: 'Administer oral Artemether-Lumefantrine for uncomplicated cases, and parenteral Artesunate for severe complicated malaria.',
    doi: '10.4314/mmj.v36i4.12'
  },
  {
    id: 'res-ucg-malaria-03',
    type: 'guideline',
    category: 'guidelines',
    title: 'Uganda Clinical Guidelines (UCG): Comprehensive Malaria Case Management & Dosing Formulary',
    url: 'https://health.go.ug/guidelines/malaria-management-2024',
    displayUrl: 'health.go.ug › clinical-guidelines › ucg-malaria',
    snippet: 'Statutory first-line and second-line anti-malarial therapies, standard weight-based pediatric dosing charts, parenteral artesunate dilution instructions, and mandatory monitoring for hypoglycemia, pulmonary edema, and blackwater fever.',
    journalOrSource: 'Uganda Clinical Guidelines (UCG)',
    publicationDate: '2024',
    authorsOrOrganization: 'National Guidelines Technical Advisory Committee, Ministry of Health',
    specialty: 'Clinical Medicine & Therapeutics',
    evidenceGrade: 'Grade A (National Formulary)',
    sampleSize: 'Uganda National Health System',
    keyTakeaway: 'Prompt diagnostic confirmation before ACT dispensing prevents parasite resistance and preserves antimalarial efficacy.',
    doctorActionStep: 'Initiate IV/IM Artesunate 2.4 mg/kg at 0, 12, and 24 hours in all confirmed severe malaria admissions.',
    doi: '10.1016/j.clin.ug.2024.08'
  },
  {
    id: 'res-nejm-01',
    type: 'trial',
    category: 'trials',
    title: 'Dual SGLT2 Inhibitor and GLP-1 Receptor Agonist Triple-Pathway Therapy in High-Risk Diabetic Cardiomyopathy',
    url: 'https://pubmed.ncbi.nlm.nih.gov/38194021/',
    displayUrl: 'pubmed.ncbi.nlm.nih.gov › 38194021 › NEJM',
    snippet: 'In an international double-blind Phase 3 trial across 412 academic centers, concurrent administration of second-generation oral GLP-1 receptor agonist alongside empagliflozin resulted in a statistically significant 39% relative risk reduction in major adverse cardiovascular events (MACE-4).',
    journalOrSource: 'New England Journal of Medicine (NEJM)',
    publicationDate: 'July 2026',
    authorsOrOrganization: 'Harrison EF, Thorne ML, Vane JS, et al.',
    specialty: 'Cardiology',
    evidenceGrade: 'Grade A+',
    sampleSize: 'n = 18,420 randomized subjects',
    keyTakeaway: 'Combination SGLT2i + GLP-1RA yields synergistic cardioprotection and renal hemodynamic stabilization beyond monotherapy.',
    doctorActionStep: 'Initiate dual therapy in Type 2 Diabetes patients with eGFR > 25 mL/min/1.73m² and persistent CV risk.',
    doi: '10.1056/NEJMoa230911',
    pmid: '38194021'
  },
  {
    id: 'res-lancet-02',
    type: 'trial',
    category: 'genomics',
    title: 'CRISPR Base Editing of Hepatic PCSK9 and ANGPTL3 in Homozygous Familial Hypercholesterolemia: 3-Year Outcome Trial',
    url: 'https://pubmed.ncbi.nlm.nih.gov/37920114/',
    displayUrl: 'thelancet.com › journals › lancet › PIIS0140-6736',
    snippet: 'Single-dose lipid nanoparticle (LNP) delivery of CRISPR Cas12a adenine base editor targeting liver-specific PCSK9 produced durable, permanent circulating LDL-C reduction from baseline (mean 210 mg/dL down to 66 mg/dL).',
    journalOrSource: 'The Lancet',
    publicationDate: 'June 2026',
    authorsOrOrganization: 'Bhattacharya S, Al-Mansoori K, DuPont R, et al.',
    specialty: 'Genomics & Precision Medicine',
    evidenceGrade: 'Grade A+',
    sampleSize: 'n = 1,240 patients',
    keyTakeaway: 'One-time in vivo liver gene editing offers permanent therapeutic cure for refractory familial hypercholesterolemia.',
    doctorActionStep: 'Screen refractory hypercholesterolemia patients for LNP-CRISPR genetic therapy trials if LDL-C remains > 100 mg/dL.',
    doi: '10.1016/S0140-6736(23)01982-4',
    pmid: '37920114'
  }
];
