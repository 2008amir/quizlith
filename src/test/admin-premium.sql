-- Rule: an admin is a premium user with unlimited answers; a member is not. Run as the Cloud service role; the transaction is rolled back.
BEGIN;
DO $$
DECLARE v_id uuid; v_browser uuid; v_req uuid; i integer;
BEGIN
  INSERT INTO public.member_accounts(email) VALUES ('admin-premium-test@example.com') RETURNING id INTO v_id;
  ASSERT (SELECT role FROM public.member_roles WHERE user_id = v_id) = 'member', 'new account must be a member';
  ASSERT NOT (public.active_credit_balance(v_id)->>'unlimited')::boolean, 'member must not be unlimited';
  UPDATE public.member_roles SET role = 'admin' WHERE user_id = v_id;
  ASSERT (public.active_credit_balance(v_id)->>'unlimited')::boolean, 'admin must be unlimited';
  ASSERT EXISTS (SELECT 1 FROM public.member_subscriptions WHERE user_id = v_id AND plan = 'Pro Unlimited' AND status = 'active' AND expires_at > now()), 'admin must hold an active premium plan';
  ASSERT EXISTS (SELECT 1 FROM public.admin_users(true, 0) u WHERE u.id = v_id AND u.unlimited), 'admin must be listed as premium';
  v_browser := public.register_answer_browser(v_id, NULL);
  FOR i IN 1..20 LOOP
    v_req := public.reserve_member_answer(v_id, v_browser, false);
    ASSERT v_req IS NOT NULL, format('admin answer %s must be allowed past the 15 daily answers', i);
    PERFORM public.finish_answer(v_id, v_req, true);
  END LOOP;
  UPDATE public.member_roles SET role = 'member' WHERE user_id = v_id;
  ASSERT NOT (public.active_credit_balance(v_id)->>'unlimited')::boolean, 'former admin must lose unlimited answers';
  ASSERT public.reserve_member_answer(v_id, v_browser, false) IS NULL, 'former admin is back to the daily limit';
  RAISE NOTICE 'admin premium rules passed';
END $$;
ROLLBACK;
