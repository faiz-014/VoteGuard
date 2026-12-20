package com.voteguard.util;
import com.voteguard.dto.CandidateResult;
import java.util.List;
public final class ResultMath {
    private ResultMath(){}
    public static double percentage(long count,long total){
        return total==0?0.0:Math.round(10000.0*count/total)/100.0;
    }
    public static List<Long> leaders(List<CandidateResult> rows){
        long max=rows.stream().mapToLong(CandidateResult::votes).max().orElse(0);
        return max==0?List.of():rows.stream().filter(row->row.votes()==max).map(CandidateResult::candidateId).toList();
    }
    public static String outcome(List<Long> leaders){
        return leaders.isEmpty()?"NO_VOTES":leaders.size()==1?"WINNER":"TIE";
    }
}
