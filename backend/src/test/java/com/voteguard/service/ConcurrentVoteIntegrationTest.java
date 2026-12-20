package com.voteguard.service;
import com.voteguard.dto.CastVoteRequest;
import com.voteguard.entity.*;
import com.voteguard.enums.*;
import com.voteguard.exception.ApiException;
import com.voteguard.repository.*;
import java.time.*;
import java.util.*;
import java.util.concurrent.*;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.transaction.PlatformTransactionManager;
import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(webEnvironment=SpringBootTest.WebEnvironment.MOCK)
@EnabledIfEnvironmentVariable(named="VG_RUN_DB_TESTS",matches="true")
class ConcurrentVoteIntegrationTest {
    @Autowired ElectionService service;
    @Autowired UserAccountRepository users;
    @Autowired ElectionRepository elections;
    @Autowired CandidateRepository candidates;
    @Autowired ElectionEligibilityRepository eligibility;
    @Autowired BallotRepository ballots;
    @Autowired VoterParticipationRepository participation;
    @Autowired PlatformTransactionManager transactions;
    @Autowired JdbcTemplate jdbc;

    @Test void onlyOneConcurrentVoteSucceeds()throws Exception{
        TransactionTemplate tx=new TransactionTemplate(transactions);
        long[] ids=tx.execute(status->{
            String unique=UUID.randomUUID().toString();
            UserAccount voter=new UserAccount();voter.setRole(Role.VOTER);voter.setApprovalStatus(ApprovalStatus.APPROVED);
            voter.setFullName("Concurrency test");voter.setEmail(unique+"@example.test");voter.setStudentId(unique);
            voter=users.saveAndFlush(voter);
            Election e=new Election();e.setTitle("Concurrent vote integration test "+unique);e.setDescription("Temporary test fixture");
            LocalDateTime now=LocalDateTime.now(ZoneOffset.UTC);e.setStartAt(now.minusMinutes(1));e.setEndAt(now.plusMinutes(5));e.setState(ElectionState.SCHEDULED);
            e=elections.saveAndFlush(e);
            Candidate c=new Candidate();c.setElection(e);c.setFullName("Test Candidate");c.setDesignation("President");c.setBiography("Test");
            c=candidates.saveAndFlush(c);
            ElectionEligibility eligible=new ElectionEligibility();eligible.setElection(e);eligible.setVoter(voter);eligibility.saveAndFlush(eligible);
            return new long[]{voter.getId(),e.getId(),c.getId()};
        });
        ExecutorService pool=Executors.newFixedThreadPool(2);
        try{
            CountDownLatch start=new CountDownLatch(1);
            Callable<Integer> task=()->{
                start.await();
                try{service.vote(ids[0],ids[1],new CastVoteRequest(ids[2]));return 201;}
                catch(ApiException ex){return ex.getStatus().value();}
            };
            Future<Integer> first=pool.submit(task);Future<Integer> second=pool.submit(task);start.countDown();
            List<Integer> results=new ArrayList<>(List.of(first.get(15,TimeUnit.SECONDS),second.get(15,TimeUnit.SECONDS)));
            Collections.sort(results);assertEquals(List.of(201,409),results);
            assertEquals(1L,ballots.countByElection_Id(ids[1]));
            assertEquals(1L,participation.countByElection_Id(ids[1]));
        }finally{
            pool.shutdownNow();pool.awaitTermination(15,TimeUnit.SECONDS);
            // Only synthetic rows created by this test; no real election data.
            tx.executeWithoutResult(status->{
                jdbc.update("DELETE FROM ballots WHERE election_id=?",ids[1]);
                jdbc.update("DELETE FROM voter_participation WHERE election_id=?",ids[1]);
                jdbc.update("DELETE FROM election_eligibility WHERE election_id=?",ids[1]);
                jdbc.update("DELETE FROM candidates WHERE election_id=?",ids[1]);
                jdbc.update("DELETE FROM elections WHERE id=?",ids[1]);
                jdbc.update("DELETE FROM users WHERE id=?",ids[0]);
            });
        }
    }
}
