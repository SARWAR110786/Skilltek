"use client";

/* eslint-disable @next/next/no-img-element */
import { useState } from "react";
import { Play, Quote, Star } from "lucide-react";
import { ytThumb } from "@/lib/youtube";
import { cn } from "@/lib/utils";

export type Story = {
  id: string;
  name: string;
  role: string | null;
  quote: string | null;
  youtubeId: string | null;
  featured: boolean;
};

// A student success story: YouTube thumbnail that turns into the player on
// click (the YouTube player only loads when someone wants to watch).
export function StoryCard({ story, className }: { story: Story; className?: string }) {
  const [playing, setPlaying] = useState(false);
  const { youtubeId: vid } = story;

  return (
    <article
      className={cn(
        "flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white transition hover:border-brand-400/40",
        className,
      )}
    >
      {vid && (
        <div className="relative aspect-[4/5] overflow-hidden bg-black">
          {playing ? (
            <iframe
              src={`https://www.youtube-nocookie.com/embed/${vid}?autoplay=1&rel=0&modestbranding=1`}
              title={`${story.name}, SkillTek student story`}
              allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
              allowFullScreen
              className="absolute inset-0 h-full w-full"
            />
          ) : (
            <button
              type="button"
              onClick={() => setPlaying(true)}
              aria-label={`Play ${story.name}'s story`}
              className="group absolute inset-0"
            >
              <img
                src={ytThumb(vid)}
                alt=""
                loading="lazy"
                className="h-full w-full scale-[1.45] object-cover opacity-90"
              />
              <span className="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-transparent" />
              <span className="absolute left-1/2 top-1/2 grid h-14 w-14 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-lg bg-brand-600 text-white">
                <Play className="ml-0.5 h-6 w-6 fill-current" />
              </span>
            </button>
          )}
        </div>
      )}
      <div className="flex flex-1 flex-col p-4">
        {story.quote && (
          <p className="relative flex-1 text-sm leading-relaxed text-slate-700">
            {!vid && <Quote className="mb-2 h-6 w-6 text-brand-600" />}
            {story.quote}
          </p>
        )}
        <div className={cn("", story.quote && "mt-4")}>
          <p className="flex items-center gap-1.5 font-semibold text-slate-900">
            {story.name}
            {story.featured && <Star className="h-3.5 w-3.5 fill-brand-600 text-brand-600" />}
          </p>
          {story.role && <p className="truncate text-xs text-brand-600">{story.role}</p>}
        </div>
      </div>
    </article>
  );
}
