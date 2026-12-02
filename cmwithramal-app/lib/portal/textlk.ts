const TEXTLK_ENDPOINT = "https://app.text.lk/api/v3/sms/send";

interface TextLkResponse {
  status?: string;
  message?: string;
  data?: unknown;
}

export async function sendSmsViaTextLk(
  recipient: string,
  message: string
): Promise<void> {
  const apiToken = process.env.TEXTLK_API_TOKEN;
  const senderId = process.env.TEXTLK_SENDER_ID || "TextLKDemo";

  if (!apiToken) {
    throw new Error(
      "Text.lk SMS is not configured. Please set TEXTLK_API_TOKEN in .env.local."
    );
  }

  const res = await fetch(TEXTLK_ENDPOINT, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiToken}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      recipient,
      sender_id: senderId,
      type: "plain",
      message,
    }),
    cache: "no-store",
  });

  const data = (await res.json().catch(() => ({}))) as TextLkResponse;

  if (!res.ok || data.status === "error") {
    throw new Error(
      data.message || `Text.lk SMS request failed with status ${res.status}`
    );
  }
}
