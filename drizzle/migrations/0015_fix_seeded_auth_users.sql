-- Migration: 0015_fix_seeded_auth_users.sql
-- Description: Fix NULL string token columns on auth.users and backfill missing auth.identities
--              rows for accounts inserted directly via SQL in 0008_seed_ppbmr_members.sql.
--              Prevents GoTrue "Database error querying schema" (SQL scan NULL into Go string).

DO $$
DECLARE
  col_name text;
  bool_col text;
  has_provider_id boolean;
BEGIN
  -- 1. Replace NULL with '' on GoTrue non-nullable string columns in auth.users.
  --    Keep auth.users.phone as NULL because it has a UNIQUE constraint.
  FOREACH col_name IN ARRAY ARRAY[
    'confirmation_token',
    'recovery_token',
    'email_change_token_new',
    'email_change',
    'email_change_token_current',
    'phone_change',
    'phone_change_token',
    'reauthentication_token'
  ]
  LOOP
    IF EXISTS (
      SELECT 1
      FROM information_schema.columns
      WHERE table_schema = 'auth'
        AND table_name = 'users'
        AND column_name = col_name
    ) THEN
      EXECUTE format(
        'UPDATE auth.users SET %I = '''' WHERE %I IS NULL',
        col_name,
        col_name
      );
    END IF;
  END LOOP;

  -- 2. Normalize non-string nullable flags/counters that GoTrue expects initialized.
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'auth'
      AND table_name = 'users'
      AND column_name = 'email_change_confirm_status'
  ) THEN
    EXECUTE 'UPDATE auth.users SET email_change_confirm_status = 0 WHERE email_change_confirm_status IS NULL';
  END IF;

  FOREACH bool_col IN ARRAY ARRAY['is_sso_user', 'is_anonymous']
  LOOP
    IF EXISTS (
      SELECT 1
      FROM information_schema.columns
      WHERE table_schema = 'auth'
        AND table_name = 'users'
        AND column_name = bool_col
    ) THEN
      EXECUTE format(
        'UPDATE auth.users SET %I = false WHERE %I IS NULL',
        bool_col,
        bool_col
      );
    END IF;
  END LOOP;

  UPDATE auth.users
  SET raw_app_meta_data = '{"provider":"email","providers":["email"]}'::jsonb
  WHERE raw_app_meta_data IS NULL
    AND email IS NOT NULL;

  -- 3. Backfill missing email identities in auth.identities for SQL-seeded email/password users.
  SELECT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'auth'
      AND table_name = 'identities'
      AND column_name = 'provider_id'
  ) INTO has_provider_id;

  IF has_provider_id THEN
    EXECUTE $sql$
      INSERT INTO auth.identities (
        id,
        user_id,
        provider_id,
        identity_data,
        provider,
        last_sign_in_at,
        created_at,
        updated_at
      )
      SELECT
        gen_random_uuid(),
        u.id,
        u.id::text,
        jsonb_build_object(
          'sub', u.id::text,
          'email', u.email,
          'email_verified', true,
          'phone_verified', false
        ),
        'email',
        coalesce(u.last_sign_in_at, now()),
        coalesce(u.created_at, now()),
        coalesce(u.updated_at, now())
      FROM auth.users u
      WHERE u.email IS NOT NULL
        AND u.encrypted_password IS NOT NULL
        AND NOT EXISTS (
          SELECT 1
          FROM auth.identities i
          WHERE i.user_id = u.id
            AND i.provider = 'email'
        )
      ON CONFLICT DO NOTHING
    $sql$;
  ELSE
    EXECUTE $sql$
      INSERT INTO auth.identities (
        id,
        user_id,
        identity_data,
        provider,
        last_sign_in_at,
        created_at,
        updated_at
      )
      SELECT
        u.id::text,
        u.id,
        jsonb_build_object(
          'sub', u.id::text,
          'email', u.email,
          'email_verified', true,
          'phone_verified', false
        ),
        'email',
        coalesce(u.last_sign_in_at, now()),
        coalesce(u.created_at, now()),
        coalesce(u.updated_at, now())
      FROM auth.users u
      WHERE u.email IS NOT NULL
        AND u.encrypted_password IS NOT NULL
        AND NOT EXISTS (
          SELECT 1
          FROM auth.identities i
          WHERE i.user_id = u.id
            AND i.provider = 'email'
        )
      ON CONFLICT DO NOTHING
    $sql$;
  END IF;
END $$;
