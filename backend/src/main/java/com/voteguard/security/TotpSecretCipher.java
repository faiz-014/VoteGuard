package com.voteguard.security;

import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.SecureRandom;
import java.util.Base64;
import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

@Component
public class TotpSecretCipher {
    private static final String PREFIX = "v1:";
    private static final int IV_LENGTH = 12;
    private static final SecureRandom RANDOM = new SecureRandom();
    private final SecretKeySpec key;

    public TotpSecretCipher(@Value("${voteguard.auth.totp-encryption-key-base64}") String encodedKey) {
        final byte[] bytes;
        try {
            bytes = Base64.getDecoder().decode(encodedKey);
        } catch (IllegalArgumentException ex) {
            throw new IllegalStateException("VG_TOTP_ENCRYPTION_KEY_BASE64 must be valid Base64.");
        }
        if (bytes.length != 32) {
            throw new IllegalStateException("VG_TOTP_ENCRYPTION_KEY_BASE64 must decode to exactly 32 random bytes.");
        }
        this.key = new SecretKeySpec(bytes, "AES");
    }

    public String encrypt(String base32Secret, long userId) {
        byte[] iv = new byte[IV_LENGTH];
        RANDOM.nextBytes(iv);
        try {
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, key, new GCMParameterSpec(128, iv));
            cipher.updateAAD(aad(userId));
            byte[] ciphertext = cipher.doFinal(base32Secret.getBytes(StandardCharsets.US_ASCII));
            byte[] packed = new byte[iv.length + ciphertext.length];
            System.arraycopy(iv, 0, packed, 0, iv.length);
            System.arraycopy(ciphertext, 0, packed, iv.length, ciphertext.length);
            return PREFIX + Base64.getEncoder().encodeToString(packed);
        } catch (GeneralSecurityException ex) {
            throw new IllegalStateException("Unable to encrypt authenticator secret.");
        }
    }

    public String decrypt(String encrypted, long userId) {
        try {
            if (encrypted == null || !encrypted.startsWith(PREFIX)) throw new IllegalArgumentException();
            byte[] packed = Base64.getDecoder().decode(encrypted.substring(PREFIX.length()));
            if (packed.length <= IV_LENGTH + 16) throw new IllegalArgumentException();
            byte[] iv = java.util.Arrays.copyOfRange(packed, 0, IV_LENGTH);
            byte[] ciphertext = java.util.Arrays.copyOfRange(packed, IV_LENGTH, packed.length);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE, key, new GCMParameterSpec(128, iv));
            cipher.updateAAD(aad(userId));
            return new String(cipher.doFinal(ciphertext), StandardCharsets.US_ASCII);
        } catch (GeneralSecurityException | IllegalArgumentException ex) {
            throw new IllegalStateException("Unable to decrypt authenticator secret. Check the saved TOTP encryption key.");
        }
    }

    private byte[] aad(long userId) {
        return ("voteguard:totp:v1:" + userId).getBytes(StandardCharsets.US_ASCII);
    }
}
