-- The entityid of a document is the id of the assessment, but the key pointed to the unit usage table.
-- NOT VALID: rows that are already in the table are not checked, new rows are
ALTER TABLE eg_pt_asmt_document DROP CONSTRAINT IF EXISTS fk_eg_pt_asmt_document_entityid;
ALTER TABLE eg_pt_asmt_document ADD CONSTRAINT fk_eg_pt_asmt_document_entityid FOREIGN KEY (entityid) REFERENCES eg_pt_asmt_assessment (id) NOT VALID;
