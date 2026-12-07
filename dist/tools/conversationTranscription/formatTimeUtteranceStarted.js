import { intervalToDuration } from "date-fns/intervalToDuration";
function zeroPad(num) {
    return String(num).padStart(2, "0");
}
export function formatTimeUtteranceStarted(utterance, defaultFormattedTime = "--:--") {
    if (utterance.times) {
        const duration = intervalToDuration({
            start: utterance.times.conversationStartInMs,
            end: utterance.times.utteranceStartInMs,
        });
        return `${zeroPad(duration.minutes ?? 0)}:${zeroPad(duration.seconds ?? 0)}`;
    }
    return defaultFormattedTime;
}
