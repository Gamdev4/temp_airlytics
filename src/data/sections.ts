import type { HomeSection, NavigationItem } from "../types";

export const sections: HomeSection[] = [
  {
    name: "Análisis",
    description: "Compara PM1.0, PM2.5 y PM10; revisa clima, ubicación y datos GPS desde un CSV.",
    color: "#28334f",
    accent: "#8d8ae8",
    icon: "▥",
  },
  {
    name: "Conectar",
    description: "Vincula tu ESP32 por Bluetooth y configura su red Wi-Fi.",
    color: "#143d31",
    accent: "#39b982",
    icon: "⌁",
  },
];

export const navigation: NavigationItem[] = [
  { label: "Inicio", icon: "⌂" },
  { label: "Conectar", icon: "⌁" },
  { label: "Análisis", icon: "⌁" },
];
