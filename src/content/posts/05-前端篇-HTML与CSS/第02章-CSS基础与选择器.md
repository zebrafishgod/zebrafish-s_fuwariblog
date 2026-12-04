---
title: "前端篇（HTML 与 CSS） · 第 2 章：CSS基础与选择器"
slug: web-htmlcss-02
published: 2026-10-24
updated: 2026-10-24
description: "学习 CSS 语法规则、三种书写位置、基础与进阶选择器、文本样式属性。掌握如何用 CSS 控制网页外观，理解选择器的组合使用与优先级规则。"
tags: ["前端篇"]
category: 前端开发
draft: false
lang: zh_CN
---

上一章：[前端篇（HTML 与 CSS）第 1 章：前端基础与HTML核心](/posts/web-htmlcss-01/) · [课程目录](/posts/python-course/) · 下一章：[前端篇（HTML 与 CSS）第 3 章：盒模型与视觉格式化](/posts/web-htmlcss-03/)

---

> 本章内容：学习 CSS 语法规则、三种书写位置、基础与进阶选择器、文本样式属性。掌握如何用 CSS 控制网页外观，理解选择器的组合使用与优先级规则。

## 2.1 CSS 规则与基础选择器

### 2.1.1 CSS 初体验

页面上的 `h1` 默认又大又粗，这是浏览器给的默认样式。我们可以在 `head` 里写 **`<style>` 元素**，CSS（Cascading Style Sheets，层叠样式表）代码就写在里面。

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <title>CSS初体验</title>
  <style>
    /* CSS 注释：/* ... */，VSCode 中 Ctrl+/ 快速注释 */
    h1 {
      color: yellow;            /* 文字颜色：黄色 */
      background-color: red;    /* 背景颜色：红色 */
      text-align: center;       /* 文字居中 */
      font-size: 3em;           /* 字体大小：3 倍 */
    }
  </style>
</head>
<body>
  <h1>CSS初体验</h1>
</body>
</html>
```

**CSS 规则的组成**：

- **选择器**（Selector）：大括号前面的部分（如 `h1`），用来选择要应用样式的元素
- **声明块**：大括号部分，包含一条或多条声明
- **声明**：`属性名: 属性值;` 格式，**每条声明都要以分号结尾**

### 2.1.2 三种基础选择器

选择器的基本写法有三种：

| 选择器类型 | 写法 | 说明 | 适用场景 |
|---|---|---|---|
| **元素选择器** | `p` | 直接写元素名，选中**所有**该类型元素 | 全局统一样式 |
| **ID 选择器** | `#id值` | 选中唯一的元素（id 在文档中唯一） | 特定单个元素 |
| **类选择器** | `.类名` | 选中所有具有该类的元素 | **最常用**，灵活分类 |

**元素选择器**会选中页面上**所有同名元素**，不论它在哪个容器里：

```css
p {
  color: red;  /* 页面上所有 p 都变红 */
}
```

**ID 选择器**用于精确选择某一个元素：

```html
<style>
  #debug { font-size: 2em; }
</style>
<p id="debug">字体变大的段落</p>
```

**类选择器**最灵活，一个元素可以同时应用**多个类**（空格分隔）：

```html
<style>
  .blue { color: blue; }
  .bg-center {
    background-color: gold;
    text-align: center;
  }
</style>
<!-- 同时应用两个类 -->
<h1 class="blue bg-center">蓝色 + 金色背景 + 居中</h1>
<p class="blue">蓝色段落</p>
```

> [!tip] 技巧
> 类选择器是**最常用**的选择器：范围比元素选择器灵活，比 ID 选择器复用性强。需要样式就加类名，不需要就去掉。

**通配符选择器** `*` 选中所有元素，常用于重置样式：

```css
* { margin: 0; padding: 0; }  /* 清除所有元素的默认外边距和内边距 */
```

**并集选择器**用逗号分隔多个选择器，合并相同样式，避免重复代码：

```css
h1, strong, .highlight {
  color: red;  /* 三类元素都应用这个样式 */
}
```

