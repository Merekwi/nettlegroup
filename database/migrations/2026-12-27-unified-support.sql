-- Unified Nettle Group support inbox.
-- Migrates existing NettleVPN tickets and messages without removing legacy tables.

CREATE TABLE IF NOT EXISTS public.support_tickets (
  id BIGSERIAL PRIMARY KEY,
  ticket_code VARCHAR(40) NOT NULL UNIQUE,
  user_id BIGINT NOT NULL REFERENCES public.user_profiles(id) ON DELETE CASCADE,
  project_slug VARCHAR(40) NOT NULL DEFAULT 'nettlevpn',
  subject VARCHAR(160) NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'open',
  support_mode VARCHAR(16) NOT NULL DEFAULT 'human',
  tags TEXT[] NOT NULL DEFAULT ARRAY['project:nettlevpn']::text[],
  assigned_admin_id BIGINT NULL REFERENCES public.user_profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT support_tickets_project_slug_check CHECK (project_slug ~ '^[a-z0-9][a-z0-9-]{1,39}$'),
  CONSTRAINT support_tickets_status_check CHECK (status IN ('open','waiting_admin','waiting_user','closed')),
  CONSTRAINT support_tickets_support_mode_check CHECK (support_mode IN ('ai','human'))
);

CREATE INDEX IF NOT EXISTS support_tickets_user_idx ON public.support_tickets(user_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS support_tickets_project_status_idx ON public.support_tickets(project_slug, status, updated_at DESC);
CREATE INDEX IF NOT EXISTS support_tickets_admin_idx ON public.support_tickets(status, updated_at DESC);

CREATE TABLE IF NOT EXISTS public.support_messages (
  id BIGSERIAL PRIMARY KEY,
  ticket_id BIGINT NOT NULL REFERENCES public.support_tickets(id) ON DELETE CASCADE,
  sender_role VARCHAR(16) NOT NULL,
  sender_user_id BIGINT NULL REFERENCES public.user_profiles(id) ON DELETE SET NULL,
  source VARCHAR(16) NOT NULL DEFAULT 'web',
  body VARCHAR(4000) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT support_messages_sender_role_check CHECK (sender_role IN ('user','admin','assistant','system')),
  CONSTRAINT support_messages_source_check CHECK (source IN ('web','telegram','mobile','api')),
  CONSTRAINT support_messages_body_check CHECK (length(btrim(body)) BETWEEN 1 AND 4000)
);

CREATE INDEX IF NOT EXISTS support_messages_ticket_idx ON public.support_messages(ticket_id, created_at, id);

INSERT INTO public.support_tickets
  (id,ticket_code,user_id,project_slug,subject,status,support_mode,tags,created_at,updated_at)
SELECT id,ticket_code,user_id,'nettlevpn',subject,status,support_mode,
       ARRAY['project:nettlevpn'],created_at,updated_at
FROM public.vpn_support_tickets
ON CONFLICT (ticket_code) DO NOTHING;

INSERT INTO public.support_messages
  (id,ticket_id,sender_role,sender_user_id,source,body,created_at)
SELECT id,ticket_id,sender_role,sender_user_id,
       CASE WHEN source IN ('web','telegram') THEN source ELSE 'web' END,
       body,created_at
FROM public.vpn_support_messages
ON CONFLICT (id) DO NOTHING;

SELECT setval(pg_get_serial_sequence('public.support_tickets','id'),
              COALESCE((SELECT MAX(id) FROM public.support_tickets),1),
              EXISTS(SELECT 1 FROM public.support_tickets));
SELECT setval(pg_get_serial_sequence('public.support_messages','id'),
              COALESCE((SELECT MAX(id) FROM public.support_messages),1),
              EXISTS(SELECT 1 FROM public.support_messages));
