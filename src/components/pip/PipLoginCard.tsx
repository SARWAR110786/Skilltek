"use client";

import { useEffect, useRef, type ReactNode, type RefObject } from "react";
import { L, SCREEN, TAU, bitmap, cl, drawLED, free, sm, type Expr, type Tone } from "./led";
import { now, type PipSignal } from "./signal";
import s from "./pip.module.css";

/** Pip's size on the page (he is designed at 200 × 172 px) */
const SCALE = 0.72;
/** Pip-space: room above his head for the antenna, and where the card's top edge cuts him */
const TOP = 42;
const CARD_EDGE = 138;
const REST: [number, number][] = [
  [8, TOP + 128],
  [152, TOP + 128],
];
const COVER: [number, number][] = [
  [44, TOP + 60],
  [108, TOP + 60],
];
const HAND_SPRING = "transform .35s cubic-bezier(.3,1.2,.4,1)";

/**
 * The sign-in card with Pip, a little robot, peeking over its top edge. He follows the pointer, reads along as the
 * email is typed, objects to an email without a domain or a failed sign-in, hides behind his hands while the
 * password field has focus (and peeks when it's shown), gets star eyes over Sign in, spins while signing in and dozes
 * off after a while without input.
 */
export function PipLoginCard({ signal, children }: { signal: PipSignal; children: ReactNode }) {
  const pip = useRef<HTMLDivElement>(null);
  const antenna = useRef<HTMLDivElement>(null);
  const glowEl = useRef<HTMLDivElement>(null);
  const haloEl = useRef<HTMLDivElement>(null);
  const screen = useRef<HTMLDivElement>(null);
  const ledRef = useRef<HTMLCanvasElement>(null);
  const ledGlowRef = useRef<HTMLCanvasElement>(null);
  const handL = useRef<HTMLDivElement>(null);
  const handR = useRef<HTMLDivElement>(null);
  const earL = useRef<HTMLElement>(null);
  const earR = useRef<HTMLElement>(null);

  useEffect(() => {
    const led = ledRef.current?.getContext("2d");
    const ledGlow = ledGlowRef.current?.getContext("2d");
    if (!led || !ledGlow) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const st = { x: 0, y: 0, expr: "idle" as Expr, prev: "idle" as Expr, at: 0, blinkAt: now() + 3 };
    let raf = 0;

    const onMove = (e: PointerEvent) => {
      const r = screen.current?.getBoundingClientRect();
      if (!r) return;
      // pointer offset from the eyes, in Pip px
      st.x = (e.clientX - (r.left + r.width / 2)) / SCALE;
      st.y = (e.clientY - (r.top + r.height / 2)) / SCALE;
    };
    addEventListener("pointermove", onMove);

    const frame = () => {
      const n = now();
      const sg = signal;
      const d = Math.hypot(st.x, st.y);
      let gx = (st.x / Math.max(d, 1)) * Math.min(1, d / 200) * 2.4,
        gy = (st.y / Math.max(d, 1)) * Math.min(1, d / 200) * 2.4;
      const reading = sg.focus == "email" && n - sg.typedAt < 1.2;
      if (reading) {
        gx = -2 + Math.min(1, sg.emailLength / 22) * 3.4;
        gy = 2;
      }
      // pokes: "ouch" for 0.9 s; three quick pokes in 2 s and he gets cross (red) for a moment
      sg.pokes = sg.pokes.filter((p) => n - p < 2.5);
      const pu = sg.pokes.length ? n - sg.pokes[sg.pokes.length - 1] : 99;
      const annoyed = sg.pokes.length >= 3 && pu < 1.6;
      const ouch = pu < 0.9;
      const eu = annoyed ? Math.min(n - sg.errorAt, pu) : n - sg.errorAt;
      const err = eu < 1.8;
      const cover = sg.focus == "password" && !sg.peek;
      const peek = sg.focus == "password" && sg.peek;
      if (n > st.blinkAt + 0.12) st.blinkAt = n + 2.5 + Math.random() * 3.5;
      const want: Expr = annoyed
        ? "cross"
        : ouch
          ? "ouch"
          : err
        ? "cross"
        : sg.pending
          ? "load"
          : cover
            ? "shy"
            : peek
              ? "idle"
              : reading
                ? "read"
                : sg.overButton
                  ? "star"
                  : n - sg.activeAt > 12
                    ? "sleepy"
                    : n > st.blinkAt
                      ? "blink"
                      : "idle";
      if (want != st.expr) {
        st.prev = st.expr;
        st.expr = want;
        st.at = n;
      }
      const since = n - st.at;
      const R = (x: Expr): [number, number] => (free(x) ? [Math.round(gx), Math.round(gy)] : [0, 0]);
      let B = bitmap(st.expr, ...R(st.expr), n);
      // peeking: the right eye looks out from under the lifted right hand, the left stays shy
      if (peek) {
        const P = bitmap("idle", -1, 2, n, [1, 0]);
        const S = bitmap("shy", 0, 0, n, [0, 1]);
        B = P.map((v, i) => Math.max(v, S[i]));
      }
      const tone: Tone = err ? "error" : sg.overButton || sg.pending ? "success" : "normal";
      drawLED(led, ledGlow, bitmap(st.prev, ...R(st.prev), n), B, want == "blink" ? cl(since / 0.08) : cl(since / 0.34), tone);

      // the body
      let ty = reduced ? 0 : 2 * Math.sin((n * TAU) / 2),
        rot = reduced ? 0 : Math.max(-1, Math.min(1, st.x / 400)) * 5;
      if (sg.overButton) ty -= 12;
      if (sg.pending) {
        ty -= 12;
        if (!reduced) rot += 3 * Math.sin(n * TAU * 1.4);
      }
      if (st.expr == "sleepy") ty += 22 * sm(cl(since / 0.6));
      if (cover || peek) ty += 8;
      if (!reduced && n - sg.typedAt < 0.12) ty -= 3;
      if (!reduced && eu < 1.2) rot += 9 * Math.sin(eu * TAU * 2.2) * Math.exp(-2.2 * eu);
      // poked: a quick flinch down, a squash and a wobble
      let sx = 1,
        sy = 1;
      if (pu < 0.6) {
        const k = Math.sin(Math.PI * cl(pu / 0.6));
        ty += 7 * k;
        sx = 1 + 0.07 * k;
        sy = 1 - 0.08 * k;
        if (!reduced) rot += 7 * Math.sin(pu * TAU * 3) * Math.exp(-4 * pu);
      }
      if (pip.current) pip.current.style.transform = `translateY(${ty}px) rotate(${rot}deg) scale(${sx},${sy})`;
      if (antenna.current)
        antenna.current.style.transform = `rotate(${-rot * 1.4 + (reduced ? 0 : 2.5 * Math.sin((n * TAU) / 2 + 1)) + (pu < 1 && !reduced ? 22 * Math.sin(pu * TAU * 4) * Math.exp(-5 * pu) : 0)}deg)`;

      // antenna ball, halo and ear lights: sky blue over the button / while signing in, red on an error
      const g = sg.overButton || sg.pending ? (sg.pending && !reduced ? 0.6 + 0.4 * Math.sin(n * TAU * 2.4) : 1) : 0;
      const lvl = err ? 1 : g;
      if (glowEl.current) {
        glowEl.current.style.opacity = String(lvl);
        glowEl.current.dataset.tone = err ? "error" : "ok";
      }
      if (haloEl.current) {
        haloEl.current.style.opacity = String(lvl * 0.9);
        haloEl.current.dataset.tone = err ? "error" : "ok";
      }
      [earL.current, earR.current].forEach((b) => {
        if (!b) return;
        b.style.opacity = String(lvl);
        b.dataset.tone = err ? "error" : "ok";
      });

      // the hands: on the card edge, or over the screen (the right one lifted while peeking)
      [handL.current, handR.current].forEach((h, i) => {
        if (!h) return;
        const k = cover ? 1 : peek ? (i == 1 ? 0.45 : 1) : 0;
        h.style.transition = HAND_SPRING;
        h.style.transform = `translate(${L(REST[i][0], COVER[i][0], k)}px,${L(REST[i][1], COVER[i][1], k) + ty * k}px) rotate(${(i ? -1 : 1) * -14 * k}deg) scale(${1 + 0.35 * k})`;
      });

      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener("pointermove", onMove);
    };
  }, [signal]);

  const hand = (ref: RefObject<HTMLDivElement | null>) => (
    <div className={s.hand} ref={ref}>
      <div className={s.palm} />
      <div className={s.finger} style={{ left: 16 }} />
      <div className={s.finger} style={{ left: 24 }} />
      <div className={s.finger} style={{ left: 32 }} />
    </div>
  );

  const layer = { width: 200, height: TOP + 190, marginLeft: -100, transform: `scale(${SCALE})` };

  return (
    <div className={s.wrap} style={{ paddingTop: (TOP + CARD_EDGE) * SCALE }}>
      {/* Pip, behind the card */}
      <div className={s.layer} style={layer} aria-hidden="true">
        <div
          className={s.pip}
          ref={pip}
          style={{ top: TOP }}
          onPointerDown={() => {
            signal.pokes.push(now());
            signal.activeAt = now();
          }}
        >
          <div className={`${s.ear} ${s.earLeft}`}>
            <i className={s.earSlot} />
            <b className={s.earLight} ref={earL} />
          </div>
          <div className={`${s.ear} ${s.earRight}`}>
            <i className={s.earSlot} />
            <b className={s.earLight} ref={earR} />
          </div>
          <div className={s.antenna} ref={antenna}>
            <div className={s.stem} />
            <div className={s.halo} ref={haloEl} />
            <div className={s.ball} />
            <div className={s.glow} ref={glowEl} />
          </div>
          <div className={s.head}>
            <div className={s.spec} />
            <div className={s.bezel} />
            <div className={s.screen} ref={screen}>
              <canvas className={s.ledGlow} ref={ledGlowRef} width={SCREEN.w * SCREEN.dpr} height={SCREEN.h * SCREEN.dpr} />
              <canvas className={s.led} ref={ledRef} width={SCREEN.w * SCREEN.dpr} height={SCREEN.h * SCREEN.dpr} />
              <div className={s.glass} />
              <div className={s.arc} />
            </div>
          </div>
        </div>
      </div>

      {/* the card */}
      <div className={s.card}>{children}</div>

      {/* Pip's hands, over the card */}
      <div className={`${s.layer} ${s.hands}`} style={layer} aria-hidden="true">
        {hand(handL)}
        {hand(handR)}
      </div>
    </div>
  );
}
