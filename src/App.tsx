import { useState } from "react";
import { BottomNavigation } from "./components/BottomNavigation";
import { Header } from "./components/Header";
import { AnalysisPage } from "./components/AnalysisPage";
import { HomePage } from "./components/HomePage";
import { Onboarding } from "./components/Onboarding";
import { PlaceholderPage } from "./components/PlaceholderPage";
import { navigation, spaces } from "./data/spaces";
import type { Space } from "./types";

function App() {
  const [onboardingComplete, setOnboardingComplete] = useState(false);
  const [activeSpace, setActiveSpace] = useState(1);
  const [currentPage, setCurrentPage] = useState("Inicio");
  const isHome = currentPage === "Inicio";

  function enterSpace(space: Space) {
    setActiveSpace(spaces.indexOf(space));
    setCurrentPage(space.name);
  }

  if (!onboardingComplete) {
    return <Onboarding onComplete={() => setOnboardingComplete(true)} />;
  }

  return (
    <main className="min-h-screen overflow-hidden px-[4.4vw] pt-[20px] pb-[100px] text-[#f1f3eb] sm:px-[4.4vw] sm:pt-[26px] sm:pb-[112px]">
      <Header currentPage={currentPage} onGoHome={() => setCurrentPage("Inicio")} />

      {isHome ? (
        <HomePage
          spaces={spaces}
          activeSpace={activeSpace}
          onSelectSpace={setActiveSpace}
          onEnterSpace={enterSpace}
        />
      ) : currentPage === "Análisis" ? (
        <AnalysisPage />
      ) : (
        <PlaceholderPage
          currentPage={currentPage}
          navigation={navigation}
          onGoHome={() => setCurrentPage("Inicio")}
        />
      )}

      <BottomNavigation
        items={navigation}
        currentPage={currentPage}
        onNavigate={setCurrentPage}
      />
    </main>
  );
}

export default App;
