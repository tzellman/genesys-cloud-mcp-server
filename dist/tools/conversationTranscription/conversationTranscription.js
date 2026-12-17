import { isWithinInterval } from "date-fns/isWithinInterval";
import { z } from "zod";
import { createTool } from "../utils/createTool.js";
import { errorResult } from "../utils/errorResult.js";
import { isNotFoundError } from "../utils/genesys/isNotFoundError.js";
import { isUnauthorisedError } from "../utils/genesys/isUnauthorisedError.js";
import { notFoundResult } from "../utils/notFoundResult.js";
import { formatTimeUtteranceStarted } from "./formatTimeUtteranceStarted.js";
function waitSeconds(seconds) {
    return new Promise((resolve) => setTimeout(resolve, seconds * 1000));
}
export function friendlyPurposeName(participantPurpose) {
    switch (participantPurpose?.toLowerCase()) {
        case "internal":
            return "Agent";
        case "external":
            return "Customer";
        case "acd":
            return "ACD";
        case "ivr":
            return "IVR";
        default:
            return participantPurpose ?? "Unknown";
    }
}
function friendlySentiment(sentiment) {
    if (sentiment === 1) {
        return "Positive";
    }
    if (sentiment === 0) {
        return "Neutral";
    }
    if (sentiment === -1) {
        return "Negative";
    }
    return "";
}
function isNonHuman(participant) {
    if (!participant?.participantPurpose) {
        return false;
    }
    return ["acd", "ivr", "voicemail", "fax"].includes(participant.participantPurpose.toLowerCase());
}
function isInternalParticipant(participant) {
    const purpose = participant.participantPurpose?.toLowerCase();
    if (!purpose) {
        return false;
    }
    return (purpose === "user" ||
        purpose === "agent" ||
        purpose === "internal" ||
        isNonHuman(participant));
}
function isExternalParticipant(participant) {
    const purpose = participant.participantPurpose?.toLowerCase();
    if (!purpose) {
        return false;
    }
    return purpose === "external" || purpose === "customer";
}
const paramsSchema = z.object({
    conversationId: z
        .string()
        .uuid()
        .describe("The UUID of the conversation to retrieve the transcript for (e.g., 00000000-0000-0000-0000-000000000000)"),
});
export const conversationTranscription = ({ recordingApi, speechTextAnalyticsApi, fetchUrl, errorKindMetaKey }) => createTool({
    schema: {
        name: "conversation_transcript",
        annotations: { title: "Conversation Transcript" },
        description: "Retrieves a structured transcript of the conversation, including speaker labels, utterance timestamps, and sentiment annotations where available. The transcript is formatted as a time-aligned list of utterances attributed to each participant (e.g., customer or agent)",
        paramsSchema,
    },
    call: async ({ conversationId }) => {
        let recordingSessionIds = null;
        // 1. Unarchive recordings
        let retryCounter = 0;
        while (!recordingSessionIds) {
            let recordings;
            try {
                recordings = (await recordingApi.getConversationRecordings(conversationId));
            }
            catch (error) {
                const errorMessage = isUnauthorisedError(error)
                    ? "Failed to retrieve transcript: Unauthorised access. Please check API credentials or permissions"
                    : `Failed to retrieve transcript: ${error instanceof Error ? error.message : JSON.stringify(error)}`;
                // A 404 here is Genesys answering that the conversation has no
                // recordings (yet), e.g. a call still in progress.
                return isNotFoundError(error)
                    ? notFoundResult(errorMessage, errorKindMetaKey)
                    : errorResult(errorMessage);
            }
            if (recordings) {
                recordingSessionIds = recordings
                    .filter((s) => s.sessionId)
                    .map((s) => s.sessionId);
            }
            else {
                retryCounter++;
                if (retryCounter > 5) {
                    return errorResult("Failed to retrieve transcript.");
                }
                await waitSeconds(10);
            }
        }
        // 2. Download transcripts
        // A voice conversation has one recording per audio leg (e.g. Trunk and
        // Station), and Speech and Text Analytics may transcribe only one of
        // them. A leg without a transcript answers 404 or gives no URL, so it is
        // skipped; the tool fails only when no leg has a transcript.
        const transcriptionsForRecordings = [];
        let firstNotFoundError;
        let recordingsWithoutUrl = 0;
        for (const recordingSessionId of recordingSessionIds) {
            if (!recordingSessionId) {
                continue;
            }
            let transcriptUrl = null;
            try {
                transcriptUrl =
                    await speechTextAnalyticsApi.getSpeechandtextanalyticsConversationCommunicationTranscripturl(conversationId, recordingSessionId);
            }
            catch (error) {
                if (isNotFoundError(error)) {
                    firstNotFoundError ??= error;
                    continue;
                }
                const errorMessage = isUnauthorisedError(error)
                    ? "Failed to retrieve transcript: Unauthorised access. Please check API credentials or permissions"
                    : `Failed to retrieve transcript: ${error instanceof Error ? error.message : JSON.stringify(error)}`;
                return errorResult(errorMessage);
            }
            if (!transcriptUrl.url) {
                recordingsWithoutUrl++;
                continue;
            }
            const response = await fetchUrl(transcriptUrl.url);
            const transcript = (await response.json());
            transcriptionsForRecordings.push(transcript);
        }
        // Every leg was answered and none has a transcript: the transcript does
        // not exist (yet), which is an answer, not a failure to reach Genesys.
        if (transcriptionsForRecordings.length === 0) {
            if (firstNotFoundError !== undefined) {
                const error = firstNotFoundError;
                return notFoundResult(`Failed to retrieve transcript: ${error instanceof Error ? error.message : JSON.stringify(error)}`, errorKindMetaKey);
            }
            if (recordingsWithoutUrl > 0) {
                return notFoundResult("URL for transcript was not provided for conversation", errorKindMetaKey);
            }
        }
        const utterances = [];
        for (const recording of transcriptionsForRecordings) {
            for (const transcript of recording.transcripts ?? []) {
                const transcriptUtterances = (transcript.phrases ?? []).flatMap((p) => {
                    const participantDetails = recording.participants?.find((pd) => {
                        if (p.participantPurpose !== "external" &&
                            isExternalParticipant(pd)) {
                            return false; // Ignore
                        }
                        if (p.participantPurpose !== "internal" &&
                            isInternalParticipant(pd)) {
                            return false; // Ignore
                        }
                        if (!p.startTimeMs || !pd.startTimeMs || !pd.endTimeMs) {
                            return false; // Ignore
                        }
                        return isWithinInterval(p.startTimeMs, {
                            start: pd.startTimeMs,
                            end: pd.endTimeMs,
                        });
                    });
                    const recordingTimes = recording.conversationStartTime && p.startTimeMs
                        ? {
                            conversationStartInMs: recording.conversationStartTime,
                            utteranceStartInMs: p.startTimeMs,
                        }
                        : null;
                    const sentiment = transcript.analytics?.sentiment?.find((s) => s.phraseIndex === p.phraseIndex);
                    return {
                        times: recordingTimes,
                        sentiment: sentiment?.sentiment,
                        utterance: p.decoratedText ?? p.text ?? "",
                        speaker: friendlyPurposeName(participantDetails?.participantPurpose ??
                            p.participantPurpose),
                    };
                });
                if (transcriptUtterances.length > 0) {
                    utterances.push(...transcriptUtterances);
                }
            }
        }
        const data = utterances.map((u) => ({
            time: formatTimeUtteranceStarted(u),
            who: u.speaker,
            sentiment: friendlySentiment(u.sentiment),
            utterance: u.utterance,
        }));
        return {
            content: [
                {
                    type: "text",
                    text: JSON.stringify(data),
                },
            ],
        };
    },
});
