import { createFileRoute } from '@tanstack/react-router';
import { useMutation, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { ChevronDown } from 'lucide-react';
import { toast } from 'sonner';
import { MemberIntro } from '@/components/member-layout';
import { AdminError } from '@/components/admin-layout';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { aiModelsQuery } from '@/lib/admin.queries';
import { saveAiSettings } from '@/lib/admin.functions';
import { ESSAY_MODELS, MCQ_MODELS, MODEL_INFO, aiModelsSchema, type AiModel } from '@/lib/ai-models';
import { pageHead } from '@/lib/membership';

export const Route = createFileRoute('/admin/ai-setting')({
  loader: ({ context }) => context.queryClient.ensureQueryData(aiModelsQuery(context.adminId)),
  head: () => pageHead('Admin AI setting', 'Choose the AI model for essay and multiple-choice answers.', true),
  component: AiSetting,
  errorComponent: AdminError,
  notFoundComponent: () => <p>AI setting not found.</p>,
});

function AiSetting() {
  const { adminId } = Route.useRouteContext();
  const options = aiModelsQuery(adminId);
  const { data } = useSuspenseQuery(options);
  const queryClient = useQueryClient();
  const save = useServerFn(saveAiSettings);
  const mutation = useMutation({
    mutationFn: save,
    onSuccess: (models) => { queryClient.setQueryData(options.queryKey, models); toast.success('AI model saved.'); },
    onError: () => toast.error('The AI model could not be saved. Please try again.'),
  });
  return <>
    <MemberIntro eyebrow="ANSWER ENGINE" title="AI setting." description="Choose the model that answers each kind of question, in the extension and on the website. A change applies from the next answer." />
    <div className="grid gap-5 lg:grid-cols-2">
      <ModelPicker title="Essay" description="Written answers." models={ESSAY_MODELS} value={data.essay} disabled={mutation.isPending} onChange={(value) => mutation.mutate({ data: { essay: aiModelsSchema.shape.essay.parse(value) } })} />
      <ModelPicker title="MCQ" description="Multiple-choice answers." models={MCQ_MODELS} value={data.mcq} disabled={mutation.isPending} onChange={(value) => mutation.mutate({ data: { mcq: aiModelsSchema.shape.mcq.parse(value) } })} />
    </div>
    <p className="mt-5 text-sm text-muted-foreground">If the chosen model is busy, slow or refuses, {MODEL_INFO['gemini-3.5-flash-lite'].name} answers instead.</p>
  </>;
}

function ModelPicker({ title, description, models, value, disabled, onChange }: { title: string; description: string; models: readonly AiModel[]; value: AiModel; disabled: boolean; onChange: (value: string) => void }) {
  return <section className="admin-card">
    <h2 className="font-display text-xl font-semibold">{title}</h2>
    <p className="mt-1 mb-4 text-sm text-muted-foreground">{description}</p>
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" className="w-full justify-between" disabled={disabled} aria-label={`${title} model: ${MODEL_INFO[value].name}`}>{MODEL_INFO[value].name}<ChevronDown className="size-4" /></Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-(--radix-dropdown-menu-trigger-width)">
        <DropdownMenuRadioGroup value={value} onValueChange={(next) => { if (next !== value) onChange(next); }}>
          {models.map((model) => <DropdownMenuRadioItem key={model} value={model} className="py-2.5">
            <span><span className="block font-medium">{MODEL_INFO[model].name}</span><span className="block text-xs text-muted-foreground">{MODEL_INFO[model].note}</span></span>
          </DropdownMenuRadioItem>)}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
    <p className="mt-3 text-xs text-muted-foreground">{MODEL_INFO[value].note}</p>
  </section>;
}
