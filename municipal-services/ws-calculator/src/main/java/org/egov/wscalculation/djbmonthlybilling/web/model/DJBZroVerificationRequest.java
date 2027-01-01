package org.egov.wscalculation.djbmonthlybilling.web.model;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import org.egov.common.contract.request.RequestInfo;

import lombok.Data;

@Data
public class DJBZroVerificationRequest {

    @NotNull
    private RequestInfo requestInfo;

    @NotBlank
    private String billingCycleId;

    @NotBlank
    private String action;

    private String remarks;
}
