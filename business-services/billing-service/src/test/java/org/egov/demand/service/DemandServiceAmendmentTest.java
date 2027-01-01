package org.egov.demand.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;

import org.egov.common.contract.request.RequestInfo;
import org.egov.demand.amendment.model.Amendment;
import org.egov.demand.amendment.model.AmendmentUpdate;
import org.egov.demand.amendment.model.enums.AmendmentReason;
import org.egov.demand.amendment.model.enums.AmendmentStatus;
import org.egov.demand.model.AuditDetails;
import org.egov.demand.model.Demand;
import org.egov.demand.model.DemandDetail;
import org.egov.demand.repository.AmendmentRepository;
import org.egov.demand.repository.BillRepositoryV2;
import org.egov.demand.repository.DemandRepository;
import org.egov.demand.util.Util;
import org.egov.demand.web.contract.DemandRequest;
import org.egov.demand.web.contract.factory.ResponseFactory;
import org.egov.demand.web.validator.DemandValidatorV1;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import com.jayway.jsonpath.DocumentContext;

/**
 * An amendment that is approved before the connection has a demand is used by the next demand that is created.
 */
@ExtendWith(MockitoExtension.class)
class DemandServiceAmendmentTest {

    private static final AuditDetails AUDIT = AuditDetails.builder().createdBy("user").createdTime(5L)
            .lastModifiedBy("user").lastModifiedTime(5L).build();

    @Mock
    private DemandRepository demandRepository;
    @Mock
    private AmendmentRepository amendmentRepository;
    @Mock
    private BillRepositoryV2 billRepoV2;
    @Mock
    private DemandValidatorV1 demandValidatorV1;
    @Mock
    private ResponseFactory responseInfoFactory;
    @Mock
    private Util util;

    @InjectMocks
    private DemandService demandService;

    @BeforeEach
    void setUp() {
        when(util.getMDMSData(any(), anyString())).thenReturn(mock(DocumentContext.class));
        when(util.getAuditDetail(any())).thenReturn(AUDIT);
        when(util.getIsAdvanceAllowed(anyString(), any())).thenReturn(false);
    }

    @Test
    void amendmentIsMarkedAsUsedWithAllItsValues() {
        Amendment amendment = amendment("WS", "C-1", "60");
        Demand demand = demand("WS", "C-1", 1L, "300");

        create(Collections.singletonList(amendment), demand);

        AmendmentUpdate update = savedUpdates().get(0);
        assertEquals(AmendmentStatus.CONSUMED, update.getStatus());
        assertEquals(amendment.getAmendmentId(), update.getAmendmentId());
        assertEquals("dl.djb", update.getTenantId());
        assertEquals(AmendmentReason.COURT_CASE_SETTLEMENT, update.getAmendmentReason());
        assertEquals("R-1", update.getReasonDocumentNumber());
        assertEquals(Long.valueOf(10), update.getEffectiveFrom());
        assertEquals(Long.valueOf(20), update.getEffectiveTill());
        assertEquals(demand.getId(), update.getAmendedDemandId());
    }

    @Test
    void amendmentAmountIsSavedAsPartOfTheDemand() {
        Demand demand = demand("WS", "C-1", 1L, "300");

        create(Collections.singletonList(amendment("WS", "C-1", "-60")), demand);

        assertEquals(2, demand.getDemandDetails().size());
        DemandDetail added = demand.getDemandDetails().get(1);
        assertEquals(new BigDecimal("-60"), added.getTaxAmount());
        assertEquals(BigDecimal.ZERO, added.getCollectionAmount());
        assertEquals(demand.getId(), added.getDemandId());
        assertEquals("dl.djb", added.getTenantId());
        assertEquals(AUDIT, added.getAuditDetails());
    }

    @Test
    void amendmentOfAnotherBusinessServiceIsNotUsed() {
        Demand demand = demand("SW", "C-1", 1L, "300");

        create(Collections.singletonList(amendment("WS", "C-1", "60")), demand);

        assertEquals(1, demand.getDemandDetails().size());
        verify(amendmentRepository, never()).updateAmendment(any());
    }

    @Test
    void amendmentIsUsedOnceByTheLatestPeriod() {
        Demand older = demand("WS", "C-1", 1L, "300");
        Demand latest = demand("WS", "C-1", 3L, "300");
        Demand middle = demand("WS", "C-1", 2L, "300");

        create(Collections.singletonList(amendment("WS", "C-1", "60")), older, latest, middle);

        assertEquals(1, older.getDemandDetails().size());
        assertEquals(2, latest.getDemandDetails().size());
        assertEquals(1, middle.getDemandDetails().size());
        assertEquals(1, savedUpdates().size());
    }

    @Test
    void allAmendmentsOfTheConnectionAreUsed() {
        Demand first = demand("WS", "C-1", 1L, "300");
        Demand second = demand("WS", "C-2", 1L, "300");

        create(Arrays.asList(amendment("WS", "C-1", "60"), amendment("WS", "C-1", "-10"), amendment("WS", "C-2", "5")),
                first, second);

        assertEquals(3, first.getDemandDetails().size());
        assertEquals(2, second.getDemandDetails().size());
        assertEquals(3, savedUpdates().size());
    }

    private void create(List<Amendment> amendments, Demand... demands) {
        when(amendmentRepository.getAmendments(any())).thenReturn(amendments);
        demandService.create(DemandRequest.builder().requestInfo(new RequestInfo()).demands(Arrays.asList(demands)).build());
        verify(demandRepository).save(any());
    }

    @SuppressWarnings("unchecked")
    private List<AmendmentUpdate> savedUpdates() {
        ArgumentCaptor<List<AmendmentUpdate>> updates = ArgumentCaptor.forClass(List.class);
        verify(amendmentRepository).updateAmendment(updates.capture());
        return updates.getValue();
    }

    private static Demand demand(String businessService, String consumerCode, Long taxPeriodFrom, String amount) {
        List<DemandDetail> details = new ArrayList<>();
        details.add(DemandDetail.builder().taxHeadMasterCode(businessService + "_CHARGE").taxAmount(new BigDecimal(amount)).build());
        return Demand.builder().tenantId("dl.djb").businessService(businessService).consumerCode(consumerCode)
                .taxPeriodFrom(taxPeriodFrom).taxPeriodTo(9L).demandDetails(details).build();
    }

    private static Amendment amendment(String businessService, String consumerCode, String amount) {
        List<DemandDetail> details = new ArrayList<>();
        details.add(DemandDetail.builder().id("tax" + amount).taxHeadMasterCode(businessService + "_CHARGE")
                .taxAmount(new BigDecimal(amount)).build());
        return Amendment.builder().amendmentId("A" + consumerCode + amount).tenantId("dl.djb")
                .businessService(businessService).consumerCode(consumerCode).status(AmendmentStatus.ACTIVE)
                .amendmentReason(AmendmentReason.COURT_CASE_SETTLEMENT).reasonDocumentNumber("R-1").effectiveFrom(10L)
                .effectiveTill(20L).demandDetails(details).build();
    }
}
