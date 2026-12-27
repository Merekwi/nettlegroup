-- Offline/cracked Minecraft accounts are identified by their chosen server nickname.
-- UUID is optional and is no longer used for pass verification.
ALTER TABLE public.minecraft_pass_profiles
  ALTER COLUMN minecraft_uuid DROP NOT NULL;
