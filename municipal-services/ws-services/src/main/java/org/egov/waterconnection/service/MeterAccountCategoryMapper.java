package org.egov.waterconnection.service;

import java.util.Locale;

import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

/** Maps Water Connection's connectionCategory to DJB tariff category without Property lookup. */
@Component
public class MeterAccountCategoryMapper {

    public String toBillingCategory(String connectionCategory) {
        if (!StringUtils.hasText(connectionCategory)) {
            throw new IllegalArgumentException("connectionCategory is required to register a Meter Account");
        }

        String normalized = connectionCategory.trim().toUpperCase(Locale.ROOT).replaceAll("[\\s_-]+", "");
        if ("DOMESTIC".equals(normalized) || "RESIDENTIAL".equals(normalized) || "CATI".equals(normalized)) {
            return "CAT_I";
        }
        if ("COMMERCIAL".equals(normalized) || "NONDOMESTIC".equals(normalized)
                || "BUSINESS".equals(normalized) || "CATII".equals(normalized)) {
            return "CAT_II";
        }

        throw new IllegalArgumentException("Unsupported connectionCategory for DJB Meter Account: "
                + connectionCategory + ". Configure an explicit CAT I / CAT II mapping.");
    }
}
