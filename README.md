# 线性电子线路 · 解题模型复习册（多页站点）

在线访问：<https://swtap.github.io/linear-circuit-review/>

- `index.html`：首页，选章节 / 看收藏 / 下载 PDF
- `ch1.html` … `ch9.html`：每章一页（章节主线 + 该章知识点列表）
- `card-*.html`：每个知识点独立一页（共 23 个：第一章 6 个知识块 + 第二~九章 17 张模型卡）
- `favorites.html`：收藏夹（浏览器 localStorage，按设备保存、换设备不同步）
- 顶部两个下拉框可随时切换「章节 / 知识点」，并显示当前第几章、第几个知识点；在某章（章节页或该章卡片页）时知识点下拉只列本章知识点；每张卡片左上角 ☆ 可收藏；站内点「下一个/新知识点」会直接打开新页面但不累积浏览历史，点返回键回到首页
- `downloads/linear-circuit-review.pdf`：125 页 PDF（离线 / 打印）

本仓库是 `02_工程/linear-circuit-outline/build/make_site.py` 的生成产物；内容源在工程 `content/`。
页面图片以 base64 内嵌；公式在构建时由 headless Chrome + MathJax 预渲染为静态 SVG（`build/prerender_site.py`），客户端不再加载 MathJax，手机打开即可看到公式；当前知识点页加载完成后会用低优先级 prefetch 在后台预取相邻知识点/章页；手机浏览器可直接打开、收藏、展开例题。
本地预览：`python -m http.server 8792` 后访问 `http://127.0.0.1:8792/`。
