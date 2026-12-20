package com.voteguard.security;

import java.security.SecureRandom;
import java.security.MessageDigest;
import java.nio.charset.StandardCharsets;
import java.util.HexFormat;
import java.util.Locale;

public final class RecoveryCodeSupport {
    private static final SecureRandom RANDOM = new SecureRandom();
    public static final int CODE_COUNT = 8;
    private RecoveryCodeSupport() {}

    public static String generate() {
        byte[] random = new byte[12]; // 96 bits of random entropy
        RANDOM.nextBytes(random);
        String hex = HexFormat.of().withUpperCase().formatHex(random);
        return String.join("-", hex.substring(0,4), hex.substring(4,8), hex.substring(8,12),
                hex.substring(12,16), hex.substring(16,20), hex.substring(20,24));
    }

    public static String hash(String code) {
        String normalized = code.trim().replace("-", "").toUpperCase(Locale.ROOT);
        if (!normalized.matches("[0-9A-F]{24}")) throw new IllegalArgumentException("Invalid recovery code format.");
        return TokenSupport.sha256(normalized);
    }

    public static boolean matches(String codeHash, String storedHash) {
        return MessageDigest.isEqual(codeHash.getBytes(StandardCharsets.US_ASCII),
                storedHash.getBytes(StandardCharsets.US_ASCII));
    }
}
