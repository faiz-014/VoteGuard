package com.voteguard.security;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import org.apache.commons.codec.binary.Base32;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class TotpEngineTest {
    private final TotpEngine engine = new TotpEngine();

    @Test void rfcVectorAndReplayCheck() {
        // Public RFC test vector, never an actual account's secret.
        String secret = new Base32().encodeToString("12345678901234567890".getBytes(StandardCharsets.US_ASCII));
        Instant instant = Instant.ofEpochSecond(59);
        assertEquals("287082", engine.codeAt(secret, instant));
        long step = engine.matchingStep(secret, "287082", instant).orElseThrow();
        assertEquals(1L, step);
        assertTrue(engine.notReplayed(step, null));
        assertFalse(engine.notReplayed(step, step));
        assertFalse(engine.notReplayed(step - 1, step));
        assertTrue(engine.notReplayed(step + 1, step));
        assertTrue(engine.matchingStep(secret, "287082", instant.plusSeconds(30)).isPresent());
        assertTrue(engine.matchingStep(secret, "not-an-otp", instant).isEmpty());
    }

    @Test void generatesRandomBase32SecretAndSixDigits() {
        String secret = engine.generateSecret();
        assertTrue(secret.matches("[A-Z2-7]{32}"));
        assertNotEquals(secret, engine.generateSecret());
        assertTrue(engine.codeAt(secret, Instant.now()).matches("[0-9]{6}"));
    }
}
