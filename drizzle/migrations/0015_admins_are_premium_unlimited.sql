CREATE FUNCTION public.sync_admin_premium() RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE v_user uuid; v_admin boolean; v_sub uuid;
BEGIN
  IF TG_OP = 'DELETE' THEN v_user := OLD.user_id; v_admin := false;
  ELSE v_user := NEW.user_id; v_admin := NEW.role = 'admin'; END IF;
  IF v_admin THEN
    IF NOT EXISTS (SELECT 1 FROM public.member_subscriptions s WHERE s.user_id = v_user AND s.interval = 'admin' AND s.status = 'active') THEN
      INSERT INTO public.member_subscriptions(user_id, plan, interval, starts_at, ends_at, expires_at, status)
      VALUES (v_user, 'Pro Unlimited', 'admin', now(), timestamptz '2099-12-31 00:00:00+00', timestamptz '2099-12-31 00:00:00+00', 'active')
      RETURNING id INTO v_sub;
      INSERT INTO public.answer_credit_grants(user_id, source, credits, starts_at, expires_at, subscription_id)
      VALUES (v_user, 'subscription', NULL, now(), NULL, v_sub);
    END IF;
  ELSE
    UPDATE public.answer_credit_grants g SET expires_at = now()
      WHERE g.user_id = v_user AND (g.expires_at IS NULL OR g.expires_at > now())
        AND g.subscription_id IN (SELECT s.id FROM public.member_subscriptions s WHERE s.user_id = v_user AND s.interval = 'admin' AND s.status = 'active');
    UPDATE public.member_subscriptions s SET status = 'ended', ends_at = now(), expires_at = now()
      WHERE s.user_id = v_user AND s.interval = 'admin' AND s.status = 'active';
  END IF;
  RETURN NULL;
END $$;
REVOKE EXECUTE ON FUNCTION public.sync_admin_premium() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.sync_admin_premium() TO service_role;
CREATE TRIGGER sync_admin_premium AFTER INSERT OR UPDATE OF role OR DELETE ON public.member_roles FOR EACH ROW EXECUTE FUNCTION public.sync_admin_premium();
UPDATE public.member_roles SET role = role WHERE role = 'admin';