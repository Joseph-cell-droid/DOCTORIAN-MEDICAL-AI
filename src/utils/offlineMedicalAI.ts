/**
 * Doctorian Autonomous Offline Clinical Knowledge Core
 * Re-exports structured WHO / Uganda Clinical Guidelines clinical datasets and delegates
 * inference to Doctorian's from-scratch on-device CPU Self-Learning Neural AI Engine.
 */

export {
  OFFLINE_CLINICAL_CONDITIONS,
  OFFLINE_ESSENTIAL_DRUGS,
  LAB_INTERPRETERS,
  UGANDAN_LANGUAGE_PROFILES,
  type OfflineConditionNode,
  type OfflineDrugNode,
  type UgandanLangProfile
} from '../data/offlineClinicalData';

import { runLocalCpuInference, type LocalAiHistoryTurn } from '../services/localCpuModel';

/**
 * Runs on-device CPU neural inference with hybrid semantic ranking, autonomous mistake
 * learning, multi-turn context tracking, and natural-language response synthesis.
 */
export function runAutonomousOfflineMedicalAI(
  msg: string,
  targetLanguage?: string,
  history: LocalAiHistoryTurn[] = []
): string {
  return runLocalCpuInference(msg, targetLanguage, history).text;
}
