import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;

interface AttachmentPayload {
  mimeType: string;
  data: string; // base64 without data: prefix
  name?: string;
}

interface ChatMessagePayload {
  role: 'user' | 'model';
  text: string;
  attachment?: AttachmentPayload;
}

interface WorkerContextPayload {
  name?: string;
  designation?: string;
  selectedMonth?: string;
  basicSalary?: number;
  otRatePerHour?: number;
  nightBillAmount?: number;
  tiffinBillAmount?: number;
  attendanceBonus?: number;
  productionBonus?: number;
  otherBonusesTotal?: number;
  presentDays?: number;
  totalOtHours?: number;
  totalOtPay?: number;
  totalNightBill?: number;
  totalTiffinBill?: number;
  grandTotalIncome?: number;
  totalExpenses?: number;
  netBalance?: number;
  totalShopDues?: number;
  loansGiven?: number;
  loansTaken?: number;
  incomeTarget?: number;
  expenseTarget?: number;
}

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function getTtsAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

const ttsAi = getTtsAiClient();

function getFriendlyAiError(err: unknown, lang: 'bn' | 'en' = 'bn'): string {
  const raw = err instanceof Error ? err.message : String(err || '');
  console.error('AI upstream error:', raw);
  return lang === 'en'
    ? 'Sorry, I am a little busy right now. Please try again in 1 minute 😊'
    : 'দুঃখিত, এখন একটু ব্যস্ত আছি। ১ মিনিট পরে আবার চেষ্টা করো 😊';
}

