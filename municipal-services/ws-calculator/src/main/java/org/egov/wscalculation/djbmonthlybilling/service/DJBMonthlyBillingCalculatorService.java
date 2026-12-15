package org.egov.wscalculation.djbmonthlybilling.service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeParseException;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.stream.Collectors;

import org.egov.wscalculation.djbmonthlybilling.model.enums.BillingBasis;
import org.egov.wscalculation.djbmonthlybilling.model.master.DJBMonthlyRebate;
import org.egov.wscalculation.djbmonthlybilling.model.master.DJBMonthlySewerageRule;
import org.egov.wscalculation.djbmonthlybilling.model.master.DJBMonthlyWaterTariff;
import org.egov.wscalculation.djbmonthlybilling.model.master.DJBReadingQualityCode;
import org.egov.wscalculation.djbmonthlybilling.service.dto.RebateCalculationContext;
import org.egov.wscalculation.djbmonthlybilling.service.dto.RebateCalculationResult;
import org.egov.wscalculation.djbmonthlybilling.service.dto.SewerageCalculationContext;
import org.egov.wscalculation.djbmonthlybilling.service.dto.SewerageCalculationResult;
import org.egov.wscalculation.djbmonthlybilling.service.dto.TariffCalculationResult;
import org.egov.wscalculation.djbmonthlybilling.service.master.DJBMonthlyBillingMasterProvider;
import org.egov.wscalculation.djbmonthlybilling.web.model.DJBMonthlyBillingCalculatorRequest;
import org.egov.wscalculation.djbmonthlybilling.web.model.DJBMonthlyBillingCalculatorResponse.BillingPeriodDetails;
import org.egov.wscalculation.djbmonthlybilling.web.model.DJBMonthlyBillingCalculatorResponse.CalculationDetails;
import org.egov.wscalculation.djbmonthlybilling.web.model.DJBMonthlyBillingCalculatorResponse.ChargeBreakdown;
import org.egov.wscalculation.djbmonthlybilling.web.model.DJBMonthlyBillingCalculatorResponse.ReadingDetails;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

/**
 * Read-only calculator for a standard DJB metered billing scenario.
 * It only reads MDMS tariff/rule masters and invokes pure calculation services.
 * It has no DAO/repository dependency and never creates meter readings, cycles,
 * demands, bills, credits, adjustments or billing snapshots.
 *
 * Simplified assumptions: the property is water-connected
 * and sewer-network-connected; Category-I means an individual, non-bulk
 * domestic residence for free-water eligibility. Optional RWH/employee rebates
 * and borewell/property-usage-based additional sewerage are deliberately not
 * evaluated because the simplified request does not collect those facts.
 */
@Service
public class DJBMonthlyBillingCalculatorService {

    private static final ZoneId DJB_ZONE = ZoneId.of("Asia/Kolkata");
    private static final BigDecimal DAYS_PER_MONTH = BigDecimal.valueOf(30L);
    private static final int MONEY_SCALE = 2;
    private static final int CALCULATION_SCALE = 18;

    private final DJBMonthlyBillingMasterProvider masterProvider;
    private final TariffCalculationService tariffCalculationService;
    private final SewerageCalculationService sewerageCalculationService;
    private final RebateCalculationService rebateCalculationService;

    public DJBMonthlyBillingCalculatorService(DJBMonthlyBillingMasterProvider masterProvider,
            TariffCalculationService tariffCalculationService,
            SewerageCalculationService sewerageCalculationService,
            RebateCalculationService rebateCalculationService) {
        this.masterProvider = masterProvider;
        this.tariffCalculationService = tariffCalculationService;
        this.sewerageCalculationService = sewerageCalculationService;
        this.rebateCalculationService = rebateCalculationService;
    }

