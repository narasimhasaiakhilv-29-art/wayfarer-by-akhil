import { createFileRoute } from "@tanstack/react-router";
import { streamChatCompletion, GatewayError } from "@lovable.dev/ai-gateway";
import { z } from "zod";

const schema = z.object({
  source: z.string().trim().min(1).max(100),
  destination: z.string().trim().min(1).max(100),
  startDate: z.string().min(1),
  endDate: z.string().min(1),
  budget: z.string().trim().min(1).max(50),
  travelers: z.number().int().min(1).max(50),
  interests: z.string().trim().max(300),
});

export const Route = createFileRoute("/api/plan")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const parsed = schema.safeParse(await request.json().catch(() => null));
        if (!parsed.success) return new Response("Please fill in every field.", { status: 400 });
        const t = parsed.data;
        const prompt = `Plan a trip.
From: ${t.source}
To: ${t.destination}
Dates: ${t.startDate} to ${t.endDate}
Total budget: ${t.budget}
Travelers: ${t.travelers}
Interests: ${t.interests || "general sightseeing"}

Write in Markdown with these sections: "## Trip overview", "## Getting there" (transport options from the source with rough costs), "## Day-by-day itinerary" (### Day N — date, with morning/afternoon/evening), "## Where to stay", "## Budget breakdown" (a table for the whole group that stays within the budget), "## Tips". Be specific with real place names.`;
        try {
          const stream = await streamChatCompletion({
            model: "google/gemini-3.8-flash",
            messages: [
              { role: "system", content: "You are an expert travel planner AI agent. Produce practical, realistic, budget-aware itineraries." },
              { role: "user", content: prompt },
            ],
          });
          const enc = new TextEncoder();
          const body = new ReadableStream<Uint8Array>({
            async start(controller) {
              try {
                for await (const ev of stream) {
                  const delta = ev.choices?.[0]?.delta?.content;
                  if (typeof delta === "string" && delta) controller.enqueue(enc.encode(delta));
                }
              } catch (e) {
                console.error(e);
                controller.enqueue(enc.encode("\n\n_The plan was cut off. Please try again._"));
              }
              controller.close();
            },
          });
          return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
        } catch (e) {
          console.error(e);
          const msg = e instanceof GatewayError && e.httpStatus === 429 ? "Too many requests, please wait a moment." : e instanceof GatewayError && e.httpStatus === 402 ? "AI credits have run out." : "The planner is unavailable right now.";
          return new Response(msg, { status: 502 });
        }
      },
    },
  },
});
