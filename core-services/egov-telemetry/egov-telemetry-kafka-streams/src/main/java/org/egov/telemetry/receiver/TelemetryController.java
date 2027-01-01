package org.egov.telemetry.receiver;

import com.fasterxml.jackson.databind.node.ObjectNode;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * The address the browser script sends its events to.
 */
@RestController
public class TelemetryController {

    @Autowired
    private TelemetryReceiverService receiverService;

    @Autowired
    private ClientAddressResolver clientAddressResolver;

    @PostMapping("/v1/telemetry")
    public ResponseEntity<Map<String, Object>> receive(@RequestBody ObjectNode message, HttpServletRequest request) {
        receiverService.receive(message, clientAddressResolver.resolve(request));

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("id", "api.telemetry");
        response.put("ver", "1.0");
        response.put("ets", System.currentTimeMillis());
        response.put("responseCode", "SUCCESS");
        return ResponseEntity.ok(response);
    }
}
