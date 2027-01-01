package org.egov.waterconnection.service;

import java.net.URI;
import java.util.Arrays;
import java.util.List;
import java.util.UUID;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.extern.slf4j.Slf4j;
import org.egov.common.contract.request.RequestInfo;
import org.egov.tracer.model.CustomException;
import org.egov.waterconnection.config.WSConfiguration;
import org.egov.waterconnection.repository.RmsKnoValidationRepository;
import org.egov.waterconnection.repository.RmsKnoValidationRepository.ExistingConnectionStatus;
import org.egov.waterconnection.repository.RmsKnoValidationRepository.ValidationRecord;
import org.egov.waterconnection.web.models.rms.RmsConsumerDetails;
import org.egov.waterconnection.web.models.rms.RmsKnoValidationRequest;
import org.egov.waterconnection.web.models.rms.RmsKnoValidationResponse;
import org.egov.waterconnection.web.models.rms.RmsValidateKnoApiResponse;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;
import org.springframework.web.client.HttpStatusCodeException;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.util.UriComponentsBuilder;

/**
 * Wrapper service for DJB old RMS (Wipro) KNO validation API used in mutation due checks.
 * Keeps existing UPYOG mutation create/update/search and local billing due checks untouched.
 */
@Slf4j
@Service
public class RmsKnoValidationService {

    static final String KNO_FLAG_VALID = "VALID";
    static final String NON_PAYMENT_VALID = "VALIDFORNONPAYMENT";
    static final String NON_PAYMENT_INVALID = "INVALIDFORNONPAYMENT";

    static final String STATUS_VALID_NO_DUE = "VALID_NO_DUE";
    static final String STATUS_PENDING_DUE = "PENDING_DUE";
    static final String STATUS_INVALID_KNO = "INVALID_KNO";
    static final String STATUS_UNKNOWN = "UNKNOWN";

    @Autowired
    private WSConfiguration config;

    @Autowired
    private RmsKnoValidationRepository repository;

    @Autowired
    private ObjectMapper mapper;

    private volatile RestTemplate rmsRestTemplate;

    public RmsKnoValidationResponse validateKno(RmsKnoValidationRequest request) {
        if (!config.isRmsKnoValidateEnabled()) {
            throw new CustomException("RMS_KNO_VALIDATION_DISABLED",
                    "DJB RMS KNO validation service is currently disabled.");
        }

        if (request == null || !StringUtils.hasText(request.getKno())) {
            throw new CustomException("INVALID_KNO", "K Number (kno) is mandatory.");
        }

        String kno = request.getKno().trim();
        validateKnoFormat(kno);

        if (!StringUtils.hasText(config.getRmsKnoValidateAuthToken())) {
            throw new CustomException("RMS_AUTH_TOKEN_MISSING",
                    "DJB RMS authorization token is not configured.");
        }

        String tenantId = resolveTenantId(request);
        String userUuid = resolveUserUuid(request.getRequestInfo());

        // Call external DJB RMS (Wipro) API
        String rawBody = callRmsValidateApi(kno);
        RmsValidateKnoApiResponse apiResponse = parseApiResponse(rawBody, kno);

        // Read existing UPYOG connection status if present (read-only; never mutates eg_ws_connection)
        ExistingConnectionStatus existingStatus = repository.findExistingConnectionStatus(tenantId, kno);
        String existingConnStatus = existingStatus != null ? existingStatus.getStatus() : null;
        String existingAppStatus = existingStatus != null ? existingStatus.getApplicationStatus() : null;
        String linkedAppNo = StringUtils.hasText(request.getApplicationNo())
                ? request.getApplicationNo().trim()
                : (existingStatus != null ? existingStatus.getApplicationNo() : null);

        String knoFlag = trimOrNull(apiResponse.getKnoFlag());
        String nonPaymentFlag = trimOrNull(apiResponse.getKnoFlagForNonPayment());
        String resolvedOldKno = StringUtils.hasText(apiResponse.getOldKno()) ? apiResponse.getOldKno().trim() : kno;

        boolean validKno = KNO_FLAG_VALID.equalsIgnoreCase(knoFlag);
        boolean hasPendingDue = false;
        boolean canProceed = false;
        String rmsStatus;
        String paymentRedirectUrl = null;
        String message;
        RmsConsumerDetails consumerDetails = null;

        if (!validKno) {
            rmsStatus = STATUS_INVALID_KNO;
            message = "Invalid K Number in DJB RMS.";
        } else if (NON_PAYMENT_VALID.equalsIgnoreCase(nonPaymentFlag)) {
            rmsStatus = STATUS_VALID_NO_DUE;
            hasPendingDue = false;
            canProceed = true;
            message = "K Number is valid with no pending dues in DJB RMS.";
            consumerDetails = buildConsumerDetails(resolvedOldKno, apiResponse);
        } else if (NON_PAYMENT_INVALID.equalsIgnoreCase(nonPaymentFlag)) {
            rmsStatus = STATUS_PENDING_DUE;
            hasPendingDue = true;
            canProceed = false;
            paymentRedirectUrl = config.getRmsPayOnlineUrl();
            message = "Pending dues found in DJB RMS. Please clear dues online before proceeding.";
        } else {
            // Fail-safe: never allow proceeding on unknown/missing flag
            rmsStatus = STATUS_UNKNOWN;
            hasPendingDue = false;
            canProceed = false;
            message = "Unable to determine due status from DJB RMS response.";
        }

        String address = buildAddress(apiResponse);
        String validationId = null;

        // Do not persist invalid KNOs; upsert valid KNOs so no duplicate (tenantid, old_kno) rows exist
        if (validKno) {
            validationId = repository.saveValidationRecord(ValidationRecord.builder()
                    .id(UUID.randomUUID().toString())
                    .tenantId(tenantId)
                    .oldKno(resolvedOldKno)
                    .premiseId(apiResponse.getPremiseId())
                    .knoFlag(knoFlag)
                    .nonPaymentFlag(nonPaymentFlag)
                    .hasPendingDue(STATUS_UNKNOWN.equals(rmsStatus) ? null : hasPendingDue)
                    .rmsStatus(rmsStatus)
                    .existingConnStatus(existingConnStatus)
                    .existingAppStatus(existingAppStatus)
                    .applicationNo(linkedAppNo)
                    .wholeName(apiResponse.getWholeName())
                    .address(address)
                    .category(apiResponse.getCategory())
                    .billjjrcolony(apiResponse.getBilljjrcolony())
                    .premjjrColony(apiResponse.getPremjjrColony())
                    .rawResponseJson(rawBody)
                    .userUuid(userUuid)
                    .timestamp(System.currentTimeMillis())
                    .build());
        } else {
            log.info("Skipping DB save for invalid DJB RMS KNO={}", resolvedOldKno);
        }

        return RmsKnoValidationResponse.builder()
                .validationId(validationId)
                .oldKno(resolvedOldKno)
                .validKno(validKno)
                .hasPendingDue(hasPendingDue)
                .canProceed(canProceed)
                .knoFlag(knoFlag)
                .nonPaymentFlag(nonPaymentFlag)
                .rmsStatus(rmsStatus)
                .existingConnectionStatus(existingConnStatus)
                .existingApplicationStatus(existingAppStatus)
                .paymentRedirectUrl(paymentRedirectUrl)
                .message(message)
                .consumerDetails(consumerDetails)
                .build();
    }

