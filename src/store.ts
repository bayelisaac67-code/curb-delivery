import type { State } from "../shared/cart";
import type { Order } from "../shared/order";

export type Msg = { id: string; role: "you" | "app"; text: string; at: number };
export type Vehicle = Omit<Order, "code" | "tries" | "lines" | "total"> & { id: string };
export type Store = {
  ready: boolean; state: State; order: (Order & { id: string }) | null; messages: Msg[]; thinking: boolean;
  /** Add to Date.now() to get the server's clock. */ skew: number;
  brain: "Mastra agent" | "built-in rules"; assembly: boolean; shareable: boolean; /** The Telegram bot that takes orders, once it is on. */ telegram: string | null;
  say(text: string): Promise<unknown>; edit(key: string, qty: number): void; pin(at: [number, number]): Promise<boolean>; checkout(): Promise<unknown>;
  unlock(code: string): Promise<{ ok: boolean; say: string }>; shut(): void; voiceToken(): Promise<string | null>;
};
