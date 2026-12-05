import SectionHeader from "../components/SectionHeader";
import useReveal from "../hooks/useReveal";

const STEPS = [
  {
    n: "01",
    title: "Webcam Capture",
    color: "#22d3ee",
    icon: "videocam",
    body: "Any standard webcam becomes the sensor — no gloves, wearables, or depth cameras. The browser sends small JPEG frames over HTTPS; the server performs all landmark extraction and recognition.",
    detail: "Standard webcam · compact JPEG stream · server recognition",
  },
  {
    n: "02",
    title: "MediaPipe Skeletal Extraction",
    color: "#2dd4bf",
    icon: "polyline",
    body: "The server's MediaPipe Holistic pipeline turns each frame into 258 skeletal values: 33 pose landmarks, plus 21 landmarks per hand — fingertips, joints, and wrist positions rendered as the luminous constellation overlay.",
    detail: "33 pose + 2 × 21 hand landmarks = 258 values/frame",
  },
  {
    n: "03",
    title: "Temporal GRU Gesture Recognition",
    color: "#facc15",
    icon: "sign_language",
    body: "A SignNet neural network (MLP → temporal conv → BiGRU) reads the motion of each clip over time and recognises the sign in Bahasa Isyarat Malaysia (BIM) or American Sign Language (ASL), with a 95.4% top-1 accuracy on the official held-out split.",
    detail: "SignNet BiGRU · BIM & ASL · 95.4% top-1 accuracy",
  },
  {
    n: "04",
    title: "ILMU Bahasa Melayu Reconstruction",
    color: "#facc15",
    icon: "auto_awesome",
    body: "Recognised glosses are uninflected keywords — so ILMU GLM 5.3 Flash, a sovereign Malaysian AI, reconstructs them into one natural, grammatically complete Malay sentence, then speaks it aloud with two-way voice reply support.",
    detail: "ILMU GLM 5.3 Flash · natural Bahasa Melayu · ms-MY speech",
  },
];

const StepCard = ({ step }) => (
  <div
    className="glass-card p-6 lg:p-7 relative overflow-hidden"
    style={{ border: `1px solid ${step.color}55` }}
  >
    <div
      className="absolute top-0 left-0 right-0"
      style={{ height: 5, background: `linear-gradient(to right, ${step.color}, transparent)`, boxShadow: `0 0 10px ${step.color}88` }}
    />
    <div className="flex items-start gap-4">
      <div
        className="w-14 h-14 rounded-2xl flex items-center justify-center flex-shrink-0 font-display font-bold"
        style={{ background: `${step.color}22`, border: `1px solid ${step.color}55`, color: step.color, fontSize: "1.25rem", boxShadow: `0 0 16px ${step.color}33` }}
      >
        <span className="material-symbols-outlined" style={{ fontSize: 28 }}>{step.icon}</span>
      </div>
      <div className="flex-1">
        <span className="font-label-sm font-bold tracking-widest" style={{ color: step.color }}>
          STEP {step.n}
        </span>
        <h3 className="font-display font-bold text-on-surface mb-2" style={{ fontSize: "1.25rem" }}>
          {step.title}
        </h3>
        <p className="font-body-sm text-on-surface-variant leading-relaxed">{step.body}</p>
        <div
          className="mt-4 inline-flex items-center gap-2 px-3 py-1.5 rounded-full"
          style={{ background: "#0f163b", border: `1px solid ${step.color}44` }}
        >
          <span className="w-1.5 h-1.5 rounded-full" style={{ background: step.color, boxShadow: `0 0 6px ${step.color}` }} />
          <span className="font-label-sm font-semibold" style={{ color: step.color }}>{step.detail}</span>
        </div>
      </div>
    </div>
  </div>
);

export default function HowItWorks() {
  const stepsReveal = useReveal();
  const noteReveal = useReveal();
  return (
    <section className="w-full py-6 lg:py-10 relative">
      <SectionHeader
        eyebrow="FROM STARLIGHT TO SPEECH"
        title="How IsyaratKu works ✨"
        description="Four constellation stages carry one signed phrase from a plain webcam to natural spoken Bahasa Melayu — in well under a second per sign."
      />

      {/* Pipeline flow ribbon */}
      <div className="max-w-3xl mx-auto mb-10 hidden md:flex items-center justify-center gap-2 flex-wrap">
        {["Webcam", "MediaPipe 258-Point", "Temporal GRU", "ILMU GLM 5.3 Flash"].map((label, i) => (
          <span key={label} className="flex items-center gap-2">
            <span className="gloss-chip">{label}</span>
            {i < 3 && (
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" style={{ color: "#facc15" }}>
                <path d="M5 12h14M12 5l7 7-7 7" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" />
              </svg>
            )}
          </span>
        ))}
      </div>

      <div ref={stepsReveal} className="flex flex-col gap-6">
        {STEPS.map((step) => (
          <StepCard key={step.n} step={step} />
        ))}
      </div>

      {/* Closing note */}
      <div ref={noteReveal} className="glass-card p-6 mt-10 text-center" style={{ border: "1px solid rgba(250,204,21,0.3)" }}>
        <p className="font-body-md text-on-surface-variant max-w-2xl mx-auto">
          <span className="text-tertiary font-bold">Two-way by design ✦</span> — the hearing user speaks back in
          Malay, and their words appear instantly as text for the Deaf user to read, closing the loop of the
          conversation without a single interpreter on-site.
        </p>
      </div>
    </section>
  );
}
