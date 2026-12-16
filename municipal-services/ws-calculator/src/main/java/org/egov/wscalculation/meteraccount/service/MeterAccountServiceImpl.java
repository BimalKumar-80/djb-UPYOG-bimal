package org.egov.wscalculation.meteraccount.service;

import java.util.List;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.Set;
import java.util.Locale;
import java.util.UUID;

import org.egov.common.contract.request.RequestInfo;
import org.egov.common.contract.request.User;
import org.egov.wscalculation.meteraccount.model.MeterAccount;
import org.egov.wscalculation.meteraccount.model.MeterAccountBillingProfile;
import org.egov.wscalculation.meteraccount.repository.MeterAccountDao;
import org.egov.wscalculation.meteraccount.web.model.MeterAccountSearchRequest;
import org.egov.wscalculation.web.models.AuditDetails;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

@Service
public class MeterAccountServiceImpl implements MeterAccountService {

    private static final int DEFAULT_LIMIT = 50;
    private static final int MAX_LIMIT = 200;

    private final MeterAccountDao meterAccountDao;

    public MeterAccountServiceImpl(MeterAccountDao meterAccountDao) {
        this.meterAccountDao = meterAccountDao;
    }

    @Override
    @Transactional
    public MeterAccount create(MeterAccount incoming, RequestInfo requestInfo) {
        prepareForCreate(incoming, requestInfo);

        if (meterAccountDao.findByTenantAndConnectionNo(incoming.getTenantId(), incoming.getConnectionNo()) != null) {
            throw new IllegalStateException("Meter account already exists for tenantId and connectionNo");
        }

        applyCreateAudit(incoming, requestInfo);
        try {
            int rows = meterAccountDao.create(incoming);
            if (rows != 1) {
                throw new IllegalStateException("Meter account could not be created");
            }
        } catch (DuplicateKeyException exception) {
            throw new IllegalStateException("Meter account already exists for tenantId and connectionNo", exception);
        }
        return incoming;
    }

    /**
     * Idempotent create operation for activation events. Replayed Kafka events return the existing
     * account without overwriting values maintained by migration or meter-reader administration.
     */
    @Override
    @Transactional
    public MeterAccount register(MeterAccount incoming, RequestInfo requestInfo) {
        prepareForCreate(incoming, requestInfo);
        applyCreateAudit(incoming, requestInfo);

        int rows = meterAccountDao.registerIfAbsent(incoming);
        if (rows == 1) {
            return incoming;
        }

        MeterAccount existing = meterAccountDao.findByTenantAndConnectionNo(incoming.getTenantId(),
                incoming.getConnectionNo());
        if (existing == null) {
            throw new IllegalStateException("Meter account registration did not insert or return an existing account");
        }
        return existing;
    }

    /**
     * Registers up to 200 accounts in one transaction. The request is validated fully before the first insert;
     * a database error rolls back the complete batch rather than leaving an undocumented partial import.
     */
    @Override
    @Transactional
    public MeterAccountBulkRegistrationSummary bulkRegister(List<MeterAccount> incomingAccounts, RequestInfo requestInfo) {
        if (incomingAccounts == null || incomingAccounts.isEmpty()) {
            throw new IllegalArgumentException("meterAccounts must contain at least one account");
        }
        if (incomingAccounts.size() > 200) {
            throw new IllegalArgumentException("A maximum of 200 meter accounts can be registered per request");
        }

        Set<String> accountKeys = new HashSet<>();
        for (MeterAccount account : incomingAccounts) {
            prepareForCreate(account, requestInfo);
            String key = account.getTenantId().toLowerCase(Locale.ROOT) + "|"
                    + account.getConnectionNo().toLowerCase(Locale.ROOT);
            if (!accountKeys.add(key)) {
                throw new IllegalArgumentException("Duplicate tenantId and connectionNo found within meterAccounts batch");
            }
        }

        List<MeterAccountRegistrationResult> results = new ArrayList<>();
        int createdCount = 0;
        int existingCount = 0;
        for (MeterAccount account : incomingAccounts) {
            applyCreateAudit(account, requestInfo);
            int rows = meterAccountDao.registerIfAbsent(account);
            if (rows == 1) {
                createdCount++;
                results.add(new MeterAccountRegistrationResult(account, "CREATED"));
            } else {
                MeterAccount existing = meterAccountDao.findByTenantAndConnectionNo(account.getTenantId(),
                        account.getConnectionNo());
                if (existing == null) {
                    throw new IllegalStateException("Unable to read existing meter account after duplicate registration");
                }
                existingCount++;
                results.add(new MeterAccountRegistrationResult(existing, "ALREADY_EXISTS"));
            }
        }
        return new MeterAccountBulkRegistrationSummary(results, createdCount, existingCount);
    }

