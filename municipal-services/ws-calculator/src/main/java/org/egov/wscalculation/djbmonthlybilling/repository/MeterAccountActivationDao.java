package org.egov.wscalculation.djbmonthlybilling.repository;

/** Reads the account activation date without querying Water Connection or Property tables. */
public interface MeterAccountActivationDao {

    /** Returns accountActivationDate in epoch milliseconds, or null when not available. */
    Long findActivationDate(String tenantId, String connectionNo);
}