    public CalculationDetails calculate(DJBMonthlyBillingCalculatorRequest request) {
        validate(request);

        LocalDate previousDate = parseDate(request.getPreviousReadingDate(), "previousReadingDate");
        LocalDate currentDate = parseDate(request.getCurrentReadingDate(), "currentReadingDate");
        if (!currentDate.isAfter(previousDate)) {
            throw new IllegalArgumentException("currentReadingDate must be after previousReadingDate");
        }

        long billingDays = ChronoUnit.DAYS.between(previousDate, currentDate);
        if (billingDays <= 0L) {
            throw new IllegalArgumentException("Billing period must be at least one day");
        }

        BigDecimal consumption = request.getCurrentReading().subtract(request.getPreviousReading());
        if (consumption.signum() < 0) {
            throw new IllegalArgumentException("currentReading cannot be less than previousReading; meter rollover is not simulated");
        }

        // Preserve old clients: omitted RQC means OK. Always validate a supplied
        // code against the active DJB MDMS master before calculating.
        String readingQualityCode = StringUtils.hasText(request.getReadingQualityCode())
                ? request.getReadingQualityCode().trim().toUpperCase() : "OK";
        DJBReadingQualityCode rqcMaster = masterProvider.findReadingQualityCode(
                request.getRequestInfo(), request.getTenantId(), readingQualityCode);
        String billingTreatment = rqcMaster.getBillingTreatment();
        if (!StringUtils.hasText(billingTreatment)) {
            throw new IllegalArgumentException("DJB ReadingQualityCode " + readingQualityCode
                    + " has no billingTreatment configured in MDMS.");
        }
        if (!"ACTUAL".equalsIgnoreCase(billingTreatment)) {
            throw new IllegalArgumentException("Reading quality code " + readingQualityCode
                    + " is configured for " + billingTreatment
                    + " billing. This read-only calculator currently supports ACTUAL treatment only; "
                    + "AVERAGE/PROVISIONAL simulation requires historical billing inputs and will be added separately.");
        }

        BigDecimal billingPeriodMonths = BigDecimal.valueOf(billingDays)
                .divide(DAYS_PER_MONTH, CALCULATION_SCALE, RoundingMode.HALF_UP);
        long calendarBillingMonths = DJBConsumptionPeriodUtil.calculateBillingMonths(
                toEpochMillis(previousDate), toEpochMillis(currentDate));
        BigDecimal monthlyConsumption = consumption.multiply(DAYS_PER_MONTH)
                .divide(BigDecimal.valueOf(billingDays), CALCULATION_SCALE, RoundingMode.HALF_UP);

        String tariffCategory = resolveTariffCategory(request.getCategoryCode());
        String categoryName = "DOMESTIC".equals(tariffCategory) ? "Domestic" : "Commercial / Non-domestic";
        String normalizedCategoryCode = "DOMESTIC".equals(tariffCategory) ? "I" : "II";

        // MDMS read only: tariff master for the selected DJB category.
        List<DJBMonthlyWaterTariff> tariffs = masterProvider.getWaterTariffs(
                request.getRequestInfo(), request.getTenantId());
        TariffCalculationResult water = tariffCalculationService.calculate(consumption, tariffCategory, tariffs,
                billingPeriodMonths, calendarBillingMonths, toEpochMillis(previousDate), toEpochMillis(currentDate));

        // Standard metered scenario: regular sewerage is 60% of volumetric water charge.
        // Sewer-network connectivity is an explicit calculator assumption, not a user input.
        SewerageCalculationContext sewerContext = SewerageCalculationContext.builder()
                .waterVolumetricCharge(water.getWaterVolumetricCharge())
                .waterConnectionAvailable(true)
                .sewerConnectionAvailable(true)
                .additionalWaterSource(false)
                .consumerCategory(tariffCategory)
                .propertyUsage("DOMESTIC".equals(tariffCategory) ? "RESIDENTIAL" : "COMMERCIAL")
                .billingMonths((int) Math.min(Integer.MAX_VALUE, calendarBillingMonths))
                .billingPeriodMonths(billingPeriodMonths)
                .build();
        List<DJBMonthlySewerageRule> sewerRules = masterProvider.getSewerageRules(
                request.getRequestInfo(), request.getTenantId());
        SewerageCalculationResult sewerage = sewerageCalculationService.calculate(
                sewerContext, sewerRules, Collections.emptyList());

        BigDecimal grossAmount = water.getTotalWaterCharge().add(sewerage.getTotalSewerageCharge())
                .setScale(MONEY_SCALE, RoundingMode.HALF_UP);

        // Only the standard Free Water 20 KL rule is evaluated here. RWH and
        // employee rebates need extra eligibility data and are not simulated.
        List<DJBMonthlyRebate> configuredRebates = masterProvider.getRebates(
                request.getRequestInfo(), request.getTenantId());
        List<DJBMonthlyRebate> freeWaterRules = configuredRebates == null
                ? Collections.<DJBMonthlyRebate>emptyList()
                : configuredRebates.stream()
                        .filter(rule -> rule != null && "FREE_WATER_20KL".equalsIgnoreCase(rule.getCode()))
                        .collect(Collectors.toList());

        boolean domestic = "DOMESTIC".equals(tariffCategory);
        RebateCalculationContext rebateContext = RebateCalculationContext.builder()
                .consumption(consumption)
                .monthlyConsumption(monthlyConsumption)
                .billingBasis(BillingBasis.ACTUAL)
                .readingQualityCode(readingQualityCode)
                .consumerType(domestic ? "INDIVIDUAL_RESIDENCE" : "COMMERCIAL")
                .propertyCategory(domestic ? "CAT_I" : "CAT_II")
                .connectionType(tariffCategory)
                .bulkConnection(false)
                .djbEmployeeEligible(false)
                .totalBillBeforeRebate(grossAmount)
                .freeWaterEligibleAmount(grossAmount)
                .build();
        RebateCalculationResult rebates = rebateCalculationService.calculate(rebateContext, freeWaterRules);

        BigDecimal totalRebate = rebates.getTotalRebate() == null
                ? BigDecimal.ZERO.setScale(MONEY_SCALE) : rebates.getTotalRebate();
        BigDecimal netAmount = grossAmount.subtract(totalRebate).setScale(MONEY_SCALE, RoundingMode.HALF_UP);
        if (netAmount.signum() < 0) {
            throw new IllegalStateException("Free-water rebate exceeds gross bill; verify DJB rebate master configuration.");
        }

        ReadingDetails reading = ReadingDetails.builder()
                .previousReadingDate(previousDate.toString())
                .currentReadingDate(currentDate.toString())
                .previousReading(request.getPreviousReading())
                .currentReading(request.getCurrentReading())
                .consumption(consumption.setScale(3, RoundingMode.HALF_UP))
                .readingQualityCode(readingQualityCode)
                .unit("KL")
                .build();

        BillingPeriodDetails period = BillingPeriodDetails.builder()
                .billingDays(billingDays)
                .billingPeriodMonths(billingPeriodMonths.stripTrailingZeros())
                .calendarBillingMonths(calendarBillingMonths)
                .monthlyConsumption(monthlyConsumption.setScale(6, RoundingMode.HALF_UP))
                .normalizationFormula("actual consumption x 30 / elapsed billing days")
                .build();

        List<String> notes = new ArrayList<String>();
        notes.add("READ_ONLY_SIMULATION: no meter reading, billing cycle, demand, bill, credit or calculation snapshot is created or updated.");
        notes.add("Only MDMS tariff, sewerage and rebate masters are read; no billing persistence repository is called.");
        notes.add("Reading quality code: " + readingQualityCode + " (MDMS billing treatment: " + billingTreatment + ").");
        notes.add("Assumption: standard metered water connection and sewer-network-connected premise; regular sewerage is calculated at the configured percentage of volumetric water charge.");
        notes.add("Category I is treated as an individual, non-bulk domestic residence for the standard 20 KL free-water eligibility check; rebate applies only when the configured MDMS rule conditions are met.");
        notes.add("RWH rebate, DJB employee rebate and borewell/property-usage-based additional sewerage charges are excluded because this simplified API does not collect their eligibility details.");
        notes.add("Billing period factor is elapsed days divided by 30; progressive tariff slabs and monthly service charge use this fractional factor.");

        ChargeBreakdown charges = ChargeBreakdown.builder()
                .water(water)
                .sewerage(sewerage)
                .rebates(rebates)
                .grossAmount(grossAmount)
                .totalRebate(totalRebate)
                .netAmount(netAmount)
                .explanation("Gross amount = progressive water volumetric charge + prorated service charge + regular sewerage; net payable = gross amount - standard eligible free-water rebate.")
                .build();

        return CalculationDetails.builder()
                .mode("READ_ONLY_SIMULATION")
                .persisted(false)
                .tenantId(request.getTenantId())
                .categoryCode(normalizedCategoryCode)
                .categoryName(categoryName)
                .tariffCategory(tariffCategory)
                .readingQualityCode(readingQualityCode)
                .billingBasis(BillingBasis.ACTUAL.toString())
                .reading(reading)
                .billingPeriod(period)
                .charges(charges)
                .notes(notes)
                .build();
    }

