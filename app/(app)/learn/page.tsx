import { PageHead, Card } from "@/components/ui";
import { Frame } from "@/components/Plan";

const SETUP = [
  ["Wipe the lens", "A smudged lens is the main reason phone video looks soft and hazy. Your shirt is fine."],
  ["Use the back camera", "It's 2 to 3 times sharper than the selfie camera. Frame yourself once, then check playback."],
  ["4K 30fps for talking, 24fps for cinematic, 60fps for slow motion", "iPhone: Settings › Camera › Record Video. Android: tap the resolution and fps toggles in the camera app."],
  ["Lock focus and exposure", "Long-press on the subject until AE/AF Lock shows, then drag the sun icon down a little so bright areas don't blow out."],
  ["Turn on the grid", "Put your eyes on the top third line."],
  ["Do Not Disturb and airplane mode", "No notification ruins a perfect take. Keep 20% battery and 5 GB free."],
  ["Phone at eye level, about an arm and a half away", "Tripod or a stack of books. Lens at eye height looks confident."],
];
const LIGHT = [
  ["Face a window", "Soft daylight in front of you, slightly to one side (45°), is the best free light. Never sit with the window behind you."],
  ["Kill mixed light", "Turn off yellow ceiling bulbs when using daylight. Mixed colours look muddy."],
  ["Add one lamp later", "An LED panel bounced off a wall gives soft key light at night."],
  ["Golden hour for aesthetic shots", "The hour after sunrise and before sunset makes anything look cinematic."],
  ["Mic close to your mouth", "A wireless lav mic 15 to 20 cm below your chin is the biggest quality upgrade you can buy."],
  ["Shoot in a soft room", "Curtains, sofa and carpet kill echo. Empty rooms sound cheap."],
  ["Record 5 seconds of silence", "Room tone helps smooth cuts and remove noise in the edit."],
];
const SHOTS = [
  ["Extreme wide", "Shows where you are. First or last shot of an aesthetic film."],
  ["Wide", "Full body and surroundings. Walking shots and scene setting."],
  ["Medium", "Waist up. The default for talking reels."],
  ["Medium close-up", "Chest up. More intimate: great for the hook and key points."],
  ["Close-up", "Face fills the frame. Punch in on a strong line."],
  ["Extreme close-up", "Eyes, hands, a product detail, a keyboard key. Pure texture."],
  ["Top-down", "Phone straight above the table. Unboxing, writing, products, laptops."],
  ["POV", "Phone at your chest or eye looking where you look."],
  ["Over the shoulder", "Behind you looking at your screen. Great for tech and automation demos."],
];
const MOVES = [
  ["Static", "Tripod, nothing moves. 80% of talking-head shots."],
  ["Push-in", "Slowly move toward the subject. Both hands at your chest, walk forward slowly."],
  ["Pull-out", "Start close, move back to reveal the scene."],
  ["Pan", "Rotate left or right from a fixed spot. Slower than you think."],
  ["Tilt", "Rotate up or down: shoes to face, street to sky."],
  ["Orbit", "Half circle around a subject while keeping it centred. Instant cinematic product shot."],
  ["Tracking", "Walk alongside a moving subject at its speed. Bend knees, heel to toe."],
  ["Handheld", "Loose and alive. Vlogs and behind-the-scenes; elbows tucked in."],
  ["Speed ramp", "Shoot 60fps, then speed up and slow down parts in the edit."],
];
const TALK = ["Hook in the first 1.5 seconds with a bold line and big on-screen text. Start mid-sentence, no “hi guys”.", "Medium shot for the main talk; punch in to a close-up on every key line (zoom 115% in the edit).", "Cut every 2 to 3 seconds: change shot size or add B-roll of your screen, product or hands.", "One idea per reel, under 45 seconds unless the story is strong.", "Captions on every word, in the middle third so Instagram's buttons don't cover them.", "End with a loop or a clear ask: “save this for your next launch” beats “follow for more”."];
const FILM = ["Pick one feeling (calm morning, late-night hustle, launch day) and one colour.", "Shoot 24fps with exposure locked, slightly underexposed for mood.", "Sequence: wide → medium → close-up → detail → reveal. 8 to 15 shots of 1 to 2 seconds.", "Shoot through foreground (plant, glass, doorway) for depth.", "Match cuts: end one shot on a motion and start the next with a similar motion.", "Sound design is half the film: keyboard clicks, coffee pour, footsteps under the music.", "Grade warm or teal-orange, add light grain, lower contrast a touch."];
const EDIT = [["Cut the silences", "Remove every pause. Use auto-cut in CapCut."], ["Hook text", "Big, 4 to 7 words, on screen from frame one."], ["Captions", "Auto captions, fix mistakes, highlight key words in blue."], ["B-roll every 3 to 5 s", "Screen recordings, product close-ups, hands typing."], ["Music low", "10 to 15% volume under talking."], ["Colour", "Lift shadows slightly, add warmth, same look every reel."], ["Export", "1080×1920, 30fps (24 for films), high bitrate, high-quality uploads on."], ["Cover", "A frame with your face plus the hook text, so your grid looks consistent."]];

const Steps = ({ items }: { items: string[][] | string[] }) => (
  <ol className="grid gap-3">
    {items.map((x, i) => (
      <li key={i} className="flex gap-3">
        <span className="display grid place-items-center size-7 shrink-0 rounded-full bg-gradient-to-b from-[#4b74ff] to-brand text-white shadow-[0_6px_14px_-6px_rgba(47,91,255,0.8)] font-extrabold text-sm">{i + 1}</span>
        {Array.isArray(x) ? <div><div className="font-semibold">{x[0]}</div><div className="text-sm text-slate-500">{x[1]}</div></div> : <div className="text-[15px]">{x}</div>}
      </li>
    ))}
  </ol>
);

export default function Learn() {
  return (
    <>
      <PageHead title="How to shoot proper videos" sub="Everything the shot lists refer to, explained once. Start with the phone setup, then learn the shots." />
      <div className="grid gap-6 lg:grid-cols-2 mb-8">
        <Card title="Phone setup before every shoot"><Steps items={SETUP} /></Card>
        <Card title="Light and sound"><Steps items={LIGHT} /></Card>
      </div>
      <h2 className="text-xl font-extrabold mb-3">Shot sizes</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 mb-8">
        {SHOTS.map(([n, d]) => <div key={n} className="card p-4"><b>{n}</b><Frame size={n} /><p className="text-sm text-slate-600">{d}</p></div>)}
      </div>
      <h2 className="text-xl font-extrabold mb-3">Camera moves</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 mb-8">
        {MOVES.map(([n, d]) => <div key={n} className="card p-4"><b className="text-brand">{n}</b><p className="text-sm text-slate-600 mt-1">{d}</p></div>)}
      </div>
      <div className="grid gap-6 lg:grid-cols-2 mb-6">
        <Card title="Recipe: a talking-head reel that holds attention"><Steps items={TALK} /></Card>
        <Card title="Recipe: an aesthetic short film"><Steps items={FILM} /></Card>
      </div>
      <Card title="Editing checklist (CapCut, VN or Premiere)">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{EDIT.map(([t, d]) => <div key={t}><b>{t}</b><div className="text-sm text-slate-500">{d}</div></div>)}</div>
      </Card>
    </>
  );
}
