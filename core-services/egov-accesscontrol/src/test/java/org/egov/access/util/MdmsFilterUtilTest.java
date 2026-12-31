package org.egov.access.util;

import org.egov.tracer.model.CustomException;
import org.junit.jupiter.api.Test;

import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.stream.Collectors;
import java.util.stream.IntStream;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

class MdmsFilterUtilTest {

    @Test
    void quotesCodesAndDropsRepeats() {
        assertEquals("'CITIZEN','Asset Administrator'",
                MdmsFilterUtil.toQuotedList(Arrays.asList("CITIZEN", "Asset Administrator", "CITIZEN")));
        assertEquals("", MdmsFilterUtil.toQuotedList(Collections.emptyList()));
    }

    @Test
    void rejectsCodesThatCouldChangeTheFilter() {
        for (String code : Arrays.asList("X'Y", "X)", "X]", "X\"", "X\\", "X|Y", "X&Y", "@.x", "X\n", "", null))
            assertEquals("INVALID_ROLE_CODE", assertThrows(CustomException.class,
                    () -> MdmsFilterUtil.toQuotedList(Collections.singletonList(code))).getCode());
        assertThrows(CustomException.class, () -> MdmsFilterUtil.toQuotedList(null));
    }

    @Test
    void superuserIsCheckedLikeEveryoneElse() {
        assertEquals("INVALID_ROLE_CODE", assertThrows(CustomException.class,
                () -> MdmsFilterUtil.toQuotedList(Arrays.asList("SUPERUSER", "X' || 1==1"))).getCode());
        List<String> tooMany = codes(500);
        tooMany.add("SUPERUSER");
        assertEquals("TOO_MANY_ROLE_CODES", assertThrows(CustomException.class,
                () -> MdmsFilterUtil.toQuotedList(tooMany)).getCode());
    }

    @Test
    void limitsTheNumberOfCodes() {
        assertDoesNotThrow(() -> MdmsFilterUtil.toQuotedList(codes(500)));
        assertEquals("TOO_MANY_ROLE_CODES", assertThrows(CustomException.class,
                () -> MdmsFilterUtil.toQuotedList(codes(501))).getCode());
    }

    private static List<String> codes(int count) {
        List<String> codes = IntStream.range(0, count).mapToObj(i -> "ROLE_" + i).collect(Collectors.toList());
        codes.add("ROLE_0");
        return codes;
    }

    @Test
    void checksTenantAndMasterName() {
        for (String tenant : Arrays.asList("dl", "dl.djb"))
            assertDoesNotThrow(() -> MdmsFilterUtil.validateTenantId(tenant));
        for (String tenant : Arrays.asList(null, "", "dl..djb", "dl/", "dl'"))
            assertThrows(CustomException.class, () -> MdmsFilterUtil.validateTenantId(tenant));
        assertDoesNotThrow(() -> MdmsFilterUtil.validateMasterName("actions-test"));
        for (String name : Arrays.asList(null, "", "a[0]", "a.b", "*"))
            assertThrows(CustomException.class, () -> MdmsFilterUtil.validateMasterName(name));
    }
}
