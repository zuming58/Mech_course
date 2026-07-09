# 非标课程中控台交接文档

## 当前状态

项目名称：非标课程中控台

用途：本地管理非标自动化机械设计课程、竞品资料、课程大纲、口播稿、资料路径和后续 AI 生成工作流。

当前版本已经实现：

- 本地网页工作台，访问地址 `http://127.0.0.1:8787`
- 四条产品线：抖音引流、B站299基础课、私域3999深度课、技术咨询服务
- 课程/短视频/服务内容的新增、编辑、删除单条记录、保存
- Markdown 单条导出
- 设置页预留 DeepSeek/OpenAI API 配置
- 本地 JSON 数据保存
- OpenCLI 第一轮竞品搜索资料库
- 开发文档和 README

## 另一台电脑使用方式

前置条件：

- 安装 Git
- 安装 Node.js

拉取项目：

```powershell
git clone https://github.com/zuming58/Mech_course.git
cd Mech_course
```

启动方式一：双击

```text
启动课程中控台.bat
```

启动方式二：命令行

```powershell
node server\index.js
```

浏览器打开：

```text
http://127.0.0.1:8787
```

注意：服务窗口关闭后，网页会无法访问，需要重新启动。

## 目录说明

```text
app\                 前端页面、样式、交互逻辑
server\              Node 本地服务和 API
data\                课程内容、产品线、提示词、设置
materials\           后续放课程资料、模型、截图、BOM
exports\             Markdown 导出目录，默认不提交到 Git
research\            竞品调研资料库
research\raw\        OpenCLI 原始搜索结果
research\db\         结构化竞品数据库
README.md            项目启动说明
开发文档.md          技术和功能开发文档
HANDOFF.md           换电脑/交接说明
```

## 数据文件

- `data/lessons.json`：课程、短视频、技术服务内容
- `data/products.json`：产品线
- `data/prompts.json`：AI 提示词模板
- `data/settings.json`：API 和本地路径设置
- `research/db/competitors.json`：竞品调研结构化数据
- `research/竞品调研索引.md`：竞品调研阅读索引

## 当前 Git 提交

已有提交：

- `158663a Initial course platform`
- `70b7026 Add competitor research database`

本交接文档提交后会新增一次提交。

## 下一步开发建议

优先级最高：

1. 一键复制单节课 Markdown
2. 生成给 DeepSeek 的提示词
3. 按状态筛选课程内容
4. 抖音选题关联正课改为下拉选择
5. 未保存提醒或自动保存

竞品调研下一步：

- 不要高频批量抓详情，避免账号风控
- 先从 `research/竞品调研索引.md` 里人工挑 10 个重点视频/笔记
- 再分批抓 B站 AI 总结、字幕、评论，小红书正文和评论

## GitHub 同步建议

每次开发后：

```powershell
git status
git add .
git commit -m "描述本次修改"
git push
```

另一台电脑继续开发前：

```powershell
git pull
```

## 注意事项

- 不要把 API Key 提交到公开仓库；当前 `settings.json` 的 `apiKey` 为空。
- `exports/*.md` 被 `.gitignore` 忽略，导出的临时课程稿不会自动上传。
- 删除功能只删除单条课程记录，不删除资料文件。
- OpenCLI 抓取平台内容时要低频、少量、分批，避免触发平台风控。
