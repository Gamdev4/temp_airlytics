import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { HomeSection } from "../types";
import { SectionCard } from "./SectionCard";

type SectionCarouselProps = {
  sections: HomeSection[];
  activeSection: number;
  onSelect: (index: number) => void;
  onEnter: (section: HomeSection) => void;
};

export function SectionCarousel({ sections, activeSection, onSelect, onEnter }: SectionCarouselProps) {
  const carouselRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<(HTMLElement | null)[]>([]);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    startTime: number;
    startScrollLeft: number;
    startIndex: number;
    axis: "pending" | "horizontal" | "vertical";
    moved: boolean;
  } | null>(null);
  const scrollSyncTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasMounted = useRef(false);
  const requestedIndex = useRef<number | null>(null);
  const suppressClick = useRef(false);
  const [isDragging, setIsDragging] = useState(false);

  function scrollToSection(index: number, behavior: ScrollBehavior = "smooth") {
    const carousel = carouselRef.current;
    const card = cardRefs.current[index];
    if (!carousel || !card) return;

    const carouselRect = carousel.getBoundingClientRect();
    const cardRect = card.getBoundingClientRect();
    carousel.scrollTo({
      left: carousel.scrollLeft + cardRect.left - carouselRect.left - (carousel.clientWidth - card.clientWidth) / 2,
      behavior,
    });
  }

  useLayoutEffect(() => {
    const shouldScroll = requestedIndex.current === activeSection;
    requestedIndex.current = null;
    if (shouldScroll || !hasMounted.current) {
      scrollToSection(activeSection, hasMounted.current ? "smooth" : "instant");
    }
    hasMounted.current = true;
  }, [activeSection]);

  useEffect(() => () => {
    if (scrollSyncTimeout.current) clearTimeout(scrollSyncTimeout.current);
  }, []);

  function selectSection(index: number) {
    requestedIndex.current = index;
    onSelect(index);
  }

  function moveSection(direction: number) {
    selectSection((activeSection + direction + sections.length) % sections.length);
  }

  function syncActiveSection() {
    if (dragRef.current) return;
    if (scrollSyncTimeout.current) clearTimeout(scrollSyncTimeout.current);
    scrollSyncTimeout.current = setTimeout(() => {
      const carousel = carouselRef.current;
      if (!carousel) return;

      const carouselRect = carousel.getBoundingClientRect();
      const carouselCenter = carouselRect.left + carousel.clientWidth / 2;
      const nearestIndex = cardRefs.current.reduce(
        (nearest, card, index) => {
          if (!card) return nearest;
          const cardRect = card.getBoundingClientRect();
          const distance = Math.abs(cardRect.left + cardRect.width / 2 - carouselCenter);
          return distance < nearest.distance ? { index, distance } : nearest;
        },
        { index: activeSection, distance: Number.POSITIVE_INFINITY },
      ).index;

      if (nearestIndex !== activeSection) onSelect(nearestIndex);
    }, 140);
  }

  function handlePointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    if (event.target instanceof Element && event.target.closest("button")) return;

    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startTime: performance.now(),
      startScrollLeft: event.currentTarget.scrollLeft,
      startIndex: activeSection,
      axis: event.pointerType === "mouse" ? "horizontal" : "pending",
      moved: false,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
    setIsDragging(true);
  }

  function handlePointerMove(event: React.PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    if (drag?.pointerId !== event.pointerId) return;

    const delta = event.clientX - drag.startX;
    const deltaY = event.clientY - drag.startY;
    if (drag.axis === "pending" && Math.max(Math.abs(delta), Math.abs(deltaY)) > 8) {
      drag.axis = Math.abs(delta) > Math.abs(deltaY) ? "horizontal" : "vertical";
    }
    if (drag.axis !== "horizontal") return;

    if (Math.abs(delta) > 4) {
      drag.moved = true;
    }
    if (event.pointerType === "mouse" && drag.moved) event.preventDefault();
    event.currentTarget.scrollLeft = drag.startScrollLeft - delta;
  }

  function handlePointerEnd(event: React.PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    if (drag?.pointerId !== event.pointerId) return;

    const distance = event.clientX - drag.startX;
    const elapsed = Math.max(performance.now() - drag.startTime, 1);
    const velocity = Math.abs(distance) / elapsed;
    const swipeThreshold = Math.min(120, Math.max(56, (carouselRef.current?.clientWidth ?? 0) * 0.05));
    const shouldAdvance =
      drag.axis === "horizontal" &&
      (Math.abs(distance) >= swipeThreshold || (Math.abs(distance) >= 12 && velocity >= 0.3));
    const targetIndex = shouldAdvance
      ? (drag.startIndex + (distance < 0 ? 1 : -1) + sections.length) % sections.length
      : drag.startIndex;

    suppressClick.current = drag.moved;
    dragRef.current = null;
    setIsDragging(false);
    if (scrollSyncTimeout.current) clearTimeout(scrollSyncTimeout.current);

    if (targetIndex !== activeSection) {
      selectSection(targetIndex);
    } else {
      scrollToSection(targetIndex);
    }
  }

  function handleClickCapture(event: React.MouseEvent<HTMLDivElement>) {
    if (!suppressClick.current) return;
    suppressClick.current = false;
    event.preventDefault();
    event.stopPropagation();
  }

  function focusNeighbor(index: number) {
    moveSection(index > activeSection ? 1 : -1);
  }

  return (
    <>
      <div className="mx-auto mb-5 flex w-[var(--slide-width)] items-end justify-between">
        <div>
          <p className="mb-2 text-[10px] font-bold tracking-[1.8px] text-[#91a599]">SECCIONES</p>
          <h1 className="text-[26px] font-semibold tracking-[-1.4px] sm:text-[clamp(24px,3vw,34px)]">
            Explora Airlytics.
          </h1>
        </div>
        <div className="flex items-center gap-2 pb-1">
          <button
            className="grid size-8 place-items-center rounded-full border border-white/10 bg-white/4 transition hover:-translate-y-0.5 hover:bg-white/10 sm:size-9"
            onClick={() => moveSection(-1)}
            aria-label="Sección anterior"
          >
            ←
          </button>
          <span className="min-w-[55px] text-center text-xs font-semibold">
            {String(activeSection + 1).padStart(2, "0")}{" "}
            <span className="font-normal text-[#76847a]">/ {String(sections.length).padStart(2, "0")}</span>
          </span>
          <button
            className="grid size-8 place-items-center rounded-full border border-white/10 bg-white/4 transition hover:-translate-y-0.5 hover:bg-white/10 sm:size-9"
            onClick={() => moveSection(1)}
            aria-label="Sección siguiente"
          >
            →
          </button>
        </div>
      </div>

      <div
        className={`relative left-1/2 -ml-[50vw] h-[min(72vh,540px)] min-h-[440px] w-screen touch-pan-y overflow-x-auto overflow-y-hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${isDragging ? "cursor-grabbing snap-none scroll-auto select-none" : "cursor-grab snap-x snap-mandatory scroll-smooth"}`}
        ref={carouselRef}
        onScroll={syncActiveSection}
        onClickCapture={handleClickCapture}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        aria-label="Carrusel de secciones"
        role="region"
        tabIndex={0}
      >
        <div className="flex h-full w-max gap-6 px-[calc((100vw-var(--slide-width))/2)]">
          {sections.map((section, index) => (
            <SectionCard
              key={section.name}
              section={section}
              index={index}
              isActive={activeSection === index}
              cardRef={(element) => { cardRefs.current[index] = element; }}
              onFocusSection={focusNeighbor}
              onEnter={onEnter}
            />
          ))}
        </div>
      </div>

      <div className="mt-4 flex flex-col items-center gap-2.5">
        <div className="flex items-center gap-2" aria-label="Seleccionar sección">
          {sections.map((section, index) => (
            <button
              className={`h-2 rounded-full transition-all ${activeSection === index ? "w-[19px] bg-[#f6b58c]" : "w-2 bg-white/30"}`}
              key={section.name}
              onClick={() => selectSection(index)}
              aria-label={`Mostrar ${section.name}`}
              aria-current={activeSection === index ? "true" : undefined}
            />
          ))}
        </div>
      </div>
    </>
  );
}
