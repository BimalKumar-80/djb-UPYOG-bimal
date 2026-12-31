package org.egov.pg.service.gateways.nttdata;

import lombok.extern.slf4j.Slf4j;

import java.util.HexFormat;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;

@Slf4j
class NttdataUtils {

    private NttdataUtils() {
    }

    static String buildHash(String payload) throws NoSuchAlgorithmException {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(payload.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().withUpperCase().formatHex(hash);
    }

}
