import { z } from "zod/mini";
import { currencies } from "./engine.js";
import { iso, local } from "./model.js";
const date = z
  .string()
  .check(z.regex(/^(19|20|21)\d\d-\d\d-\d\d$/))
  .check(z.refine((s) => iso(local(s)) === s));
const price = z.number().check(z.gte(0)).check(z.lte(999999999));
const currency = z.enum(currencies);
const rate = z
  .number()
  .check(z.positive())
  .check(z.gte(0.000001))
  .check(z.lte(10000000));
const rates = z
  .record(z.string(), rate)
  .check(z.refine((r) => r.USD === 1 && currencies.every((c) => r[c])));
const fx = z.object({
  rates,
  manual: z
    .record(z.string(), rate)
    .check(
      z.refine((m) =>
        Object.keys(m).every((c) => currencies.includes(c) && c !== "USD"),
      ),
    ),
});
export const preferences = z.extend(fx, {
  base: currency,
  budgets: z.optional(
    z.partialRecord(
      currency,
      z.number().check(z.positive()).check(z.lte(1e12)),
    ),
  ),
  newCurrency: z.optional(currency),
  date,
  auto: z.boolean(),
});
export { date, price, currency, fx };
