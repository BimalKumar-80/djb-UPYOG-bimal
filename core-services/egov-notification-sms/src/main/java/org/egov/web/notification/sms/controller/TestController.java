package org.egov.web.notification.sms.controller;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.egov.web.notification.sms.models.Category;
import org.egov.web.notification.sms.models.NotificationChannel;
import org.egov.web.notification.sms.models.NotificationResponse;
import org.egov.web.notification.sms.models.Sms;
import org.egov.web.notification.sms.service.NotificationDispatcherService;
import org.egov.web.notification.sms.service.SMSService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.util.StringUtils;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/** Sends an SMS without login. Only for tests on a developer machine or a test server. */
@RestController
@ConditionalOnProperty(value = "sms.test.endpoint.enabled", havingValue = "true")
@RequestMapping("/otp")
public class TestController {

    @Autowired
    SMSService smsService;

    @Autowired(required = false)
    NotificationDispatcherService dispatcherService;

    @GetMapping
    public ResponseEntity<?> test(@RequestParam(value = "number", required = true) String number,
                                  @RequestParam(value = "msg", required = false) String msg,
                                  @RequestParam(value = "category", required = false, defaultValue = "OTHERS") Category category,
                                  @RequestParam(value = "expirytime", required = false) Long expirytime,
                                  @RequestParam(value = "channel", required = false) NotificationChannel channel,
                                  @RequestParam(value = "templateKey", required = false) String templateKey,
                                  @RequestParam(value = "templateId", required = false) String templateId,
                                  @RequestParam(value = "params", required = false) List<String> params) {

        String resolvedTemplateId = StringUtils.hasText(templateId)
                ? templateId.trim()
                : (StringUtils.hasText(templateKey) ? null : "123");

        NotificationChannel resolvedChannel = channel != null
                ? channel
                : (StringUtils.hasText(templateKey) ? null : NotificationChannel.SMS);

        Sms sms = Sms.builder()
                .mobileNumber(number)
                .message(msg)
                .category(category)
                .expiryTime(expirytime)
                .templateId(resolvedTemplateId)
                .channel(resolvedChannel)
                .templateKey(templateKey)
                .parameters(params)
                .build();

        if (dispatcherService != null) {
            NotificationResponse response = dispatcherService.dispatch(sms);
            return ResponseEntity.ok(response);
        }

        smsService.sendSMS(sms);
        return ResponseEntity.ok().build();
    }
}