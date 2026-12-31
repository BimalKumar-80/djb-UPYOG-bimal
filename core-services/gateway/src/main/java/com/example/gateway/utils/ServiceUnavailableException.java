package com.example.gateway.utils;

/** A service or Redis, needed to check a request, did not answer. The caller gets 503 and can try again. */
public class ServiceUnavailableException extends RuntimeException {

    public ServiceUnavailableException(String message, Throwable cause) {
        super(message, cause);
    }
}
