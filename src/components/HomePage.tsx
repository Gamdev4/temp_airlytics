import type { HomeSection } from "../types";
import { SectionCarousel } from "./SectionCarousel";

type HomePageProps = {
  sections: HomeSection[];
  activeSection: number;
  onSelectSection: (index: number) => void;
  onEnterSection: (section: HomeSection) => void;
};

export function HomePage({ sections, activeSection, onSelectSection, onEnterSection }: HomePageProps) {
  return (
    <section className="mx-auto mt-15 w-full max-w-360 sm:mt-17.5" aria-label="Secciones disponibles">
      <SectionCarousel
        sections={sections}
        activeSection={activeSection}
        onSelect={onSelectSection}
        onEnter={onEnterSection}
      />
    </section>
  );
}
