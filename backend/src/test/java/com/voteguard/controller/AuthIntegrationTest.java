package com.voteguard.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.voteguard.enums.*;
import com.voteguard.repository.*;
import com.voteguard.security.TokenSupport;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
@EnabledIfEnvironmentVariable(named = "VG_RUN_DB_TESTS", matches = "true")
class AuthIntegrationTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper mapper;
    @Autowired UserAccountRepository users;
    @Autowired AuthCredentialRepository credentials;
    @Autowired AuthChallengeRepository challenges;
    @Autowired PasswordEncoder encoder;

    @Test void registrationAndLoginNeverIssueJwtBeforeTotp() throws Exception {
        String unique = UUID.randomUUID().toString();
        String email = "voter-" + unique + "@example.test";
        String password = "Test-only-password-123";
        String request = mapper.writeValueAsString(Map.of("fullName", "Test Voter", "email", email,
                "studentId", unique, "password", password, "confirmPassword", password, "role", "ADMIN"));
        String body = mvc.perform(post("/api/auth/register").contentType("application/json").content(request))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.nextStep").value("TOTP_ENROLLMENT"))
                .andExpect(jsonPath("$.data.accessToken").doesNotExist())
                .andReturn().getResponse().getContentAsString();
        var user = users.findByEmailIgnoreCase(email).orElseThrow();
        assertEquals(Role.VOTER, user.getRole());
        assertEquals(ApprovalStatus.PENDING, user.getApprovalStatus());
        var credential = credentials.findById(user.getId()).orElseThrow();
        assertNotEquals(password, credential.getPasswordHash());
        assertTrue(encoder.matches(password, credential.getPasswordHash()));
        assertFalse(credential.isTotpEnabled());
        String raw = mapper.readTree(body).path("data").path("challengeToken").asText();
        assertTrue(challenges.findAll().stream().anyMatch(c -> c.getTokenHash().equals(TokenSupport.sha256(raw))));
        mvc.perform(post("/api/auth/login").contentType("application/json")
                .content(mapper.writeValueAsString(Map.of("email", email, "password", password))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.nextStep").value("TOTP_ENROLLMENT"))
                .andExpect(jsonPath("$.data.accessToken").doesNotExist());
        mvc.perform(post("/api/auth/login").contentType("application/json")
                .content(mapper.writeValueAsString(Map.of("email", email, "password", "incorrect-pass"))))
                .andExpect(status().isUnauthorized());
        mvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + raw))
                .andExpect(status().isUnauthorized());
        mvc.perform(get("/api/admin/dashboard")).andExpect(status().isUnauthorized());
    }
}
