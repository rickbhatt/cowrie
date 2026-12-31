/// <reference types="node" />
/*
 * Shared ledgers live in two databases: SQLite on the phone (the Drizzle models) and Postgres
 * on Supabase (supabase/migrations, written by hand). Nothing generates one from the other,
 * so this fails when a column is added, dropped or changed on one side only.
 *
 * To fix a failure: change the other side too (a model and `bun run db:generate`, or a new
 * file in supabase/migrations), or list the difference below if it's meant to be there.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { is } from "drizzle-orm";
import { getTableConfig, SQLiteTable } from "drizzle-orm/sqlite-core";

import * as schema from "./schema";

/** Never leave the phone: goals belong to the user, settings and sync state to the device. */
const PHONE_ONLY_TABLES = [
  "goal_entries",
  "goals",
  "settings",
  "sync_ledgers",
  "sync_outbox",
];
/** Only on the server, e.g. entitlements. */
const SERVER_ONLY_TABLES: string[] = [];
/** "table.column", with "*" for every table. */
const PHONE_ONLY_COLUMNS = [
  "ledgers.goal_pauses", // Personal only
];
const SERVER_ONLY_COLUMNS = [
  "*.synced_at", // stamped by the server, what phones pull by
];

/** A column as "kind", its allowed values if it has a list, and "not null". */
type Column = { kind: string; values: string[] | null; notNull: boolean };
type Tables = Map<string, Map<string, Column>>;

const describeColumn = ({ kind, values, notNull }: Column) =>
  [kind, values && `(${[...values].sort().join(", ")})`, notNull && "not null"]
    .filter(Boolean)
    .join(" ");

/** What each Postgres type is on the phone. */
const SERVER_KINDS: Record<string, string> = {
  uuid: "text",
  text: "text",
  date: "text",
  smallint: "integer",
  integer: "integer",
  bigint: "integer",
  boolean: "boolean",
  timestamptz: "timestamp",
};

const PHONE_KINDS: Record<string, string> = {
  SQLiteText: "text",
  SQLiteTextJson: "json",
  SQLiteInteger: "integer",
  SQLiteBoolean: "boolean",
  SQLiteTimestamp: "timestamp",
};

function lookUp(kinds: Record<string, string>, type: string, column: string) {
  const kind = kinds[type];
  if (!kind) throw new Error(`Add the type of ${column} to this test: ${type}`);
  return kind;
}

function phoneTables(): Tables {
  const tables: Tables = new Map();
  for (const table of Object.values(schema)) {
    if (!is(table, SQLiteTable)) continue;
    const { name, columns } = getTableConfig(table);
    tables.set(
      name,
      new Map(
        columns.map((column) => [
          column.name,
          {
            kind: lookUp(PHONE_KINDS, column.columnType, column.name),
            values: column.enumValues?.length ? column.enumValues : null,
            notNull: column.notNull,
          },
        ]),
      ),
    );
  }
  return tables;
}

/** Splits at `separator`, but not inside brackets or quotes. */
function splitTopLevel(sql: string, separator: string): string[] {
  const parts = [""];
  let depth = 0;
  let quoted = false;
  for (const char of sql) {
    if (char === "'") quoted = !quoted;
    if (!quoted && char === "(") depth++;
    if (!quoted && char === ")") depth--;
    if (char === separator && depth === 0 && !quoted) parts.push("");
    else parts[parts.length - 1] += char;
  }
  return parts.map((part) => part.trim()).filter(Boolean);
}

