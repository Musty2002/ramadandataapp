ALTER TABLE public.profiles
  ADD COLUMN paga_account_number text,
  ADD COLUMN paga_account_bank text,
  ADD COLUMN paga_account_name text,
  ADD COLUMN paga_account_reference text;

CREATE UNIQUE INDEX profiles_paga_account_reference_key ON public.profiles (paga_account_reference) WHERE paga_account_reference IS NOT NULL;
CREATE INDEX profiles_paga_account_number_idx ON public.profiles (paga_account_number) WHERE paga_account_number IS NOT NULL;

CREATE OR REPLACE FUNCTION public.credit_wallet_deposit(
  p_user_id uuid,
  p_amount numeric,
  p_reference text,
  p_description text,
  p_metadata jsonb
) RETURNS numeric
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_balance numeric;
BEGIN
  IF p_amount IS NULL OR p_amount <= 0 THEN
    RAISE EXCEPTION 'INVALID_AMOUNT';
  END IF;
  IF p_reference IS NULL OR p_reference = '' THEN
    RAISE EXCEPTION 'MISSING_REFERENCE';
  END IF;

  -- Lock the wallet so two alerts for the same payment cannot both credit it
  SELECT balance INTO v_balance FROM public.wallets WHERE user_id = p_user_id FOR UPDATE;
  IF v_balance IS NULL THEN
    RAISE EXCEPTION 'WALLET_NOT_FOUND';
  END IF;

  IF EXISTS (SELECT 1 FROM public.transactions WHERE reference = p_reference) THEN
    RETURN NULL; -- already processed
  END IF;

  INSERT INTO public.transactions (user_id, type, category, amount, description, reference, status, metadata)
  VALUES (p_user_id, 'credit', 'deposit', p_amount, p_description, p_reference, 'completed', p_metadata);

  UPDATE public.wallets SET balance = v_balance + p_amount, updated_at = now() WHERE user_id = p_user_id;

  RETURN v_balance + p_amount;
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.credit_wallet_deposit(uuid, numeric, text, text, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.credit_wallet_deposit(uuid, numeric, text, text, jsonb) TO service_role;

CREATE TABLE public.popup_announcements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text,
  message text,
  image_url text,
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX popup_announcements_active_idx ON public.popup_announcements (is_active, created_at DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.popup_announcements TO authenticated;
GRANT ALL ON public.popup_announcements TO service_role;
ALTER TABLE public.popup_announcements ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users read active popups, admins read all" ON public.popup_announcements
  FOR SELECT TO authenticated
  USING (is_active OR (select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Admins create popups" ON public.popup_announcements
  FOR INSERT TO authenticated
  WITH CHECK ((select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Admins update popups" ON public.popup_announcements
  FOR UPDATE TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin')))
  WITH CHECK ((select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Admins delete popups" ON public.popup_announcements
  FOR DELETE TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin')));

CREATE TRIGGER update_popup_announcements_updated_at
  BEFORE UPDATE ON public.popup_announcements
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE POLICY "Admins upload popup images" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'popup-images' AND (select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Admins delete popup images" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'popup-images' AND (select public.has_role((select auth.uid()), 'admin')));