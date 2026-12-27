ALTER TABLE public.member_roles DROP CONSTRAINT member_roles_role_check;
ALTER TABLE public.member_roles ADD CONSTRAINT member_roles_role_check CHECK (role IN ('member','admin'));
ALTER TABLE public.member_roles ALTER COLUMN role SET DEFAULT 'member';
INSERT INTO public.member_roles(user_id, role) SELECT id, 'member' FROM public.member_accounts ON CONFLICT (user_id) DO NOTHING;
CREATE FUNCTION public.assign_member_role() RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  INSERT INTO public.member_roles(user_id, role) VALUES (NEW.id, 'member') ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.assign_member_role() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.assign_member_role() TO service_role;
CREATE TRIGGER assign_member_role AFTER INSERT ON public.member_accounts FOR EACH ROW EXECUTE FUNCTION public.assign_member_role();