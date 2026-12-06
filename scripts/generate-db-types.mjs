/**
 * Generates TypeScript database types from the local migrated schema.
 *
 * The schema is created in PGlite by applying the same ordered migrations used
 * by `db:verify`, then inspected through PostgreSQL catalogs. Output is
 * formatted by Prettier as part of the normal quality gate.
 */
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import * as prettier from "prettier";
import { PGlite } from "@electric-sql/pglite";
import { bootstrapSql } from "./db-bootstrap.mjs";

const migrationsUrl = new URL("../supabase/migrations/", import.meta.url);
const outputUrl = new URL(
  "../src/lib/supabase/database.types.ts",
  import.meta.url,
);
const schemas = ["app", "public", "storage"];

const db = new PGlite();
await db.exec(bootstrapSql);
for (const name of readdirSync(migrationsUrl)
  .filter((entry) => entry.endsWith(".sql"))
  .sort()) {
  await db.exec(readFileSync(new URL(name, migrationsUrl), "utf8"));
}

const scalarTypes = {
  uuid: "string",
  text: "string",
  "character varying": "string",
  character: "string",
  name: "string",
  boolean: "boolean",
  smallint: "number",
  integer: "number",
  bigint: "number",
  numeric: "number",
  real: "number",
  "double precision": "number",
  date: "string",
  "timestamp with time zone": "string",
  "timestamp without time zone": "string",
  "time with time zone": "string",
  "time without time zone": "string",
  jsonb: "Json",
  json: "Json",
  bytea: "string",
  void: "undefined",
  trigger: "unknown",
  record: "Record<string, unknown>",
  "USER-DEFINED": "unknown",
};

const enumRows = await db.query(
  `
  select n.nspname as schema, t.typname as name, e.enumlabel as label
  from pg_type t
  join pg_namespace n on n.oid = t.typnamespace
  join pg_enum e on e.enumtypid = t.oid
  where n.nspname = any ($1)
  order by n.nspname, t.typname, e.enumsortorder
`,
  [schemas],
);

const enums = new Map();
for (const row of enumRows.rows) {
  const key = `${row.schema}.${row.name}`;
  if (!enums.has(key)) enums.set(key, []);
  enums.get(key).push(row.label);
}

function tsType(sqlType) {
  if (sqlType.endsWith("[]")) {
    return `${tsType(sqlType.slice(0, -2))}[]`;
  }
  if (scalarTypes[sqlType]) return scalarTypes[sqlType];
  const [schema, name] = sqlType.split(".");
  if (name && enums.has(`${schema}.${name}`)) {
    return `Database["${schema}"]["Enums"]["${name}"]`;
  }
  return "unknown";
}

const columns = await db.query(
  `
  select
    c.table_schema as schema,
    c.table_name as table,
    c.column_name as column,
    c.ordinal_position as position,
    c.is_nullable as nullable,
    c.column_default as default_value,
    c.is_identity as identity,
    c.udt_schema,
    c.udt_name,
    format_type(a.atttypid, a.atttypmod) as sql_type
  from information_schema.columns c
  join pg_namespace n on n.nspname = c.table_schema
  join pg_class t on t.relname = c.table_name and t.relnamespace = n.oid
  join pg_attribute a on a.attrelid = t.oid and a.attname = c.column_name
  where c.table_schema = any ($1)
    and c.table_name in (
      select tablename from pg_tables where schemaname = c.table_schema
      union
      select viewname from pg_views where schemaname = c.table_schema
    )
  order by c.table_schema, c.table_name, c.ordinal_position
`,
  [schemas],
);

const tables = new Map();
for (const row of columns.rows) {
  const key = `${row.schema}.${row.table}`;
  if (!tables.has(key)) {
    tables.set(key, {
      schema: row.schema,
      name: row.table,
      kind: "table",
      columns: [],
    });
  }
  tables.get(key).columns.push(row);
}

const viewRows = await db.query(
  `
  select schemaname as schema, viewname as name
  from pg_views where schemaname = any ($1)
`,
  [schemas],
);
for (const row of viewRows.rows) {
  const key = `${row.schema}.${row.name}`;
  if (tables.has(key)) tables.get(key).kind = "view";
}

const relationshipRows = await db.query(
  `
  select
    c.conname as name,
    ns.nspname as source_schema,
    source.relname as source,
    target_ns.nspname as target_schema,
    target.relname as target,
    array(
      select att.attname
      from unnest(c.conkey) with ordinality k(attnum, ord)
      join pg_attribute att
        on att.attrelid = c.conrelid and att.attnum = k.attnum
      order by k.ord
    ) as source_columns,
    array(
      select att.attname
      from unnest(c.confkey) with ordinality k(attnum, ord)
      join pg_attribute att
        on att.attrelid = c.confrelid and att.attnum = k.attnum
      order by k.ord
    ) as target_columns
  from pg_constraint c
  join pg_class source on source.oid = c.conrelid
  join pg_namespace ns on ns.oid = source.relnamespace
  join pg_class target on target.oid = c.confrelid
  join pg_namespace target_ns on target_ns.oid = target.relnamespace
  where c.contype = 'f' and ns.nspname = any ($1)
  order by ns.nspname, source.relname, c.conname
`,
  [schemas],
);

const relationships = new Map();
for (const row of relationshipRows.rows) {
  const key = `${row.source_schema}.${row.source}`;
  if (!relationships.has(key)) relationships.set(key, []);
  relationships.get(key).push(row);
}

