-- Migration: 0008_seed_ppbmr_members.sql
-- Description: Seed 27 bengkel resmi anggota PPBMR beserta akun Supabase Auth dan assignment role member.
-- Generated: 2026-11-02T20:25:08.226Z

create extension if not exists pgcrypto;

DO $$
DECLARE
  new_user_id uuid;
  ws_id uuid;
  default_pw text := crypt('PPBMR2026!', gen_salt('bf'));
BEGIN

  --------------------------------------------------------------------------------
  -- Member #1: AHR SIDOARJO (TAUFIQ - Sidoarjo)
  --------------------------------------------------------------------------------
  -- 1. Create / Get auth user for taufiq@ppbmr.com
  SELECT id INTO new_user_id FROM auth.users WHERE email = 'taufiq@ppbmr.com';
  IF new_user_id IS NULL THEN
    new_user_id := gen_random_uuid();
    INSERT INTO auth.users (
      id,
      instance_id,
      email,
      encrypted_password,
      email_confirmed_at,
      raw_app_meta_data,
      raw_user_meta_data,
      created_at,
      updated_at,
      role,
      aud
    ) VALUES (
      new_user_id,
      '00000000-0000-0000-0000-000000000000',
      'taufiq@ppbmr.com',
      default_pw,
      now(),
      '{"provider":"email","providers":["email"]}',
      json_build_object('full_name', 'TAUFIQ', 'workshop_name', 'AHR SIDOARJO'),
      now(),
      now(),
      'authenticated',
      'authenticated'
    );
  END IF;

  -- 2. Upsert profile
  INSERT INTO public.profiles (id, email, full_name, created_at)
  VALUES (new_user_id, 'taufiq@ppbmr.com', 'TAUFIQ', now())
  ON CONFLICT (id) DO UPDATE SET
    full_name = EXCLUDED.full_name,
    email = EXCLUDED.email;

  -- 3. Assign role 'member'
  INSERT INTO public.user_roles (user_id, role)
  VALUES (new_user_id, 'member')
  ON CONFLICT (user_id, role) DO NOTHING;

  -- 4. Upsert workshop
  INSERT INTO public.workshops (
    slug,
    name,
    address,
    area,
    lat,
    lng,
    phone,
    hours,
    services,
    description,
    organization_profile,
    benefits,
    whatsapp,
    instagram,
    facebook,
    tiktok,
    youtube,
    owner_id
  ) VALUES (
    'ahr-sidoarjo',
    'AHR SIDOARJO',
    'Jl KH. Sulaiman, MOJOSARI, SIDOARJO',
    'Sidoarjo',
    -7.4478,
    112.7183,
    '0851023009117',
    '08.00–17.00',
    ARRAY['Tune up', 'Ganti oli', 'Perawatan berkala', 'Kelistrikan', 'Kaki-kaki'],
    'Bengkel mobil terpercaya anggota PPBMR di Sidoarjo. Siap melayani perawatan berkala, perbaikan mesin, dan servis profesional.',
    'Anggota resmi Paguyuban Pengusaha Bengkel Mobil dan Rezeki (PPBMR) wilayah Sidoarjo. Penanggung jawab: TAUFIQ.',
    ARRAY['Garansi servis pengerjaan', 'Konsultasi gratis via WhatsApp', 'Anggota resmi terverifikasi PPBMR'],
    'https://wa.me/62851023009117',
    NULL,
    NULL,
    NULL,
    NULL,
    new_user_id
  )
  ON CONFLICT (slug) DO UPDATE SET
    name = EXCLUDED.name,
    address = EXCLUDED.address,
    area = EXCLUDED.area,
    phone = EXCLUDED.phone,
    services = EXCLUDED.services,
    whatsapp = COALESCE(EXCLUDED.whatsapp, workshops.whatsapp),
    instagram = COALESCE(EXCLUDED.instagram, workshops.instagram),
    facebook = COALESCE(EXCLUDED.facebook, workshops.facebook),
    tiktok = COALESCE(EXCLUDED.tiktok, workshops.tiktok),
    youtube = COALESCE(EXCLUDED.youtube, workshops.youtube),
    owner_id = COALESCE(workshops.owner_id, new_user_id);

  --------------------------------------------------------------------------------
  -- Member #2: BENGKEL "ASPAWI" Aspawi Auto Service (ASPAWI - Kota Malang)
  --------------------------------------------------------------------------------
  -- 1. Create / Get auth user for aspawi@ppbmr.com
  SELECT id INTO new_user_id FROM auth.users WHERE email = 'aspawi@ppbmr.com';
  IF new_user_id IS NULL THEN
    new_user_id := gen_random_uuid();
    INSERT INTO auth.users (
      id,
      instance_id,
      email,
      encrypted_password,
      email_confirmed_at,
      raw_app_meta_data,
      raw_user_meta_data,
      created_at,
      updated_at,
      role,
      aud
    ) VALUES (
      new_user_id,
      '00000000-0000-0000-0000-000000000000',
      'aspawi@ppbmr.com',
      default_pw,
      now(),
      '{"provider":"email","providers":["email"]}',
      json_build_object('full_name', 'ASPAWI', 'workshop_name', 'BENGKEL "ASPAWI" Aspawi Auto Service'),
      now(),
      now(),
      'authenticated',
      'authenticated'
    );
  END IF;

  -- 2. Upsert profile
  INSERT INTO public.profiles (id, email, full_name, created_at)
  VALUES (new_user_id, 'aspawi@ppbmr.com', 'ASPAWI', now())
  ON CONFLICT (id) DO UPDATE SET
    full_name = EXCLUDED.full_name,
    email = EXCLUDED.email;

  -- 3. Assign role 'member'
  INSERT INTO public.user_roles (user_id, role)
  VALUES (new_user_id, 'member')
  ON CONFLICT (user_id, role) DO NOTHING;

  -- 4. Upsert workshop
  INSERT INTO public.workshops (
    slug,
    name,
    address,
    area,
    lat,
    lng,
    phone,
    hours,
    services,
    description,
    organization_profile,
    benefits,
    whatsapp,
    instagram,
    facebook,
    tiktok,
    youtube,
    owner_id
  ) VALUES (
    'aas-aspawi-auto-service',
    'BENGKEL "ASPAWI" Aspawi Auto Service',
    'Jl. Candi Badut No.44 RT 02/RW 02 Lowokwaru, Mojolangu, Malang',
    'Kota Malang',
    -7.9797,
    112.6304,
    '081216085191',
    '08.00–17.00',
    ARRAY['Tune Up', 'Ganti Oli', 'Perawatan Rem', 'Understell', 'Scanning  System'],
    'Bengkel mobil terpercaya anggota PPBMR di Kota Malang. Siap melayani perawatan berkala, perbaikan mesin, dan servis profesional.',
    'Anggota resmi Paguyuban Pengusaha Bengkel Mobil dan Rezeki (PPBMR) wilayah Kota Malang. Penanggung jawab: ASPAWI.',
    ARRAY['Garansi servis pengerjaan', 'Konsultasi gratis via WhatsApp', 'Anggota resmi terverifikasi PPBMR'],
    'https://wa.me/6281216085191',
    NULL,
    NULL,
    NULL,
    NULL,
    new_user_id
  )
  ON CONFLICT (slug) DO UPDATE SET
    name = EXCLUDED.name,
    address = EXCLUDED.address,
    area = EXCLUDED.area,
    phone = EXCLUDED.phone,
    services = EXCLUDED.services,
    whatsapp = COALESCE(EXCLUDED.whatsapp, workshops.whatsapp),
    instagram = COALESCE(EXCLUDED.instagram, workshops.instagram),
    facebook = COALESCE(EXCLUDED.facebook, workshops.facebook),
    tiktok = COALESCE(EXCLUDED.tiktok, workshops.tiktok),
    youtube = COALESCE(EXCLUDED.youtube, workshops.youtube),
    owner_id = COALESCE(workshops.owner_id, new_user_id);

  --------------------------------------------------------------------------------
  -- Member #3: Auto Service Ilham Prayit (B. SUGENG P - Jawa Timur Lainnya)
  --------------------------------------------------------------------------------
  -- 1. Create / Get auth user for bsugengp@ppbmr.com
  SELECT id INTO new_user_id FROM auth.users WHERE email = 'bsugengp@ppbmr.com';
  IF new_user_id IS NULL THEN
    new_user_id := gen_random_uuid();
    INSERT INTO auth.users (
      id,
      instance_id,
      email,
      encrypted_password,
      email_confirmed_at,
      raw_app_meta_data,
      raw_user_meta_data,
      created_at,
      updated_at,
      role,
      aud
    ) VALUES (
      new_user_id,
      '00000000-0000-0000-0000-000000000000',
      'bsugengp@ppbmr.com',
      default_pw,
      now(),
      '{"provider":"email","providers":["email"]}',
      json_build_object('full_name', 'B. SUGENG P', 'workshop_name', 'Auto Service Ilham Prayit'),
      now(),
      now(),
      'authenticated',
      'authenticated'
    );
  END IF;

  -- 2. Upsert profile
  INSERT INTO public.profiles (id, email, full_name, created_at)
  VALUES (new_user_id, 'bsugengp@ppbmr.com', 'B. SUGENG P', now())
  ON CONFLICT (id) DO UPDATE SET
    full_name = EXCLUDED.full_name,
    email = EXCLUDED.email;

  -- 3. Assign role 'member'
  INSERT INTO public.user_roles (user_id, role)
  VALUES (new_user_id, 'member')
  ON CONFLICT (user_id, role) DO NOTHING;

  -- 4. Upsert workshop
  INSERT INTO public.workshops (
    slug,
    name,
    address,
    area,
    lat,
    lng,
    phone,
    hours,
    services,
    description,
    organization_profile,
    benefits,
    whatsapp,
    instagram,
    facebook,
    tiktok,
    youtube,
    owner_id
  ) VALUES (
    'auto-service-ilham-prayit',
    'Auto Service Ilham Prayit',
    'Jl AMETIZ 6 No.3',
    'Jawa Timur Lainnya',
    -7.9797,
    112.6304,
    '081259939116',
    '08.00–17.00',
    ARRAY['Tune Up', 'Kelistrikan', 'Matic', 'Understell'],
    'Bengkel mobil terpercaya anggota PPBMR di Jawa Timur Lainnya. Siap melayani perawatan berkala, perbaikan mesin, dan servis profesional.',
    'Anggota resmi Paguyuban Pengusaha Bengkel Mobil dan Rezeki (PPBMR) wilayah Jawa Timur Lainnya. Penanggung jawab: B. SUGENG P.',
    ARRAY['Garansi servis pengerjaan', 'Konsultasi gratis via WhatsApp', 'Anggota resmi terverifikasi PPBMR'],
    'https://wa.me/6281259939116',
    NULL,
    NULL,
    NULL,
    NULL,
    new_user_id
  )
  ON CONFLICT (slug) DO UPDATE SET
    name = EXCLUDED.name,
    address = EXCLUDED.address,
    area = EXCLUDED.area,
    phone = EXCLUDED.phone,
    services = EXCLUDED.services,
    whatsapp = COALESCE(EXCLUDED.whatsapp, workshops.whatsapp),
    instagram = COALESCE(EXCLUDED.instagram, workshops.instagram),
    facebook = COALESCE(EXCLUDED.facebook, workshops.facebook),
    tiktok = COALESCE(EXCLUDED.tiktok, workshops.tiktok),
    youtube = COALESCE(EXCLUDED.youtube, workshops.youtube),
    owner_id = COALESCE(workshops.owner_id, new_user_id);

  --------------------------------------------------------------------------------
  -- Member #4: Bengkel BAROKAH 99 AUTO SERVICE (Moch Choliq - Kabupaten Malang)
  --------------------------------------------------------------------------------
  -- 1. Create / Get auth user for mochcholiq@ppbmr.com
  SELECT id INTO new_user_id FROM auth.users WHERE email = 'mochcholiq@ppbmr.com';
  IF new_user_id IS NULL THEN
    new_user_id := gen_random_uuid();
    INSERT INTO auth.users (
      id,
      instance_id,
      email,
      encrypted_password,
      email_confirmed_at,
      raw_app_meta_data,
      raw_user_meta_data,
      created_at,
      updated_at,
      role,
      aud
    ) VALUES (
      new_user_id,
      '00000000-0000-0000-0000-000000000000',
      'mochcholiq@ppbmr.com',
      default_pw,
      now(),
      '{"provider":"email","providers":["email"]}',
      json_build_object('full_name', 'Moch Choliq', 'workshop_name', 'Bengkel BAROKAH 99 AUTO SERVICE'),
      now(),
      now(),
      'authenticated',
      'authenticated'
    );
  END IF;

  -- 2. Upsert profile
  INSERT INTO public.profiles (id, email, full_name, created_at)
  VALUES (new_user_id, 'mochcholiq@ppbmr.com', 'Moch Choliq', now())
  ON CONFLICT (id) DO UPDATE SET
    full_name = EXCLUDED.full_name,
    email = EXCLUDED.email;

  -- 3. Assign role 'member'
  INSERT INTO public.user_roles (user_id, role)
  VALUES (new_user_id, 'member')
  ON CONFLICT (user_id, role) DO NOTHING;

  -- 4. Upsert workshop
  INSERT INTO public.workshops (
    slug,
    name,
    address,
    area,
    lat,
    lng,
    phone,
    hours,
    services,
    description,
    organization_profile,
    benefits,
    whatsapp,
    instagram,
    facebook,
    tiktok,
    youtube,
    owner_id
  ) VALUES (
    'bengkel-barokah-99-auto-service',
    'Bengkel BAROKAH 99 AUTO SERVICE',
    'Pagak',
    'Kabupaten Malang',
    -8.1305,
    112.5722,
    '082225205295',
    '08.00–17.00',
    ARRAY['Tune Up', 'AC', 'Matic'],
    'Bengkel mobil terpercaya anggota PPBMR di Kabupaten Malang. Siap melayani perawatan berkala, perbaikan mesin, dan servis profesional.',
    'Anggota resmi Paguyuban Pengusaha Bengkel Mobil dan Rezeki (PPBMR) wilayah Kabupaten Malang. Penanggung jawab: Moch Choliq.',
    ARRAY['Garansi servis pengerjaan', 'Konsultasi gratis via WhatsApp', 'Anggota resmi terverifikasi PPBMR'],
    'https://wa.me/6282225205295',
    'https://instagram.com/IG_Barokah_99_Auto_Service',
    'https://facebook.com/FB.-.C.Kholik.Mechanic',
    'https://tiktok.com/@TIKTOKMochamadKholik',
    NULL,
    new_user_id
  )
  ON CONFLICT (slug) DO UPDATE SET
    name = EXCLUDED.name,
    address = EXCLUDED.address,
    area = EXCLUDED.area,
    phone = EXCLUDED.phone,
    services = EXCLUDED.services,
    whatsapp = COALESCE(EXCLUDED.whatsapp, workshops.whatsapp),
    instagram = COALESCE(EXCLUDED.instagram, workshops.instagram),
    facebook = COALESCE(EXCLUDED.facebook, workshops.facebook),
    tiktok = COALESCE(EXCLUDED.tiktok, workshops.tiktok),
    youtube = COALESCE(EXCLUDED.youtube, workshops.youtube),
    owner_id = COALESCE(workshops.owner_id, new_user_id);

  --------------------------------------------------------------------------------
  -- Member #5: BENGKEL MOBIL BeMAX (MAHRUS - Tuban)
  --------------------------------------------------------------------------------
  -- 1. Create / Get auth user for mahrus@ppbmr.com
  SELECT id INTO new_user_id FROM auth.users WHERE email = 'mahrus@ppbmr.com';
  IF new_user_id IS NULL THEN
    new_user_id := gen_random_uuid();
    INSERT INTO auth.users (
      id,
      instance_id,
      email,
      encrypted_password,
      email_confirmed_at,
      raw_app_meta_data,
      raw_user_meta_data,
      created_at,
      updated_at,
      role,
      aud
    ) VALUES (
      new_user_id,
      '00000000-0000-0000-0000-000000000000',
      'mahrus@ppbmr.com',
      default_pw,
      now(),
      '{"provider":"email","providers":["email"]}',
      json_build_object('full_name', 'MAHRUS', 'workshop_name', 'BENGKEL MOBIL BeMAX'),
      now(),
      now(),
      'authenticated',
      'authenticated'
    );
  END IF;

  -- 2. Upsert profile
  INSERT INTO public.profiles (id, email, full_name, created_at)
  VALUES (new_user_id, 'mahrus@ppbmr.com', 'MAHRUS', now())
  ON CONFLICT (id) DO UPDATE SET
    full_name = EXCLUDED.full_name,
    email = EXCLUDED.email;

  -- 3. Assign role 'member'
  INSERT INTO public.user_roles (user_id, role)
  VALUES (new_user_id, 'member')
  ON CONFLICT (user_id, role) DO NOTHING;

  -- 4. Upsert workshop
  INSERT INTO public.workshops (
    slug,
    name,
    address,
    area,
    lat,
    lng,
    phone,
    hours,
    services,
    description,
    organization_profile,
    benefits,
    whatsapp,
    instagram,
    facebook,
    tiktok,
    youtube,
    owner_id
  ) VALUES (
    'bengkel-mobil-bemax',
    'BENGKEL MOBIL BeMAX',
    'Jl RAYA NGEDUK SINGGAHAN TUNGGULREJO SINGGAHAN TUBAN',
    'Tuban',
    -6.8976,
    112.0649,
    '082143407070',
    '08.00–17.00',
    ARRAY['Tune  Up', 'Overhaul AC', 'Understell'],
    'Bengkel mobil terpercaya anggota PPBMR di Tuban. Siap melayani perawatan berkala, perbaikan mesin, dan servis profesional.',
    'Anggota resmi Paguyuban Pengusaha Bengkel Mobil dan Rezeki (PPBMR) wilayah Tuban. Penanggung jawab: MAHRUS.',
    ARRAY['Garansi servis pengerjaan', 'Konsultasi gratis via WhatsApp', 'Anggota resmi terverifikasi PPBMR'],
    'https://wa.me/6282143407070',
    'https://instagram.com/Be_MAX_BENGKEL_MOBIL',
    'https://facebook.com/Be.MAX.BENGKEL.MOBIL',
    'https://tiktok.com/@BeMAXBENGKELMOBIL',
    NULL,
    new_user_id
  )
  ON CONFLICT (slug) DO UPDATE SET
    name = EXCLUDED.name,
    address = EXCLUDED.address,
    area = EXCLUDED.area,
    phone = EXCLUDED.phone,
    services = EXCLUDED.services,
    whatsapp = COALESCE(EXCLUDED.whatsapp, workshops.whatsapp),
    instagram = COALESCE(EXCLUDED.instagram, workshops.instagram),
    facebook = COALESCE(EXCLUDED.facebook, workshops.facebook),
    tiktok = COALESCE(EXCLUDED.tiktok, workshops.tiktok),
    youtube = COALESCE(EXCLUDED.youtube, workshops.youtube),
    owner_id = COALESCE(workshops.owner_id, new_user_id);

  --------------------------------------------------------------------------------
  -- Member #6: BEDJO MOTORS (AGUS WIJAYA - Mojokerto)
  --------------------------------------------------------------------------------
  -- 1. Create / Get auth user for aguswijaya@ppbmr.com
  SELECT id INTO new_user_id FROM auth.users WHERE email = 'aguswijaya@ppbmr.com';
  IF new_user_id IS NULL THEN
    new_user_id := gen_random_uuid();
    INSERT INTO auth.users (
      id,
      instance_id,
      email,
      encrypted_password,
      email_confirmed_at,
      raw_app_meta_data,
      raw_user_meta_data,
      created_at,
      updated_at,
      role,
      aud
    ) VALUES (
      new_user_id,
      '00000000-0000-0000-0000-000000000000',
      'aguswijaya@ppbmr.com',
      default_pw,
      now(),
      '{"provider":"email","providers":["email"]}',
      json_build_object('full_name', 'AGUS WIJAYA', 'workshop_name', 'BEDJO MOTORS'),
      now(),
      now(),
      'authenticated',
      'authenticated'
    );
  END IF;

  -- 2. Upsert profile
  INSERT INTO public.profiles (id, email, full_name, created_at)
  VALUES (new_user_id, 'aguswijaya@ppbmr.com', 'AGUS WIJAYA', now())
  ON CONFLICT (id) DO UPDATE SET
    full_name = EXCLUDED.full_name,
    email = EXCLUDED.email;

  -- 3. Assign role 'member'
  INSERT INTO public.user_roles (user_id, role)
  VALUES (new_user_id, 'member')
  ON CONFLICT (user_id, role) DO NOTHING;

  -- 4. Upsert workshop
  INSERT INTO public.workshops (
    slug,
    name,
    address,
    area,
    lat,
    lng,
    phone,
    hours,
    services,
    description,
    organization_profile,
    benefits,
    whatsapp,
    instagram,
    facebook,
    tiktok,
    youtube,
    owner_id
  ) VALUES (
    'bedjo-motors',
    'BEDJO MOTORS',
    'Dsn Sasap RT 03/RW 01, Ds Modongan, Sooko Mojokerto',
    'Mojokerto',
    -7.4726,
    112.4385,
    '081392956212',
    '08.00–17.00',
    ARRAY['ENGINE', 'AUTOMATIC TRANSMISSION', 'ELECTRICAL', 'AC', 'Dll'],
    'Bengkel mobil terpercaya anggota PPBMR di Mojokerto. Siap melayani perawatan berkala, perbaikan mesin, dan servis profesional.',
    'Anggota resmi Paguyuban Pengusaha Bengkel Mobil dan Rezeki (PPBMR) wilayah Mojokerto. Penanggung jawab: AGUS WIJAYA.',
    ARRAY['Garansi servis pengerjaan', 'Konsultasi gratis via WhatsApp', 'Anggota resmi terverifikasi PPBMR'],
    'https://wa.me/6281392956212',
    'https://instagram.com/AGUS_WIJAYA',
    'https://facebook.com/AGUS.WIJAYA',
    'https://tiktok.com/@BEDJOMOTORS',
    NULL,
    new_user_id
  )
  ON CONFLICT (slug) DO UPDATE SET
    name = EXCLUDED.name,
    address = EXCLUDED.address,
    area = EXCLUDED.area,
    phone = EXCLUDED.phone,
    services = EXCLUDED.services,
    whatsapp = COALESCE(EXCLUDED.whatsapp, workshops.whatsapp),
    instagram = COALESCE(EXCLUDED.instagram, workshops.instagram),
    facebook = COALESCE(EXCLUDED.facebook, workshops.facebook),
    tiktok = COALESCE(EXCLUDED.tiktok, workshops.tiktok),
    youtube = COALESCE(EXCLUDED.youtube, workshops.youtube),
    owner_id = COALESCE(workshops.owner_id, new_user_id);

  --------------------------------------------------------------------------------
  -- Member #7: BIRAWA AUTOMOTIVE REPAIR (OKI TRISTIANTO - Kota Malang)
  --------------------------------------------------------------------------------
  -- 1. Create / Get auth user for okitristianto@ppbmr.com
  SELECT id INTO new_user_id FROM auth.users WHERE email = 'okitristianto@ppbmr.com';
  IF new_user_id IS NULL THEN
    new_user_id := gen_random_uuid();
    INSERT INTO auth.users (
      id,
      instance_id,
      email,
      encrypted_password,
      email_confirmed_at,
      raw_app_meta_data,
      raw_user_meta_data,
      created_at,
      updated_at,
      role,
      aud
    ) VALUES (
      new_user_id,
      '00000000-0000-0000-0000-000000000000',
      'okitristianto@ppbmr.com',
      default_pw,
      now(),
      '{"provider":"email","providers":["email"]}',
      json_build_object('full_name', 'OKI TRISTIANTO', 'workshop_name', 'BIRAWA AUTOMOTIVE REPAIR'),
      now(),
      now(),
      'authenticated',
      'authenticated'
    );
  END IF;

  -- 2. Upsert profile
  INSERT INTO public.profiles (id, email, full_name, created_at)
  VALUES (new_user_id, 'okitristianto@ppbmr.com', 'OKI TRISTIANTO', now())
  ON CONFLICT (id) DO UPDATE SET
    full_name = EXCLUDED.full_name,
    email = EXCLUDED.email;

  -- 3. Assign role 'member'
  INSERT INTO public.user_roles (user_id, role)
  VALUES (new_user_id, 'member')
  ON CONFLICT (user_id, role) DO NOTHING;

  -- 4. Upsert workshop
  INSERT INTO public.workshops (
    slug,
    name,
    address,
    area,
    lat,
    lng,
    phone,
    hours,
    services,
    description,
    organization_profile,
    benefits,
    whatsapp,
    instagram,
    facebook,
    tiktok,
    youtube,
    owner_id
  ) VALUES (
    'birawa-automotive-repair',
    'BIRAWA AUTOMOTIVE REPAIR',
    'Jl Candi VB No.554 SUKUN MALANG',
    'Kota Malang',
    -7.9797,
    112.6304,
    '081233342707',
    '08.00–17.00',
    ARRAY['Service berkala', 'Tune Up', 'Repair'],
    'BIRAWA AUTOMOTIVE REPAIR',
    'Anggota resmi Paguyuban Pengusaha Bengkel Mobil dan Rezeki (PPBMR) wilayah Kota Malang. Penanggung jawab: OKI TRISTIANTO.',
    ARRAY['Garansi servis pengerjaan', 'Konsultasi gratis via WhatsApp', 'Anggota resmi terverifikasi PPBMR'],
    'https://wa.me/6281233342707',
    'https://instagram.com/Bengkel_Bar',
    'https://facebook.com/Bengkel_Bar',
    NULL,
    NULL,
    new_user_id
  )
  ON CONFLICT (slug) DO UPDATE SET
    name = EXCLUDED.name,
    address = EXCLUDED.address,
    area = EXCLUDED.area,
    phone = EXCLUDED.phone,
    services = EXCLUDED.services,
    whatsapp = COALESCE(EXCLUDED.whatsapp, workshops.whatsapp),
    instagram = COALESCE(EXCLUDED.instagram, workshops.instagram),
    facebook = COALESCE(EXCLUDED.facebook, workshops.facebook),
    tiktok = COALESCE(EXCLUDED.tiktok, workshops.tiktok),
    youtube = COALESCE(EXCLUDED.youtube, workshops.youtube),
    owner_id = COALESCE(workshops.owner_id, new_user_id);

  --------------------------------------------------------------------------------
  -- Member #8: BLAMBANGAN JAYA MOTOR (UUD V SUHARJO - Mojokerto)
  --------------------------------------------------------------------------------
  -- 1. Create / Get auth user for uudvsuharjo@ppbmr.com
  SELECT id INTO new_user_id FROM auth.users WHERE email = 'uudvsuharjo@ppbmr.com';
  IF new_user_id IS NULL THEN
    new_user_id := gen_random_uuid();
    INSERT INTO auth.users (
      id,
      instance_id,
      email,
      encrypted_password,
      email_confirmed_at,
      raw_app_meta_data,
      raw_user_meta_data,
      created_at,
      updated_at,
      role,
      aud
    ) VALUES (
      new_user_id,
      '00000000-0000-0000-0000-000000000000',
      'uudvsuharjo@ppbmr.com',
      default_pw,
      now(),
      '{"provider":"email","providers":["email"]}',
      json_build_object('full_name', 'UUD V SUHARJO', 'workshop_name', 'BLAMBANGAN JAYA MOTOR'),
      now(),
      now(),
      'authenticated',
      'authenticated'
    );
  END IF;

  -- 2. Upsert profile
  INSERT INTO public.profiles (id, email, full_name, created_at)
  VALUES (new_user_id, 'uudvsuharjo@ppbmr.com', 'UUD V SUHARJO', now())
  ON CONFLICT (id) DO UPDATE SET
    full_name = EXCLUDED.full_name,
    email = EXCLUDED.email;

  -- 3. Assign role 'member'
  INSERT INTO public.user_roles (user_id, role)
  VALUES (new_user_id, 'member')
  ON CONFLICT (user_id, role) DO NOTHING;

  -- 4. Upsert workshop
  INSERT INTO public.workshops (
    slug,
    name,
    address,
    area,
    lat,
    lng,
    phone,
    hours,
    services,
    description,
    organization_profile,
    benefits,
    whatsapp,
    instagram,
    facebook,
    tiktok,
    youtube,
    owner_id
  ) VALUES (
    'blambangan-jaya-motor',
    'BLAMBANGAN JAYA MOTOR',
    'Jln MJK-LAMONGAN Ds Bandung Kec.Gedeg Kab.Mojokerto',
    'Mojokerto',
    -7.4726,
    112.4385,
    '082187006159',
    '08.00–17.00',
    ARRAY['Tune Up', 'Matic', 'Kelistrikan', 'AC'],
    'BLAMBANGAN JAYA MOTOR SPESIALIS MATIC dan INJECTION MOJOKERTO',
    'Anggota resmi Paguyuban Pengusaha Bengkel Mobil dan Rezeki (PPBMR) wilayah Mojokerto. Penanggung jawab: UUD V SUHARJO.',
    ARRAY['Garansi servis pengerjaan', 'Konsultasi gratis via WhatsApp', 'Anggota resmi terverifikasi PPBMR'],
    'https://wa.me/6282187006159',
    'https://instagram.com/BLAMBANGAN_JAYA_MOTOR',
    'https://facebook.com/BLAMBANGAN.JAYA.MOTOR',
    'https://tiktok.com/@BLAMBANGANJAYAMOTOR',
    NULL,
    new_user_id
  )
  ON CONFLICT (slug) DO UPDATE SET
    name = EXCLUDED.name,
    address = EXCLUDED.address,
    area = EXCLUDED.area,
    phone = EXCLUDED.phone,
    services = EXCLUDED.services,
    whatsapp = COALESCE(EXCLUDED.whatsapp, workshops.whatsapp),
    instagram = COALESCE(EXCLUDED.instagram, workshops.instagram),
    facebook = COALESCE(EXCLUDED.facebook, workshops.facebook),
    tiktok = COALESCE(EXCLUDED.tiktok, workshops.tiktok),
    youtube = COALESCE(EXCLUDED.youtube, workshops.youtube),
    owner_id = COALESCE(workshops.owner_id, new_user_id);

  --------------------------------------------------------------------------------
  -- Member #9: BMK AUTO SERVICE (Koko Maryono - Kota Batu)
  --------------------------------------------------------------------------------
  -- 1. Create / Get auth user for kokomaryono@ppbmr.com
  SELECT id INTO new_user_id FROM auth.users WHERE email = 'kokomaryono@ppbmr.com';
  IF new_user_id IS NULL THEN
    new_user_id := gen_random_uuid();
    INSERT INTO auth.users (
      id,
      instance_id,
      email,
      encrypted_password,
      email_confirmed_at,
      raw_app_meta_data,
      raw_user_meta_data,
      created_at,
      updated_at,
      role,
      aud
    ) VALUES (
      new_user_id,
      '00000000-0000-0000-0000-000000000000',
      'kokomaryono@ppbmr.com',
      default_pw,
      now(),
      '{"provider":"email","providers":["email"]}',
      json_build_object('full_name', 'Koko Maryono', 'workshop_name', 'BMK AUTO SERVICE'),
      now(),
      now(),
      'authenticated',
      'authenticated'
    );
  END IF;

  -- 2. Upsert profile
  INSERT INTO public.profiles (id, email, full_name, created_at)
  VALUES (new_user_id, 'kokomaryono@ppbmr.com', 'Koko Maryono', now())
  ON CONFLICT (id) DO UPDATE SET
    full_name = EXCLUDED.full_name,
    email = EXCLUDED.email;

  -- 3. Assign role 'member'
  INSERT INTO public.user_roles (user_id, role)
  VALUES (new_user_id, 'member')
  ON CONFLICT (user_id, role) DO NOTHING;

  -- 4. Upsert workshop
  INSERT INTO public.workshops (
    slug,
    name,
    address,
    area,
    lat,
    lng,
    phone,
    hours,
    services,
    description,
    organization_profile,
    benefits,
    whatsapp,
    instagram,
    facebook,
    tiktok,
    youtube,
    owner_id
  ) VALUES (
    'bmk-auto-service',
    'BMK AUTO SERVICE',
    'Jln Drs Moch Hatta no 232 Pendem, Batu',
    'Kota Batu',
    -7.8706,
    112.5265,
    '085855964496',
    '08.00–17.00',
    ARRAY['Tune up', 'Ganti oli', 'Kelistrikan', 'Matic'],
    'Bengkel mobil terpercaya anggota PPBMR di Kota Batu. Siap melayani perawatan berkala, perbaikan mesin, dan servis profesional.',
    'Anggota resmi Paguyuban Pengusaha Bengkel Mobil dan Rezeki (PPBMR) wilayah Kota Batu. Penanggung jawab: Koko Maryono.',
    ARRAY['Garansi servis pengerjaan', 'Konsultasi gratis via WhatsApp', 'Anggota resmi terverifikasi PPBMR'],
    'https://wa.me/6285855964496',
    'https://instagram.com/KOKO_MARYONO',
    'https://facebook.com/KOKO.MARYONO',
    'https://tiktok.com/@BMKAUTOSERVICE',
    NULL,
    new_user_id
  )
  ON CONFLICT (slug) DO UPDATE SET
    name = EXCLUDED.name,
    address = EXCLUDED.address,
    area = EXCLUDED.area,
    phone = EXCLUDED.phone,
    services = EXCLUDED.services,
    whatsapp = COALESCE(EXCLUDED.whatsapp, workshops.whatsapp),
    instagram = COALESCE(EXCLUDED.instagram, workshops.instagram),
    facebook = COALESCE(EXCLUDED.facebook, workshops.facebook),
    tiktok = COALESCE(EXCLUDED.tiktok, workshops.tiktok),
    youtube = COALESCE(EXCLUDED.youtube, workshops.youtube),
    owner_id = COALESCE(workshops.owner_id, new_user_id);

  --------------------------------------------------------------------------------
  -- Member #10: BYJ AUTO TECH (BAGUS SETIA BUDI PRATAMA - Mojokerto)
  --------------------------------------------------------------------------------
  -- 1. Create / Get auth user for bagussetiabudipratama@ppbmr.com
  SELECT id INTO new_user_id FROM auth.users WHERE email = 'bagussetiabudipratama@ppbmr.com';
  IF new_user_id IS NULL THEN
    new_user_id := gen_random_uuid();
    INSERT INTO auth.users (
      id,
      instance_id,
      email,
      encrypted_password,
      email_confirmed_at,
      raw_app_meta_data,
      raw_user_meta_data,
      created_at,
      updated_at,
      role,
      aud
    ) VALUES (
      new_user_id,
      '00000000-0000-0000-0000-000000000000',
      'bagussetiabudipratama@ppbmr.com',
      default_pw,
      now(),
      '{"provider":"email","providers":["email"]}',
      json_build_object('full_name', 'BAGUS SETIA BUDI PRATAMA', 'workshop_name', 'BYJ AUTO TECH'),
      now(),
      now(),
      'authenticated',
      'authenticated'
    );
  END IF;

  -- 2. Upsert profile
  INSERT INTO public.profiles (id, email, full_name, created_at)
  VALUES (new_user_id, 'bagussetiabudipratama@ppbmr.com', 'BAGUS SETIA BUDI PRATAMA', now())
  ON CONFLICT (id) DO UPDATE SET
    full_name = EXCLUDED.full_name,
    email = EXCLUDED.email;

  -- 3. Assign role 'member'
  INSERT INTO public.user_roles (user_id, role)
  VALUES (new_user_id, 'member')
  ON CONFLICT (user_id, role) DO NOTHING;

  -- 4. Upsert workshop
  INSERT INTO public.workshops (
    slug,
    name,
    address,
    area,
    lat,
    lng,
    phone,
    hours,
    services,
    description,
    organization_profile,
    benefits,
    whatsapp,
    instagram,
    facebook,
    tiktok,
    youtube,
    owner_id
  ) VALUES (
    'byj-auto-tech',
    'BYJ AUTO TECH',
    'Ds.Kutorejo Dsn.Kutorejo RT 10/RW 04 Kec.Kutorejo Kab.MOJORKERTO',
    'Mojokerto',
    -7.4726,
    112.4385,
    '082229429423',
    '08.00–17.00',
    ARRAY['Tune Up', 'Matic', 'Underrstell', 'Engine Overhaul', 'Electrical'],
    'Bengkel mobil terpercaya anggota PPBMR di Mojokerto. Siap melayani perawatan berkala, perbaikan mesin, dan servis profesional.',
    'Anggota resmi Paguyuban Pengusaha Bengkel Mobil dan Rezeki (PPBMR) wilayah Mojokerto. Penanggung jawab: BAGUS SETIA BUDI PRATAMA.',
    ARRAY['Garansi servis pengerjaan', 'Konsultasi gratis via WhatsApp', 'Anggota resmi terverifikasi PPBMR'],
    'https://wa.me/6282229429423',
    'https://instagram.com/BYJ_AUTOTECH',
    'https://facebook.com/BYJ.AUTOTECH',
    'https://tiktok.com/@BYJAUTOTECH',
    NULL,
    new_user_id
  )
  ON CONFLICT (slug) DO UPDATE SET
    name = EXCLUDED.name,
    address = EXCLUDED.address,
    area = EXCLUDED.area,
    phone = EXCLUDED.phone,
    services = EXCLUDED.services,
    whatsapp = COALESCE(EXCLUDED.whatsapp, workshops.whatsapp),
    instagram = COALESCE(EXCLUDED.instagram, workshops.instagram),
    facebook = COALESCE(EXCLUDED.facebook, workshops.facebook),
    tiktok = COALESCE(EXCLUDED.tiktok, workshops.tiktok),
    youtube = COALESCE(EXCLUDED.youtube, workshops.youtube),
    owner_id = COALESCE(workshops.owner_id, new_user_id);

  --------------------------------------------------------------------------------
  -- Member #11: Bengkel Mobil Blitar Cahaya Auto Servce (Arif Musdiansyah - Blitar)
  --------------------------------------------------------------------------------
  -- 1. Create / Get auth user for arifmusdiansyah@ppbmr.com
  SELECT id INTO new_user_id FROM auth.users WHERE email = 'arifmusdiansyah@ppbmr.com';
  IF new_user_id IS NULL THEN
    new_user_id := gen_random_uuid();
    INSERT INTO auth.users (
      id,
      instance_id,
      email,
      encrypted_password,
      email_confirmed_at,
      raw_app_meta_data,
      raw_user_meta_data,
      created_at,
      updated_at,
      role,
      aud
    ) VALUES (
      new_user_id,
      '00000000-0000-0000-0000-000000000000',
      'arifmusdiansyah@ppbmr.com',
      default_pw,
      now(),
      '{"provider":"email","providers":["email"]}',
      json_build_object('full_name', 'Arif Musdiansyah', 'workshop_name', 'Bengkel Mobil Blitar Cahaya Auto Servce'),
      now(),
      now(),
      'authenticated',
      'authenticated'
    );
  END IF;

  -- 2. Upsert profile
  INSERT INTO public.profiles (id, email, full_name, created_at)
  VALUES (new_user_id, 'arifmusdiansyah@ppbmr.com', 'Arif Musdiansyah', now())
  ON CONFLICT (id) DO UPDATE SET
    full_name = EXCLUDED.full_name,
    email = EXCLUDED.email;

  -- 3. Assign role 'member'
  INSERT INTO public.user_roles (user_id, role)
  VALUES (new_user_id, 'member')
  ON CONFLICT (user_id, role) DO NOTHING;

  -- 4. Upsert workshop
  INSERT INTO public.workshops (
    slug,
    name,
    address,
    area,
    lat,
    lng,
    phone,
    hours,
    services,
    description,
    organization_profile,
    benefits,
    whatsapp,
    instagram,
    facebook,
    tiktok,
    youtube,
    owner_id
  ) VALUES (
    'cahaya-auto-service-blitar',
    'Bengkel Mobil Blitar Cahaya Auto Servce',
    'Dsn.MOJO RT 001/RW 001 Ds.Plosoarang Kec. Sanankulon Kab.Blitar jawa Timur',
    'Blitar',
    -8.0983,
    112.1681,
    '082332294706',
    '08.00–17.00',
    ARRAY['Tune up', 'Matic', 'Ganti Oli', 'Kelistrikan', 'AC'],
    'Bengkel mobil terpercaya anggota PPBMR di Blitar. Siap melayani perawatan berkala, perbaikan mesin, dan servis profesional.',
    'Anggota resmi Paguyuban Pengusaha Bengkel Mobil dan Rezeki (PPBMR) wilayah Blitar. Penanggung jawab: Arif Musdiansyah.',
    ARRAY['Garansi servis pengerjaan', 'Konsultasi gratis via WhatsApp', 'Anggota resmi terverifikasi PPBMR'],
    'https://wa.me/6282332294706',
    'https://instagram.com/CAHAYA_AUTO_SERVICE',
    'https://facebook.com/CAHAYA.AUTO.SERVICE',
    'https://tiktok.com/@CAHAYAAUTOSERVICE',
    'https://youtube.com/@CAHAYAAUTOSERVICE',
    new_user_id
  )
  ON CONFLICT (slug) DO UPDATE SET
    name = EXCLUDED.name,
    address = EXCLUDED.address,
    area = EXCLUDED.area,
    phone = EXCLUDED.phone,
    services = EXCLUDED.services,
    whatsapp = COALESCE(EXCLUDED.whatsapp, workshops.whatsapp),
    instagram = COALESCE(EXCLUDED.instagram, workshops.instagram),
    facebook = COALESCE(EXCLUDED.facebook, workshops.facebook),
    tiktok = COALESCE(EXCLUDED.tiktok, workshops.tiktok),
    youtube = COALESCE(EXCLUDED.youtube, workshops.youtube),
    owner_id = COALESCE(workshops.owner_id, new_user_id);

  --------------------------------------------------------------------------------
  -- Member #12: CHRIS AUTO SERVICE (ADI CHRISETIA - Kabupaten Malang)
  --------------------------------------------------------------------------------
  -- 1. Create / Get auth user for adichrisetia@ppbmr.com
  SELECT id INTO new_user_id FROM auth.users WHERE email = 'adichrisetia@ppbmr.com';
  IF new_user_id IS NULL THEN
    new_user_id := gen_random_uuid();
    INSERT INTO auth.users (
      id,
      instance_id,
      email,
      encrypted_password,
      email_confirmed_at,
      raw_app_meta_data,
      raw_user_meta_data,
      created_at,
      updated_at,
      role,
      aud
    ) VALUES (
      new_user_id,
      '00000000-0000-0000-0000-000000000000',
      'adichrisetia@ppbmr.com',
      default_pw,
      now(),
      '{"provider":"email","providers":["email"]}',
      json_build_object('full_name', 'ADI CHRISETIA', 'workshop_name', 'CHRIS AUTO SERVICE'),
      now(),
      now(),
      'authenticated',
      'authenticated'
    );
  END IF;

  -- 2. Upsert profile
  INSERT INTO public.profiles (id, email, full_name, created_at)
  VALUES (new_user_id, 'adichrisetia@ppbmr.com', 'ADI CHRISETIA', now())
  ON CONFLICT (id) DO UPDATE SET
    full_name = EXCLUDED.full_name,
    email = EXCLUDED.email;

  -- 3. Assign role 'member'
  INSERT INTO public.user_roles (user_id, role)
  VALUES (new_user_id, 'member')
  ON CONFLICT (user_id, role) DO NOTHING;

  -- 4. Upsert workshop
  INSERT INTO public.workshops (
    slug,
    name,
    address,
    area,
    lat,
    lng,
    phone,
    hours,
    services,
    description,
    organization_profile,
    benefits,
    whatsapp,
    instagram,
    facebook,
    tiktok,
    youtube,
    owner_id
  ) VALUES (
    'chris-auto-service',
    'CHRIS AUTO SERVICE',
    'Desa Sumberoto Kec Donomulyo, MALANG',
    'Kabupaten Malang',
    -8.1305,
    112.5722,
    '082251295600',
    '08.00–17.00',
    ARRAY['Tune Up', 'Kelistrikan', 'Kaki-kaki'],
    'Bengkel mobil terpercaya anggota PPBMR di Kabupaten Malang. Siap melayani perawatan berkala, perbaikan mesin, dan servis profesional.',
    'Anggota resmi Paguyuban Pengusaha Bengkel Mobil dan Rezeki (PPBMR) wilayah Kabupaten Malang. Penanggung jawab: ADI CHRISETIA.',
    ARRAY['Garansi servis pengerjaan', 'Konsultasi gratis via WhatsApp', 'Anggota resmi terverifikasi PPBMR'],
    'https://wa.me/6282251295600',
    NULL,
    NULL,
    'https://tiktok.com/@BENGKELCHRISAUTOSERVICE',
    NULL,
    new_user_id
  )
  ON CONFLICT (slug) DO UPDATE SET
    name = EXCLUDED.name,
    address = EXCLUDED.address,
    area = EXCLUDED.area,
    phone = EXCLUDED.phone,
    services = EXCLUDED.services,
    whatsapp = COALESCE(EXCLUDED.whatsapp, workshops.whatsapp),
    instagram = COALESCE(EXCLUDED.instagram, workshops.instagram),
    facebook = COALESCE(EXCLUDED.facebook, workshops.facebook),
    tiktok = COALESCE(EXCLUDED.tiktok, workshops.tiktok),
    youtube = COALESCE(EXCLUDED.youtube, workshops.youtube),
    owner_id = COALESCE(workshops.owner_id, new_user_id);

  --------------------------------------------------------------------------------
  -- Member #13: DK Auto Garage (ZUNAN ARIFIN - Kota Malang)
  --------------------------------------------------------------------------------
  -- 1. Create / Get auth user for zunan27@ppbmr.com
  SELECT id INTO new_user_id FROM auth.users WHERE email = 'zunan27@ppbmr.com';
  IF new_user_id IS NULL THEN
    new_user_id := gen_random_uuid();
    INSERT INTO auth.users (
      id,
      instance_id,
      email,
      encrypted_password,
      email_confirmed_at,
      raw_app_meta_data,
      raw_user_meta_data,
      created_at,
      updated_at,
      role,
      aud
    ) VALUES (
      new_user_id,
      '00000000-0000-0000-0000-000000000000',
      'zunan27@ppbmr.com',
      default_pw,
      now(),
      '{"provider":"email","providers":["email"]}',
      json_build_object('full_name', 'ZUNAN ARIFIN', 'workshop_name', 'DK Auto Garage'),
      now(),
      now(),
      'authenticated',
      'authenticated'
    );
  END IF;

  -- 2. Upsert profile
  INSERT INTO public.profiles (id, email, full_name, created_at)
  VALUES (new_user_id, 'zunan27@ppbmr.com', 'ZUNAN ARIFIN', now())
  ON CONFLICT (id) DO UPDATE SET
    full_name = EXCLUDED.full_name,
    email = EXCLUDED.email;

  -- 3. Assign role 'member'
  INSERT INTO public.user_roles (user_id, role)
  VALUES (new_user_id, 'member')
  ON CONFLICT (user_id, role) DO NOTHING;

  -- 4. Upsert workshop
  INSERT INTO public.workshops (
    slug,
    name,
    address,
    area,
    lat,
    lng,
    phone,
    hours,
    services,
    description,
    organization_profile,
    benefits,
    whatsapp,
    instagram,
    facebook,
    tiktok,
    youtube,
    owner_id
  ) VALUES (
    'dk-auto-garage',
    'DK Auto Garage',
    'Jl Sukunan RT 08 / RW 01  PACIRAN, LAMONGAN',
    'Kota Malang',
    -7.9797,
    112.6304,
    '082244902799',
    '08.00–17.00',
    ARRAY['Tune Up', 'Matic', 'AC', 'Spooring', 'Dll'],
    'Bengkel mobil terpercaya anggota PPBMR di Kota Malang. Siap melayani perawatan berkala, perbaikan mesin, dan servis profesional.',
    'Anggota resmi Paguyuban Pengusaha Bengkel Mobil dan Rezeki (PPBMR) wilayah Kota Malang. Penanggung jawab: ZUNAN ARIFIN.',
    ARRAY['Garansi servis pengerjaan', 'Konsultasi gratis via WhatsApp', 'Anggota resmi terverifikasi PPBMR'],
    'https://wa.me/6282244902799',
    NULL,
    NULL,
    'https://tiktok.com/@DK.AutoGarage',
    NULL,
    new_user_id
  )
  ON CONFLICT (slug) DO UPDATE SET
    name = EXCLUDED.name,
    address = EXCLUDED.address,
    area = EXCLUDED.area,
    phone = EXCLUDED.phone,
    services = EXCLUDED.services,
    whatsapp = COALESCE(EXCLUDED.whatsapp, workshops.whatsapp),
    instagram = COALESCE(EXCLUDED.instagram, workshops.instagram),
    facebook = COALESCE(EXCLUDED.facebook, workshops.facebook),
    tiktok = COALESCE(EXCLUDED.tiktok, workshops.tiktok),
    youtube = COALESCE(EXCLUDED.youtube, workshops.youtube),
    owner_id = COALESCE(workshops.owner_id, new_user_id);

  --------------------------------------------------------------------------------
  -- Member #14: BENGKEL MOBIL GADING MOTOR (BASUMIN - Jombang)
  --------------------------------------------------------------------------------
  -- 1. Create / Get auth user for basumin@ppbmr.com
  SELECT id INTO new_user_id FROM auth.users WHERE email = 'basumin@ppbmr.com';
  IF new_user_id IS NULL THEN
    new_user_id := gen_random_uuid();
    INSERT INTO auth.users (
      id,
      instance_id,
      email,
      encrypted_password,
      email_confirmed_at,
      raw_app_meta_data,
      raw_user_meta_data,
      created_at,
      updated_at,
      role,
      aud
    ) VALUES (
      new_user_id,
      '00000000-0000-0000-0000-000000000000',
      'basumin@ppbmr.com',
      default_pw,
      now(),
      '{"provider":"email","providers":["email"]}',
      json_build_object('full_name', 'BASUMIN', 'workshop_name', 'BENGKEL MOBIL GADING MOTOR'),
      now(),
      now(),
      'authenticated',
      'authenticated'
    );
  END IF;

  -- 2. Upsert profile
  INSERT INTO public.profiles (id, email, full_name, created_at)
  VALUES (new_user_id, 'basumin@ppbmr.com', 'BASUMIN', now())
  ON CONFLICT (id) DO UPDATE SET
    full_name = EXCLUDED.full_name,
    email = EXCLUDED.email;

  -- 3. Assign role 'member'
  INSERT INTO public.user_roles (user_id, role)
  VALUES (new_user_id, 'member')
  ON CONFLICT (user_id, role) DO NOTHING;

  -- 4. Upsert workshop
  INSERT INTO public.workshops (
    slug,
    name,
    address,
    area,
    lat,
    lng,
    phone,
    hours,
    services,
    description,
    organization_profile,
    benefits,
    whatsapp,
    instagram,
    facebook,
    tiktok,
    youtube,
    owner_id
  ) VALUES (
    'gading-motor-jombang',
    'BENGKEL MOBIL GADING MOTOR',
    'Jl. Mawar Dsn.Brajang RT 04/ RW 02 Sidokerto, Mojowarno, Jombang',
    'Jombang',
    -7.5459,
    112.2331,
    '0858522289961',
    '08.00–17.00',
    ARRAY['Tune Up', 'Service Berkala', 'Service Rem', 'Service Kaki-kaki', 'Ganti Oli Mesin Traansmisi', 'Scanner Diagnosa', 'Service AC'],
    'Bengkel mobil terpercaya anggota PPBMR di Jombang. Siap melayani perawatan berkala, perbaikan mesin, dan servis profesional.',
    'Anggota resmi Paguyuban Pengusaha Bengkel Mobil dan Rezeki (PPBMR) wilayah Jombang. Penanggung jawab: BASUMIN.',
    ARRAY['Garansi servis pengerjaan', 'Konsultasi gratis via WhatsApp', 'Anggota resmi terverifikasi PPBMR'],
    'https://wa.me/62858522289961',
    'https://instagram.com/gading.motor7',
    NULL,
    NULL,
    NULL,
    new_user_id
  )
  ON CONFLICT (slug) DO UPDATE SET
    name = EXCLUDED.name,
    address = EXCLUDED.address,
    area = EXCLUDED.area,
    phone = EXCLUDED.phone,
    services = EXCLUDED.services,
    whatsapp = COALESCE(EXCLUDED.whatsapp, workshops.whatsapp),
    instagram = COALESCE(EXCLUDED.instagram, workshops.instagram),
    facebook = COALESCE(EXCLUDED.facebook, workshops.facebook),
    tiktok = COALESCE(EXCLUDED.tiktok, workshops.tiktok),
    youtube = COALESCE(EXCLUDED.youtube, workshops.youtube),
    owner_id = COALESCE(workshops.owner_id, new_user_id);

  --------------------------------------------------------------------------------
  -- Member #15: GATHOT MOTOR SERVICE (DANU PRASETYO RAHARJO - Jombang)
  --------------------------------------------------------------------------------
  -- 1. Create / Get auth user for danuprasetyoraharjo@ppbmr.com
  SELECT id INTO new_user_id FROM auth.users WHERE email = 'danuprasetyoraharjo@ppbmr.com';
  IF new_user_id IS NULL THEN
    new_user_id := gen_random_uuid();
    INSERT INTO auth.users (
      id,
      instance_id,
      email,
      encrypted_password,
      email_confirmed_at,
      raw_app_meta_data,
      raw_user_meta_data,
      created_at,
      updated_at,
      role,
      aud
    ) VALUES (
      new_user_id,
      '00000000-0000-0000-0000-000000000000',
      'danuprasetyoraharjo@ppbmr.com',
      default_pw,
      now(),
      '{"provider":"email","providers":["email"]}',
      json_build_object('full_name', 'DANU PRASETYO RAHARJO', 'workshop_name', 'GATHOT MOTOR SERVICE'),
      now(),
      now(),
      'authenticated',
      'authenticated'
    );
  END IF;

  -- 2. Upsert profile
  INSERT INTO public.profiles (id, email, full_name, created_at)
  VALUES (new_user_id, 'danuprasetyoraharjo@ppbmr.com', 'DANU PRASETYO RAHARJO', now())
  ON CONFLICT (id) DO UPDATE SET
    full_name = EXCLUDED.full_name,
    email = EXCLUDED.email;

  -- 3. Assign role 'member'
  INSERT INTO public.user_roles (user_id, role)
  VALUES (new_user_id, 'member')
  ON CONFLICT (user_id, role) DO NOTHING;

  -- 4. Upsert workshop
  INSERT INTO public.workshops (
    slug,
    name,
    address,
    area,
    lat,
    lng,
    phone,
    hours,
    services,
    description,
    organization_profile,
    benefits,
    whatsapp,
    instagram,
    facebook,
    tiktok,
    youtube,
    owner_id
  ) VALUES (
    'gathot-motor-service',
    'GATHOT MOTOR SERVICE',
    'Jln Kapten Tendean No.122b Jombang',
    'Jombang',
    -7.5459,
    112.2331,
    '085338289798',
    '08.00–17.00',
    ARRAY['Service berkala', 'Mesin & Transimisi', 'Kakia-kaki & Rem', 'AC', 'Costum Lampu'],
    'Bengkel mobil terpercaya anggota PPBMR di Jombang. Siap melayani perawatan berkala, perbaikan mesin, dan servis profesional.',
    'Anggota resmi Paguyuban Pengusaha Bengkel Mobil dan Rezeki (PPBMR) wilayah Jombang. Penanggung jawab: DANU PRASETYO RAHARJO.',
    ARRAY['Garansi servis pengerjaan', 'Konsultasi gratis via WhatsApp', 'Anggota resmi terverifikasi PPBMR'],
    'https://wa.me/6285338289798',
    'https://instagram.com/DanuPrasetyoRaharjo',
    NULL,
    'https://tiktok.com/@GMSAUTOMOBILE',
    'https://youtube.com/@GMSAUTOMOBILE',
    new_user_id
  )
  ON CONFLICT (slug) DO UPDATE SET
    name = EXCLUDED.name,
    address = EXCLUDED.address,
    area = EXCLUDED.area,
    phone = EXCLUDED.phone,
    services = EXCLUDED.services,
    whatsapp = COALESCE(EXCLUDED.whatsapp, workshops.whatsapp),
    instagram = COALESCE(EXCLUDED.instagram, workshops.instagram),
    facebook = COALESCE(EXCLUDED.facebook, workshops.facebook),
    tiktok = COALESCE(EXCLUDED.tiktok, workshops.tiktok),
    youtube = COALESCE(EXCLUDED.youtube, workshops.youtube),
    owner_id = COALESCE(workshops.owner_id, new_user_id);

  --------------------------------------------------------------------------------
  -- Member #16: JAPAN AUTO SPEED (VIKI LUTFIANTI - Mojokerto)
  --------------------------------------------------------------------------------
  -- 1. Create / Get auth user for vikilutfianti@ppbmr.com
  SELECT id INTO new_user_id FROM auth.users WHERE email = 'vikilutfianti@ppbmr.com';
  IF new_user_id IS NULL THEN
    new_user_id := gen_random_uuid();
    INSERT INTO auth.users (
      id,
      instance_id,
      email,
      encrypted_password,
      email_confirmed_at,
      raw_app_meta_data,
      raw_user_meta_data,
      created_at,
      updated_at,
      role,
      aud
    ) VALUES (
      new_user_id,
      '00000000-0000-0000-0000-000000000000',
      'vikilutfianti@ppbmr.com',
      default_pw,
      now(),
      '{"provider":"email","providers":["email"]}',
      json_build_object('full_name', 'VIKI LUTFIANTI', 'workshop_name', 'JAPAN AUTO SPEED'),
      now(),
      now(),
      'authenticated',
      'authenticated'
    );
  END IF;

  -- 2. Upsert profile
  INSERT INTO public.profiles (id, email, full_name, created_at)
  VALUES (new_user_id, 'vikilutfianti@ppbmr.com', 'VIKI LUTFIANTI', now())
  ON CONFLICT (id) DO UPDATE SET
    full_name = EXCLUDED.full_name,
    email = EXCLUDED.email;

  -- 3. Assign role 'member'
  INSERT INTO public.user_roles (user_id, role)
  VALUES (new_user_id, 'member')
  ON CONFLICT (user_id, role) DO NOTHING;

  -- 4. Upsert workshop
  INSERT INTO public.workshops (
    slug,
    name,
    address,
    area,
    lat,
    lng,
    phone,
    hours,
    services,
    description,
    organization_profile,
    benefits,
    whatsapp,
    instagram,
    facebook,
    tiktok,
    youtube,
    owner_id
  ) VALUES (
    'japan-auto-speed',
    'JAPAN AUTO SPEED',
    'Jl Ngrowo Kutorejo Kec. Bangsal',
    'Mojokerto',
    -7.4726,
    112.4385,
    '085895037454',
    '08.00–17.00',
    ARRAY['Tune Up'],
    'Bengkel mobil terpercaya anggota PPBMR di Mojokerto. Siap melayani perawatan berkala, perbaikan mesin, dan servis profesional.',
    'Anggota resmi Paguyuban Pengusaha Bengkel Mobil dan Rezeki (PPBMR) wilayah Mojokerto. Penanggung jawab: VIKI LUTFIANTI.',
    ARRAY['Garansi servis pengerjaan', 'Konsultasi gratis via WhatsApp', 'Anggota resmi terverifikasi PPBMR'],
    'https://wa.me/6285895037454',
    'https://instagram.com/JAPAN_AUTO_SPEED',
    'https://facebook.com/JAPAN.AUTO.SPEED',
    'https://tiktok.com/@JAPANAUTOSPEED',
    NULL,
    new_user_id
  )
  ON CONFLICT (slug) DO UPDATE SET
    name = EXCLUDED.name,
    address = EXCLUDED.address,
    area = EXCLUDED.area,
    phone = EXCLUDED.phone,
    services = EXCLUDED.services,
    whatsapp = COALESCE(EXCLUDED.whatsapp, workshops.whatsapp),
    instagram = COALESCE(EXCLUDED.instagram, workshops.instagram),
    facebook = COALESCE(EXCLUDED.facebook, workshops.facebook),
    tiktok = COALESCE(EXCLUDED.tiktok, workshops.tiktok),
    youtube = COALESCE(EXCLUDED.youtube, workshops.youtube),
    owner_id = COALESCE(workshops.owner_id, new_user_id);

  --------------------------------------------------------------------------------
  -- Member #17: KARYA USAHA (AGUS CHUSAINI - Kota Batu)
  --------------------------------------------------------------------------------
  -- 1. Create / Get auth user for aguschusaini@ppbmr.com
  SELECT id INTO new_user_id FROM auth.users WHERE email = 'aguschusaini@ppbmr.com';
  IF new_user_id IS NULL THEN
    new_user_id := gen_random_uuid();
    INSERT INTO auth.users (
      id,
      instance_id,
      email,
      encrypted_password,
      email_confirmed_at,
      raw_app_meta_data,
      raw_user_meta_data,
      created_at,
      updated_at,
      role,
      aud
    ) VALUES (
      new_user_id,
      '00000000-0000-0000-0000-000000000000',
      'aguschusaini@ppbmr.com',
      default_pw,
      now(),
      '{"provider":"email","providers":["email"]}',
      json_build_object('full_name', 'AGUS CHUSAINI', 'workshop_name', 'KARYA USAHA'),
      now(),
      now(),
      'authenticated',
      'authenticated'
    );
  END IF;

  -- 2. Upsert profile
  INSERT INTO public.profiles (id, email, full_name, created_at)
  VALUES (new_user_id, 'aguschusaini@ppbmr.com', 'AGUS CHUSAINI', now())
  ON CONFLICT (id) DO UPDATE SET
    full_name = EXCLUDED.full_name,
    email = EXCLUDED.email;

  -- 3. Assign role 'member'
  INSERT INTO public.user_roles (user_id, role)
  VALUES (new_user_id, 'member')
  ON CONFLICT (user_id, role) DO NOTHING;

  -- 4. Upsert workshop
  INSERT INTO public.workshops (
    slug,
    name,
    address,
    area,
    lat,
    lng,
    phone,
    hours,
    services,
    description,
    organization_profile,
    benefits,
    whatsapp,
    instagram,
    facebook,
    tiktok,
    youtube,
    owner_id
  ) VALUES (
    'karya-usaha-batu',
    'KARYA USAHA',
    'Jl ABDUL GANI 3A,  BATU',
    'Kota Batu',
    -7.8706,
    112.5265,
    '081223394103',
    '08.00–17.00',
    ARRAY['MAINTENANCE'],
    'Bengkel mobil terpercaya anggota PPBMR di Kota Batu. Siap melayani perawatan berkala, perbaikan mesin, dan servis profesional.',
    'Anggota resmi Paguyuban Pengusaha Bengkel Mobil dan Rezeki (PPBMR) wilayah Kota Batu. Penanggung jawab: AGUS CHUSAINI.',
    ARRAY['Garansi servis pengerjaan', 'Konsultasi gratis via WhatsApp', 'Anggota resmi terverifikasi PPBMR'],
    'https://wa.me/6281223394103',
    'https://instagram.com/METRO_AUTOCARE_/_FANDYGANDOZ',
    'https://facebook.com/METRO.AUTOCARE./.FANDYGANDOZ',
    'https://tiktok.com/@METROAUTOCARE/FANDYGANDOZ',
    NULL,
    new_user_id
  )
  ON CONFLICT (slug) DO UPDATE SET
    name = EXCLUDED.name,
    address = EXCLUDED.address,
    area = EXCLUDED.area,
    phone = EXCLUDED.phone,
    services = EXCLUDED.services,
    whatsapp = COALESCE(EXCLUDED.whatsapp, workshops.whatsapp),
    instagram = COALESCE(EXCLUDED.instagram, workshops.instagram),
    facebook = COALESCE(EXCLUDED.facebook, workshops.facebook),
    tiktok = COALESCE(EXCLUDED.tiktok, workshops.tiktok),
    youtube = COALESCE(EXCLUDED.youtube, workshops.youtube),
    owner_id = COALESCE(workshops.owner_id, new_user_id);

  --------------------------------------------------------------------------------
  -- Member #19: BENGKKEL MOBIL 88 CAR SERVICE (Parjianto - Mojokerto)
  --------------------------------------------------------------------------------
  -- 1. Create / Get auth user for 88carservice@ppbmr.com
  SELECT id INTO new_user_id FROM auth.users WHERE email = '88carservice@ppbmr.com';
  IF new_user_id IS NULL THEN
    new_user_id := gen_random_uuid();
    INSERT INTO auth.users (
      id,
      instance_id,
      email,
      encrypted_password,
      email_confirmed_at,
      raw_app_meta_data,
      raw_user_meta_data,
      created_at,
      updated_at,
      role,
      aud
    ) VALUES (
      new_user_id,
      '00000000-0000-0000-0000-000000000000',
      '88carservice@ppbmr.com',
      default_pw,
      now(),
      '{"provider":"email","providers":["email"]}',
      json_build_object('full_name', 'Parjianto', 'workshop_name', 'BENGKKEL MOBIL 88 CAR SERVICE'),
      now(),
      now(),
      'authenticated',
      'authenticated'
    );
  END IF;

  -- 2. Upsert profile
  INSERT INTO public.profiles (id, email, full_name, created_at)
  VALUES (new_user_id, '88carservice@ppbmr.com', 'Parjianto', now())
  ON CONFLICT (id) DO UPDATE SET
    full_name = EXCLUDED.full_name,
    email = EXCLUDED.email;

  -- 3. Assign role 'member'
  INSERT INTO public.user_roles (user_id, role)
  VALUES (new_user_id, 'member')
  ON CONFLICT (user_id, role) DO NOTHING;

  -- 4. Upsert workshop
  INSERT INTO public.workshops (
    slug,
    name,
    address,
    area,
    lat,
    lng,
    phone,
    hours,
    services,
    description,
    organization_profile,
    benefits,
    whatsapp,
    instagram,
    facebook,
    tiktok,
    youtube,
    owner_id
  ) VALUES (
    '88-car-service-mojokerto',
    'BENGKKEL MOBIL 88 CAR SERVICE',
    'Dusun Mbanci, Kemantren, Gedeg, Mojokerto',
    'Mojokerto',
    -7.4726,
    112.4385,
    '085649863229',
    '08.00–17.00',
    ARRAY['Service berkala', 'Scanning system', 'O/H', 'Electrical', 'Ac dll'],
    'PROVESIONAL CAR SERVICE & RELIABLE',
    'Anggota resmi Paguyuban Pengusaha Bengkel Mobil dan Rezeki (PPBMR) wilayah Mojokerto. Penanggung jawab: Parjianto.',
    ARRAY['Garansi servis pengerjaan', 'Konsultasi gratis via WhatsApp', 'Anggota resmi terverifikasi PPBMR'],
    'https://wa.me/6285649863229',
    NULL,
    'https://facebook.com/BENGKEL.MOBIL.88.CAR.SERVICE',
    NULL,
    NULL,
    new_user_id
  )
  ON CONFLICT (slug) DO UPDATE SET
    name = EXCLUDED.name,
    address = EXCLUDED.address,
    area = EXCLUDED.area,
    phone = EXCLUDED.phone,
    services = EXCLUDED.services,
    whatsapp = COALESCE(EXCLUDED.whatsapp, workshops.whatsapp),
    instagram = COALESCE(EXCLUDED.instagram, workshops.instagram),
    facebook = COALESCE(EXCLUDED.facebook, workshops.facebook),
    tiktok = COALESCE(EXCLUDED.tiktok, workshops.tiktok),
    youtube = COALESCE(EXCLUDED.youtube, workshops.youtube),
    owner_id = COALESCE(workshops.owner_id, new_user_id);

  --------------------------------------------------------------------------------
  -- Member #20: MONO AUTO SERVICE (M.A.S) (LASMONO - Kabupaten Malang)
  --------------------------------------------------------------------------------
  -- 1. Create / Get auth user for lasmono@ppbmr.com
  SELECT id INTO new_user_id FROM auth.users WHERE email = 'lasmono@ppbmr.com';
  IF new_user_id IS NULL THEN
    new_user_id := gen_random_uuid();
    INSERT INTO auth.users (
      id,
      instance_id,
      email,
      encrypted_password,
      email_confirmed_at,
      raw_app_meta_data,
      raw_user_meta_data,
      created_at,
      updated_at,
      role,
      aud
    ) VALUES (
      new_user_id,
      '00000000-0000-0000-0000-000000000000',
      'lasmono@ppbmr.com',
      default_pw,
      now(),
      '{"provider":"email","providers":["email"]}',
      json_build_object('full_name', 'LASMONO', 'workshop_name', 'MONO AUTO SERVICE (M.A.S)'),
      now(),
      now(),
      'authenticated',
      'authenticated'
    );
  END IF;

  -- 2. Upsert profile
  INSERT INTO public.profiles (id, email, full_name, created_at)
  VALUES (new_user_id, 'lasmono@ppbmr.com', 'LASMONO', now())
  ON CONFLICT (id) DO UPDATE SET
    full_name = EXCLUDED.full_name,
    email = EXCLUDED.email;

  -- 3. Assign role 'member'
  INSERT INTO public.user_roles (user_id, role)
  VALUES (new_user_id, 'member')
  ON CONFLICT (user_id, role) DO NOTHING;

  -- 4. Upsert workshop
  INSERT INTO public.workshops (
    slug,
    name,
    address,
    area,
    lat,
    lng,
    phone,
    hours,
    services,
    description,
    organization_profile,
    benefits,
    whatsapp,
    instagram,
    facebook,
    tiktok,
    youtube,
    owner_id
  ) VALUES (
    'mono-auto-service-pakisaji',
    'MONO AUTO SERVICE (M.A.S)',
    'Jln Pahlawan Usman Perum Citra Raya Blok A.23 PAKISAJI',
    'Kabupaten Malang',
    -8.1305,
    112.5722,
    '081252232132',
    '08.00–17.00',
    ARRAY['Tune up', 'Ganti oli', 'Perawatan berkala', 'Kelistrikan', 'Kaki-kaki'],
    'Bengkel mobil terpercaya anggota PPBMR di Kabupaten Malang. Siap melayani perawatan berkala, perbaikan mesin, dan servis profesional.',
    'Anggota resmi Paguyuban Pengusaha Bengkel Mobil dan Rezeki (PPBMR) wilayah Kabupaten Malang. Penanggung jawab: LASMONO.',
    ARRAY['Garansi servis pengerjaan', 'Konsultasi gratis via WhatsApp', 'Anggota resmi terverifikasi PPBMR'],
    'https://wa.me/6281252232132',
    NULL,
    NULL,
    NULL,
    NULL,
    new_user_id
  )
  ON CONFLICT (slug) DO UPDATE SET
    name = EXCLUDED.name,
    address = EXCLUDED.address,
    area = EXCLUDED.area,
    phone = EXCLUDED.phone,
    services = EXCLUDED.services,
    whatsapp = COALESCE(EXCLUDED.whatsapp, workshops.whatsapp),
    instagram = COALESCE(EXCLUDED.instagram, workshops.instagram),
    facebook = COALESCE(EXCLUDED.facebook, workshops.facebook),
    tiktok = COALESCE(EXCLUDED.tiktok, workshops.tiktok),
    youtube = COALESCE(EXCLUDED.youtube, workshops.youtube),
    owner_id = COALESCE(workshops.owner_id, new_user_id);

  --------------------------------------------------------------------------------
  -- Member #21: PILAR-MAS-JAYA (SUPRIADI - Jawa Timur Lainnya)
  --------------------------------------------------------------------------------
  -- 1. Create / Get auth user for supriadi@ppbmr.com
  SELECT id INTO new_user_id FROM auth.users WHERE email = 'supriadi@ppbmr.com';
  IF new_user_id IS NULL THEN
    new_user_id := gen_random_uuid();
    INSERT INTO auth.users (
      id,
      instance_id,
      email,
      encrypted_password,
      email_confirmed_at,
      raw_app_meta_data,
      raw_user_meta_data,
      created_at,
      updated_at,
      role,
      aud
    ) VALUES (
      new_user_id,
      '00000000-0000-0000-0000-000000000000',
      'supriadi@ppbmr.com',
      default_pw,
      now(),
      '{"provider":"email","providers":["email"]}',
      json_build_object('full_name', 'SUPRIADI', 'workshop_name', 'PILAR-MAS-JAYA'),
      now(),
      now(),
      'authenticated',
      'authenticated'
    );
  END IF;

  -- 2. Upsert profile
  INSERT INTO public.profiles (id, email, full_name, created_at)
  VALUES (new_user_id, 'supriadi@ppbmr.com', 'SUPRIADI', now())
  ON CONFLICT (id) DO UPDATE SET
    full_name = EXCLUDED.full_name,
    email = EXCLUDED.email;

  -- 3. Assign role 'member'
  INSERT INTO public.user_roles (user_id, role)
  VALUES (new_user_id, 'member')
  ON CONFLICT (user_id, role) DO NOTHING;

  -- 4. Upsert workshop
  INSERT INTO public.workshops (
    slug,
    name,
    address,
    area,
    lat,
    lng,
    phone,
    hours,
    services,
    description,
    organization_profile,
    benefits,
    whatsapp,
    instagram,
    facebook,
    tiktok,
    youtube,
    owner_id
  ) VALUES (
    'pilar-mas-jaya',
    'PILAR-MAS-JAYA',
    'Jl RAYA KEDUYO BARAT No.4',
    'Jawa Timur Lainnya',
    -7.9797,
    112.6304,
    '082233835777',
    '08.00–17.00',
    ARRAY['Perawatan & Perbaikan'],
    'Bengkel mobil terpercaya anggota PPBMR di Jawa Timur Lainnya. Siap melayani perawatan berkala, perbaikan mesin, dan servis profesional.',
    'Anggota resmi Paguyuban Pengusaha Bengkel Mobil dan Rezeki (PPBMR) wilayah Jawa Timur Lainnya. Penanggung jawab: SUPRIADI.',
    ARRAY['Garansi servis pengerjaan', 'Konsultasi gratis via WhatsApp', 'Anggota resmi terverifikasi PPBMR'],
    'https://wa.me/6282233835777',
    NULL,
    NULL,
    NULL,
    NULL,
    new_user_id
  )
  ON CONFLICT (slug) DO UPDATE SET
    name = EXCLUDED.name,
    address = EXCLUDED.address,
    area = EXCLUDED.area,
    phone = EXCLUDED.phone,
    services = EXCLUDED.services,
    whatsapp = COALESCE(EXCLUDED.whatsapp, workshops.whatsapp),
    instagram = COALESCE(EXCLUDED.instagram, workshops.instagram),
    facebook = COALESCE(EXCLUDED.facebook, workshops.facebook),
    tiktok = COALESCE(EXCLUDED.tiktok, workshops.tiktok),
    youtube = COALESCE(EXCLUDED.youtube, workshops.youtube),
    owner_id = COALESCE(workshops.owner_id, new_user_id);

  --------------------------------------------------------------------------------
  -- Member #22: TAKRIP MOTOR (ADI / PURWO - Kota Malang)
  --------------------------------------------------------------------------------
  -- 1. Create / Get auth user for adipurwo@ppbmr.com
  SELECT id INTO new_user_id FROM auth.users WHERE email = 'adipurwo@ppbmr.com';
  IF new_user_id IS NULL THEN
    new_user_id := gen_random_uuid();
    INSERT INTO auth.users (
      id,
      instance_id,
      email,
      encrypted_password,
      email_confirmed_at,
      raw_app_meta_data,
      raw_user_meta_data,
      created_at,
      updated_at,
      role,
      aud
    ) VALUES (
      new_user_id,
      '00000000-0000-0000-0000-000000000000',
      'adipurwo@ppbmr.com',
      default_pw,
      now(),
      '{"provider":"email","providers":["email"]}',
      json_build_object('full_name', 'ADI / PURWO', 'workshop_name', 'TAKRIP MOTOR'),
      now(),
      now(),
      'authenticated',
      'authenticated'
    );
  END IF;

  -- 2. Upsert profile
  INSERT INTO public.profiles (id, email, full_name, created_at)
  VALUES (new_user_id, 'adipurwo@ppbmr.com', 'ADI / PURWO', now())
  ON CONFLICT (id) DO UPDATE SET
    full_name = EXCLUDED.full_name,
    email = EXCLUDED.email;

  -- 3. Assign role 'member'
  INSERT INTO public.user_roles (user_id, role)
  VALUES (new_user_id, 'member')
  ON CONFLICT (user_id, role) DO NOTHING;

  -- 4. Upsert workshop
  INSERT INTO public.workshops (
    slug,
    name,
    address,
    area,
    lat,
    lng,
    phone,
    hours,
    services,
    description,
    organization_profile,
    benefits,
    whatsapp,
    instagram,
    facebook,
    tiktok,
    youtube,
    owner_id
  ) VALUES (
    'takrip-motor',
    'TAKRIP MOTOR',
    'Letjen Sutoyo V/ 60 MALANG',
    'Kota Malang',
    -7.9797,
    112.6304,
    '085101372550',
    '08.00–17.00',
    ARRAY['Tune Up', 'Matic', 'Kelistrikan', 'Kaki-kaki (Service Berkala)'],
    'Bengkel mobil terpercaya anggota PPBMR di Kota Malang. Siap melayani perawatan berkala, perbaikan mesin, dan servis profesional.',
    'Anggota resmi Paguyuban Pengusaha Bengkel Mobil dan Rezeki (PPBMR) wilayah Kota Malang. Penanggung jawab: ADI / PURWO.',
    ARRAY['Garansi servis pengerjaan', 'Konsultasi gratis via WhatsApp', 'Anggota resmi terverifikasi PPBMR'],
    'https://wa.me/6285101372550',
    NULL,
    NULL,
    'https://tiktok.com/@ADIAJA',
    NULL,
    new_user_id
  )
  ON CONFLICT (slug) DO UPDATE SET
    name = EXCLUDED.name,
    address = EXCLUDED.address,
    area = EXCLUDED.area,
    phone = EXCLUDED.phone,
    services = EXCLUDED.services,
    whatsapp = COALESCE(EXCLUDED.whatsapp, workshops.whatsapp),
    instagram = COALESCE(EXCLUDED.instagram, workshops.instagram),
    facebook = COALESCE(EXCLUDED.facebook, workshops.facebook),
    tiktok = COALESCE(EXCLUDED.tiktok, workshops.tiktok),
    youtube = COALESCE(EXCLUDED.youtube, workshops.youtube),
    owner_id = COALESCE(workshops.owner_id, new_user_id);

  --------------------------------------------------------------------------------
  -- Member #23: BENGKEL MOBIL WAHYU MOTOR 85 (Setyo Wahyudi - Lamongan)
  --------------------------------------------------------------------------------
  -- 1. Create / Get auth user for setyow85@ppbmr.com
  SELECT id INTO new_user_id FROM auth.users WHERE email = 'setyow85@ppbmr.com';
  IF new_user_id IS NULL THEN
    new_user_id := gen_random_uuid();
    INSERT INTO auth.users (
      id,
      instance_id,
      email,
      encrypted_password,
      email_confirmed_at,
      raw_app_meta_data,
      raw_user_meta_data,
      created_at,
      updated_at,
      role,
      aud
    ) VALUES (
      new_user_id,
      '00000000-0000-0000-0000-000000000000',
      'setyow85@ppbmr.com',
      default_pw,
      now(),
      '{"provider":"email","providers":["email"]}',
      json_build_object('full_name', 'Setyo Wahyudi', 'workshop_name', 'BENGKEL MOBIL WAHYU MOTOR 85'),
      now(),
      now(),
      'authenticated',
      'authenticated'
    );
  END IF;

  -- 2. Upsert profile
  INSERT INTO public.profiles (id, email, full_name, created_at)
  VALUES (new_user_id, 'setyow85@ppbmr.com', 'Setyo Wahyudi', now())
  ON CONFLICT (id) DO UPDATE SET
    full_name = EXCLUDED.full_name,
    email = EXCLUDED.email;

  -- 3. Assign role 'member'
  INSERT INTO public.user_roles (user_id, role)
  VALUES (new_user_id, 'member')
  ON CONFLICT (user_id, role) DO NOTHING;

  -- 4. Upsert workshop
  INSERT INTO public.workshops (
    slug,
    name,
    address,
    area,
    lat,
    lng,
    phone,
    hours,
    services,
    description,
    organization_profile,
    benefits,
    whatsapp,
    instagram,
    facebook,
    tiktok,
    youtube,
    owner_id
  ) VALUES (
    'wahyu-motor-85-lamongan',
    'BENGKEL MOBIL WAHYU MOTOR 85',
    'jl. Jombang utara pasar sapi Nguwok RT 06 RW 06, Nguwok, Modo, Lamongan',
    'Lamongan',
    -7.1199,
    112.4158,
    '081235802052',
    '08.00–17.00',
    ARRAY['Tune up', 'Kelistrikan', 'Spesialis commonrail'],
    'Bengkel mobil terpercaya anggota PPBMR di Lamongan. Siap melayani perawatan berkala, perbaikan mesin, dan servis profesional.',
    'Anggota resmi Paguyuban Pengusaha Bengkel Mobil dan Rezeki (PPBMR) wilayah Lamongan. Penanggung jawab: Setyo Wahyudi.',
    ARRAY['Garansi servis pengerjaan', 'Konsultasi gratis via WhatsApp', 'Anggota resmi terverifikasi PPBMR'],
    'https://wa.me/6281235802052',
    'https://instagram.com/SETYO_W85',
    'https://facebook.com/SETYO.WAHYUDI',
    'https://tiktok.com/@SETYOWAHYUMOTOR(@wahyumotor85_babat)',
    'https://youtube.com/@WAHYUMOTORTECH85',
    new_user_id
  )
  ON CONFLICT (slug) DO UPDATE SET
    name = EXCLUDED.name,
    address = EXCLUDED.address,
    area = EXCLUDED.area,
    phone = EXCLUDED.phone,
    services = EXCLUDED.services,
    whatsapp = COALESCE(EXCLUDED.whatsapp, workshops.whatsapp),
    instagram = COALESCE(EXCLUDED.instagram, workshops.instagram),
    facebook = COALESCE(EXCLUDED.facebook, workshops.facebook),
    tiktok = COALESCE(EXCLUDED.tiktok, workshops.tiktok),
    youtube = COALESCE(EXCLUDED.youtube, workshops.youtube),
    owner_id = COALESCE(workshops.owner_id, new_user_id);

  --------------------------------------------------------------------------------
  -- Member #24: BENGKEL MOBIL WAWAN MOTOR (HERMAWAN (Pak Wawan) - Pasuruan)
  --------------------------------------------------------------------------------
  -- 1. Create / Get auth user for michael@ppbmr.com
  SELECT id INTO new_user_id FROM auth.users WHERE email = 'michael@ppbmr.com';
  IF new_user_id IS NULL THEN
    new_user_id := gen_random_uuid();
    INSERT INTO auth.users (
      id,
      instance_id,
      email,
      encrypted_password,
      email_confirmed_at,
      raw_app_meta_data,
      raw_user_meta_data,
      created_at,
      updated_at,
      role,
      aud
    ) VALUES (
      new_user_id,
      '00000000-0000-0000-0000-000000000000',
      'michael@ppbmr.com',
      default_pw,
      now(),
      '{"provider":"email","providers":["email"]}',
      json_build_object('full_name', 'HERMAWAN (Pak Wawan)', 'workshop_name', 'BENGKEL MOBIL WAWAN MOTOR'),
      now(),
      now(),
      'authenticated',
      'authenticated'
    );
  END IF;

  -- 2. Upsert profile
  INSERT INTO public.profiles (id, email, full_name, created_at)
  VALUES (new_user_id, 'michael@ppbmr.com', 'HERMAWAN (Pak Wawan)', now())
  ON CONFLICT (id) DO UPDATE SET
    full_name = EXCLUDED.full_name,
    email = EXCLUDED.email;

  -- 3. Assign role 'member'
  INSERT INTO public.user_roles (user_id, role)
  VALUES (new_user_id, 'member')
  ON CONFLICT (user_id, role) DO NOTHING;

  -- 4. Upsert workshop
  INSERT INTO public.workshops (
    slug,
    name,
    address,
    area,
    lat,
    lng,
    phone,
    hours,
    services,
    description,
    organization_profile,
    benefits,
    whatsapp,
    instagram,
    facebook,
    tiktok,
    youtube,
    owner_id
  ) VALUES (
    'wawan-motor-pasuruan',
    'BENGKEL MOBIL WAWAN MOTOR',
    'Perum Pondok Asri Blok G17 Warung Dowo, Pasuruan',
    'Pasuruan',
    -7.6453,
    112.9075,
    '081252486248',
    '08.00–17.00',
    ARRAY['Service', 'Tune Up', 'Ganti Oli', 'OH Engine dan Matic', 'Scanner'],
    'WAWAN MOTOR',
    'Anggota resmi Paguyuban Pengusaha Bengkel Mobil dan Rezeki (PPBMR) wilayah Pasuruan. Penanggung jawab: HERMAWAN (Pak Wawan).',
    ARRAY['Garansi servis pengerjaan', 'Konsultasi gratis via WhatsApp', 'Anggota resmi terverifikasi PPBMR'],
    'https://wa.me/6281252486248',
    'https://instagram.com/BENGKEL.WAWAN.MOTOR',
    'https://facebook.com/BENGKEL.WAWAN.MOTOR',
    NULL,
    NULL,
    new_user_id
  )
  ON CONFLICT (slug) DO UPDATE SET
    name = EXCLUDED.name,
    address = EXCLUDED.address,
    area = EXCLUDED.area,
    phone = EXCLUDED.phone,
    services = EXCLUDED.services,
    whatsapp = COALESCE(EXCLUDED.whatsapp, workshops.whatsapp),
    instagram = COALESCE(EXCLUDED.instagram, workshops.instagram),
    facebook = COALESCE(EXCLUDED.facebook, workshops.facebook),
    tiktok = COALESCE(EXCLUDED.tiktok, workshops.tiktok),
    youtube = COALESCE(EXCLUDED.youtube, workshops.youtube),
    owner_id = COALESCE(workshops.owner_id, new_user_id);

  --------------------------------------------------------------------------------
  -- Member #26: DIENT AUTO SERVICE (SALACHUDDIN - Mojokerto)
  --------------------------------------------------------------------------------
  -- 1. Create / Get auth user for salachuddin@ppbmr.com
  SELECT id INTO new_user_id FROM auth.users WHERE email = 'salachuddin@ppbmr.com';
  IF new_user_id IS NULL THEN
    new_user_id := gen_random_uuid();
    INSERT INTO auth.users (
      id,
      instance_id,
      email,
      encrypted_password,
      email_confirmed_at,
      raw_app_meta_data,
      raw_user_meta_data,
      created_at,
      updated_at,
      role,
      aud
    ) VALUES (
      new_user_id,
      '00000000-0000-0000-0000-000000000000',
      'salachuddin@ppbmr.com',
      default_pw,
      now(),
      '{"provider":"email","providers":["email"]}',
      json_build_object('full_name', 'SALACHUDDIN', 'workshop_name', 'DIENT AUTO SERVICE'),
      now(),
      now(),
      'authenticated',
      'authenticated'
    );
  END IF;

  -- 2. Upsert profile
  INSERT INTO public.profiles (id, email, full_name, created_at)
  VALUES (new_user_id, 'salachuddin@ppbmr.com', 'SALACHUDDIN', now())
  ON CONFLICT (id) DO UPDATE SET
    full_name = EXCLUDED.full_name,
    email = EXCLUDED.email;

  -- 3. Assign role 'member'
  INSERT INTO public.user_roles (user_id, role)
  VALUES (new_user_id, 'member')
  ON CONFLICT (user_id, role) DO NOTHING;

  -- 4. Upsert workshop
  INSERT INTO public.workshops (
    slug,
    name,
    address,
    area,
    lat,
    lng,
    phone,
    hours,
    services,
    description,
    organization_profile,
    benefits,
    whatsapp,
    instagram,
    facebook,
    tiktok,
    youtube,
    owner_id
  ) VALUES (
    'dient-auto-service',
    'DIENT AUTO SERVICE',
    'Jalan Pacet Cangar',
    'Mojokerto',
    -7.4726,
    112.4385,
    '087819503789',
    '08.00–17.00',
    ARRAY['Tune up', 'Ganti oli', 'Perawatan berkala', 'Kelistrikan', 'Kaki-kaki'],
    'Bengkel mobil terpercaya anggota PPBMR di Mojokerto. Siap melayani perawatan berkala, perbaikan mesin, dan servis profesional.',
    'Anggota resmi Paguyuban Pengusaha Bengkel Mobil dan Rezeki (PPBMR) wilayah Mojokerto. Penanggung jawab: SALACHUDDIN.',
    ARRAY['Garansi servis pengerjaan', 'Konsultasi gratis via WhatsApp', 'Anggota resmi terverifikasi PPBMR'],
    'https://wa.me/6287819503789',
    NULL,
    NULL,
    NULL,
    NULL,
    new_user_id
  )
  ON CONFLICT (slug) DO UPDATE SET
    name = EXCLUDED.name,
    address = EXCLUDED.address,
    area = EXCLUDED.area,
    phone = EXCLUDED.phone,
    services = EXCLUDED.services,
    whatsapp = COALESCE(EXCLUDED.whatsapp, workshops.whatsapp),
    instagram = COALESCE(EXCLUDED.instagram, workshops.instagram),
    facebook = COALESCE(EXCLUDED.facebook, workshops.facebook),
    tiktok = COALESCE(EXCLUDED.tiktok, workshops.tiktok),
    youtube = COALESCE(EXCLUDED.youtube, workshops.youtube),
    owner_id = COALESCE(workshops.owner_id, new_user_id);

  --------------------------------------------------------------------------------
  -- Member #27: HM JAYA (HAMAM YUSUF - Mojokerto)
  --------------------------------------------------------------------------------
  -- 1. Create / Get auth user for hamamyusuf@ppbmr.com
  SELECT id INTO new_user_id FROM auth.users WHERE email = 'hamamyusuf@ppbmr.com';
  IF new_user_id IS NULL THEN
    new_user_id := gen_random_uuid();
    INSERT INTO auth.users (
      id,
      instance_id,
      email,
      encrypted_password,
      email_confirmed_at,
      raw_app_meta_data,
      raw_user_meta_data,
      created_at,
      updated_at,
      role,
      aud
    ) VALUES (
      new_user_id,
      '00000000-0000-0000-0000-000000000000',
      'hamamyusuf@ppbmr.com',
      default_pw,
      now(),
      '{"provider":"email","providers":["email"]}',
      json_build_object('full_name', 'HAMAM YUSUF', 'workshop_name', 'HM JAYA'),
      now(),
      now(),
      'authenticated',
      'authenticated'
    );
  END IF;

  -- 2. Upsert profile
  INSERT INTO public.profiles (id, email, full_name, created_at)
  VALUES (new_user_id, 'hamamyusuf@ppbmr.com', 'HAMAM YUSUF', now())
  ON CONFLICT (id) DO UPDATE SET
    full_name = EXCLUDED.full_name,
    email = EXCLUDED.email;

  -- 3. Assign role 'member'
  INSERT INTO public.user_roles (user_id, role)
  VALUES (new_user_id, 'member')
  ON CONFLICT (user_id, role) DO NOTHING;

  -- 4. Upsert workshop
  INSERT INTO public.workshops (
    slug,
    name,
    address,
    area,
    lat,
    lng,
    phone,
    hours,
    services,
    description,
    organization_profile,
    benefits,
    whatsapp,
    instagram,
    facebook,
    tiktok,
    youtube,
    owner_id
  ) VALUES (
    'hm-jaya-mojokerto',
    'HM JAYA',
    'Ds. KEDUNGGEDE, DLANGGU, MOJOKERTO',
    'Mojokerto',
    -7.4726,
    112.4385,
    '085645256164',
    '08.00–17.00',
    ARRAY['Umum', 'Ganti Oli'],
    'Bengkel mobil terpercaya anggota PPBMR di Mojokerto. Siap melayani perawatan berkala, perbaikan mesin, dan servis profesional.',
    'Anggota resmi Paguyuban Pengusaha Bengkel Mobil dan Rezeki (PPBMR) wilayah Mojokerto. Penanggung jawab: HAMAM YUSUF.',
    ARRAY['Garansi servis pengerjaan', 'Konsultasi gratis via WhatsApp', 'Anggota resmi terverifikasi PPBMR'],
    'https://wa.me/6285645256164',
    NULL,
    NULL,
    NULL,
    NULL,
    new_user_id
  )
  ON CONFLICT (slug) DO UPDATE SET
    name = EXCLUDED.name,
    address = EXCLUDED.address,
    area = EXCLUDED.area,
    phone = EXCLUDED.phone,
    services = EXCLUDED.services,
    whatsapp = COALESCE(EXCLUDED.whatsapp, workshops.whatsapp),
    instagram = COALESCE(EXCLUDED.instagram, workshops.instagram),
    facebook = COALESCE(EXCLUDED.facebook, workshops.facebook),
    tiktok = COALESCE(EXCLUDED.tiktok, workshops.tiktok),
    youtube = COALESCE(EXCLUDED.youtube, workshops.youtube),
    owner_id = COALESCE(workshops.owner_id, new_user_id);

  --------------------------------------------------------------------------------
  -- Member #28: MANNA MOTOR (Yohanes - Kabupaten Malang)
  --------------------------------------------------------------------------------
  -- 1. Create / Get auth user for yohanes@ppbmr.com
  SELECT id INTO new_user_id FROM auth.users WHERE email = 'yohanes@ppbmr.com';
  IF new_user_id IS NULL THEN
    new_user_id := gen_random_uuid();
    INSERT INTO auth.users (
      id,
      instance_id,
      email,
      encrypted_password,
      email_confirmed_at,
      raw_app_meta_data,
      raw_user_meta_data,
      created_at,
      updated_at,
      role,
      aud
    ) VALUES (
      new_user_id,
      '00000000-0000-0000-0000-000000000000',
      'yohanes@ppbmr.com',
      default_pw,
      now(),
      '{"provider":"email","providers":["email"]}',
      json_build_object('full_name', 'Yohanes', 'workshop_name', 'MANNA MOTOR'),
      now(),
      now(),
      'authenticated',
      'authenticated'
    );
  END IF;

  -- 2. Upsert profile
  INSERT INTO public.profiles (id, email, full_name, created_at)
  VALUES (new_user_id, 'yohanes@ppbmr.com', 'Yohanes', now())
  ON CONFLICT (id) DO UPDATE SET
    full_name = EXCLUDED.full_name,
    email = EXCLUDED.email;

  -- 3. Assign role 'member'
  INSERT INTO public.user_roles (user_id, role)
  VALUES (new_user_id, 'member')
  ON CONFLICT (user_id, role) DO NOTHING;

  -- 4. Upsert workshop
  INSERT INTO public.workshops (
    slug,
    name,
    address,
    area,
    lat,
    lng,
    phone,
    hours,
    services,
    description,
    organization_profile,
    benefits,
    whatsapp,
    instagram,
    facebook,
    tiktok,
    youtube,
    owner_id
  ) VALUES (
    'manna-motor-wagir',
    'MANNA MOTOR',
    'Jl.Tirtasari RT 05 RW 04 Sitirejo Wagir',
    'Kabupaten Malang',
    -8.1305,
    112.5722,
    '08333656700',
    '08.00–17.00',
    ARRAY['Tune up', 'Ganti oli', 'Perawatan berkala', 'Kelistrikan', 'Kaki-kaki'],
    'Google MAP Dinamo Yohaanes MANNA MOTOR',
    'Anggota resmi Paguyuban Pengusaha Bengkel Mobil dan Rezeki (PPBMR) wilayah Kabupaten Malang. Penanggung jawab: Yohanes.',
    ARRAY['Garansi servis pengerjaan', 'Konsultasi gratis via WhatsApp', 'Anggota resmi terverifikasi PPBMR'],
    'https://wa.me/628333656700',
    NULL,
    NULL,
    NULL,
    NULL,
    new_user_id
  )
  ON CONFLICT (slug) DO UPDATE SET
    name = EXCLUDED.name,
    address = EXCLUDED.address,
    area = EXCLUDED.area,
    phone = EXCLUDED.phone,
    services = EXCLUDED.services,
    whatsapp = COALESCE(EXCLUDED.whatsapp, workshops.whatsapp),
    instagram = COALESCE(EXCLUDED.instagram, workshops.instagram),
    facebook = COALESCE(EXCLUDED.facebook, workshops.facebook),
    tiktok = COALESCE(EXCLUDED.tiktok, workshops.tiktok),
    youtube = COALESCE(EXCLUDED.youtube, workshops.youtube),
    owner_id = COALESCE(workshops.owner_id, new_user_id);

  --------------------------------------------------------------------------------
  -- Member #29: Bengkel Mobil NARDI SERVICE (SUNARDI - Kota Malang)
  --------------------------------------------------------------------------------
  -- 1. Create / Get auth user for nardiservice@ppbmr.com
  SELECT id INTO new_user_id FROM auth.users WHERE email = 'nardiservice@ppbmr.com';
  IF new_user_id IS NULL THEN
    new_user_id := gen_random_uuid();
    INSERT INTO auth.users (
      id,
      instance_id,
      email,
      encrypted_password,
      email_confirmed_at,
      raw_app_meta_data,
      raw_user_meta_data,
      created_at,
      updated_at,
      role,
      aud
    ) VALUES (
      new_user_id,
      '00000000-0000-0000-0000-000000000000',
      'nardiservice@ppbmr.com',
      default_pw,
      now(),
      '{"provider":"email","providers":["email"]}',
      json_build_object('full_name', 'SUNARDI', 'workshop_name', 'Bengkel Mobil NARDI SERVICE'),
      now(),
      now(),
      'authenticated',
      'authenticated'
    );
  END IF;

  -- 2. Upsert profile
  INSERT INTO public.profiles (id, email, full_name, created_at)
  VALUES (new_user_id, 'nardiservice@ppbmr.com', 'SUNARDI', now())
  ON CONFLICT (id) DO UPDATE SET
    full_name = EXCLUDED.full_name,
    email = EXCLUDED.email;

  -- 3. Assign role 'member'
  INSERT INTO public.user_roles (user_id, role)
  VALUES (new_user_id, 'member')
  ON CONFLICT (user_id, role) DO NOTHING;

  -- 4. Upsert workshop
  INSERT INTO public.workshops (
    slug,
    name,
    address,
    area,
    lat,
    lng,
    phone,
    hours,
    services,
    description,
    organization_profile,
    benefits,
    whatsapp,
    instagram,
    facebook,
    tiktok,
    youtube,
    owner_id
  ) VALUES (
    'nardi-service-malang',
    'Bengkel Mobil NARDI SERVICE',
    'Jalan Raya SIMANDRA I NO.40 SAWOJAJAR 2 MALANG',
    'Kota Malang',
    -7.9797,
    112.6304,
    '081334740207',
    '08.00–17.00',
    ARRAY['Tune Up', 'Matic', 'Kelistrkan', 'AC', 'OVERHAUL', 'Scan Reset ECU'],
    'Bersama Lebih Baik dan Apa Adanya',
    'Anggota resmi Paguyuban Pengusaha Bengkel Mobil dan Rezeki (PPBMR) wilayah Kota Malang. Penanggung jawab: SUNARDI.',
    ARRAY['Garansi servis pengerjaan', 'Konsultasi gratis via WhatsApp', 'Anggota resmi terverifikasi PPBMR'],
    'https://wa.me/6281334740207',
    NULL,
    NULL,
    'https://tiktok.com/@NardiService',
    NULL,
    new_user_id
  )
  ON CONFLICT (slug) DO UPDATE SET
    name = EXCLUDED.name,
    address = EXCLUDED.address,
    area = EXCLUDED.area,
    phone = EXCLUDED.phone,
    services = EXCLUDED.services,
    whatsapp = COALESCE(EXCLUDED.whatsapp, workshops.whatsapp),
    instagram = COALESCE(EXCLUDED.instagram, workshops.instagram),
    facebook = COALESCE(EXCLUDED.facebook, workshops.facebook),
    tiktok = COALESCE(EXCLUDED.tiktok, workshops.tiktok),
    youtube = COALESCE(EXCLUDED.youtube, workshops.youtube),
    owner_id = COALESCE(workshops.owner_id, new_user_id);

  --------------------------------------------------------------------------------
  -- Member #30: NANANG  DIESEL (SHIROJUDIN - Kabupaten Malang)
  --------------------------------------------------------------------------------
  -- 1. Create / Get auth user for shirojudin@ppbmr.com
  SELECT id INTO new_user_id FROM auth.users WHERE email = 'shirojudin@ppbmr.com';
  IF new_user_id IS NULL THEN
    new_user_id := gen_random_uuid();
    INSERT INTO auth.users (
      id,
      instance_id,
      email,
      encrypted_password,
      email_confirmed_at,
      raw_app_meta_data,
      raw_user_meta_data,
      created_at,
      updated_at,
      role,
      aud
    ) VALUES (
      new_user_id,
      '00000000-0000-0000-0000-000000000000',
      'shirojudin@ppbmr.com',
      default_pw,
      now(),
      '{"provider":"email","providers":["email"]}',
      json_build_object('full_name', 'SHIROJUDIN', 'workshop_name', 'NANANG  DIESEL'),
      now(),
      now(),
      'authenticated',
      'authenticated'
    );
  END IF;

  -- 2. Upsert profile
  INSERT INTO public.profiles (id, email, full_name, created_at)
  VALUES (new_user_id, 'shirojudin@ppbmr.com', 'SHIROJUDIN', now())
  ON CONFLICT (id) DO UPDATE SET
    full_name = EXCLUDED.full_name,
    email = EXCLUDED.email;

  -- 3. Assign role 'member'
  INSERT INTO public.user_roles (user_id, role)
  VALUES (new_user_id, 'member')
  ON CONFLICT (user_id, role) DO NOTHING;

  -- 4. Upsert workshop
  INSERT INTO public.workshops (
    slug,
    name,
    address,
    area,
    lat,
    lng,
    phone,
    hours,
    services,
    description,
    organization_profile,
    benefits,
    whatsapp,
    instagram,
    facebook,
    tiktok,
    youtube,
    owner_id
  ) VALUES (
    'nanang-diesel-pakisaji',
    'NANANG  DIESEL',
    'Jln RAYA GENENGAN PAKISAJI MALANG',
    'Kabupaten Malang',
    -8.1305,
    112.5722,
    '085732698592',
    '08.00–17.00',
    ARRAY['Tune Up Mobil Diesel Dan Overhaul'],
    'Bengkel mobil terpercaya anggota PPBMR di Kabupaten Malang. Siap melayani perawatan berkala, perbaikan mesin, dan servis profesional.',
    'Anggota resmi Paguyuban Pengusaha Bengkel Mobil dan Rezeki (PPBMR) wilayah Kabupaten Malang. Penanggung jawab: SHIROJUDIN.',
    ARRAY['Garansi servis pengerjaan', 'Konsultasi gratis via WhatsApp', 'Anggota resmi terverifikasi PPBMR'],
    'https://wa.me/6285732698592',
    NULL,
    NULL,
    'https://tiktok.com/@SHIRODIESEL',
    'https://youtube.com/@SHIRODIIESEL',
    new_user_id
  )
  ON CONFLICT (slug) DO UPDATE SET
    name = EXCLUDED.name,
    address = EXCLUDED.address,
    area = EXCLUDED.area,
    phone = EXCLUDED.phone,
    services = EXCLUDED.services,
    whatsapp = COALESCE(EXCLUDED.whatsapp, workshops.whatsapp),
    instagram = COALESCE(EXCLUDED.instagram, workshops.instagram),
    facebook = COALESCE(EXCLUDED.facebook, workshops.facebook),
    tiktok = COALESCE(EXCLUDED.tiktok, workshops.tiktok),
    youtube = COALESCE(EXCLUDED.youtube, workshops.youtube),
    owner_id = COALESCE(workshops.owner_id, new_user_id);

END $$;
