package org.egov.wscalculation.djbmonthlybilling;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoMoreInteractions;
import static org.mockito.Mockito.when;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.math.BigDecimal;
import java.util.Arrays;
import java.util.Collections;

import org.egov.common.contract.request.RequestInfo;
import org.egov.wscalculation.djbmonthlybilling.model.master.DJBMonthlyRebate;
import org.egov.wscalculation.djbmonthlybilling.model.master.DJBMonthlySewerageRule;
import org.egov.wscalculation.djbmonthlybilling.model.master.DJBMonthlyWaterTariff;
import org.egov.wscalculation.djbmonthlybilling.model.master.DJBMonthlyWaterTariffSlab;
import org.egov.wscalculation.djbmonthlybilling.model.master.DJBReadingQualityCode;
import org.egov.wscalculation.djbmonthlybilling.service.DJBMonthlyBillingCalculatorService;
import org.egov.wscalculation.djbmonthlybilling.service.RebateCalculationService;
import org.egov.wscalculation.djbmonthlybilling.service.SewerageCalculationService;
import org.egov.wscalculation.djbmonthlybilling.service.TariffCalculationService;
import org.egov.wscalculation.djbmonthlybilling.service.master.DJBMonthlyBillingMasterProvider;
import org.egov.wscalculation.djbmonthlybilling.web.model.DJBMonthlyBillingCalculatorRequest;
import org.egov.wscalculation.djbmonthlybilling.web.model.DJBMonthlyBillingCalculatorResponse.CalculationDetails;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class DJBMonthlyBillingCalculatorServiceTest {

    @Mock
    private DJBMonthlyBillingMasterProvider masterProvider;

    private DJBMonthlyBillingCalculatorService service;

    @BeforeEach
    void setUp() {
        service = new DJBMonthlyBillingCalculatorService(masterProvider,
                new TariffCalculationService(), new SewerageCalculationService(), new RebateCalculationService());
    }

    @Test
    void shouldCalculateDjbDomesticOuccReferenceWithoutPersisting() {
        mockMasters(Collections.<DJBMonthlyRebate>emptyList());

        DJBMonthlyBillingCalculatorRequest request = request("I", "2026-06-08", "2026-08-28", "0", "114");
        // A legacy caller that omits the new field must retain the previous OK/ACTUAL behavior.
        request.setReadingQualityCode(null);
        CalculationDetails result = service.calculate(request);

        assertEquals("OK", result.getReading().getReadingQualityCode());
        assertEquals(81L, result.getBillingPeriod().getBillingDays());
        assertEquals(new BigDecimal("114.000"), result.getReading().getConsumption());
        assertEquals(new BigDecimal("42.222222"), result.getBillingPeriod().getMonthlyConsumption());
        assertEquals(new BigDecimal("2445.99"), result.getCharges().getWater().getWaterVolumetricCharge());
        assertEquals(new BigDecimal("790.61"), result.getCharges().getWater().getServiceCharge());
        assertEquals(new BigDecimal("1467.59"), result.getCharges().getSewerage().getTotalSewerageCharge());
        assertEquals(new BigDecimal("0.00"), result.getCharges().getTotalRebate());
        assertEquals(new BigDecimal("4704.19"), result.getCharges().getNetAmount());
        assertFalse(result.isPersisted());
        assertEquals("READ_ONLY_SIMULATION", result.getMode());

        verify(masterProvider).findReadingQualityCode(any(RequestInfo.class), eq("dl.djb"), eq("OK"));
        verify(masterProvider).getWaterTariffs(any(RequestInfo.class), eq("dl.djb"));
        verify(masterProvider).getSewerageRules(any(RequestInfo.class), eq("dl.djb"));
        verify(masterProvider).getRebates(any(RequestInfo.class), eq("dl.djb"));
        verifyNoMoreInteractions(masterProvider);
    }

    @Test
    void shouldApplyStandardFreeWaterRebateForDomesticUpToTwentyKlMonthly() {
        mockMasters(Collections.singletonList(freeWaterRule()));

        DJBMonthlyBillingCalculatorRequest request = request("I", "2026-03-01", "2026-05-01", "36", "68");
        CalculationDetails result = service.calculate(request);

        assertEquals(61L, result.getBillingPeriod().getBillingDays());
        assertEquals(new BigDecimal("15.737705"), result.getBillingPeriod().getMonthlyConsumption());
        assertEquals(new BigDecimal("567.52"), result.getCharges().getGrossAmount());
        assertEquals(new BigDecimal("567.52"), result.getCharges().getTotalRebate());
        assertEquals(new BigDecimal("0.00"), result.getCharges().getNetAmount());
        assertEquals("FREE_WATER_20KL", result.getCharges().getRebates().getRebateItems().get(0).getCode());
    }

    @Test
    void shouldMatchCommercialOneKlEightyDayReference() {
        mockMasters(Collections.<DJBMonthlyRebate>emptyList());

        DJBMonthlyBillingCalculatorRequest request = request("II", "2026-06-09", "2026-08-28", "251", "252");
        CalculationDetails result = service.calculate(request);

        assertEquals(80L, result.getBillingPeriod().getBillingDays());
        assertEquals(new BigDecimal("0.375000"), result.getBillingPeriod().getMonthlyConsumption());
        assertEquals(new BigDecimal("17.57"), result.getCharges().getWater().getWaterVolumetricCharge());
        assertEquals(new BigDecimal("0.375"), result.getCharges().getWater().getSlabCharges().get(0).getMonthlyEquivalentUnits());
        assertEquals(new BigDecimal("6.59"), result.getCharges().getWater().getSlabCharges().get(0).getMonthlyEquivalentCharge());
        assertEquals(new BigDecimal("390.43"), result.getCharges().getWater().getServiceCharge());
        assertEquals(new BigDecimal("10.54"), result.getCharges().getSewerage().getTotalSewerageCharge());
        assertEquals(new BigDecimal("418.54"), result.getCharges().getNetAmount());
    }

    @Test
    void shouldCalculateCommercialProgressiveSlabsAndServiceCharge() {
        mockMasters(Collections.<DJBMonthlyRebate>emptyList());

        DJBMonthlyBillingCalculatorRequest request = request("II", "2026-03-01", "2026-04-30", "0", "80");
        CalculationDetails result = service.calculate(request);

        assertEquals(60L, result.getBillingPeriod().getBillingDays());
        assertEquals(new BigDecimal("40.000000"), result.getBillingPeriod().getMonthlyConsumption());
        assertEquals(new BigDecimal("4023.44"), result.getCharges().getWater().getWaterVolumetricCharge());
        assertEquals(new BigDecimal("2049.74"), result.getCharges().getWater().getServiceCharge());
        assertEquals(4, result.getCharges().getWater().getSlabCharges().size());
        assertEquals(new BigDecimal("8487.24"), result.getCharges().getNetAmount());
    }

    @Test
    void shouldRejectAverageRqcUntilHistoricalAverageSimulationIsImplemented() {
        DJBReadingQualityCode mloc = new DJBReadingQualityCode();
        mloc.setCode("MLOC");
        mloc.setBillingTreatment("AVERAGE");
        mloc.setActive(true);
        when(masterProvider.findReadingQualityCode(any(RequestInfo.class), eq("dl.djb"), eq("MLOC")))
                .thenReturn(mloc);

        DJBMonthlyBillingCalculatorRequest request = request("I", "2026-03-01", "2026-04-30", "100", "100");
        request.setReadingQualityCode("MLOC");

        IllegalArgumentException error = assertThrows(IllegalArgumentException.class,
                () -> service.calculate(request));
        assertTrue(error.getMessage().contains("AVERAGE/PROVISIONAL simulation requires historical billing inputs"));
    }

    @Test
    void shouldRejectCurrentReadingLowerThanPreviousReading() {
        DJBMonthlyBillingCalculatorRequest request = request("I", "2026-03-01", "2026-04-01", "100", "99");
        assertThrows(IllegalArgumentException.class, () -> service.calculate(request));
    }

    @Test
    void shouldRejectUnsupportedCategory() {
        DJBMonthlyBillingCalculatorRequest request = request("III", "2026-03-01", "2026-04-01", "10", "11");
        assertThrows(IllegalArgumentException.class, () -> service.calculate(request));
    }

    private void mockMasters(java.util.List<DJBMonthlyRebate> rebates) {
        DJBReadingQualityCode ok = new DJBReadingQualityCode();
        ok.setCode("OK");
        ok.setBillingTreatment("ACTUAL");
        ok.setActive(true);
        when(masterProvider.findReadingQualityCode(any(RequestInfo.class), eq("dl.djb"), eq("OK")))
                .thenReturn(ok);
        when(masterProvider.getWaterTariffs(any(RequestInfo.class), eq("dl.djb")))
                .thenReturn(Arrays.asList(domesticTariff(), commercialTariff()));
        when(masterProvider.getSewerageRules(any(RequestInfo.class), eq("dl.djb")))
                .thenReturn(Collections.singletonList(waterConnectedRule()));
        when(masterProvider.getRebates(any(RequestInfo.class), eq("dl.djb"))).thenReturn(rebates);
    }

    private DJBMonthlyBillingCalculatorRequest request(String category, String from, String to,
            String previous, String current) {
        DJBMonthlyBillingCalculatorRequest request = new DJBMonthlyBillingCalculatorRequest();
        request.setRequestInfo(new RequestInfo());
        request.setTenantId("dl.djb");
        request.setCategoryCode(category);
        request.setReadingQualityCode("OK");
        request.setPreviousReadingDate(from);
        request.setCurrentReadingDate(to);
        request.setPreviousReading(new BigDecimal(previous));
        request.setCurrentReading(new BigDecimal(current));
        return request;
    }

    private DJBMonthlyWaterTariff domesticTariff() {
        return tariff("DOMESTIC", slab("0", "20", "5.27", "146.41"),
                slab("20", "30", "26.36", "219.62"), slab("30", null, "43.93", "292.82"));
    }

    private DJBMonthlyWaterTariff commercialTariff() {
        return tariff("COMMERCIAL", slab("0", "6", "17.57", "146.41"),
                slab("6", "15", "26.35", "292.82"), slab("15", "25", "35.14", "585.64"),
                slab("25", "50", "87.85", "1024.87"), slab("50", "100", "140.56", "1171.28"),
                slab("100", null, "175.69", "1317.69"));
    }

    private DJBMonthlyWaterTariff tariff(String category, DJBMonthlyWaterTariffSlab... slabs) {
        DJBMonthlyWaterTariff tariff = new DJBMonthlyWaterTariff();
        tariff.setId(category);
        tariff.setCategory(category);
        tariff.setConnectionType("METERED");
        tariff.setActive(true);
        tariff.setEffectiveFrom("2018-02-01");
        tariff.setSlabs(Arrays.asList(slabs));
        return tariff;
    }

    private DJBMonthlyWaterTariffSlab slab(String from, String to, String rate, String service) {
        DJBMonthlyWaterTariffSlab slab = new DJBMonthlyWaterTariffSlab();
        slab.setFrom(new BigDecimal(from));
        slab.setTo(to == null ? null : new BigDecimal(to));
        slab.setRatePerKl(new BigDecimal(rate));
        slab.setServiceCharge(new BigDecimal(service));
        return slab;
    }

    private DJBMonthlySewerageRule waterConnectedRule() {
        DJBMonthlySewerageRule rule = new DJBMonthlySewerageRule();
        rule.setCode("WATER_CONNECTED");
        rule.setPercentage(new BigDecimal("60"));
        rule.setActive(true);
        return rule;
    }

    private DJBMonthlyRebate freeWaterRule() {
        DJBMonthlyRebate rule = new DJBMonthlyRebate();
        rule.setCode("FREE_WATER_20KL");
        rule.setName("Free Water Up To 20 KL");
        rule.setRate(new BigDecimal("100"));
        rule.setMaxConsumptionKl(new BigDecimal("20"));
        rule.setEligibleReadingQualityCodes(Collections.singletonList("OK"));
        rule.setEligibleBillingBasis(Collections.singletonList("ACTUAL"));
        rule.setConsumerType("INDIVIDUAL_RESIDENCE");
        rule.setPropertyCategory("CAT_I");
        rule.setBulkApplicable(true);
        rule.setActive(true);
        return rule;
    }
}