const functionRows = await db.query(
  `
  select
    n.nspname as schema,
    p.proname as name,
    p.pronargdefaults as defaults,
    pg_get_function_result(p.oid) as result,
    arg.ordinality as position,
    arg.type_name as type_name,
    p.proargnames[arg.ordinality::int] as arg_name
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  left join lateral (
    select k.ordinality,
      format_type(k.type_oid, null) as type_name
    from unnest(p.proargtypes) with ordinality as k(type_oid, ordinality)
  ) arg on true
  where n.nspname = any ($1)
  order by n.nspname, p.proname, arg.ordinality
`,
  [schemas],
);

const functions = new Map();
for (const row of functionRows.rows) {
  const key = `${row.schema}.${row.name}`;
  if (!functions.has(key)) {
    functions.set(key, {
      schema: row.schema,
      name: row.name,
      result: row.result,
      defaults: Number(row.defaults),
      args: [],
    });
  }
  if (row.arg_name) {
    functions.get(key).args.push({ name: row.arg_name, type: row.type_name });
  }
}

function indent(text, depth) {
  return text
    .split("\n")
    .map((line) => (line.length ? `${"  ".repeat(depth)}${line}` : line))
    .join("\n");
}

function columnType(column) {
  const base = tsType(column.sql_type);
  return column.nullable === "YES" ? `${base} | null` : base;
}

function rowType(columnsList) {
  return `{\n${indent(
    columnsList
      .map((column) => `${column.column}: ${columnType(column)};`)
      .join("\n"),
    1,
  )}\n}`;
}

function insertType(columnsList) {
  const body = columnsList.map((column) => {
    const optional =
      column.nullable === "YES" ||
      column.default_value !== null ||
      column.identity === "YES";
    return `${column.column}${optional ? "?" : ""}: ${columnType(column)};`;
  });
  return `{\n${indent(body.join("\n"), 1)}\n}`;
}

function relationshipsType(list) {
  const entries = (list ?? []).map((row) => {
    const source = row.source_columns.map((name) => `"${name}"`).join(", ");
    const target = row.target_columns.map((name) => `"${name}"`).join(", ");
    return `{
  foreignKeyName: "${row.name}";
  columns: [${source}];
  isOneToOne: false;
  referencedRelation: "${row.target}";
  referencedColumns: [${target}];
}`;
  });
  return `[\n${indent(entries.join(",\n"), 1)}${entries.length ? "\n" : ""}]`;
}

function tableEntries(schema, kind) {
  return [...tables.values()]
    .filter((table) => table.schema === schema && table.kind === kind)
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((table) => {
      const relationType = relationshipsType(
        relationships.get(`${table.schema}.${table.name}`),
      );
      const body =
        kind === "view"
          ? `Row: ${rowType(table.columns)};\nRelationships: ${relationType};`
          : `Row: ${rowType(table.columns)};\nInsert: ${insertType(
              table.columns,
            )};\nUpdate: ${insertType(table.columns)};\nRelationships: ${relationType};`;
      return `${table.name}: {\n${indent(body, 1)}\n};`;
    });
}

function functionEntries(schema) {
  return [...functions.values()]
    .filter((entry) => entry.schema === schema)
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((entry) => {
      const firstOptional = entry.args.length - entry.defaults;
      const args = entry.args.length
        ? entry.args
            .map((arg, index) => {
              const optional = index >= firstOptional;
              return `${arg.name}${optional ? "?" : ""}: ${tsType(arg.type)};`;
            })
            .join("\n")
        : "[_ in never]: never;";
      return `${entry.name}: {\n  Args: {\n${indent(
        args,
        2,
      )}\n  };\n  Returns: ${tsType(entry.result)};\n};`;
    });
}

function enumEntries(schema) {
  return [...enums.entries()]
    .filter(([key]) => key.startsWith(`${schema}.`))
    .map(([key, values]) => {
      const name = key.split(".")[1];
      return `${name}: ${values.map((value) => JSON.stringify(value)).join(" | ")};`;
    });
}

function schemaEntries(schema) {
  const tablesBlock = tableEntries(schema, "table").join("\n");
  const viewsBlock = tableEntries(schema, "view").join("\n");
  const functionsBlock = functionEntries(schema).join("\n");
  const enumsBlock = enumEntries(schema).join("\n");
  const empty = "[_ in never]: never;";
  return `${schema}: {
  Tables: {
${indent(tablesBlock || empty, 2)}
  };
  Views: {
${indent(viewsBlock || empty, 2)}
  };
  Functions: {
${indent(functionsBlock || empty, 2)}
  };
  Enums: {
${indent(enumsBlock || empty, 2)}
  };
  CompositeTypes: {
    [_ in never]: never;
  };
};`;
}

const output = `// Generated by scripts/generate-db-types.mjs. Do not edit by hand.
// Run \`npm run db:types\` after changing supabase/migrations.

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
${indent(schemas.map(schemaEntries).join("\n"), 1)}
};

type PublicSchema = Database[keyof Database];

export type Tables<TableName extends keyof PublicSchema["Tables"]> =
  PublicSchema["Tables"][TableName] extends { Row: infer Row } ? Row : never;
`;

writeFileSync(
  outputUrl,
  await prettier.format(output, {
    parser: "typescript",
    filepath: "src/lib/supabase/database.types.ts",
  }),
);
await db.close();
console.log(`Wrote ${outputUrl.pathname}.`);
