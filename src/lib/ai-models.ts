// The AI models an admin can choose between for each kind of question.
import { z } from 'zod';

export const DEFAULT_FALLBACK_MODEL = 'gemini-3.5-flash-lite';
export const ESSAY_MODELS = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-2.5-flash-lite', 'gemini-3.6-flash'] as const;
export const MCQ_MODELS = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-decision-2', 'gemini-decision-1', 'gemini-2.5-flash-lite', 'gemini-3.6-flash'] as const;
export type AiModel = (typeof MCQ_MODELS)[number];
export type AiModels = { essay: (typeof ESSAY_MODELS)[number]; mcq: AiModel };
export const DEFAULT_MODELS: AiModels = { essay: 'gemini-3.5-flash-lite', mcq: 'gemini-decision-2' };

export const MODEL_INFO: Record<AiModel, { name: string; note: string }> = {
  'gemini-3.5-flash-lite': { name: 'Gemini 3.5 Flash Lite', note: 'Fast. Also the fallback for every other model.' },
  'gemini-3.1-flash-lite': { name: 'Gemini 3.1 Flash Lite', note: 'Fast, older version.' },
  'gemini-decision-2': { name: 'Gemini Decision 2', note: 'Made for picking one option from a list.' },
  'gemini-decision-1': { name: 'Gemini Decision 1', note: 'Earlier version of Decision 2.' },
  'gemini-2.5-flash-lite': { name: 'Gemini 2.5 Flash Lite', note: 'Google has closed this model to new API keys. If it refuses, the fallback answers.' },
  'gemini-3.6-flash': { name: 'Gemini 3.6 Flash', note: 'Slower. The fallback steps in if it takes too long.' },
};

// Anything unknown in storage falls back to the default rather than failing an answer.
export const aiModelsSchema = z.object({ essay: z.enum(ESSAY_MODELS), mcq: z.enum(MCQ_MODELS) });
export const aiModelChangeSchema = aiModelsSchema.partial().refine((value) => value.essay || value.mcq, 'Choose a model.');
export function readModels(row: { essay_model: string; mcq_model: string } | null | undefined): AiModels {
  return {
    essay: aiModelsSchema.shape.essay.catch(DEFAULT_MODELS.essay).parse(row?.essay_model),
    mcq: aiModelsSchema.shape.mcq.catch(DEFAULT_MODELS.mcq).parse(row?.mcq_model),
  };
}
