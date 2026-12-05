/**
 * Shared section header: eyebrow pill + display heading + description.
 */
export default function SectionHeader({ eyebrow, title, description, icon = "✦" }) {
  return (
    <div className="text-center max-w-2xl mx-auto mb-10 flex flex-col items-center gap-2">
      <span className="ik-eyebrow">
        {icon} {eyebrow} {icon}
      </span>
      <h2 className="font-display text-on-surface" style={{ fontSize: "clamp(1.875rem, 4vw, 2.625rem)", lineHeight: 1.2, fontWeight: 500 }}>
        {title}
      </h2>
      {description && (
        <p className="font-body-md text-on-surface-variant max-w-xl">{description}</p>
      )}
    </div>
  );
}
