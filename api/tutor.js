export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const origin = req.headers.origin || "";
  const allowedOrigins = [
    "https://ai-neurostudy.vercel.app",
    "http://localhost:3000",
    "http://127.0.0.1:5500"
  ];
  if (origin && !allowedOrigins.includes(origin)) {
    return res.status(403).json({ error: "Forbidden origin" });
  }

  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: "Missing OPENROUTER_API_KEY" });
  }

  try {
    const { subjectName, prompt, imageBase64, mimeType, pageContext } = req.body || {};
    if (!prompt && !imageBase64) {
      return res.status(400).json({ error: "Prompt or image is required" });
    }

    const systemInstruction = `
أنت مساعد دراسي مخصص لمنصة AI. NeuroStudy، ومختص فقط بمادة "${subjectName || "الدراسة"}".
قواعد صارمة:
1. أجب فقط عن المواضيع الدراسية، الأسئلة، المسائل، والصور التعليمية ضمن هذه المادة. إذا سأل الطالب عن أي شيء خارج الدراسة، اعتذر بلطافة وارجعه للدراسة.
2. اشرح بالعربية الواضحة مع إبقاء المصطلحات العلمية بالإنكليزية.
3. إذا كانت الصورة تحتوي على أكثر من سؤال، قسّم الحل (سؤال 1، سؤال 2...) مع خطوات مرقمة.
4. اذكر رقم الصفحة أو اسم الموضوع إذا توفر في سياق المادة أو إذا كان واضحاً؛ وإلا اكتب "تقديري – راجع الملزمة".
`.trim();

    const userContent = [];
    if (pageContext) {
      userContent.push({ type: "text", text: `سياق صفحات المادة المتوفر:\n${pageContext}` });
    }
    userContent.push({
      type: "text",
      text: prompt || "اشرح هذه الصورة وحلل الأسئلة الموجودة فيها خطوة بخطوة."
    });

    if (imageBase64) {
      userContent.push({
        type: "image_url",
        image_url: {
          url: `data:${mimeType || "image/jpeg"};base64,${imageBase64}`
        }
      });
    }

    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: "google/gemini-2.0-flash-exp:free",
        messages: [
          { role: "system", content: systemInstruction },
          { role: "user", content: userContent }
        ],
        temperature: 0.3
      })
    });

    const data = await response.json();
    if (!response.ok) {
      return res.status(response.status).json({ error: data?.error?.message || "API error" });
    }

    const answer =
      data?.choices?.[0]?.message?.content?.trim() ||
      "ما قدرت أطلع جواب واضح، جربي صورة أوضح أو صياغة ثانية.";

    return res.status(200).json({ answer });
  } catch (err) {
    return res.status(500).json({ error: "Server error while contacting AI" });
  }
}
