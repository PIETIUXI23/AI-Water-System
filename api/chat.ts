import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';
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

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { message } = body;

    // Fetch KPI data for context
    const db = await getDb();
    const kpis = await db.all(`
      SELECT i.period, d.kpi_name, d.normalized_value, d.unit
      FROM kpi_data d
      JOIN kpi_imports i ON d.import_id = i.id
      WHERE i.status = 'success'
    `);

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: 'Missing GEMINI_API_KEY' }, { status: 500 });
    }

    const ai = new GoogleGenAI({ apiKey });
    const prompt = `Bạn là trợ lý AI phân tích số liệu kinh doanh cho Data Hub.
Dưới đây là dữ liệu KPI đã được import vào hệ thống (định dạng JSON):
${JSON.stringify(kpis)}

Người dùng hỏi: "${message}"

Hãy trả lời ngắn gọn, súc tích, dựa vào số liệu trên bằng tiếng Việt. Mặc định là tìm kiếm nhanh, xâu chuỗi dữ liệu có sẵn. Nếu dữ liệu không có thông tin để trả lời, hãy nói rõ là chưa có dữ liệu. Không định dạng markdown phức tạp, chỉ cần bôi đậm dữ liệu quan trọng.`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
    });

    return NextResponse.json({ reply: response.text });
  } catch (e: any) {
    console.error(e);
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export const config = {
  runtime: 'edge',
};
