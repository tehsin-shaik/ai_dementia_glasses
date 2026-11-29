import Link from "next/link";

import GlassesShowcase from "./GlassesShowcase";
import PhoneShowcase from "./PhoneShowcase";
import HomeNav from "./HomeNav";

type Availability = "browser" | "phone" | "simulated";

const AVAILABILITY_LABEL: Record<Availability, string> = {
  browser: "Works in the browser",
  phone: "Uses your phone",
  simulated: "Simulated device",
};

const MODULES: { key: string; title: string; text: string; availability: Availability; icon: string }[] = [
  { key: "recognition", title: "Familiar faces & labelled objects", availability: "browser", icon: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm0 2c-4 0-7 2-7 4.5V20h14v-1.5c0-2.5-3-4.5-7-4.5Z", text: "“Who is this?” matches only people your caregiver enrolled. “What is this?” reads a MemoryCue QR label and says where it was last seen." },
  { key: "reminders", title: "Reminders & alerts", availability: "browser", icon: "M12 3a7 7 0 0 0-7 7v4l-2 3h18l-2-3v-4a7 7 0 0 0-7-7Zm0 18a2.5 2.5 0 0 0 2.4-2H9.6A2.5 2.5 0 0 0 12 21Z", text: "Today's plan from your caregiver, with a gentle sound, a vibration and a notification when something is due." },
  { key: "tracker", title: "Location & safe place", availability: "phone", icon: "M12 22s7-6.5 7-12a7 7 0 1 0-14 0c0 5.5 7 12 7 12Zm0-9.5a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5Z", text: "How far you are from a safe place you set, kept on the phone only. A gentle note, never an alarm." },
  { key: "zoom", title: "Zoom in and out", availability: "phone", icon: "M10 4a6 6 0 1 0 3.9 10.6l5.2 5.2 1.4-1.4-5.2-5.2A6 6 0 0 0 10 4Zm-1 3h2v2h2v2h-2v2H9v-2H7V9h2V7Z", text: "1× to 4× on the camera to read a label or a sign across the room." },
  { key: "motion", title: "Activity reading", availability: "phone", icon: "M13 5.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3ZM9.5 22l2-6 2 2v4h2v-5.5l-2-2 .6-3A6 6 0 0 0 18 13v-2a4 4 0 0 1-3.3-1.8l-1-1.6A2 2 0 0 0 12 6.8c-.3 0-.6 0-.8.1L6 9v5h2v-3.6l1.8-.7L8 16l-2 6h3.5Z", text: "A small model trained on public phone data names still, walking, stairs or fast movement. Not fall detection, and it says so." },
  { key: "calls", title: "Calls to loved ones", availability: "browser", icon: "M6.6 10.8a15 15 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.6 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.6 3.6a1 1 0 0 1-.25 1L6.6 10.8Z", text: "One tap on a name your caregiver added opens the dialler. Nothing to remember." },
  { key: "vitals", title: "Heart rate, temperature, sleep", availability: "simulated", icon: "M12 21s-8-5.3-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.7-8 11-8 11Z", text: "Shown from a clearly labelled simulated companion device until real hardware exists. Not medical monitoring." },
];

function Window({ title, children, className = "" }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={`mc-window ${className}`}>
      <div className="mc-window-bar" aria-hidden="true">
        <i /><i /><i />
        <b>{title}</b>
      </div>
      <div className="mc-window-body">{children}</div>
    </div>
  );
}

