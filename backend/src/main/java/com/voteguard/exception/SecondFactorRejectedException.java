package com.voteguard.exception;

import org.springframework.http.HttpStatus;

// Transaction settings intentionally commit failed-attempt counters when this is thrown.
public class SecondFactorRejectedException extends ApiException {
    public SecondFactorRejectedException(HttpStatus status, String code, String message) {
        super(status, code, message);
    }
}
