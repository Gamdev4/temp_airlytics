import type { NavigationItem } from "../types";

type BottomNavigationProps = {
  items: NavigationItem[];
  currentPage: string;
  onNavigate: (page: string) => void;
};

export function BottomNavigation({ items, currentPage, onNavigate }: BottomNavigationProps) {
  return (
    <nav
      className="fixed bottom-3 left-1/2 z-20 flex w-[calc(100%-24px)] -translate-x-1/2 items-center justify-around gap-0 rounded-[20px] border border-white/10 bg-[#0e1914]/90 p-[7px_3px] shadow-[0_16px_50px_rgba(0,0,0,0.2)] backdrop-blur-lg sm:bottom-6 sm:w-auto sm:justify-center sm:gap-1 sm:rounded-[22px] sm:p-2"
      aria-label="Navegación principal"
    >
      {items.map((item) => {
        const page = item.page ?? item.label;
        const isCurrent = currentPage === page;
        return (
          <button
            className={`flex min-w-0 flex-1 flex-col items-center gap-[3px] rounded-[15px] px-[3px] py-[9px] text-[9px] transition sm:min-w-[82px] sm:px-3 sm:py-2.5 sm:text-[11px] ${
              isCurrent
                ? "bg-[#cee1d2]/[0.13] text-[#f1f3eb]"
                : "text-[#91a096] hover:text-[#f1f3eb]"
            }`}
            key={item.label}
            onClick={() => onNavigate(page)}
            aria-current={isCurrent ? "page" : undefined}
          >
            <span className="text-base leading-none sm:hidden" aria-hidden="true">{item.icon}</span>
            <span>{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
