package com.example.gateway.utils;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.JsonNodeType;
import com.fasterxml.jackson.databind.node.ObjectNode;
import lombok.extern.slf4j.Slf4j;
import org.egov.tracer.model.CustomException;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.server.reactive.ServerHttpRequest;
import org.springframework.http.server.reactive.ServerHttpRequestDecorator;
import org.springframework.stereotype.Component;
import org.springframework.util.CollectionUtils;
import org.springframework.util.MultiValueMap;
import org.springframework.web.server.ServerWebExchange;

import java.util.*;

import static com.example.gateway.constants.GatewayConstants.*;

@Slf4j
@Component
public class CommonUtils {

    private ObjectMapper objectMapper;

    public CommonUtils(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    public static boolean isRequestBodyCompatible(ServerHttpRequest serverHttpRequest) {
        String requestMethod = getRequestMethod(serverHttpRequest);
        String contentType = getRequestContentType(serverHttpRequest);

        return (POST.equalsIgnoreCase(requestMethod)
                || PUT.equalsIgnoreCase(requestMethod)
                || PATCH.equalsIgnoreCase(requestMethod))
                && (contentType.contains(JSON_TYPE)
                || contentType.contains(X_WWW_FORM_URLENCODED_TYPE));
    }

    /** The gateway reads the token and the user from such a body. Uploads and forms carry the token in a header. */
    public static boolean hasJsonBody(ServerHttpRequest request) {
        return isRequestBodyCompatible(request) && getRequestContentType(request).contains(JSON_TYPE);
    }

    /** The token from Authorization or, as the upload screens send it, from auth-token; null when there is none. */
    public static String getTokenFromHeader(ServerHttpRequest request) {
        String token = withoutPrefix(request.getHeaders().getFirst(HttpHeaders.AUTHORIZATION));
        return token != null ? token : withoutPrefix(request.getHeaders().getFirst(AUTH_TOKEN_HEADER_NAME));
    }

    private static String withoutPrefix(String header) {
        String token = header == null ? "" : header.trim();
        if (token.regionMatches(true, 0, "Bearer ", 0, 7)) {
            token = token.substring(7).trim();
        }
        // A browser without a login can send the words null or undefined
        return token.isEmpty() || token.equals("null") || token.equals("undefined") ? null : token;
    }

    private static String getRequestMethod(ServerHttpRequest serverHttpRequest) {
        return serverHttpRequest.getMethod().toString();
    }


    public static String getRequestContentType(ServerHttpRequest serverHttpRequest) {
        List<String> contentTypeHeaders = serverHttpRequest.getHeaders().get(HttpHeaders.CONTENT_TYPE);

        // Wrap the list in an Optional
        Optional<List<String>> contentTypeOptional = Optional.ofNullable(contentTypeHeaders);

        // If the Optional is empty, return an empty string
        if (contentTypeOptional.isEmpty()) {
            return "";
        }

        // Get the first content type header, convert it to lowercase, and return it
        return contentTypeOptional.get().stream()
                .findFirst()
                .map(String::toLowerCase)
                .orElse("");
    }


    public String getLowLevelTenantIdFromSet(Set<String> tenants) {

        String lowLevelTenant = null;
        int countOfSubTenantsPresent = 0;

        for (String tenant : tenants) {
            int currentCount = tenant.split("\\.").length;
            if (currentCount >= countOfSubTenantsPresent) {
                countOfSubTenantsPresent = currentCount;
                lowLevelTenant = tenant;
            }
        }
        return lowLevelTenant;
    }


    public Set<String> validateRequestAndSetRequestTenantId(ServerWebExchange exchange, Map body) {
        log.info("Resolved tenantIds={} for uri={}", getTenantIdsFromRequest(exchange.getRequest(), body), exchange.getRequest().getURI().getPath());
        return getTenantIdsFromRequest(exchange.getRequest(), body);
    }

    public Set<String> getTenantIdsFromRequest(ServerHttpRequest request, Map body) throws CustomException {

        Set<String> tenantIds = new HashSet<>();

        if (body != null && isRequestBodyCompatible(request)) {

            try {
                ObjectNode requestBody = objectMapper.convertValue(body, ObjectNode.class);

                if (requestBody.has(REQUEST_INFO_FIELD_NAME_PASCAL_CASE))
                    requestBody.remove(REQUEST_INFO_FIELD_NAME_PASCAL_CASE);

                else if (requestBody.has(REQUEST_INFO_FIELD_NAME_CAMEL_CASE))
                    requestBody.remove(REQUEST_INFO_FIELD_NAME_CAMEL_CASE);

                List<String> tenants = new LinkedList<>();

                for (JsonNode node : requestBody.findValues(REQUEST_TENANT_ID_KEY)) {
                    if (node.getNodeType() == JsonNodeType.ARRAY) {
                        node.elements().forEachRemaining(n -> tenants.add(n.asText()));
                    } else if (node.getNodeType() == JsonNodeType.STRING) {
                        tenants.add(node.asText());
                    }
                }

                if (!tenants.isEmpty()) {
                    tenants.forEach(tenant -> {
                        if (tenant != null && !tenant.equalsIgnoreCase("null"))
                            tenantIds.add(tenant);
                    });
                } else {
                    setTenantIdsFromQueryParams(request.getQueryParams(), tenantIds);
                }

            } catch (Exception e) {
                CustomException customException = new CustomException("REQUEST_PARSE_FAILED", "Failed to parse request at API gateway");
                customException.setCode(HttpStatus.UNAUTHORIZED.toString());
                throw customException;
            }
        } else {
            setTenantIdsFromQueryParams(request.getQueryParams(), tenantIds);
        }

        return tenantIds;
    }

    //    public void setTenantIdsFromQueryParams(MultiValueMap<String, String> queryParams, Set<String> tenantIds) throws CustomException {
//
//        if (!CollectionUtils.isEmpty(queryParams) && queryParams.containsKey(REQUEST_TENANT_ID_KEY)
//                && queryParams.get(REQUEST_TENANT_ID_KEY).size() > 0) {
//            String tenantId = queryParams.get(REQUEST_TENANT_ID_KEY).get(0);
//            if (tenantId.contains(",")) {
//                tenantIds.addAll(Arrays.asList(tenantId.split(",")));
//            } else {
//                tenantIds.add(tenantId);
//            }
//        } else {
//            throw new CustomException("TENANT_ID_MANDATORY", "TenantId is mandatory in URL for non json requests");
//        }
//
//    }
    public void setTenantIdsFromQueryParams(MultiValueMap<String, String> queryParams, Set<String> tenantIds) throws CustomException {

        String tenantParam = null;

        if (!CollectionUtils.isEmpty(queryParams)) {

            // First check existing standard key
            if (queryParams.containsKey(REQUEST_TENANT_ID_KEY) && !queryParams.get(REQUEST_TENANT_ID_KEY).isEmpty()) {
                tenantParam = queryParams.getFirst(REQUEST_TENANT_ID_KEY);
            }
            // Fallback for tenantIds
            else if (queryParams.containsKey("tenantIds") && !queryParams.get("tenantIds").isEmpty()) {
                tenantParam = queryParams.getFirst("tenantIds");
            }

        }

        if (tenantParam == null || tenantParam.isBlank()) {
            throw new CustomException("TENANT_ID_MANDATORY", "TenantId is mandatory in URL for non json requests");
        }

        if (tenantParam.contains(",")) {
            tenantIds.addAll(Arrays.stream(tenantParam.split(","))
                    .map(String::trim)
                    .filter(s -> !s.isEmpty())
                    .toList());
        } else {
            tenantIds.add(tenantParam.trim());
        }
    }

    /** Incoming headers can be read-only, so a request with other headers is a copy around the original. */
    public static ServerWebExchange withRequestHeaders(ServerWebExchange exchange, HttpHeaders headers) {
        return exchange.mutate().request(new ServerHttpRequestDecorator(exchange.getRequest()) {
            @Override
            public HttpHeaders getHeaders() {
                return headers;
            }
        }).build();
    }
}
