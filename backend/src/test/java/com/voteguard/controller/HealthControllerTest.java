package com.voteguard.controller;

import org.junit.jupiter.api.Test;
import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class HealthControllerTest {
    @Test
    void publicReadinessReportsOnlyAggregateStatus() {
        JdbcTemplate jdbc = mock(JdbcTemplate.class);
        when(jdbc.queryForObject("SELECT 1", Integer.class)).thenReturn(1);
        var response = new HealthController(jdbc).health();
        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertEquals(Map.of("status", "UP"), response.getBody());
        assertTrue(response.getHeaders().getCacheControl().contains("no-store"));
    }

    @Test
    void publicReadinessFailureDoesNotLeakDatabaseDetails() {
        JdbcTemplate jdbc = mock(JdbcTemplate.class);
        when(jdbc.queryForObject("SELECT 1", Integer.class))
                .thenThrow(new DataAccessResourceFailureException("private database detail"));
        var response = new HealthController(jdbc).health();
        assertEquals(HttpStatus.SERVICE_UNAVAILABLE, response.getStatusCode());
        assertEquals(Map.of("status", "DOWN"), response.getBody());
    }

    @Test
    void adminHealthReportsOnlyComponentStates() {
        JdbcTemplate jdbc = mock(JdbcTemplate.class);
        when(jdbc.queryForObject("SELECT 1", Integer.class)).thenReturn(1);
        var controller = new HealthController(jdbc);
        assertEquals(Map.of("backend", "UP", "database", "UP"),
                controller.systemStatus().getBody().data());
        when(jdbc.queryForObject("SELECT 1", Integer.class))
                .thenThrow(new DataAccessResourceFailureException("private database detail"));
        assertEquals(Map.of("backend", "UP", "database", "DOWN"),
                controller.systemStatus().getBody().data());
    }
}