## 2.2 CSS 书写位置

CSS 有三种书写位置，各有特点：

| 位置 | 写法 | 优点 | 缺点 | 适用场景 |
|---|---|---|---|---|
| **外部样式表** | `<link>` 引入 `.css` 文件 | 可复用、可缓存、结构样式分离 | 需要额外文件 | **最推荐**，项目必用 |
| **内部样式表** | `<style>` 写在 `head` 中 | 无需额外文件 | 无法复用、不可缓存 | 单页面或临时调试 |
| **内联样式表** | 元素的 `style` 属性 | 优先级最高 | 无法复用、难以维护 | 特殊情况或动态样式 |

### 2.2.1 内部样式表

写在 `<style>` 元素里，通常放在 `head` 中：

```html
<head>
  <style>
    p { color: green; }
  </style>
</head>
```

**为什么放在 `head` 中？**浏览器从上往下加载，样式先加载可以避免页面闪烁（先显示无样式内容，加载 CSS 后突然变样）。

### 2.2.2 内联样式表

写在元素的 `style` 属性里，不需要选择器：

```html
<h1 style="color: blue; text-align: center;">内联样式</h1>
```

### 2.2.3 外部样式表（最推荐）

CSS 写在独立的 `.css` 文件中，HTML 用 `<link>` 引入：

```text
project/
├── index.html
├── 书写位置.html
└── css/
    └── index.css
```

`css/index.css`：

```css
/* 外部样式表：直接写规则，不需要 <style> 标签 */
.blue-center {
  color: blue;
  text-align: center;
}
```

`index.html`：

```html
<head>
  <meta charset="UTF-8">
  <title>外部样式表</title>
  <!-- rel：链接类型为样式表；href：CSS 文件路径 -->
  <link rel="stylesheet" href="./css/index.css">
</head>
<body>
  <h2 class="blue-center">外部样式表让我蓝色居中</h2>
</body>
```

**外部样式表的三大优势**：

1. **解决样式重复**：多个页面引用同一个 CSS 文件，修改一处即可全局生效
2. **利用浏览器缓存**：首次加载后被缓存，后续访问直接从缓存读取，提高响应速度
3. **结构样式分离**：HTML 负责结构，CSS 负责样式，易于阅读和维护

> [!warning] 注意
> 不要写重复代码是编程的基本原则。任何语言中，重复代码都难以维护。

## 2.3 基础文本样式

### 2.3.1 颜色

**`color`** 设置文字颜色，**`background-color`** 设置背景颜色。

颜色的三种写法：

| 写法 | 示例 | 说明 |
|---|---|---|
| **预设值** | `red`、`blue`、`orange` | 约 140 个颜色单词，数量有限 |
| **RGB** | `rgb(255, 0, 0)` | 红绿蓝三原色，每种 0~255 |
| **十六进制** | `#FF0000`、`#F00` | 以 `#` 开头，6 位或 3 位（简写） |

**RGB 原理**：人眼可见颜色都能用红绿蓝三原色组合：

- `rgb(255, 255, 255)` 白色（三色全满）
- `rgb(0, 0, 0)` 黑色（三色全无）
- `rgb(255, 0, 0)` 红色
- `rgb(155, 0, 0)` 暗红（红色减少，偏黑）
- `rgb(155, 0, 100)` 加点蓝色，偏紫

**十六进制**本质与 RGB 相同，只是表达方式不同：

- `#FFFFFF` = `rgb(255, 255, 255)` 白色
- `#FF0000` 红色，简写为 `#F00`（每种颜色两位相同时可简写）
- `#00FF00` = `#0F0` 绿色

```css
.c1 { color: orange; }              /* 预设值 */
.c2 { color: rgb(155, 0, 0); }      /* RGB：暗红 */
.c3 { color: #FF0000; }             /* 十六进制：红 */
.c4 { color: #0F0; }                /* 简写，等价于 #00FF00 */
```

> [!tip] 技巧
> 开发者工具中颜色值前有小色块，点击可打开调色器，调整后按回车即可。还可以切换 RGB/十六进制格式。

