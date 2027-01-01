package org.egov.pg.service;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.mockingDetails;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;

import org.egov.common.contract.request.RequestInfo;
import org.egov.pg.config.AppProperties;
import org.egov.pg.config.RedirectSites;
import org.egov.pg.models.AuditDetails;
import org.egov.pg.models.BankAccount;
import org.egov.pg.models.CollectionPayment;
import org.egov.pg.models.CollectionPaymentRequest;
import org.egov.pg.models.TaxAndPayment;
import org.egov.pg.models.Transaction;
import org.egov.pg.models.Transaction.TxnStatusEnum;
import org.egov.pg.producer.Producer;
import org.egov.pg.repository.BankAccountRepository;
import org.egov.pg.repository.ServiceCallRepository;
import org.egov.pg.repository.TransactionRepository;
import org.egov.pg.validator.TransactionValidator;
import org.egov.pg.web.models.TransactionCriteria;
import org.egov.pg.web.models.TransactionRequest;
import org.egov.pg.web.models.User;
import org.springframework.test.util.ReflectionTestUtils;

import com.fasterxml.jackson.databind.ObjectMapper;

/**
 * The real payment classes wired together. Only the bank, the database, Kafka and the other services are stand-ins.
 */
class PaymentFlowFixture {

    static final String TXN_ID = "PG_PG_2026_12_31_000001_10";
    static final String CREATE_RECEIPT = "http://collection/create";
    static final String VALIDATE_PAYMENT = "http://collection/validate";

    final ObjectMapper mapper = new ObjectMapper();
    final Producer producer = mock(Producer.class);
    final TransactionRepository transactions = mock(TransactionRepository.class);
    final ServiceCallRepository collection = mock(ServiceCallRepository.class);
    final List<Transaction> stored = new ArrayList<>();
    final TransactionService service;
    final TransactionValidator validator;

    PaymentFlowFixture(boolean npciSandbox, Gateway... gateways) {
        AppProperties props = mock(AppProperties.class);
        when(props.getSaveTxnTopic()).thenReturn("save");
        when(props.getUpdateTxnTopic()).thenReturn("update");
        when(props.getSaveTxnDumpTopic()).thenReturn("save-dump");
        when(props.getUpdateTxnDumpTopic()).thenReturn("update-dump");
        when(props.getPendingMaxAgeHours()).thenReturn(24);
        when(props.getEarlyReconcileJobRunInterval()).thenReturn(15);
        when(props.getCollectionServiceHost()).thenReturn("http://collection/");
        when(props.getPaymentCreatePath()).thenReturn("create");
        when(props.getPaymentValidatePath()).thenReturn("validate");

        when(collection.fetchResult(any(), any())).thenReturn(Optional.of(
                Collections.singletonMap("Payments", Collections.singletonList(Collections.singletonMap("id", "receipt-1")))));
        when(transactions.fetchTransactions(any())).thenAnswer(call -> {
            TransactionCriteria wanted = call.getArgument(0);
            return stored.stream()
                    .filter(txn -> wanted.getTxnId() == null || wanted.getTxnId().equals(txn.getTxnId()))
                    .filter(txn -> wanted.getBillId() == null || wanted.getBillId().equals(txn.getBillId()))
                    .collect(Collectors.toList());
        });

        BankAccount account = new BankAccount();
        account.setAccountNumber("0001");
        BankAccountRepository accounts = mock(BankAccountRepository.class);
        when(accounts.getBankAccountsById(any(), any())).thenReturn(account);
        IdGenService idGen = mock(IdGenService.class);
        when(idGen.generateTxnId(any())).thenReturn(TXN_ID);
        UserService users = mock(UserService.class);
        when(users.createOrSearchUser(any())).thenAnswer(call ->
                ((TransactionRequest) call.getArgument(0)).getTransaction().getUser());

        PaymentsService payments = new PaymentsService();
        ReflectionTestUtils.setField(payments, "repository", collection);
        ReflectionTestUtils.setField(payments, "props", props);
        ReflectionTestUtils.setField(payments, "mapper", mapper);

        GatewayService gatewayService = new GatewayService(Arrays.asList(gateways));
        validator = new TransactionValidator(gatewayService, transactions, payments, props,
                new RedirectSites("djb.example", true));
        ReflectionTestUtils.setField(validator, "npciSandbox", npciSandbox);
        service = new TransactionService(validator, gatewayService, producer, transactions, payments,
                new EnrichmentService(idGen, accounts, mapper, users), props);
        ReflectionTestUtils.setField(service, "npciSandbox", npciSandbox);
    }

