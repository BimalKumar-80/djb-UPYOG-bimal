package org.egov.web.notification.sms.service.impl;

import org.egov.web.notification.sms.utils.LogMask;
import lombok.extern.slf4j.Slf4j;
import org.egov.web.notification.sms.models.Sms;
import org.egov.web.notification.sms.service.BaseSMSService;
import org.egov.web.notification.sms.service.NotificationTemplateService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;

@Service
@Slf4j
@ConditionalOnProperty(value = "sms.provider.class", havingValue = "Pinnacle")
public class PinnacleSMSServiceImpl extends BaseSMSService {

    @Autowired(required = false)
    private NotificationTemplateService templateService;

    @Override
    protected void submitToExternalSmsService(Sms sms) {
        if (!smsProperties.isPinnacleSmsEnabled()) {
            log.info("Pinnacle SMS is disabled via config.");
            return;
        }

        if (sms == null || !sms.isValid()) {
            log.warn("Invalid SMS request. SMS not sent.");
            return;
        }

        String mobileNumber = normalizeMobileNumber(sms.getMobileNumber());

        NotificationTemplateService.ResolvedSmsTemplate resolved = resolveTemplate(sms);
        String templateId = resolved.getTemplateId();
        String messageText = resolved.getMessage();
        String messageType = resolved.getMessageType();

        Map<String, Object> messageItem = new LinkedHashMap<>();
        messageItem.put("dest", Collections.singletonList(mobileNumber));
        messageItem.put("msg", messageText);
        messageItem.put("type", messageType);
        messageItem.put("header", smsProperties.getPinnacleHeader());
        messageItem.put("app_country", smsProperties.getPinnacleAppCountry());
        messageItem.put("country_cd", smsProperties.getPinnacleCountryCd());
        if (StringUtils.hasText(smsProperties.getPinnacleDltEntityId())) {
            messageItem.put("dlt_entity_id", smsProperties.getPinnacleDltEntityId());
        }
        messageItem.put("dlt_template_id", templateId);

        Map<String, Object> rootPayload = new LinkedHashMap<>();
        rootPayload.put("version", smsProperties.getPinnacleVersion());
        rootPayload.put("accesskey", smsProperties.getPinnacleAccessKey());
        rootPayload.put("messages", Collections.singletonList(messageItem));

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);

        HttpEntity<Map<String, Object>> requestEntity = new HttpEntity<>(rootPayload, headers);

        if (smsProperties.isPinnacleDebug()) {
            log.info("Pinnacle SMS Request URL: {}", smsProperties.getPinnacleUrl());
            log.info("Pinnacle SMS Request: template {}, type {}, mobile {}", templateId, messageType, LogMask.mask(mobileNumber));
        }

        try {
            ResponseEntity<String> response = restTemplate.postForEntity(
                    smsProperties.getPinnacleUrl(),
                    requestEntity,
                    String.class
            );
            log.info("Pinnacle SMS response code: {}, body: {}", response.getStatusCode(), LogMask.maskNumbers(response.getBody()));
            if (!response.getStatusCode().is2xxSuccessful()) {
                throw new RuntimeException("Pinnacle SMS gateway returned status: " + response.getStatusCode());
            }
            checkPinnacleResponse(response);
        } catch (Exception e) {
            log.error("Error occurred while sending SMS via Pinnacle to {}: {}", LogMask.mask(sms.getMobileNumber()), LogMask.maskNumbers(e.toString()));
            throw new RuntimeException("Pinnacle SMS dispatch failed: " + e.getMessage(), e);
        }
    }

    private NotificationTemplateService.ResolvedSmsTemplate resolveTemplate(Sms sms) {
        if (templateService != null) {
            return templateService.resolveSmsTemplate(sms);
        }
        String fallbackId = StringUtils.hasText(sms.getTemplateId())
                ? sms.getTemplateId().trim()
                : smsProperties.getPinnacleDefaultTemplateId();
        return NotificationTemplateService.ResolvedSmsTemplate.builder()
                .templateId(fallbackId != null ? fallbackId : "")
                .message(sms.getMessage())
                .messageType("PM")
                .build();
    }

    private String normalizeMobileNumber(String raw) {
        String mobileNumber = raw != null ? raw.trim() : "";
        if (mobileNumber.startsWith("+91")) {
            return mobileNumber.substring(3);
        } else if (mobileNumber.startsWith("91") && mobileNumber.length() == 12) {
            return mobileNumber.substring(2);
        }
        return mobileNumber;
    }
}