### 2.3.2 字体大小

**`font-size`** 设置字体大小，常用单位：

- **`px`**（像素）：**文字高度所占的像素数**，如 `font-size: 20px`
- **`em`**：相对单位，**相对父元素的字体大小**，如 `2em` = 父元素字号 × 2

**字号继承规则**：

> 如果元素没有声明字体大小，则使用父元素的字体大小；如果没有父元素（只有 `html` 没有父元素），则使用**基准字号**（浏览器设置中的字号，通常为 16px）。

```html
<style>
  body { font-size: 20px; }
  .p1 { font-size: 2em; }  /* 2em = 20px × 2 = 40px */
</style>
<body>
  <p class="p1">我是 40px</p>
  <p>我是 20px（继承 body）</p>
</body>
```

> [!tip] 技巧
> 开发者工具 Computed 面板可查看计算后的样式值，勾选 Show all 显示所有属性。

### 2.3.3 字体粗细

**`font-weight`** 设置文字粗细，记住两个值即可：

- **`normal`**：正常粗细（相当于数字 400）
- **`bold`**：加粗（相当于数字 700）

```css
.normal { font-weight: normal; }  /* 不加粗 */
.bold { font-weight: bold; }      /* 加粗 */
```

虽然 `font-weight` 可以设置 100~900 九个级别，但**效果受限于字体本身**：如果字体只设计了三种粗细，CSS 设置再多级别也只有三种效果。

**语义元素 `<strong>`**：

```html
<!-- strong：语义是"十分重要"，加粗只是默认样式 -->
<p>考试<strong>不准作弊</strong>。</p>
```

> [!warning] 注意
> 不能因为需要加粗就用 `<strong>`，要从**语义**选择元素。样式可以用 CSS 自定义。

### 2.3.4 字体系列

**`font-family`** 设置字体，使用的字体必须安装在用户电脑上。

**配置多个字体回退**：用逗号分隔，浏览器从前往后找，找到第一个可用的就使用：

```css
p {
  font-family: "阿里巴巴普惠体 3.0", "微软雅黑", Arial, sans-serif;
}
```

- **字体名含空格、特殊字符或 CSS 关键字时需要加引号**
- **最后加 `sans-serif`** 让操作系统选择默认的非衬线字体兜底

**衬线与非衬线字体**：

- **衬线字体**（serif）：笔画边缘有修饰，如宋体，适合印刷
- **非衬线字体**（sans-serif）：笔画边缘无修饰，如微软雅黑，**网页常用**

```css
.sans { font-family: "微软雅黑", Arial, sans-serif; }  /* 非衬线 */
.serif { font-family: "宋体", serif; }  /* 衬线 */
```

字体列表是**逐字符**匹配的：第一个字体只包含英文，则英文用它，中文继续用后面的字体。

### 2.3.5 字体样式

**`font-style`** 设置字体倾斜，记住两个值：

- **`italic`**：倾斜
- **`normal`**：正常（默认）

**相关语义元素**：

| 元素 | 语义 | 默认样式 | 使用原则 |
|---|---|---|---|
| `<i>` | 技术术语、外文短语、思想活动等 | 倾斜 | 按语义使用，不想倾斜可设 `font-style: normal` |
| `<em>` | 强调 | 倾斜 | 按语义使用 |
| `<span>` | **无语义** | 无 | 纯粹为了加样式时使用 |

```html
<style>
  .italic { font-style: italic; }
  .no-italic { font-style: normal; }
</style>

<!-- i：技术术语，默认倾斜 -->
<p>这里用到了 <i>空白折叠</i> 的概念。</p>

<!-- 保留语义，但不倾斜 -->
<p>这里用到了 <i class="no-italic">空白折叠</i> 的概念。</p>

<!-- em：强调 -->
<p>我<em>真的</em>很想学好 CSS。</p>

<!-- span：无语义，只为加样式 -->
<p>这几个字<span class="italic">需要倾斜</span>显示。</p>
```

> [!warning] 注意
> 选择元素一定从**语义**出发，不是看默认样式。单纯需要倾斜就用 CSS 的 `font-style: italic`。

