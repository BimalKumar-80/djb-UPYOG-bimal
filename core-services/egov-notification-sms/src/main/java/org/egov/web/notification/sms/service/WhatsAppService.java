package org.egov.web.notification.sms.service;

import lombok.extern.slf4j.Slf4j;
import org.apache.http.client.config.RequestConfig;
import org.apache.http.config.RegistryBuilder;
import org.apache.http.conn.socket.ConnectionSocketFactory;
import org.apache.http.conn.socket.PlainConnectionSocketFactory;
import org.apache.http.conn.ssl.NoopHostnameVerifier;
import org.apache.http.conn.ssl.SSLConnectionSocketFactory;
import org.apache.http.impl.client.CloseableHttpClient;
import org.apache.http.impl.client.HttpClients;
import org.apache.http.impl.conn.PoolingHttpClientConnectionManager;
import org.egov.web.notification.sms.config.SMSProperties;
import org.egov.web.notification.sms.consumer.contract.WhatsAppRequest;
import org.egov.web.notification.sms.models.Sms;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.env.Environment;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.http.client.HttpComponentsClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;

import javax.annotation.PostConstruct;
import javax.net.ssl.SSLContext;
import javax.net.ssl.TrustManager;
import javax.net.ssl.X509TrustManager;
import java.security.cert.X509Certificate;
import java.util.Map;

@Service
@Slf4j
public class WhatsAppService {

    @Autowired
    private RestTemplate restTemplate;

    @Autowired
    private Environment env;

    @Value("${whatsapp.url:}")
    private String whatsappUrl;

    @Value("${whatsapp.template.default:djb_portal_otp_verification}")
    private String defaultWhatsAppTemplate;

    @Value("${whatsapp.apikey:}")
    private String whatsappApikey;

    @Value("${whatsapp.connect.timeout:5000}")
    private int connectTimeout;

    @Value("${whatsapp.socket.timeout:10000}")
    private int socketTimeout;

    @Autowired
    private SMSProperties smsProperties;

    @Autowired(required = false)
    private NotificationTemplateService templateService;

    private RestTemplate secureRestTemplate;

    @PostConstruct
    public void init() {
        try {
            TrustManager[] trustAllCerts = new TrustManager[]{
                new X509TrustManager() {
                    public X509Certificate[] getAcceptedIssuers() { return new X509Certificate[0]; }
                    public void checkClientTrusted(X509Certificate[] certs, String authType) {}
                    public void checkServerTrusted(X509Certificate[] certs, String authType) {}
                }
            };
            SSLContext sslContext = SSLContext.getInstance("TLS");
            sslContext.init(null, trustAllCerts, new java.security.SecureRandom());

            SSLConnectionSocketFactory csf = new SSLConnectionSocketFactory(
                    sslContext,
                    NoopHostnameVerifier.INSTANCE
            );

            PoolingHttpClientConnectionManager connectionManager = new PoolingHttpClientConnectionManager(
                    RegistryBuilder.<ConnectionSocketFactory>create()
                            .register("http", PlainConnectionSocketFactory.getSocketFactory())
                            .register("https", csf)
                            .build()
            );
            connectionManager.setMaxTotal(200);
            connectionManager.setDefaultMaxPerRoute(50);

            RequestConfig requestConfig = RequestConfig.custom()
                    .setConnectTimeout(connectTimeout)
                    .setSocketTimeout(socketTimeout)
                    .setConnectionRequestTimeout(3000)
                    .build();

            CloseableHttpClient httpClient = HttpClients.custom()
                    .setConnectionManager(connectionManager)
                    .setSSLSocketFactory(csf)
                    .setSSLHostnameVerifier(NoopHostnameVerifier.INSTANCE)
                    .setDefaultRequestConfig(requestConfig)
                    .build();

            HttpComponentsClientHttpRequestFactory requestFactory = new HttpComponentsClientHttpRequestFactory();
            requestFactory.setHttpClient(httpClient);
            requestFactory.setConnectTimeout(connectTimeout);
            requestFactory.setReadTimeout(socketTimeout);
            this.secureRestTemplate = new RestTemplate(requestFactory);
            log.info("Initialized dedicated secure RestTemplate for WhatsApp with connectTimeout={}ms, socketTimeout={}ms", connectTimeout, socketTimeout);
        } catch (Exception e) {
            log.error("Failed to initialize secure RestTemplate for WhatsApp, falling back to default pooling RestTemplate", e);
            if (this.restTemplate != null) {
                this.secureRestTemplate = this.restTemplate;
            } else {
                HttpComponentsClientHttpRequestFactory fallbackFactory = new HttpComponentsClientHttpRequestFactory();
                fallbackFactory.setConnectTimeout(connectTimeout);
                fallbackFactory.setReadTimeout(socketTimeout);
                this.secureRestTemplate = new RestTemplate(fallbackFactory);
            }
        }
    }

    public void sendWhatsAppTemplate(WhatsAppRequest request) {
        if (request == null) {
            log.error("WhatsAppRequest is null");
            return;
        }
        sendWhatsApp(request.toDomain());
    }

    public void sendWhatsApp(Sms sms) {
        if (whatsappUrl == null || whatsappUrl.isEmpty()) {
            log.warn("WhatsApp URL is not configured. Skipping WhatsApp message.");
            return;
        }

        if (sms == null || !sms.isValid()) {
            log.error(String.format("WhatsApp message %s is not valid", sms));
            return;
        }

        if (sms.isExpired()) {
            log.info("WhatsApp message to {} is expired (expiryTime={}), skipping.", sms.getMobileNumber(), sms.getExpiryTime());
            return;
        }

        if (smsProperties.isNumberBlacklisted(sms.getMobileNumber())) {
            log.error(String.format("WhatsApp to %s is blacklisted", sms.getMobileNumber()));
            return;
        }

        if (!smsProperties.isNumberWhitelisted(sms.getMobileNumber())) {
            log.error(String.format("WhatsApp to %s is not in whitelist", sms.getMobileNumber()));
            return;
        }

        log.info("Sending WhatsApp message to {}", sms.getMobileNumber());
        try {
            NotificationTemplateService resolver = getOrCreateTemplateService();
            Map<String, Object> requestBody = resolver.buildWhatsAppPayload(sms);
            if (requestBody == null || requestBody.isEmpty()) {
                log.info("No WhatsApp template resolved for mobile {}. Skipping WhatsApp message.", sms.getMobileNumber());
                return;
            }

            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_JSON);
            headers.set("apikey", whatsappApikey);

            HttpEntity<Map<String, Object>> entity = new HttpEntity<>(requestBody, headers);
            RestTemplate client = secureRestTemplate != null ? secureRestTemplate : restTemplate;

            ResponseEntity<String> response = client.exchange(
                    whatsappUrl,
                    HttpMethod.POST,
                    entity,
                    String.class
            );

            log.info("WhatsApp API response status: {}, body: {}", response.getStatusCode(), response.getBody());
            if (!response.getStatusCode().is2xxSuccessful()) {
                throw new RuntimeException("WhatsApp gateway returned non-2xx status: " + response.getStatusCode());
            }
        } catch (Exception e) {
            log.error("Error occurred while sending WhatsApp message to {}: {}", sms.getMobileNumber(), e.getMessage(), e);
            throw new RuntimeException("WhatsApp dispatch failed: " + e.getMessage(), e);
        }
    }

    private NotificationTemplateService getOrCreateTemplateService() {
        if (this.templateService != null) {
            return this.templateService;
        }
        return new NotificationTemplateService(this.env, this.smsProperties, this.defaultWhatsAppTemplate);
    }
}
