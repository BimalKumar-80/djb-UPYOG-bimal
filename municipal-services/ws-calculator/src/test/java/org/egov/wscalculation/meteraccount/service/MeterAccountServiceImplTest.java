package org.egov.wscalculation.meteraccount.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Collections;
import java.util.Arrays;

import org.egov.common.contract.request.RequestInfo;
import org.egov.common.contract.request.User;
import org.egov.wscalculation.meteraccount.model.MeterAccount;
import org.egov.wscalculation.meteraccount.repository.MeterAccountDao;
import org.egov.wscalculation.meteraccount.web.model.MeterAccountSearchRequest;
import org.egov.wscalculation.web.models.AuditDetails;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class MeterAccountServiceImplTest {

    @Mock
    private MeterAccountDao dao;

    private MeterAccountServiceImpl service;

    @BeforeEach
    void setUp() {
        service = new MeterAccountServiceImpl(dao);
    }

    @Test
    void createNormalizesCategoryGeneratesIdAndAudit() {
        MeterAccount account = account("dl.djb", "0003351000", "CAT I");
        when(dao.findByTenantAndConnectionNo("dl.djb", "0003351000")).thenReturn(null);
        when(dao.create(any(MeterAccount.class))).thenReturn(1);

        MeterAccount created = service.create(account, requestInfo("operator-1"));

        assertNotNull(created.getId());
        assertEquals("CAT_I", created.getCategoryCode());
        assertEquals("ACTIVE", created.getAccountStatus());
        assertEquals("0003351000", created.getConnectionNo());
        assertEquals("operator-1", created.getAuditDetails().getCreatedBy());
        assertNotNull(created.getAuditDetails().getCreatedTime());
        assertEquals(created.getAuditDetails().getCreatedTime(), created.getAuditDetails().getLastModifiedTime());
        verify(dao).create(eq(created));
    }

    @Test
    void createAcceptsCatIiAndExplicitInactiveStatus() {
        MeterAccount account = account("dl.djb", "ACCT-2", "cat-ii");
        account.setAccountStatus("inactive");
        when(dao.findByTenantAndConnectionNo("dl.djb", "ACCT-2")).thenReturn(null);
        when(dao.create(any(MeterAccount.class))).thenReturn(1);

        MeterAccount created = service.create(account, requestInfo("operator-1"));

        assertEquals("CAT_II", created.getCategoryCode());
        assertEquals("INACTIVE", created.getAccountStatus());
    }

    @Test
    void createRequiresExplicitAccountStatus() {
        MeterAccount account = account("dl.djb", "ACCT-NO-STATUS", "CAT_I");
        account.setAccountStatus(null);

        assertThrows(IllegalArgumentException.class, () -> service.create(account, requestInfo("operator-1")));
        verify(dao, never()).findByTenantAndConnectionNo(any(String.class), any(String.class));
        verify(dao, never()).create(any(MeterAccount.class));
    }

    @Test
    void createRejectsTenantMismatchWithRequestInfoUser() {
        MeterAccount account = account("dl.djb", "ACCT-TENANT-MISMATCH", "CAT_I");
        RequestInfo requestInfo = requestInfo("operator-1");
        requestInfo.getUserInfo().setTenantId("dl.other");

        assertThrows(IllegalArgumentException.class, () -> service.create(account, requestInfo));
        verify(dao, never()).findByTenantAndConnectionNo(any(String.class), any(String.class));
        verify(dao, never()).create(any(MeterAccount.class));
    }

    @Test
    void createAllowsInactiveAccountWithoutMeterNumber() {
        MeterAccount account = account("dl.djb", "ACCT-INACTIVE", "CAT_I");
        account.setMeterNumber("NA");
        account.setAccountStatus("INACTIVE");
        when(dao.findByTenantAndConnectionNo("dl.djb", "ACCT-INACTIVE")).thenReturn(null);
        when(dao.create(any(MeterAccount.class))).thenReturn(1);

        MeterAccount created = service.create(account, requestInfo("operator-1"));

        assertEquals("INACTIVE", created.getAccountStatus());
        assertNull(created.getMeterNumber());
    }


    @Test
    void createPreservesOptionalOldConnectionNumber() {
        MeterAccount account = account("dl.djb", "NEW-ACCT-OLD", "CAT_I");
        account.setOldConnectionNo("LEGACY-ACCT-OLD");
        when(dao.create(any(MeterAccount.class))).thenReturn(1);

        MeterAccount created = service.create(account, requestInfo("operator-1"));

        assertEquals("LEGACY-ACCT-OLD", created.getOldConnectionNo());
        verify(dao).create(eq(created));
    }

    @Test
    void createRejectsActiveAccountWithoutMeterNumber() {
        MeterAccount account = account("dl.djb", "ACCT-NO-METER", "CAT_I");
        account.setMeterNumber("NA");

        assertThrows(IllegalArgumentException.class, () -> service.create(account, requestInfo("operator-1")));
        verify(dao, never()).findByTenantAndConnectionNo(any(String.class), any(String.class));
        verify(dao, never()).create(any(MeterAccount.class));
    }

    @Test
    void createRejectsDuplicateTenantAndConnection() {
        MeterAccount account = account("dl.djb", "ACCT-3", "CAT_I");
        when(dao.findByTenantAndConnectionNo("dl.djb", "ACCT-3")).thenReturn(account);

        assertThrows(IllegalStateException.class, () -> service.create(account, requestInfo("operator-1")));
        verify(dao, never()).create(any(MeterAccount.class));
    }

    @Test
    void createRejectsUnsupportedCategory() {
        MeterAccount account = account("dl.djb", "ACCT-4", "CAT_III");

        assertThrows(IllegalArgumentException.class, () -> service.create(account, requestInfo("operator-1")));
        verify(dao, never()).findByTenantAndConnectionNo(any(String.class), any(String.class));
        verify(dao, never()).create(any(MeterAccount.class));
    }

    @Test
    void createRejectsMissingConnectionNumber() {
        MeterAccount account = account("dl.djb", "  ", "CAT_I");

        assertThrows(IllegalArgumentException.class, () -> service.create(account, requestInfo("operator-1")));
        verify(dao, never()).create(any(MeterAccount.class));
    }

    @Test
    void createRejectsNegativeEpochDates() {
        MeterAccount account = account("dl.djb", "ACCT-5", "CAT_I");
        account.setAccountActivationDate(-1L);

        assertThrows(IllegalArgumentException.class, () -> service.create(account, requestInfo("operator-1")));
        verify(dao, never()).create(any(MeterAccount.class));
    }

    @Test
    void registerCreatesAccountAndReturnsIt() {
        MeterAccount account = account("dl.djb", "REG-1", "CAT_I");
        when(dao.registerIfAbsent(any(MeterAccount.class))).thenReturn(1);

        MeterAccount registered = service.register(account, requestInfo("activation-user"));

        assertNotNull(registered.getId());
        assertEquals("CAT_I", registered.getCategoryCode());
        assertEquals("ACTIVE", registered.getAccountStatus());
        verify(dao).registerIfAbsent(eq(registered));
    }

    @Test
    void registerIsIdempotentAndReturnsExistingAccountWithoutOverwritingIt() {
        MeterAccount incoming = account("dl.djb", "REG-2", "CAT_I");
        MeterAccount existing = account("dl.djb", "REG-2", "CAT_II");
        existing.setId("existing-id");
        when(dao.registerIfAbsent(any(MeterAccount.class))).thenReturn(0);
        when(dao.findByTenantAndConnectionNo("dl.djb", "REG-2")).thenReturn(existing);

        MeterAccount registered = service.register(incoming, requestInfo("activation-user"));

        assertEquals("existing-id", registered.getId());
        assertEquals("CAT_II", registered.getCategoryCode());
        verify(dao).registerIfAbsent(any(MeterAccount.class));
        verify(dao).findByTenantAndConnectionNo("dl.djb", "REG-2");
    }

    @Test
    void bulkRegisterCreatesNewAndReportsExistingAccounts() {
        MeterAccount first = account("dl.djb", "BULK-1", "CAT_I");
        MeterAccount second = account("dl.djb", "BULK-2", "CAT_II");
        MeterAccount existing = account("dl.djb", "BULK-2", "CAT_II");
        existing.setId("existing-bulk-id");
        when(dao.registerIfAbsent(any(MeterAccount.class))).thenReturn(1, 0);
        when(dao.findByTenantAndConnectionNo("dl.djb", "BULK-2")).thenReturn(existing);

        MeterAccountBulkRegistrationSummary result = service.bulkRegister(Arrays.asList(first, second),
                requestInfo("migration-user"));

        assertEquals(2, result.getResults().size());
        assertEquals(1, result.getCreatedCount());
        assertEquals(1, result.getExistingCount());
        assertEquals("CREATED", result.getResults().get(0).getStatus());
        assertEquals("ALREADY_EXISTS", result.getResults().get(1).getStatus());
    }

    @Test
    void bulkRegisterRejectsDuplicateConnectionInsideBatchBeforeInsert() {
        MeterAccount first = account("dl.djb", "BULK-DUP", "CAT_I");
        MeterAccount second = account("dl.djb", "BULK-DUP", "CAT_I");

        assertThrows(IllegalArgumentException.class,
                () -> service.bulkRegister(Arrays.asList(first, second), requestInfo("migration-user")));
        verify(dao, never()).registerIfAbsent(any(MeterAccount.class));
    }

    @Test
    void updateChangesOnlySuppliedFieldsAndPreservesCreatedAudit() {
        MeterAccount existing = account("dl.djb", "ACCT-6", "CAT_I");
        existing.setId("existing-id");
        existing.setConsumerName("Existing Name");
        existing.setMobileNumber("9876543210");
        existing.setAuditDetails(AuditDetails.builder().createdBy("creator").createdTime(100L)
                .lastModifiedBy("old-user").lastModifiedTime(200L).build());

        MeterAccount update = new MeterAccount();
        update.setTenantId("dl.djb");
        update.setConnectionNo("ACCT-6");
        update.setCategoryCode("CAT-II");
        update.setOldConnectionNo("LEGACY-006");
        update.setMobileNumber(""); // Explicit blank clears an optional string.
        when(dao.findByTenantAndConnectionNo("dl.djb", "ACCT-6")).thenReturn(existing);
        when(dao.update(any(MeterAccount.class), any())).thenReturn(1);

        MeterAccount result = service.update(update, requestInfo("modifier"));

        assertEquals("existing-id", result.getId());
        assertEquals("Existing Name", result.getConsumerName());
        assertNull(result.getMobileNumber());
        assertEquals("CAT_II", result.getCategoryCode());
        assertEquals("LEGACY-006", result.getOldConnectionNo());
        assertEquals("creator", result.getAuditDetails().getCreatedBy());
        assertEquals(Long.valueOf(100L), result.getAuditDetails().getCreatedTime());
        assertEquals("modifier", result.getAuditDetails().getLastModifiedBy());
        verify(dao).update(eq(result), eq(Long.valueOf(200L)));
    }

    @Test
    void updateRejectsStaleConcurrentModification() {
        MeterAccount existing = account("dl.djb", "ACCT-STALE", "CAT_I");
        existing.setId("existing-id");
        existing.setAuditDetails(AuditDetails.builder().createdBy("creator").createdTime(100L)
                .lastModifiedBy("old-user").lastModifiedTime(200L).build());
        MeterAccount update = new MeterAccount();
        update.setTenantId("dl.djb");
        update.setConnectionNo("ACCT-STALE");
        update.setAccountStatus("INACTIVE");
        when(dao.findByTenantAndConnectionNo("dl.djb", "ACCT-STALE")).thenReturn(existing);
        when(dao.update(any(MeterAccount.class), any())).thenReturn(0);

        assertThrows(IllegalStateException.class, () -> service.update(update, requestInfo("modifier")));
        verify(dao).update(any(MeterAccount.class), eq(Long.valueOf(200L)));
    }

    @Test
    void updateRejectsTenantMismatchBeforeLoadingAccount() {
        MeterAccount update = account("dl.djb", "ACCT-UPDATE-MISMATCH", "CAT_I");
        RequestInfo requestInfo = requestInfo("modifier");
        requestInfo.getUserInfo().setTenantId("dl.other");

        assertThrows(IllegalArgumentException.class, () -> service.update(update, requestInfo));
        verify(dao, never()).findByTenantAndConnectionNo(any(String.class), any(String.class));
        verify(dao, never()).update(any(MeterAccount.class), any());
    }

    @Test
    void updateReturnsNotFoundWhenAccountDoesNotExist() {
        MeterAccount update = account("dl.djb", "missing", "CAT_I");
        when(dao.findByTenantAndConnectionNo("dl.djb", "missing")).thenReturn(null);

        assertThrows(IllegalArgumentException.class, () -> service.update(update, requestInfo("modifier")));
        verify(dao, never()).update(any(MeterAccount.class), any());
    }

    @Test
    void searchRequiresTenantAndUsesSafeDefaultPagination() {
        MeterAccountSearchRequest request = new MeterAccountSearchRequest();
        request.setRequestInfo(requestInfo("operator-1"));
        request.setTenantId("dl.djb");
        when(dao.search(eq(request), eq(50), eq(0))).thenReturn(Collections.<MeterAccount>emptyList());
        when(dao.count(eq(request))).thenReturn(0L);

        MeterAccountSearchResult result = service.search(request);

        assertEquals(0, result.getOffset());
        assertEquals(50, result.getLimit());
        assertEquals(0L, result.getTotalCount());
        assertEquals(0, result.getMeterAccounts().size());
    }

    @Test
    void searchRejectsTenantMismatchWithRequestInfoUser() {
        MeterAccountSearchRequest request = new MeterAccountSearchRequest();
        request.setTenantId("dl.other");
        request.setRequestInfo(requestInfo("operator-1"));

        assertThrows(IllegalArgumentException.class, () -> service.search(request));
        verify(dao, never()).search(any(MeterAccountSearchRequest.class), anyInt(), anyInt());
        verify(dao, never()).count(any(MeterAccountSearchRequest.class));
    }

    @Test
    void searchRejectsExcessivePageSize() {
        MeterAccountSearchRequest request = new MeterAccountSearchRequest();
        request.setRequestInfo(requestInfo("operator-1"));
        request.setTenantId("dl.djb");
        request.setLimit(201);

        assertThrows(IllegalArgumentException.class, () -> service.search(request));
        verify(dao, never()).search(any(MeterAccountSearchRequest.class), anyInt(), anyInt());
    }

    @Test
    void getByTenantAndConnectionNoUsesTenantScopedDaoLookup() {
        MeterAccount expected = account("dl.djb", "ACCT-LOOKUP", "CAT_I");
        when(dao.findByTenantAndConnectionNo("dl.djb", "ACCT-LOOKUP")).thenReturn(expected);

        MeterAccount actual = service.getByTenantAndConnectionNo(" dl.djb ", " ACCT-LOOKUP ",
                requestInfo("meter-reader"));

        assertEquals(expected, actual);
        verify(dao).findByTenantAndConnectionNo("dl.djb", "ACCT-LOOKUP");
    }

    @Test
    void getByTenantAndConnectionNoRejectsTenantMismatchBeforeDaoLookup() {
        RequestInfo requestInfo = requestInfo("meter-reader");
        requestInfo.getUserInfo().setTenantId("dl.other");

        assertThrows(IllegalArgumentException.class,
                () -> service.getByTenantAndConnectionNo("dl.djb", "ACCT-LOOKUP", requestInfo));
        verify(dao, never()).findByTenantAndConnectionNo(any(), any());
    }

    private MeterAccount account(String tenantId, String connectionNo, String categoryCode) {
        return MeterAccount.builder().tenantId(tenantId).connectionNo(connectionNo)
                .categoryCode(categoryCode).accountStatus("ACTIVE").meterNumber("MTR-001")
                .consumerName("Consumer").build();
    }

    private RequestInfo requestInfo(String uuid) {
        RequestInfo requestInfo = new RequestInfo();
        User user = new User();
        user.setUuid(uuid);
        user.setTenantId("dl.djb");
        requestInfo.setUserInfo(user);
        return requestInfo;
    }
}
