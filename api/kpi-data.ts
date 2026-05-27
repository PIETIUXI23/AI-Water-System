import { NextRequest, NextResponse } from 'next/server';
import { open } from 'sqlite';
import sqlite3 from 'sqlite3';
import path from 'path';

let dbInstance: any = null;

async function getDb() {
  if (!dbInstance) {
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

export async function GET(request: NextRequest) {
  try {
    const db = await getDb();
    const { searchParams } = new URL(request.url);
    const importId = searchParams.get('importId');

    let data;
    if (importId) {
      data = await db.all('SELECT * FROM kpi_data WHERE import_id = ? ORDER BY id ASC', [importId]);
    } else {
      data = await db.all('SELECT * FROM kpi_data ORDER BY id ASC');
    }

    return NextResponse.json(data);
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export const config = {
  runtime: 'edge',
};
