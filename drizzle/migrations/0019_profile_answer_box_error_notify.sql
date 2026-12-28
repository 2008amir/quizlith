ALTER TABLE public.profiles ADD COLUMN answer_box boolean NOT NULL DEFAULT true;
ALTER TABLE public.profiles ADD COLUMN error_notify boolean NOT NULL DEFAULT false;