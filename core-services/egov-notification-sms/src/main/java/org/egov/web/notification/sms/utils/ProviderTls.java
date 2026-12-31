package org.egov.web.notification.sms.utils;

import org.apache.hc.client5.http.ssl.DefaultClientTlsStrategy;
import org.apache.hc.client5.http.ssl.NoopHostnameVerifier;
import org.apache.hc.client5.http.ssl.TlsSocketStrategy;
import org.apache.hc.core5.ssl.SSLContexts;

import java.security.GeneralSecurityException;

/** Secure connection to the SMS and WhatsApp providers. */
public final class ProviderTls {

    private ProviderTls() {
    }

    /**
     * @param verifyCertificate true: the provider must show a valid certificate for its own address. false: any
     *                          certificate is accepted, only for a provider whose certificate is broken
     */
    public static TlsSocketStrategy strategy(boolean verifyCertificate) throws GeneralSecurityException {
        if (verifyCertificate) {
            return new DefaultClientTlsStrategy(SSLContexts.createDefault());
        }
        return new DefaultClientTlsStrategy(SSLContexts.custom().loadTrustMaterial(null, (chain, authType) -> true).build(),
                NoopHostnameVerifier.INSTANCE);
    }
}