### 2.3.6 文本属性

| 属性 | 作用 | 常用值 |
|---|---|---|
| `letter-spacing` | 字间距 | `px`、`em`（如 `1em` = 一个字的大小） |
| `text-align` | 文字水平对齐 | `left`、`center`、`right` |
| `text-indent` | 首行缩进 | `px`，常用 `2em`（刚好两个字符） |
| `text-decoration` | 文本装饰线 | `underline`、`line-through`、`overline`、`none` |

```css
.spacing { letter-spacing: 1em; }     /* 字间距：一个字的大小 */
.center { text-align: center; }       /* 水平居中 */
.indent { text-indent: 2em; }         /* 首行缩进两个字 */
.underline { text-decoration: underline; }  /* 下划线 */
```

**超链接的下划线**来自浏览器默认样式 `text-decoration: underline`，可以用 `none` 去掉：

```css
a {
  text-decoration: none;  /* 去掉下划线 */
  color: black;           /* 改成黑色，看起来像普通文字，但仍可点击 */
}
```

**相关语义元素**：

```html
<!-- del：删除或废弃的内容，默认有删除线 -->
<!-- ins：新插入的内容，默认有下划线 -->
<p><del>旧的标语</del> <ins>新的标语</ins></p>
```

> [!warning] 注意
> `text-align: center` 让元素**内部的文字**居中，不是让元素自身居中。块级元素自身水平居中要用 `margin: 0 auto;`（后续章节）。

### 2.3.7 尺寸与行高

**`width`** 和 **`height`** 设置元素的宽度和高度：

```css
.box {
  width: 500px;
  height: 50px;
  background-color: red;  /* 加背景色便于观察 */
}
```

**`line-height`** 设置行高（每一行文本的高度）：

- **像素值**：`line-height: 40px`（多行文本不推荐，字号变大时容易重叠）
- **`em` 值**：`line-height: 2em`（相对当前元素字号的两倍）
- **无单位数字**：`line-height: 2`（**推荐写法**，相对当前元素字号）

```css
.multi {
  font-size: 20px;
  line-height: 2;  /* 推荐：无单位，= 字号 × 2 = 40px */
}
```

**单行文字垂直居中技巧**：

> 文字在行高内垂直居中。让**行高等于元素高度**，单行文字就垂直居中了。

```css
.single {
  width: 500px;
  height: 50px;
  line-height: 50px;    /* 行高 = 高度：单行文字垂直居中 */
  text-align: center;   /* 水平居中 */
  background-color: red;
}
```

```html
<p class="single">单行文字水平垂直居中</p>
```

> [!warning] 注意
> 此方法只适用于**单行文字**，多行文字不适用。

> [!tip] 技巧
> 无单位数字行高在继承时传递的是"倍数"，子元素按自己的字号重新计算；`em`/`%` 传递的是计算后的像素值，可能导致子元素文字重叠。

## 2.4 属性选择器

**属性选择器**根据属性名和属性值选择元素，写在中括号里：

| 写法 | 含义 | 示例 |
|---|---|---|
| `[attr]` | 带有该属性的元素 | `[title]` |
| `[attr="值"]` | 属性值等于该值 | `[title="标题"]` |
| `[attr~="值"]` | 属性值是空格分隔的列表，其中至少有一个等于该值 | `[class~="c"]` |
| `[attr*="值"]` | 属性值包含该值 | `[class*="abc"]` |
| `[attr^="值"]` | 属性值以该值开头 | `[href^="https"]` |
| `[attr$="值"]` | 属性值以该值结尾 | `[href$=".pdf"]` |
| `[attr="值" i]` | 忽略大小写匹配 | `[type="button" i]` |

```html
<style>
  /* 带有 title 属性的元素 */
  [title] { color: red; }

  /* title 属性值等于"标题"的元素 */
  [title="标题"] { font-size: 2em; }

  /* class 是空格分隔的值列表，其中至少有一个 c */
  [class~="c"] { color: green; }

  /* class 属性值包含 c 的 p 元素 */
  p[class*="c"] { background-color: pink; }
</style>

<h1 title="标题">我是标题</h1>
<p title="段落">有 title 的段落</p>
<p class="a b c">class="a b c"</p>
<p class="abc">class="abc"（~= 选不中，*= 可以选中）</p>
```

