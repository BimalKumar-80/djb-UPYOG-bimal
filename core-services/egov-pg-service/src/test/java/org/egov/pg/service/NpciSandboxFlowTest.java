package org.egov.pg.service;

import static org.egov.pg.service.PaymentFlowFixture.TXN_ID;
import static org.egov.pg.service.PaymentFlowFixture.payment;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.Collections;

import org.egov.pg.config.RedirectSites;
import org.egov.pg.models.Transaction.TxnStatusEnum;
import org.egov.pg.service.gateways.npci.NpciGateway;
import org.egov.pg.web.controllers.NpciMockPaymentController;
import org.egov.tracer.model.CustomException;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.mock.env.MockEnvironment;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

import com.fasterxml.jackson.databind.ObjectMapper;

/** The test payment page used on dev. */
class NpciSandboxFlowTest {

    private static final String SUCCESS_PAGE = "https://djb.example/success?propertyId=1";

    private static final String HOME = "https://djb.example/citizen";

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
        ResponseEntity<?> page = open(TXN_ID, SUCCESS_PAGE, null);

        assertEquals("text/html", page.getHeaders().getContentType().toString());
        assertTrue(page.getBody().toString().contains(TXN_ID));
        assertTrue(page.getBody().toString().contains("100.00"));
    }

    @Test
    void textFromTheAddressCannotBecomePartOfThePage() {
        String text = "\"'></script><b>&";
        String page = open(text, "https://djb.example/" + text, null).getBody().toString();

        assertFalse(page.contains(text));
        assertFalse(page.contains("<b>"));
        assertTrue(page.contains("txnId=%22%27%3E%3C%2Fscript%3E%3Cb%3E%26&status=SUCCESS"));
    }

    @Test
    void theTestPageSendsNobodyToAnUnknownSite() {
        assertEquals(HOME, open(TXN_ID, "https://other.example/", "SUCCESS").getHeaders().getLocation().toString());
    }

    @Test
    void theTestPageExistsOnlyInTestMode() {
        ApplicationContextRunner app = new ApplicationContextRunner().withBean(RedirectSites.class, "", false)
                .withPropertyValues("egov.default.citizen.url=" + HOME).withUserConfiguration(NpciMockPaymentController.class);

        app.withPropertyValues("npci.sandbox=true").run(on ->
                assertEquals(1, on.getBeansOfType(NpciMockPaymentController.class).size()));
        app.withPropertyValues("npci.sandbox=false").run(off ->
                assertTrue(off.getBeansOfType(NpciMockPaymentController.class).isEmpty()));
        app.run(unset -> assertTrue(unset.getBeansOfType(NpciMockPaymentController.class).isEmpty()));
    }

    @Test
    void thePaymentPageAddressHasNoLoginToken() {
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.addHeader("Authorization", "Bearer login-token");
        RequestContextHolder.setRequestAttributes(new ServletRequestAttributes(request));
        try {
            PaymentFlowFixture flow = pendingPayment(true);
            assertEquals("https://djb.example/pg-service/transaction/v1/_redirect?txnId=" + TXN_ID + "&amount=100"
                    + "&callbackUrl=https%3A%2F%2Fdjb.example%2Fdigit-ui%2Fcitizen%2Fpayment%2Fsuccess%2FWS%2F1"
                    + "%3FpropertyId%3D1%26eg_pg_txnid%3D" + TXN_ID,
                    flow.start(payment("NPCI", "bill-1", "100")).getRedirectUrl());
        } finally {
            RequestContextHolder.resetRequestAttributes();
        }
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
        return open(TXN_ID, SUCCESS_PAGE, status);
    }

    private ResponseEntity<?> open(String txnId, String returnUrl, String status) {
        return (ResponseEntity<?>) new NpciMockPaymentController(new RedirectSites("djb.example", true), HOME)
                .handleMockPaymentOrSubmit(txnId, "100.00", returnUrl, status);
    }
}
