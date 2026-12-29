import { supabaseAdmin } from '@/integrations/supabase/client.server';
import { DEFAULT_MODELS, readModels, type AiModels } from './ai-models';

async function load(): Promise<AiModels> {
  const { data, error } = await supabaseAdmin.from('ai_settings').select('essay_model,mcq_model').eq('id', true).maybeSingle();
  if (error) throw new Error('The AI settings could not be loaded.');
  return readModels(data);
}

// Used while answering: a settings hiccup must not cost the member their answer.
export async function answerModels(): Promise<AiModels> {
  try { return await load(); } catch (error) { console.error('AI settings unavailable, using defaults:', error); return DEFAULT_MODELS; }
}

export async function adminAiModels() {
  const { requireAdmin } = await import('./admin.server');
  await requireAdmin();
  return load();
}

export async function saveAiModels(change: { essay?: AiModels['essay'] | undefined; mcq?: AiModels['mcq'] | undefined }) {
  const { requireAdmin } = await import('./admin.server');
  await requireAdmin();
  const { data, error } = await supabaseAdmin.from('ai_settings').update({
    ...(change.essay && { essay_model: change.essay }),
    ...(change.mcq && { mcq_model: change.mcq }),
    updated_at: new Date().toISOString(),
  }).eq('id', true).select('essay_model,mcq_model').single();
  if (error) throw new Error('The AI model could not be saved. Please try again.');
  return readModels(data);
}
