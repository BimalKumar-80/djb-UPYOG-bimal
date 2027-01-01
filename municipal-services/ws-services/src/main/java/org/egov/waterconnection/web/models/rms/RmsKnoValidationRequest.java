package org.egov.waterconnection.web.models.rms;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.egov.common.contract.request.RequestInfo;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class RmsKnoValidationRequest {

    @NotNull
    @Valid
    @JsonProperty("RequestInfo")
    private RequestInfo requestInfo;

    @NotBlank(message = "KNO is mandatory")
    @JsonProperty("kno")
    private String kno;

    @JsonProperty("tenantId")
    private String tenantId;

    @JsonProperty("applicationNo")
    private String applicationNo;
}
