import type { HomeSection, NavigationItem } from "../types";

export const sections: HomeSection[] = [
  {
    name: "Análisis",
    description: "Explora tus archivos CSV, compara mediciones y conversa con el asistente de análisis.",
    color: "#28334f",
    accent: "#8d8ae8",
    icon: "▥",
  },
  {
    name: "Análisis en tiempo real",
    description: "Lee por Bluetooth LE las mediciones y el estado del dispositivo cada 2 segundos.",
    color: "#174332",
    accent: "#39b982",
    icon: "⌁",
  },
  {
    name: "Conectar",
    description: "Vincula tu ESP32 de forma inalámbrica por Bluetooth LE.",
    color: "#143d31",
    accent: "#39b982",
    icon: "⌁",
  },
];

export const navigation: NavigationItem[] = [
  { label: "Inicio", icon: "⌂" },
  { label: "Conectar", icon: "⌁" },
  { label: "Tiempo real", page: "Análisis en tiempo real", icon: "◉" },
  { label: "Análisis", icon: "⌁" },
];
