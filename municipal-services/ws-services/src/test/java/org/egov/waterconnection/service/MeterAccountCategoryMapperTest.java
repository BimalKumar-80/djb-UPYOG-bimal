package org.egov.waterconnection.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import org.junit.jupiter.api.Test;

class MeterAccountCategoryMapperTest {

    private final MeterAccountCategoryMapper mapper = new MeterAccountCategoryMapper();

    @Test
    void mapsDomesticAliasesToCatI() {
        assertEquals("CAT_I", mapper.toBillingCategory("DOMESTIC"));
        assertEquals("CAT_I", mapper.toBillingCategory("Residential"));
        assertEquals("CAT_I", mapper.toBillingCategory("CAT I"));
    }

    @Test
    void mapsNonDomesticAliasesToCatIi() {
        assertEquals("CAT_II", mapper.toBillingCategory("COMMERCIAL"));
        assertEquals("CAT_II", mapper.toBillingCategory("NON_DOMESTIC"));
        assertEquals("CAT_II", mapper.toBillingCategory("BUSINESS"));
        assertEquals("CAT_II", mapper.toBillingCategory("CAT-II"));
    }

    @Test
    void rejectsUnknownCategoryInsteadOfAssumingDomestic() {
        assertThrows(IllegalArgumentException.class, () -> mapper.toBillingCategory("INSTITUTIONAL_X"));
        assertThrows(IllegalArgumentException.class, () -> mapper.toBillingCategory(null));
    }
}