/** `role in ('owner', 'member')` in a check: the column and the values it allows. */
function allowedValues(sql: string): [string, string[]] | null {
  const match = /check \(\s*(\w+) in \(([^)]*)\)/i.exec(sql);
  if (!match) return null;
  return [match[1], [...match[2].matchAll(/'([^']*)'/g)].map(([, v]) => v)];
}

function parseColumn(sql: string): [string, Column] {
  const [name, type] = sql.split(/\s+/);
  return [
    name,
    {
      kind: lookUp(SERVER_KINDS, type.toLowerCase(), name),
      values: allowedValues(sql)?.[1] ?? null,
      notNull: /\b(not null|primary key)\b/i.test(sql),
    },
  ];
}

const TABLE_CONSTRAINT =
  /^(constraint|primary key|foreign key|unique|check)\b/i;

/**
 * The tables in `public` (not `private`) after running the migrations in order. Throws on a statement about
 * a table it can't follow, so a new kind of change is never missed.
 */
function serverTables(migrations: string[]): Tables {
  const tables: Tables = new Map();
  const statements = migrations.flatMap((sql) =>
    splitTopLevel(
      // Without comments and function bodies.
      sql.replace(/--.*$/gm, "").replace(/\$(\w*)\$[\s\S]*?\$\1\$/g, "''"),
      ";",
    ),
  );
  for (const raw of statements) {
    const statement = raw.replace(/\s+/g, " ");
    if (!/^(create|alter|drop) table\b/i.test(statement)) continue;
    // Server-side only: phones never see these.
    if (/^\w+ table (if (not )?exists )?private\./i.test(statement)) continue;
    const unknown = () =>
      new Error(`Teach this test about: ${statement.slice(0, 120)}`);

    const created =
      /^create table (?:if not exists )?public\.(\w+) \((.*)\)$/i.exec(
        statement,
      );
    if (created) {
      const parts = splitTopLevel(created[2], ",");
      const columns = parts.filter((part) => !TABLE_CONSTRAINT.test(part));
      tables.set(created[1], new Map(columns.map(parseColumn)));
      continue;
    }
    const dropped = /^drop table (?:if exists )?public\.(\w+)$/i.exec(
      statement,
    );
    if (dropped) {
      tables.delete(dropped[1]);
      continue;
    }
    const altered = /^alter table public\.(\w+) (.*)$/i.exec(statement);
    const columns = altered && tables.get(altered[1]);
    if (!columns) throw unknown();

    for (const action of splitTopLevel(altered[2], ",")) {
      const match = (pattern: RegExp) => pattern.exec(action);
      const existing = (name: string) => {
        const column = columns.get(name);
        if (!column) throw unknown();
        return column;
      };
      let found;
      if (match(/^enable row level security$/i)) continue;
      if (match(/^drop constraint\b/i)) continue;
      if (match(/^add constraint\b/i)) {
        const allowed = allowedValues(action);
        if (allowed) existing(allowed[0]).values = allowed[1];
      } else if ((found = match(/^add column (?:if not exists )?(.*)$/i))) {
        columns.set(...parseColumn(found[1]));
      } else if ((found = match(/^drop column (?:if exists )?(\w+)/i))) {
        columns.delete(found[1]);
      } else if ((found = match(/^rename column (\w+) to (\w+)$/i))) {
        columns.set(found[2], existing(found[1]));
        columns.delete(found[1]);
      } else if ((found = match(/^alter column (\w+) (set|drop) not null$/i))) {
        existing(found[1]).notNull = found[2].toLowerCase() === "set";
      } else if (!match(/^alter column \w+ (set|drop) default\b/i)) {
        throw unknown();
      }
    }
  }
  return tables;
}

/** Its columns that should be on both sides, readable in a failing test's diff. */
function sharedColumns(tables: Tables, table: string, oneSided: string[]) {
  const columns = [...(tables.get(table) ?? [])].filter(
    ([name]) =>
      !oneSided.includes(`${table}.${name}`) && !oneSided.includes(`*.${name}`),
  );
  return Object.fromEntries(
    columns.map(([name, column]) => [name, describeColumn(column)]),
  );
}

const MIGRATIONS = join(__dirname, "../../supabase/migrations");
const server = serverTables(
  readdirSync(MIGRATIONS)
    .filter((file) => file.endsWith(".sql"))
    .sort()
    .map((file) => readFileSync(join(MIGRATIONS, file), "utf8")),
);
const phone = phoneTables();
const without = (tables: Tables, oneSided: string[]) =>
  [...tables.keys()].filter((name) => !oneSided.includes(name)).sort();

describe("the phone's and Supabase's tables", () => {
  it("are the same ones", () => {
    expect(without(server, SERVER_ONLY_TABLES)).toEqual(
      without(phone, PHONE_ONLY_TABLES),
    );
  });

  it.each(without(phone, PHONE_ONLY_TABLES))("%s has the same columns", (t) => {
    expect(sharedColumns(server, t, SERVER_ONLY_COLUMNS)).toEqual(
      sharedColumns(phone, t, PHONE_ONLY_COLUMNS),
    );
  });
});

describe("reading the Supabase migrations", () => {
  const BASE = `create table public.trips (
    id uuid primary key, -- a comment; with a semicolon
    kind text not null check (kind in ('a', 'b')),
    days integer,
    constraint days_positive check (days > 0)
  );`;
  const read = (...later: string[]) =>
    sharedColumns(serverTables([BASE, ...later]), "trips", []);

  it("follows later changes to a table", () => {
    expect(read()).toEqual({
      id: "text not null",
      kind: "text (a, b) not null",
      days: "integer",
    });
    expect(
      read(
        "alter table public.trips add column paid boolean not null default false, drop column days;",
        "alter table public.trips drop constraint trips_kind_check;",
        "alter table public.trips add constraint trips_kind_check check (kind in ('a', 'c'));",
        "alter table public.trips rename column kind to type;",
        "alter table public.trips alter column type drop not null;",
      ),
    ).toEqual({
      id: "text not null",
      type: "text (a, c)",
      paid: "boolean not null",
    });
    expect(serverTables([BASE, "drop table public.trips;"]).size).toBe(0);
  });

  it("fails on a change it can't follow", () => {
    expect(() =>
      read("alter table public.trips alter column days type bigint;"),
    ).toThrow("Teach this test about");
    expect(() => read("create table loose (id uuid);")).toThrow(
      "Teach this test about",
    );
  });
});
