export default async function handler(req, res) {
  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const origin = req.headers.origin || "";
  const isAllowed =
    !origin ||
    origin === "https://ai-neurostudy.vercel.app" ||
    origin.endsWith("-eilaf1.vercel.app") ||
    origin.startsWith("http://localhost:") ||
    origin.startsWith("http://127.0.0.1:");

  if (!isAllowed) {
    return res.status(403).json({ error: "Forbidden origin" });
  }

  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: "Missing OPENROUTER_API_KEY" });
  }

  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body || {};
    const { messages, model, systemPrompt, imageBase64, prompt } = body;

    const formattedMessages = [];

    if (systemPrompt) {
      formattedMessages.push({ role: "system", content: systemPrompt });
    }

    if (Array.isArray(messages) && messages.length > 0) {
      formattedMessages.push(...messages);
    } else {
      const content = [];
      if (prompt) {
        content.push({ type: "text", text: prompt });
      }
      if (imageBase64) {
        content.push({
          type: "image_url",
          image_url: { url: imageBase64 }
        });
      }
      formattedMessages.push({
        role: "user",
        content: content.length > 0 ? content : "اشرح هذا الموضوع باختصار ووضوح."
      });
    }

    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer": "https://ai-neurostudy.vercel.app",
        "X-Title": "AI. NeuroStudy"
      },
      body: JSON.stringify({
        model: model || "nvidia/nemotron-3.5-super-vl:free",
        messages: formattedMessages,
        temperature: 0.4
      })
    });

    const data = await response.json();

    if (!response.ok) {
      const errMsg = data?.error?.message || "OpenRouter request failed";
      return res.status(response.status).json({ error: errMsg });
    }

    const reply = data?.choices?.[0]?.message?.content || "ماكو رد حالياً.";
    return res.status(200).json({ reply, content: reply, raw: data });
  } catch (err) {
    return res.status(500).json({ error: err?.message || "Server error" });
  }
}
