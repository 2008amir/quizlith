CREATE OR REPLACE FUNCTION public.acquire_live_topic(p_scope text,p_owner uuid DEFAULT NULL,p_version integer DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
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