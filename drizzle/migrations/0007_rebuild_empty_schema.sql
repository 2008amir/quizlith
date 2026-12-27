-- 0000_daily_answer_allowance
CREATE TABLE public.answer_requests (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL,
 answer_day date NOT NULL DEFAULT (now() AT TIME ZONE 'UTC')::date,
 completed boolean NOT NULL DEFAULT false,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX answer_requests_user_day_idx ON public.answer_requests(user_id, answer_day, completed);
GRANT SELECT ON public.answer_requests TO authenticated;
GRANT ALL ON public.answer_requests TO service_role;
ALTER TABLE public.answer_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own answer requests" ON public.answer_requests FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE FUNCTION public.answer_stats(p_user_id uuid) RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
 SELECT jsonb_build_object('remaining', greatest(0, 15 - count(*) FILTER (WHERE answer_day = (now() AT TIME ZONE 'UTC')::date AND (completed OR created_at > now() - interval '2 minutes'))), 'today', count(*) FILTER (WHERE completed AND answer_day = (now() AT TIME ZONE 'UTC')::date), 'total', count(*) FILTER (WHERE completed), 'limit', 15, 'resetsAt', ((now() AT TIME ZONE 'UTC')::date + 1)::timestamp AT TIME ZONE 'UTC') FROM public.answer_requests WHERE user_id = p_user_id;
$$;
CREATE FUNCTION public.reserve_answer(p_user_id uuid) RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE v_id uuid;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended(p_user_id::text, 0));
 IF (SELECT count(*) FROM public.answer_requests WHERE user_id = p_user_id AND answer_day = (now() AT TIME ZONE 'UTC')::date AND (completed OR created_at > now() - interval '2 minutes')) >= 15 THEN RETURN NULL; END IF;
 INSERT INTO public.answer_requests(user_id) VALUES (p_user_id) RETURNING id INTO v_id;
 RETURN v_id;
END;
$$;
CREATE FUNCTION public.finish_answer(p_user_id uuid, p_request_id uuid, p_success boolean) RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE v_count integer;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended(p_user_id::text, 0));
 IF p_success THEN
 UPDATE public.answer_requests SET completed = true WHERE id = p_request_id AND user_id = p_user_id AND NOT completed AND created_at > now() - interval '2 minutes';
 ELSE
 DELETE FROM public.answer_requests WHERE id = p_request_id AND user_id = p_user_id AND NOT completed;
 END IF;
 GET DIAGNOSTICS v_count = ROW_COUNT;
 RETURN v_count = 1;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.answer_stats(uuid), public.reserve_answer(uuid), public.finish_answer(uuid,uuid,boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.answer_stats(uuid), public.reserve_answer(uuid), public.finish_answer(uuid,uuid,boolean) TO service_role;

-- 0001_shared_browser_answer_allowance
CREATE TABLE public.answer_browsers (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), created_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.answer_browsers TO service_role;
ALTER TABLE public.answer_browsers ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.answer_browser_accounts (browser_id uuid NOT NULL REFERENCES public.answer_browsers(id), user_id uuid NOT NULL, PRIMARY KEY(browser_id,user_id));
CREATE INDEX answer_browser_accounts_user_idx ON public.answer_browser_accounts(user_id);
GRANT ALL ON public.answer_browser_accounts TO service_role;
ALTER TABLE public.answer_browser_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.answer_requests ADD COLUMN browser_id uuid REFERENCES public.answer_browsers(id);
CREATE INDEX answer_requests_browser_day_idx ON public.answer_requests(browser_id,answer_day);
CREATE FUNCTION public.register_answer_browser(p_user_id uuid, p_browser_id uuid DEFAULT NULL) RETURNS uuid LANGUAGE plpgsql SET search_path TO public AS $$
DECLARE v_id uuid;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended(p_user_id::text,0));
 IF p_browser_id IS NOT NULL THEN
 SELECT id INTO v_id FROM public.answer_browsers WHERE id=p_browser_id;
 IF v_id IS NULL THEN RAISE EXCEPTION 'Invalid browser identifier'; END IF;
 ELSE
 SELECT browser_id INTO v_id FROM public.answer_browser_accounts WHERE user_id=p_user_id ORDER BY browser_id LIMIT 1;
 IF v_id IS NULL THEN INSERT INTO public.answer_browsers DEFAULT VALUES RETURNING id INTO v_id; END IF;
 END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(v_id::text,1));
 INSERT INTO public.answer_browser_accounts(browser_id,user_id) VALUES(v_id,p_user_id) ON CONFLICT DO NOTHING;
 RETURN v_id;
