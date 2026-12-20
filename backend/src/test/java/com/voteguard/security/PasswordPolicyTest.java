package com.voteguard.security;

import com.voteguard.exception.ApiException;
import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import static org.junit.jupiter.api.Assertions.*;

class PasswordPolicyTest {
    @Test void rejectsShortOrOverlongPasswords() {
        assertThrows(ApiException.class, () -> PasswordPolicy.requireNewPassword("short"));
        assertThrows(ApiException.class, () -> PasswordPolicy.requireNewPassword("é".repeat(37)));
        assertFalse(PasswordPolicy.acceptableInput("abc\0def"));
    }

    @Test void bcryptHashesAndVerifiesWithoutStoringPlaintext() {
        BCryptPasswordEncoder bcrypt = new BCryptPasswordEncoder(4); // test only
        String password = "Unit-test-password-123";
        String hash = bcrypt.encode(password);
        assertNotEquals(password, hash);
        assertTrue(bcrypt.matches(password, hash));
        assertFalse(bcrypt.matches("wrong-password", hash));
        assertNotEquals(hash, bcrypt.encode(password));
    }

    @Test void challengeTokenIsHighEntropyAndHashHasExpectedLength() {
        String first = TokenSupport.randomToken();
        String second = TokenSupport.randomToken();
        assertNotEquals(first, second);
        assertEquals(43, first.length());
        assertEquals(64, TokenSupport.sha256(first).length());
    }

    @Test void rateLimitBlocksTheSixthLoginAttempt() {
        AuthRateLimiter limiter = new AuthRateLimiter();
        for (int i = 0; i < 5; i++) limiter.login("test@example.test", "127.0.0.1");
        ApiException ex = assertThrows(ApiException.class, () -> limiter.login("test@example.test", "127.0.0.1"));
        assertEquals(429, ex.getStatus().value());
    }
}
