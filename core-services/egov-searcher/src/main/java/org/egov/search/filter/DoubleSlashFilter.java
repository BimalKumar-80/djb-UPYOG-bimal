package org.egov.search.filter;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletRequestWrapper;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;

/**
 * Accepts an address that starts with two slashes, like //egov-searcher/{moduleName}/{searchName}/_get. The host settings end
 * with a slash, and some services put host and path together as they are. Spring 6 answers such an address with error 500.
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class DoubleSlashFilter extends OncePerRequestFilter {

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return !request.getRequestURI().startsWith("//");
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        chain.doFilter(new HttpServletRequestWrapper(request) {
            @Override
            public String getRequestURI() {
                return withOneSlash(super.getRequestURI());
            }

            @Override
            public String getContextPath() {
                return withOneSlash(super.getContextPath());
            }
        }, response);
    }

    private static String withOneSlash(String path) {
        return path.replaceFirst("^/{2,}", "/");
    }
}
