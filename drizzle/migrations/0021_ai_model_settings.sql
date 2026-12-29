CREATE TABLE public.ai_settings (
 id boolean PRIMARY KEY DEFAULT true CHECK (id),
 essay_model text NOT NULL DEFAULT 'gemini-3.5-flash-lite',
 mcq_model text NOT NULL DEFAULT 'gemini-decision-2',
 updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO public.ai_settings DEFAULT VALUES;
REVOKE ALL ON public.ai_settings FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.ai_settings TO service_role;
ALTER TABLE public.ai_settings ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER live_update AFTER UPDATE ON public.ai_settings REFERENCING NEW TABLE AS new_rows OLD TABLE AS old_rows FOR EACH STATEMENT EXECUTE FUNCTION public.ring_live_updates();