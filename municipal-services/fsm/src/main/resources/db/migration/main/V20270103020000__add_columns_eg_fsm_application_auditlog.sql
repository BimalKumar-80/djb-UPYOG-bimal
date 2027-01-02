-- The history row is written as "INSERT INTO eg_fsm_application_auditlog SELECT * FROM eg_fsm_application",
-- so both tables need the same columns in the same order.
ALTER TABLE eg_fsm_application_auditlog
ADD COLUMN IF NOT EXISTS delivery_date int8 DEFAULT NULL,
ADD COLUMN IF NOT EXISTS slot varchar(64) DEFAULT NULL,
ADD COLUMN IF NOT EXISTS driver_id varchar(64) DEFAULT NULL,
ADD COLUMN IF NOT EXISTS plant_id varchar(64) DEFAULT NULL,
ADD COLUMN IF NOT EXISTS reschedule varchar(64) DEFAULT NULL,
ADD COLUMN IF NOT EXISTS approved_by_citizen varchar(64) DEFAULT NULL,
ADD COLUMN IF NOT EXISTS approved_by_vendor varchar(64) DEFAULT NULL;
