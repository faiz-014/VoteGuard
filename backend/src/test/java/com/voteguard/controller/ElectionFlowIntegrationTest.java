package com.voteguard.controller;

import com.fasterxml.jackson.databind.*;
import com.voteguard.entity.*;
import com.voteguard.enums.*;
import com.voteguard.repository.*;
import java.time.*;
import java.util.*;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.web.servlet.*;
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders;
import org.springframework.transaction.annotation.Transactional;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Import(ElectionFlowIntegrationTest.TestTime.class)
@Transactional
@EnabledIfEnvironmentVariable(named="VG_RUN_DB_TESTS",matches="true")
class ElectionFlowIntegrationTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper mapper;
    @Autowired UserAccountRepository users;
    @Autowired AuthCredentialRepository credentials;
    @Autowired BallotRepository ballots;
    @Autowired VoterParticipationRepository participation;
    @Autowired MutableClock clock;
    private Long adminId,voterId;

    @Test void approvalScheduleVoteClosePublish() throws Exception {
        clock.time=Instant.parse("2030-01-01T10:00:00Z");
        adminId=fixture(Role.ADMIN,ApprovalStatus.APPROVED);
        voterId=fixture(Role.VOTER,ApprovalStatus.PENDING);
        call("PATCH","/api/admin/voters/"+voterId+"/status",Map.of("status","APPROVED"),adminId,"ADMIN",200);
        var schedule=Map.of("title","Integration Test Election","description","Synthetic test only",
                "startAt",clock.instant().plusSeconds(120).toString(),"endAt",clock.instant().plusSeconds(1200).toString());
        long electionId=call("POST","/api/admin/elections",schedule,adminId,"ADMIN",201).path("id").asLong();
        String route="/api/admin/elections/"+electionId;
        String voterRoute="/api/voter/elections/"+electionId;
        long candidateId=call("POST",route+"/candidates",Map.of("fullName","Candidate A","designation","President","biography","Synthetic test"),adminId,"ADMIN",201).path("id").asLong();
        call("POST",route+"/candidates",Map.of("fullName","Candidate B","designation","President","biography","Synthetic test"),adminId,"ADMIN",201);
        call("PUT",route+"/eligibility",Map.of("voterIds",List.of(voterId)),adminId,"ADMIN",200);
        call("POST",route+"/schedule",null,adminId,"ADMIN",200);
        call("POST",voterRoute+"/vote",Map.of("candidateId",candidateId),voterId,"VOTER",409);
        clock.time=clock.time.plusSeconds(121);
        call("GET",route+"/results",null,adminId,"ADMIN",409);
        call("POST",route+"/candidates",Map.of("fullName","Late","designation","President","biography","No"),adminId,"ADMIN",409);
        call("POST",voterRoute+"/vote",Map.of("candidateId",999999999L),voterId,"VOTER",400);
        JsonNode receipt=call("POST",voterRoute+"/vote",Map.of("candidateId",candidateId),voterId,"VOTER",201);
        assertTrue(receipt.path("voted").asBoolean());
        assertTrue(receipt.path("candidateId").isMissingNode());
        call("POST",voterRoute+"/vote",Map.of("candidateId",candidateId),voterId,"VOTER",409);
        assertEquals(1,ballots.countByElection_Id(electionId));
        assertEquals(1,participation.countByElection_Id(electionId));
        call("GET",voterRoute+"/results",null,voterId,"VOTER",409);
        call("POST",route+"/close",null,adminId,"ADMIN",200);
        call("GET",voterRoute+"/results",null,voterId,"VOTER",409);
        JsonNode finalResults=call("POST",route+"/publish",null,adminId,"ADMIN",200);
        assertEquals("WINNER",finalResults.path("outcome").asText());
        assertEquals(1,finalResults.path("totalVotes").asInt());
        assertEquals(candidateId,finalResults.path("leadingCandidateIds").get(0).asLong());
        call("GET",voterRoute+"/results",null,voterId,"VOTER",200);
        call("GET","/api/admin/dashboard",null,voterId,"VOTER",403);
    }

    private Long fixture(Role role,ApprovalStatus status){
        String unique=UUID.randomUUID().toString();UserAccount u=new UserAccount();
        u.setFullName("Integration Test");u.setEmail(unique+"@example.test");u.setRole(role);u.setApprovalStatus(status);
        if(role==Role.VOTER)u.setStudentId(unique);
        u=users.saveAndFlush(u);
        AuthCredential credential=new AuthCredential();credential.setUser(u);
        credential.setPasswordHash("test-fixture-unused");credential.setTotpEnabled(true);
        credentials.saveAndFlush(credential);return u.getId();
    }

    private JsonNode call(String method,String path,Object body,Long subject,String role,int expected)throws Exception{
        var request=MockMvcRequestBuilders.request(org.springframework.http.HttpMethod.valueOf(method),path)
                .with(jwt().jwt(j->j.subject(subject.toString())).authorities(new SimpleGrantedAuthority("ROLE_"+role)));
        if(body!=null)request.contentType("application/json").content(mapper.writeValueAsBytes(body));
        var result=mvc.perform(request).andExpect(status().is(expected)).andReturn();
        return mapper.readTree(result.getResponse().getContentAsByteArray()).path("data");
    }
    @TestConfiguration
    static class TestTime{
        @Bean @Primary MutableClock testElectionClock(){return new MutableClock();}
    }
    static class MutableClock extends Clock{
        Instant time=Instant.parse("2030-01-01T10:00:00Z");
        @Override public ZoneId getZone(){return ZoneOffset.UTC;}
        @Override public Clock withZone(ZoneId zone){return Clock.fixed(time,zone);}
        @Override public Instant instant(){return time;}
    }
}
