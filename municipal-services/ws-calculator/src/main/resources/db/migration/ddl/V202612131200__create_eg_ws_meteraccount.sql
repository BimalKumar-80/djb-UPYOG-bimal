-- independent Meter Account Registry.
-- This table is deliberately not linked to eg_ws_connection or any Property table.

CREATE TABLE IF NOT EXISTS eg_ws_meteraccount (
    id character varying(64) NOT NULL,
    tenantid character varying(64) NOT NULL,
    connectionno character varying(64) NOT NULL,
    oldconnectionno character varying(64),
    consumername character varying(256),
    consumeraddress character varying(2048),
    categorycode character varying(16) NOT NULL,
    mobilenumber character varying(24),
    meternumber character varying(128),
    metermodel character varying(128),
    meterinstallationdate bigint,
    accountactivationdate bigint,
    zonelocation character varying(256),
    meterreaderkey character varying(128),
    accountstatus character varying(16) NOT NULL,
    createdby character varying(64) NOT NULL,
    createdtime bigint NOT NULL,
    lastmodifiedby character varying(64) NOT NULL,
    lastmodifiedtime bigint NOT NULL,
    CONSTRAINT pk_eg_ws_meteraccount PRIMARY KEY (id, tenantid),
    CONSTRAINT uk_eg_ws_meteraccount_connection UNIQUE (tenantid, connectionno),
    CONSTRAINT chk_eg_ws_meteraccount_category CHECK (categorycode IN ('CAT_I', 'CAT_II')),
    CONSTRAINT chk_eg_ws_meteraccount_status CHECK (accountstatus IN ('ACTIVE', 'INACTIVE'))
);

CREATE INDEX IF NOT EXISTS idx_eg_ws_meteraccount_status_category
    ON eg_ws_meteraccount (tenantid, accountstatus, categorycode);

CREATE INDEX IF NOT EXISTS idx_eg_ws_meteraccount_meter
    ON eg_ws_meteraccount (tenantid, meternumber);

CREATE INDEX IF NOT EXISTS idx_eg_ws_meteraccount_zone
    ON eg_ws_meteraccount (tenantid, LOWER(zonelocation));

CREATE INDEX IF NOT EXISTS idx_eg_ws_meteraccount_reader
    ON eg_ws_meteraccount (tenantid, meterreaderkey);
