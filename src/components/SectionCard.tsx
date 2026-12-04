import type { CSSProperties, RefCallback } from "react";
import type { HomeSection } from "../types";

type SectionCardProps = {
  section: HomeSection;
  index: number;
  isActive: boolean;
  cardRef: RefCallback<HTMLElement>;
  onFocusSection: (index: number) => void;
  onEnter: (section: HomeSection) => void;
};

export function SectionCard({ section, index, isActive, cardRef, onFocusSection, onEnter }: SectionCardProps) {
  const cardStyle: CSSProperties = {
    background: `linear-gradient(132deg, color-mix(in srgb, ${section.color}, white 4%), ${section.color} 66%, #111b17)`,
    marginLeft: index === 0 ? 0 : "clamp(-64px, -4vw, -24px)",
    zIndex: isActive ? 10 : 0,
  };

  return (
    <article
      ref={cardRef}
      className={`relative flex h-[calc(100%-24px)] shrink-0 basis-[var(--slide-width)] snap-center flex-col justify-between overflow-hidden rounded-[22px] border p-5 transition-[opacity,transform,border-color,box-shadow] duration-500 sm:rounded-[32px] sm:p-10 ${
        isActive
          ? "translate-y-0 scale-100 border-white/20 opacity-100 shadow-[0_28px_80px_rgba(0,0,0,0.28)]"
          : "translate-y-6 scale-[0.9] cursor-pointer border-white/10 opacity-45 hover:opacity-70"
      }`}
      style={cardStyle}
      aria-label={`${section.name}${isActive ? "" : ", seleccionar sección"}`}
      aria-current={isActive ? "true" : undefined}
      tabIndex={isActive ? undefined : 0}
      onClick={() => {
        if (!isActive) onFocusSection(index);
      }}
      onKeyDown={(event) => {
        if (!isActive && (event.key === "Enter" || event.key === " ")) {
          event.preventDefault();
          onFocusSection(index);
        }
      }}
    >
      <div
        className="pointer-events-none absolute -top-[22%] -right-[15%] aspect-square w-[clamp(220px,26vw,340px)] rounded-full bg-[#f6b58c] opacity-95 blur-[1px] sm:top-[-34%] sm:right-[12%]"
        style={{ backgroundColor: section.accent }}
      />
      <div
        className="pointer-events-none absolute top-[34%] left-[5%] aspect-square w-[clamp(190px,22vw,290px)] rounded-full opacity-[0.88] blur-[1px] sm:top-[41%] sm:left-[13%]"
        style={{ backgroundColor: section.color }}
      />

      <div className="relative z-10 flex items-center justify-between">
        <span className="text-[10px] font-bold tracking-[1.5px] text-white/60">
          SECCIÓN · {String(index + 1).padStart(2, "0")}
        </span>
        <span className="grid size-10 place-items-center rounded-full bg-[#07150f]/45 text-xl text-white/80" aria-hidden="true">
          {section.icon}
        </span>
      </div>

      <div className="relative z-10 flex flex-col items-start gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="drop-shadow-[0_2px_18px_rgba(0,0,0,0.14)]">
          <p className="mb-1 max-w-[500px] text-[13px] text-white/70">{section.description}</p>
          <h2 className="mb-4 text-[clamp(36px,5vw,56px)] leading-[1.08] font-extrabold tracking-[-2.5px]">
            {section.name}
          </h2>
        </div>
        <button
          className="inline-flex items-center gap-3 self-end rounded-[13px] bg-[#f6b58c] px-4 py-3.5 text-sm font-bold text-[#241910] transition hover:-translate-y-0.5 hover:bg-[#ffcaab] sm:px-5"
          onClick={(event) => {
            event.stopPropagation();
            onEnter(section);
          }}
        >
          Abrir <span aria-hidden="true">→</span>
        </button>
      </div>
    </article>
  );
}
