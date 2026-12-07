import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Badge } from "@/components/arcade/badge";
import { Decks } from "@/components/arcade/decks";
import { Continue, Dock, Queue } from "@/components/arcade/body";
import { SettingsSheet } from "@/components/arcade/settings";
import { completeTask, iso } from "@/lib/arcade";
import { useArcade } from "@/lib/use-arcade";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Pocket Arcade · Home" },
      { name: "description", content: "Your study hub as a player badge: today's task, decks, queue and weekly streak." },
      { property: "og:title", content: "Pocket Arcade · Home" },
      { property: "og:description", content: "Your study hub as a player badge: today's task, decks, queue and weekly streak." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Home,
});

function Home() {
  const { state, update, reset } = useArcade();
  const [settings, setSettings] = useState(false);
  const today = iso(new Date());
  const buzz = () => state.settings.haptics && navigator.vibrate?.(12);
  const toggle = (id: string) => { buzz(); update((s) => completeTask(s, id, today)); };
  const next = state.tasks.find((t) => !t.done && t.due <= today) ?? state.tasks.find((t) => !t.done);

  return (
    <main className="mx-auto max-w-5xl overflow-x-clip px-5 pb-32 pt-4 md:px-6 lg:max-w-[1400px] lg:px-10 lg:pt-6">
      <div className="grid gap-6 md:grid-cols-8 lg:grid-cols-12 lg:gap-8">
        <div className="md:col-span-8 lg:col-span-7">
          <Badge state={state} today={today} onSettings={() => setSettings(true)} onStart={() => next && toggle(next.id)} onWeekTap={() => buzz()} />
        </div>
        <div className="md:col-span-8 lg:col-span-5 lg:pt-6">
          <div className="md:hidden lg:block"><h2 className="font-pixel mb-3 hidden text-xs lg:block">Continue</h2><Continue lesson={state.lesson} onStep={() => update((s) => ({ ...s, lesson: { ...s.lesson, step: Math.min(s.lesson.total, s.lesson.step + 1) } }))} /></div>
          <div className="hidden lg:mt-6 lg:block"><Queue state={state} today={today} onToggle={toggle} /></div>
        </div>
        <div className="md:col-span-8 lg:col-span-12"><Decks decks={state.decks} onIcon={(id, icon) => update((s) => ({ ...s, decks: s.decks.map((d) => d.id === id ? { ...d, icon } : d) }))} /></div>
        <div className="md:col-span-5 lg:hidden"><Queue state={state} today={today} onToggle={toggle} /></div>
        <div className="hidden md:col-span-3 md:block lg:hidden">
          <h2 className="font-pixel mb-3 text-xs">Continue</h2>
          <Continue lesson={state.lesson} onStep={() => update((s) => ({ ...s, lesson: { ...s.lesson, step: Math.min(s.lesson.total, s.lesson.step + 1) } }))} />
        </div>
      </div>
      <Dock />
      <SettingsSheet open={settings} onOpenChange={setSettings} settings={state.settings}
        onChange={(st) => update((s) => ({ ...s, settings: st }))} onReset={reset} />
    </main>
  );
}