    /** A bank that always gives the same answer. */
    static Gateway bank(String name, String txnIdKey, TxnStatusEnum status, String amount) {
        Gateway bank = mock(Gateway.class);
        when(bank.gatewayName()).thenReturn(name);
        when(bank.isActive()).thenReturn(true);
        when(bank.transactionIdKeyInResponse()).thenReturn(txnIdKey);
        when(bank.generateRedirectURI(any())).thenReturn(java.net.URI.create("https://bank.example/pay"));
        when(bank.fetchStatus(any(), any())).thenAnswer(call -> Transaction.builder()
                .txnId(((Transaction) call.getArgument(0)).getTxnId())
                .txnAmount(amount).txnStatus(status).build());
        return bank;
    }

    static Transaction payment(String gateway, String billId, String amount) {
        return Transaction.builder().tenantId("dl.djb").gateway(gateway).billId(billId).txnAmount(amount)
                .consumerCode("WS/1").productInfo("Common Payment")
                .callbackUrl("https://djb.example/digit-ui/citizen/payment/success/WS/1?propertyId=1")
                .taxAndPayments(Collections.singletonList(
                        TaxAndPayment.builder().billId(billId).amountPaid(new BigDecimal(amount)).build()))
                .user(User.builder().uuid("payer").name(" Test Payer ").mobileNumber("9000000000").tenantId("dl").build())
                .build();
    }

    void store(Transaction txn, TxnStatusEnum status) {
        txn.setTxnId(TXN_ID);
        txn.setTxnStatus(status);
        txn.setAdditionalDetails(mapper.createObjectNode());
        txn.setAuditDetails(AuditDetails.builder().createdBy("starter").createdTime(System.currentTimeMillis()).build());
        stored.add(txn);
    }

    static RequestInfo requestBy(String uuid) {
        return requestBy(uuid, "CITIZEN");
    }

    static RequestInfo requestBy(String uuid, String type) {
        return RequestInfo.builder().userInfo(
                org.egov.common.contract.request.User.builder().uuid(uuid).type(type).build()).build();
    }

    Transaction start(Transaction txn) {
        return service.initiateTransaction(new TransactionRequest(requestBy("starter"), txn));
    }

    /** What the success page does when it opens. */
    Transaction openSuccessPage() {
        return update(Collections.singletonMap("eg_pg_txnid", TXN_ID));
    }

    Transaction update(Map<String, String> params) {
        return service.updateTransaction(requestBy("starter"), params).get(0);
    }

    List<CollectionPayment> receiptsRequested() {
        return mockingDetails(collection).getInvocations().stream()
                .filter(call -> CREATE_RECEIPT.equals(call.getArgument(0)))
                .map(call -> ((CollectionPaymentRequest) call.getArgument(1)).getPayment())
                .collect(Collectors.toList());
    }

    /** Status sent to the database through the given topic. */
    List<TxnStatusEnum> saved(String topic) {
        return mockingDetails(producer).getInvocations().stream()
                .filter(call -> topic.equals(call.getArgument(0)))
                .map(call -> ((org.egov.pg.models.TransactionRequest) call.getArgument(1)).getTransaction().getTxnStatus())
                .collect(Collectors.toList());
    }
}
