package com.voteguard.security;

import com.voteguard.exception.ApiException;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import static org.junit.jupiter.api.Assertions.*;

class AuthRateLimiterTest {
    @Test void limitsLoginByEmailEvenWhenSourceAddressChanges() {
        var limiter = new AuthRateLimiter();
        for (int i = 0; i < 5; i++) limiter.login("one@example.test", "address-" + i);
        var failure = assertThrows(ApiException.class,
                () -> limiter.login("one@example.test", "new-address"));
        assertEquals(HttpStatus.TOO_MANY_REQUESTS, failure.getStatus());
        assertEquals("RATE_LIMITED", failure.getCode());
        assertDoesNotThrow(() -> limiter.login("two@example.test", "new-address"));
    }

    @Test void limitsSecondFactorAttemptsAcrossAddresses() {
        var limiter = new AuthRateLimiter();
        for (int i = 0; i < 10; i++) limiter.secondFactor(42L, "address-" + i);
        assertEquals("RATE_LIMITED", assertThrows(ApiException.class,
                () -> limiter.secondFactor(42L, "new-address")).getCode());
        assertDoesNotThrow(() -> limiter.secondFactor(43L, "new-address"));
    }

    @Test void limitsRegistrationByAddress() {
        var limiter = new AuthRateLimiter();
        for (int i = 0; i < 10; i++) limiter.registration("same-address");
        assertEquals(HttpStatus.TOO_MANY_REQUESTS,
                assertThrows(ApiException.class, () -> limiter.registration("same-address")).getStatus());
        assertDoesNotThrow(() -> limiter.registration("another-address"));
    }
}
