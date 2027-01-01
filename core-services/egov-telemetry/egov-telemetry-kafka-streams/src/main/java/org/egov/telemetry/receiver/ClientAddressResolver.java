package org.egov.telemetry.receiver;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/**
 * Finds the address of the browser. Each proxy adds the address it saw at the end of X-Forwarded-For; whatever stands
 * before the entries of our own proxies can be written by the caller and is not used.
 */
@Component
public class ClientAddressResolver {

    private static final String FORWARDED_FOR = "X-Forwarded-For";

    private final int trustedProxies;

    public ClientAddressResolver(@Value("${telemetry.trusted.proxies}") int trustedProxies) {
        this.trustedProxies = trustedProxies;
    }

    public String resolve(HttpServletRequest request) {
        List<String> addresses = new ArrayList<>();
        for (String header : Collections.list(request.getHeaders(FORWARDED_FOR)))
            for (String address : header.split(","))
                if (!address.trim().isEmpty())
                    addresses.add(address.trim());

        if (trustedProxies < 1 || addresses.isEmpty())
            return request.getRemoteAddr();
        return addresses.get(Math.max(0, addresses.size() - trustedProxies));
    }
}
