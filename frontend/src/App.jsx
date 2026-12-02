import { Routes, Route } from "react-router-dom";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import Starfield from "./components/Starfield";
import Home from "./pages/Home";
import HowItWorks from "./pages/HowItWorks";
import Features from "./pages/Features";
import Community from "./pages/Community";
import Mission from "./pages/Mission";
import Demo from "./pages/Demo";
import Words from "./pages/Words";

export default function App() {
  return (
    <div className="relative min-h-screen flex flex-col">
      <Starfield />
      <Navbar />
      <main className="relative z-10 w-full pt-32 mx-auto px-margin-mobile lg:px-margin flex-1" style={{ maxWidth: 1440 }}>
        <div className="flex flex-col w-full relative">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/how-it-works" element={<HowItWorks />} />
            <Route path="/features" element={<Features />} />
            <Route path="/community" element={<Community />} />
            <Route path="/mission" element={<Mission />} />
            <Route path="/demo" element={<Demo />} />
            <Route path="/words" element={<Words />} />
          </Routes>
        </div>
      </main>
      <Footer />
    </div>
  );
}
