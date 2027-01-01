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

    /** Device, channel and app can also come as headers, as in other clients of this kind of telemetry */
    private static final Map<String, String> HEADERS =
            Map.of("x-device-id", "did", "x-channel-id", "channel", "x-app-id", "pid");

    @Autowired
    private TelemetryReceiverService receiverService;

    @Autowired
    private ClientAddressResolver clientAddressResolver;

    @PostMapping("/v1/telemetry")
    public ResponseEntity<Map<String, Object>> receive(@RequestBody ObjectNode message, HttpServletRequest request) {
        HEADERS.forEach((header, field) -> {
            if (request.getHeader(header) != null)
                message.put(field, request.getHeader(header));
        });
        receiverService.receive(message, clientAddressResolver.resolve(request));
        return ResponseEntity.ok(response("api.telemetry", "SUCCESS"));
    }

    static Map<String, Object> response(String id, String responseCode) {
        Map<String, Object> response = new LinkedHashMap<>();
        response.put("id", id);
        response.put("ver", "1.0");
        response.put("ets", System.currentTimeMillis());
        response.put("responseCode", responseCode);
        return response;
    }
}
