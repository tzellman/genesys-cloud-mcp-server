export function isQueueUsedInConvo(queueId, conversation) {
    const result = conversation.participants?.some((p) => p.sessions?.some((ses) => ses.segments?.some((seg) => seg.queueId === queueId)));
    return Boolean(result);
}
