import FeatureCard from "../components/FeatureCard";
import SectionHeader from "../components/SectionHeader";
import LaunchButton from "../components/LaunchButton";
import useReveal from "../hooks/useReveal";

const DEPLOYMENTS = [
  {
    icon: "local_hospital",
    title: "Klinik Kesihatan",
    color: "#22d3ee",
    body: "Government clinics and hospitals: a Deaf patient describes symptoms in BIM — SAKIT KEPALA, DEMAM — and the counter staff instantly hear and read a natural Malay sentence, then speak a reply the patient sees as text.",
  },
  {
    icon: "school",
    title: "Campus desks",
    color: "#2dd4bf",
    body: "University help desks and student services: registration, hostel, and exam queries handled without booking an interpreter in advance — the laptop on the counter does the translating.",
  },
  {
    icon: "storefront",
    title: "Retail counters",
    color: "#facc15",
    body: "Banks, telco shops, and retail counters: purchase questions, plan explanations, and payment disputes resolved in real time, cutting queue times and repeated visits for Deaf customers.",
  },
];

export default function Community() {
  const pillarsReveal = useReveal();
  const deploymentsReveal = useReveal();
  const ctaReveal = useReveal();
  return (
    <section className="w-full py-6 lg:py-10 relative">
      <SectionHeader
        eyebrow="ACCESSIBILITY FIRST"
        title="Community &amp; Accessibility ✨"
        description="IsyaratKu is designed Deaf-first: every visual, contrast, and interaction choice is made so the Deaf user — not the system — is the one in control of the conversation."
      />

      {/* WCAG + Deaf-first pillars */}
      <div ref={pillarsReveal} className="grid grid-cols-1 md:grid-cols-3 gap-gutter mb-10">
        <FeatureCard
          accent="cyan"
          title="WCAG AAA high-contrast design"
          icon={<span className="material-symbols-outlined" style={{ fontSize: 28 }}>contrast</span>}
        >
          The cosmic dark theme is not just an aesthetic: starlight-white text (#dee0ff) on deep navy (#070B1E)
          exceeds WCAG AAA contrast ratios, and the golden-yellow and cyan accents were chosen for colour-vision
          accessibility as well as beauty. Large display type, clear focus rings, and full keyboard navigation
          complete the picture.
        </FeatureCard>

        <FeatureCard
          accent="gold"
          title="Deaf-first visual feedback cues"
          icon={<span className="material-symbols-outlined" style={{ fontSize: 28 }}>visibility</span>}
        >
          Recognition never depends on sound: the live HUD overlay shows the word being read in bold with its
          confidence, gloss chips accumulate visibly, and the translated sentence appears as high-clarity text
          before — not instead of — any speech. Glowing hand-constellation overlays confirm tracking at a glance.
        </FeatureCard>

        <FeatureCard
          accent="teal"
          title="Public-counter deployment"
          icon={<span className="material-symbols-outlined" style={{ fontSize: 28 }}>point_of_sale</span>}
        >
          One laptop, one webcam, one browser tab. No installation for staff, no app for visitors, no accounts, no
          personal data stored — sign video is processed locally and only the final gloss list is sent for
          sentence reconstruction.
        </FeatureCard>
      </div>

      {/* Deployment showcases */}
      <SectionHeader
        eyebrow="WHERE IT SHINES"
        title="Built for Malaysian public counters"
        description="The places where a Deaf Malaysian most needs a translator — and where hiring a full-time interpreter is hardest."
        icon="✦"
      />
      <div ref={deploymentsReveal} className="grid grid-cols-1 md:grid-cols-3 gap-gutter mb-10">
        {DEPLOYMENTS.map((d) => (
          <div key={d.title} className="glass-card p-6 relative overflow-hidden" style={{ border: `1px solid ${d.color}44` }}>
            <div className="absolute top-0 left-0 right-0" style={{ height: 5, background: `linear-gradient(to right, ${d.color}, transparent)`, boxShadow: `0 0 10px ${d.color}88` }} />
            <div className="w-12 h-12 rounded-2xl flex items-center justify-center mb-4" style={{ background: `${d.color}22`, border: `1px solid ${d.color}44`, color: d.color }}>
              <span className="material-symbols-outlined" style={{ fontSize: 26 }}>{d.icon}</span>
            </div>
            <h3 className="font-display font-bold text-on-surface mb-2" style={{ fontSize: "1.25rem" }}>{d.title}</h3>
            <p className="font-body-sm text-on-surface-variant leading-relaxed">{d.body}</p>
          </div>
        ))}
      </div>

      {/* CTA band */}
      <div ref={ctaReveal} className="glass-card p-8 text-center relative overflow-hidden" style={{ border: "1px solid rgba(250,204,21,0.35)" }}>
        <p className="font-display font-bold text-on-surface mb-2" style={{ fontSize: "1.5rem" }}>
          Try it at your own counter ✦
        </p>
        <p className="font-body-md text-on-surface-variant max-w-xl mx-auto mb-6">
          The live translator runs entirely in the browser — open it on any laptop with a webcam and see the
          constellation tracking for yourself.
        </p>
        <div className="flex justify-center">
          <LaunchButton variant="hero" />
        </div>
      </div>
    </section>
  );
}
