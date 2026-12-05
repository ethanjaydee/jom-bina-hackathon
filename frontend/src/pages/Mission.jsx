import SectionHeader from "../components/SectionHeader";
import LaunchButton from "../components/LaunchButton";
import useReveal from "../hooks/useReveal";

export default function Mission() {
  const storyReveal = useReveal();
  const pillarsReveal = useReveal();
  const principlesReveal = useReveal();
  const ctaReveal = useReveal();
  return (
    <section className="w-full py-6 lg:py-10 relative">
      <SectionHeader
        eyebrow="OUR MISSION"
        title="Every voice deserves the stars ✨"
        description="The story and vision behind IsyaratKu — why we build, and who we build for."
      />

      {/* Story */}
      <div ref={storyReveal} className="glass-card p-6 lg:p-8 mb-8" style={{ border: "1px solid rgba(227, 178, 60,0.3)" }}>
        <h3 className="font-display  text-tertiary mb-3 starry-glow-yellow" style={{ fontSize: "1.375rem" }}>
          The barrier we set out to remove
        </h3>
        <div className="flex flex-col gap-4 font-body-md text-on-surface-variant leading-relaxed">
          <p>
            In Malaysia, roughly <strong className="text-on-surface">30,000+ Deaf citizens</strong> use Bahasa Isyarat
            Malaysia as their primary language. Yet at a clinic counter, a bank, or a university help desk, their
            language simply does not exist — conversations happen through scribbled notes, gestures improvised on
            the spot, or an interpreter who must be booked days in advance and is rarely available at all.
          </p>
          <p>
            The result is a quiet, daily exclusion: symptoms described imprecisely, forms filled incorrectly,
            questions left unasked. Not because anyone chose to exclude — but because no bridge existed.
          </p>
          <p>
            <strong className="text-on-surface">IsyaratKu is that bridge.</strong> A Deaf user signs freely in their
            own language; the person across the counter hears fluent Bahasa Melayu. The hearing user replies in
            speech; the Deaf user reads it as text. Two people, one conversation, zero interpreters required.
          </p>
        </div>
      </div>

      {/* Vision pillars */}
      <div ref={pillarsReveal} className="grid grid-cols-1 md:grid-cols-2 gap-gutter mb-8">
        <div className="glass-card p-6 lg:p-7" style={{ border: "1px solid rgba(69, 198, 216,0.3)" }}>
          <div className="w-14 h-14 rounded-2xl flex items-center justify-center mb-5" style={{ background: "rgba(69, 198, 216,0.15)", border: "1px solid rgba(69, 198, 216,0.4)", color: "#45c6d8" }}>
            <span className="material-symbols-outlined" style={{ fontSize: 28 }}>flag</span>
          </div>
          <h3 className="font-display  text-on-surface mb-2" style={{ fontSize: "1.375rem" }}>Our vision</h3>
          <p className="font-body-sm text-on-surface-variant leading-relaxed">
            A Malaysia where being Deaf never decides the quality of your healthcare, banking, or education — where
            the sign language of the Deaf community is a first-class citizen of every public service counter, read
            and answered in real time by technology small enough to sit beside a keyboard.
          </p>
        </div>

        <div className="glass-card p-6 lg:p-7" style={{ border: "1px solid rgba(47, 168, 160,0.3)" }}>
          <div className="w-14 h-14 rounded-2xl flex items-center justify-center mb-5" style={{ background: "rgba(47, 168, 160,0.15)", border: "1px solid rgba(47, 168, 160,0.4)", color: "#2fa8a0" }}>
            <span className="material-symbols-outlined" style={{ fontSize: 28 }}>psychology</span>
          </div>
          <h3 className="font-display  text-on-surface mb-2" style={{ fontSize: "1.375rem" }}>
            Sovereign Malaysian AI — ILMU
          </h3>
          <p className="font-body-sm text-on-surface-variant leading-relaxed">
            The final leap from recognised signs to natural Bahasa Melayu is made by{" "}
            <strong className="text-on-surface">ILMU GLM 5.3 Flash</strong>, a Malaysian sovereign AI. Malay
            grammar, nuance, and idiom are reconstructed at home — not shipped across borders — so even the
            language bridge is built by Malaysia, for Malaysians.
          </p>
        </div>
      </div>

      {/* Principles */}
      <div ref={principlesReveal} className="glass-card p-6 lg:p-8 mb-8" style={{ border: "1px solid rgba(227, 178, 60,0.3)" }}>
        <h3 className="font-display  text-on-surface mb-5" style={{ fontSize: "1.375rem" }}>Principles we sign by ✦</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
          {[
            ["sign_language", "Deaf-first, always", "Every design decision starts from the Deaf user's experience, not the hearing developer's convenience.", "#e3b23c"],
            ["lock", "Privacy by architecture", "Sign video is processed locally and never uploaded — only the final gloss list is sent, and nothing is stored.", "#2fa8a0"],
            ["savings", "Free and open", "No gloves, no subscriptions, no specialised hardware — a webcam and a browser tab are the entire bill of materials.", "#45c6d8"],
          ].map(([icon, title, body, color]) => (
            <div key={title} className="flex flex-col gap-2">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: `${color}22`, border: `1px solid ${color}44`, color }}>
                <span className="material-symbols-outlined" style={{ fontSize: 22 }}>{icon}</span>
              </div>
              <h4 className="font-display  text-on-surface" style={{ fontSize: "1.0625rem" }}>{title}</h4>
              <p className="font-body-sm text-on-surface-variant leading-relaxed">{body}</p>
            </div>
          ))}
        </div>
      </div>

      {/* CTA */}
      <div ref={ctaReveal} className="glass-card p-8 text-center relative overflow-hidden" style={{ border: "1px solid rgba(69, 198, 216,0.3)" }}>
        <p className="font-display  text-on-surface mb-2" style={{ fontSize: "1.5rem" }}>
          Join us under the constellations ✦
        </p>
        <p className="font-body-md text-on-surface-variant max-w-xl mx-auto mb-6">
          IsyaratKu is in open beta — every signer, clinician, and counter officer who tries it brings the
          conversation closer.
        </p>
        <div className="flex justify-center">
          <LaunchButton variant="hero" />
        </div>
      </div>
    </section>
  );
}
