package org.egov.pg.config;

import java.util.Arrays;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import lombok.extern.slf4j.Slf4j;

/**
 * The websites a payer may be sent back to. A site not on the list is always written to the log, and is refused
 * only when blocking is switched on.
 */
@Slf4j
@Component
public class RedirectSites {

    /** Strict on purpose: an address with a user name or a backslash before the first slash is not accepted. */
    private static final Pattern ADDRESS =
            Pattern.compile("^(https?)://([a-z0-9.-]+)(:\\d+)?(?=[/?#]|$)", Pattern.CASE_INSENSITIVE);

    private final Set<String> allowedHosts;
    private final boolean blockUnknown;

    public RedirectSites(@Value("${pg.redirect.allowed.hosts:}") String allowedHosts,
                         @Value("${pg.redirect.block.unknown:false}") boolean blockUnknown) {
        this.allowedHosts = Arrays.stream(allowedHosts.split(",")).map(host -> host.trim().toLowerCase(Locale.ROOT))
                .filter(host -> !host.isEmpty()).collect(Collectors.toSet());
        this.blockUnknown = blockUnknown;
    }

    /** Whether the payer may be sent to this address. */
    public boolean accepts(String address) {
        Matcher parts = ADDRESS.matcher(address == null ? "" : address);
        String host = parts.find() ? parts.group(2).toLowerCase(Locale.ROOT) : "(not a web address)";
        boolean secure = host.equals("localhost") || (address != null && address.regionMatches(true, 0, "https:", 0, 6));
        if (secure && allowedHosts.contains(host))
            return true;
        log.warn("UNKNOWN_REDIRECT_SITE host={} https={} whenBlocked={}", host, secure, blockUnknown ? "refused" : "allowed");
        return !blockUnknown;
    }
}
