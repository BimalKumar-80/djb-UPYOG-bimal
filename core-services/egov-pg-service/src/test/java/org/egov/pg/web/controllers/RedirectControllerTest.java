package org.egov.pg.web.controllers;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

import java.util.Collections;

import org.egov.pg.config.RedirectSites;
import org.egov.pg.models.Transaction;
import org.egov.pg.service.TransactionService;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

/** The way back from the bank to the citizen page. */
class RedirectControllerTest {

    private static final String HOME = "https://djb.example/citizen";

    private final TransactionService transactions = mock(TransactionService.class);
    private final MockMvc mvc = MockMvcBuilders.standaloneSetup(controller()).build();

    private RedirectController controller() {
        RedirectController controller = new RedirectController(transactions,
                new RedirectSites("djb.example", true));
        ReflectionTestUtils.setField(controller, "defaultURL", HOME);
        ReflectionTestUtils.setField(controller, "returnUrlKey", "originalreturnurl");
        return controller;
    }

    @Test
    void payGovReturnsToTheSuccessPage() throws Exception {
        assertEquals("https://djb.example/success?propertyId=1&eg_pg_txnid=T1&status=S",
                returnFrom("PAYGOV", "originalreturnurl", "https://djb.example/success?propertyId=1&eg_pg_txnid=T1", "status", "S"));
    }

    @Test
    void nttdataReturnsWithTheTransactionNumberAndWithoutTheBankData() throws Exception {
        assertEquals("https://djb.example/success?propertyId=1&eg_pg_txnid=T1",
                returnFrom("NTTDATA", "originalreturnurl", "https://djb.example/success?propertyId=1",
                        "amp;eg_pg_txnid", "T1", "encData", "secret", "merchId", "1"));
    }

    @Test
    void anAnswerWithoutAReturnAddressGoesToTheCitizenHomePage() throws Exception {
        assertEquals(HOME, returnFrom("PAYGOV", "status", "S"));
    }

    @Test
    void anUnknownReturnSiteGoesToTheCitizenHomePage() throws Exception {
        assertEquals(HOME, returnFrom("PAYGOV", "originalreturnurl", "https://other.example/?eg_pg_txnid=T1"));
    }

    private String returnFrom(String gateway, String... fields) throws Exception {
        when(transactions.getTransactions(any())).thenReturn(
                Collections.singletonList(Transaction.builder().txnId("T1").gateway(gateway).build()));
        StringBuilder body = new StringBuilder();
        for (int i = 0; i < fields.length; i += 2)
            body.append(i == 0 ? "" : "&").append(java.net.URLEncoder.encode(fields[i], "UTF-8")).append('=')
                    .append(java.net.URLEncoder.encode(fields[i + 1], "UTF-8"));
        MockHttpServletResponse response = mvc.perform(post("/transaction/v1/_redirect")
                .contentType(MediaType.APPLICATION_FORM_URLENCODED).content(body.toString())).andReturn().getResponse();
        assertEquals(302, response.getStatus());
        return response.getHeader("Location");
    }
}
