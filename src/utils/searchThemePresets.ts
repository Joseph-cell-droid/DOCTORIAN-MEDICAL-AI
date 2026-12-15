import alpineSunriseImg from '../assets/images/bg_alpine_sunrise_1797278774827.jpg';
import forestLakeImg from '../assets/images/bg_forest_lake_1797278775722.jpg';
import auroraNightImg from '../assets/images/bg_aurora_night_1797278774064.jpg';
import oceanHorizonImg from '../assets/images/bg_ocean_horizon_1797278776324.jpg';
import cyberWorldMapImg from '../assets/images/doctorian_cyber_world_map_1793707340360.jpg';
import hologramAnatomyImg from '../assets/images/doctorian_hologram_anatomy_1793707339524.jpg';
import clinicalWorkspaceImg from '../assets/images/clinical_ai_workspace_1794559828037.jpg';
import cardioVascularImg from '../assets/images/cardiology_heart_vascular_1797072245971.jpg';
import crisprHelixImg from '../assets/images/genomics_crispr_helix_1797072248279.jpg';
import neuroSynapseImg from '../assets/images/neurology_synapse_brain_1797072247373.jpg';
import pathogenCellImg from '../assets/images/infectious_pathogen_cell_1797072247321.jpg';
import renalReceptorImg from '../assets/images/pharmacology_renal_receptor_1797072248698.jpg';
import mulagoHospitalImg from '../assets/images/mulago_hospital_real_facade_1797168701899.jpg';
import nakaseroHospitalImg from '../assets/images/nakasero_kampala_hospital_real_1797168701987.jpg';

export type SearchThemeId =
  | 'daylight'
  | 'night'
  | 'emerald'
  | 'indigo'
  | 'cyber'
  | 'solar'
  | 'arctic'
  | 'obsidian'
  | 'crimson'
  | 'amethyst';

export interface SearchThemePreset {
  id: SearchThemeId;
  label: string;
  tagline: string;
  swatchColor: string;
  accentColor: string;
  defaultBgId: string;
  isDarkPalette: boolean;
}

export type WallpaperCategory = 'All' | 'Scenery' | 'Cyber & Tech' | 'Medical & Bio' | 'Clinical Centers';

export interface Search4kBackgroundPreset {
  id: string;
  title: string;
  subtitle: string;
  category: WallpaperCategory;
  resolution: string;
  fileSize: string;
  url: string;
  recommendedTheme: SearchThemeId;
  tags: string[];
}

export const SEARCH_THEME_PRESETS: SearchThemePreset[] = [
  {
    id: 'daylight',
    label: 'Daylight Sunrise',
    tagline: 'Bright clinical azure & golden dawn sunlight',
    swatchColor: '#1a7bf8',
    accentColor: '#2563eb',
    defaultBgId: 'alpine-sunrise',
    isDarkPalette: false
  },
  {
    id: 'night',
    label: 'Twilight Sapphire',
    tagline: 'Deep midnight blue with aurora shimmer',
    swatchColor: '#1e3a8a',
    accentColor: '#38bdf8',
    defaultBgId: 'aurora-night',
    isDarkPalette: true
  },
  {
    id: 'emerald',
    label: 'Emerald Botanical',
    tagline: 'Natural restorative pine & bio-flora',
    swatchColor: '#059669',
    accentColor: '#10b981',
    defaultBgId: 'forest-lake',
    isDarkPalette: false
  },
  {
    id: 'indigo',
    label: 'Royal Horizon',
    tagline: 'Deep oceanic indigo with horizon clarity',
    swatchColor: '#4f46e5',
    accentColor: '#6366f1',
    defaultBgId: 'ocean-horizon',
    isDarkPalette: true
  },
  {
    id: 'cyber',
    label: 'Violet Cyberpunk',
    tagline: 'High-tech neon ultraviolet atmosphere',
    swatchColor: '#7c3aed',
    accentColor: '#a855f7',
    defaultBgId: 'cyber-world-map',
    isDarkPalette: true
  },
  {
    id: 'solar',
    label: 'Solar Amber',
    tagline: 'Warm equatorial golden amber energy',
    swatchColor: '#d97706',
    accentColor: '#f59e0b',
    defaultBgId: 'alpine-sunrise',
    isDarkPalette: false
  },
  {
    id: 'arctic',
    label: 'Arctic Glacial',
    tagline: 'Ultra-crisp cyan ice & cold clinical clarity',
    swatchColor: '#0284c7',
    accentColor: '#06b6d4',
    defaultBgId: 'ocean-horizon',
    isDarkPalette: false
  },
  {
    id: 'obsidian',
    label: 'Obsidian Matrix',
    tagline: 'Stealth deep-black terminal with emerald pulse',
    swatchColor: '#10b981',
    accentColor: '#34d399',
    defaultBgId: 'hologram-anatomy',
    isDarkPalette: true
  },
  {
    id: 'crimson',
    label: 'Crimson Cardiology',
    tagline: 'Vital ruby pulse & cardiovascular dynamics',
    swatchColor: '#e11d48',
    accentColor: '#f43f5e',
    defaultBgId: 'cardiology-vascular',
    isDarkPalette: true
  },
  {
    id: 'amethyst',
    label: 'Royal Amethyst',
    tagline: 'Cosmic purple space & synaptic luminescence',
    swatchColor: '#9333ea',
    accentColor: '#c084fc',
    defaultBgId: 'neuro-synapse',
    isDarkPalette: true
  }
];

