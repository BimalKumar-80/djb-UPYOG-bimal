package com.example.gateway.utils;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import lombok.extern.slf4j.Slf4j;
import org.egov.tracer.model.CustomException;
import org.slf4j.MDC;
import org.springframework.http.HttpHeaders;
import org.springframework.http.server.reactive.ServerHttpRequest;
import org.springframework.http.server.reactive.ServerHttpRequestDecorator;
import org.springframework.stereotype.Component;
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


    /**
     * The tenants named in the request: in the body, otherwise in the address. Empty when there are none.
     * RequestInfo is left out, because it describes the caller and not what is asked for.
     */
    public Set<String> getTenantIdsFromRequest(ServerHttpRequest request, Map<?, ?> body) {
        Set<String> tenantIds = new HashSet<>();
        if (body != null && isRequestBodyCompatible(request)) {
            ObjectNode content = objectMapper.convertValue(body, ObjectNode.class);
            content.remove(List.of(REQUEST_INFO_FIELD_NAME_PASCAL_CASE, REQUEST_INFO_FIELD_NAME_CAMEL_CASE));
            for (JsonNode node : content.findValues(REQUEST_TENANT_ID_KEY)) {
                if (node.isArray()) {
                    node.forEach(tenant -> addTenant(tenantIds, tenant.asText()));
                } else if (node.isTextual()) {
                    addTenant(tenantIds, node.asText());
                }
            }
        }
        if (tenantIds.isEmpty()) {
            String inAddress = request.getQueryParams().getFirst(REQUEST_TENANT_ID_KEY);
            if (inAddress == null) {
                inAddress = request.getQueryParams().getFirst("tenantIds");
            }
            if (inAddress != null) {
                Arrays.stream(inAddress.split(",")).forEach(tenant -> addTenant(tenantIds, tenant));
            }
        }
        return tenantIds;
    }

    /** Some screens send an empty tenant or the word null. */
    private static void addTenant(Set<String> tenantIds, String tenant) {
        String code = tenant.trim();
        if (!code.isEmpty() && !code.equalsIgnoreCase("null")) {
            tenantIds.add(code);
        }
    }

    /**
     * For addresses that work without a login. An open address needs a tenant, because there is no user to take
     * it from; on a mixed address the role check finds the tenant.
     */
    public void setTenantWithoutLogin(ServerWebExchange exchange, Map<?, ?> body, boolean openAddress) {
        Set<String> tenantIds = getTenantIdsFromRequest(exchange.getRequest(), body);
        if (!tenantIds.isEmpty()) {
            String tenantId = getLowLevelTenantIdFromSet(tenantIds);
            MDC.put(TENANTID_MDC, tenantId);
            exchange.getAttributes().put(TENANTID_MDC, tenantId);
        } else if (openAddress) {
            throw new CustomException("INVALID_TENANT_ID", "No tenantId in the request");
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
