CREATE TABLE public.live_update_topics (
 scope text NOT NULL CHECK (scope IN ('public','member','admin')),
 owner_key text NOT NULL,
 owner_id uuid REFERENCES public.member_accounts(id) ON DELETE CASCADE,
 session_version integer,
 topic text NOT NULL UNIQUE,
 expires_at timestamptz NOT NULL,
 PRIMARY KEY (scope,owner_key),
 CHECK ((scope='public' AND owner_id IS NULL AND owner_key='public' AND session_version IS NULL) OR (scope IN ('member','admin') AND owner_id IS NOT NULL AND owner_key=owner_id::text AND session_version IS NOT NULL))
);
CREATE INDEX live_update_topics_owner_idx ON public.live_update_topics(owner_id);
GRANT ALL ON public.live_update_topics TO service_role;
ALTER TABLE public.live_update_topics ENABLE ROW LEVEL SECURITY;

CREATE FUNCTION public.acquire_live_topic(p_scope text,p_owner uuid,p_version integer) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE t public.live_update_topics;
BEGIN
 IF p_scope='public' THEN
  IF p_owner IS NOT NULL OR p_version IS NOT NULL THEN RAISE EXCEPTION 'Invalid public topic'; END IF;
 ELSIF p_scope IN ('member','admin') THEN
  IF NOT EXISTS(SELECT 1 FROM public.member_accounts a WHERE a.id=p_owner AND a.session_version=p_version AND NOT a.disabled) THEN RAISE EXCEPTION 'Invalid member'; END IF;
  IF p_scope='admin' AND NOT EXISTS(SELECT 1 FROM public.member_roles r WHERE r.user_id=p_owner AND r.role='admin') THEN RAISE EXCEPTION 'Admin access required'; END IF;
 ELSE RAISE EXCEPTION 'Invalid scope'; END IF;
 INSERT INTO public.live_update_topics AS existing(scope,owner_key,owner_id,session_version,topic,expires_at)
 VALUES(p_scope,coalesce(p_owner::text,'public'),p_owner,p_version,'quizlith-live-'||encode(extensions.gen_random_bytes(32),'hex'),now()+interval '1 hour')
 ON CONFLICT(scope,owner_key) DO UPDATE SET
 topic=CASE WHEN existing.expires_at<=now() OR existing.session_version IS DISTINCT FROM EXCLUDED.session_version THEN EXCLUDED.topic ELSE existing.topic END,
 expires_at=CASE WHEN existing.expires_at<=now() OR existing.session_version IS DISTINCT FROM EXCLUDED.session_version THEN EXCLUDED.expires_at ELSE existing.expires_at END,
 session_version=EXCLUDED.session_version
 RETURNING * INTO t;
 RETURN jsonb_build_object('scope',t.scope,'topic',t.topic,'expiresAt',t.expires_at);
END $$;
REVOKE ALL ON FUNCTION public.acquire_live_topic(text,uuid,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.acquire_live_topic(text,uuid,integer) TO service_role;

CREATE FUNCTION public.can_read_live_topic(p_topic text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT EXISTS(SELECT 1 FROM public.live_update_topics t WHERE t.topic=p_topic AND t.expires_at>now() AND
 (t.scope='public' OR EXISTS(SELECT 1 FROM public.member_accounts a WHERE a.id=t.owner_id AND NOT a.disabled AND a.session_version=t.session_version AND
 (t.scope='member' OR EXISTS(SELECT 1 FROM public.member_roles r WHERE r.user_id=a.id AND r.role='admin')))))
$$;
REVOKE ALL ON FUNCTION public.can_read_live_topic(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.can_read_live_topic(text) TO anon,authenticated,service_role;
CREATE POLICY quizlith_private_doorbells ON realtime.messages FOR SELECT TO anon,authenticated
 USING (extension='broadcast' AND (SELECT public.can_read_live_topic((SELECT realtime.topic()))));

CREATE FUNCTION public.ring_live_updates() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE ids text[] := '{}'; old_ids text[] := '{}'; t record; changed boolean;
BEGIN
 IF TG_OP='UPDATE' THEN
  IF TG_TABLE_NAME='member_accounts' THEN
   SELECT EXISTS(SELECT 1 FROM new_rows n JOIN old_rows o USING(id) WHERE n IS DISTINCT FROM o) INTO changed;
  ELSE SELECT EXISTS(SELECT 1 FROM new_rows) INTO changed; END IF;
 ELSE
  IF TG_OP='DELETE' THEN SELECT EXISTS(SELECT 1 FROM old_rows) INTO changed;
  ELSE SELECT EXISTS(SELECT 1 FROM new_rows) INTO changed; END IF;
 END IF;
 IF NOT changed THEN RETURN NULL; END IF;
 IF TG_NARGS>0 THEN
  IF TG_OP<>'DELETE' THEN
   SELECT coalesce(array_agg(DISTINCT v),'{}') INTO ids FROM new_rows r CROSS JOIN LATERAL unnest(ARRAY[to_jsonb(r)->>TG_ARGV[0],CASE WHEN TG_NARGS>1 THEN to_jsonb(r)->>TG_ARGV[1] END]) v WHERE v IS NOT NULL;
  END IF;
  IF TG_OP<>'INSERT' THEN
   SELECT coalesce(array_agg(DISTINCT v),'{}') INTO old_ids FROM old_rows r CROSS JOIN LATERAL unnest(ARRAY[to_jsonb(r)->>TG_ARGV[0],CASE WHEN TG_NARGS>1 THEN to_jsonb(r)->>TG_ARGV[1] END]) v WHERE v IS NOT NULL;
  END IF;
 END IF;
 FOR t IN SELECT topic FROM public.live_update_topics WHERE expires_at>now() AND
 ((scope='public' AND TG_TABLE_NAME='billing_plans') OR scope='admin' OR (scope='member' AND (owner_key=ANY(ids) OR owner_key=ANY(old_ids))))
 LOOP
  PERFORM realtime.send('{}'::jsonb,'changed',t.topic,true);
 END LOOP;
 RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION public.ring_live_updates() FROM PUBLIC,anon,authenticated;

DO $$
DECLARE name text; args text; event text;
BEGIN
 FOREACH name IN ARRAY ARRAY['billing_plans','contact_submissions','extension_feedback','wallet_entries','support_messages','answer_requests','answer_credit_grants','member_subscriptions','member_referrals','profiles','member_roles','member_accounts'] LOOP
  args:=CASE WHEN name IN ('profiles','member_accounts') THEN quote_literal('id') WHEN name='member_referrals' THEN quote_literal('referrer_id')||','||quote_literal('referred_user_id') WHEN name IN ('billing_plans','contact_submissions','extension_feedback','wallet_entries') THEN '' ELSE quote_literal('user_id') END;
  FOREACH event IN ARRAY ARRAY['INSERT','UPDATE','DELETE'] LOOP
   EXECUTE format('CREATE TRIGGER %I AFTER %s ON public.%I REFERENCING %s FOR EACH STATEMENT EXECUTE FUNCTION public.ring_live_updates(%s)',
    'live_'||lower(event),event,name,CASE event WHEN 'INSERT' THEN 'NEW TABLE AS new_rows' WHEN 'DELETE' THEN 'OLD TABLE AS old_rows' ELSE 'NEW TABLE AS new_rows OLD TABLE AS old_rows' END,args);
  END LOOP;
 END LOOP;
END $$;