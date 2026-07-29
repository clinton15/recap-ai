type FriendlyAiError = {
  message: string;
  status: number;
};

function extractProviderPayload(error: unknown): {
  rawMessage: string;
  code?: number;
  status?: string;
  providerMessage?: string;
} {
  const rawMessage =
    error instanceof Error
      ? error.message
      : typeof error === "string"
        ? error
        : "Unexpected AI error";

  try {
    const parsed = JSON.parse(rawMessage) as {
      error?: {
        code?: number;
        message?: string;
        status?: string;
      };
    };
    if (parsed?.error) {
      return {
        rawMessage,
        code: parsed.error.code,
        status: parsed.error.status,
        providerMessage: parsed.error.message,
      };
    }
  } catch {
    // Not JSON — fall through with the raw string.
  }

  return { rawMessage };
}

export function toFriendlyAiError(
  error: unknown,
  fallback = "Something went wrong while talking to the AI. Please try again."
): FriendlyAiError {
  const { rawMessage, code, status, providerMessage } =
    extractProviderPayload(error);
  const haystack = `${rawMessage} ${providerMessage ?? ""} ${status ?? ""}`;

  if (
    code === 503 ||
    status === "UNAVAILABLE" ||
    /high demand|try again later|unavailable/i.test(haystack)
  ) {
    return {
      message:
        "The AI is busy right now. Please wait a moment and try again.",
      status: 503,
    };
  }

  if (
    code === 429 ||
    status === "RESOURCE_EXHAUSTED" ||
    /rate limit|quota|too many requests/i.test(haystack)
  ) {
    return {
      message:
        "You've hit the AI rate limit. Wait a bit, then try again.",
      status: 429,
    };
  }

  if (
    code === 401 ||
    code === 403 ||
    status === "UNAUTHENTICATED" ||
    status === "PERMISSION_DENIED" ||
    /api key|permission|unauthenticated/i.test(haystack)
  ) {
    return {
      message:
        "The AI service isn't configured correctly. Check your API key and try again.",
      status: 500,
    };
  }

  // Never surface raw provider JSON to the UI.
  if (rawMessage.trim().startsWith("{")) {
    return { message: fallback, status: 502 };
  }

  return { message: rawMessage || fallback, status: 500 };
}
