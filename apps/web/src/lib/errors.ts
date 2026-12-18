import { isAxiosError } from "axios";

/**
 * The message to show for a failed request: the API's own message when it
 * sent one (the first one, for validation errors), otherwise the fallback.
 */
export function errorMessage(err: unknown, fallback: string): string {
  if (isAxiosError(err)) {
    const message: unknown = err.response?.data?.message;
    if (Array.isArray(message) && typeof message[0] === "string") return message[0];
    if (typeof message === "string" && message) return message;
  }
  return fallback;
}

/** The HTTP status of a failed request, if there was a response. */
export function errorStatus(err: unknown): number | undefined {
  return isAxiosError(err) ? err.response?.status : undefined;
}