END; $$;
CREATE FUNCTION public.browser_answer_stats(p_user_id uuid,p_browser_id uuid) RETURNS jsonb LANGUAGE plpgsql SET search_path TO public AS $$
DECLARE v_used bigint; v_stats jsonb;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.answer_browser_accounts WHERE browser_id=p_browser_id AND user_id=p_user_id) THEN RAISE EXCEPTION 'Browser not registered for account'; END IF;
 SELECT count(*) INTO v_used FROM public.answer_requests r WHERE r.answer_day=(now() AT TIME ZONE 'UTC')::date AND (r.completed OR r.created_at>now()-interval '2 minutes') AND (r.browser_id=p_browser_id OR r.user_id IN (SELECT user_id FROM public.answer_browser_accounts WHERE browser_id=p_browser_id));
 SELECT public.answer_stats(p_user_id) INTO v_stats;
 RETURN v_stats || jsonb_build_object('remaining',least((v_stats->>'remaining')::bigint,greatest(0,15-v_used)));
END; $$;
CREATE FUNCTION public.reserve_browser_answer(p_user_id uuid,p_browser_id uuid) RETURNS uuid LANGUAGE plpgsql SET search_path TO public AS $$
DECLARE v_id uuid; v_stats jsonb;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended(p_user_id::text,0));
 PERFORM pg_advisory_xact_lock(hashtextextended(p_browser_id::text,1));
 v_stats:=public.browser_answer_stats(p_user_id,p_browser_id);
 IF (v_stats->>'remaining')::integer<=0 THEN RETURN NULL; END IF;
 INSERT INTO public.answer_requests(user_id,browser_id) VALUES(p_user_id,p_browser_id) RETURNING id INTO v_id;
 RETURN v_id;
