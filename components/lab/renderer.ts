"use client";
import type { Caption, EditPlan, Grade, Segment } from "./types";

export const W = 1080;
export const H = 1920;

const GRADES: Record<Grade, string> = {
  none: "none",
  warm: "saturate(1.15) sepia(0.14) contrast(1.05) brightness(1.02)",
  cool: "saturate(1.05) hue-rotate(-8deg) contrast(1.06) brightness(1.02)",
  punchy: "contrast(1.16) saturate(1.3)",
  film: "contrast(1.08) saturate(0.82) sepia(0.12) brightness(0.98)",
  bw: "grayscale(1) contrast(1.22)",
};

export type Fonts = { caption: string; title: string; body: string };

const ease = (x: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);

export function pickMime(): string {
  const list = ["video/mp4;codecs=avc1.640028,mp4a.40.2", "video/mp4;codecs=avc1,mp4a.40.2", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"];
  if (typeof MediaRecorder === "undefined") return "";
  return list.find((m) => MediaRecorder.isTypeSupported(m)) ?? "";
}

/**
 * Plays an edit plan by drawing the right source clip into a 1080x1920 canvas, with
 * zooms, transitions, a colour grade, titles and captions. The same engine records the
 * canvas and audio into a video file, so the preview is exactly what gets exported.
 */
export class Renderer {
  private ctx: CanvasRenderingContext2D;
  private vids: HTMLVideoElement[] = [];
  private offsets: number[] = [];
  private idx = 0;
  private raf = 0;
  private audio?: AudioContext;
  private master?: GainNode;
  private recDest?: MediaStreamAudioDestinationNode;
  private music?: HTMLAudioElement;
  private musicGain?: GainNode;
  private host: HTMLDivElement;
  private destroyed = false;
  playing = false;
  total = 0;
  onTime?: (t: number) => void;
  onState?: (playing: boolean) => void;
  private onEnd?: () => void;

  constructor(private canvas: HTMLCanvasElement, private plan: EditPlan, private sources: Map<string, string>, private fonts: Fonts, private musicUrl?: string) {
    canvas.width = W;
    canvas.height = H;
    this.ctx = canvas.getContext("2d")!;
    this.host = document.createElement("div");
    this.host.style.cssText = "position:fixed;left:-9999px;top:0;width:2px;height:2px;overflow:hidden;opacity:0;pointer-events:none";
    document.body.appendChild(this.host);
    let acc = 0;
    for (const s of plan.segments) {
      this.offsets.push(acc);
      acc += s.end - s.start;
    }
    this.total = acc;
  }

  async prepare() {
    await Promise.all([this.fonts.caption, this.fonts.title, this.fonts.body].map((f) => document.fonts.load(`800 80px ${f}`).catch(() => null)));
    this.vids = this.plan.segments.map((s) => {
      const v = document.createElement("video");
      v.src = this.sources.get(s.clipId) ?? "";
      v.playsInline = true;
      v.preload = "auto";
      v.crossOrigin = "anonymous";
      this.host.appendChild(v);
      return v;
    });
    await Promise.all(this.vids.map((v) => new Promise<void>((res) => { if (v.readyState >= 1) return res(); v.addEventListener("loadedmetadata", () => res(), { once: true }); v.addEventListener("error", () => res(), { once: true }); })));
    if (this.musicUrl) {
      this.music = new Audio(this.musicUrl);
      this.music.loop = true;
      this.music.crossOrigin = "anonymous";
    }
    await this.seek(0);
    this.loop();
  }

  private ensureAudio() {
    if (this.audio) return;
    const ac = new AudioContext();
    this.audio = ac;
    this.master = ac.createGain();
    this.recDest = ac.createMediaStreamDestination();
    this.master.connect(ac.destination);
    this.master.connect(this.recDest);
    for (const v of this.vids) ac.createMediaElementSource(v).connect(this.master);
    if (this.music) {
      this.musicGain = ac.createGain();
      this.musicGain.gain.value = this.plan.musicVolume;
      ac.createMediaElementSource(this.music).connect(this.musicGain);
      this.musicGain.connect(this.master);
    }
  }

  setMusicVolume(v: number) {
    if (this.musicGain) this.musicGain.gain.value = v;
    this.plan = { ...this.plan, musicVolume: v };
  }

  private seekVideo(v: HTMLVideoElement, t: number) {
    return new Promise<void>((res) => {
      if (Math.abs(v.currentTime - t) < 0.02 && v.readyState >= 2) return res();
      const done = () => res();
      v.addEventListener("seeked", done, { once: true });
      setTimeout(done, 1500);
      v.currentTime = t;
    });
  }

  time() {
    const s = this.plan.segments[this.idx];
    if (!s) return this.total;
    return this.offsets[this.idx] + Math.max(0, Math.min(s.end, this.vids[this.idx].currentTime) - s.start);
  }

  async seek(t: number) {
    const wasPlaying = this.playing;
    this.pause();
    t = Math.max(0, Math.min(this.total - 0.01, t));
    let i = this.offsets.findIndex((o, k) => t >= o && t < o + (this.plan.segments[k].end - this.plan.segments[k].start));
    if (i < 0) i = Math.max(0, this.plan.segments.length - 1);
    this.idx = i;
    const s = this.plan.segments[i];
    if (!s) return;
    await this.seekVideo(this.vids[i], s.start + (t - this.offsets[i]));
    this.preseek(i + 1);
    if (this.music && this.music.duration) this.music.currentTime = t % this.music.duration;
    this.draw();
    this.onTime?.(t);
    if (wasPlaying) this.play();
  }

  private preseek(i: number) {
    const s = this.plan.segments[i];
    if (s) void this.seekVideo(this.vids[i], s.start);
  }

  play() {
    if (this.playing || !this.plan.segments.length) return;
    this.ensureAudio();
    void this.audio!.resume();
    if (this.time() >= this.total - 0.05) {
      void this.seek(0).then(() => this.play());
      return;
    }
    this.playing = true;
    void this.vids[this.idx].play().catch(() => {});
    void this.music?.play().catch(() => {});
    this.onState?.(true);
  }

  pause() {
    if (!this.playing) return;
    this.playing = false;
    this.vids[this.idx]?.pause();
    this.music?.pause();
    this.onState?.(false);
  }

  private tick() {
    if (!this.playing) return;
    const s = this.plan.segments[this.idx];
    const v = this.vids[this.idx];
    if (v.currentTime >= s.end - 0.02 || v.ended) {
      v.pause();
      if (this.idx + 1 >= this.plan.segments.length) {
        this.playing = false;
        this.music?.pause();
        this.onState?.(false);
        this.onTime?.(this.total);
        const cb = this.onEnd;
        this.onEnd = undefined;
        cb?.();
        return;
      }
      this.idx++;
      const nv = this.vids[this.idx];
      const ns = this.plan.segments[this.idx];
      if (Math.abs(nv.currentTime - ns.start) > 0.08) nv.currentTime = ns.start;
      void nv.play().catch(() => {});
      this.preseek(this.idx + 1);
    }
  }

  private loop = () => {
    if (this.destroyed) return;
    this.tick();
    this.draw();
    if (this.playing) this.onTime?.(this.time());
    this.raf = requestAnimationFrame(this.loop);
  };

  /* ---------- drawing ---------- */
  private draw() {
    const { ctx } = this;
    const s = this.plan.segments[this.idx];
    ctx.save();
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, W, H);
    if (!s) return ctx.restore();
    const v = this.vids[this.idx];
    const local = Math.max(0, v.currentTime - s.start);
    const dur = Math.max(0.01, s.end - s.start);
    const p = local / dur;

    let zoom = 1;
    if (s.zoom === "punch") zoom = 1.14;
    else if (s.zoom === "slow-push") zoom = 1 + 0.1 * p;
    else if (s.zoom === "pull-out") zoom = 1.12 - 0.1 * p;

    let dx = 0;
    if (s.transition === "whip" && this.idx > 0) dx = (1 - ease(local / 0.22)) * W * 0.7;

    if (v.videoWidth) {
      const base = Math.max(W / v.videoWidth, H / v.videoHeight) * zoom;
      const dw = v.videoWidth * base;
      const dh = v.videoHeight * base;
      ctx.filter = `${GRADES[this.plan.grade] ?? "none"}${dx ? ` blur(${Math.round((dx / W) * 30)}px)` : ""}`;
      ctx.drawImage(v, (W - dw) / 2 + dx, (H - dh) / 2, dw, dh);
      ctx.filter = "none";
    }

    if (this.plan.grade === "film" || this.plan.grade === "punchy" || this.plan.grade === "bw") {
      const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.75);
      g.addColorStop(0, "rgba(0,0,0,0)");
      g.addColorStop(1, "rgba(0,0,0,0.45)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    }

    if (s.overlay) this.drawTitle(s.overlay, local);
    const cap = s.captions.find((c) => v.currentTime >= c.start && v.currentTime < c.end);
    if (cap && this.plan.captionStyle !== "none") this.drawCaption(cap, v.currentTime);

    if (this.idx > 0 || local > 0) {
      if (s.transition === "flash" && local < 0.16) {
        ctx.fillStyle = `rgba(255,255,255,${1 - local / 0.16})`;
        ctx.fillRect(0, 0, W, H);
      } else if (s.transition === "fade" && local < 0.35) {
        ctx.fillStyle = `rgba(0,0,0,${1 - local / 0.35})`;
        ctx.fillRect(0, 0, W, H);
      }
    }
    ctx.restore();
  }

  private wrap(text: string, maxW: number) {
    const words = text.split(/\s+/).filter(Boolean);
    const lines: string[][] = [[]];
    for (const w of words) {
      const cur = lines[lines.length - 1];
      const test = [...cur, w].join(" ");
      if (cur.length && this.ctx.measureText(test).width > maxW) lines.push([w]);
      else cur.push(w);
    }
    return lines;
  }

  private drawTitle(text: string, local: number) {
    const { ctx } = this;
    const k = ease(local / 0.28);
    ctx.save();
    ctx.font = `800 76px ${this.fonts.title}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const lines = this.wrap(text, W * 0.78).map((l) => l.join(" "));
    const lh = 92;
    const y0 = H * 0.17 - ((lines.length - 1) * lh) / 2;
    ctx.translate(W / 2, H * 0.17);
    ctx.scale(0.85 + 0.15 * k, 0.85 + 0.15 * k);
    ctx.translate(-W / 2, -H * 0.17);
    ctx.globalAlpha = k;
    lines.forEach((l, i) => {
      const tw = ctx.measureText(l).width;
      const y = y0 + i * lh;
      ctx.fillStyle = this.plan.accent;
      ctx.beginPath();
      ctx.roundRect(W / 2 - tw / 2 - 30, y - lh / 2 + 4, tw + 60, lh - 8, 22);
      ctx.fill();
      ctx.fillStyle = "#0a0a0a";
      ctx.fillText(l, W / 2, y + 4);
    });
    ctx.restore();
  }

  private drawCaption(c: Caption, now: number) {
    const { ctx } = this;
    const style = this.plan.captionStyle;
    const local = now - c.start;
    const k = ease(local / 0.12);
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    if (style === "bold-pop") {
      ctx.font = `400 104px ${this.fonts.caption}`;
      const text = c.text.toUpperCase();
      const lines = this.wrap(text, W * 0.82);
      const words = lines.flat();
      const active = Math.min(words.length - 1, Math.floor(((now - c.start) / Math.max(0.01, c.end - c.start)) * words.length));
      const lh = 116;
      const cy = H * 0.68;
      const y0 = cy - ((lines.length - 1) * lh) / 2;
      ctx.translate(W / 2, cy);
      ctx.scale(0.8 + 0.2 * k, 0.8 + 0.2 * k);
      ctx.translate(-W / 2, -cy);
      let wi = 0;
      const space = ctx.measureText(" ").width;
      lines.forEach((line, li) => {
        const widths = line.map((w) => ctx.measureText(w).width);
        let x = W / 2 - (widths.reduce((a, b) => a + b, 0) + space * (line.length - 1)) / 2;
        const y = y0 + li * lh;
        line.forEach((w, i) => {
          const cx = x + widths[i] / 2;
          ctx.lineJoin = "round";
          ctx.lineWidth = 16;
          ctx.strokeStyle = "rgba(0,0,0,0.92)";
          ctx.shadowColor = "rgba(0,0,0,0.5)";
          ctx.shadowBlur = 18;
          ctx.strokeText(w, cx, y);
          ctx.shadowBlur = 0;
          ctx.fillStyle = wi === active ? this.plan.accent : "#ffffff";
          ctx.fillText(w, cx, y);
          x += widths[i] + space;
          wi++;
        });
      });
    } else if (style === "boxed") {
      ctx.font = `700 64px ${this.fonts.body}`;
      const lines = this.wrap(c.text, W * 0.8).map((l) => l.join(" "));
      const lh = 84;
      const y0 = H * 0.74 - ((lines.length - 1) * lh) / 2;
      ctx.globalAlpha = k;
      lines.forEach((l, i) => {
        const tw = ctx.measureText(l).width;
        const y = y0 + i * lh;
        ctx.fillStyle = "rgba(10,10,10,0.86)";
        ctx.beginPath();
        ctx.roundRect(W / 2 - tw / 2 - 26, y - lh / 2 + 6, tw + 52, lh - 12, 16);
        ctx.fill();
        ctx.fillStyle = "#fff";
        ctx.fillText(l, W / 2, y + 2);
      });
    } else {
      ctx.font = `600 58px ${this.fonts.body}`;
      const lines = this.wrap(c.text, W * 0.84).map((l) => l.join(" "));
      const lh = 72;
      const y0 = H * 0.8 - ((lines.length - 1) * lh) / 2;
      ctx.globalAlpha = k;
      ctx.shadowColor = "rgba(0,0,0,0.85)";
      ctx.shadowBlur = 14;
      ctx.fillStyle = "#fff";
      lines.forEach((l, i) => ctx.fillText(l, W / 2, y0 + i * lh));
    }
    ctx.restore();
  }

  /** Plays the whole edit once in real time while recording it. */
  async record(onProgress: (p: number) => void): Promise<{ blob: Blob; mime: string }> {
    const mime = pickMime();
    if (!mime) throw new Error("This browser can't record video. Use Chrome on a laptop.");
    this.ensureAudio();
    await this.audio!.resume();
    await this.seek(0);
    const stream = this.canvas.captureStream(30);
    this.recDest!.stream.getAudioTracks().forEach((t) => stream.addTrack(t));
    const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 12_000_000, audioBitsPerSecond: 192_000 });
    const chunks: Blob[] = [];
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    const prevOnTime = this.onTime;
    this.onTime = (t) => {
      prevOnTime?.(t);
      onProgress(t / this.total);
    };
    return new Promise((res, rej) => {
      rec.onstop = () => {
        this.onTime = prevOnTime;
        stream.getVideoTracks().forEach((t) => t.stop());
        res({ blob: new Blob(chunks, { type: mime.split(";")[0] }), mime });
      };
      rec.onerror = () => rej(new Error("Recording failed."));
      this.onEnd = () => setTimeout(() => rec.state !== "inactive" && rec.stop(), 200);
      rec.start(500);
      this.play();
    });
  }

  cancelRecording() {
    this.onEnd?.();
    this.pause();
  }

  destroy() {
    this.destroyed = true;
    cancelAnimationFrame(this.raf);
    this.pause();
    this.vids.forEach((v) => {
      v.removeAttribute("src");
      v.load();
    });
    this.host.remove();
    void this.audio?.close();
  }
}

export const segAt = (plan: EditPlan, t: number): { seg?: Segment; i: number } => {
  let acc = 0;
  for (let i = 0; i < plan.segments.length; i++) {
    const s = plan.segments[i];
    const d = s.end - s.start;
    if (t < acc + d) return { seg: s, i };
    acc += d;
  }
  return { i: -1 };
};
