CREATE TABLE public.answer_errors (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 created_at timestamptz NOT NULL DEFAULT now(),
 user_id uuid,
 source text NOT NULL,
 stage text NOT NULL DEFAULT '',
 message text NOT NULL,
 detail text NOT NULL DEFAULT '',
 question text NOT NULL DEFAULT '',
 page_host text NOT NULL DEFAULT '',
 extension_version text NOT NULL DEFAULT ''
);
CREATE INDEX answer_errors_recent ON public.answer_errors (created_at DESC, id DESC);
REVOKE ALL ON public.answer_errors FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.answer_errors TO service_role;
ALTER TABLE public.answer_errors ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER live_insert AFTER INSERT ON public.answer_errors REFERENCING NEW TABLE AS new_rows FOR EACH STATEMENT EXECUTE FUNCTION public.ring_live_updates();