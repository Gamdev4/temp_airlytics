export type Space = {
  name: string;
  description: string;
  metric: string;
  metricLabel: string;
  temperature: string;
  color: string;
  accent: string;
  alert?: string;
};

export type NavigationItem = {
  label: string;
  icon: string;
};
