import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Space } from "../types";
import { SpaceCard } from "./SpaceCard";

type SpaceCarouselProps = {
  spaces: Space[];
  activeSpace: number;
  onSelect: (index: number) => void;
  onEnter: (space: Space) => void;
};

export function SpaceCarousel({ spaces, activeSpace, onSelect, onEnter }: SpaceCarouselProps) {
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

  function scrollToSpace(index: number, behavior: ScrollBehavior = "smooth") {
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
    const shouldScroll = requestedIndex.current === activeSpace;
    requestedIndex.current = null;
    if (shouldScroll || !hasMounted.current) {
      scrollToSpace(activeSpace, hasMounted.current ? "smooth" : "instant");
    }
    hasMounted.current = true;
  }, [activeSpace]);

  useEffect(() => () => {
    if (scrollSyncTimeout.current) clearTimeout(scrollSyncTimeout.current);
  }, []);

  function selectSpace(index: number) {
    requestedIndex.current = index;
    onSelect(index);
  }

  function moveSpace(direction: number) {
    selectSpace((activeSpace + direction + spaces.length) % spaces.length);
  }

  function syncActiveSpace() {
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
        { index: activeSpace, distance: Number.POSITIVE_INFINITY },
      ).index;

      if (nearestIndex !== activeSpace) onSelect(nearestIndex);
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
      startIndex: activeSpace,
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
      ? (drag.startIndex + (distance < 0 ? 1 : -1) + spaces.length) % spaces.length
      : drag.startIndex;

    suppressClick.current = drag.moved;
    dragRef.current = null;
    setIsDragging(false);
    if (scrollSyncTimeout.current) clearTimeout(scrollSyncTimeout.current);

    if (targetIndex !== activeSpace) {
      selectSpace(targetIndex);
    } else {
      scrollToSpace(targetIndex);
    }
  }

  function handleClickCapture(event: React.MouseEvent<HTMLDivElement>) {
    if (!suppressClick.current) return;
    suppressClick.current = false;
    event.preventDefault();
    event.stopPropagation();
  }

  function focusNeighbor(index: number) {
    moveSpace(index > activeSpace ? 1 : -1);
  }

  return (
    <>
      <div className="mx-auto mb-5 flex w-[var(--slide-width)] items-end justify-between">
        <div>
          <p className="mb-2 text-[10px] font-bold tracking-[1.8px] text-[#91a599]">TU ESPACIO DE TRABAJO</p>
          <h1 className="text-[26px] font-semibold tracking-[-1.4px] sm:text-[clamp(24px,3vw,34px)]">
            Un lugar para cada idea.
          </h1>
        </div>
        <div className="flex items-center gap-2 pb-1">
          <button
            className="grid size-8 place-items-center rounded-full border border-white/10 bg-white/[0.04] transition hover:-translate-y-0.5 hover:bg-white/10 sm:size-9"
            onClick={() => moveSpace(-1)}
            aria-label="Espacio anterior"
          >
            ←
          </button>
          <span className="min-w-[55px] text-center text-xs font-semibold">
            {String(activeSpace + 1).padStart(2, "0")}{" "}
            <span className="font-normal text-[#76847a]">/ {String(spaces.length).padStart(2, "0")}</span>
          </span>
          <button
            className="grid size-8 place-items-center rounded-full border border-white/10 bg-white/[0.04] transition hover:-translate-y-0.5 hover:bg-white/10 sm:size-9"
            onClick={() => moveSpace(1)}
            aria-label="Espacio siguiente"
          >
            →
          </button>
        </div>
      </div>

      <div
        className={`relative left-1/2 -ml-[50vw] h-[min(72vh,540px)] min-h-[440px] w-screen touch-pan-y overflow-x-auto overflow-y-hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${isDragging ? "cursor-grabbing snap-none scroll-auto select-none" : "cursor-grab snap-x snap-mandatory scroll-smooth"}`}
        ref={carouselRef}
        onScroll={syncActiveSpace}
        onClickCapture={handleClickCapture}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        aria-label="Carrusel de espacios"
        role="region"
        tabIndex={0}
      >
        <div className="flex h-full w-max gap-6 px-[calc((100vw-var(--slide-width))/2)]">
          {spaces.map((space, index) => (
            <SpaceCard
              key={space.name}
              space={space}
              index={index}
              isActive={activeSpace === index}
              cardRef={(element) => { cardRefs.current[index] = element; }}
              onFocusSpace={focusNeighbor}
              onEnter={onEnter}
            />
          ))}
        </div>
      </div>

      <div className="mt-4 flex flex-col items-center gap-2.5">
        <div className="flex items-center gap-2" aria-label="Seleccionar espacio">
          {spaces.map((space, index) => (
            <button
              className={`h-2 rounded-full transition-all ${activeSpace === index ? "w-[19px] bg-[#f6b58c]" : "w-2 bg-white/30"}`}
              key={space.name}
              onClick={() => selectSpace(index)}
              aria-label={`Mostrar ${space.name}`}
              aria-current={activeSpace === index ? "true" : undefined}
            />
          ))}
        </div>
      </div>
    </>
  );
}
