package com.voteguard.service;
import com.voteguard.dto.CandidateResult;
import com.voteguard.util.ResultMath;
import java.util.List;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;
class ResultMathTest {
    CandidateResult row(long id,long n){return new CandidateResult(id,"Candidate "+id,"President",null,n,0);}
    @Test void handlesWinnerTieAndNoVotes(){
        assertEquals(List.of(2L),ResultMath.leaders(List.of(row(1,1),row(2,3))));
        assertEquals("WINNER",ResultMath.outcome(List.of(2L)));
        assertEquals(List.of(1L,2L),ResultMath.leaders(List.of(row(1,2),row(2,2),row(3,1))));
        assertEquals("TIE",ResultMath.outcome(List.of(1L,2L)));
        assertTrue(ResultMath.leaders(List.of(row(1,0),row(2,0))).isEmpty());
        assertEquals("NO_VOTES",ResultMath.outcome(List.of()));
        assertEquals(33.33,ResultMath.percentage(1,3));
        assertEquals(0.0,ResultMath.percentage(0,0));
    }
}
