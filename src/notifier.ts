const MESSAGE_DELAY_MS = 500;

async function sendMessage(
  webhookUrl: string,
  content: string
): Promise<void> {
  const body = JSON.stringify({
    msgtype: "markdown",
    markdown: { content },
  });

  const response = await fetch(webhookUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
  });

  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new Error(
      `Webhook request failed: ${response.status} ${response.statusText} — ${text}`
    );
  }

  const result = (await response.json()) as { errcode?: number; errmsg?: string };
  if (result.errcode && result.errcode !== 0) {
    throw new Error(
      `WeChat webhook error: errcode=${result.errcode}, errmsg=${result.errmsg}`
    );
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function sendNotifications(
  webhookUrl: string,
  messages: string[]
): Promise<void> {
  for (let i = 0; i < messages.length; i++) {
    await sendMessage(webhookUrl, messages[i]);
    if (i < messages.length - 1) {
      await sleep(MESSAGE_DELAY_MS);
    }
  }
}

export async function sendErrorNotification(
  webhookUrl: string,
  error: Error
): Promise<void> {
  const content = `⚠️ **GitHub Trending Notification Failed**\n\n\`\`\`\n${error.message}\n\`\`\``;
  try {
    await sendMessage(webhookUrl, content);
  } catch {
    console.error("Failed to send error notification to webhook:", error);
  }
}
