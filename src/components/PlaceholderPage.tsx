import type { NavigationItem } from "../types";

type PlaceholderPageProps = {
  currentPage: string;
  navigation: NavigationItem[];
  onGoHome: () => void;
};

export function PlaceholderPage({ currentPage, navigation, onGoHome }: PlaceholderPageProps) {
  const icon = navigation.find((item) => item.label === currentPage)?.icon ?? "✳";
  const accent = currentPage === "Conectar" ? "#39b982" : "#8d8ae8";

  return (
    <section className="grid min-h-[min(690px,calc(100vh-200px))] place-items-center py-10 max-sm:min-h-[calc(100vh-170px)] max-sm:px-5">
      <div className="relative flex min-h-[340px] w-full max-w-[680px] flex-col items-start justify-center overflow-hidden rounded-[23px] border border-white/10 bg-[linear-gradient(145deg,rgba(28,57,43,0.95),rgba(17,29,23,0.96))] p-[clamp(30px,6vw,68px)] sm:min-h-[370px] sm:rounded-[28px]">
        <div
          className="pointer-events-none absolute -top-[140px] -right-[110px] size-[330px] rounded-full opacity-[0.23] blur-[3px]"
          style={{ backgroundColor: accent }}
        />
        <span className="absolute top-[26px] left-[clamp(30px,6vw,68px)] text-[10px] font-bold tracking-[1.4px] text-[#a4b1a6]">
          AIRLYTICS / {currentPage.toUpperCase()}
        </span>
        <span className="absolute top-6 right-[30px] grid size-11 place-items-center rounded-[15px] border border-white/10 text-[22px]" style={{ color: accent }} aria-hidden="true">
          {icon}
        </span>
        <p className="relative z-10 mb-2 text-[10px] font-bold tracking-[1.8px] text-[#91a599]">ESTÁS ACTUALMENTE EN</p>
        <h1 className="relative z-10 m-0 text-[clamp(42px,8vw,68px)] leading-[1.08] font-extrabold tracking-[-3px]">
          {currentPage}
        </h1>
        <p className="relative z-10 my-4 mb-7 text-[15px] text-[#aab6ad]">
          {currentPage === "Conectar"
            ? "Vincula tu ESP32 por Bluetooth y configura su red Wi-Fi."
            : `Esta sección de ${currentPage} estará disponible aquí.`}
        </p>
        <button
          className="relative z-10 rounded-[13px] bg-[#f6b58c] px-[17px] py-[13px] text-xs font-bold text-[#241910] transition hover:-translate-y-0.5 hover:bg-[#ffcaab]"
          onClick={onGoHome}
        >
          ← Volver al inicio
        </button>
      </div>
    </section>
  );
}
