const API_BASE = '/api';
const PRODUCT_LABELS = {
  douyin: '抖音引流',
  b站299: 'B站299基础课',
  私域3999: '私域3999深度课',
  技术咨询: '技术咨询服务'
};
const STATUSES = ['想法', '待写', '已写', '待录', '已录', '已发布'];
const LEVELS = ['小白入门', '0.5-2年经验', '进阶工程师', '咨询客户'];
const PRICE_TIERS = ['免费引流', '299', '3999', '按小时/项目'];

let products = [];
let lessons = [];
let prompts = [];
let settings = {};
let researchOutlines = { total: 0, batches: [] };
let activeView = 'dashboard';
let activeProduct = 'b站299';
let selectedLessonId = '';
let selectedResearchId = '';
let researchBatchFilter = 'all';
let draft = null;
let dirty = false;

const el = (id) => document.getElementById(id);

document.addEventListener('DOMContentLoaded', async () => {
  await loadAll();
  bindEvents();
  render();
});

async function loadAll() {
  [products, lessons, prompts, settings, researchOutlines] = await Promise.all([
    apiGet('/products'),
    apiGet('/lessons'),
    apiGet('/prompts'),
    apiGet('/settings'),
    apiGet('/research/outlines')
  ]);
}

function bindEvents() {
  document.querySelectorAll('.nav-button').forEach((button) => {
    button.addEventListener('click', () => switchView(button.dataset.view));
  });
  el('newLessonBtn').addEventListener('click', createLesson);
  el('saveBtn').addEventListener('click', saveDraft);
  el('deleteBtn').addEventListener('click', deleteDraft);
  el('exportBtn').addEventListener('click', exportDraft);
  el('searchInput').addEventListener('input', render);
  el('aiPromptInput').addEventListener('input', (event) => updateDraft('aiPrompt', event.target.value));
  el('todoInput').addEventListener('input', (event) => updateDraft('todo', event.target.value));
  el('versionInput').addEventListener('input', (event) => updateDraft('versionNotes', event.target.value));
}

function switchView(view) {
  activeView = view;
  if (PRODUCT_LABELS[view]) {
    activeProduct = view;
    const first = lessons.find((lesson) => lesson.productId === activeProduct);
    if (first) selectLesson(first.id);
  }
  render();
}

function render() {
  document.querySelectorAll('.nav-button').forEach((button) => {
    button.classList.toggle('active', button.dataset.view === activeView);
  });

  el('dashboardView').classList.toggle('hidden', activeView !== 'dashboard');
  el('workspaceView').classList.toggle('hidden', !PRODUCT_LABELS[activeView]);
  el('settingsView').classList.toggle('hidden', activeView !== 'settings');
  el('researchView').classList.toggle('hidden', activeView !== 'research');
  el('pageTitle').textContent = activeView === 'dashboard'
    ? '首页仪表盘'
    : activeView === 'settings'
      ? '设置'
      : activeView === 'research'
        ? '竞品调研'
        : PRODUCT_LABELS[activeProduct];

  if (activeView === 'dashboard') renderDashboard();
  if (activeView === 'research') renderResearch();
  if (PRODUCT_LABELS[activeView]) {
    ensureSelectedLesson();
    renderTree();
    renderEditor();
    renderAssist();
  }
  if (activeView === 'settings') renderSettings();
}

function ensureSelectedLesson() {
  if (draft && draft.productId === activeProduct) return;
  const first = lessons.find((lesson) => lesson.productId === activeProduct);
  if (first) selectLesson(first.id, false);
}

