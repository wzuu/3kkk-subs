export type Config = {
  url: string;
  key: string;
  model: string;
  vision: boolean;
};
export let current: Config | null = null;

export function setSession(value: Config | null) {
  current = value;
}
