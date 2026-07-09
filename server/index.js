import crypto from 'crypto';
import { promises as fs } from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const appDir = path.join(rootDir, 'app');
const dataDir = path.join(rootDir, 'data');
const exportsDir = path.join(rootDir, 'exports');
const researchDir = path.join(rootDir, 'research');
const port = 8787;

const files = {
  products: path.join(dataDir, 'products.json'),
  lessons: path.join(dataDir, 'lessons.json'),
  prompts: path.join(dataDir, 'prompts.json'),
  settings: path.join(dataDir, 'settings.json')
};

const server = http.createServer(async (request, response) => {
  try {
    await route(request, response);
  } catch (error) {
    console.error(error);
    sendJson(response, 500, { message: 'Server error', detail: error.message });
  }
});

server.listen(port, '127.0.0.1', () => {
  console.log(`非标课程中控台：http://127.0.0.1:${port}`);
});

async function route(request, response) {
  const url = new URL(request.url, `http://${request.headers.host}`);
  const { pathname } = url;

  if (request.method === 'GET' && pathname === '/api/products') {
    sendJson(response, 200, await readJson(files.products, []));
    return;
  }

  if (request.method === 'GET' && pathname === '/api/lessons') {
    sendJson(response, 200, await readJson(files.lessons, []));
    return;
  }

  if (request.method === 'POST' && pathname === '/api/lessons') {
    const lessons = await readJson(files.lessons, []);
    const lesson = normalizeLesson(await readBody(request));
    lessons.unshift(lesson);
    await writeJson(files.lessons, lessons);
    sendJson(response, 200, lesson);
    return;
  }

  const lessonMatch = pathname.match(/^\/api\/lessons\/([^/]+)$/);
  if (lessonMatch && request.method === 'PUT') {
    const lessons = await readJson(files.lessons, []);
    const index = lessons.findIndex((lesson) => lesson.id === lessonMatch[1]);
    if (index === -1) {
      sendJson(response, 404, { message: 'Lesson not found' });
      return;
    }
    lessons[index] = normalizeLesson({ ...lessons[index], ...(await readBody(request)), id: lessonMatch[1] });
    await writeJson(files.lessons, lessons);
    sendJson(response, 200, lessons[index]);
    return;
  }

  if (lessonMatch && request.method === 'DELETE') {
    const lessons = await readJson(files.lessons, []);
    const nextLessons = lessons.filter((lesson) => lesson.id !== lessonMatch[1]);
    if (nextLessons.length === lessons.length) {
      sendJson(response, 404, { message: 'Lesson not found' });
      return;
    }
    await writeJson(files.lessons, nextLessons);
    sendJson(response, 200, { ok: true });
    return;
  }

  const exportMatch = pathname.match(/^\/api\/lessons\/([^/]+)\/export$/);
  if (exportMatch && request.method === 'POST') {
    const lesson = normalizeLesson(await readBody(request));
    const fileName = safeFileName(`${lesson.productId}-${lesson.chapter}-${lesson.title || lesson.id}.md`);
    const filePath = path.join(exportsDir, fileName);
    await fs.mkdir(exportsDir, { recursive: true });
    await fs.writeFile(filePath, lessonToMarkdown(lesson), 'utf8');
    sendJson(response, 200, { filePath });
    return;
  }

  if (request.method === 'GET' && pathname === '/api/prompts') {
    sendJson(response, 200, await readJson(files.prompts, []));
    return;
  }

  if (request.method === 'GET' && pathname === '/api/settings') {
    sendJson(response, 200, await readJson(files.settings, {}));
    return;
  }

  if (request.method === 'GET' && pathname === '/api/research/outlines') {
    sendJson(response, 200, await readResearchOutlines());
    return;
  }

  if (request.method === 'PUT' && pathname === '/api/settings') {
    const settings = await readBody(request);
    await writeJson(files.settings, settings || {});
    sendJson(response, 200, settings || {});
    return;
  }

  if (request.method === 'GET') {
    await serveStatic(pathname, response);
    return;
  }

  sendJson(response, 404, { message: 'Not found' });
}

async function serveStatic(pathname, response) {
  const relativePath = pathname === '/' ? 'index.html' : decodeURIComponent(pathname.slice(1));
  const targetPath = path.resolve(appDir, relativePath);
  if (!targetPath.startsWith(appDir)) {
    sendJson(response, 403, { message: 'Forbidden' });
    return;
  }

  try {
    const content = await fs.readFile(targetPath);
    response.writeHead(200, { 'Content-Type': contentType(targetPath) });
    response.end(content);
  } catch (error) {
    if (error.code === 'ENOENT') {
      const index = await fs.readFile(path.join(appDir, 'index.html'));
      response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      response.end(index);
      return;
    }
    throw error;
  }
}