    protected String callRmsValidateApi(String kno) {
        String baseUrl = config.getRmsKnoValidateUrl();
        if (!StringUtils.hasText(baseUrl)) {
            throw new CustomException("RMS_URL_MISSING", "DJB RMS validate KNO URL is not configured.");
        }

        URI uri = UriComponentsBuilder.fromHttpUrl(baseUrl)
                .pathSegment(kno)
                .build()
                .encode()
                .toUri();

        HttpHeaders headers = new HttpHeaders();
        // Do NOT log authorization header value
        headers.set("authorization", config.getRmsKnoValidateAuthToken());
        headers.setAccept(Arrays.asList(MediaType.APPLICATION_JSON));

        HttpMethod method = resolveHttpMethod(config.getRmsKnoValidateHttpMethod());
        HttpEntity<String> entity = method == HttpMethod.POST
                ? new HttpEntity<>("", headers)
                : new HttpEntity<>(headers);

        try {
            log.info("Calling DJB RMS ValidateKNO API for kno={} method={}", kno, method);
            ResponseEntity<String> response = getRestTemplate().exchange(uri, method, entity, String.class);
            if (!response.getStatusCode().is2xxSuccessful() || !StringUtils.hasText(response.getBody())) {
                throw new CustomException("RMS_INVALID_RESPONSE",
                        "Empty or non-success response received from DJB RMS API.");
            }
            return response.getBody();
        } catch (HttpStatusCodeException ex) {
            log.error("DJB RMS API returned HTTP status {} for kno={}", ex.getStatusCode(), kno);
            throw new CustomException("RMS_SERVICE_ERROR",
                    "DJB RMS API returned error status: " + ex.getStatusCode().value());
        } catch (ResourceAccessException ex) {
            log.error("Timeout or connection error calling DJB RMS API for kno={}: {}", kno, ex.getMessage());
            throw new CustomException("RMS_SERVICE_UNAVAILABLE",
                    "Unable to reach DJB RMS service. Please try again later.");
        } catch (CustomException ex) {
            throw ex;
        } catch (Exception ex) {
            log.error("Unexpected error calling DJB RMS API for kno={}", kno, ex);
            throw new CustomException("RMS_SERVICE_ERROR", "Unexpected error while validating KNO with DJB RMS.");
        }
    }