    private void prepareForCreate(MeterAccount incoming, RequestInfo requestInfo) {
        validateIdentity(incoming);
        incoming.setTenantId(incoming.getTenantId().trim());
        incoming.setConnectionNo(incoming.getConnectionNo().trim());
        validateTenantAccess(incoming.getTenantId(), requestInfo);
        incoming.setCategoryCode(normalizeCategory(incoming.getCategoryCode(), true));
        normalizeOptionalFields(incoming);
        incoming.setAccountStatus(normalizeStatus(incoming.getAccountStatus(), true));
        validateActiveMeterAccount(incoming);
        validateDates(incoming);
    }

    private void applyCreateAudit(MeterAccount account, RequestInfo requestInfo) {
        String actor = actorFrom(requestInfo);
        long now = System.currentTimeMillis();
        account.setId(UUID.randomUUID().toString());
        account.setAuditDetails(AuditDetails.builder()
                .createdBy(actor)
                .createdTime(now)
                .lastModifiedBy(actor)
                .lastModifiedTime(now)
                .build());
    }

    @Override
    @Transactional
    public MeterAccount update(MeterAccount incoming, RequestInfo requestInfo) {
        validateIdentity(incoming);
        String tenantId = incoming.getTenantId().trim();
        String connectionNo = incoming.getConnectionNo().trim();
        validateTenantAccess(tenantId, requestInfo);

        MeterAccount existing = meterAccountDao.findByTenantAndConnectionNo(tenantId, connectionNo);
        if (existing == null) {
            throw new IllegalArgumentException("Meter account not found for tenantId and connectionNo");
        }

        // Partial-update semantics: only supplied properties are changed. A blank
        // optional string explicitly clears that property; null leaves it unchanged.
        if (incoming.getConsumerName() != null) {
            existing.setConsumerName(trimToNull(incoming.getConsumerName()));
            validateLength(existing.getConsumerName(), 256, "consumerName");
        }
        if (incoming.getConsumerAddress() != null) {
            existing.setConsumerAddress(trimToNull(incoming.getConsumerAddress()));
            validateLength(existing.getConsumerAddress(), 2048, "consumerAddress");
        }
        if (incoming.getConsumerUuid() != null) {
            existing.setConsumerUuid(trimToNull(incoming.getConsumerUuid()));
            validateLength(existing.getConsumerUuid(), 64, "consumerUuid");
        }
        if (incoming.getConsumerEmail() != null) {
            existing.setConsumerEmail(trimToNull(incoming.getConsumerEmail()));
            validateLength(existing.getConsumerEmail(), 128, "consumerEmail");
        }
        if (incoming.getBillingProfile() != null) {
            validateBillingProfile(incoming.getBillingProfile());
            existing.setBillingProfile(incoming.getBillingProfile());
        }
        if (incoming.getOldConnectionNo() != null) {
            existing.setOldConnectionNo(trimToNull(incoming.getOldConnectionNo()));
            validateLength(existing.getOldConnectionNo(), 64, "oldConnectionNo");
        }
        if (incoming.getCategoryCode() != null) {
            existing.setCategoryCode(normalizeCategory(incoming.getCategoryCode(), true));
        }
        if (incoming.getMobileNumber() != null) {
            existing.setMobileNumber(trimToNull(incoming.getMobileNumber()));
            validateLength(existing.getMobileNumber(), 24, "mobileNumber");
        }
        if (incoming.getMeterNumber() != null) {
            existing.setMeterNumber(normalizeMeterField(incoming.getMeterNumber()));
            validateLength(existing.getMeterNumber(), 128, "meterNumber");
        }
        if (incoming.getMeterModel() != null) {
            existing.setMeterModel(normalizeMeterField(incoming.getMeterModel()));
            validateLength(existing.getMeterModel(), 128, "meterModel");
        }
        if (incoming.getMeterInstallationDate() != null) {
            validateDate(incoming.getMeterInstallationDate(), "meterInstallationDate");
            existing.setMeterInstallationDate(incoming.getMeterInstallationDate());
        }
        if (incoming.getAccountActivationDate() != null) {
            validateDate(incoming.getAccountActivationDate(), "accountActivationDate");
            existing.setAccountActivationDate(incoming.getAccountActivationDate());
        }
        if (incoming.getZoneLocation() != null) {
            existing.setZoneLocation(trimToNull(incoming.getZoneLocation()));
            validateLength(existing.getZoneLocation(), 256, "zoneLocation");
        }
        if (incoming.getMeterReaderKey() != null) {
            existing.setMeterReaderKey(trimToNull(incoming.getMeterReaderKey()));
            validateLength(existing.getMeterReaderKey(), 128, "meterReaderKey");
        }
        if (incoming.getAccountStatus() != null) {
            existing.setAccountStatus(normalizeStatus(incoming.getAccountStatus(), true));
        }
        validateActiveMeterAccount(existing);

        String actor = actorFrom(requestInfo);
        AuditDetails oldAudit = existing.getAuditDetails();
        if (oldAudit == null || oldAudit.getLastModifiedTime() == null) {
            throw new IllegalStateException("Meter account audit version is missing; update is not safe");
        }
        Long expectedLastModifiedTime = oldAudit.getLastModifiedTime();
        long modifiedTime = Math.max(System.currentTimeMillis(), expectedLastModifiedTime.longValue() + 1L);
        existing.setAuditDetails(AuditDetails.builder()
                .createdBy(oldAudit.getCreatedBy())
                .createdTime(oldAudit.getCreatedTime())
                .lastModifiedBy(actor)
                .lastModifiedTime(modifiedTime)
                .build());

        int rows = meterAccountDao.update(existing, expectedLastModifiedTime);
        if (rows != 1) {
            throw new IllegalStateException(
                    "Meter account was modified by another request; reload the account and retry the update");
        }
        return existing;
    }

