package org.egov.wscalculation.djbmonthlybilling.web.model;

import java.math.BigDecimal;

import org.egov.common.contract.request.RequestInfo;

import lombok.Data;

/**
 * Minimal request for the read-only DJB billing calculator.
 * Dates are ISO local dates (yyyy-MM-dd) in Asia/Kolkata and readings are in KL.
 * The endpoint accepts a DJB reading-quality code; this version calculates ACTUAL treatment only.
 */
@Data
public class DJBMonthlyBillingCalculatorRequest {

    private RequestInfo requestInfo;
    private String tenantId;

    /** DJB Category I = Domestic; Category II = Commercial / Non-domestic. */
    private String categoryCode;

    /** Active DJB reading-quality code from DJBReadingQualityCode MDMS. Defaults to OK for backward compatibility. */
    private String readingQualityCode;

    private String previousReadingDate;
    private String currentReadingDate;
    private BigDecimal previousReading;
    private BigDecimal currentReading;
}
