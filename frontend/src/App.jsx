import { lazy, Suspense } from "react";
import { Routes, Route, useLocation } from "react-router-dom";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import Starfield from "./components/Starfield";
import Home from "./pages/Home";

// Route-level code splitting keeps the landing pages in the main bundle while
// /demo and /words load as separate chunks.
const HowItWorks = lazy(() => import("./pages/HowItWorks"));
const Features = lazy(() => import("./pages/Features"));
const Community = lazy(() => import("./pages/Community"));
const Mission = lazy(() => import("./pages/Mission"));
const Demo = lazy(() => import("./pages/Demo"));
const Words = lazy(() => import("./pages/Words"));

export default function App() {
  // /demo gets the static Starfield: the rich backdrop's continuous
  // animations are compositing-heavy behind the demo's backdrop-filter
  // cards and starve the camera capture loop (30 FPS requirement). Every
  // other page renders the full animated sky.
  const { pathname } = useLocation();
  const isDemo = pathname.startsWith("/demo");

  return (
    <div className="relative min-h-screen flex flex-col">
      <Starfield simple={isDemo} />
      <Navbar />
      <main className="relative z-10 w-full pt-32 mx-auto px-margin-mobile lg:px-margin flex-1" style={{ maxWidth: 1440 }}>
        <div className="flex flex-col w-full relative">
          <Suspense fallback={
            <div className="flex items-center justify-center py-24">
              <span className="font-label-sm font-semibold text-on-surface-variant twinkle-star">
                Loading…
              </span>
            </div>
          }>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/how-it-works" element={<HowItWorks />} />
              <Route path="/features" element={<Features />} />
              <Route path="/community" element={<Community />} />
              <Route path="/mission" element={<Mission />} />
              <Route path="/demo" element={<Demo />} />
              <Route path="/words" element={<Words />} />
            </Routes>
          </Suspense>
        </div>
      </main>
      <Footer />
    </div>
  );
}
