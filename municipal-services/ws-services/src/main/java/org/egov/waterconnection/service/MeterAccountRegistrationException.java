package org.egov.waterconnection.service;

public class MeterAccountRegistrationException extends RuntimeException {

    private static final long serialVersionUID = 1L;

    public MeterAccountRegistrationException(String message) {
        super(message);
    }

    public MeterAccountRegistrationException(String message, Throwable cause) {
        super(message, cause);
    }
}