    private RmsValidateKnoApiResponse parseApiResponse(String rawBody, String kno) {
        try {
            RmsValidateKnoApiResponse apiResponse = mapper.readValue(rawBody, RmsValidateKnoApiResponse.class);
            if (apiResponse == null) {
                throw new CustomException("RMS_INVALID_RESPONSE", "Unable to parse DJB RMS response.");
            }
            if (StringUtils.hasText(apiResponse.getStatusCode())
                    && !"200".equals(apiResponse.getStatusCode().trim())) {
                log.warn("DJB RMS API returned statusCode={} for kno={}", apiResponse.getStatusCode(), kno);
                throw new CustomException("RMS_INVALID_RESPONSE",
                        "DJB RMS API returned statusCode: " + apiResponse.getStatusCode());
            }
            return apiResponse;
        } catch (CustomException ex) {
            throw ex;
        } catch (Exception ex) {
            log.error("Failed to parse DJB RMS JSON response for kno={}", kno, ex);
            throw new CustomException("RMS_INVALID_RESPONSE", "Invalid JSON response from DJB RMS API.");
        }
    }

    private void validateKnoFormat(String kno) {
        String regex = StringUtils.hasText(config.getRmsKnoValidationRegex())
                ? config.getRmsKnoValidationRegex()
                : "^[0-9]{10}$";
        if (!Pattern.matches(regex, kno)) {
            throw new CustomException("INVALID_KNO",
                    "Invalid K Number format. Expected pattern: " + regex);
        }
    }

    private RmsConsumerDetails buildConsumerDetails(String oldKno, RmsValidateKnoApiResponse apiResponse) {
        return RmsConsumerDetails.builder()
                .oldKno(oldKno)
                .premiseId(apiResponse.getPremiseId())
                .wholeName(apiResponse.getWholeName())
                .address(buildAddress(apiResponse))
                .locality(apiResponse.getPremLocality())
                .pinCode(apiResponse.getPremPinCode())
                .state(apiResponse.getStateDesc())
                .category(apiResponse.getCategory())
                .billjjrcolony(apiResponse.getBilljjrcolony())
                .premjjrColony(apiResponse.getPremjjrColony())
                .build();
    }

    private String buildAddress(RmsValidateKnoApiResponse apiResponse) {
        List<String> parts = Arrays.asList(
                apiResponse.getPremHouse(),
                apiResponse.getPremSociety(),
                apiResponse.getPremStreet(),
                apiResponse.getPremVillage(),
                apiResponse.getPremSubColony(),
                apiResponse.getPremSubLocality1(),
                apiResponse.getPremSubLocality2(),
                apiResponse.getPremSubLocality()
        );
        String joined = parts.stream()
                .filter(StringUtils::hasText)
                .map(String::trim)
                .distinct()
                .collect(Collectors.joining(", "));
        return StringUtils.hasText(joined) ? joined : null;
    }

    private String resolveTenantId(RmsKnoValidationRequest request) {
        if (StringUtils.hasText(request.getTenantId())) {
            return request.getTenantId().trim();
        }
        if (request.getRequestInfo() != null
                && request.getRequestInfo().getUserInfo() != null
                && StringUtils.hasText(request.getRequestInfo().getUserInfo().getTenantId())) {
            return request.getRequestInfo().getUserInfo().getTenantId().trim();
        }
        return config.getStateLevelTenantId();
    }

    private String resolveUserUuid(RequestInfo requestInfo) {
        if (requestInfo != null && requestInfo.getUserInfo() != null
                && StringUtils.hasText(requestInfo.getUserInfo().getUuid())) {
            return requestInfo.getUserInfo().getUuid();
        }
        return "SYSTEM";
    }

    private HttpMethod resolveHttpMethod(String methodName) {
        if (StringUtils.hasText(methodName) && "POST".equalsIgnoreCase(methodName.trim())) {
            return HttpMethod.POST;
        }
        return HttpMethod.GET;
    }

    private String trimOrNull(String value) {
        return StringUtils.hasText(value) ? value.trim() : null;
    }

    private RestTemplate getRestTemplate() {
        RestTemplate current = this.rmsRestTemplate;
        if (current == null) {
            synchronized (this) {
                current = this.rmsRestTemplate;
                if (current == null) {
                    SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
                    factory.setConnectTimeout(config.getRmsConnectTimeoutMs());
                    factory.setReadTimeout(config.getRmsReadTimeoutMs());
                    current = new RestTemplate(factory);
                    this.rmsRestTemplate = current;
                }
            }
        }
        return current;
    }
}
