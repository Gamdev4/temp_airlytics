import type { NavigationItem, Space } from "../types";

export const spaces: Space[] = [
  {
    name: "Laboratorio",
    description: "Investigación y cultivo",
    metric: "18",
    metricLabel: "muestras",
    temperature: "22,1 °C",
    color: "#28334f",
    accent: "#8d8ae8",
  },
  {
    name: "Invernadero",
    description: "Cultivos en crecimiento",
    metric: "612 ppm",
    metricLabel: "CO₂ sala",
    temperature: "21,4 °C",
    color: "#143d31",
    accent: "#39b982",
    alert: "2 alertas hoy",
  },
  {
    name: "Campo norte",
    description: "Monitoreo exterior",
    metric: "76%",
    metricLabel: "humedad",
    temperature: "19,8 °C",
    color: "#243c4a",
    accent: "#559bd0",
  },
  {
    name: "Vivero",
    description: "Plántulas y semilleros",
    metric: "340",
    metricLabel: "plantas",
    temperature: "20,6 °C",
    color: "#40342a",
    accent: "#d6a45e",
  },
  {
    name: "Jardín",
    description: "Espacio de polinización",
    metric: "68%",
    metricLabel: "humedad",
    temperature: "23,0 °C",
    color: "#3d3040",
    accent: "#cc83b3",
  },
];

export const navigation: NavigationItem[] = [
  { label: "Inicio", icon: "⌂" },
  { label: "Equipos", icon: "▦" },
  { label: "Conectar", icon: "⌁" },
  { label: "Sync/API", icon: "↻" },
  { label: "Análisis", icon: "⌁" },
  { label: "Perfil", icon: "◉" },
];
