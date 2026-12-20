package com.voteguard.security;

import java.security.SecureRandom;
import java.util.Base64;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class TotpSecretCipherTest {
    private TotpSecretCipher newCipher() {
        byte[] key = new byte[32];
        new SecureRandom().nextBytes(key);
        return new TotpSecretCipher(Base64.getEncoder().encodeToString(key));
    }

    @Test void encryptionIsRandomizedAndBoundToUser() {
        TotpSecretCipher cipher = newCipher();
        String secret = new TotpEngine().generateSecret();
        String ciphertext = cipher.encrypt(secret, 7);
        assertTrue(ciphertext.startsWith("v1:"));
        assertFalse(ciphertext.contains(secret));
        assertNotEquals(ciphertext, cipher.encrypt(secret, 7));
        assertEquals(secret, cipher.decrypt(ciphertext, 7));
        assertThrows(IllegalStateException.class, () -> cipher.decrypt(ciphertext, 8));
        assertThrows(IllegalStateException.class, () -> newCipher().decrypt(ciphertext, 7));
    }

    @Test void recoveryCodesHaveStableHashAndHighEntropy() {
        String first = RecoveryCodeSupport.generate();
        String second = RecoveryCodeSupport.generate();
        assertTrue(first.matches("[A-F0-9]{4}(-[A-F0-9]{4}){5}"));
        assertNotEquals(first, second);
        assertEquals(64, RecoveryCodeSupport.hash(first).length());
        assertEquals(RecoveryCodeSupport.hash(first), RecoveryCodeSupport.hash(first.replace("-", "").toLowerCase()));
        assertFalse(RecoveryCodeSupport.matches(RecoveryCodeSupport.hash(first), RecoveryCodeSupport.hash(second)));
    }

    @Test void qrContainsPngAndCorrectUri() {
        TotpQr qr = new TotpQr();
        String secret = new TotpEngine().generateSecret();
        String uri = qr.uri("demo@example.test", secret);
        assertTrue(uri.startsWith("otpauth://totp/VoteGuard:"));
        assertTrue(uri.contains("secret=" + secret));
        String png = qr.dataUrl(uri);
        assertTrue(png.startsWith("data:image/png;base64,iVBOR"));
    }
}
