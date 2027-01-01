package org.egov.pg.service.gateways.nttdata;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.net.InetSocketAddress;
import java.net.URI;
import java.util.Collections;

import org.egov.pg.models.Transaction;
import org.egov.pg.models.Transaction.TxnStatusEnum;
import org.egov.pg.web.models.User;
import org.egov.tracer.model.CustomException;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.env.MockEnvironment;
import org.springframework.web.client.RestTemplate;

import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sun.net.httpserver.HttpServer;

/** The NTTDATA gateway against a small stand-in for the bank's server, with keys that are not the default ones. */
class NttdataGatewayTest {

    private static final String REQUEST_KEY = "request-key";
    private static final String RESPONSE_KEY = "response-key";

    private final ObjectMapper mapper = new ObjectMapper().disable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES);
    private final Transaction txn = Transaction.builder().txnId("T1").txnAmount("100.00").consumerCode("WS-1")
            .callbackUrl("https://djb.example/success")
            .user(User.builder().emailId("a@djb.example").mobileNumber("9000000000").build()).build();
    private HttpServer bank;
    private String received;
    private String answer;

    @BeforeEach
    void startBank() throws Exception {
        bank = HttpServer.create(new InetSocketAddress("localhost", 0), 0);
        bank.createContext("/", exchange -> {
            received = exchange.getRequestURI().getQuery();
            byte[] body = answer.getBytes();
            exchange.sendResponseHeaders(200, body.length);
            exchange.getResponseBody().write(body);
            exchange.close();
        });
        bank.start();
    }

    @AfterEach
    void stopBank() {
        bank.stop(0);
    }

    @Test
    void theStatusRequestUsesTheKeysFromTheSettings() throws Exception {
        answer = "encData=" + AtomEncryption.encrypt("{\"payInstruments\":[{\"payDetails\":{\"totalAmount\":100.00},"
                + "\"payModeSpecificData\":{\"bankDetails\":{\"bankTxnId\":\"B1\"}},"
                + "\"responseDetails\":{\"statusCode\":\"OTS0000\",\"message\":\"SUCCESS\"}}]}", RESPONSE_KEY) + "&merchId=77";

        Transaction status = gateway().fetchStatus(txn, Collections.emptyMap());

        assertEquals(TxnStatusEnum.SUCCESS, status.getTxnStatus());
        assertEquals("B1", status.getGatewayTxnId());
        JsonNode sent = sent();
        assertEquals("merchant-password", sent.at("/payInstrument/merchDetails/password").asText());
        assertEquals(AtomSignature.generateSignature("hash-key", "77merchant-passwordT1100.00INRTXNVERIFICATION"),
                sent.at("/payInstrument/payDetails/signature").asText());
    }

    @Test
    void thePaymentPageGetsTheBanksToken() throws Exception {
        answer = "merchId=77&encData=" + AtomEncryption.encrypt("{\"atomTokenId\":\"900\"}", RESPONSE_KEY);

        URI page = gateway().generateRedirectURI(txn);

        assertTrue(page.toString().startsWith("https://bank.example/checkout.js?atomTokenId=900&merchId=77&"));
        assertEquals("merchant-password", sent().at("/payInstrument/merchDetails/password").asText());
    }

    @Test
    void anAnswerThatIsNotSuccessIsNotAPayment() {
        answer = "encData=" + AtomEncryption.encrypt("{\"payInstruments\":[]}", RESPONSE_KEY) + "&merchId=77";

        assertThrows(CustomException.class, () -> gateway().fetchStatus(txn, Collections.emptyMap()));
    }

    private JsonNode sent() throws Exception {
        assertTrue(received.startsWith("merchId=77&encData="));
        return mapper.readTree(AtomEncryption.decrypt(received.split("encData=")[1], REQUEST_KEY));
    }

    private NttdataGateway gateway() {
        String server = "http://localhost:" + bank.getAddress().getPort() + "/?";
        return new NttdataGateway(new RestTemplate(), mapper, new MockEnvironment()
                .withProperty("nttdata.active", "true").withProperty("nttdata.merchant.id", "77")
                .withProperty("nttdata.merchant.password", "merchant-password")
                .withProperty("nttdata.merchant.hash.key", "hash-key")
                .withProperty("nttdata.merchant.request.key", REQUEST_KEY)
                .withProperty("nttdata.merchant.response.key", RESPONSE_KEY)
                .withProperty("nttdata.merchant.checkout.host", "https://bank.example/checkout.js")
                .withProperty("nttdata.gateway.url.atom", server).withProperty("nttdata.gateway.url.status", server)
                .withProperty("nttdata.redirect.url", "https://djb.example/return")
                .withProperty("nttdata.original.return.url.key", "originalreturnurl"));
    }
}
