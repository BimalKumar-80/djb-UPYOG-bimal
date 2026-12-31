package org.egov.pg.service;

import static org.egov.pg.service.PaymentFlowFixture.TXN_ID;
import static org.egov.pg.service.PaymentFlowFixture.payment;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.Collections;

import org.egov.pg.models.Transaction.TxnStatusEnum;
import org.egov.pg.service.gateways.npci.NpciGateway;
import org.egov.pg.web.controllers.NpciMockPaymentController;
import org.egov.tracer.model.CustomException;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.mock.env.MockEnvironment;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.web.client.RestTemplate;

import com.fasterxml.jackson.databind.ObjectMapper;

/** The test payment page used on dev. */
class NpciSandboxFlowTest {

    private static final String SUCCESS_PAGE = "https://djb.example/success?propertyId=1";

    @AfterEach
    void forgetChoices() {
        NpciGateway.MOCK_STATUSES.clear();
    }

    @Test
    void choosingSuccessGivesAReceipt() {
        PaymentFlowFixture flow = pendingPayment(true);

        ResponseEntity<?> answer = choose("SUCCESS");

        assertEquals(HttpStatus.FOUND, answer.getStatusCode());
        assertEquals(SUCCESS_PAGE + "&eg_pg_txnid=" + TXN_ID, answer.getHeaders().getLocation().toString());
        assertEquals(TxnStatusEnum.SUCCESS, flow.openSuccessPage().getTxnStatus());
        assertEquals(1, flow.receiptsRequested().size());
    }

    @Test
    void choosingFailureGivesNoReceipt() {
        PaymentFlowFixture flow = pendingPayment(true);
        choose("FAILURE");

        assertEquals(TxnStatusEnum.FAILURE, flow.openSuccessPage().getTxnStatus());
        assertTrue(flow.receiptsRequested().isEmpty());
    }

    @Test
    void leavingThePageGivesNoReceipt() {
        PaymentFlowFixture flow = pendingPayment(true);

        assertEquals(TxnStatusEnum.FAILURE, flow.openSuccessPage().getTxnStatus());
        assertTrue(flow.receiptsRequested().isEmpty());
    }

    @Test
    void anUnfinishedPaymentDoesNotBlockANewOne() {
        PaymentFlowFixture flow = pendingPayment(true);

        assertEquals(TxnStatusEnum.PENDING, flow.start(payment("NPCI", "bill-1", "100")).getTxnStatus());
        assertEquals(Collections.singletonList(TxnStatusEnum.FAILURE), flow.saved("update"));
    }

    @Test
    void withTheSandboxOffAChoiceOnThePageIsIgnored() {
        PaymentFlowFixture flow = pendingPayment(false);
        choose("SUCCESS");

        assertThrows(CustomException.class, flow::openSuccessPage);
        assertTrue(flow.receiptsRequested().isEmpty());
        assertTrue(flow.saved("update").isEmpty());
    }

    @Test
    void thePageShowsThePayment() {
        ResponseEntity<?> page = open(null);

        assertEquals("text/html", page.getHeaders().getContentType().toString());
        assertTrue(page.getBody().toString().contains(TXN_ID));
        assertTrue(page.getBody().toString().contains("100.00"));
    }

    private PaymentFlowFixture pendingPayment(boolean sandbox) {
        MockEnvironment settings = new MockEnvironment().withProperty("npci.active", "true")
                .withProperty("npci.sandbox", String.valueOf(sandbox))
                .withProperty("npci.redirect.url", "https://djb.example/pg-service/transaction/v1/_redirect");
        PaymentFlowFixture flow = new PaymentFlowFixture(sandbox,
                new NpciGateway(new RestTemplate(), settings, new ObjectMapper()));
        flow.store(payment("NPCI", "bill-1", "100"), TxnStatusEnum.PENDING);
        return flow;
    }

    private ResponseEntity<?> choose(String status) {
        return open(status);
    }

    private ResponseEntity<?> open(String status) {
        return (ResponseEntity<?>) new NpciMockPaymentController().handleMockPaymentOrSubmit(
                TXN_ID, "100.00", SUCCESS_PAGE, status, null, new MockHttpServletRequest());
    }
}
