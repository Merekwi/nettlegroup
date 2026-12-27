-- Minecraft pass profiles: one authenticated Nettle account owns one current Minecraft identity.
CREATE TABLE IF NOT EXISTS public.minecraft_pass_profiles (
  user_id BIGINT PRIMARY KEY REFERENCES public.user_profiles(id) ON DELETE CASCADE,
  minecraft_username TEXT NOT NULL,
  minecraft_uuid CHAR(32) NOT NULL,
  last_changed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT minecraft_pass_profiles_username_format
    CHECK (minecraft_username ~ '^[A-Za-z0-9_]{3,16}$'),
  CONSTRAINT minecraft_pass_profiles_uuid_format
    CHECK (minecraft_uuid ~ '^[a-f0-9]{32}$')
);
CREATE UNIQUE INDEX IF NOT EXISTS minecraft_pass_profiles_username_lower_key
  ON public.minecraft_pass_profiles (lower(minecraft_username));
CREATE UNIQUE INDEX IF NOT EXISTS minecraft_pass_profiles_uuid_key
  ON public.minecraft_pass_profiles (minecraft_uuid);
CREATE INDEX IF NOT EXISTS minecraft_pass_profiles_last_changed_idx
  ON public.minecraft_pass_profiles (last_changed_at);
