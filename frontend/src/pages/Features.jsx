import FeatureCard from "../components/FeatureCard";
import SectionHeader from "../components/SectionHeader";
import useReveal from "../hooks/useReveal";

const StarIcon = ({ className = "w-7 h-7" }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor">
    <path d="M12 2l2.4 6.8L21.5 10l-5.3 4.8 1.6 7.2L12 18.2 6.2 22l1.6-7.2L2.5 10l7.1-1.2z" />
  </svg>
);

export default function Features() {
  const cardsReveal = useReveal();
  const metricsReveal = useReveal();
  return (
    <section className="w-full py-6 lg:py-10 relative">
      <SectionHeader
        eyebrow="BUILT FOR REAL CONVERSATIONS"
        title="Features ✨"
        description="Everything IsyaratKu does runs on a plain laptop and a standard webcam — no special hardware, no cloud video, no interpreter queue."
      />

      <div ref={cardsReveal} className="grid grid-cols-1 md:grid-cols-2 gap-gutter">
        <FeatureCard
          accent="cyan"
          title="Real-time camera-only tracking"
          icon={<span className="material-symbols-outlined" style={{ fontSize: 28 }}>sensors</span>}
          footer={
            <div className="flex items-center gap-2 w-full">
              <span className="w-2.5 h-2.5 rounded-full" style={{ background: "#22d3ee", boxShadow: "0 0 6px #22d3ee" }} />
              <span className="font-label-sm font-semibold text-on-surface">No sensor gloves · no depth cameras · no wearables</span>
            </div>
          }
        >
          MediaPipe Holistic extracts 258 skeletal points per frame from any ordinary webcam at 30 FPS. Signing is
          recognised from motion alone — hands, pose, and facial context — so users can walk up and start signing
          with zero setup or calibration.
        </FeatureCard>

        <FeatureCard
          accent="teal"
          title="Dual BIM | ASL language switching"
          icon={<span className="material-symbols-outlined" style={{ fontSize: 28 }}>translate</span>}
          footer={
            <div className="flex items-center gap-2 w-full">
              <span className="gloss-chip">BIM</span>
              <span className="gloss-chip" style={{ color: "#2dd4bf", borderColor: "rgba(45,212,191,0.4)", background: "rgba(45,212,191,0.12)" }}>ASL</span>
              <span className="font-label-sm font-semibold text-on-surface-variant">one toggle, instant switch</span>
            </div>
          }
        >
          A single toggle on the live translator switches recognition between Bahasa Isyarat Malaysia (BIM) — the
          native language of Malaysia's Deaf community — and American Sign Language (ASL), serving local users and
          international visitors with the same interface.
        </FeatureCard>

        <FeatureCard
          accent="gold"
          title="Natural Bahasa Melayu grammar synthesis"
          icon={<span className="material-symbols-outlined" style={{ fontSize: 28 }}>auto_awesome</span>}
          footer={
            <div className="flex items-center gap-2 w-full">
              <span className="material-symbols-outlined" style={{ color: "#facc15", fontSize: 18 }}>psychology</span>
              <span className="font-label-sm font-semibold text-on-surface">ILMU GLM 5.3 Flash · sovereign Malaysian AI</span>
            </div>
          }
        >
          Recognised glosses like <em>SAYA · SAKIT · KEPALA · DEMAM</em> are keyword-like and uninflected. ILMU GLM
          5.3 Flash reconstructs them into one fluent sentence — <em>"Saya mengalami sakit kepala dan demam."</em> —
          with correct Malay grammar, instead of a robotic word-by-word join. An offline fallback keeps the
          conversation going even without connectivity.
        </FeatureCard>

        <FeatureCard
          accent="cyan"
          title="Bidirectional voice-to-text replies"
          icon={<span className="material-symbols-outlined" style={{ fontSize: 28 }}>graphic_eq</span>}
          footer={
            <div className="flex items-center gap-2 w-full">
              <span className="material-symbols-outlined" style={{ color: "#22d3ee", fontSize: 18 }}>mic</span>
              <span className="font-label-sm font-semibold text-on-surface">ms-MY speech recognition + TTS replay</span>
            </div>
          }
        >
          The hearing user simply speaks in Bahasa Melayu — their reply is transcribed live (SpeechRecognition,
          ms-MY) and shown as text on screen for the Deaf user, while every translated sentence can be replayed
          aloud with Malay speech synthesis. One device, both directions, no typing needed.
        </FeatureCard>
      </div>

      {/* Under-the-hood numbers */}
      <div ref={metricsReveal} className="glass-card p-6 lg:p-8 mt-10" style={{ border: "1px solid rgba(45,212,191,0.3)" }}>
        <h3 className="font-display font-bold text-on-surface mb-6" style={{ fontSize: "1.375rem" }}>
          Under the starlight ✨ — recognition quality
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
          {[
            ["95.4%", "Top-1 accuracy", "#facc15"],
            ["99.0%", "Top-3 accuracy", "#2dd4bf"],
            ["95.2%", "Macro F1", "#22d3ee"],
          ].map(([value, label, color]) => (
            <div key={label} className="text-center">
              <div className="font-display font-bold starry-glow-yellow" style={{ fontSize: "2.5rem", color }}>{value}</div>
              <div className="font-label-sm font-bold uppercase tracking-widest text-on-surface-variant">{label}</div>
              <div className="font-label-sm text-on-surface-variant mt-1">official held-out split · 1,621 clips · 117 classes</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
