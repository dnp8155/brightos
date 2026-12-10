/**
 * Unified AI completion helper supporting Vercel AI Gateway (AI_GATEWAY_API_KEY)
 * and OpenAI (OPENAI_API_KEY) with zero extra dependencies.
 */
export async function generateAICompletion(prompt: string, systemPrompt?: string): Promise<string | null> {
  const gatewayKey = process.env.AI_GATEWAY_API_KEY;
  const openaiKey = process.env.OPENAI_API_KEY;

  const apiKey = gatewayKey || openaiKey;
  if (!apiKey) return null;

  const endpoint = gatewayKey
    ? "https://ai-gateway.vercel.sh/v1/chat/completions"
    : "https://api.openai.com/v1/chat/completions";

  const model = gatewayKey ? "google/gemini-2.5-flash-lite" : "gpt-4o-mini";

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model,
        messages: [
          ...(systemPrompt ? [{ role: "system", content: systemPrompt }] : []),
          { role: "user", content: prompt }
        ],
        temperature: 0.7
      })
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data?.choices?.[0]?.message?.content || null;
  } catch {
    return null;
  }
}
