package com.joyong.soundmate.domain.sound.dto.response;

import java.time.LocalDateTime;
import java.util.List;
import lombok.Builder;
import lombok.Getter;

@Getter
@Builder
public class VictimSearchResponse {

    private final boolean success;
    private final boolean aggressorFound;
    private final String message;
    private final List<AggressorMatch> matches;
    private final int totalCandidates;

    @Getter
    @Builder
    public static class AggressorMatch {
        private final Long soundDataId;
        private final Long roomId;
        private final String roomLabel;
        private final LocalDateTime startTime;
        private final Double timeDiffSeconds;
        private final Double distance;
        private final Integer matchedHashes;
        private final Double precision;
        private final Double confidence;
        private final Double dbDifference;
        private final boolean isMatch;
        private final String stemType;
    }
}
