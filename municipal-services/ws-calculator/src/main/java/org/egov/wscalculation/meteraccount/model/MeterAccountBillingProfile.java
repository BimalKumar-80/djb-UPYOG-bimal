package org.egov.wscalculation.meteraccount.model;

import java.math.BigDecimal;

import com.fasterxml.jackson.annotation.JsonProperty;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * These values are not required for normal CAT_I/CAT_II volumetric tariff
 * calculation. They are used only when the corresponding DJB exception or
 * rebate is applicable (for example, borewell/additional sewerage, RWH or bulk
 * dwelling-unit rebate). Missing values deliberately retain the existing
 * standard metered-account defaults in the billing engine.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class MeterAccountBillingProfile {

    @JsonProperty("sewerConnectionAvailable")
    private Boolean sewerConnectionAvailable;

    @JsonProperty("additionalWaterSource")
    private Boolean additionalWaterSource;

    @JsonProperty("propertyUsage")
    private String propertyUsage;

    @JsonProperty("builtUpAreaSqm")
    private BigDecimal builtUpAreaSqm;

    @JsonProperty("functionalSiteCount")
    private Integer functionalSiteCount;

    @JsonProperty("numberOfRooms")
    private Integer numberOfRooms;

    @JsonProperty("numberOfBeds")
    private Integer numberOfBeds;

    @JsonProperty("bulkConnection")
    private Boolean bulkConnection;

    @JsonProperty("dwellingUnitCount")
    private Integer dwellingUnitCount;

    @JsonProperty("propertyAreaSqm")
    private BigDecimal propertyAreaSqm;

    @JsonProperty("functionalRwh")
    private Boolean functionalRwh;

    @JsonProperty("functionalWastewaterRecycling")
    private Boolean functionalWastewaterRecycling;

    @JsonProperty("djbEmployeeEligible")
    private Boolean djbEmployeeEligible;

    @JsonProperty("eligibleConnectionCount")
    private Integer eligibleConnectionCount;
}
