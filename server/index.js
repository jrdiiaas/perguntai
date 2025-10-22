const express = require('express');
const multer = require('multer');
const fs = require('fs');
const path = require('path');
const pdf = require('pdf-parse');
const cors = require('cors');
const fetch = require('node-fetch');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json());

const UPLOAD_DIR = path.join(__dirname, 'uploads');
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, UPLOAD_DIR),
    filename: (req, file, cb) => cb(null, Date.now() + '-' + file.originalname)
});
const upload = multer({ storage });

// Simple in-memory index: {id: {text, chunks: [{id, text}]}}
const INDEX = {};

const { execFile } = require('child_process');
const { promisify } = require('util');
const execFileAsync = promisify(execFile);

async function extractText(filePath) {
    // Try using pdf-parse first
    try {
        const dataBuffer = fs.readFileSync(filePath);
        const data = await pdf(dataBuffer);
        return data.text || '';
    } catch (err) {
        console.warn(`pdf-parse failed for ${filePath}: ${err && err.message}`);
        // Try pdftotext fallback if available
        try {
            // check if pdftotext is available by attempting to run it
            // pdftotext -layout <input> -  -> output to stdout
            const { stdout } = await execFileAsync('pdftotext', ['-layout', filePath, '-'], { maxBuffer: 10 * 1024 * 1024 });
            if (stdout && stdout.length > 0) {
                console.log(`pdftotext fallback succeeded for ${filePath}, length=${stdout.length}`);
                return String(stdout);
            }
        } catch (pdferr) {
            console.warn(`pdftotext fallback not available or failed for ${filePath}: ${pdferr && pdferr.message}`);
        }

        // rethrow original error so caller can mark file as failed
        throw err;
    }
}

function chunkText(text, size = 1000, overlap = 200) {
    const chunks = [];
    let i = 0;
    while (i < text.length) {
        const chunk = text.slice(i, i + size);
        chunks.push(chunk);
        i += size - overlap;
    }
    return chunks;
}

app.post('/api/upload', upload.array('pdfs'), async (req, res) => {
    try {
        const files = req.files || [];
        const saved = [];
        const failed = [];
        for (const f of files) {
            try {
                const text = await extractText(f.path);
                console.log(`Extracted text for ${f.filename}: length=${text.length}`);
                if (text && text.length > 0) console.log(`Snippet: ${text.slice(0, 200).replace(/\n/g, ' ')} ...`);
                const chunks = chunkText(text).map((t, idx) => ({ id: `${f.filename}-${idx}`, text: t }));
                INDEX[f.filename] = { path: f.path, text, chunks };
                saved.push({ filename: f.filename, size: f.size });
            } catch (err) {
                console.error(`Failed to extract text from ${f.filename}:`, err && err.stack ? err.stack : err);
                failed.push({ filename: f.filename, size: f.size, error: err && err.message ? err.message : String(err) });
            }
        }
        res.json({ ok: true, saved, failed });
    } catch (err) {
        console.error(err);
        res.status(500).json({ ok: false, error: err.message });
    }
});

// naive search: score by substring matches in chunks
app.post('/api/search', async (req, res) => {
    try {
        const { q } = req.body;
        if (!q) return res.status(400).json({ error: 'Missing query' });

        // collect candidate chunks
        const results = [];
        for (const [filename, doc] of Object.entries(INDEX)) {
            for (const chunk of doc.chunks) {
                const score = (chunk.text.toLowerCase().split(q.toLowerCase()).length - 1);
                if (score > 0) {
                    results.push({ filename, chunkId: chunk.id, text: chunk.text.substring(0, 800), score });
                }
            }
        }

        // sort by score
        results.sort((a, b) => b.score - a.score);

        // If API key present, optionally call Gemini to re-rank or expand answer
        const apiKey = process.env.GOOGLE_API_KEY;
        let aiAnswer = null;
        if (apiKey && results.length > 0) {
            // Simple prompt: include top chunks and user query
            const topText = results.slice(0, 5).map(r => r.text).join('\n---\n');
            const prompt = `Você é um assistente que responde perguntas com base nos documentos abaixo.\nDocumentos:\n${topText}\n\nPergunta: ${q}\nResposta:`;

            try {
                const resp = await fetch('https://api.generativeai.googleapis.com/v1beta2/models/text-bison:generate', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${apiKey}`
                    },
                    body: JSON.stringify({
                        prompt: { text: prompt },
                        temperature: 0.2,
                        maxOutputTokens: 512
                    })
                });
                const j = await resp.json();
                aiAnswer = j?.candidates?.[0]?.content || j?.output?.[0]?.content || null;
            } catch (err) {
                console.error('AI call failed', err.message);
            }
        }

        res.json({ ok: true, results: results.slice(0, 20), aiAnswer });
    } catch (err) {
        console.error(err);
        res.status(500).json({ ok: false, error: err.message });
    }
});

app.get('/api/docs', (req, res) => {
    res.json({ docs: Object.keys(INDEX) });
});

// Debug endpoint - returns small snapshot of INDEX (safe for dev)
app.get('/api/debug/index', (req, res) => {
    const snapshot = {};
    for (const [k, v] of Object.entries(INDEX)) {
        snapshot[k] = { textLength: v.text ? v.text.length : 0, snippet: v.text ? v.text.slice(0, 200) : '', chunks: v.chunks ? v.chunks.length : 0 };
    }
    res.json({ docs: Object.keys(INDEX), snapshot });
});

const port = process.env.PORT || 5173;
app.listen(port, () => console.log(`Server started on ${port}`));
