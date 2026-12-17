CREATE OR REPLACE FUNCTION public.request_paga_account_on_signup()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_secret text;
BEGIN
  -- Never let this stop a sign-up: the home screen creates the account as a fallback
  BEGIN
    SELECT value INTO v_secret FROM public.app_config WHERE key = 'cron_secret';
    IF v_secret IS NOT NULL AND v_secret <> '' THEN
      PERFORM net.http_post(
        url := 'https://xrptjdntnwnxpehsswvn.supabase.co/functions/v1/sync-paga-accounts',
        headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', v_secret),
        body := jsonb_build_object('action', 'run', 'user_id', NEW.user_id)
      );
    END IF;
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'Paga account request failed for %: %', NEW.user_id, SQLERRM;
  END;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.request_paga_account_on_signup() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS request_paga_account_after_signup ON public.profiles;
CREATE TRIGGER request_paga_account_after_signup
AFTER INSERT ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.request_paga_account_on_signup();