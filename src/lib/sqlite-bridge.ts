import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import type { DuckDBConnection } from "@duckdb/node-api";
import { CONFIG } from "./config";

const OPS_TABLES = [
  "regions",
  "warehouses",
  "routes",
  "salespeople",
  "outlets",
  "products",
  "product_price_history",
  "promotions",
  "orders",
  "order_lines",
  "deliveries",
  "inventory_snapshots",
  "returns_credit_notes",
] as const;

interface BridgeMeta {
  sourceDbPath: string;
  sourceSize: number;
  sourceMtimeMs: number;
  exportedAt: string;
  schemas: Record<string, Record<string, string>>;
}

function mapSqliteTypeToDuckDb(sqliteType: string): string {
  const t = (sqliteType || "").toUpperCase();
  if (t.includes("INT")) return "BIGINT";
  if (t.includes("REAL") || t.includes("FLOA") || t.includes("DOUB") || t.includes("NUM")) {
    return "DOUBLE";
  }
  return "VARCHAR";
}

function csvEscape(val: unknown): string {
  if (val === null || val === undefined) return "";
  const str = String(val);
  if (str.includes('"') || str.includes(",") || str.includes("\n") || str.includes("\r")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Exports all 13 tables from `kestrel_ops.db` (SQLite) to `.cache/ops_csv/` once on cold start
 * (invalidated automatically if `kestrel_ops.db` path/size/mtime changes), then converts them
 * to DuckDB in-memory `ops.*` tables using DuckDB's built-in core CSV reader.
 *
 * Why: Avoids `INSTALL sqlite;` runtime extension downloads over the network so cold-start works
 * 100% air-gapped / behind corporate firewalls across Node 20, 22, and 24.
 */
export async function hydrateOpsSchemaFromSqlite(conn: DuckDBConnection): Promise<void> {
  const dbPath = CONFIG.kestrelDbPath;
  if (!fs.existsSync(dbPath)) {
    throw new Error(
      `Kestrel SQLite database not found at ${dbPath}. Set KESTREL_DB_PATH in .env or environment.`
    );
  }

  const stat = fs.statSync(dbPath);
  const csvDir = path.resolve(CONFIG.cacheDir, "ops_csv");
  const metaPath = path.resolve(csvDir, "_meta.json");

  let cacheValid = false;
  let tableSchemas: Record<string, Record<string, string>> = {};
  if (fs.existsSync(metaPath)) {
    try {
      const meta = JSON.parse(fs.readFileSync(metaPath, "utf-8")) as BridgeMeta;
      const allExist = OPS_TABLES.every((t) => fs.existsSync(path.resolve(csvDir, `${t}.csv`)));
      if (
        allExist &&
        meta.schemas &&
        meta.sourceDbPath === dbPath &&
        meta.sourceSize === stat.size &&
        Math.abs(meta.sourceMtimeMs - stat.mtimeMs) < 1000
      ) {
        cacheValid = true;
        tableSchemas = meta.schemas;
      }
    } catch {
      cacheValid = false;
    }
  }

  if (!cacheValid) {
    fs.mkdirSync(csvDir, { recursive: true });
    tableSchemas = {};
    let exportedViaNodeSqlite = false;

    try {
      // Node 22.5+ / Node 24 built-in synchronous SQLite module (zero native build needed)
      const nodeSqlite = await import("node:sqlite");
      const sqliteDb = new nodeSqlite.DatabaseSync(dbPath, { open: true, readOnly: true });
      try {
        for (const tbl of OPS_TABLES) {
          const colsInfo = sqliteDb.prepare(`PRAGMA table_info(${tbl})`).all() as Array<{
            name: string;
            type: string;
          }>;
          const colNames = colsInfo.map((c) => c.name);
          const colMap: Record<string, string> = {};
          for (const c of colsInfo) {
            colMap[c.name] = mapSqliteTypeToDuckDb(c.type);
          }
          tableSchemas[tbl] = colMap;

          const rows = sqliteDb.prepare(`SELECT * FROM ${tbl}`).all() as Array<Record<string, unknown>>;

          const outPath = path.resolve(csvDir, `${tbl}.csv`);
          const fd = fs.openSync(outPath, "w");
          try {
            fs.writeSync(fd, colNames.map(csvEscape).join(",") + "\n");
            let buf = "";
            for (let i = 0; i < rows.length; i++) {
              const r = rows[i];
              buf += colNames.map((c) => csvEscape(r[c])).join(",") + "\n";
              if (buf.length >= 262_144) {
                fs.writeSync(fd, buf);
                buf = "";
              }
            }
            if (buf.length > 0) fs.writeSync(fd, buf);
          } finally {
            fs.closeSync(fd);
          }
        }
        exportedViaNodeSqlite = true;
      } finally {
        sqliteDb.close();
      }
    } catch {
      exportedViaNodeSqlite = false;
    }

    if (!exportedViaNodeSqlite) {
      // Fallback for Node 18 / 20 LTS using Python's standard-library sqlite3 + csv
      const pyCmd = process.platform === "win32" ? "python" : "python3";
      const schemaJsonPath = path.resolve(csvDir, "_schemas.json");
      const pyScript = `
import sqlite3, csv, json, os, sys
db_path, out_dir, schema_out = sys.argv[1], sys.argv[2], sys.argv[3]
conn = sqlite3.connect(f"file:{db_path}?mode=ro", uri=True)
cur = conn.cursor()
tables = ${JSON.stringify(OPS_TABLES)}
schemas = {}
def mtype(t):
    t = (t or "").upper()
    if "INT" in t: return "BIGINT"
    if any(x in t for x in ["REAL", "FLOA", "DOUB", "NUM"]): return "DOUBLE"
    return "VARCHAR"
for t in tables:
    info = cur.execute(f"PRAGMA table_info({t})").fetchall()
    schemas[t] = {r[1]: mtype(r[2]) for r in info}
    cur.execute(f"SELECT * FROM {t}")
    cols = [d[0] for d in cur.description]
    with open(os.path.join(out_dir, f"{t}.csv"), "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(cols)
        while True:
            chunk = cur.fetchmany(10000)
            if not chunk:
                break
            w.writerows(chunk)
with open(schema_out, "w", encoding="utf-8") as sf:
    json.dump(schemas, sf)
`;
      execFileSync(pyCmd, ["-c", pyScript, dbPath, csvDir, schemaJsonPath], { stdio: "inherit" });
      tableSchemas = JSON.parse(fs.readFileSync(schemaJsonPath, "utf-8"));
    }

    const meta: BridgeMeta = {
      sourceDbPath: dbPath,
      sourceSize: stat.size,
      sourceMtimeMs: stat.mtimeMs,
      exportedAt: new Date().toISOString(),
      schemas: tableSchemas,
    };
    fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2));
  }

  await conn.run(`CREATE SCHEMA IF NOT EXISTS ops;`);
  for (const tbl of OPS_TABLES) {
    const csvFile = path.resolve(csvDir, `${tbl}.csv`).replace(/\\/g, "/").replace(/'/g, "''");
    const colsSpec = Object.entries(tableSchemas[tbl] || {})
      .map(([col, dtype]) => `'${col.replace(/'/g, "''")}': '${dtype}'`)
      .join(", ");
    await conn.run(
      `CREATE OR REPLACE TABLE ops.${tbl} AS SELECT * FROM read_csv('${csvFile}', header = true, columns = {${colsSpec}}, nullstr = '');`
    );
  }
}
