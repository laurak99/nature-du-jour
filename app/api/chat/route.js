import Anthropic from "@anthropic-ai/sdk";

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

export async function POST(request) {
  try {
    const body = await request.json();
    let response = await client.messages.create(body);

    // Si Claude utilise un outil (web search), on relance jusqu'à avoir la réponse finale
    while (response.stop_reason === "tool_use") {
      const toolUseBlock = response.content.find(b => b.type === "tool_use");
      const messages = [
        ...body.messages,
        { role: "assistant", content: response.content },
        { role: "user", content: [{ type: "tool_result", tool_use_id: toolUseBlock.id, content: "" }] },
      ];
      response = await client.messages.create({ ...body, messages });
    }

    return Response.json(response);
  } catch (error) {
    console.error("Anthropic error:", error);
    return Response.json({ error: error.message }, { status: 500 });
  }
}