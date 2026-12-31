package org.egov.pg.config;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.lang.reflect.Parameter;
import java.net.InetSocketAddress;
import java.util.Arrays;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.atomic.AtomicReference;

import org.egov.pg.service.Gateway;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.config.BeanDefinition;
import org.springframework.context.annotation.ClassPathScanningCandidateComponentProvider;
import org.springframework.core.type.filter.AssignableTypeFilter;
import org.springframework.web.client.RestTemplate;

import com.sun.net.httpserver.Headers;
import com.sun.net.httpserver.HttpServer;

/** The login token goes to our own services, never to a bank. */
class BankClientTest {

    @Test
    void onlyTheClientForOurServicesPassesOnTheToken() {
        assertEquals(1, new MainConfig().restTemplate().getInterceptors().size());
        assertTrue(new MainConfig().bankRestTemplate().getInterceptors().isEmpty());
    }

    /** Without the length the body is sent in chunks, which not every bank server accepts. */
    @Test
    void theLengthOfTheBodyIsSentToTheBank() throws Exception {
        HttpServer bank = HttpServer.create(new InetSocketAddress("localhost", 0), 0);
        AtomicReference<Headers> received = new AtomicReference<>();
        bank.createContext("/", exchange -> {
            received.set(exchange.getRequestHeaders());
            exchange.sendResponseHeaders(200, -1);
            exchange.close();
        });
        bank.start();
        try {
            new MainConfig().bankRestTemplate().postForEntity("http://localhost:" + bank.getAddress().getPort() + "/",
                    Map.of("orderId", "T1"), String.class);
        } finally {
            bank.stop(0);
        }
        assertEquals("16", received.get().getFirst("Content-Length"));
        assertNull(received.get().getFirst("Transfer-Encoding"));
    }

    @Test
    void everyGatewayUsesTheBankClient() throws Exception {
        ClassPathScanningCandidateComponentProvider scan = new ClassPathScanningCandidateComponentProvider(false);
        scan.addIncludeFilter(new AssignableTypeFilter(Gateway.class));
        Set<BeanDefinition> gateways = scan.findCandidateComponents("org.egov.pg");
        assertEquals(7, gateways.size());
        for (BeanDefinition gateway : gateways) {
            Parameter client = Arrays.stream(Class.forName(gateway.getBeanClassName()).getConstructors()[0].getParameters())
                    .filter(parameter -> parameter.getType() == RestTemplate.class).findFirst().orElseThrow();
            Qualifier name = client.getAnnotation(Qualifier.class);
            assertTrue(name != null && name.value().equals("bankRestTemplate"), gateway.getBeanClassName());
        }
    }
}
