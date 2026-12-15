package org.egov.wscalculation.djbmonthlybilling.service.dto;

import java.math.BigDecimal;
import java.util.List;

import lombok.Builder;
import lombok.Data;

@Data
@Builder
public class TariffCalculationResult {

    private String tariffId;
    private String category;

    private BigDecimal consumption;
    private BigDecimal monthlyConsumption;
    private Long billingMonths;
    private BigDecimal billingPeriodMonths;
    private BigDecimal waterVolumetricCharge;
    private BigDecimal serviceCharge;
    /** Monthly fixed service-charge rate selected from the normalized monthly-consumption slab. */
    private BigDecimal monthlyServiceChargeRate;
    private BigDecimal serviceChargeSlabFrom;
    private BigDecimal serviceChargeSlabTo;
    private String serviceChargeExplanation;
    private BigDecimal totalWaterCharge;

    private List<TariffSlabCharge> slabCharges;
}