    @Override
    @Transactional(readOnly = true)
    public MeterAccount getByTenantAndConnectionNo(String tenantId, String connectionNo, RequestInfo requestInfo) {
        if (!StringUtils.hasText(tenantId)) {
            throw new IllegalArgumentException("tenantId is mandatory for meter account lookup");
        }
        if (!StringUtils.hasText(connectionNo)) {
            throw new IllegalArgumentException("connectionNo is mandatory for meter account lookup");
        }
        String normalizedTenantId = tenantId.trim();
        String normalizedConnectionNo = connectionNo.trim();
        validateTenantAccess(normalizedTenantId, requestInfo);
        return meterAccountDao.findByTenantAndConnectionNo(normalizedTenantId, normalizedConnectionNo);
    }

    @Override
    @Transactional(readOnly = true)
    public MeterAccountSearchResult search(MeterAccountSearchRequest request) {
        if (request == null || !StringUtils.hasText(request.getTenantId())) {
            throw new IllegalArgumentException("tenantId is mandatory for meter account search");
        }

        request.setTenantId(request.getTenantId().trim());
        validateTenantAccess(request.getTenantId(), request.getRequestInfo());
        if (StringUtils.hasText(request.getCategoryCode())) {
            request.setCategoryCode(normalizeCategory(request.getCategoryCode(), false));
        }
        if (StringUtils.hasText(request.getAccountStatus())) {
            request.setAccountStatus(normalizeStatus(request.getAccountStatus(), false));
        }
        if (StringUtils.hasText(request.getConnectionNo())) {
            request.setConnectionNo(request.getConnectionNo().trim());
        }
        if (StringUtils.hasText(request.getOldConnectionNo())) {
            request.setOldConnectionNo(request.getOldConnectionNo().trim());
        }
        if (StringUtils.hasText(request.getMeterNumber())) {
            request.setMeterNumber(request.getMeterNumber().trim());
        }

        int offset = request.getOffset() == null ? 0 : request.getOffset().intValue();
        int limit = request.getLimit() == null ? DEFAULT_LIMIT : request.getLimit().intValue();
        if (offset < 0) {
            throw new IllegalArgumentException("offset cannot be negative");
        }
        if (limit < 1 || limit > MAX_LIMIT) {
            throw new IllegalArgumentException("limit must be between 1 and " + MAX_LIMIT);
        }

        List<MeterAccount> accounts = meterAccountDao.search(request, limit, offset);
        long totalCount = meterAccountDao.count(request);
        return new MeterAccountSearchResult(accounts, totalCount, offset, limit);
    }

