package org.egov.vendor.supervisor.web.model;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Size;

import org.egov.vendor.web.model.AuditDetails;
import org.egov.vendor.web.model.user.User;
import org.springframework.validation.annotation.Validated;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonProperty;
import com.fasterxml.jackson.annotation.JsonValue;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Validated
@AllArgsConstructor
@NoArgsConstructor
@Builder
@Getter
@Setter
public class Supervisor {

    @JsonProperty("id")
    private String id = null;

    @JsonProperty("tenantId")
    @Size(max = 64)
    private String tenantId = null;

    @JsonProperty("vendorId")
    @Size(max = 256)
    private String vendorId = null;

    @JsonProperty("name")
    @Size(max = 128)
    private String name = null;

    @JsonProperty("mobileNo")
    @Size(max = 20)
    private String mobileNo = null;

    @JsonProperty("assignedZoneId")
    @Size(max = 64)
    private String assignedZoneId = null;

    @JsonProperty("correspondenceAddress")
    @Size(max = 500)
    private String correspondenceAddress = null;

    @JsonProperty("owner")
    @Valid
    private User owner = null;

    @JsonProperty("ownerId")
    @Size(max = 64)
    private String ownerId = null;

    @JsonProperty("additionalDetails")
    private Object additionalDetails = null;

    @JsonProperty("description")
    private String description = null;

    public enum StatusEnum {
        ACTIVE("ACTIVE"),
        INACTIVE("INACTIVE"),
        DISABLED("DISABLED");

        private String value;

        StatusEnum(String value) {
            this.value = value;
        }

        @Override
        @JsonValue
        public String toString() {
            return String.valueOf(value);
        }

        @JsonCreator
        public static StatusEnum fromValue(String text) {
            for (StatusEnum b : StatusEnum.values()) {
                if (String.valueOf(b.value).equals(text)) {
                    return b;
                }
            }
            return null;
        }
    }

    @JsonProperty("status")
    private StatusEnum status = null;

    @JsonProperty("auditDetails")
    private AuditDetails auditDetails = null;

    // ── Joined field — populated on search, read-only ────────────────
    @JsonProperty("vendorName")
    private String vendorName = null;
}