**要点**：

- 属性值可以不加引号，但有特殊符号时必须加引号（建议统一加引号）
- 在属性选择器前写元素名（如 `p[class*="c"]`）可限定范围在该元素
- 不用刻意记住所有写法，需要时查 MDN 即可

## 2.5 伪类选择器

**伪类选择器**用一个冒号 `:` 表示，选择元素的**某种状态**。

### 2.5.1 链接伪类

四个链接相关伪类：

| 伪类 | 状态 | 说明 |
|---|---|---|
| `:link` | 未访问过的超链接 | 浏览器记录中没有该地址 |
| `:visited` | 已访问过的超链接 | 浏览器记录中有该地址 |
| `:hover` | 鼠标悬停 | 鼠标停在元素上，还没决定点不点 |
| `:active` | 激活状态 | 鼠标按下还没松开 |

```css
a:link { color: green; }      /* 未访问：绿色 */
a:visited { color: gray; }    /* 已访问：灰色 */
a:hover { color: red; }       /* 悬停：红色 */
a:active { color: brown; }    /* 按下：棕色 */
```

**LVHA 爱恨法则**：

> 这四个伪类如果都要写，**必须按顺序**：`:link` → `:visited` → `:hover` → `:active`

记忆方法：取首字母 **L V H A**，分为 **LV**（LoVe 爱）和 **HA**（HAte 恨）。

```text
:link → :visited → :hover → :active
  L        V          H        A
   LoVe                HAte
```

**为什么顺序重要？**因为这几个伪类优先级相同，同时匹配时后写的覆盖先写的。例如：悬停在已访问链接上时，`:visited` 和 `:hover` 同时成立，若 `:visited` 写在后面就会盖掉 `:hover` 的效果。

> [!tip] 技巧
> 开发者工具中点击样式面板的 **`:hov`**（Toggle Element State），勾选伪类可强制元素进入该状态，方便调试。

> [!warning] 注意
> 出于隐私考虑，`:visited` 基本只允许修改颜色相关属性。

### 2.5.2 :hover 的通用性

`:hover` 和 `:active` 其他元素也能用：

```css
button:hover {
  background-color: lightblue;
}

.card:hover {
  box-shadow: 0 4px 8px rgba(0,0,0,0.2);
}
```

但要注意：只写 `:hover` 会选中**所有元素**，鼠标在页面里时 `body` 也处于 hover 状态。通常在前面加元素名或类名缩小范围。

## 2.6 伪元素选择器

**伪元素选择器**用**两个冒号** `::` 表示，用于创建虚拟元素。

### 2.6.1 ::before 与 ::after

`::before` 和 `::after` 在元素内容的前后插入虚拟子元素：

- `::before`：第一个子元素
- `::after`：最后一个子元素
- **必须设置 `content` 属性**（哪怕是空字符串 `""`）

```html
<style>
  /* 在 strong 内容前插入一个子元素，内容为 # */
  strong::before {
    content: "#";
    color: red;  /* 样式只影响伪元素，不影响 strong 本身 */
  }

  /* 在 strong 内容后插入一个子元素 */
  strong::after {
    content: "#";
    color: red;
  }
</style>

<p>今天的话题是<strong>CSS伪元素</strong>，快来讨论吧。</p>
<!-- 渲染效果：今天的话题是#CSS伪元素#，快来讨论吧。 -->
```

在开发者工具中可以看到 `strong` 内部多了 `::before` 和 `::after` 两个伪元素。

**实用示例**：给外部链接加图标

```css
/* 给所有 target="_blank" 的链接后面加"↗" */
a[target="_blank"]::after {
  content: "↗";
  font-size: 0.8em;
  margin-left: 0.2em;
}
```

