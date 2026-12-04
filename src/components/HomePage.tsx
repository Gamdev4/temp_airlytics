import type { Space } from "../types";
import { SpaceCarousel } from "./SpaceCarousel";

type HomePageProps = {
  spaces: Space[];
  activeSpace: number;
  onSelectSpace: (index: number) => void;
  onEnterSpace: (space: Space) => void;
};

export function HomePage({ spaces, activeSpace, onSelectSpace, onEnterSpace }: HomePageProps) {
  return (
    <section className="mx-auto mt-15 w-full max-w-360 sm:mt-17.5" aria-label="Espacios disponibles">
      <SpaceCarousel
        spaces={spaces}
        activeSpace={activeSpace}
        onSelect={onSelectSpace}
        onEnter={onEnterSpace}
      />
    </section>
  );
}
