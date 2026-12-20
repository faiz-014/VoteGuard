package com.voteguard.dto;
import java.util.List;
public record AdminDashboard(long registeredVoters,long approvedVoters,long pendingVoters,long totalElections,
                              long activeElections,long completedElections,long totalCandidates,
                              List<ElectionStatistics> turnout,List<AuditEntry> recentActivities) {}