function sendJson(response, status, data) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  response.end(JSON.stringify(data));
}

async function readBody(request) {
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  const text = Buffer.concat(chunks).toString('utf8');
  return text ? JSON.parse(text) : {};
}

async function readJson(filePath, fallback) {
  try {
    const text = await fs.readFile(filePath, 'utf8');
    return JSON.parse(text);
  } catch (error) {
    if (error.code === 'ENOENT') return fallback;
    throw error;
  }
}

async function writeJson(filePath, data) {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
}

async function readResearchOutlines() {
  const outlineDir = path.join(researchDir, 'outline_screening');
  const files = [
    { batch: 'Batch1', filePath: path.join(outlineDir, 'competitor_outline_screening_batch1.json') },
    { batch: 'Batch2', filePath: path.join(outlineDir, 'competitor_outline_screening_batch2.json') }
  ];

  const batches = [];
  for (const item of files) {
    const entries = await readJson(item.filePath, []);
    batches.push({
      batch: item.batch,
      count: entries.length,
      sourcePath: item.filePath,
      entries: entries.map((entry, index) => normalizeResearchEntry(entry, item.batch, index))
    });
  }

  return {
    updatedAt: new Date().toISOString(),
    total: batches.reduce((sum, item) => sum + item.count, 0),
    batches
  };
}

function normalizeResearchEntry(entry, batch, index) {
  return {
    id: String(entry.key || `${batch}-${index + 1}`),
    batch,
    platform: String(entry.platform || ''),
    title: String(entry.title || ''),
    author: String(entry.author || ''),
    url: String(entry.url || ''),
    publishTime: String(entry.publish_time || ''),
    duration: String(entry.duration || ''),
    parts: String(entry.parts || ''),
    stats: entry.stats || {},
    recommendedFor: Array.isArray(entry.recommended_for) ? entry.recommended_for : [],
    visibleOutline: Array.isArray(entry.visible_outline) ? entry.visible_outline : [],
    sellingPoints: Array.isArray(entry.selling_points) ? entry.selling_points : [],
    commentSignals: Array.isArray(entry.comment_signals) ? entry.comment_signals : [],
    referenceValue: String(entry.reference_value || ''),
    risks: Array.isArray(entry.risks) ? entry.risks : [],
    nextAction: String(entry.next_action || ''),
    rawDescription: String(entry.raw_description || ''),
    commentsSample: Array.isArray(entry.comments_sample) ? entry.comments_sample : []
  };
}

function normalizeLesson(input) {
  return {
    id: String(input.id || crypto.randomUUID()),
    productId: String(input.productId || 'b站299'),
    chapter: String(input.chapter || ''),
    title: String(input.title || ''),
    priceTier: String(input.priceTier || ''),
    audience: String(input.audience || ''),
    problem: String(input.problem || ''),
    outline: String(input.outline || ''),
    script: String(input.script || ''),
    caseNotes: String(input.caseNotes || ''),
    materialPaths: String(input.materialPaths || ''),
    status: String(input.status || '想法'),
    duration: String(input.duration || ''),
    hook: String(input.hook || ''),
    talkingPoints: String(input.talkingPoints || ''),
    callToAction: String(input.callToAction || ''),
    aiPrompt: String(input.aiPrompt || ''),
    todo: String(input.todo || ''),
    versionNotes: String(input.versionNotes || ''),
    linkedLessonId: String(input.linkedLessonId || ''),
    updatedAt: String(input.updatedAt || new Date().toISOString())
  };
}

function safeFileName(name) {
  return name.replace(/[<>:"/\\|?*\u0000-\u001F]/g, '_').replace(/\s+/g, '_').slice(0, 120);
}

function lessonToMarkdown(lesson) {
  return `# ${lesson.title || '未命名课时'}

- 产品线：${lesson.productId}
- 章节：${lesson.chapter}
- 价格层级：${lesson.priceTier}
- 目标学员：${lesson.audience}
- 状态：${lesson.status}
- 建议时长：${lesson.duration}
- 更新时间：${lesson.updatedAt}

## 本节课解决什么问题

${lesson.problem || lesson.hook || ''}

## 课程大纲

${lesson.outline || lesson.talkingPoints || ''}

## 口播脚本

${lesson.script || ''}

## 案例说明 / 工程判断

${lesson.caseNotes || ''}

## 配图 / 模型 / 资料路径

${lesson.materialPaths || ''}

## 结尾引导语

${lesson.callToAction || ''}

## 待办事项

${lesson.todo || ''}

## 版本备注

${lesson.versionNotes || ''}
`;
}

function contentType(filePath) {
  const extension = path.extname(filePath).toLowerCase();
  const types = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.svg': 'image/svg+xml'
  };
  return types[extension] || 'application/octet-stream';
}