> [!warning] 注意
> - 伪元素默认是行内元素
> - `content` 必须写，否则伪元素不显示
> - 伪元素中的内容不能被鼠标选中，不要放重要文本

## 2.7 组合选择器

### 2.7.1 交集选择器

**交集选择器**取多个选择器的交集，**直接连写，中间不要空格**：

```css
/* 既是 p，又有 abc 类 */
p.abc {
  font-size: 2em;
}

/* 既是 p，又有 abc 类，还有 title="段落" */
p.abc[title="段落"] {
  color: red;
}

/* 同时有 abc 和 df 两个类 */
.abc.df {
  background-color: gold;
}
```

```html
<p class="abc df" title="段落">所有条件都满足</p>
<p class="abc">只有 abc 类，不满足第二条规则</p>
```

### 2.7.2 并集选择器

**并集选择器**用**逗号**分隔，合并相同样式，避免重复代码：

```css
/* h1、strong、.abc 都应用这个样式 */
h1,
strong,
.abc {
  color: red;
}
```

为了易读，逗号后可以加空格或换行。

### 2.7.3 后代选择器

**后代选择器**用**空格**隔开，选择第一个选择器的后代元素中匹配第二个选择器的元素：

```css
/* main 里的所有 p */
main p {
  color: red;
}

/* main 里的 div 里的 p */
main div p {
  color: blue;
}

/* main 里的 .red 里的 p */
main .red p {
  color: green;
}
```

```html
<main>
  <p>p1（main 的子元素，也是后代）</p>
  <div class="red">
    <p>p2（main 的后代，不是子元素）</p>
  </div>
</main>
<p>p3（不在 main 里，不会被选中）</p>
```

**子元素也是后代元素**，所以 `main p` 能选中 `p1`。

### 2.7.4 子元素选择器

**子元素选择器**用 `>` 隔开，**只能选中子元素**（不包括孙元素等深层后代）：

```css
/* 只选 main 的子元素 p */
main > p {
  color: blue;
}
```

```html
<main>
  <p>p1（子元素，能被选中）</p>
  <div>
    <p>p2（孙元素，不能被选中）</p>
  </div>
</main>
```

子元素选择器用得比较少，一般用后代选择器即可。

### 2.7.5 兄弟选择器

**相邻兄弟选择器** `A + B`：选中 A **后面紧邻**的那一个兄弟 B

**通用兄弟选择器** `A ~ B`：选中 A **后面所有**的兄弟 B

```css
/* 紧跟在"百度"后面的那一个 a */
a[href*="baidu"] + a {
  background-color: red;
}

/* 在"百度"后面的所有 a */
a[href*="baidu"] ~ a {
  color: green;
}
```

```html
<div>
  <a href="https://www.360.com">360（在前面，选不中）</a>
  <a href="https://www.baidu.com">百度</a>
  <a href="https://www.example.com">示例网站（相邻兄弟：红底）</a>
  <a href="https://www.qq.com">腾讯（通用兄弟：绿色）</a>
</div>
```

> [!warning] 注意
> 兄弟选择器**只能选后面的兄弟，选不中前面的**，这和浏览器渲染原理有关。

**实用示例**：列表项之间加分隔线，但第一个不加：

```css
/* 除第一个 li 外，每个 li 前面都有一个 li 兄弟 */
.menu li + li {
  border-top: 1px solid #ccc;
}
```

## 2.8 选择器优先级对比

常用选择器优先级从高到低：

| 选择器 | 优先级 | 示例 |
|---|---|---|
| 内联样式 | 最高 | `<p style="color: red;">` |
| ID 选择器 | 高 | `#id` |
| 类选择器、属性选择器、伪类 | 中 | `.class`、`[attr]`、`:hover` |
| 元素选择器、伪元素 | 低 | `p`、`::before` |
| 通配符选择器 | 最低 | `*` |

组合选择器的优先级是各部分相加：

- `p.abc`（元素 + 类）> `.abc`（单个类）
- `#id .class`（ID + 类）> `.class`（单个类）
- 同优先级时，**后写的覆盖先写的**（源次序）