    private void validateTenantAccess(String tenantId, RequestInfo requestInfo) {
        if (requestInfo == null || requestInfo.getUserInfo() == null
                || !StringUtils.hasText(requestInfo.getUserInfo().getTenantId())) {
            throw new IllegalArgumentException("RequestInfo.userInfo.tenantId is required");
        }
        if (!tenantId.equalsIgnoreCase(requestInfo.getUserInfo().getTenantId().trim())) {
            throw new IllegalArgumentException("tenantId does not match RequestInfo.userInfo.tenantId");
        }
    }

    private void validateIdentity(MeterAccount account) {
        if (account == null) {
            throw new IllegalArgumentException("meterAccount is mandatory");
        }
        if (!StringUtils.hasText(account.getTenantId())) {
            throw new IllegalArgumentException("meterAccount.tenantId is mandatory");
        }
        if (account.getTenantId().trim().length() > 64) {
            throw new IllegalArgumentException("tenantId must not exceed 64 characters");
        }
        if (!StringUtils.hasText(account.getConnectionNo())) {
            throw new IllegalArgumentException("meterAccount.connectionNo is mandatory");
        }
        if (account.getConnectionNo().trim().length() > 64) {
            throw new IllegalArgumentException("connectionNo must not exceed 64 characters");
        }
    }

    private void normalizeOptionalFields(MeterAccount account) {
        account.setConsumerName(trimToNull(account.getConsumerName()));
        account.setConsumerAddress(trimToNull(account.getConsumerAddress()));
        account.setConsumerUuid(trimToNull(account.getConsumerUuid()));
        account.setConsumerEmail(trimToNull(account.getConsumerEmail()));
        account.setOldConnectionNo(trimToNull(account.getOldConnectionNo()));
        account.setMobileNumber(trimToNull(account.getMobileNumber()));
        account.setMeterNumber(normalizeMeterField(account.getMeterNumber()));
        account.setMeterModel(normalizeMeterField(account.getMeterModel()));
        account.setZoneLocation(trimToNull(account.getZoneLocation()));
        account.setMeterReaderKey(trimToNull(account.getMeterReaderKey()));
        validateLength(account.getConsumerName(), 256, "consumerName");
        validateLength(account.getConsumerAddress(), 2048, "consumerAddress");
        validateLength(account.getConsumerUuid(), 64, "consumerUuid");
        validateLength(account.getConsumerEmail(), 128, "consumerEmail");
        validateBillingProfile(account.getBillingProfile());
        validateLength(account.getOldConnectionNo(), 64, "oldConnectionNo");
        validateLength(account.getMobileNumber(), 24, "mobileNumber");
        validateLength(account.getMeterNumber(), 128, "meterNumber");
        validateLength(account.getMeterModel(), 128, "meterModel");
        validateLength(account.getZoneLocation(), 256, "zoneLocation");
        validateLength(account.getMeterReaderKey(), 128, "meterReaderKey");
    }


