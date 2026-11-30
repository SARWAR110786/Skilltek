"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useMemo, useRef, useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { download, loadQR } from "./lib";
import { btn, btnGhost, input, label, panel } from "./ui";

type Kind = "url" | "whatsapp" | "wifi" | "phone" | "text";

export function QrCodeGenerator() {
  const [kind, setKind] = useState<Kind>("url");
  const [url, setUrl] = useState("https://theskilltek.com");
  const [wa, setWa] = useState({ phone: "923122098894", msg: "Hello SkillTek!" });
  const [wifi, setWifi] = useState({ ssid: "", pass: "", sec: "WPA" });
  const [phone, setPhone] = useState("+923122098894");
  const [text, setText] = useState("");
  const [fg, setFg] = useState("#0f172a");
  const [bgc, setBgc] = useState("#ffffff");
  const [qr, setQr] = useState<any>(null);
  const [error, setError] = useState("");
  const canvas = useRef<HTMLCanvasElement>(null);

  const data = useMemo(() => {
    const esc = (s: string) => s.replace(/([\;,:"])/g, "\\$1");
    switch (kind) {
      case "url":
        return url.trim();
      case "whatsapp":
        return `https://wa.me/${wa.phone.replace(/\D/g, "")}${wa.msg ? `?text=${encodeURIComponent(wa.msg)}` : ""}`;
      case "wifi":
        return wifi.ssid ? `WIFI:T:${wifi.sec};S:${esc(wifi.ssid)};P:${esc(wifi.pass)};;` : "";
      case "phone":
        return phone.trim() ? `tel:${phone.replace(/[^\d+]/g, "")}` : "";
      default:
        return text;
    }
  }, [kind, url, wa, wifi, phone, text]);

  useEffect(() => {
    let live = true;
    setError("");
    if (!data) {
      setQr(null);
      return;
    }
    loadQR()
      .then((qrcode) => {
        if (!live) return;
        qrcode.stringToBytes = qrcode.stringToBytesFuncs["UTF-8"];
        const q = qrcode(0, "M");
        q.addData(data, "Byte");
        q.make();
        setQr(q);
      })
      .catch(() => live && setError("Couldn't load the QR maker. Check your internet and try again."));
    return () => {
      live = false;
    };
  }, [data]);

  useEffect(() => {
    const c = canvas.current;
    if (!c || !qr) return;
    const n = qr.getModuleCount(),
      quiet = 4,
      cell = Math.floor(1024 / (n + quiet * 2));
    c.width = c.height = cell * (n + quiet * 2);
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = bgc;
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.fillStyle = fg;
    for (let r = 0; r < n; r++) for (let col = 0; col < n; col++) if (qr.isDark(r, col)) ctx.fillRect((col + quiet) * cell, (r + quiet) * cell, cell, cell);
  }, [qr, fg, bgc]);

  const svg = () => {
    if (!qr) return;
    const n = qr.getModuleCount(),
      q = 4,
      size = n + q * 2;
    let path = "";
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) path += `M${c + q} ${r + q}h1v1h-1z`;
    const s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="${bgc}"/><path d="${path}" fill="${fg}"/></svg>`;
    download(new Blob([s], { type: "image/svg+xml" }), "skilltek-qr.svg");
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
      <div className={`${panel} space-y-5`}>
        <div className="flex flex-wrap gap-2">
          {(
            [
              ["url", "Website"],
              ["whatsapp", "WhatsApp"],
              ["wifi", "Wi-Fi"],
              ["phone", "Phone"],
              ["text", "Text"],
            ] as const
          ).map(([k, n]) => (
            <button key={k} type="button" onClick={() => setKind(k)} className={kind === k ? btn : btnGhost}>
              {n}
            </button>
          ))}
        </div>
        {kind === "url" && (
          <label className="block">
            <span className={label}>Website link</span>
            <input className={input} value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" />
          </label>
        )}
        {kind === "whatsapp" && (
          <div className="grid gap-4">
            <label>
              <span className={label}>WhatsApp number (with country code, e.g. 923001234567)</span>
              <input className={input} value={wa.phone} onChange={(e) => setWa({ ...wa, phone: e.target.value })} />
            </label>
            <label>
              <span className={label}>Message (optional)</span>
              <input className={input} value={wa.msg} onChange={(e) => setWa({ ...wa, msg: e.target.value })} />
            </label>
          </div>
        )}
        {kind === "wifi" && (
          <div className="grid gap-4 sm:grid-cols-2">
            <label>
              <span className={label}>Network name (SSID)</span>
              <input className={input} value={wifi.ssid} onChange={(e) => setWifi({ ...wifi, ssid: e.target.value })} />
            </label>
            <label>
              <span className={label}>Password</span>
              <input className={input} value={wifi.pass} onChange={(e) => setWifi({ ...wifi, pass: e.target.value })} />
            </label>
            <label>
              <span className={label}>Security</span>
              <select className={input} value={wifi.sec} onChange={(e) => setWifi({ ...wifi, sec: e.target.value })}>
                <option className="bg-slate-900" value="WPA">WPA / WPA2</option>
                <option className="bg-slate-900" value="WEP">WEP</option>
                <option className="bg-slate-900" value="nopass">No password</option>
              </select>
            </label>
          </div>
        )}
        {kind === "phone" && (
          <label className="block">
            <span className={label}>Phone number</span>
            <input className={input} value={phone} onChange={(e) => setPhone(e.target.value)} />
          </label>
        )}
        {kind === "text" && (
          <label className="block">
            <span className={label}>Any text</span>
            <textarea className={`${input} h-28`} value={text} onChange={(e) => setText(e.target.value)} />
          </label>
        )}
        <div className="grid grid-cols-2 gap-4">
          <label>
            <span className={label}>Code colour</span>
            <input type="color" value={fg} onChange={(e) => setFg(e.target.value)} className="h-[42px] w-full cursor-pointer rounded-lg border border-white/15 bg-white/5 p-1" />
          </label>
          <label>
            <span className={label}>Background</span>
            <input type="color" value={bgc} onChange={(e) => setBgc(e.target.value)} className="h-[42px] w-full cursor-pointer rounded-lg border border-white/15 bg-white/5 p-1" />
          </label>
        </div>
        {error && <p className="text-sm text-rose-300">{error}</p>}
      </div>

      <div className={`${panel} flex flex-col items-center justify-center gap-5`}>
        {qr ? (
          <canvas ref={canvas} className="w-full max-w-[300px] rounded-xl" />
        ) : data ? (
          <Loader2 className="h-8 w-8 animate-spin text-brand-400" />
        ) : (
          <p className="text-sm text-slate-500">Fill in the details to make your QR code.</p>
        )}
        <div className="flex flex-wrap justify-center gap-3">
          <button type="button" className={btn} disabled={!qr} onClick={() => canvas.current?.toBlob((b) => b && download(b, "skilltek-qr.png"))}>
            <Download className="h-4 w-4" /> PNG
          </button>
          <button type="button" className={btnGhost} disabled={!qr} onClick={svg}>
            <Download className="h-4 w-4" /> SVG
          </button>
        </div>
      </div>
    </div>
  );
}
