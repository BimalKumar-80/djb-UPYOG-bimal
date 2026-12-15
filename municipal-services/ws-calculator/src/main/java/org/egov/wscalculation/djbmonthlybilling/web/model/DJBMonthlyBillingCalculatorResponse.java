package org.egov.wscalculation.djbmonthlybilling.web.model;

import java.math.BigDecimal;
import java.util.List;

import org.egov.common.contract.response.ResponseInfo;
import org.egov.wscalculation.djbmonthlybilling.service.dto.RebateCalculationResult;
import org.egov.wscalculation.djbmonthlybilling.service.dto.SewerageCalculationResult;
import org.egov.wscalculation.djbmonthlybilling.service.dto.TariffCalculationResult;

import lombok.Builder;
import lombok.Data;

@Data
@Builder
public class DJBMonthlyBillingCalculatorResponse {
    private ResponseInfo responseInfo;
    private CalculationDetails calculation;

    @Data
    @Builder
    public static class CalculationDetails {
        private String mode;
        private boolean persisted;
        private String tenantId;
        private String categoryCode;
        private String categoryName;
        private String tariffCategory;
        private String readingQualityCode;
        private String billingBasis;
        private ReadingDetails reading;
        private BillingPeriodDetails billingPeriod;
        private ChargeBreakdown charges;
        private List<String> notes;
    }

    @Data
    @Builder
    public static class ReadingDetails {
        private String previousReadingDate;
        private String currentReadingDate;
        private BigDecimal previousReading;
        private BigDecimal currentReading;
        private BigDecimal consumption;
        private String readingQualityCode;
        private String unit;
    }

    @Data
    @Builder
    public static class BillingPeriodDetails {
        private long billingDays;
        private BigDecimal billingPeriodMonths;
        private long calendarBillingMonths;
        private BigDecimal monthlyConsumption;
        private String normalizationFormula;
    }

    @Data
    @Builder
    public static class ChargeBreakdown {
        private TariffCalculationResult water;
        private SewerageCalculationResult sewerage;
        /** Contains only the standard Category-I free-water rebate in this simple calculator. */
        private RebateCalculationResult rebates;
        private BigDecimal grossAmount;
        private BigDecimal totalRebate;
        private BigDecimal netAmount;
        private String explanation;
    }
}
