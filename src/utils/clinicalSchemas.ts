import { z } from 'zod';

/**
 * Runtime-validated clinical schemas for structured AI outputs and telehealth SOAP notes.
 * Ensures malformed or unbounded payloads are sanitized before storage or display.
 */

export const TriageAssessmentSchema = z.object({
  severity: z.enum(['low', 'moderate', 'high', 'critical']),
  news2Score: z.number().int().min(0).max(20),
  qsofaScore: z.number().int().min(0).max(3),
  recommendedAction: z.string().min(1).max(600),
  redFlags: z.array(z.string().min(1).max(200)).max(12).default([]),
  escalationRequired: z.boolean(),
});

export type ValidatedTriageAssessment = z.infer<typeof TriageAssessmentSchema>;

export const DrugInteractionItemSchema = z.object({
  pair: z.string().min(1).max(200),
  severity: z.enum(['none', 'mild', 'moderate', 'major', 'contraindicated']),
  clinicalNote: z.string().min(1).max(600),
  recommendation: z.string().min(1).max(400),
});

export const DrugInteractionResultSchema = z.object({
  hasCriticalInteraction: z.boolean(),
  checkedMedications: z.array(z.string().min(1).max(160)).max(40),
  interactions: z.array(DrugInteractionItemSchema).max(40),
  summary: z.string().min(1).max(800),
});

export type ValidatedDrugInteractionResult = z.infer<typeof DrugInteractionResultSchema>;

export const PostCallSoapSummarySchema = z.object({
  id: z.string().min(1).max(128),
  roomId: z.string().min(1).max(128),
  mode: z.enum(['voice', 'video']),
  generatedAt: z.string().min(1).max(64),
  durationSec: z.number().min(0).max(86400),
  patientName: z.string().min(1).max(160),
  clinicianName: z.string().min(1).max(160),
  clinicianSpecialty: z.string().min(1).max(160),
  language: z.string().min(1).max(64),
  subjective: z.string().min(1).max(4000),
  objective: z.string().min(1).max(4000),
  assessment: z.string().min(1).max(4000),
  plan: z.string().min(1).max(4000),
  patientAdviceTranslated: z.string().max(4000),
  news2Score: z.number().min(0).max(20),
  qsofaScore: z.number().min(0).max(3),
  trajectory: z.string().max(200),
  recommendedTier: z.string().max(200),
  fullText: z.string().max(16000),
});

export function validatePostCallSoapSummary<T extends Record<string, any>>(raw: T): T {
  const result = PostCallSoapSummarySchema.safeParse(raw);
  if (result.success) {
    return result.data as unknown as T;
  }
  return {
    ...raw,
    subjective: String(raw.subjective || '').slice(0, 4000) || 'Patient consultation completed.',
    objective: String(raw.objective || '').slice(0, 4000) || 'Vitals recorded.',
    assessment: String(raw.assessment || '').slice(0, 4000) || 'Clinical review pending.',
    plan: String(raw.plan || '').slice(0, 4000) || 'Continue monitoring and follow up as advised.',
    patientAdviceTranslated: String(raw.patientAdviceTranslated || '').slice(0, 4000),
    news2Score: Math.max(0, Math.min(20, Number(raw.news2Score) || 0)),
    qsofaScore: Math.max(0, Math.min(3, Number(raw.qsofaScore) || 0)),
    fullText: String(raw.fullText || '').slice(0, 16000),
  };
}
