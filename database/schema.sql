
-- StudentTask Final
-- Base de données PostgreSQL

CREATE TABLE IF NOT EXISTS public.tasks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    titre VARCHAR(150) NOT NULL,

    description TEXT,

    priorite VARCHAR(20) NOT NULL DEFAULT 'Moyenne',

    statut VARCHAR(20) NOT NULL DEFAULT 'À faire',

    date_limite DATE,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT valid_title
        CHECK (length(trim(titre)) > 0),

    CONSTRAINT valid_priority
        CHECK (priorite IN ('Haute', 'Moyenne', 'Basse')),

    CONSTRAINT valid_status
        CHECK (statut IN ('À faire', 'En cours', 'Terminée'))
);

CREATE INDEX IF NOT EXISTS tasks_created_idx
ON public.tasks(created_at DESC);

ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;

-- Aucun accès direct depuis le navigateur
REVOKE ALL ON public.tasks FROM anon, authenticated;