详细优先级计算规则见第 06 章《层叠与继承》。

## 本章小结

- **CSS 规则** = 选择器 + 声明块；声明格式 `属性名: 属性值;`，每条以分号结尾；注释 `/* */`
- **基础选择器**：元素（范围最广）、ID `#id`（唯一）、类 `.class`（最常用）、通配符 `*`（所有元素）、并集（逗号分隔）
- **书写位置**：外部样式表（最推荐，可复用可缓存）、内部样式表（`<style>`）、内联样式表（`style` 属性）
- **颜色**：预设值、`rgb()`、十六进制（可简写）；`color` 设文字色，`background-color` 设背景色
- **字体属性**：`font-size`（px、em 相对父元素）、`font-weight`（`normal`/`bold`）、`font-family`（多个回退，最后加 `sans-serif`）、`font-style`（`italic`/`normal`）
- **文本属性**：`letter-spacing`、`text-align`、`text-indent`（常用 `2em`）、`text-decoration`
- **行高**：`line-height` 推荐无单位数字；行高 = 高度可让单行文字垂直居中
- **属性选择器**：`[attr]`、`[attr="v"]`、`*=`（包含）、`^=`（开头）、`$=`（结尾）
- **伪类**：一个冒号，选状态；链接伪类按 **LVHA**（爱恨法则）顺序书写
- **伪元素**：两个冒号；`::before`/`::after` 必须写 `content`
- **组合选择器**：交集（直接连写）、并集（逗号）、后代（空格）、子元素（`>`）、相邻兄弟（`+`）、通用兄弟（`~`）

## 练习

1. 新建 `css/base.css`，设置所有段落字号 18px、行高 1.6、首行缩进 2 个字，并在两个 HTML 页面中引入它。
2. 页面 `body` 未设置字号，浏览器基准字号为 16px，`div` 设置 `font-size: 2em`，其中的 `p` 设置 `font-size: 1.5em`。`p` 的字号是多少？
3. 把一个 `<a>` 元素做成"宽 100px、高 36px、蓝底白字、无下划线、文字水平垂直居中"的按钮。
4. 想让一段话中的几个字倾斜，应该用 `<i>`、`<em>` 还是 `<span>` + CSS？为什么？
5. 写一条样式：给所有 `target="_blank"` 的链接后面自动加上"↗"。
6. 一个 `ul.menu` 中的 `li` 之间需要分隔线，但第一个 `li` 上方不要线。请只用兄弟选择器实现。
7. 写出选择器：选中 `nav` 的子元素 `ul` 中、同时具有 `item` 和 `active` 两个类的 `li`。

<details><summary>参考答案</summary>

**1.** `css/base.css`：
```css
p {
  font-size: 18px;
  line-height: 1.6;
  text-indent: 2em;
}
```
每个 HTML 页面的 `<head>` 中：
```html
<link rel="stylesheet" href="./css/base.css">
```

**2.** `div` = 16 × 2 = 32px；`p` 相对父元素 `div`：32 × 1.5 = 48px。

**3.**
```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <title>练习3</title>
  <style>
    .btn {
      display: block;        /* a 默认行内，需改成块级才能设宽高 */
      width: 100px;
      height: 36px;
      line-height: 36px;     /* 行高 = 高度：垂直居中 */
      text-align: center;    /* 水平居中 */
      background-color: blue;
      color: white;
      text-decoration: none; /* 去掉下划线 */
    }
  </style>
</head>
<body>
  <a class="btn" href="#">按钮</a>
</body>
</html>
```

**4.** 取决于语义：
- 如果这几个字是**技术术语、外文短语**等，用 `<i>`
- 如果是要**强调**，用 `<em>`
- 如果只是想要倾斜效果、**没有特殊含义**，用 `<span>` 包起来并设置 `font-style: italic`

**5.**
```css
a[target="_blank"]::after {
  content: "↗";
}
```

**6.**
```css
.menu li + li {
  border-top: 1px solid #ccc;
}
```

**7.**
```css
nav > ul li.item.active {
  /* 样式 */
}
```

</details>
