package com.voteguard.security;

import com.voteguard.exception.ApiException;
import org.springframework.http.HttpStatus;
import java.nio.charset.StandardCharsets;

public final class PasswordPolicy {
    private PasswordPolicy() {}

    public static boolean acceptableInput(String password) {
        return password != null && !password.isBlank() && password.indexOf(0) < 0
                && password.getBytes(StandardCharsets.UTF_8).length <= 72;
    }

    public static void requireNewPassword(String password) {
        if (!acceptableInput(password) || password.codePointCount(0, password.length()) < 12) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_PASSWORD",
                    "Password must contain at least 12 characters and at most 72 UTF-8 bytes.");
        }
    }
}
