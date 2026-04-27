export type ServiceHealth = "unknown" | "starting" | "healthy" | "down";

export type StackStatus = {
  db: ServiceHealth;
  backend: ServiceHealth;
  frontend: ServiceHealth;
  running: boolean;
};
