import cardiologyHeartImg from '../assets/images/cardiology_heart_vascular_1797072245971.jpg';
import pharmacologyRenalImg from '../assets/images/pharmacology_renal_receptor_1797072248698.jpg';
import genomicsCrisprImg from '../assets/images/genomics_crispr_helix_1797072248279.jpg';
import infectiousPathogenImg from '../assets/images/infectious_pathogen_cell_1797072247321.jpg';
import neurologySynapseImg from '../assets/images/neurology_synapse_brain_1797072247373.jpg';
import malariaMosquitoImg from '../assets/images/epharmacy_antimalarial_pack_1794853380660.jpg';
import type { UnifiedMedicalItem } from '../components/ResearchEngine';

export interface CuratedClinicalIllustration {
  src: string;
  title: string;
  caption: string;
  domain: 'cardiology' | 'pharmacology' | 'genomics' | 'infectious' | 'neurology' | 'vector';
}

export const CLINICAL_ATLAS_CATALOG: Record<CuratedClinicalIllustration['domain'], CuratedClinicalIllustration> = {
  vector: {
    src: malariaMosquitoImg,
    title: 'Anopheles Mosquito Vector & Malaria Prevention',
    caption: 'Vector transmission dynamics, ITN barrier protection, and biological control.',
    domain: 'vector'
  },
  cardiology: {
    src: cardiologyHeartImg,
    title: 'Cardiovascular & Microvascular Perfusion Atlas',
    caption: 'Coronary arterial supply, valvular dynamics, and myocardial oxygen delivery pathways.',
    domain: 'cardiology'
  },
  pharmacology: {
    src: pharmacologyRenalImg,
    title: 'Renal Nephron & Cellular Receptor Pharmacology',
    caption: 'Proximal tubular transporter binding, SGLT2/ion clearance, and therapeutic target occupancy.',
    domain: 'pharmacology'
  },
  genomics: {
    src: genomicsCrisprImg,
    title: 'CRISPR Base Editing & LNP Molecular Delivery',
    caption: 'Lipid nanoparticle encapsulation, guide-RNA targeting, and precision nucleotide correction.',
    domain: 'genomics'
  },
  infectious: {
    src: infectiousPathogenImg,
    title: 'Host Immune Defense & Pathogen Neutralization',
    caption: 'Macrophage phagocytosis, IgG opsonization, and bloodstream bacterial/viral clearance.',
    domain: 'infectious'
  },
  neurology: {
    src: neurologySynapseImg,
    title: 'Cerebral Cortex Pathways & Synaptic Transmission',
    caption: 'Thalamocortical tracts, neurotransmitter vesicle release, and receptor activation.',
    domain: 'neurology'
  }
};

export function selectMedicalIllustrationAsset(
  query: string,
  category: 'all' | 'trials' | 'guidelines' | 'pharma' | 'genomics' | 'epidemic',
  topItem?: UnifiedMedicalItem
): CuratedClinicalIllustration {
  const combined = `${query} ${topItem?.title || ''} ${topItem?.specialty || ''}`.toLowerCase();

  if (/\b(malaria|mosquito|anopheles|plasmodium|bed net|itn|vector)\b/.test(combined)) {
    return CLINICAL_ATLAS_CATALOG.vector;
  }

  if (
    category === 'genomics' ||
    topItem?.type === 'omics' ||
    Boolean(topItem?.omicsDetails) ||
    /\b(crispr|gene|dna|rna|pcsk9|genom|mutation|allele|base edit|chromosom)\b/.test(combined)
  ) {
    return CLINICAL_ATLAS_CATALOG.genomics;
  }

  if (
    category === 'epidemic' ||
    topItem?.type === 'epidemic' ||
    Boolean(topItem?.epidemicDetails) ||
    /\b(malaria|artesunate|tb|tuberculosis|hiv|cholera|sepsis|amr|klebsiella|antibiotic|bacteria|virus|pathogen|infection|fever|who)\b/.test(combined)
  ) {
    return CLINICAL_ATLAS_CATALOG.infectious;
  }

  if (
    /\b(neuro|brain|stroke|tenecteplase|epilep|seizure|levetiracetam|alzheimer|amyloid|cognit|synap|cortex|migraine|meningitis)\b/.test(combined)
  ) {
    return CLINICAL_ATLAS_CATALOG.neurology;
  }

  if (
    category === 'pharma' ||
    topItem?.type === 'pharma' ||
    Boolean(topItem?.pharmaDetails) ||
    /\b(vancomycin|empagliflozin|sglt2|glp-1|renal|kidney|kdigo|nephron|egfr|dose|dosing|pharmac|clearance|drug|mg\/kg|tranexamic|epinephrine)\b/.test(combined)
  ) {
    return CLINICAL_ATLAS_CATALOG.pharmacology;
  }

  if (
    /\b(heart|cardio|hfref|coronary|bp|hypertension|afib|atrial|mi|nstemi|ischemi|vascular|cholesterol|ldl)\b/.test(combined)
  ) {
    return CLINICAL_ATLAS_CATALOG.cardiology;
  }

  return CLINICAL_ATLAS_CATALOG.cardiology;
}