function renderResearch() {
  const entries = getResearchEntries();
  if (!selectedResearchId && entries.length) selectedResearchId = entries[0].id;
  const selected = entries.find((entry) => entry.id === selectedResearchId) || entries[0];
  const batches = ['all', ...researchOutlines.batches.map((batch) => batch.batch)];
  const batchOptions = batches.map((batch) => `
    <button class="filter-chip ${researchBatchFilter === batch ? 'active' : ''}" data-batch="${batch}">
      ${batch === 'all' ? '全部' : batch}
    </button>
  `).join('');

  el('researchView').innerHTML = `
    <div class="research-layout">
      <aside class="research-list-panel">
        <div class="panel-title">竞品筛选</div>
        <div class="filter-row">${batchOptions}</div>
        <p class="muted">已内置 ${researchOutlines.total || entries.length} 个竞品样本。顶部搜索可查气缸、299、引流、工程体系、资料流等关键词。</p>
        <div class="research-list">
          ${entries.map((entry) => researchCard(entry)).join('') || '<p class="muted">没有匹配的竞品。</p>'}
        </div>
      </aside>
      <section class="research-detail">
        ${selected ? researchDetail(selected) : '<p class="muted">请选择一个竞品。</p>'}
      </section>
    </div>
  `;

  el('researchView').querySelectorAll('[data-batch]').forEach((button) => {
    button.addEventListener('click', () => {
      researchBatchFilter = button.dataset.batch;
      selectedResearchId = '';
      renderResearch();
    });
  });
  el('researchView').querySelectorAll('[data-research]').forEach((button) => {
    button.addEventListener('click', () => {
      selectedResearchId = button.dataset.research;
      renderResearch();
    });
  });
}

function getResearchEntries() {
  const query = el('searchInput').value.trim().toLowerCase();
  return researchOutlines.batches
    .flatMap((batch) => batch.entries || [])
    .filter((entry) => researchBatchFilter === 'all' || entry.batch === researchBatchFilter)
    .filter((entry) => !query || JSON.stringify(entry).toLowerCase().includes(query))
    .sort((a, b) => Number(b.stats?.favorite || 0) - Number(a.stats?.favorite || 0));
}

function researchCard(entry) {
  const tags = [...entry.recommendedFor, entry.batch].slice(0, 3);
  return `
    <button class="research-card ${entry.id === selectedResearchId ? 'active' : ''}" data-research="${escapeAttr(entry.id)}">
      <strong>${escapeHtml(entry.author || '未知账号')}</strong>
      <span>${escapeHtml(entry.title || '未命名竞品')}</span>
      <div class="tag-row">${tags.map((tag) => `<em>${escapeHtml(tag)}</em>`).join('')}</div>
      <small>播放 ${escapeHtml(entry.stats?.view || '-')} · 收藏 ${escapeHtml(entry.stats?.favorite || '-')} · 分P ${escapeHtml(entry.parts || '-')}</small>
    </button>
  `;
}

function researchDetail(entry) {
  return `
    <div class="research-detail-header">
      <div>
        <span class="status-pill">${escapeHtml(entry.batch)}</span>
        <h2>${escapeHtml(entry.author || '未知账号')}</h2>
        <p>${escapeHtml(entry.title || '')}</p>
      </div>
      <a class="ghost-link" href="${escapeAttr(entry.url)}" target="_blank" rel="noreferrer">打开原视频</a>
    </div>
    <div class="research-stats">
      ${researchStat('播放', entry.stats?.view)}
      ${researchStat('收藏', entry.stats?.favorite)}
      ${researchStat('评论', entry.stats?.reply)}
      ${researchStat('分P', entry.parts)}
      ${researchStat('时长', entry.duration)}
      ${researchStat('发布时间', entry.publishTime)}
    </div>
    <div class="research-sections">
      ${researchSection('适合参考', entry.recommendedFor)}
      ${researchSection('可见大纲 / 主题', entry.visibleOutline)}
      ${researchSection('卖点与包装', entry.sellingPoints)}
      ${researchSection('评论区信号', entry.commentSignals)}
      ${researchTextSection('参考价值', entry.referenceValue)}
      ${researchSection('风险 / 不建议照搬', entry.risks)}
      ${researchTextSection('下一步动作', entry.nextAction)}
      ${researchSection('评论样本', entry.commentsSample)}
      ${researchTextSection('简介原文线索', entry.rawDescription)}
    </div>
  `;
}

function researchStat(label, value) {
  return `<div><span>${label}</span><strong>${escapeHtml(value || '-')}</strong></div>`;
}

function researchSection(title, items) {
  if (!items || !items.length) return '';
  return `
    <section class="panel">
      <div class="panel-title">${title}</div>
      <div class="tag-row loose">${items.map((item) => `<em>${escapeHtml(item)}</em>`).join('')}</div>
    </section>
  `;
}

function researchTextSection(title, text) {
  if (!text) return '';
  return `
    <section class="panel">
      <div class="panel-title">${title}</div>
      <p>${escapeHtml(text)}</p>
    </section>
  `;
}

