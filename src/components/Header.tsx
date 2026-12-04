type HeaderProps = {
  currentPage: string;
  onGoHome: () => void;
};

export function Header({ currentPage, onGoHome }: HeaderProps) {
  return (
    <header className="mx-auto flex w-full max-w-360Q items-center justify-between">
      <button
        className="inline-flex items-baseline gap-2 py-2 text-sm"
        onClick={onGoHome}
        aria-label="Ir al inicio"
      >
        <strong className="font-bold">Airlytics</strong>
        <span className="text-[#9aa79e]">/ {currentPage === "Inicio" ? "Secciones" : currentPage}</span>
      </button>
      <div className="flex items-center gap-2 sm:gap-4">
        <span className="font-sans text-lg font-extrabold tracking-[-1px] sm:text-2xl">
          {new Intl.DateTimeFormat("es", { hour: "2-digit", minute: "2-digit" }).format(new Date())}
        </span>
      </div>
    </header>
  );
}
