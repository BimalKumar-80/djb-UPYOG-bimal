package com.example.gateway.filters.post;

import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.cloud.gateway.filter.GlobalFilter;
import org.springframework.core.Ordered;
import org.springframework.http.HttpHeaders;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;

import java.util.List;
import java.util.stream.Collectors;

/**
 * Deduplicates and enforces HTTP security headers and secure Set-Cookie attributes
 * on all responses passing through the API gateway.
 */
@Component
public class SecurityHeadersAndCookieFilter implements GlobalFilter, Ordered {

    @Override
    public Mono<Void> filter(ServerWebExchange exchange, GatewayFilterChain chain) {
        exchange.getResponse().beforeCommit(() -> {
            HttpHeaders headers = exchange.getResponse().getHeaders();

            // Set single, non-duplicated security headers
            headers.set("X-Content-Type-Options", "nosniff");
            headers.set("X-Frame-Options", "DENY");
            headers.set("X-XSS-Protection", "1; mode=block");
            headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
            headers.set("Permissions-Policy", "geolocation=(self), camera=(), microphone=()");
            headers.set("Strict-Transport-Security", "max-age=15724800; includeSubDomains");

            // Ensure Set-Cookie headers include Secure, HttpOnly, and SameSite=Lax
            List<String> cookies = headers.get(HttpHeaders.SET_COOKIE);
            if (cookies != null && !cookies.isEmpty()) {
                List<String> hardened = cookies.stream()
                        .map(SecurityHeadersAndCookieFilter::hardenCookie)
                        .collect(Collectors.toList());
                headers.put(HttpHeaders.SET_COOKIE, hardened);
            }
            return Mono.empty();
        });
        return chain.filter(exchange);
    }

    private static String hardenCookie(String cookie) {
        String lower = cookie.toLowerCase();
        StringBuilder sb = new StringBuilder(cookie);
        if (!lower.contains("; secure") && !lower.startsWith("secure")) {
            sb.append("; Secure");
        }
        if (!lower.contains("; httponly")) {
            sb.append("; HttpOnly");
        }
        if (!lower.contains("; samesite=")) {
            sb.append("; SameSite=Lax");
        }
        return sb.toString();
    }

    @Override
    public int getOrder() {
        return Ordered.LOWEST_PRECEDENCE;
    }
}
