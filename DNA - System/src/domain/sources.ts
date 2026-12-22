/**
 * Raw source of every domain file, imported as text via Vite's `?raw`. The
 * live-mapping screen renders THIS — i.e. the literal code that just executed —
 * so the §8.1 mapping cannot drift from what actually runs.
 */
import boundary from "./boundary.ts?raw";
import Product from "./Product.ts?raw";
import StoreSale from "./StoreSale.ts?raw";
import HandymanJob from "./HandymanJob.ts?raw";
import System from "./System.ts?raw";
import actors from "./actors.ts?raw";

export const SOURCES: Record<string, string> = {
  "boundary.ts": boundary,
  "Product.ts": Product,
  "StoreSale.ts": StoreSale,
  "HandymanJob.ts": HandymanJob,
  "System.ts": System,
  "actors.ts": actors,
};
