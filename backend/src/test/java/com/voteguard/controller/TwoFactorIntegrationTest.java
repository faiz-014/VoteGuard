package com.voteguard.controller;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.voteguard.repository.*;
import com.voteguard.security.TokenSupport;
import com.voteguard.security.TotpEngine;
import java.time.Instant;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
@EnabledIfEnvironmentVariable(named = "VG_RUN_DB_TESTS", matches = "true")
class TwoFactorIntegrationTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper mapper;
    @Autowired TotpEngine totp;
    @Autowired AuthCredentialRepository credentials;
    @Autowired UserAccountRepository users;
    @Autowired AuthChallengeRepository challenges;
    @Autowired RecoveryCodeRepository recovery;

    @Test void enrollVerifyReplayRecoverAndLogout() throws Exception {
        String unique = UUID.randomUUID().toString();
        String email = "totp-" + unique + "@example.test";
        String password = "Module4-Test-Password!";
        JsonNode registration = postJson("/api/auth/register", Map.of("fullName", "Test Voter",
                "email", email, "studentId", unique, "password", password,
                "confirmPassword", password), 201);
        String enrollment = registration.path("challengeToken").asText();
        JsonNode setup = postJson("/api/auth/totp/setup", Map.of("challengeToken", enrollment), 200);
        String secret = setup.path("secret").asText();
        assertTrue(setup.path("qrCodeDataUrl").asText().startsWith("data:image/png;base64,"));
        // Current step for enrollment, next step for login (accepted clock tolerance).
        String enrollmentCode = totp.codeAt(secret, Instant.now());
        JsonNode enabled = postJson("/api/auth/totp/enable",
                Map.of("challengeToken", enrollment, "code", enrollmentCode), 200);
        assertTrue(enabled.path("twoFactorEnabled").asBoolean());
        assertEquals(8, enabled.path("recoveryCodes").size());
        assertTrue(enabled.path("accessToken").isMissingNode());
        var user = users.findByEmailIgnoreCase(email).orElseThrow();
        var credential = credentials.findById(user.getId()).orElseThrow();
        assertTrue(credential.isTotpEnabled());
        assertTrue(credential.getTotpSecretEncrypted().startsWith("v1:"));
        assertFalse(credential.getTotpSecretEncrypted().contains(secret));

        String login = login(email, password);
        postJson("/api/auth/verify-otp", Map.of("challengeToken", login, "code", enrollmentCode), 401);
        assertEquals(1, challenges.findAll().stream().filter(c -> c.getTokenHash().equals(TokenSupport.sha256(login)))
                .findFirst().orElseThrow().getFailedAttempts());
        String current = totp.codeAt(secret, Instant.now().plusSeconds(30));
        JsonNode authentication = postJson("/api/auth/verify-otp", Map.of("challengeToken", login, "code", current), 200);
        String bearer = authentication.path("accessToken").asText();
        assertFalse(bearer.isBlank());
        mvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + bearer))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.approvalStatus").value("PENDING"));
        mvc.perform(get("/api/voter/profile").header("Authorization", "Bearer " + bearer))
                .andExpect(status().isForbidden());
        postJson("/api/auth/verify-otp", Map.of("challengeToken", login, "code", current), 401);
        mvc.perform(post("/api/auth/logout").header("Authorization", "Bearer " + bearer))
                .andExpect(status().isOk());
        mvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + bearer))
                .andExpect(status().isUnauthorized());

        String backup = enabled.path("recoveryCodes").get(0).asText();
        JsonNode recovered = postJson("/api/auth/recover",
                Map.of("challengeToken", login(email,password), "recoveryCode", backup), 200);
        assertFalse(recovered.path("accessToken").asText().isBlank());
        postJson("/api/auth/recover", Map.of("challengeToken", login(email,password), "recoveryCode", backup), 401);
        assertEquals(7, recovery.findByUser_IdAndUsedAtIsNull(user.getId()).size());
    }

    private String login(String email, String password) throws Exception {
        JsonNode result = postJson("/api/auth/login", Map.of("email", email, "password", password), 200);
        assertEquals("TOTP_VERIFICATION", result.path("nextStep").asText());
        return result.path("challengeToken").asText();
    }

    private JsonNode postJson(String path, Map<String, String> body, int status) throws Exception {
        byte[] response = mvc.perform(post(path).contentType("application/json")
                .content(mapper.writeValueAsBytes(body))).andExpect(status().is(status))
                .andReturn().getResponse().getContentAsByteArray();
        return mapper.readTree(response).path("data");
    }
}
