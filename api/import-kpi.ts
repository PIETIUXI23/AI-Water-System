import { NextRequest, NextResponse } from 'next/server';
import { open } from 'sqlite';
import sqlite3 from 'sqlite3';
import path from 'path';

let dbInstance: any = null;

async function getDb() {
  if (!dbInstance) {
    // On Vercel, use /tmp for writable storage
    const dbPath = process.env.VERCEL ? '/tmp/datahub.db' : path.join(process.cwd(), 'datahub.db');
    dbInstance = await open({
      filename: dbPath,
      driver: sqlite3.Database
    });

    await dbInstance.exec(`
      CREATE TABLE IF NOT EXISTS kpi_imports (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        filename TEXT,
        filesize TEXT,
        imported_by TEXT,
        imported_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        status TEXT,
        period TEXT
      );
      CREATE TABLE IF NOT EXISTS kpi_data (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        import_id INTEGER,
        kpi_name TEXT,
        unit TEXT,
        original_value TEXT,
        normalized_value TEXT,
        confidence INTEGER,
        FOREIGN KEY(import_id) REFERENCES kpi_imports(id)
      );
    `);
  }
  return dbInstance;
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { filename, filesize, imported_by, period, status, data } = body;

    const db = await getDb();

    const result = await db.run(
      `INSERT INTO kpi_imports (filename, filesize, imported_by, status, period) VALUES (?, ?, ?, ?, ?)`,
      [filename, filesize, imported_by, status, period]
    );

    const importId = result.lastID;

    for (const item of data) {
      await db.run(
        `INSERT INTO kpi_data (import_id, kpi_name, unit, original_value, normalized_value, confidence) VALUES (?, ?, ?, ?, ?, ?)`,
        [importId, item.kpi, item.unit, item.original, item.normalized, item.confidence]
      );
    }

    return NextResponse.json({ success: true, importId });
  } catch (e: any) {
    console.error(e);
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export const config = {
  runtime: 'edge',
};
