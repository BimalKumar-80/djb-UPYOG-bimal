
-- All columns are nullable to keep existing Meter Account rows compatible.

ALTER TABLE eg_ws_meteraccount
    ADD COLUMN IF NOT EXISTS consumeruuid character varying(64),
    ADD COLUMN IF NOT EXISTS consumeremail character varying(128),
    ADD COLUMN IF NOT EXISTS billingprofile jsonb;
