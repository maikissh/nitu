const CONVERSATION_ID = /^[^-\u0000-\u001f\u007f-\u009f][^\u0000-\u001f\u007f-\u009f]{0,4095}$/;

export function isConversationId(value: unknown): value is string {
  return typeof value === 'string' && CONVERSATION_ID.test(value);
}
