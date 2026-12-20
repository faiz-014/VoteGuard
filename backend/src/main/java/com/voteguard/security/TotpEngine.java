package com.voteguard.security;

import com.eatthepath.otp.TimeBasedOneTimePasswordGenerator;
import java.nio.charset.StandardCharsets;
import java.security.InvalidKeyException;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Locale;
import java.util.OptionalLong;
import javax.crypto.spec.SecretKeySpec;
import org.apache.commons.codec.binary.Base32;
import org.springframework.stereotype.Component;

@Component
public class TotpEngine {
    public static final int PERIOD_SECONDS = 30;
    private static final SecureRandom RANDOM = new SecureRandom();
    private final TimeBasedOneTimePasswordGenerator generator = new TimeBasedOneTimePasswordGenerator();

    public String generateSecret() {
        byte[] bytes = new byte[20]; // 160-bit random TOTP key
        RANDOM.nextBytes(bytes);
        return new Base32().encodeToString(bytes).replace("=", "");
    }

    public String codeAt(String base32Secret, Instant instant) {
        if (base32Secret == null || !base32Secret.matches("[A-Z2-7]{32}")) {
            throw new IllegalArgumentException("Invalid TOTP secret format.");
        }
        byte[] bytes = new Base32().decode(base32Secret);
        try {
            return generator.generateOneTimePasswordString(
                    new SecretKeySpec(bytes, generator.getAlgorithm()), instant, Locale.ROOT);
        } catch (InvalidKeyException ex) {
            throw new IllegalStateException("Invalid authenticator key.");
        }
    }

    public OptionalLong matchingStep(String secret, String suppliedCode, Instant now) {
        if (suppliedCode == null || !suppliedCode.matches("[0-9]{6}")) return OptionalLong.empty();
        long current = Math.floorDiv(now.getEpochSecond(), PERIOD_SECONDS);
        // Accept current, one previous or one next time step for small clock differences.
        for (long offset : new long[]{0, -1, 1}) {
            long step = current + offset;
            if (step < 0) continue;
            String expected = codeAt(secret, Instant.ofEpochSecond(step * PERIOD_SECONDS));
            if (MessageDigest.isEqual(expected.getBytes(StandardCharsets.US_ASCII),
                    suppliedCode.getBytes(StandardCharsets.US_ASCII))) return OptionalLong.of(step);
        }
        return OptionalLong.empty();
    }

    public boolean notReplayed(long step, Long lastAcceptedStep) {
        return lastAcceptedStep == null || step > lastAcceptedStep;
    }
}
