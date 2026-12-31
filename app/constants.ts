// Only offer a feedback channel when the publisher has configured one.
export const CORRECTIONS_EMAIL = process.env.NEXT_PUBLIC_CORRECTIONS_EMAIL?.trim() ?? "";
export const FEEDBACK_ENDPOINT = process.env.NEXT_PUBLIC_FEEDBACK_ENDPOINT?.trim() ?? "";
export const feedbackEnabled = Boolean(CORRECTIONS_EMAIL || FEEDBACK_ENDPOINT);
