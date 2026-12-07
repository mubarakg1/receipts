"use client";
import { useState } from "react";
import { MONTHS } from "@/lib/stats";
import { hourLabel } from "@/lib/format";
import type { ManualInput } from "@/lib/manual";

function num(v: string) {
  const s = v.trim().toLowerCase().replace(/,/g, "");
  const m = /^(\d+(?:\.\d+)?)([kmb])?$/.exec(s);
  if (!m) return 0;
  const mult = m[2] === "k" ? 1e3 : m[2] === "m" ? 1e6 : m[2] === "b" ? 1e9 : 1;
  return Math.round(parseFloat(m[1]) * mult);
}

export default function ManualForm({
  handle,
  note,
  onSubmit,
}: {
  handle: string;
  note: string;
  onSubmit: (m: ManualInput) => void;
}) {
  const [photo, setPhoto] = useState<string | null>(null);

  return (
    <form
      className="manual"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const g = (k: string) => String(f.get(k) || "");
        onSubmit({
          handle,
          name: g("name"),
          photo,
          posts: num(g("posts")),
          views: num(g("views")),
          likes: num(g("likes")),
          topText: g("topText"),
          topViews: num(g("topViews")),
          peakSeason: g("peak") || "December",
          cruiseHour: Number(g("hour") || 20),
          callsign: g("callsign"),
          coPilots: g("copilots"),
          mostlyReplies: f.get("replies") === "on",
        });
      }}
    >
      <p className="manual-note">{note}</p>
      <p className="fine">
        Your numbers are in X analytics (Premium), or use your best estimate. You can type 2.4k or 1.2m.
      </p>

      <div className="mgrid">
        <label>
          Display name
          <input name="name" placeholder="Veteran" maxLength={40} />
        </label>
        <label>
          Profile picture (optional)
          <input
            type="file"
            accept="image/*"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return setPhoto(null);
              // A data URL (not a blob URL) so the image survives the PNG export.
              const reader = new FileReader();
              reader.onload = () => setPhoto(String(reader.result));
              reader.readAsDataURL(file);
            }}
          />
        </label>
        <label>
          Posts this year
          <input name="posts" inputMode="decimal" placeholder="1.4k" required />
        </label>
        <label>
          Total views
          <input name="views" inputMode="decimal" placeholder="2.1m" required />
        </label>
        <label>
          Total likes
          <input name="likes" inputMode="decimal" placeholder="18k" />
        </label>
        <label>
          Your top post&apos;s views
          <input name="topViews" inputMode="decimal" placeholder="120k" />
        </label>
        <label className="wide">
          Your top post (paste the text)
          <input name="topText" maxLength={200} placeholder="the post that flew highest this year" />
        </label>
        <label>
          Busiest month
          <select name="peak" defaultValue="November">
            {MONTHS.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
        </label>
        <label>
          Hour you post most
          <select name="hour" defaultValue="20">
            {Array.from({ length: 24 }, (_, h) => (
              <option key={h} value={h}>
                {hourLabel(h)}
              </option>
            ))}
          </select>
        </label>
        <label>
          Word you use most
          <input name="callsign" maxLength={14} placeholder="gm" />
        </label>
        <label>
          Your co-pilots (up to 3 handles)
          <input name="copilots" placeholder="@friend1 @friend2 @friend3" />
        </label>
        <label className="check wide">
          <input type="checkbox" name="replies" /> Most of my posts are replies
        </label>
      </div>
      <button type="submit" className="manual-go">
        Print my pass
      </button>
    </form>
  );
}
