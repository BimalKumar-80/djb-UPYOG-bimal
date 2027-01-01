package org.egov.waterconnection.web.models.rms;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
@JsonIgnoreProperties(ignoreUnknown = true)
public class RmsValidateKnoApiResponse {

    @JsonProperty("premiseId")
    private String premiseId;

    @JsonProperty("KNOFlag")
    private String knoFlag;

    @JsonProperty("kNoFlagForNonPayment")
    private String knoFlagForNonPayment;

    @JsonProperty("billjjrcolony")
    private Boolean billjjrcolony;

    @JsonProperty("premHouse")
    private String premHouse;

    @JsonProperty("premSociety")
    private String premSociety;

    @JsonProperty("premStreet")
    private String premStreet;

    @JsonProperty("premVillage")
    private String premVillage;

    @JsonProperty("premSubColony")
    private String premSubColony;

    @JsonProperty("premSubLocality1")
    private String premSubLocality1;

    @JsonProperty("premSubLocality2")
    private String premSubLocality2;

    @JsonProperty("premSubLocality")
    private String premSubLocality;

    @JsonProperty("premLocality")
    private String premLocality;

    @JsonProperty("premPinCode")
    private String premPinCode;

    @JsonProperty("premKhasra")
    private String premKhasra;

    @JsonProperty("premjjrColony")
    private String premjjrColony;

    @JsonProperty("page")
    private String page;

    @JsonProperty("oldKno")
    private String oldKno;

    @JsonProperty("wholeName")
    private String wholeName;

    @JsonProperty("message")
    private String message;

    @JsonProperty("statusCode")
    private String statusCode;

    @JsonProperty("stateDesc")
    private String stateDesc;

    @JsonProperty("category")
    private String category;
}