END; $$;
REVOKE ALL ON FUNCTION public.register_answer_browser(uuid,uuid),public.browser_answer_stats(uuid,uuid),public.reserve_browser_answer(uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.register_answer_browser(uuid,uuid),public.browser_answer_stats(uuid,uuid),public.reserve_browser_answer(uuid,uuid) TO service_role;
COMMENT ON FUNCTION public.reserve_answer(uuid) IS 'DEPRECATED: application entry points use reserve_browser_answer for account and browser limits';

-- 0002_member_website_accounts_credits_history
CREATE TABLE public.profiles (id uuid PRIMARY KEY, display_name text NOT NULL DEFAULT 'Learner', theme text NOT NULL DEFAULT 'dark', human_typing boolean NOT NULL DEFAULT true, referral_code text NOT NULL UNIQUE DEFAULT substr(replace(gen_random_uuid()::text,'-',''),1,16), created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT, UPDATE ON public.profiles TO authenticated; GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY profiles_read ON public.profiles FOR SELECT TO authenticated USING (id=(select auth.uid()));
CREATE POLICY profiles_update ON public.profiles FOR UPDATE TO authenticated USING (id=(select auth.uid())) WITH CHECK (id=(select auth.uid()));
REVOKE UPDATE ON public.profiles FROM authenticated; GRANT UPDATE(display_name,theme,human_typing) ON public.profiles TO authenticated;
CREATE TABLE public.member_subscriptions (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL, plan text NOT NULL, interval text NOT NULL, starts_at timestamptz NOT NULL, ends_at timestamptz NOT NULL, expires_at timestamptz NOT NULL, status text NOT NULL DEFAULT 'active');
CREATE INDEX member_subscriptions_user_idx ON public.member_subscriptions(user_id,starts_at DESC);
CREATE TABLE public.answer_credit_grants (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL, source text NOT NULL, credits integer, starts_at timestamptz NOT NULL DEFAULT now(), expires_at timestamptz, subscription_id uuid REFERENCES public.member_subscriptions(id), created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX answer_credit_grants_user_idx ON public.answer_credit_grants(user_id,expires_at); CREATE INDEX answer_credit_grants_subscription_idx ON public.answer_credit_grants(subscription_id);
GRANT SELECT ON public.member_subscriptions,public.answer_credit_grants TO authenticated; GRANT ALL ON public.member_subscriptions,public.answer_credit_grants TO service_role;
ALTER TABLE public.member_subscriptions ENABLE ROW LEVEL SECURITY; ALTER TABLE public.answer_credit_grants ENABLE ROW LEVEL SECURITY;
CREATE POLICY subscription_read ON public.member_subscriptions FOR SELECT TO authenticated USING (user_id=(select auth.uid()));
CREATE POLICY grants_read ON public.answer_credit_grants FOR SELECT TO authenticated USING (user_id=(select auth.uid()));
ALTER TABLE public.answer_requests ADD COLUMN question text, ADD COLUMN answer text, ADD COLUMN explanation text, ADD COLUMN provider text, ADD COLUMN confidence text, ADD COLUMN credit_source text NOT NULL DEFAULT 'daily', ADD COLUMN credit_grant_id uuid REFERENCES public.answer_credit_grants(id), ADD COLUMN is_test boolean NOT NULL DEFAULT false;
CREATE INDEX answer_requests_credit_grant_idx ON public.answer_requests(credit_grant_id); CREATE INDEX answer_requests_history_idx ON public.answer_requests(user_id,created_at DESC,id DESC);
CREATE TABLE public.member_referrals (referred_user_id uuid PRIMARY KEY, referrer_id uuid NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), rewarded_at timestamptz, grant_id uuid REFERENCES public.answer_credit_grants(id));
CREATE INDEX member_referrals_referrer_idx ON public.member_referrals(referrer_id,created_at DESC); CREATE INDEX member_referrals_grant_idx ON public.member_referrals(grant_id);
GRANT SELECT ON public.member_referrals TO authenticated; GRANT ALL ON public.member_referrals TO service_role;
ALTER TABLE public.member_referrals ENABLE ROW LEVEL SECURITY;
CREATE POLICY referrals_read ON public.member_referrals FOR SELECT TO authenticated USING(referrer_id=(select auth.uid()));
CREATE TABLE public.visitor_trials(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.visitor_trial_requests(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),visitor_id uuid NOT NULL REFERENCES public.visitor_trials(id),completed boolean NOT NULL DEFAULT false,created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX visitor_trial_requests_visitor_idx ON public.visitor_trial_requests(visitor_id,created_at);
GRANT ALL ON public.visitor_trials, public.visitor_trial_requests TO service_role;
ALTER TABLE public.visitor_trials ENABLE ROW LEVEL SECURITY; ALTER TABLE public.visitor_trial_requests ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.contact_submissions(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),name text NOT NULL,email text NOT NULL,message text NOT NULL,created_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.contact_submissions TO service_role; ALTER TABLE public.contact_submissions ENABLE ROW LEVEL SECURITY;
CREATE FUNCTION public.active_credit_balance(p_user_id uuid) RETURNS jsonb LANGUAGE sql STABLE SET search_path=public AS $$ SELECT jsonb_build_object('unlimited',coalesce(bool_or(credits IS NULL),false),'subscription',coalesce(sum(remaining) FILTER(WHERE source='subscription' AND credits IS NOT NULL),0),'referral',coalesce(sum(remaining) FILTER(WHERE source='referral'),0)) FROM (SELECT g.source,g.credits,greatest(0,g.credits-(SELECT count(*) FROM public.answer_requests r WHERE r.credit_grant_id=g.id AND (r.completed OR r.created_at>now()-interval '2 minutes'))) remaining FROM public.answer_credit_grants g WHERE g.user_id=p_user_id AND g.starts_at<=now() AND (g.expires_at IS NULL OR g.expires_at>now())) x $$;
CREATE OR REPLACE FUNCTION public.browser_answer_stats(p_user_id uuid,p_browser_id uuid) RETURNS jsonb LANGUAGE plpgsql SET search_path=public AS $$ DECLARE v_daily bigint; v_account_daily bigint; v_today bigint; v_total bigint; v_tests bigint; v_balance jsonb; v_remaining bigint; BEGIN
IF NOT EXISTS(SELECT 1 FROM public.answer_browser_accounts WHERE browser_id=p_browser_id AND user_id=p_user_id) THEN RAISE EXCEPTION 'Browser not registered'; END IF;
SELECT count(*) INTO v_daily FROM public.answer_requests r WHERE r.credit_source='daily' AND r.answer_day=(now() AT TIME ZONE 'UTC')::date AND (r.completed OR r.created_at>now()-interval '2 minutes') AND (r.browser_id=p_browser_id OR r.user_id IN(SELECT user_id FROM public.answer_browser_accounts WHERE browser_id=p_browser_id));
SELECT count(*) FILTER(WHERE credit_source='daily' AND answer_day=(now() AT TIME ZONE 'UTC')::date AND (completed OR created_at>now()-interval '2 minutes')), count(*) FILTER(WHERE completed AND answer_day=(now() AT TIME ZONE 'UTC')::date),count(*) FILTER(WHERE completed),count(*) FILTER(WHERE credit_source='test' AND answer_day=(now() AT TIME ZONE 'UTC')::date AND (completed OR created_at>now()-interval '2 minutes')) INTO v_account_daily,v_today,v_total,v_tests FROM public.answer_requests WHERE user_id=p_user_id;
v_remaining:=greatest(0,least(15-v_daily,15-v_account_daily)); v_balance:=public.active_credit_balance(p_user_id);
RETURN jsonb_build_object('remaining',v_remaining+(v_balance->>'subscription')::bigint+(v_balance->>'referral')::bigint+CASE WHEN (v_balance->>'unlimited')::boolean THEN 2147483647 ELSE 0 END,'daily',v_remaining,'today',v_today,'total',v_total,'testRemaining',greatest(0,2-v_tests)) || v_balance; END $$;
CREATE FUNCTION public.reserve_member_answer(p_user_id uuid,p_browser_id uuid,p_test boolean) RETURNS uuid LANGUAGE plpgsql SET search_path=public AS $$ DECLARE v_stats jsonb;v_source text;v_grant uuid;v_id uuid;BEGIN
PERFORM pg_advisory_xact_lock(hashtextextended(p_user_id::text,0)); PERFORM pg_advisory_xact_lock(hashtextextended(p_browser_id::text,1));
v_stats:=public.browser_answer_stats(p_user_id,p_browser_id);
IF p_test AND (v_stats->>'testRemaining')::integer>0 THEN v_source:='test'; ELSIF (v_stats->>'daily')::integer>0 THEN v_source:='daily'; ELSE
SELECT g.id,g.source INTO v_grant,v_source FROM public.answer_credit_grants g WHERE g.user_id=p_user_id AND g.starts_at<=now() AND (g.expires_at IS NULL OR g.expires_at>now()) AND (g.credits IS NULL OR g.credits>(SELECT count(*) FROM public.answer_requests r WHERE r.credit_grant_id=g.id AND (r.completed OR r.created_at>now()-interval '2 minutes'))) ORDER BY g.expires_at ASC NULLS LAST,g.created_at,g.id LIMIT 1;
IF v_grant IS NULL THEN RETURN NULL; END IF; END IF;
INSERT INTO public.answer_requests(user_id,browser_id,credit_source,credit_grant_id,is_test) VALUES(p_user_id,p_browser_id,v_source,v_grant,p_test) RETURNING id INTO v_id;RETURN v_id;END $$;
CREATE OR REPLACE FUNCTION public.reserve_browser_answer(p_user_id uuid,p_browser_id uuid) RETURNS uuid LANGUAGE sql SET search_path=public AS $$ SELECT public.reserve_member_answer(p_user_id,p_browser_id,false) $$;
CREATE FUNCTION public.reserve_test_answer(p_user_id uuid,p_browser_id uuid) RETURNS uuid LANGUAGE sql SET search_path=public AS $$ SELECT public.reserve_member_answer(p_user_id,p_browser_id,true) $$;
CREATE FUNCTION public.complete_member_answer(p_user_id uuid,p_request_id uuid,p_question text,p_answer text,p_explanation text,p_provider text,p_confidence text) RETURNS boolean LANGUAGE plpgsql SET search_path=public AS $$ BEGIN
PERFORM pg_advisory_xact_lock(hashtextextended(p_user_id::text,0));
UPDATE public.answer_requests SET question=p_question,answer=p_answer,explanation=p_explanation,provider=p_provider,confidence=p_confidence WHERE id=p_request_id AND user_id=p_user_id AND NOT completed AND created_at>now()-interval '2 minutes';
RETURN public.finish_answer(p_user_id,p_request_id,true);END $$;
CREATE FUNCTION public.reserve_visitor_test(p_visitor_id uuid) RETURNS uuid LANGUAGE plpgsql SET search_path=public AS $$ DECLARE v_id uuid;BEGIN PERFORM pg_advisory_xact_lock(hashtextextended(p_visitor_id::text,2)); IF NOT EXISTS(SELECT 1 FROM public.visitor_trials WHERE id=p_visitor_id) THEN RAISE EXCEPTION 'Unknown visitor'; END IF; IF (SELECT count(*) FROM public.visitor_trial_requests WHERE visitor_id=p_visitor_id AND (completed OR created_at>now()-interval '2 minutes'))>=2 THEN RETURN NULL; END IF;INSERT INTO public.visitor_trial_requests(visitor_id) VALUES(p_visitor_id) RETURNING id INTO v_id;RETURN v_id;END $$;
CREATE FUNCTION public.member_usage_chart(p_user_id uuid,p_start date,p_end date) RETURNS TABLE(day date,daily bigint,subscription bigint,referral bigint,tests bigint,total bigint) LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public AS $$ SELECT answer_day,count(*) FILTER(WHERE credit_source='daily'),count(*) FILTER(WHERE credit_source='subscription'),count(*) FILTER(WHERE credit_source='referral'),count(*) FILTER(WHERE credit_source='test'),count(*) FROM public.answer_requests WHERE user_id=p_user_id AND completed AND answer_day>=p_start AND answer_day<=p_end GROUP BY answer_day ORDER BY answer_day $$;
REVOKE EXECUTE ON FUNCTION public.active_credit_balance(uuid),public.reserve_member_answer(uuid,uuid,boolean),public.reserve_test_answer(uuid,uuid),public.complete_member_answer(uuid,uuid,text,text,text,text,text),public.reserve_visitor_test(uuid),public.member_usage_chart(uuid,date,date) FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.active_credit_balance(uuid),public.reserve_member_answer(uuid,uuid,boolean),public.reserve_test_answer(uuid,uuid),public.complete_member_answer(uuid,uuid,text,text,text,text,text),public.reserve_visitor_test(uuid),public.member_usage_chart(uuid,date,date) TO service_role;
GRANT EXECUTE ON FUNCTION public.member_usage_chart(uuid,date,date) TO authenticated;

-- 0003_member_referral_first_answer_rewards
CREATE FUNCTION public.reward_member_referral() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ DECLARE v_referrer uuid;v_grant uuid; BEGIN IF NEW.completed AND NOT OLD.completed AND (SELECT count(*) FROM public.answer_requests WHERE user_id=NEW.user_id AND completed)=1 THEN SELECT referrer_id INTO v_referrer FROM public.member_referrals WHERE referred_user_id=NEW.user_id AND rewarded_at IS NULL FOR UPDATE; IF v_referrer IS NOT NULL THEN INSERT INTO public.answer_credit_grants(user_id,source,credits) VALUES(v_referrer,'referral',10) RETURNING id INTO v_grant; UPDATE public.member_referrals SET rewarded_at=now(),grant_id=v_grant WHERE referred_user_id=NEW.user_id AND rewarded_at IS NULL; END IF; END IF; RETURN NEW; END $$;
REVOKE EXECUTE ON FUNCTION public.reward_member_referral() FROM public,anon,authenticated; GRANT EXECUTE ON FUNCTION public.reward_member_referral() TO service_role;
CREATE TRIGGER reward_member_referral AFTER UPDATE OF completed ON public.answer_requests FOR EACH ROW EXECUTE FUNCTION public.reward_member_referral();

-- 0004_fix_member_referral_account_age
CREATE FUNCTION public.claim_member_referral(p_user_id uuid,p_code text) RETURNS boolean LANGUAGE plpgsql SET search_path=public AS $$ DECLARE v_referrer uuid; BEGIN PERFORM pg_advisory_xact_lock(hashtextextended(p_user_id::text,0)); IF NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=p_user_id AND created_at>now()-interval '24 hours') OR EXISTS(SELECT 1 FROM public.answer_requests WHERE user_id=p_user_id AND completed) THEN RETURN false; END IF; SELECT id INTO v_referrer FROM public.profiles WHERE referral_code=lower(p_code); IF v_referrer IS NULL OR v_referrer=p_user_id THEN RETURN false; END IF; INSERT INTO public.member_referrals(referred_user_id,referrer_id) VALUES(p_user_id,v_referrer) ON CONFLICT DO NOTHING; RETURN true; END $$;

REVOKE EXECUTE ON FUNCTION public.claim_member_referral(uuid,text) FROM public,anon,authenticated; GRANT EXECUTE ON FUNCTION public.claim_member_referral(uuid,text) TO service_role;

-- 0005_shared_appearance_provider_and_removal_feedback
ALTER TABLE public.profiles ADD COLUMN ai_provider text NOT NULL DEFAULT 'gemini' CHECK (ai_provider IN ('multi','gemini','openai','openrouter','groq'));
ALTER TABLE public.profiles ALTER COLUMN theme SET DEFAULT 'light';
CREATE TABLE public.extension_feedback (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), reason text NOT NULL CHECK (reason IN ('appearance','accuracy','speed','features','other')), details text NOT NULL DEFAULT '' CHECK (length(details) <= 2000), created_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.extension_feedback TO service_role;
ALTER TABLE public.extension_feedback ENABLE ROW LEVEL SECURITY;

-- 0006_allow_member_ai_preference_updates
GRANT UPDATE(ai_provider) ON public.profiles TO authenticated;
