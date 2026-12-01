/**
 * The decorative Constellation Hand illustration — 21 luminous hand landmarks
 * styled as a star constellation. Pure artwork: zero interactive controls.
 */
export default function HandIllustration({ className = "" }) {
  return (
    <svg className={`w-full h-full relative z-10 ${className}`} viewBox="0 0 320 140" xmlns="http://www.w3.org/2000/svg">
      <g opacity="0.75" stroke="#22d3ee" strokeDasharray="3 2" strokeLinecap="round" strokeWidth="1.6">
        <line x1="160" x2="135" y1="125" y2="100" /><line x1="160" x2="152" y1="125" y2="92" />
        <line x1="160" x2="168" y1="125" y2="92" /><line x1="160" x2="185" y1="125" y2="98" />
        <line x1="135" x2="115" y1="100" y2="82" /><line x1="115" x2="105" y1="82" y2="62" />
        <line x1="105" x2="98" y1="62" y2="45" /><line x1="152" x2="148" y1="92" y2="68" />
        <line x1="148" x2="145" y1="68" y2="48" /><line x1="145" x2="142" y1="48" y2="30" />
        <line x1="168" x2="168" y1="92" y2="64" /><line x1="168" x2="168" y1="64" y2="42" />
        <line x1="168" x2="168" y1="42" y2="24" /><line x1="185" x2="190" y1="98" y2="72" />
        <line x1="190" x2="192" y1="72" y2="52" /><line x1="192" x2="194" y1="52" y2="38" />
        <line x1="185" x2="208" y1="98" y2="84" /><line x1="208" x2="218" y1="84" y2="70" />
        <line x1="218" x2="225" y1="70" y2="56" />
      </g>
      <g>
        <circle cx="160" cy="125" fill="#facc15" filter="drop-shadow(0 0 6px #facc15)" r="5" />
        <circle cx="160" cy="125" fill="#ffffff" r="2" />
        <circle cx="135" cy="100" fill="#2dd4bf" r="3.5" />
        <circle cx="115" cy="82" fill="#2dd4bf" r="3.5" />
        <circle cx="105" cy="62" fill="#2dd4bf" r="3.5" />
        <polygon fill="#facc15" filter="drop-shadow(0 0 5px #facc15)" points="98,39 100,43 104,45 100,47 98,51 96,47 92,45 96,43" />
        <circle cx="152" cy="92" fill="#2dd4bf" r="3.5" />
        <circle cx="148" cy="68" fill="#2dd4bf" r="3.5" />
        <circle cx="145" cy="48" fill="#2dd4bf" r="3.5" />
        <polygon fill="#facc15" filter="drop-shadow(0 0 5px #facc15)" points="142,24 144,28 148,30 144,32 142,36 140,32 136,30 140,28" />
        <circle cx="168" cy="92" fill="#2dd4bf" r="3.5" />
        <circle cx="168" cy="64" fill="#2dd4bf" r="3.5" />
        <circle cx="168" cy="42" fill="#2dd4bf" r="3.5" />
        <polygon fill="#facc15" filter="drop-shadow(0 0 5px #facc15)" points="168,18 170,22 174,24 170,26 168,30 166,26 162,24 166,22" />
        <circle cx="190" cy="72" fill="#2dd4bf" r="3.5" />
        <circle cx="192" cy="52" fill="#2dd4bf" r="3.5" />
        <polygon fill="#facc15" filter="drop-shadow(0 0 4px #facc15)" points="194,32 196,36 200,38 196,40 194,44 192,40 188,38 192,36" />
        <circle cx="185" cy="98" fill="#2dd4bf" r="3.5" />
        <circle cx="208" cy="84" fill="#2dd4bf" r="3.5" />
        <circle cx="218" cy="70" fill="#2dd4bf" r="3.5" />
        <polygon fill="#facc15" filter="drop-shadow(0 0 4px #facc15)" points="225,50 227,54 231,56 227,58 225,62 223,58 219,56 223,54" />
      </g>
    </svg>
  );
}
