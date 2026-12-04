import { createFileRoute } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Wayfarer — AI Travel Planner" },
      { name: "description", content: "Tell the AI agent where, when and your budget — get a full day-by-day trip plan." },
      { property: "og:title", content: "Wayfarer — AI Travel Planner" },
      { property: "og:description", content: "A day-by-day trip plan built around your budget and interests." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const INTERESTS = ["Food", "History", "Nature", "Adventure", "Beaches", "Nightlife", "Shopping", "Art", "Temples"];

function Index() {
  const [f, setF] = useState({ source: "", destination: "", startDate: "", endDate: "", budget: "", travelers: 2 });
  const [picked, setPicked] = useState<string[]>([]);
  const [extra, setExtra] = useState("");
  const [plan, setPlan] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (f.endDate < f.startDate) return setError("End date must be after start date.");
    setError(""); setPlan(""); setLoading(true);
    try {
      const res = await fetch("/api/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...f, interests: [...picked, extra].filter(Boolean).join(", ") }),
      });
      if (!res.ok || !res.body) { setError(await res.text()); return; }
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        setPlan((p) => p + dec.decode(value, { stream: true }));
      }
    } catch {
      setError("Couldn't reach the planner. Check your connection and try again.");
    } finally { setLoading(false); }
  }

  const input = "w-full rounded-lg border border-input bg-card px-3 py-2.5 text-foreground outline-hidden focus:ring-2 focus:ring-ring";
  const label = "mb-1.5 block text-xs font-semibold uppercase tracking-widest text-muted-foreground";

  return (
    <main className="min-h-screen">
      <header className="mx-auto max-w-6xl px-6 pt-14 pb-10">
        <p className="font-mono text-xs uppercase tracking-[0.3em] text-primary">AI travel agent</p>
        <h1 className="mt-3 font-display text-5xl leading-tight text-foreground md:text-7xl">Wayfarer<span className="text-primary">.</span></h1>
        <p className="mt-3 max-w-xl text-lg text-muted-foreground">Tell us where you're going and what you love — get a full itinerary, stays and budget in seconds.</p>
      </header>
      <div className="mx-auto grid max-w-6xl gap-8 px-6 pb-20 lg:grid-cols-[380px_minmax(0,1fr)]">
        <form onSubmit={submit} className="h-fit space-y-4 rounded-2xl border bg-card p-6 shadow-sm lg:sticky lg:top-6">
          <div className="grid grid-cols-2 gap-3">
            <div><label className={label} htmlFor="source">From</label><input id="source" required className={input} placeholder="Hyderabad" value={f.source} onChange={(e) => setF({ ...f, source: e.target.value })} /></div>
            <div><label className={label} htmlFor="destination">To</label><input id="destination" required className={input} placeholder="Goa" value={f.destination} onChange={(e) => setF({ ...f, destination: e.target.value })} /></div>
            <div><label className={label} htmlFor="start">Start date</label><input id="start" type="date" required className={input} value={f.startDate} onChange={(e) => setF({ ...f, startDate: e.target.value })} /></div>
            <div><label className={label} htmlFor="end">End date</label><input id="end" type="date" required className={input} value={f.endDate} onChange={(e) => setF({ ...f, endDate: e.target.value })} /></div>
            <div><label className={label} htmlFor="budget">Budget</label><input id="budget" required className={input} placeholder="₹50,000" value={f.budget} onChange={(e) => setF({ ...f, budget: e.target.value })} /></div>
            <div><label className={label} htmlFor="travelers">Travelers</label><input id="travelers" type="number" min={1} max={50} required className={input} value={f.travelers} onChange={(e) => setF({ ...f, travelers: Number(e.target.value) || 1 })} /></div>
          </div>
          <div>
            <span className={label}>Interests</span>
            <div className="flex flex-wrap gap-2">
              {INTERESTS.map((i) => {
                const on = picked.includes(i);
                return <button type="button" key={i} aria-pressed={on} onClick={() => setPicked(on ? picked.filter((x) => x !== i) : [...picked, i])} className={`rounded-full border px-3 py-1 text-sm transition ${on ? "border-primary bg-primary text-primary-foreground" : "bg-background text-foreground hover:border-primary"}`}>{i}</button>;
              })}
            </div>
            <input aria-label="Other interests" className={`${input} mt-2`} placeholder="Anything else? e.g. photography, cafés" value={extra} onChange={(e) => setExtra(e.target.value)} />
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <button disabled={loading} className="w-full rounded-lg bg-primary py-3 font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-60">{loading ? "Planning your trip…" : "Plan my trip"}</button>
        </form>
        <section className="min-h-[400px] rounded-2xl border bg-card p-8">
          {plan ? (
            <article className="plan text-foreground"><ReactMarkdown remarkPlugins={[remarkGfm]}>{plan}</ReactMarkdown></article>
          ) : (
            <div className="flex h-full min-h-[340px] flex-col items-center justify-center text-center text-muted-foreground">
              <p className="font-display text-3xl text-foreground">{loading ? "Mapping out your days…" : "Your itinerary appears here"}</p>
              <p className="mt-2">Fill in your trip details and press “Plan my trip”.</p>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