export default function HomePage() {
  return (
    <main className="mc-page">
      <HomeNav />
      <GlassesShowcase />

      <section className="mc-block" id="modules" aria-labelledby="modules-title">
        <div className="mc-wrap mc-center">
          <h2 id="modules-title">Seven modules. Switched on by someone who knows you.</h2>
          <p className="mc-lead">A caregiver chooses which modules are on. Each one says plainly whether it is real in the browser, uses your phone&apos;s sensors, or is a simulated device until the hardware exists.</p>
          <div className="mc-grid">
            {MODULES.map((module) => (
              <Window key={module.key} title={module.title.split(" ")[0]} className={module.key === "vitals" ? "mc-grid-center" : ""}>
                <span className="mc-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" width="22" height="22"><path d={module.icon} fill="currentColor" /></svg>
                </span>
                <span className={`mc-tag mc-tag-${module.availability}`}>{AVAILABILITY_LABEL[module.availability]}</span>
                <h3>{module.title}</h3>
                <p>{module.text}</p>
              </Window>
            ))}
          </div>
        </div>
      </section>

      <section className="mc-band mc-pin" aria-labelledby="ask-title">
        <div className="mc-pin-stage">
        <div className="mc-wrap mc-split">
          <PhoneShowcase />
          <div>
            <h2 id="ask-title">Ask. Hear the answer. See why.</h2>
            <p className="mc-lead">Every answer comes with the saved moment behind it, or an honest “I don&apos;t know”. Spoken aloud, in English or Arabic, in large rounded type.</p>
            <div className="mc-lens" aria-label="Example answer">
              <small>YOU ASKED</small>
              <div className="mc-lens-q">“Where did I leave my keys?”</div>
              <div className="mc-lens-a">Last recorded: your keys on the kitchen counter at 10:18 AM.</div>
              <div className="mc-lens-m">From a saved moment · reviewed by your caregiver</div>
            </div>
            <div className="mc-actions mc-actions-left">
              <Link className="mc-button" href="/app">Open the wearer app</Link>
              <Link className="mc-link" href="/experience">First-person experience ›</Link>
            </div>
          </div>
        </div>
        </div>
      </section>

      <section className="mc-block" id="research" aria-labelledby="research-title">
        <div className="mc-wrap mc-center">
          <h2 id="research-title">Built as research, measured like research.</h2>
          <p className="mc-lead">Software only, no hardware claims. The parts that learn from data come with numbers and limits you can read.</p>
          <div className="mc-stats">
            <Window title="Activity model"><b>0.93</b><span>balanced accuracy on people the model never saw</span></Window>
            <Window title="Transfer"><b>0.75–0.79</b><span>when the phone is worn somewhere new</span></Window>
            <Window title="Data"><b>54</b><span>subjects across two public IMU datasets</span></Window>
            <Window title="Tests"><b>370+</b><span>automated API and browser tests</span></Window>
          </div>
          <p className="mc-footnote">Details, ablations and limits in <code>docs/EVALUATION.md</code>.</p>
        </div>
      </section>

      <section className="mc-block mc-band" aria-labelledby="caregiver-title">
        <div className="mc-wrap mc-split">
          <div>
            <h2 id="caregiver-title">Caregivers set it up once.</h2>
            <p className="mc-lead">People, phone numbers, important objects with printable QR labels, today&apos;s schedule, and which modules are on. Everything the glasses say traces back to something a caregiver or the wearer saved.</p>
            <div className="mc-actions mc-actions-left">
              <Link className="mc-button" href="/caregiver">Open caregiver setup</Link>
            </div>
          </div>
          <Window title="Caregiver · Alex">
            <ul className="mc-rows">
              <li><div><b>Sarah</b><span>Daughter · +971 50 123 4567</span></div><span className="mc-tag mc-tag-browser">Face enrolled</span></li>
              <li><div><b>Keys</b><span>QR label printed · last seen kitchen counter</span></div><span className="mc-tag mc-tag-browser">Object</span></li>
              <li><div><b>Glasses modules</b><span>6 of 7 on · vitals off</span></div><span className="mc-tag mc-tag-phone">Switches</span></li>
            </ul>
          </Window>
        </div>
      </section>

      <footer className="mc-footer">
        <div className="mc-wrap">
          <span>MemoryCue · research prototype · no hardware exists yet · not a medical device</span>
          <span>Glasses shown are a concept render; brand marks removed, no affiliation.</span>
        </div>
      </footer>
    </main>
  );
}
