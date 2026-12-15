package org.egov.web.notification.sms.service;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.egov.web.notification.sms.config.NotificationTemplateProperties;
import org.egov.web.notification.sms.config.SMSProperties;
import org.egov.web.notification.sms.models.Category;
import org.egov.web.notification.sms.models.Sms;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Loosely-coupled template resolver for both SMS (DLT) and WhatsApp templates.
 * Supports declarative config under {@code notification.templates.*} as well as
 * legacy property mappings for full backward compatibility.
 */
@Service
@Slf4j
public class NotificationTemplateService {

    private static final Pattern OTP_PATTERN = Pattern.compile("(?<!\\d)(\\d{4,8})(?!\\d)");

    @Autowired(required = false)
    private NotificationTemplateProperties templateProperties;

    @Autowired
    private Environment env;

    @Autowired
    private SMSProperties smsProperties;

    @Value("${whatsapp.template.default:djb_portal_otp_verification}")
    private String defaultWhatsAppTemplate;

    public NotificationTemplateService() {
    }

    public NotificationTemplateService(Environment env, SMSProperties smsProperties, String defaultWhatsAppTemplate) {
        this.env = env;
        this.smsProperties = smsProperties;
        this.defaultWhatsAppTemplate = defaultWhatsAppTemplate;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ResolvedSmsTemplate {
        private String templateId;
        private String message;
        private String messageType; // PM or UC
    }

    public String resolveTemplateKey(Sms sms) {
        if (sms == null) {
            return null;
        }
        if (StringUtils.hasText(sms.getTemplateKey())) {
            return sms.getTemplateKey().trim();
        }
        if (sms.getUsers() != null && sms.getUsers().length > 0 && StringUtils.hasText(sms.getUsers()[0])) {
            return sms.getUsers()[0].trim();
        }
        return null;
    }

    public ResolvedSmsTemplate resolveSmsTemplate(Sms sms) {
        String templateKey = resolveTemplateKey(sms);
        NotificationTemplateProperties.SmsTemplateConfig smsConfig = getSmsConfig(templateKey);

        String templateId = resolveSmsTemplateId(sms, templateKey, smsConfig);
        String message = resolveSmsMessage(sms, templateKey, templateId, smsConfig);
        String messageType = resolveSmsMessageType(message, templateId, smsConfig);

        return ResolvedSmsTemplate.builder()
                .templateId(templateId)
                .message(message)
                .messageType(messageType)
                .build();
    }

    public Map<String, Object> buildWhatsAppPayload(Sms sms) {
        String mobileNumber = sms.getMobileNumber();
        Map<String, Object> requestBody = new LinkedHashMap<>();
        requestBody.put("messaging_product", "whatsapp");
        requestBody.put("recipient_type", "individual");
        requestBody.put("to", mobileNumber);

        // 1. Explicit WhatsApp template name (e.g. from WhatsAppRequest or NotificationRequest)
        if (StringUtils.hasText(sms.getWhatsappTemplateName())) {
            requestBody.put("type", "template");
            requestBody.put("template", buildExplicitTemplateBody(
                    sms.getWhatsappTemplateName().trim(),
                    StringUtils.hasText(sms.getLanguage()) ? sms.getLanguage().trim() : "en",
                    sms.getParameters()
            ));
            return requestBody;
        }

        String templateKey = resolveTemplateKey(sms);
        String extractedOtp = extractOtp(sms.getMessage());
        NotificationTemplateProperties.WhatsAppTemplateConfig waConfig = getWhatsAppConfig(templateKey);

        // 2. Declarative config under notification.templates.whatsapp.<templateKey>
        if (waConfig != null && StringUtils.hasText(waConfig.getTemplateName())) {
            requestBody.put("type", "template");
            requestBody.put("template", buildConfiguredWhatsAppTemplate(waConfig, sms, extractedOtp));
            return requestBody;
        }

        // 3. Legacy OTP / mapped template flow
        boolean isOtpCategory = sms.getCategory() != null && Category.OTP == sms.getCategory();
        if (extractedOtp != null && isOtpCategory) {
            requestBody.put("type", "template");
            String templateName = defaultWhatsAppTemplate;
            if (templateKey != null) {
                String mappedTemplate = env.getProperty("whatsapp.template.mapping." + templateKey);
                if (StringUtils.hasText(mappedTemplate)) {
                    templateName = mappedTemplate.trim();
                }
            }
            String customParamsStr = templateKey != null
                    ? env.getProperty("whatsapp.template.params." + templateKey)
                    : null;

            NotificationTemplateProperties.WhatsAppTemplateConfig legacyConfig =
                    new NotificationTemplateProperties.WhatsAppTemplateConfig();
            legacyConfig.setTemplateName(templateName);
            legacyConfig.setLanguage(StringUtils.hasText(sms.getLanguage()) ? sms.getLanguage() : "en");
            if (StringUtils.hasText(customParamsStr)) {
                legacyConfig.setBodyParams(customParamsStr);
            } else {
                legacyConfig.setBodyParams("{otp}");
                legacyConfig.setButtonType("url");
                legacyConfig.setButtonParams("{otp}");
            }

            requestBody.put("template", buildConfiguredWhatsAppTemplate(legacyConfig, sms, extractedOtp));
            return requestBody;
        }

        // 4. Legacy whatsapp.template.mapping.<templateKey> even for non-OTP messages
        if (templateKey != null) {
            String mappedTemplate = env.getProperty("whatsapp.template.mapping." + templateKey);
            if (StringUtils.hasText(mappedTemplate)) {
                requestBody.put("type", "template");
                String customParamsStr = env.getProperty("whatsapp.template.params." + templateKey);
                NotificationTemplateProperties.WhatsAppTemplateConfig legacyConfig =
                        new NotificationTemplateProperties.WhatsAppTemplateConfig();
                legacyConfig.setTemplateName(mappedTemplate.trim());
                legacyConfig.setLanguage(StringUtils.hasText(sms.getLanguage()) ? sms.getLanguage() : "en");
                legacyConfig.setBodyParams(customParamsStr);
                requestBody.put("template", buildConfiguredWhatsAppTemplate(legacyConfig, sms, extractedOtp));
                return requestBody;
            }
        }

        // 5. Fallback to plain WhatsApp text message
        requestBody.put("type", "text");
        Map<String, String> textBody = new HashMap<>();
        String msg = sms.getMessage();
        if (msg != null) {
            msg = msg.replaceAll("(?<!\\d)(\\d{6})(?!\\d)", "*$1*");
        } else {
            msg = "";
        }
        textBody.put("body", msg);
        requestBody.put("text", textBody);
        return requestBody;
    }

    private Map<String, Object> buildExplicitTemplateBody(String templateName, String languageCode, List<String> params) {
        Map<String, Object> templateBody = new LinkedHashMap<>();
        templateBody.put("name", templateName);

        Map<String, Object> language = new HashMap<>();
        language.put("code", languageCode);
        templateBody.put("language", language);

        if (params != null && !params.isEmpty()) {
            List<Map<String, Object>> paramList = new ArrayList<>();
            for (String paramValue : params) {
                Map<String, Object> param = new HashMap<>();
                param.put("type", "text");
                param.put("text", paramValue != null ? paramValue : "");
                paramList.add(param);
            }
            Map<String, Object> component = new HashMap<>();
            component.put("type", "BODY");
            component.put("parameters", paramList);
            templateBody.put("components", Collections.singletonList(component));
        }
        return templateBody;
    }

    private Map<String, Object> buildConfiguredWhatsAppTemplate(
            NotificationTemplateProperties.WhatsAppTemplateConfig config,
            Sms sms,
            String extractedOtp) {

        Map<String, Object> templateBody = new LinkedHashMap<>();
        templateBody.put("name", config.getTemplateName());

        Map<String, Object> language = new HashMap<>();
        String lang = StringUtils.hasText(sms.getLanguage()) ? sms.getLanguage()
                : (StringUtils.hasText(config.getLanguage()) ? config.getLanguage() : "en");
        language.put("code", lang);
        templateBody.put("language", language);

        List<Map<String, Object>> components = new ArrayList<>();

        if (StringUtils.hasText(config.getBodyParams())) {
            components.add(buildComponent("body", null, null, config.getBodyParams(), sms, extractedOtp));
        } else if (sms.getParameters() != null && !sms.getParameters().isEmpty()) {
            Map<String, Object> bodyComponent = new HashMap<>();
            bodyComponent.put("type", "body");
            List<Map<String, Object>> paramsList = new ArrayList<>();
            for (String p : sms.getParameters()) {
                Map<String, Object> param = new HashMap<>();
                param.put("type", "text");
                param.put("text", p != null ? p : "");
                paramsList.add(param);
            }
            bodyComponent.put("parameters", paramsList);
            components.add(bodyComponent);
        }

        if (StringUtils.hasText(config.getButtonParams())) {
            String subType = StringUtils.hasText(config.getButtonType()) ? config.getButtonType() : "url";
            components.add(buildComponent("button", subType, "0", config.getButtonParams(), sms, extractedOtp));
        }

        if (!components.isEmpty()) {
            templateBody.put("components", components);
        }
        return templateBody;
    }

    private Map<String, Object> buildComponent(String type, String subType, String index,
                                               String pipeSeparatedParams, Sms sms, String extractedOtp) {
        Map<String, Object> component = new LinkedHashMap<>();
        component.put("type", type);
        if (subType != null) {
            component.put("sub_type", subType);
        }
        if (index != null) {
            component.put("index", index);
        }

        List<Map<String, Object>> paramsList = new ArrayList<>();
        String[] paramParts = pipeSeparatedParams.split("\\|");
        for (String part : paramParts) {
            Map<String, Object> param = new HashMap<>();
            param.put("type", "text");
            param.put("text", renderPlaceholders(part, sms, extractedOtp));
            paramsList.add(param);
        }
        component.put("parameters", paramsList);
        return component;
    }

    private NotificationTemplateProperties.SmsTemplateConfig getSmsConfig(String templateKey) {
        if (templateProperties == null || templateProperties.getSms() == null || templateKey == null) {
            return null;
        }
        return templateProperties.getSms().get(templateKey);
    }

    private NotificationTemplateProperties.WhatsAppTemplateConfig getWhatsAppConfig(String templateKey) {
        if (templateProperties == null || templateProperties.getWhatsapp() == null || templateKey == null) {
            return null;
        }
        return templateProperties.getWhatsapp().get(templateKey);
    }

    private String resolveSmsTemplateId(Sms sms, String templateKey, NotificationTemplateProperties.SmsTemplateConfig smsConfig) {
        if (StringUtils.hasText(sms.getTemplateId())) {
            return sms.getTemplateId().trim();
        }
        if (smsConfig != null && StringUtils.hasText(smsConfig.getDltTemplateId())) {
            return smsConfig.getDltTemplateId().trim();
        }
        if (templateKey != null) {
            String mappedTemplate = env.getProperty("pinnacle.sms.template.mapping." + templateKey);
            if (!StringUtils.hasText(mappedTemplate)) {
                mappedTemplate = env.getProperty("sms.template.mapping." + templateKey);
            }
            if (StringUtils.hasText(mappedTemplate)) {
                return mappedTemplate.trim();
            }
        }
        if (sms.getCategory() != null && Category.OTP == sms.getCategory()) {
            String loginTemplate = env.getProperty("pinnacle.sms.template.loginOtp");
            if (!StringUtils.hasText(loginTemplate)) {
                loginTemplate = env.getProperty("sms.template.loginOtp");
            }
            if (StringUtils.hasText(loginTemplate)) {
                return loginTemplate.trim();
            }
        }
        String defaultTemplate = env.getProperty("pinnacle.sms.template.default");
        if (!StringUtils.hasText(defaultTemplate)) {
            defaultTemplate = env.getProperty("sms.template.default");
        }
        if (!StringUtils.hasText(defaultTemplate)) {
            defaultTemplate = smsProperties.getPinnacleDefaultTemplateId();
        }
        return StringUtils.hasText(defaultTemplate) ? defaultTemplate.trim() : "";
    }

    private String resolveSmsMessage(Sms sms, String templateKey, String templateId,
                                     NotificationTemplateProperties.SmsTemplateConfig smsConfig) {
        String extractedOtp = extractOtp(sms.getMessage());

        // 1. Declarative template body
        if (smsConfig != null && StringUtils.hasText(smsConfig.getBody())) {
            return renderPlaceholders(smsConfig.getBody(), sms, extractedOtp);
        }

        String originalMsg = sms.getMessage();
        if (!StringUtils.hasText(originalMsg)) {
            return originalMsg;
        }

        // 2. Legacy OTP formatters
        String loginTemplateId = env.getProperty("pinnacle.sms.template.loginOtp", "1777179257652604066");
        String ekycOtpTemplateId = env.getProperty("pinnacle.sms.template.mapping.eKycOtpSend", "1777179257521369635");

        if (templateId.equals(loginTemplateId)
                || (sms.getCategory() != null && Category.OTP == sms.getCategory() && !templateId.equals(ekycOtpTemplateId))) {
            if (extractedOtp != null) {
                String format = env.getProperty("pinnacle.sms.format.loginOtp");
                if (StringUtils.hasText(format)) {
                    return String.format(format, extractedOtp);
                }
            }
        } else if (templateId.equals(ekycOtpTemplateId)) {
            if (extractedOtp != null) {
                String format = env.getProperty("pinnacle.sms.format.ekycOtp");
                if (StringUtils.hasText(format)) {
                    return String.format(format, extractedOtp, extractedOtp);
                }
            }
        }

        return originalMsg;
    }

    private String resolveSmsMessageType(String text, String templateId,
                                         NotificationTemplateProperties.SmsTemplateConfig smsConfig) {
        if (smsConfig != null && StringUtils.hasText(smsConfig.getMessageType())) {
            return smsConfig.getMessageType().trim();
        }
        if (StringUtils.hasText(templateId)) {
            String configuredType = env.getProperty("pinnacle.sms.type." + templateId.trim());
            if (StringUtils.hasText(configuredType)) {
                return configuredType.trim();
            }
        }
        return isTextInEnglish(text) ? "PM" : "UC";
    }

    public String renderPlaceholders(String pattern, Sms sms, String extractedOtp) {
        if (pattern == null) {
            return "";
        }
        String val = pattern;

        String otpValue = extractedOtp;
        if (otpValue == null && sms.getNamedParameters() != null) {
            otpValue = sms.getNamedParameters().get("otp");
        }
        if (otpValue == null && sms.getParameters() != null && !sms.getParameters().isEmpty()) {
            otpValue = sms.getParameters().get(0);
        }

        if (val.toLowerCase().contains("{otp}") && otpValue != null) {
            val = val.replaceAll("(?i)\\{otp\\}", Matcher.quoteReplacement(otpValue));
        }

        // Positional {1}, {2}, ... from parameters list (1-indexed)
        if (sms.getParameters() != null && !sms.getParameters().isEmpty() && val.contains("{")) {
            for (int i = 0; i < sms.getParameters().size(); i++) {
                String token = "{" + (i + 1) + "}";
                if (val.contains(token)) {
                    String replacement = sms.getParameters().get(i) != null ? sms.getParameters().get(i) : "";
                    val = val.replace(token, replacement);
                }
            }
        } else if (sms.getUsers() != null && val.contains("{")) {
            // Backward-compatible users[] positional replacement (users[0] is templateKey, users[1] is {1}, ...)
            for (int i = 1; i < sms.getUsers().length; i++) {
                String token = "{" + i + "}";
                if (val.contains(token) && sms.getUsers()[i] != null) {
                    val = val.replace(token, sms.getUsers()[i]);
                }
            }
        }

        // Named parameters {name}, {amount}, etc.
        if (sms.getNamedParameters() != null && !sms.getNamedParameters().isEmpty() && val.contains("{")) {
            for (Map.Entry<String, String> entry : sms.getNamedParameters().entrySet()) {
                String token = "{" + entry.getKey() + "}";
                if (val.contains(token) && entry.getValue() != null) {
                    val = val.replace(token, entry.getValue());
                }
            }
        }

        return val;
    }

    public String extractOtp(String message) {
        if (!StringUtils.hasText(message)) {
            return null;
        }
        Matcher matcher = OTP_PATTERN.matcher(message);
        return matcher.find() ? matcher.group(1) : null;
    }

    private boolean isTextInEnglish(String text) {
        if (!StringUtils.hasText(text)) {
            return true;
        }
        for (char c : text.toCharArray()) {
            if (c > 127) {
                return false;
            }
        }
        return true;
    }
}
