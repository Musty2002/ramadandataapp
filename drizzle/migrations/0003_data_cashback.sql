ALTER TABLE public.wallets ADD COLUMN cashback_balance numeric NOT NULL DEFAULT 0 CHECK (cashback_balance >= 0);
ALTER TABLE public.referral_settings ADD COLUMN cashback_per_gb numeric NOT NULL DEFAULT 0 CHECK (cashback_per_gb >= 0);
ALTER TYPE public.transaction_category ADD VALUE IF NOT EXISTS 'cashback';

-- Wallets and purchase records are written by the service role only.
DROP POLICY IF EXISTS "Users can update their own wallet" ON public.wallets;
DROP POLICY IF EXISTS "Users can insert their own transactions" ON public.transactions;

-- Credits the cashback saved on a completed data purchase, exactly once.
CREATE OR REPLACE FUNCTION public.credit_data_cashback(p_transaction_id uuid)
RETURNS numeric
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_tx public.transactions%ROWTYPE;
  v_amount numeric;
BEGIN
  SELECT * INTO v_tx FROM public.transactions WHERE id = p_transaction_id FOR UPDATE;
  IF NOT FOUND THEN RETURN 0; END IF;
  IF v_tx.category::text <> 'data' OR v_tx.status::text <> 'completed' OR v_tx.type::text <> 'debit' THEN
    RETURN 0;
  END IF;
  IF coalesce(v_tx.metadata, '{}'::jsonb) ? 'cashback_credited_at' THEN
    RETURN 0; -- already credited
  END IF;

  v_amount := round(coalesce((v_tx.metadata ->> 'cashback_amount')::numeric, 0), 2);
  IF v_amount <= 0 THEN RETURN 0; END IF;

  UPDATE public.wallets
  SET cashback_balance = cashback_balance + v_amount, updated_at = now()
  WHERE user_id = v_tx.user_id;
  IF NOT FOUND THEN RETURN 0; END IF;

  UPDATE public.transactions
  SET metadata = coalesce(metadata, '{}'::jsonb) || jsonb_build_object('cashback_credited_at', now())
  WHERE id = v_tx.id;

  RETURN v_amount;
END;
$function$;

REVOKE ALL ON FUNCTION public.credit_data_cashback(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.credit_data_cashback(uuid) TO service_role;

-- Moves the signed-in user's whole cashback balance into their main wallet.
CREATE OR REPLACE FUNCTION public.redeem_cashback()
RETURNS numeric
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user uuid := auth.uid();
  v_cashback numeric;
  v_balance numeric;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'NOT_SIGNED_IN'; END IF;
  IF EXISTS (SELECT 1 FROM public.profiles WHERE user_id = v_user AND is_blocked) THEN
    RAISE EXCEPTION 'ACCOUNT_SUSPENDED';
  END IF;

  SELECT cashback_balance, balance INTO v_cashback, v_balance
  FROM public.wallets WHERE user_id = v_user FOR UPDATE;
  IF v_cashback IS NULL THEN RAISE EXCEPTION 'WALLET_NOT_FOUND'; END IF;
  IF v_cashback <= 0 THEN RAISE EXCEPTION 'NO_CASHBACK'; END IF;

  UPDATE public.wallets
  SET balance = v_balance + v_cashback, cashback_balance = 0, updated_at = now()
  WHERE user_id = v_user;

  INSERT INTO public.transactions (user_id, type, category, amount, description, reference, status, metadata)
  VALUES (v_user, 'credit', 'cashback', v_cashback, 'Cashback moved to wallet',
          'CASHBACK-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 16)), 'completed', '{}'::jsonb);

  RETURN v_cashback;
END;
$function$;

REVOKE ALL ON FUNCTION public.redeem_cashback() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.redeem_cashback() TO authenticated, service_role;