    private void validate(DJBMonthlyBillingCalculatorRequest request) {
        if (request == null) throw new IllegalArgumentException("Request body is required");
        if (request.getRequestInfo() == null) throw new IllegalArgumentException("requestInfo is required for MDMS lookup");
        if (!StringUtils.hasText(request.getTenantId())) throw new IllegalArgumentException("tenantId is required");
        if (!StringUtils.hasText(request.getCategoryCode())) throw new IllegalArgumentException("categoryCode is required (I or II)");
        resolveTariffCategory(request.getCategoryCode());
        if (request.getPreviousReading() == null || request.getCurrentReading() == null) {
            throw new IllegalArgumentException("previousReading and currentReading are required");
        }
        if (request.getPreviousReading().signum() < 0 || request.getCurrentReading().signum() < 0) {
            throw new IllegalArgumentException("Meter readings cannot be negative");
        }
        if (!StringUtils.hasText(request.getPreviousReadingDate()) || !StringUtils.hasText(request.getCurrentReadingDate())) {
            throw new IllegalArgumentException("previousReadingDate and currentReadingDate are required in yyyy-MM-dd format");
        }
    }

    private LocalDate parseDate(String value, String field) {
        try {
            return LocalDate.parse(value);
        } catch (DateTimeParseException ex) {
            throw new IllegalArgumentException(field + " must use ISO format yyyy-MM-dd: " + value, ex);
        }
    }

    private Long toEpochMillis(LocalDate date) {
        return date.atStartOfDay(DJB_ZONE).toInstant().toEpochMilli();
    }

    private String resolveTariffCategory(String categoryCode) {
        String value = categoryCode.trim().toUpperCase();
        if ("I".equals(value) || "DOMESTIC".equals(value) || "CAT_I".equals(value)) return "DOMESTIC";
        if ("II".equals(value) || "COMMERCIAL".equals(value) || "NON_DOMESTIC".equals(value) || "CAT_II".equals(value)) return "COMMERCIAL";
        throw new IllegalArgumentException("Unsupported categoryCode '" + categoryCode + "'. Use I (Domestic) or II (Commercial/Non-domestic).");
    }
}