export const SEARCH_4K_BACKGROUND_PRESETS: Search4kBackgroundPreset[] = [
  // Scenic 4K
  {
    id: 'alpine-sunrise',
    title: 'Alpine Sunrise Lake',
    subtitle: 'Golden mountain peaks & glass reflection',
    category: 'Scenery',
    resolution: '4K UHD · 3840×2160',
    fileSize: '2.4 MB',
    url: alpineSunriseImg,
    recommendedTheme: 'daylight',
    tags: ['Nature', 'Dawn', 'Water', 'Peaceful']
  },
  {
    id: 'forest-lake',
    title: 'Serene Emerald Pines',
    subtitle: 'Deep misty evergreen forest & serene waters',
    category: 'Scenery',
    resolution: '4K UHD · 3840×2160',
    fileSize: '2.2 MB',
    url: forestLakeImg,
    recommendedTheme: 'emerald',
    tags: ['Forest', 'Emerald', 'Mist', 'Calm']
  },
  {
    id: 'aurora-night',
    title: 'Aurora Borealis Fjord',
    subtitle: 'Cosmic emerald waves across arctic sky',
    category: 'Scenery',
    resolution: '4K UHD · 3840×2160',
    fileSize: '2.6 MB',
    url: auroraNightImg,
    recommendedTheme: 'night',
    tags: ['Night', 'Aurora', 'Stars', 'Sapphire']
  },
  {
    id: 'ocean-horizon',
    title: 'Pacific Turquoise Coast',
    subtitle: 'Warm coastal horizon & pristine water line',
    category: 'Scenery',
    resolution: '4K UHD · 3840×2160',
    fileSize: '2.1 MB',
    url: oceanHorizonImg,
    recommendedTheme: 'indigo',
    tags: ['Ocean', 'Coast', 'Azure', 'Horizon']
  },

  // Cyber & Tech
  {
    id: 'cyber-world-map',
    title: 'Cyber Telehealth Matrix',
    subtitle: 'Interconnected global health telemetry nodes',
    category: 'Cyber & Tech',
    resolution: '4K UHD · 3840×2160',
    fileSize: '2.8 MB',
    url: cyberWorldMapImg,
    recommendedTheme: 'cyber',
    tags: ['Cyber', 'Global', 'Nodes', 'Data']
  },
  {
    id: 'clinical-workspace',
    title: 'Clinical AI Command Studio',
    subtitle: 'Multi-screen modern diagnostic environment',
    category: 'Cyber & Tech',
    resolution: '4K UHD · 3840×2160',
    fileSize: '2.3 MB',
    url: clinicalWorkspaceImg,
    recommendedTheme: 'arctic',
    tags: ['Studio', 'Workstation', 'Diagnostic', 'High-Tech']
  },

  // Medical & Bio
  {
    id: 'hologram-anatomy',
    title: 'Holographic Human Organ System',
    subtitle: 'Volumetric bioluminescent anatomical projection',
    category: 'Medical & Bio',
    resolution: '4K UHD · 3840×2160',
    fileSize: '2.7 MB',
    url: hologramAnatomyImg,
    recommendedTheme: 'obsidian',
    tags: ['Hologram', 'Anatomy', 'Organs', '3D Bio']
  },
  {
    id: 'cardiology-vascular',
    title: 'Cardiovascular Micro-Vascular Bed',
    subtitle: 'Arterial coronary perfusion & hemodynamic matrix',
    category: 'Medical & Bio',
    resolution: '4K UHD · 3840×2160',
    fileSize: '2.5 MB',
    url: cardioVascularImg,
    recommendedTheme: 'crimson',
    tags: ['Cardiology', 'Vascular', 'Hemodynamics', 'Heart']
  },
  {
    id: 'crispr-helix',
    title: 'CRISPR Cas-9 Genomic Double Helix',
    subtitle: 'Molecular nucleotide precision gene therapy',
    category: 'Medical & Bio',
    resolution: '4K UHD · 3840×2160',
    fileSize: '2.6 MB',
    url: crisprHelixImg,
    recommendedTheme: 'cyber',
    tags: ['Genomics', 'DNA', 'CRISPR', 'Molecular']
  },
  {
    id: 'neuro-synapse',
    title: 'Synaptic Neuro-Transmitter Matrix',
    subtitle: 'Cortical dendritic arborization & action potentials',
    category: 'Medical & Bio',
    resolution: '4K UHD · 3840×2160',
    fileSize: '2.5 MB',
    url: neuroSynapseImg,
    recommendedTheme: 'amethyst',
    tags: ['Neurology', 'Brain', 'Synapse', 'Cortex']
  },
  {
    id: 'pathogen-defense',
    title: 'Macrophage & Viral Pathogen Defense',
    subtitle: 'Innate immunology phagocytosis & antibody tagging',
    category: 'Medical & Bio',
    resolution: '4K UHD · 3840×2160',
    fileSize: '2.4 MB',
    url: pathogenCellImg,
    recommendedTheme: 'solar',
    tags: ['Immunology', 'Cellular', 'Pathogen', 'Microscope']
  },
  {
    id: 'renal-receptor',
    title: 'Renal Nephron Receptor Architecture',
    subtitle: 'Pharmacodynamic ion channel filtration pathway',
    category: 'Medical & Bio',
    resolution: '4K UHD · 3840×2160',
    fileSize: '2.3 MB',
    url: renalReceptorImg,
    recommendedTheme: 'emerald',
    tags: ['Pharmacology', 'Receptor', 'Nephron', 'Biochemistry']
  },

  // Clinical Centers
  {
    id: 'mulago-facade',
    title: 'Mulago National Specialized Hospital',
    subtitle: 'Premier academic medical complex in Kampala',
    category: 'Clinical Centers',
    resolution: '4K UHD · 3840×2160',
    fileSize: '2.9 MB',
    url: mulagoHospitalImg,
    recommendedTheme: 'daylight',
    tags: ['Hospital', 'Mulago', 'Kampala', 'Public Health']
  },
  {
    id: 'nakasero-center',
    title: 'Nakasero Clinical Care Complex',
    subtitle: 'Modern clinical referral & surgical hospital',
    category: 'Clinical Centers',
    resolution: '4K UHD · 3840×2160',
    fileSize: '2.7 MB',
    url: nakaseroHospitalImg,
    recommendedTheme: 'arctic',
    tags: ['Clinical', 'Nakasero', 'Uganda', 'Tertiary']
  }
];

export const DEFAULT_SEARCH_BG_URL = alpineSunriseImg;

/**
 * Migrate any legacy remote URL (or empty string) stored in localStorage
 * cleanly to our reliable bundled high-res default.
 */
export function resolvePersistedSearchBg(rawUrl: string | null): string {
  if (!rawUrl) return DEFAULT_SEARCH_BG_URL;
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  if (trimmed.includes('images.unsplash.com')) {
    if (trimmed.includes('1448375240586')) return forestLakeImg;
    if (trimmed.includes('1531366936337')) return auroraNightImg;
    if (trimmed.includes('1507525428034')) return oceanHorizonImg;
    return alpineSunriseImg;
  }
  return trimmed;
}

/**
 * Trigger an in-app browser download for any high-resolution wallpaper preset.
 */
export function downloadWallpaperPresetToDisk(preset: Search4kBackgroundPreset): void {
  try {
    const link = document.createElement('a');
    link.href = preset.url;
    link.download = `Doctorian-4K-${preset.id}.jpg`;
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  } catch (err) {
    console.warn('Direct file download fallback:', err);
  }
}

