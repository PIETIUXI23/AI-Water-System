import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import sqlite3 from 'sqlite3';
import { open } from 'sqlite';
import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';
// Use .env.local if present, otherwise process.env
const envPath = process.env.NODE_ENV === 'production' ? '.env' : '.env.local';
dotenv.config({ path: envPath });

// Initialize DB
async function initDb() {
  const db = await open({
    filename: './datahub.db',
    driver: sqlite3.Database
  });

  await db.exec(`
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
  return db;
}

let dbInstance: any;

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '50mb' })); // for large payloads

  dbInstance = await initDb();

  // API Routes
  app.post('/api/import-kpi', async (req, res) => {
    try {
      const { filename, filesize, imported_by, period, status, data } = req.body;
      const result = await dbInstance.run(
        `INSERT INTO kpi_imports (filename, filesize, imported_by, status, period) VALUES (?, ?, ?, ?, ?)`,
        [filename, filesize, imported_by, status, period]
      );
      
      const importId = result.lastID;
      
      for (const item of data) {
        await dbInstance.run(
          `INSERT INTO kpi_data (import_id, kpi_name, unit, original_value, normalized_value, confidence) VALUES (?, ?, ?, ?, ?, ?)`,
          [importId, item.kpi, item.unit, item.original, item.normalized, item.confidence]
        );
      }
      
      res.json({ success: true, importId });
    } catch (e: any) {
      console.error(e);
      res.status(500).json({ error: e.message });
    }
  });

  app.get('/api/imports', async (req, res) => {
    try {
      const imports = await dbInstance.all(`
        SELECT i.*, 
               COUNT(d.id) as kpi_count, 
               CAST(AVG(d.confidence) AS INTEGER) as kpi_avg
        FROM kpi_imports i
        LEFT JOIN kpi_data d ON i.id = d.import_id
        GROUP BY i.id
        ORDER BY i.imported_at DESC
      `);
      res.json(imports);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.get('/api/kpi_data', async (req, res) => {
    try {
      const importId = req.query.importId;
      let data;
      if (importId) {
        data = await dbInstance.all('SELECT * FROM kpi_data WHERE import_id = ? ORDER BY id ASC', [importId]);
      } else {
        data = await dbInstance.all('SELECT * FROM kpi_data ORDER BY id ASC');
      }
      res.json(data);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post('/api/chat', async (req, res) => {
    try {
      const { message } = req.body;
      
      // Fetch all KPI data to feed to context
      const kpis = await dbInstance.all(`
        SELECT i.period, d.kpi_name, d.normalized_value, d.unit
        FROM kpi_data d
        JOIN kpi_imports i ON d.import_id = i.id
        WHERE i.status = 'success'
      `);

      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
         return res.status(500).json({ error: 'Missing GEMINI_API_KEY on server.' });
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

      res.json({ reply: response.text });
    } catch (e: any) {
      console.error(e);
      res.status(500).json({ error: e.message });
    }
  });


  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
