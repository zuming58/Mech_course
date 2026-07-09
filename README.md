# 非标课程中控台

本地课程管理平台，用来管理抖音引流、B站299基础课、私域3999深度课和技术咨询服务。

## 启动

双击：

```text
启动课程中控台.bat
```

或在命令行运行：

```powershell
cd E:\Codex\mech\course-platform
node server\index.js
```

打开：

```text
http://127.0.0.1:8787
```

如果在 Codex 沙箱里验证时出现写入失败，这是运行权限限制；在 Windows 桌面环境双击 `启动课程中控台.bat` 使用时，服务会按当前用户权限读写 `data\` 和 `exports\`。

## 数据位置

- 课程数据：`data\lessons.json`
- 产品线：`data\products.json`
- AI提示词：`data\prompts.json`
- 设置：`data\settings.json`
- 资料文件：`materials\`
- Markdown导出：`exports\`

删除功能只删除单条课程记录，不会删除资料文件。
