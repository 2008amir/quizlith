ALTER TABLE public.contact_submissions ADD COLUMN read_at timestamptz;
ALTER TABLE public.extension_feedback ADD COLUMN read_at timestamptz, ADD COLUMN name text, ADD COLUMN email text;
CREATE INDEX contact_submissions_recent_idx ON public.contact_submissions (created_at DESC, id);
CREATE INDEX extension_feedback_recent_idx ON public.extension_feedback (created_at DESC, id);
CREATE TABLE public.support_messages (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL REFERENCES public.member_accounts(id) ON DELETE CASCADE,
 from_admin boolean NOT NULL DEFAULT false,
 admin_id uuid REFERENCES public.member_accounts(id) ON DELETE SET NULL,
 body text NOT NULL DEFAULT '',
 attachment_path text,
 attachment_name text,
 attachment_type text,
 attachment_size integer,
 read_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now(),
 CONSTRAINT support_messages_body_length CHECK (length(body) <= 4000),
 CONSTRAINT support_messages_content CHECK (body <> '' OR attachment_path IS NOT NULL)
);
CREATE INDEX support_messages_thread_idx ON public.support_messages (user_id, created_at DESC, id);
CREATE INDEX support_messages_unread_idx ON public.support_messages (user_id, from_admin) WHERE read_at IS NULL;
CREATE INDEX support_messages_admin_idx ON public.support_messages (admin_id);
REVOKE ALL ON public.support_messages FROM anon, authenticated;
GRANT ALL ON public.support_messages TO service_role;
ALTER TABLE public.support_messages ENABLE ROW LEVEL SECURITY;
CREATE FUNCTION public.admin_support_threads(p_page integer) RETURNS TABLE(user_id uuid,email text,name text,last_body text,last_attachment text,last_from_admin boolean,last_at timestamptz,unread bigint,total bigint) LANGUAGE sql STABLE SET search_path=public AS $$
WITH t AS (SELECT m.user_id uid, max(m.created_at) last_at, count(*) FILTER (WHERE NOT m.from_admin AND m.read_at IS NULL) unread FROM public.support_messages m GROUP BY m.user_id)
SELECT t.uid,a.email,a.display_name,l.body,l.attachment_name,l.from_admin,t.last_at,t.unread,count(*) OVER()
FROM t JOIN public.member_accounts a ON a.id=t.uid
CROSS JOIN LATERAL (SELECT s.body,s.attachment_name,s.from_admin FROM public.support_messages s WHERE s.user_id=t.uid ORDER BY s.created_at DESC,s.id DESC LIMIT 1) l
ORDER BY t.last_at DESC,t.uid LIMIT 20 OFFSET greatest(p_page,0)*20 $$;
REVOKE EXECUTE ON FUNCTION public.admin_support_threads(integer) FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.admin_support_threads(integer) TO service_role;