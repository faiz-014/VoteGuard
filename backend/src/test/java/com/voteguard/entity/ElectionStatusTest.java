package com.voteguard.entity;

import com.voteguard.enums.ElectionState;
import com.voteguard.enums.ElectionStatus;
import org.junit.jupiter.api.Test;
import java.time.LocalDateTime;
import static org.junit.jupiter.api.Assertions.assertEquals;

class ElectionStatusTest {
    private final LocalDateTime start = LocalDateTime.of(2030, 1, 1, 10, 0);
    private final LocalDateTime end = start.plusHours(2);

    private Election election(ElectionState state) {
        Election election = new Election();
        election.setState(state);
        election.setStartAt(start);
        election.setEndAt(end);
        return election;
    }

    @Test void draftIsNotActive() {
        assertEquals(ElectionStatus.DRAFT, election(ElectionState.DRAFT).statusAt(start));
    }

    @Test void derivesStatusFromTime() {
        Election election = election(ElectionState.SCHEDULED);
        assertEquals(ElectionStatus.UPCOMING, election.statusAt(start.minusSeconds(1)));
        assertEquals(ElectionStatus.ACTIVE, election.statusAt(start));
        assertEquals(ElectionStatus.ACTIVE, election.statusAt(end.minusSeconds(1)));
        assertEquals(ElectionStatus.COMPLETED, election.statusAt(end));
    }

    @Test void closedAndPublishedOverrideSchedule() {
        assertEquals(ElectionStatus.COMPLETED, election(ElectionState.CLOSED).statusAt(start));
        assertEquals(ElectionStatus.RESULTS_PUBLISHED, election(ElectionState.RESULTS_PUBLISHED).statusAt(end));
    }
}
