package org.egov.user.domain.model;

import org.egov.common.contract.request.RequestInfo;

import com.fasterxml.jackson.annotation.JsonProperty;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.ToString;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class TokenRequest {


    @JsonProperty("RequestInfo")
    @NotNull
    @ToString.Exclude
    private RequestInfo requestInfo;

    @JsonProperty("TokenReq")
    @Valid
    @ToString.Exclude
    private  TokenReq tokenReq;

}

