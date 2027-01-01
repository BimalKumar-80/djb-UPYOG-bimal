package org.egov.pg.service.gateways.npci;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.jsonPath;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withServerError;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import java.net.URI;
import java.util.Collections;

import org.egov.pg.models.Transaction;
import org.egov.pg.models.Transaction.TxnStatusEnum;
import org.egov.tracer.model.CustomException;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.mock.env.MockEnvironment;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.util.UriComponentsBuilder;

import com.fasterxml.jackson.databind.ObjectMapper;

/** The NPCI gateway with the sandbox off. The bank is a stand-in, so its real answers are not proven here. */
class NpciGatewayTest {

    private static final String STATUS_URL = "https://bank.example/status";

    private final RestTemplate restTemplate = new RestTemplate();
    private final MockRestServiceServer bank = MockRestServiceServer.createServer(restTemplate);
    private final NpciGateway gateway = new NpciGateway(restTemplate, new MockEnvironment()
            .withProperty("npci.active", "true").withProperty("npci.sandbox", "false")
            .withProperty("npci.merchant.id", "merchant").withProperty("npci.merchant.secret.key", "secret")
            .withProperty("npci.gateway.url", "https://bank.example/pay")
            .withProperty("npci.gateway.status.url", STATUS_URL)
            .withProperty("npci.redirect.url", "https://djb.example/pg-service/transaction/v1/_redirect"),
            new ObjectMapper());
    private final Transaction txn = Transaction.builder().txnId("T1").txnAmount("100").consumerCode("WS-1").module("WS")
            .callbackUrl("https://djb.example/success").build();

    @Test
    void thePayerIsSentToTheBankWithTheAmountAndReturnAddress() {
        URI address = gateway.generateRedirectURI(txn);

        MultiValueMap<String, String> sent = UriComponentsBuilder.fromUri(address).build().getQueryParams();
        assertEquals("bank.example", address.getHost());
        assertEquals("T1", sent.getFirst("orderId"));
        assertEquals("100", sent.getFirst("amount"));
        assertEquals(64, sent.getFirst("checksum").length());
        assertEquals(true, sent.getFirst("returnUrl").startsWith("https://djb.example/pg-service/transaction/v1/_redirect"));
    }

    @Test
    void theStatusComesFromTheBank() {
        assertEquals(TxnStatusEnum.SUCCESS, statusFor("SUCCESS").getTxnStatus());
        assertEquals(TxnStatusEnum.PENDING, statusFor("PENDING").getTxnStatus());
        assertEquals(TxnStatusEnum.FAILURE, statusFor("FAILURE").getTxnStatus());
        assertEquals(TxnStatusEnum.FAILURE, statusFor("ANYTHING").getTxnStatus());
    }

    @Test
    void theAmountIsTheOneTheBankReports() {
        assertEquals("55.00", statusFor("SUCCESS").getTxnAmount());
    }

    @Test
    void aBankErrorIsNotAPaymentResult() {
        bank.expect(requestTo(STATUS_URL)).andRespond(withServerError());

        assertEquals("NPCI_STATUS_FETCH_FAILED", assertThrows(CustomException.class,
                () -> gateway.fetchStatus(txn, Collections.emptyMap())).getCode());
    }

    private Transaction statusFor(String answer) {
        bank.reset();
        bank.expect(requestTo(STATUS_URL)).andExpect(method(HttpMethod.POST)).andExpect(jsonPath("$.orderId").value("T1"))
                .andRespond(withSuccess("{\"status\":\"" + answer + "\",\"amount\":\"55\",\"txnId\":\"N1\"}",
                        MediaType.APPLICATION_JSON));
        return gateway.fetchStatus(txn, Collections.emptyMap());
    }
}