function renderDashboard() {
  const cards = products.map((product) => {
    const items = lessons.filter((lesson) => lesson.productId === product.id);
    const done = items.filter((lesson) => lesson.status === '已发布').length;
    const percent = items.length ? Math.round((done / items.length) * 100) : 0;
    return `
      <button class="metric-card" data-open="${product.id}">
        <strong>${escapeHtml(product.name)}</strong>
        <p>${items.length} 条内容 · 已发布 ${done} 条</p>
        <div class="progress"><span style="width:${percent}%"></span></div>
      </button>
    `;
  }).join('');

  const recent = [...lessons].sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt)).slice(0, 6);
  const pending = lessons.filter((lesson) => ['待写', '待录', '想法'].includes(lesson.status)).slice(0, 6);

  el('dashboardView').innerHTML = `
    <div class="metric-grid">${cards}</div>
    <div class="dashboard-grid">
      ${panel('最近编辑', listHtml(recent))}
      ${panel('近期待办', listHtml(pending))}
      ${panel('本周建议', `
        <p>优先录制299基础课前5节，用来测试B站免费片段和抖音短视频拆条。</p>
        <p>每节深度课都保留“需求-方案-选型-风险-资料”结构。</p>
        <p>技术咨询先写清服务边界，避免群答疑变成免费项目支持。</p>
      `)}
    </div>
  `;

  el('dashboardView').querySelectorAll('[data-open]').forEach((button) => {
    button.addEventListener('click', () => switchView(button.dataset.open));
  });
  el('dashboardView').querySelectorAll('[data-lesson]').forEach((button) => {
    button.addEventListener('click', () => {
      const lesson = lessons.find((item) => item.id === button.dataset.lesson);
      if (lesson) {
        activeProduct = lesson.productId;
        activeView = lesson.productId;
        selectLesson(lesson.id);
      }
    });
  });
}

function renderTree() {
  const query = el('searchInput').value.trim().toLowerCase();
  const items = lessons
    .filter((lesson) => lesson.productId === activeProduct)
    .filter((lesson) => JSON.stringify(lesson).toLowerCase().includes(query))
    .sort((a, b) => (a.chapter || '').localeCompare(b.chapter || '', 'zh-Hans-CN') || new Date(b.updatedAt) - new Date(a.updatedAt));

  const groups = items.reduce((memo, lesson) => {
    const chapter = lesson.chapter || '未分章节';
    memo[chapter] ||= [];
    memo[chapter].push(lesson);
    return memo;
  }, {});

  el('lessonTree').innerHTML = Object.entries(groups).map(([chapter, group]) => `
    <div class="chapter">
      <div class="chapter-name">${escapeHtml(chapter)}</div>
      ${group.map((lesson) => `
        <button class="lesson-item ${lesson.id === selectedLessonId ? 'active' : ''}" data-lesson="${lesson.id}">
          <span>${escapeHtml(lesson.title || '未命名课时')}</span>
          <em>${escapeHtml(lesson.status)}</em>
        </button>
      `).join('')}
    </div>
  `).join('') || '<p class="muted">暂无内容。</p>';

  el('lessonTree').querySelectorAll('[data-lesson]').forEach((button) => {
    button.addEventListener('click', () => selectLesson(button.dataset.lesson));
  });
}

function renderEditor() {
  if (!draft) {
    el('lessonForm').innerHTML = '<p class="muted">还没有课程内容，先点右上角“新建课时”。</p>';
    return;
  }

  const isDouyin = draft.productId === 'douyin';
  el('statusPill').textContent = draft.status || '想法';
  el('saveState').textContent = dirty ? '未保存' : '已保存';

  el('lessonForm').innerHTML = `
    <div class="form-grid">
      ${field(isDouyin ? '短视频标题' : '课程/服务标题', input('title', draft.title))}
      ${field('章节/分类', input('chapter', draft.chapter))}
      ${field('价格层级', select('priceTier', PRICE_TIERS, draft.priceTier))}
      ${field('状态', select('status', STATUSES, draft.status))}
      ${field('目标学员/客户', select('audience', ['', ...LEVELS], draft.audience))}
      ${field('建议时长', input('duration', draft.duration))}
    </div>
    ${field(isDouyin ? '开场钩子' : '本节课解决什么问题', textarea(isDouyin ? 'hook' : 'problem', isDouyin ? draft.hook : draft.problem, 3))}
    ${isDouyin ? `
      ${field('讲解要点', textarea('talkingPoints', draft.talkingPoints, 6))}
      ${field('关联正课ID', input('linkedLessonId', draft.linkedLessonId))}
    ` : `
      ${field('课程大纲', textarea('outline', draft.outline, 8))}
      ${field('口播脚本', textarea('script', draft.script, 12))}
      ${field('案例说明 / 工程判断', textarea('caseNotes', draft.caseNotes, 5))}
    `}
    ${field('配图 / 模型 / 资料路径', textarea('materialPaths', draft.materialPaths, 3))}
    ${field('结尾引导语', textarea('callToAction', draft.callToAction, 3))}
  `;

  el('lessonForm').querySelectorAll('[data-field]').forEach((control) => {
    control.addEventListener('input', (event) => updateDraft(control.dataset.field, event.target.value));
  });
}

