import "server-only";

import { z } from "zod";
import { adminActivitySchema } from "./data";

export const auditPage = z.object({
  total: z.number().int().nonnegative(),
  page: z.number().int().positive(),
  events: adminActivitySchema,
  entities: z.array(z.string()),
});

const date = z.iso.date().refine((value) => value >= "0001-01-01");

export function auditFilters(read: (key: string) => unknown) {
  const value = (key: string, limit: number) => {
    const field = read(key);
    return typeof field === "string" ? field.trim().slice(0, limit) : "";
  };
  const page = value("page", 8);
  return {
    p_query: value("q", 120),
    p_entity: value("entity", 80),
    p_from: date.safeParse(value("from", 10)).data,
    p_through: date.safeParse(value("through", 10)).data,
    p_page: /^[0-9]{1,8}$/.test(page) ? Math.max(1, Number(page)) : 1,
  };
}