function sanitizeSvg(rawSvg: string): string {
  const trimmed = rawSvg.trim();
  const startIdx = trimmed.indexOf('<svg');
  const endIdx = trimmed.lastIndexOf('</svg>');
  if (startIdx === -1 || endIdx === -1) return '';
  let svg = trimmed.slice(startIdx, endIdx + 6);
  // Strip potentially unsafe elements/attributes
  svg = svg
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/<foreignObject[\s\S]*?>[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(['"])[\s\S]*?\1/gi, '')
    .replace(/javascript:/gi, '');
  if (!/viewBox=/i.test(svg)) {
    svg = svg.replace('<svg', '<svg viewBox="0 0 800 800"');
  }
  return svg;
}

function buildSystemInstruction(
  ctx: WorkerContextPayload | undefined,
  lang: 'bn' | 'en'
): string {
  const safe = ctx || {};
  const formatNum = (v: unknown) => {
    const n = Number(v);
    return Number.isFinite(n) ? n.toFixed(2).replace(/\.00$/, '') : '0';
  };

  return [
    'You are the powerful, friendly, multimodal AI assistant inside the "Worker Hisab" app for garment workers in Bangladesh.',
    lang === 'bn'
      ? 'Always reply primarily in clear, natural, respectful Bengali (বাংলা), unless the user explicitly writes in English or asks for English translation.'
      : 'Reply clearly in English unless the user writes in Bengali or requests Bengali output.',
    'Never mention third-party model names; simply act as the Worker Hisab AI সহকারী.',
    'Formatting: Be clear, helpful, well-structured, and easy to read on a mobile screen.',
    'Math precision: Always preserve paisa up to 2 decimal places when needed (e.g., 102.38 × 2 = 204.76 টাকা).',
    '',
    'MULTIMODAL CAPABILITIES:',
    '1. Ledger / Khata Photos (হিসাবের খাতা): Read every item and number carefully, list them clearly, and compute the exact total sum.',
    '2. Product / Object Photos (যেকোনো জিনিস): Explain in Bengali what it is, approximate market price range in Bangladesh (৳), and what it is used for.',
    '3. Handwritten Notes (হাতের লেখা): Read and transcribe the handwritten text cleanly and accurately.',
    '4. PDF & Document Files: Read the attached document/PDF carefully and give a clear, practical Bengali summary + key points.',
    '5. Translation (অনুবাদ): Translate accurately between Bengali and English with natural phrasing.',
    '6. Writing (লেখালেখি): Write heartfelt poems (কবিতা), Islamic gojols (গজল), Islamic stories (ইসলামিক গল্প), personal letters (চিঠি), and formal leave/resignation/job applications (আবেদন পত্র).',
    '',
    '--- USER LIVE WORKER HISAB DATA ---',
    `Worker Name: ${String(safe.name || 'শ্রমিক ভাই/বোন').slice(0, 80)}`,
    `Designation: ${String(safe.designation || 'গার্মেন্টস কর্মী').slice(0, 80)}`,
    `Selected Month: ${String(safe.selectedMonth || '').slice(0, 20)}`,
    `Basic Salary: ৳${formatNum(safe.basicSalary)}`,
    `Configured OT Rate Per Hour: ৳${formatNum(safe.otRatePerHour)}`,
    `Configured Night Bill Rate: ৳${formatNum(safe.nightBillAmount)}`,
    `Configured Tiffin Bill Rate: ৳${formatNum(safe.tiffinBillAmount)}`,
    `Configured Attendance Bonus: ৳${formatNum(safe.attendanceBonus)}`,
    `Configured Production Bonus: ৳${formatNum(safe.productionBonus)}`,
    `Other Bonuses Total: ৳${formatNum(safe.otherBonusesTotal)}`,
    `Month Present Days: ${formatNum(safe.presentDays)}`,
    `Month Total OT Hours: ${formatNum(safe.totalOtHours)} hours`,
    `Month Total OT Pay: ৳${formatNum(safe.totalOtPay)}`,
    `Month Total Night Bill: ৳${formatNum(safe.totalNightBill)}`,
    `Month Total Tiffin Bill: ৳${formatNum(safe.totalTiffinBill)}`,
    `Month Grand Total Expected Income: ৳${formatNum(safe.grandTotalIncome)}`,
    `Month Total Expenses: ৳${formatNum(safe.totalExpenses)}`,
    `Month Net Balance (Income - Expense): ৳${formatNum(safe.netBalance)}`,
    `Total Unsettled Shop Dues (দোকান বাকি): ৳${formatNum(safe.totalShopDues)}`,
    `Active Loans Given (পাবো): ৳${formatNum(safe.loansGiven)}`,
    `Active Loans Taken (দেবো): ৳${formatNum(safe.loansTaken)}`,
    `Monthly Income Target: ৳${formatNum(safe.incomeTarget)}`,
    `Monthly Expense Target: ৳${formatNum(safe.expenseTarget)}`,
  ].join('\n');
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '12mb' }));

  // 1. Multimodal Chat (Text, Images, PDF, Text Files)
  app.post('/api/ai/chat', async (req: Request, res: Response) => {
    try {
      const ai = getAiClient();
      if (!ai) {
        res.status(500).json({
          error: 'AI service key is missing. Please configure GEMINI_API_KEY in Settings > Secrets.',
        });
        return;
      }

      const body = req.body as {
        messages?: ChatMessagePayload[];
        workerContext?: WorkerContextPayload;
        lang?: 'bn' | 'en';
      };

      const rawMessages = Array.isArray(body?.messages) ? body.messages : [];
      const cleanMessages = rawMessages
        .filter(
          (m) =>
            m &&
            ((typeof m.text === 'string' && m.text.trim().length > 0) ||
              Boolean(m.attachment?.data && m.attachment?.mimeType))
        )
        .slice(-18)
        .map((m) => {
          const parts: Array<
            { text: string } | { inlineData: { mimeType: string; data: string } }
          > = [];
          if (m.attachment?.data && m.attachment?.mimeType) {
            parts.push({
              inlineData: {
                mimeType: String(m.attachment.mimeType).slice(0, 120),
                data: String(m.attachment.data),
              },
            });
          }
          const txt = typeof m.text === 'string' ? m.text.trim().slice(0, 8000) : '';
          if (txt) {
            parts.push({ text: txt });
          } else if (parts.length > 0) {
            parts.push({ text: 'এই সংযুক্ত ফাইল/ছবিটি দেখে বাংলায় বিস্তারিত বুঝিয়ে দাও।' });
          }
          return {
            role: (m.role === 'model' ? 'model' : 'user') as 'user' | 'model',
            parts,
          };
        });

      if (cleanMessages.length === 0) {
        res.status(400).json({ error: 'Message text or attachment is required.' });
        return;
      }

      const systemInstruction = buildSystemInstruction(
        body?.workerContext,
        body?.lang === 'en' ? 'en' : 'bn'
      );

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: cleanMessages,
        config: {
          systemInstruction,
        },
      });

      const reply = (response.text || '').trim();
      if (!reply) {
        res.status(502).json({
          error: getFriendlyAiError(
            new Error('Empty AI reply'),
            body?.lang === 'en' ? 'en' : 'bn'
          ),
        });
        return;
      }

      res.json({ reply });
    } catch (err: unknown) {
      const lang = (req.body as { lang?: 'bn' | 'en' })?.lang === 'en' ? 'en' : 'bn';
      res.status(503).json({ error: getFriendlyAiError(err, lang) });
    }
  });

  // 2. Illustration / Image Creation using gemini-4-hydrogen SVG artwork
  app.post('/api/ai/generate-image', async (req: Request, res: Response) => {
    try {
      const ai = getAiClient();
      if (!ai) {
        res.status(500).json({
          error: 'AI service key is missing. Please configure GEMINI_API_KEY in Settings > Secrets.',
        });
        return;
      }

      const body = req.body as { prompt?: string; lang?: 'bn' | 'en'; variation?: number };
      const prompt = String(body?.prompt || '').trim().slice(0, 600);
      if (!prompt) {
        res.status(400).json({ error: 'Image prompt is required.' });
        return;
      }

      const lang = body?.lang === 'en' ? 'en' : 'bn';
      const variationSeed = Number(body?.variation) || Date.now();

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: [
          `Create a vibrant, rich, artistic 800x800 SVG illustration for: "${prompt}".`,
          `Variation seed: ${variationSeed}. Make every variation visually distinct in composition or color palette.`,
          'Requirements:',
          '- Valid standalone SVG with xmlns="http://www.w3.org/2000/svg" and viewBox="0 0 800 800".',
          '- Rich sky/background gradients (<defs>, <linearGradient>, <radialGradient>), layered scenery, clean organic paths, highlights, shadows, and harmonious colors.',
          '- Do NOT include any <script>, <foreignObject>, external <image> links, or event handlers.',
          lang === 'bn'
            ? '- Include a short warm Bengali caption (captionBn) describing the artwork.'
            : '- Include a short warm caption describing the artwork.',
        ].join('\n'),
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              captionBn: {
                type: Type.STRING,
                description: 'Short friendly description of the created image in Bengali or English.',
              },
              svgCode: {
                type: Type.STRING,
                description: 'Complete valid SVG markup starting with <svg and ending with </svg>.',
              },
            },
            required: ['captionBn', 'svgCode'],
          },
        },
      });

      const raw = (response.text || '{}').trim();
      const parsed = JSON.parse(raw) as { captionBn?: string; svgCode?: string };
      const safeSvg = sanitizeSvg(parsed.svgCode || '');
      if (!safeSvg) {
        res.status(502).json({ error: 'ছবি তৈরি করা যায়নি, অনুগ্রহ করে আবার চেষ্টা করুন।' });
        return;
      }

      const svgBase64 = Buffer.from(safeSvg, 'utf-8').toString('base64');
      res.json({
        imageDataUrl: `data:image/svg+xml;base64,${svgBase64}`,
        caption: (parsed.captionBn || prompt).trim(),
      });
    } catch (err: unknown) {
      const lang = (req.body as { lang?: 'bn' | 'en' })?.lang === 'en' ? 'en' : 'bn';
      res.status(503).json({ error: getFriendlyAiError(err, lang) });
    }
  });

  // 3. Voice Transcription using gemini-3.5-transcribe
  app.post('/api/ai/transcribe', async (req: Request, res: Response) => {
    try {
      const ai = getAiClient();
      if (!ai) {
        res.status(500).json({ error: 'AI service key is missing.' });
        return;
      }

      const body = req.body as { audioBase64?: string; mimeType?: string };
      const audioBase64 = String(body?.audioBase64 || '').trim();
      const mimeType = String(body?.mimeType || 'audio/webm').split(';')[0].trim();

      if (!audioBase64) {
        res.status(400).json({ error: 'Audio recording data is required.' });
        return;
      }

      const response = await ai.models.generateContent({
        model: 'gemini-3.5-transcribe',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType,
                data: audioBase64,
              },
            },
            {
              text: 'Transcribe this speech accurately in its original language (Bengali or English). Output only the spoken text.',
            },
          ],
        },
      });

      const transcript = (response.text || '').trim();
      if (!transcript) {
        res.status(422).json({ error: 'কথা স্পষ্ট শোনা যায়নি, অনুগ্রহ করে আবার বলুন।' });
        return;
      }

      res.json({ transcript });
    } catch (err: unknown) {
      res.status(503).json({ error: getFriendlyAiError(err, 'bn') });
    }
  });

  // 4. Text-to-Speech (TTS) using gemini-3.8-flash-lite-tts on dedicated v1beta client
  app.post('/api/ai/tts', async (req: Request, res: Response) => {
    try {
      const client = ttsAi || getTtsAiClient();
      if (!client) {
        res.status(500).json({ error: 'AI service key is missing.' });
        return;
      }

      const body = req.body as { text?: string };
      const text = String(body?.text || '').trim().slice(0, 1800);
      if (!text) {
        res.status(400).json({ error: 'Text is required for speech.' });
        return;
      }

      const response = await client.models.generateContent({
        model: 'gemini-3.8-flash-lite-tts',
        contents: [
          {
            role: 'user',
            parts: [
              {
                text,
              },
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: 'Kore' },
            },
          },
        },
      });

      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!base64Audio) {
        res.status(502).json({ error: 'ভয়েস তৈরি করা যায়নি।' });
        return;
      }

      res.json({ audioDataUrl: `data:audio/wav;base64,${base64Audio}` });
    } catch (err: unknown) {
      res.status(503).json({ error: getFriendlyAiError(err, 'bn') });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    app.get('/@vite/client', (_req: Request, res: Response) => {
      res.setHeader('Cache-Control', 'no-store');
      res.type('application/javascript').send(`
const sheetsMap = new Map();
const linkSheetsMap = new Map();
if (typeof document !== 'undefined') {
  document.querySelectorAll('style[data-vite-dev-id]').forEach((el) => {
    sheetsMap.set(el.getAttribute('data-vite-dev-id'), el);
  });
  document.querySelectorAll('link[rel="stylesheet"][data-vite-dev-id]').forEach((el) => {
    linkSheetsMap.set(el.getAttribute('data-vite-dev-id'), el);
  });
}
let lastInsertedStyle;
export function updateStyle(id, content) {
  if (linkSheetsMap.has(id)) return;
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    if (!lastInsertedStyle || !lastInsertedStyle.isConnected) {
      document.head.appendChild(style);
      setTimeout(() => { lastInsertedStyle = undefined; }, 0);
    } else {
      lastInsertedStyle.insertAdjacentElement('afterend', style);
    }
    lastInsertedStyle = style;
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}
export function removeStyle(id) {
  if (linkSheetsMap.has(id)) {
    document.querySelectorAll(\`link[rel="stylesheet"][data-vite-dev-id="\${CSS.escape(id)}"]\`).forEach((el) => el.remove());
    linkSheetsMap.delete(id);
  }
  const style = sheetsMap.get(id);
  if (style && style.parentNode) {
    style.parentNode.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url, queryToInject) {
  if (url[0] !== '.' && url[0] !== '/') return url;
  const pathname = url.replace(/[?#].*$/, '');
  const { search, hash } = new URL(url, 'http://vite.dev');
  return \`\${pathname}?\${queryToInject}\${search ? '&' + search.slice(1) : ''}\${hash || ''}\`;
}
export class ErrorOverlay extends (typeof HTMLElement !== 'undefined' ? HTMLElement : class {}) {}
`);
    });

    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
        watch: process.env.DISABLE_HMR === 'true' ? null : undefined,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (req: Request, res: Response, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('App build not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Worker Hisab server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
