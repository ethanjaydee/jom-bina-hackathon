import { Link } from "react-router-dom";
import LaunchButton from "../components/LaunchButton";
import FeatureCard from "../components/FeatureCard";
import SectionHeader from "../components/SectionHeader";
import HandIllustration from "../components/HandIllustration";
import useReveal from "../hooks/useReveal";

const StarIcon = ({ className = "w-7 h-7" }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor">
    <path d="M12 2l2.4 6.8L21.5 10l-5.3 4.8 1.6 7.2L12 18.2 6.2 22l1.6-7.2L2.5 10l7.1-1.2z" />
  </svg>
);

export default function Home() {
  const heroReveal = useReveal();
  const featuresReveal = useReveal();

  return (
    <>
      {/* HERO SECTION */}
      <section className="w-full py-6 lg:py-10 relative">
        {/* Van Gogh-style swirl discs in the hero corners (starry-night site's
            .banner::before/.banner::after) — decorative only */}
        <div className="ik-swirl hidden md:block" style={{ width: 220, height: 220, top: -70, left: -60 }} aria-hidden="true" />
        <div
          className="ik-swirl hidden md:block"
          style={{ width: 260, height: 260, bottom: -90, right: -70, animationDirection: "reverse", animationDuration: "30s" }}
          aria-hidden="true"
        />
        <div ref={heroReveal} className="grid grid-cols-1 lg:grid-cols-12 gap-gutter lg:gap-10 items-center">
          {/* Left Column: Copy & Value Proposition */}
          <div className="lg:col-span-6 flex flex-col gap-5 relative">
            <div className="absolute -top-10 -left-6 hidden sm:block" style={{ color: "#facc15" }}>
              <svg className="w-8 h-8" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 0L14.5 8.5L23 11L14.5 13.5L12 22L9.5 13.5L1 11L9.5 8.5L12 0Z" />
              </svg>
            </div>

            {/* Eyebrow Badge */}
            <div
              className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full w-fit"
              style={{
                background: "rgba(27,35,84,0.9)",
                border: "1px solid rgba(45,212,191,0.4)",
                color: "#2dd4bf",
                boxShadow: "0 0 14px rgba(45,212,191,0.25)",
                backdropFilter: "blur(12px)",
              }}
            >
              <span style={{ color: "#facc15" }}>✦</span>
              <span className="font-label-sm font-bold uppercase tracking-widest">COMMUNICATION FOR EVERYONE</span>
              <span style={{ color: "#facc15" }}>✦</span>
            </div>

            <div className="hidden sm:flex items-center gap-3 -mb-2 mt-1">
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor" style={{ color: "#facc15", filter: "drop-shadow(0 0 8px #facc15)" }}>
                <path d="M12 0L14.5 8.5L23 11L14.5 13.5L12 22L9.5 13.5L1 11L9.5 8.5L12 0Z" />
              </svg>
              <span className="h-px w-12" style={{ background: "linear-gradient(to right, rgba(250,204,21,0.6), rgba(34,211,238,0.4), transparent)" }} />
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor" style={{ color: "#22d3ee" }}>
                <path d="M12 2a10 10 0 0 0 9.7 12.3 10 10 0 1 1-12-12 7.7 7.7 0 0 0 2.3-.3z" />
              </svg>
              <span className="font-label-sm font-bold tracking-wide text-tertiary">Cosmic Gesture Intelligence</span>
            </div>

            {/* Headline */}
            <h1 className="font-display font-bold text-on-surface tracking-tight" style={{ fontSize: "clamp(2.25rem, 5vw, 3.375rem)", lineHeight: 1.15 }}>
              Every conversation deserves to be{" "}
              <span className="text-tertiary relative inline-block font-extrabold starry-glow-yellow">
                heard.
                <svg className="absolute -bottom-2 left-0 w-full h-3 overflow-visible" fill="none" preserveAspectRatio="none" viewBox="0 0 100 12">
                  <path d="M 0 6 Q 50 12, 100 4" stroke="#facc15" strokeLinecap="round" strokeWidth="3.5" />
                  <circle cx="98" cy="4" fill="#fde047" r="2.5" />
                </svg>
              </span>
            </h1>

            {/* Subtext: BIM + ASL → Bahasa Melayu */}
            <p className="font-body-lg text-on-surface-variant max-w-xl leading-relaxed">
              IsyaratKu translates <strong className="text-on-surface">Bahasa Isyarat Malaysia (BIM)</strong> and{" "}
              <strong className="text-on-surface">American Sign Language (ASL)</strong> into natural, expressive{" "}
              <strong className="text-on-surface">Bahasa Melayu</strong> speech and high-clarity text in real time —
              while turning hearing voices into instantaneous visual sign cues, giving natural momentum to mutual
              understanding.
            </p>

            {/* Single hero CTA */}
            <div className="flex flex-wrap items-center gap-4 pt-2">
              <LaunchButton variant="hero" />
              <Link to="/how-it-works" className="font-label-lg font-bold text-primary transition-colors hover:text-tertiary" style={{ textDecoration: "none" }}>
                How it works ✦
              </Link>
            </div>
          </div>

          {/* Right Column: Constellation Hand Tracking illustration showcase (pure visual) */}
          <div className="lg:col-span-6 relative mt-6 lg:mt-0">
            {/* Hanging Star Ornaments */}
            <div className="absolute -top-7 right-8 flex items-start gap-4 z-20 pointer-events-none">
              <div className="flex flex-col items-center swaying-star">
                <div className="w-[1.5px] h-6" style={{ background: "linear-gradient(to bottom, rgba(34,211,238,0.2), rgba(250,204,21,0.6), #facc15)" }} />
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="#facc15" style={{ filter: "drop-shadow(0 0 8px rgba(250,204,21,0.8))" }}>
                  <path d="M12 2l2.4 6.8L21.5 10l-5.3 4.8 1.6 7.2L12 18.2 6.2 22l1.6-7.2L2.5 10l7.1-1.2z" />
                </svg>
              </div>
              <div className="flex flex-col items-center swaying-star-2">
                <div className="w-[1.5px] h-10" style={{ background: "linear-gradient(to bottom, rgba(34,211,238,0.2), rgba(34,211,238,0.6), #22d3ee)" }} />
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="#22d3ee" style={{ filter: "drop-shadow(0 0 8px rgba(34,211,238,0.8))" }}>
                  <path d="M12 0L14 8L22 10L15 15L17 23L12 18L7 23L9 15L2 10L10 8z" />
                </svg>
              </div>
              <div className="flex flex-col items-center swaying-star">
                <div className="w-px h-4" style={{ background: "linear-gradient(to bottom, rgba(250,204,21,0.2), #facc15)" }} />
                <svg className="w-3 h-3" viewBox="0 0 24 24" fill="#facc15">
                  <circle cx="12" cy="12" r="5" />
                </svg>
              </div>
            </div>

            {/* Ambient glows */}
            <div className="absolute -top-8 -right-8 w-72 h-72 rounded-full blur-3xl -z-10 pointer-events-none" style={{ background: "rgba(34,211,238,0.15)" }} />
            <div className="absolute -bottom-8 -left-8 w-60 h-60 rounded-full blur-3xl -z-10 pointer-events-none" style={{ background: "rgba(250,204,21,0.15)" }} />

            {/* Illustration Showcase Card — zero interactive controls */}
            <div className="w-full glass-card p-5 lg:p-7 relative" style={{ border: "1px solid rgba(34,211,238,0.3)" }}>
              <div className="flex items-center justify-between pb-4" style={{ borderBottom: "1px solid rgba(34,44,84,0.6)" }}>
                <div className="flex items-center gap-3">
                  <div>
                    <h3 className="font-display text-on-surface leading-tight flex items-center gap-1.5" style={{ fontSize: "1.125rem" }}>
                      Constellation Hand Tracking <span style={{ color: "#facc15", fontSize: "0.75rem" }}>✨</span>
                    </h3>
                    <p className="font-label-sm font-semibold" style={{ color: "#2dd4bf" }}>21 hand landmarks · real-time starlight aesthetic</p>
                  </div>
                </div>
              </div>

              <div className="relative w-full rounded-2xl p-3.5 overflow-hidden my-4" style={{ background: "#090e29", border: "1px solid rgba(34,44,84,0.8)", boxShadow: "inset 0 2px 8px rgba(0,0,0,0.4)" }}>
                <div className="relative w-full h-56 lg:h-72 flex items-center justify-center rounded-xl overflow-hidden" style={{ background: "rgba(5,8,24,0.8)", border: "1px solid rgba(34,44,84,0.4)" }}>
                  <svg className="absolute inset-0 w-full h-full opacity-20 pointer-events-none" fill="none" viewBox="0 0 320 140">
                    <path d="M 40 100 C 100 30, 220 20, 290 80" stroke="#22d3ee" strokeDasharray="6 6" strokeWidth="1.5" />
                    <path d="M 60 120 C 120 60, 200 50, 270 110" stroke="#facc15" strokeDasharray="8 6" strokeWidth="1.2" />
                  </svg>
                  <HandIllustration />
                  {/* Decorative caption overlay (purely illustrative) */}
                  <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between px-3 py-1.5 rounded-lg" style={{ background: "rgba(27,35,84,0.9)", backdropFilter: "blur(12px)", border: "1px solid rgba(34,211,238,0.2)" }}>
                    <div className="flex items-center gap-2">
                      <span className="material-symbols-outlined" style={{ color: "#facc15", fontSize: 18 }}>waving_hand</span>
                      <span className="font-label-sm font-bold text-on-surface">LIVE ON THE DEMO PAGE ✦</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <span className="w-1 h-3 rounded-full" style={{ background: "#2dd4bf" }} />
                      <span className="w-1 h-5 rounded-full" style={{ background: "#facc15" }} />
                      <span className="w-1 h-4 rounded-full" style={{ background: "#22d3ee" }} />
                      <span className="w-1 h-2 rounded-full" style={{ background: "#2dd4bf" }} />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FEATURE PREVIEW GRID */}
      <section ref={featuresReveal} className="w-full py-10 relative">
        <SectionHeader
          eyebrow="EFFORTLESS INCLUSION"
          title="Engineered for human connection ✨"
          description="IsyaratKu removes the invisible walls between modalities, allowing each person to communicate in their most comfortable, native expression."
        />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter">
          <FeatureCard
            accent="gold"
            title="Clear, friendly chat"
            icon={<StarIcon />}
            footer={
              <>
                <div className="w-8 h-8 rounded-xl flex items-center justify-center" style={{ background: "rgba(250,204,21,0.25)", color: "#facc15" }}>
                  <span className="material-symbols-outlined" style={{ fontSize: 18 }}>graphic_eq</span>
                </div>
                <div className="flex-1">
                  <div className="h-2 rounded-full mb-1.5 w-3/4" style={{ background: "rgba(250,204,21,0.6)" }} />
                  <div className="h-2 rounded-full w-1/2" style={{ background: "#1b2354" }} />
                </div>
              </>
            }
          >
            Instant two-way speech-to-text and text-to-speech with adaptive pacing, caption size controls, and
            sentiment-aware visual cues designed for natural conversational rhythm.
          </FeatureCard>

          <FeatureCard
            accent="teal"
            title="Sign-first thinking"
            icon={<StarIcon />}
            footer={
              <div className="flex items-center justify-between w-full px-2">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ background: "#2dd4bf", boxShadow: "0 0 6px #2dd4bf" }} />
                  <span className="font-label-sm font-semibold text-on-surface">Standard Webcams Supported</span>
                </div>
                <span className="material-symbols-outlined" style={{ color: "#2dd4bf", fontSize: 20 }}>sensors</span>
              </div>
            }
          >
            Built from the ground up alongside Deaf native signers. Computer-vision landmark models track 21 hand
            points and facial expressions without requiring specialized hardware or gloves.
          </FeatureCard>

          <FeatureCard
            accent="cyan"
            title="Made to feel welcoming"
            icon={<StarIcon />}
          >
            High-contrast WCAG AAA typography, customizable dark/warm color modes, screen-reader optimized
            landmarks, and haptic notifications so no message is ever missed.
          </FeatureCard>
        </div>
      </section>
    </>
  );
}