    private void validateBillingProfile(MeterAccountBillingProfile profile) {
        if (profile == null) {
            return;
        }
        validateLength(profile.getPropertyUsage(), 128, "billingProfile.propertyUsage");
        validateNonNegative(profile.getBuiltUpAreaSqm(), "billingProfile.builtUpAreaSqm");
        validateNonNegative(profile.getPropertyAreaSqm(), "billingProfile.propertyAreaSqm");
        validateNonNegative(profile.getFunctionalSiteCount(), "billingProfile.functionalSiteCount");
        validateNonNegative(profile.getNumberOfRooms(), "billingProfile.numberOfRooms");
        validateNonNegative(profile.getNumberOfBeds(), "billingProfile.numberOfBeds");
        validateNonNegative(profile.getDwellingUnitCount(), "billingProfile.dwellingUnitCount");
        validateNonNegative(profile.getEligibleConnectionCount(), "billingProfile.eligibleConnectionCount");
    }

    private void validateNonNegative(Integer value, String fieldName) {
        if (value != null && value.intValue() < 0) {
            throw new IllegalArgumentException(fieldName + " cannot be negative");
        }
    }

    private void validateNonNegative(java.math.BigDecimal value, String fieldName) {
        if (value != null && value.signum() < 0) {
            throw new IllegalArgumentException(fieldName + " cannot be negative");
        }
    }

    private void validateLength(String value, int maxLength, String fieldName) {
        if (value != null && value.length() > maxLength) {
            throw new IllegalArgumentException(fieldName + " must not exceed " + maxLength + " characters");
        }
    }

    private void validateActiveMeterAccount(MeterAccount account) {
        if ("ACTIVE".equals(account.getAccountStatus()) && !StringUtils.hasText(account.getMeterNumber())) {
            throw new IllegalArgumentException("meterNumber is required when accountStatus is ACTIVE");
        }
    }

    private String normalizeMeterField(String value) {
        String normalized = trimToNull(value);
        if (normalized == null) {
            return null;
        }
        String comparable = normalized.toUpperCase(Locale.ROOT);
        if ("NA".equals(comparable) || "N/A".equals(comparable) || "NONE".equals(comparable)
                || "NULL".equals(comparable) || "NO METER".equals(comparable)) {
            return null;
        }
        return normalized;
    }

    private void validateDates(MeterAccount account) {
        if (account.getMeterInstallationDate() != null) {
            validateDate(account.getMeterInstallationDate(), "meterInstallationDate");
        }
        if (account.getAccountActivationDate() != null) {
            validateDate(account.getAccountActivationDate(), "accountActivationDate");
        }
    }

    private void validateDate(Long value, String fieldName) {
        if (value.longValue() < 0L) {
            throw new IllegalArgumentException(fieldName + " must be a non-negative epoch-millisecond value");
        }
    }

    private String normalizeCategory(String categoryCode, boolean mandatory) {
        if (!StringUtils.hasText(categoryCode)) {
            if (mandatory) {
                throw new IllegalArgumentException("categoryCode is mandatory and must be CAT_I or CAT_II");
            }
            return null;
        }
        String normalized = categoryCode.trim().toUpperCase(Locale.ROOT).replaceAll("[\\s_-]+", "");
        if ("CATI".equals(normalized)) {
            return "CAT_I";
        }
        if ("CATII".equals(normalized)) {
            return "CAT_II";
        }
        throw new IllegalArgumentException("Unsupported categoryCode. Allowed values: CAT_I, CAT_II");
    }

    private String normalizeStatus(String status, boolean defaultActive) {
        if (!StringUtils.hasText(status)) {
            if (defaultActive) {
                throw new IllegalArgumentException("accountStatus is mandatory: use ACTIVE or INACTIVE");
            }
            return null;
        }
        String normalized = status.trim().toUpperCase(Locale.ROOT);
        if (!"ACTIVE".equals(normalized) && !"INACTIVE".equals(normalized)) {
            throw new IllegalArgumentException("Unsupported accountStatus. Allowed values: ACTIVE, INACTIVE");
        }
        return normalized;
    }

    private String trimToNull(String value) {
        return StringUtils.hasText(value) ? value.trim() : null;
    }

    private String actorFrom(RequestInfo requestInfo) {
        if (requestInfo != null) {
            User user = requestInfo.getUserInfo();
            if (user != null) {
                if (StringUtils.hasText(user.getUuid())) {
                    return user.getUuid().trim();
                }
                if (StringUtils.hasText(user.getUserName())) {
                    return user.getUserName().trim();
                }
            }
        }
        return "SYSTEM";
    }
}