function renderAssist() {
  if (!draft) return;
  const prompt = prompts.find((item) => item.productId === draft.productId);
  el('materialPreview').textContent = draft.materialPaths || '暂无资料路径';
  el('aiPromptInput').value = draft.aiPrompt || prompt?.template || '';
  el('todoInput').value = draft.todo || '';
  el('versionInput').value = draft.versionNotes || '';
}

function renderSettings() {
  el('settingsView').innerHTML = `
    <section class="settings-card">
      <h2>API 设置预留</h2>
      <p class="muted">第一版先保存配置，不直接调用接口。后续可以接 DeepSeek、OpenAI 或本地模型。</p>
      <div class="form-grid">
        ${field('API Provider', input('apiProvider', settings.apiProvider || ''))}
        ${field('模型名', input('modelName', settings.modelName || ''))}
      </div>
      ${field('API Key', `<input type="password" data-setting="apiKey" value="${escapeAttr(settings.apiKey || '')}" />`)}
      ${field('默认系统提示词', `<textarea rows="8" data-setting="systemPrompt">${escapeHtml(settings.systemPrompt || '')}</textarea>`)}
      ${field('本地资料根目录', input('materialRoot', settings.materialRoot || '', 'setting'))}
      ${field('导出格式', `<select data-setting="exportFormat"><option value="markdown">Markdown</option><option value="json">JSON</option></select>`)}
      <button class="primary-button" id="saveSettingsBtn">保存设置</button>
    </section>
  `;

  el('settingsView').querySelector('[data-setting="exportFormat"]').value = settings.exportFormat || 'markdown';
  el('settingsView').querySelectorAll('[data-field]').forEach((control) => {
    control.dataset.setting = control.dataset.field;
    delete control.dataset.field;
  });
  el('saveSettingsBtn').addEventListener('click', saveSettings);
}

function selectLesson(id, shouldRender = true) {
  const lesson = lessons.find((item) => item.id === id);
  if (!lesson) return;
  selectedLessonId = id;
  draft = structuredClone(lesson);
  dirty = false;
  el('exportNotice').classList.add('hidden');
  if (shouldRender) render();
}

function updateDraft(fieldName, value) {
  if (!draft) return;
  draft[fieldName] = value;
  dirty = true;
  el('saveState').textContent = '未保存';
  if (fieldName === 'status') el('statusPill').textContent = value;
  if (fieldName === 'materialPaths') el('materialPreview').textContent = value || '暂无资料路径';
}

async function saveDraft() {
  if (!draft) return;
  try {
    draft.updatedAt = new Date().toISOString();
    const saved = await apiPut(`/lessons/${draft.id}`, draft);
    lessons = lessons.map((lesson) => lesson.id === saved.id ? saved : lesson);
    draft = structuredClone(saved);
    dirty = false;
    render();
  } catch (error) {
    showNotice(`保存失败：${error.message}`);
  }
}

async function createLesson() {
  const lesson = {
    id: crypto.randomUUID(),
    productId: PRODUCT_LABELS[activeView] ? activeProduct : 'b站299',
    chapter: activeProduct === 'douyin' ? '短视频选题' : activeProduct === '技术咨询' ? '服务产品' : '新章节',
    title: activeProduct === 'douyin' ? '新的短视频选题' : '新的课程课时',
    priceTier: activeProduct === 'b站299' ? '299' : activeProduct === '私域3999' ? '3999' : activeProduct === '技术咨询' ? '按小时/项目' : '免费引流',
    audience: activeProduct === 'b站299' ? '小白入门' : activeProduct === '私域3999' ? '0.5-2年经验' : '',
    problem: '',
    outline: '',
    script: '',
    caseNotes: '',
    materialPaths: '',
    status: '想法',
    duration: activeProduct === '私域3999' ? '15-25分钟' : activeProduct === 'douyin' ? '30-90秒' : '8-15分钟',
    hook: '',
    talkingPoints: '',
    callToAction: '',
    aiPrompt: '',
    todo: '',
    versionNotes: '',
    linkedLessonId: '',
    updatedAt: new Date().toISOString()
  };
  const created = await apiPost('/lessons', lesson);
  lessons.unshift(created);
  activeView = created.productId;
  activeProduct = created.productId;
  selectLesson(created.id);
}

async function deleteDraft() {
  if (!draft) return;
  if (!confirm(`只删除这一条课程记录：${draft.title || '未命名'}？不会删除任何资料文件。`)) return;
  try {
    await apiDelete(`/lessons/${draft.id}`);
    lessons = lessons.filter((lesson) => lesson.id !== draft.id);
    const next = lessons.find((lesson) => lesson.productId === activeProduct);
    draft = null;
    selectedLessonId = '';
    if (next) selectLesson(next.id, false);
    render();
  } catch (error) {
    showNotice(`删除失败：${error.message}`);
  }
}

async function exportDraft() {
  if (!draft) return;
  try {
    const result = await apiPost(`/lessons/${draft.id}/export`, draft);
    showNotice(`已导出：${result.filePath}`);
  } catch (error) {
    showNotice(`导出失败：${error.message}`);
  }
}

async function saveSettings() {
  const next = {};
  el('settingsView').querySelectorAll('[data-setting]').forEach((control) => {
    next[control.dataset.setting] = control.value;
  });
  try {
    settings = await apiPut('/settings', next);
    renderSettings();
  } catch (error) {
    alert(`设置保存失败：${error.message}`);
  }
}

function showNotice(message) {
  el('exportNotice').textContent = message;
  el('exportNotice').classList.remove('hidden');
}

function panel(title, content) {
  return `<section class="panel"><div class="panel-title">${title}</div>${content}</section>`;
}

function listHtml(items) {
  if (!items.length) return '<p class="muted">暂无内容。</p>';
  return `<div class="simple-list">${items.map((lesson) => `
    <button data-lesson="${lesson.id}">
      <span>${escapeHtml(lesson.title)}</span>
      <em>${escapeHtml(lesson.status)}</em>
    </button>
  `).join('')}</div>`;
}

function field(label, control) {
  return `<label class="field"><span>${label}</span>${control}</label>`;
}

function input(name, value, mode = 'field') {
  return `<input data-${mode}="${name}" value="${escapeAttr(value || '')}" />`;
}

function textarea(name, value, rows) {
  return `<textarea data-field="${name}" rows="${rows}">${escapeHtml(value || '')}</textarea>`;
}

function select(name, options, value) {
  return `<select data-field="${name}">${options.map((option) => `
    <option value="${escapeAttr(option)}" ${option === value ? 'selected' : ''}>${escapeHtml(option || '未设置')}</option>
  `).join('')}</select>`;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[char]));
}

function escapeAttr(value) {
  return escapeHtml(value).replace(/`/g, '&#96;');
}

async function apiGet(path) {
  const response = await fetch(`${API_BASE}${path}`);
  if (!response.ok) throw new Error(`GET ${path} failed`);
  return response.json();
}

async function apiPost(path, body) {
  const response = await fetch(`${API_BASE}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  if (!response.ok) throw new Error(await responseText(response, `POST ${path} failed`));
  return response.json();
}

async function apiPut(path, body) {
  const response = await fetch(`${API_BASE}${path}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  if (!response.ok) throw new Error(await responseText(response, `PUT ${path} failed`));
  return response.json();
}

async function apiDelete(path) {
  const response = await fetch(`${API_BASE}${path}`, { method: 'DELETE' });
  if (!response.ok) throw new Error(await responseText(response, `DELETE ${path} failed`));
  return response.json();
}

async function responseText(response, fallback) {
  try {
    const data = await response.json();
    return data.detail || data.message || fallback;
  } catch {
    return fallback;
  }
}
