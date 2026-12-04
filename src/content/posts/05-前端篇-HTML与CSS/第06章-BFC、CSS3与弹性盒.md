---
title: "前端 HTML 与 CSS 篇 · 第 6 章：BFC、CSS3与弹性盒"
slug: web-htmlcss-06
published: 2026-10-29
updated: 2026-10-29
description: "块级格式化上下文（BFC）的规则与常见布局疑难，CSS3 的视觉效果、变形、过渡与动画，以及弹性盒与网格两套新布局方案。"
tags: ["前端 HTML 与 CSS 篇"]
category: 前端开发
draft: false
lang: zh_CN
---

上一章：[前端 HTML 与 CSS 篇第 5 章：多媒体、表单与补充知识](/posts/web-htmlcss-05/) · [课程目录](/posts/python-course/) · 下一章：[前端 JavaScript 篇第 1 章：入门、数据类型与变量](/posts/web-js-01/)

---

> 本章内容：块级格式化上下文（BFC）的规则与常见布局疑难，CSS3 的视觉效果、变形、过渡与动画，以及弹性盒与网格两套新布局方案。

## 6.1 块级格式化上下文（BFC）

### 6.1.1 BFC 是什么

回顾视觉格式化模型：定位规则分为**常规流**、**浮动**、**绝对定位**。常规流里的块盒独占一行、垂直排列、垂直外边距合并、无视浮动盒子。

**这些常规流块盒的排列规则，是由块级格式化上下文（Block Formatting Context，BFC）规定的，它也叫"区块格式化上下文"。**

BFC 是页面上的一块区域，块盒的排列规则**只在 BFC 区域内有效**；BFC 区域由某些特定的 HTML 元素在**其内部**创建。

### 6.1.2 创建 BFC 的方式

**1. 根元素 `<html>`**：每个网页都有 html 元素，它包含了网页中的所有元素。之前说"默认情况下所有元素都属于常规流"，原因就在这里——所有元素都处在根元素创建的 BFC 中。

**2. 浮动元素**（`float` 不为 `none`）。

**3. 绝对定位元素**（`position: absolute` 或 `fixed`）。

**4. `overflow` 不等于 `visible` 的块盒**：`overflow` 用来设置溢出处理，默认值 `visible` 表示溢出内容照常显示；只要不是 `visible`（如 `hidden`、`auto`、`scroll`），就会创建 BFC。

此外，行块盒、表格单元格、弹性项目、网格项目等也会创建 BFC，有些还没学到，后面会讲。

因此一个页面中往往存在**多个 BFC 区域**：html 创建的、某个浮动元素创建的、某个绝对定位元素创建的、某个 `overflow: hidden` 元素创建的……我们写的元素分别处在不同的 BFC 中。**不同的 BFC 区域在渲染时互不影响。**

```html
<!DOCTYPE html>
<html lang="zh-CN"><!-- 根元素：创建最外层的 BFC -->
<head>
  <meta charset="UTF-8">
  <title>创建 BFC 的元素</title>
  <style>
    .box { width: 200px; margin: 10px; padding: 10px; border: 2px solid #333; }
    .a { float: left; }                                 /* 浮动元素：内部创建 BFC */
    .b { position: absolute; right: 10px; top: 10px; }  /* 绝对定位元素：内部创建 BFC */
    .c { overflow: hidden; }                            /* overflow 非 visible：内部创建 BFC */
  </style>
</head>
<body>
  <div class="box a">float: left</div>
  <div class="box b">position: absolute</div>
  <div class="box c">overflow: hidden</div>
</body>
</html>
```

> [!note] 补充
> 还有一个专门用来创建 BFC 的值 `display: flow-root`。它没有浮动、定位、裁剪溢出等副作用，现代浏览器均已支持。

## 6.2 BFC 的三条规则

### 6.2.1 规则一：不与子元素合并外边距

**创建 BFC 的元素，不会和它的子元素进行外边距合并。**

写一个 `div.parent` 包含 `div.child`，都设置上外边距，此时两者的上外边距合并了——因为页面上只有 html 创建的一个 BFC，所有元素都在其中。

给 parent 加上 `overflow: hidden`（浮动、绝对定位也可以，只要能创建 BFC），外边距就不再合并。也可以这样理解：parent 处于 html 的 BFC 中，而 child 处于 parent 的 BFC 中，**处于不同 BFC 的元素不会进行外边距合并**。

### 6.2.2 规则二：边框盒避开浮动

**创建 BFC 的元素，排列时它的边框盒会避开浮动元素。**

在 parent 前面加一个浮动元素，parent 会避开它。注意，不是整个盒子避开，而是**边框盒**避开——parent 的 margin 仍然与浮动盒子重叠。如果 parent 没有创建 BFC，按常规流规则它会无视浮动元素，被浮动盒子盖住。

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <title>BFC 规则一、二</title>
  <style>
    .fl {
      float: left;
      width: 200px;
      height: 200px;
      margin: 10px;
      background: green;
    }
    .parent {
      margin-top: 30px;
      background: lightblue;
      overflow: hidden;   /* 创建 BFC：①不与 child 合并外边距 ②边框盒避开左侧浮动元素 */
    }
    .child {
      height: 100px;
      margin-top: 50px;   /* 留在 parent 内部，不会"穿透"出去与 parent 合并 */
      background: pink;
    }
  </style>
</head>
<body>
  <div class="fl"></div>
  <div class="parent">
    <div class="child">去掉 parent 的 overflow: hidden 再对比效果</div>
  </div>
</body>
</html>
```

> [!tip] 技巧
> 利用规则二，"左侧浮动定宽 + 右侧创建 BFC"就能做出右侧自动占满剩余宽度的两栏布局，右侧文字也不会再环绕浮动元素。如今这类布局更常用弹性盒实现。

### 6.2.3 规则三：自动高度计算浮动元素

**创建 BFC 的元素，它的自动高度会计算内部的浮动元素。**

写一个 `div.box`，里面放 4 个浮动的 `div.fl`，给 box 一个黄色背景、不设宽高。结果黄色背景不见了，检查发现 box 高度为 0——**高度坍塌**。原因是普通块盒计算自动高度时**不考虑浮动元素**，内部相当于没有元素，自动高度就成了 0。

传统的解决方法是**清除浮动**：写一个 `clearfix` 类，用伪元素 `::after` 加上 `content`、`display: block`、`clear: both`，谁高度坍塌就给谁加这个类。

学了 BFC 后有了新做法：直接给 box 加 `overflow: hidden`，它内部就产生了一个 BFC，自动高度也就会计算浮动元素了，比清除浮动更简单。改用浮动或绝对定位创建 BFC 同样不会坍塌。

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <title>BFC 规则三：高度坍塌</title>
  <style>
    .box { margin-bottom: 20px; background: yellow; }   /* 不设宽高 */
    .fl { float: left; width: 100px; height: 100px; margin: 10px; background: green; }

    /* 方法一：清除浮动 */
    .clearfix::after {
      content: "";
      display: block;
      clear: both;
    }

    /* 方法二：创建 BFC，自动高度会计算浮动元素 */
    .bfc { overflow: hidden; }
  </style>
</head>
<body>
  <div class="box"><div class="fl"></div><div class="fl"></div><div class="fl"></div><div class="fl"></div></div>
  <div style="clear: both;"></div><!-- box 高度坍塌为 0，这里清除一下避免影响后面的演示 -->
  <div class="box clearfix"><div class="fl"></div><div class="fl"></div><div class="fl"></div><div class="fl"></div></div>
  <div class="box bfc"><div class="fl"></div><div class="fl"></div><div class="fl"></div><div class="fl"></div></div>
</body>
</html>
```

BFC 主要就是这三条规则：**①不与子元素合并外边距；②边框盒避开浮动；③自动高度计算浮动元素。**

**选择建议：**
- 仅仅为了创建 BFC，一般用 `overflow: hidden`；`auto`、`scroll` 也能创建 BFC，但可能出现滚动条；
- 如果元素中有内容**需要溢出显示**（如下拉菜单），就不能用 `overflow` 了，最好还是用原始的清除浮动。清除浮动本身就是为解决高度坍塌而生的，BFC 只是恰好具备这个特性。

> [!warning] 注意
> 两个**兄弟**元素的外边距合并不能靠给其中一个元素加 BFC 解决——它们仍在同一个父 BFC 中。需要把其中一个包进新的 BFC 容器里，或者只给一个元素设置外边距。

## 6.3 常见布局疑难

### 6.3.1 基线对齐与 vertical-align

**先看一个现象**：一行里有三个行盒（span），把中间的 a 改成行块盒，设置高度 100px，再用 `line-height: 100px` 让文字垂直居中——结果两边的 span 也跟着往下掉了。为什么会影响旁边的元素？

**原因是基线对齐。** 字体制作时需要设置五根参考线（类似学英文字母用的四线格写字本），其中一根叫**基线**（baseline）。在网页中，**处于同一行的行盒，基线默认是对齐的**，所以中间元素的文字位置变化时，两边的行盒也跟着变化。基线的具体位置由字体设计者决定，不同字体并不相同，也不一定在文字的下边缘。

**行块盒和可替换元素的基线**：它们也有参考线，其基线位置就是**下外边距边缘**。给一张图片加边框（无外边距时边框就是下外边距边缘），能看到它的下边缘与同行文字的基线对齐；再给图片加 `margin: 50px`，能看到对齐基线的是下外边距边缘。

**修改垂直对齐方式用 `vertical-align`：**
- 默认值 `baseline`：基线对齐（图片的基线就是下外边距边缘）；
- 其他预设值（`top`、`middle`、`bottom`、`text-top`、`text-bottom` 等）都和字体的参考线有关，可以逐个试试看；文字行盒也可以设置，即改变自己用哪根参考线对齐；
- 还可以设置**像素值**，表示相对于基线的上下偏移距离。

### 6.3.2 图片底部白边

给 img 外面套一个 div，都加上边框。div 没有设置高度，按理应由图片撑开、与图片等高，但实际图片下方多出一条白边。

**原因**：块盒内部如果出现了行盒，块盒内会产生一根**参考线**，它的位置参考的是**该块盒字体的基线**，里面行盒的基线要对齐这根参考线。块盒里虽然没写文字，但字体和字号是可以继承的，它一定有自己的字体和大小（在图片旁边写几个字就能看清楚）。图片的下边缘要对齐这根基线，下面就必须留出一点空白。

**解决办法有两条：**
1. 把外面块盒的**字体大小改为 0**：块盒里不显示文字，参考线也就没了；
2. 把图片**改成块盒**（`display: block`）：块盒没有参考线，也就不存在基线对齐了（图片会独占一行）。

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <title>基线对齐与图片底部白边</title>
  <style>
    /* 现象：行块盒设置 line-height 后，同一行的行盒跟着移动（基线对齐） */
    a { display: inline-block; height: 100px; line-height: 100px; background: red; }

    .box, .box img { border: 1px solid red; }
    .box img { width: 200px; }
    .fix1 { font-size: 0; }        /* 方法1：块盒字号为 0，参考线消失 */
    .fix2 img { display: block; }  /* 方法2：图片变块盒，不再对齐基线 */
  </style>
</head>
<body>
  <p><span>span1</span><a href="#">行块盒</a><span>span2</span></p>

  <div class="box"><img src="https://picsum.photos/200/120" alt=""></div>       <!-- 底部有白边 -->
  <div class="box fix1"><img src="https://picsum.photos/200/120" alt=""></div>  <!-- 无白边 -->
  <div class="box fix2"><img src="https://picsum.photos/200/120" alt=""></div>  <!-- 无白边 -->
</body>
</html>
```

> [!tip] 技巧
> 把图片的 `vertical-align` 改为 `top`、`middle` 或 `bottom`，图片不再按基线对齐，同样能消除白边，而且不影响父元素中的文字。很多 CSS 重置样式里都会写 `img { vertical-align: middle; }` 或 `display: block`。

### 6.3.3 浏览器兼容问题与厂商前缀

**由来**：HTML 和 CSS 的标准由 **W3C** 组织制定。早期 W3C 标准制定速度很慢，而浏览器市场竞争激烈，各大浏览器需要不停推出新功能、新样式来抢占市场，于是自己开发了一些不在 W3C 标准里的内容。你出一个样式叫 ABC，我觉得不错就抄过来改名叫 ABCD……结果有些属性只在这个浏览器支持，有些只在那个浏览器支持，市场很混乱，开发人员要考虑不同浏览器的兼容性，非常头疼。

后来 W3C 的标准制定速度跟上了，各大浏览器也不再自己搞新内容，而是去支持标准，但仍有一些历史遗留问题。

**厂商前缀**（vendor prefix）就是这种历史遗留的产物。比如 `box-sizing`，一些旧版 Chrome 可能要求写成 `-webkit-box-sizing`。原因是 Chrome 发布这个属性时，标准还没出来或还在讨论中，浏览器又想提前支持，于是加上厂商前缀提前发布，**用前缀来区分标准属性和浏览器特有属性**。

浏览器提前支持的属性，不一定都会成为标准：有的始终只有某个浏览器支持；有的最终成了标准，比如 `box-sizing` 现在已经是标准属性，直接用就行。

**常见厂商前缀：**

| 前缀 | 浏览器 |
|---|---|
| `-webkit-` | Google Chrome、Safari、新版 Opera 等 |
| `-moz-` | Firefox（Mozilla 的开源项目） |
| `-o-` | 旧版 Opera |
| `-ms-` | IE |

讲字体图标时其实已经见过带厂商前缀的用法：

```css
.iconfont {
  /* 让字体显示更平滑清晰，非标准属性，只在对应浏览器中有效 */
  -webkit-font-smoothing: antialiased;  /* WebKit 内核浏览器 */
  -moz-osx-font-smoothing: grayscale;   /* 仅 macOS 系统上的 Firefox（osx 指 macOS） */
}

.box {
  -webkit-box-sizing: border-box;       /* 兼容旧版 Chrome */
  box-sizing: border-box;               /* 标准写法放在最后 */
}
```

可以看到，同一种效果，不同厂商的属性名甚至属性值都不一样。书写时一般**带前缀的写在前面，标准写法写在最后**，这样支持标准属性的浏览器最终会采用标准写法。

> [!note] 补充
> 另一类常见兼容问题是各浏览器默认样式不一致，可用 reset.css（清零默认样式）或 normalize.css（统一差异、保留有用默认样式）处理。

### 6.3.4 兼容性查询：Autoprefixer 与 Can I use

兼容性问题其实不用我们手动操心，VSCode 插件 **Autoprefixer**（自动前缀）可以帮我们处理。

**1. 查看属性文档与兼容性**

在 VSCode 中把鼠标悬停在 CSS 属性上，会显示属性说明和一个 **MDN 引用链接**，点开可以看到该属性在各浏览器中的兼容性。例如 `border-radius`、`box-sizing`、`transition` 虽然是 CSS3 属性，但标准出来很久了，各浏览器很早的版本就已支持，兼容问题较少；而 `writing-mode`（设置文本排列方向）大约 2015~2017 年以后的浏览器版本才支持。

如果觉得悬停提示影响写代码，可以在设置中搜索 Extensions → CSS，取消 Hover 下的 Documentation（属性说明）和 References（MDN 引用）两个勾选。

**2. 使用 Autoprefixer**

1. 安装 Autoprefixer 插件；
2. 注意：插件**只能识别 `.css` 文件**中的样式，HTML 里的样式识别不了；
3. 在 CSS 文件中按 `F1`（笔记本可能需要 `Fn + F1`）打开命令面板，搜索 `Autoprefixer`（一般输入 auto 即可），回车执行；
4. 插件会自动给文件中**可能有兼容问题的属性**加上厂商前缀。

```css
/* 执行前 */
.box {
  border-radius: 5px;
  box-sizing: border-box;
  transition: 1s;
  writing-mode: vertical-rl;
}

/* 执行 Autoprefixer 后（示意）：只有 writing-mode 被加上了前缀 */
.box {
  border-radius: 5px;
  box-sizing: border-box;
  transition: 1s;
  -webkit-writing-mode: vertical-rl;
      -ms-writing-mode: tb-rl;
          writing-mode: vertical-rl;
}
```

为什么只加了两个前缀？查看插件主页（GitHub）文档可知：它基于开源项目 **Autoprefixer** 解析 CSS，并使用 **Can I use** 中的数据给 CSS 规则添加厂商前缀。该项目被谷歌推荐，并被 Twitter、阿里巴巴等使用，可以放心使用。加哪些前缀是根据 Can I use 的兼容信息综合考虑的结果。

**Can I use**（caniuse.com）是一个专门提供各种 Web 技术在不同浏览器中兼容信息的网站。搜索 `writing-mode`，就能看到该属性及其各个属性值在不同浏览器中的支持情况，建议收藏，以后可以自己查询。

**3. 其他说明**
- 加了前缀后同一个属性写了多次，浏览器渲染时**能识别哪个就用哪个，不支持的直接忽略**，不用担心冲突；
- 不需要每写一条规则就执行一次，正常写，文件写完后执行一次即可全部加上；
- 也可以保存时自动加前缀：设置中找到 Extensions → Autoprefixer，勾选 `formatOnSave`。

> [!note] 补充
> 在代码中还可以用 `@supports` **特性查询**，浏览器支持某特性时才应用对应样式，例如 `@supports (display: grid) { ... }`。工程化项目中 Autoprefixer 通常作为 PostCSS 插件，根据 browserslist 配置的目标浏览器自动添加前缀。

### 6.3.5 writing-mode

`writing-mode` 用来设置**文本排列方向**：

| 取值 | 含义 |
|---|---|
| `horizontal-tb`（默认） | horizontal 水平，tb 即 top-bottom：文字水平书写，**行从上到下**排列 |
| `vertical-lr` | vertical 垂直，lr 即 left-right：文字垂直书写，**行从左到右**排列 |
| `vertical-rl` | 文字垂直书写，**行从右到左**排列（古文就是这样排的） |

**问题一：块盒不再水平撑满了？**

给竖排的 div 加背景色，会发现它的宽度适应内容。div 是块盒，块盒不是水平撑满吗？原因是排列方向改变后，它的"水平方向"变成了垂直方向。检查 body 会发现 body 的高度和 div 一样，说明 div 其实撑满了 body——我们看到的水平方向，现在是它的垂直方向，默认适应内容。要让它水平撑满，给 div 设置 `width: 100%` 即可。

**问题二：`text-align` 的默认值为什么是 `start`？**

印象里文字默认左对齐，但 `text-align` 的默认值其实是 `start`。想一想：文字从上到下书写时，说"左对齐"并不合适，上面是开始、下面是结束，用 `start`/`end` 更合理；水平书写时，左边就是 start，右边就是 end。

**问题三：p 元素的外边距变成了左右？**

p 元素默认有上下外边距。竖排后，外边距变成了左右。查看浏览器默认样式会发现它写的是 `margin-block-start` 和 `margin-block-end`：在 `vertical-rl` 中，右边就是 start，左边就是 end。

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <title>writing-mode</title>
  <style>
    div {
      writing-mode: vertical-rl;   /* 文字竖排，行从右到左 */
      width: 100%;                 /* 竖排后需要手动撑满水平方向 */
      height: 240px;
      background: #f8f1e0;
      text-align: start;           /* 默认值：竖排时 start 在上方 */
    }
    p {
      /* 浏览器默认样式用的就是逻辑属性，竖排时 start 在右、end 在左 */
      margin-block-start: 1em;
      margin-block-end: 1em;
    }
  </style>
</head>
<body>
  <div>
    <p>床前明月光，疑是地上霜。</p>
    <p>举头望明月，低头思故乡。</p>
  </div>
</body>
</html>
```

> [!note] 补充
> `margin-block-*`、`padding-inline-*`、`inline-size` 等**逻辑属性**基于书写方向而非物理方向设计。竖排时还可用 `text-orientation: upright` 让英文字母和数字直立显示。

## 6.4 CSS3 视觉效果

前面学的大部分样式属于 CSS2。CSS3 新增内容很多，这里重点讲**视觉**这一类：对元素做视觉效果上的变化，**不会影响盒子的布局**。主要有四种：

| 效果 | 属性 | 说明 |
|---|---|---|
| 圆角 | `border-radius` | 设为 `50%` 变成圆形；也可分别设置水平和垂直方向的圆角半径 |
| 背景渐变 | `linear-gradient()` | 各个方向都可以渐变，颜色可写多个，也可以带角度 |
| 盒子阴影 | `box-shadow` | 用得最多的场景：鼠标悬停时给元素加一圈阴影 |
| 文字阴影 | `text-shadow` | 可给多个方向设置阴影，实现文字描边效果 |

**这些代码都不要死记。** 学它们不是为了考试，看看效果，用到时再查，用得多的属性自然就记住了。

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <title>CSS3 视觉效果</title>
  <style>
    .item {
      display: inline-block;
      width: 150px;
      height: 100px;
      margin: 20px;
      line-height: 100px;
      text-align: center;
      color: #fff;
      background: #1e78ff;
      vertical-align: top;
    }
    .radius  { border-radius: 20px; }               /* 圆角 */
    .circle  { width: 100px; border-radius: 50%; }  /* 宽高相等 + 50% = 圆形 */
    .ellipse { border-radius: 40px / 20px; }        /* 水平半径 / 垂直半径 */
    .linear  { background: linear-gradient(45deg, #ff7e5f, #feb47b, #86a8e7); } /* 带角度、多颜色渐变 */
    .shadow  { transition: box-shadow .3s; }
    .shadow:hover { box-shadow: 0 0 15px rgba(0, 0, 0, .5); }  /* 悬停时加阴影 */
    h1 {
      color: #fff;
      /* 多个方向的文字阴影，形成描边效果 */
      text-shadow: 1px 1px 0 #000, -1px -1px 0 #000, 1px -1px 0 #000, -1px 1px 0 #000;
    }
  </style>
</head>
<body>
  <h1>文字描边</h1>
  <div class="item radius">圆角</div>
  <div class="item circle">圆形</div>
  <div class="item ellipse">椭圆角</div>
  <div class="item linear">渐变</div>
  <div class="item shadow">悬停阴影</div>
</body>
</html>
```

> [!note] 补充
> `box-shadow` 完整写法为 `水平偏移 垂直偏移 模糊半径 扩展半径 颜色 [inset]`，`inset` 表示内阴影；渐变本质上是浏览器生成的图片，要写在 `background-image`（或 `background`）中。

## 6.5 变形 transform

变形同样只是视觉效果的变化，不会影响盒子布局；更重要的是，它**不会导致浏览器重排和重绘**，效率极高。

### 6.5.1 重排、重绘与合成

浏览器渲染过程包括 **布局 → 绘制 → 合成** 几个阶段。

- **重排**（reflow，重新布局）：页面布局变化时，浏览器重新计算元素的位置、大小以及它们在文档流中的关系。添加/删除元素、修改元素大小和位置、改变字体、调整窗口大小等都会触发。重排很耗时——一个元素变高了，后面所有元素的位置都要重新计算；
- **重绘**（repaint）：元素位置和大小确定后，浏览器把元素的视觉部分绘制到多个图层上。改变颜色、背景、阴影等外观样式会触发重绘。重绘比重排耗时少，但频繁重绘仍会导致性能问题；
- **合成**（composite）：浏览器把绘制好的多个图层，按正确的顺序和透明度叠加成最终图像显示到屏幕上。

**`transform` 只在合成阶段进行**，不涉及布局和绘制，浏览器会使用 **GPU**（专门处理图形渲染）处理对应图层的变化，所以变形非常高效。

### 6.5.2 四种变形

**1. 平移 `translate`**：让盒子在原来的位置上产生位移，类似相对定位。平移后会与其他元素重叠，说明它**不影响布局**、不影响其他盒子位置；本质上它仍在原来的位置。

**2. 缩放 `scale`**：`scale(0.5)` 缩小一半，`scale(2, 1.2)` 水平 2 倍、垂直 1.2 倍。

**3. 旋转 `rotate`**：默认旋转轴垂直于屏幕，即 Z 轴，`rotate(180deg)` 与 `rotateZ(180deg)` 效果一样；`rotateY()` 以 Y 轴（垂直方向）为轴，产生水平翻转；`rotateX()` 产生垂直翻转。

**4. 倾斜 `skew`**：把元素压成平行四边形，默认水平倾斜，`skewY()` 垂直倾斜，也可以两个方向都倾斜。

> [!tip] 技巧
> 回想之前做的注册页面：输入框聚焦时，提示文字变小、往上移动。当时是修改绝对定位的位置和字号，这会导致重排和重绘，效率很低。正确做法是用 `translate` 平移位置、用 `scale` 缩放大小，可以尝试用变形把这个页面优化一下。

### 6.5.3 变形原点与多种变形的顺序

**变形原点 `transform-origin`**：默认以元素**中心**为基准变形。改成 `top` 原点就跑到上边中间，再加上 `right`（`top right`）就到了右上角，之后的旋转、缩放都基于这个点。

**多种变形一起用时，旋转会让坐标系也跟着旋转**，从而影响后续变形效果，所以要注意书写顺序（先旋转还是先平移，结果不同）。

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <title>transform 变形</title>
  <style>
    .item {
      display: inline-block;
      width: 100px;
      height: 100px;
      margin: 40px;
      line-height: 100px;
      text-align: center;
      color: #fff;
      background: #1e78ff;
      outline: 1px dashed #999;            /* 辅助观察 */
    }
    .translate { transform: translate(30px, 20px); }  /* 平移：与旁边元素重叠，不影响布局 */
    .scale     { transform: scale(0.5); }             /* 缩小为 0.5 倍 */
    .rotate    { transform: rotate(45deg); }          /* 绕 Z 轴旋转，等同 rotateZ(45deg) */
    .rotateY   { transform: rotateY(180deg); }        /* 绕 Y 轴：水平翻转 */
    .rotateX   { transform: rotateX(180deg); }        /* 绕 X 轴：垂直翻转 */
    .skew      { transform: skew(20deg); }            /* 水平倾斜 */
    .origin    { transform-origin: top right; transform: rotate(30deg) scale(.8); } /* 以右上角为原点 */
    /* 顺序不同结果不同：先旋转会让坐标系旋转，之后的平移沿旋转后的方向进行 */
    .order1    { transform: translateX(80px) rotate(45deg); }
    .order2    { transform: rotate(45deg) translateX(80px); }
  </style>
</head>
<body>
  <div class="item translate">平移</div>
  <div class="item scale">缩放</div>
  <div class="item rotate">旋转</div>
  <div class="item rotateY">rotateY</div>
  <div class="item rotateX">rotateX</div>
  <div class="item skew">倾斜</div>
  <div class="item origin">原点</div>
  <div class="item order1">先移后转</div>
  <div class="item order2">先转后移</div>
</body>
</html>
```

> [!warning] 注意
> 行盒（如 span）不能变形，需要先改为块盒或行块盒。要让 `rotateX/Y` 有近大远小的立体效果，可以在父元素上设置 `perspective`（透视距离）。

## 6.6 过渡 transition

过渡和动画可以让 CSS 属性的变化更加流畅。过渡的用法很简单，一行代码：`transition: all 1s;`——从一种状态**过渡**到另一种状态，中间用 1 秒时间（`s` 即 second，也可以用毫秒 `ms`）。去掉这行代码，属性会直接变化，比较生硬。

- `all` 可写可不写，都表示该元素的**所有属性**应用过渡；也可以只针对某个属性，如宽度、高度、位置、颜色等；
- 时长改成 `2s`，过渡变慢；鼠标移开后，同样会用 2 秒变回去；
- 后面可以加**过渡函数**（时间函数），如 `ease-in-out`：开始缓慢、中间快速、结束缓慢；
- 最后还可以加**过渡延迟**：如延迟 1 秒，鼠标移入 1 秒后才开始过渡，移出时也等 1 秒才开始。

**时间函数**本质是一条**贝塞尔曲线**。在浏览器开发者工具中点击时间函数旁边的图标，就能看到曲线并切换：

- `ease`（默认）：开始有点慢，中间加快，最后缓慢；
- `linear`：一条直线，线性匀速，从头到尾没有波动；
- `ease-in-out`：开始很慢，中间很快，最后也很慢；
- 也可以拖动控制手柄自定义，例如开始和结束时往反方向"弹"一下，下方会显示对应的 `cubic-bezier(...)` 函数。不需要记，要用时到这里调即可，一般用默认值就足够了。

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <title>transition 过渡</title>
  <style>
    div {
      width: 100px;
      height: 100px;
      margin: 50px 100px;
      background: #1e78ff;
      /* 属性(可省略，默认 all) 时长 时间函数 延迟 */
      transition: all 1s ease;
    }
    div:hover {
      transform: scale(2, 1.2);   /* 水平放大 2 倍，垂直 1.2 倍 */
      background: #e74c3c;        /* 颜色也一起过渡 */
    }
    .delay { transition: 2s ease-in-out 1s; }                      /* 2 秒、慢快慢、延迟 1 秒 */
    .bounce { transition: 1s cubic-bezier(.68, -0.55, .27, 1.55); } /* 两端回弹 */
  </style>
</head>
<body>
  <div>ease</div>
  <div class="delay">延迟 1s</div>
  <div class="bounce">回弹</div>
</body>
</html>
```

> [!note] 补充
> `transition` 是速写属性，对应 `transition-property`、`transition-duration`（默认 0，必须设置）、`transition-timing-function`、`transition-delay` 四个子属性。

## 6.7 动画 animation

动画的本质是**定义一组关键帧，给每个关键帧设置不同的样式**：

1. 用关键字 `@keyframes` 加动画名定义动画：开始的样式（`0%`/`from`）、结束的样式（`100%`/`to`），中间可以加任意关键帧，如 1%、10%、50%、88%，想加几个都行；
2. 给元素添加 `animation` 属性使用这个动画，用法和过渡有点像。

**加载条示例**：看似复杂，其实只看一个长条——就是一个长条在变长变短、一直循环，一开始缩短并设一个颜色，最后拉长再换个颜色。之所以有波浪效果，是因为给每个长条设置了不同的**延迟时间**，每个多延迟 0.1 秒；去掉延迟就只是整体长短变化。

- `alternate`：**交替反向**。动画从开始过渡到结尾后，再从结尾过渡回开始；去掉后，从短变长之后会直接跳回短的状态；
- `infinite`：**无限重复**。不加则只执行一遍；也可以写数值指定执行次数，或只执行一次当过渡使用——有些效果过渡做不到，就可以用动画；
- 可以继续修改动画，比如加上旋转 `rotate`；在 `50%` 处把背景色改为红色，过渡过程中就会先变红再变成结束色。

**动画就是定义过渡过程中的样式。**

**王者荣耀官网按钮光效**：按钮上的光效就是一个元素动画。检查元素发现里面有个 span，尺寸 300×50，半透明背景，旋转了 45 度，用 `filter: blur(32px)`（`filter` 可以给元素应用模糊、颜色偏移等图形效果，类似滤镜）模糊处理——去掉模糊就能看到它是个白色矩形。它应用了一个时长 1.6 秒、`linear`、`infinite` 的动画，动画只是改了位置：开始在左上角，结束在右下角。

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <title>animation 动画</title>
  <style>
    /* ===== 1. 加载条 ===== */
    @keyframes stretch {
      0%   { transform: scaleY(.3); background: #1e78ff; }   /* 开始：缩短 */
      50%  { background: red; }                               /* 中间关键帧：变红 */
      100% { transform: scaleY(1); background: #2ecc71; }    /* 结束：拉长 */
    }
    .loading { display: flex; gap: 6px; height: 60px; margin: 30px; }
    .loading span {
      width: 8px;
      height: 60px;
      /* 名称 时长 时间函数 无限重复 交替反向 */
      animation: stretch .6s ease-in-out infinite alternate;
    }
    /* 每个长条多延迟 0.1 秒，形成波浪效果 */
    .loading span:nth-child(2) { animation-delay: .1s; }
    .loading span:nth-child(3) { animation-delay: .2s; }
    .loading span:nth-child(4) { animation-delay: .3s; }
    .loading span:nth-child(5) { animation-delay: .4s; }

    /* ===== 2. 按钮光效（仿王者荣耀官网） ===== */
    .btn {
      position: relative;
      width: 200px;
      height: 60px;
      margin: 30px;
      overflow: hidden;              /* 隐藏移出按钮的光 */
      line-height: 60px;
      text-align: center;
      color: #fff;
      background: #b8862b;
    }
    .btn span {
      position: absolute;
      width: 300px;
      height: 50px;
      background: rgba(255, 255, 255, .5);  /* 半透明白色矩形 */
      transform: rotate(45deg);
      filter: blur(32px);                   /* 模糊半径 32px，变成柔和的光 */
      animation: shine 1.6s linear infinite;
    }
    @keyframes shine {
      from { left: -300px; top: -100px; }   /* 开始在左上角 */
      to   { left: 200px;  top: 100px; }    /* 结束在右下角 */
    }
  </style>
</head>
<body>
  <div class="loading"><span></span><span></span><span></span><span></span><span></span></div>
  <div class="btn">下载游戏<span></span></div>
</body>
</html>
```

> [!warning] 注意
> 过渡和动画都是样式从一种状态变化到另一种状态，**只能影响数值类属性**，如变形、位置、颜色（本质也是数字）、宽高、字号等。像 `display` 从 `none` 变成 `block` 就无法过渡。

> [!note] 补充
> `animation` 是速写属性，常用子属性有 `animation-name`、`animation-duration`、`animation-timing-function`、`animation-delay`、`animation-iteration-count`（次数）、`animation-direction`（方向）、`animation-fill-mode`（`forwards` 停在最后一帧）、`animation-play-state`（`paused` 暂停）。

## 6.8 实战：风油精展示卡片

学会过渡后，来做文档中的一个悬停效果。看着复杂，先**拆分**：里面有三个元素——风油精图片、背后的一个圆、一段文字，只要控制这三个元素动起来即可。

### 6.8.1 结构、样式与居中

1. `div.box` 作为容器，变化的元素都写在里面。几个元素一开始是叠在一起的，所以**先写在后面的元素、再写在前面的元素**，否则还要设置 `z-index`：依次是背景圆 `.bg`、文字 `.text`（"清凉止痒，驱风止痛"）、图片 `img`；
2. box：宽 300px、高 160px、圆角 20px、背景色 `#007271`；圆 `.bg`：宽高 80px、背景色 `#8fbf8f`；图片只设高度，为容器高度的 80%；文字：字号 20px、宽度 30%（宽度不够文字才会换行）、居中、白色；
3. **居中**：所有子元素绝对定位。以前在绝对定位中居中，必须固定宽高、`top/bottom/left/right` 都设为 0，再用 `margin: auto` 吃掉四周空间。学了变形就简单了：
   - `top: 50%; left: 50%;` 让元素**左上角**在容器中居中；
   - 再 `transform: translate(-50%, -50%);` 向左移动自身宽度的 50%、向上移动自身高度的 50%；
   - 注意：**平移的百分比相对的是元素本身**，即便元素没有固定宽高也有效。

> [!tip] 标准居中方式
> `top: 50%; left: 50%;` + `translate(-50%, -50%)` 这三行代码，就是以后**绝对定位中标准的居中方式**。

### 6.8.2 悬停效果

1. **文字初始隐藏**：用 `transform: scale(0)` 缩小到 0。但这里写的 `transform` 会**覆盖**通用的 `transform`，居中会失效（缩小到 0.5 能看到文字偏了），所以要带上平移：`translate(-50%, -50%) scale(0)`；
2. **背景圆**：悬停时让它撑满容器。直接把宽高改为 100% 会导致重排和重绘，效率低，最好用变形：宽度 300 ÷ 80 = 3.75，高度 160 ÷ 80 = 2，即 `scale(3.75, 2)`（同样要带上原来的平移）；颜色改为容器原来的颜色。
   - 圆角默认不能继承，可以用 `inherit` 强制继承容器圆角，但缩放时圆角也会被拉伸变形，目前没有特别好的办法：要么不继承，保留 50% 得到一个椭圆；要么不用缩放，直接改宽高；
3. **图片**：向右移动并放大——水平平移由 -50% 改为 0%，垂直不变，`scale(2)`；
4. **文字**：继续往左移动——水平平移改为 -100%，并恢复 `scale(1)`；
5. **加过渡**：过渡**一定要加在默认样式里**。如果把 `transition` 写在 `:hover` 里，鼠标移入时有过渡，移出时 hover 样式失效，过渡也就没了。box 中所有元素都要过渡，可以统一写 `.box * { transition: 1s; }`，不用写三份。

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <title>风油精展示</title>
  <style>
    .box {
      position: relative;            /* 子元素绝对定位的参照 */
      width: 300px;
      height: 160px;
      margin: 50px auto;
      border-radius: 20px;
      background: #007271;
    }
    /* 所有子元素：绝对定位 + 平移居中（标准居中方式） */
    .box * {
      position: absolute;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      transition: 1s;                /* 过渡写在默认样式里，移入移出都有效果 */
    }
    .bg {
      width: 80px;
      height: 80px;
      border-radius: 50%;
      background: #8fbf8f;
    }
    .text {
      width: 30%;                    /* 宽度不够，文字自动换行 */
      font-size: 20px;
      text-align: center;
      color: #fff;
      transform: translate(-50%, -50%) scale(0);  /* 带上平移，否则覆盖后居中失效 */
    }
    .box img { height: 80%; }

    /* ===== 悬停效果 ===== */
    .box:hover .bg {
      transform: translate(-50%, -50%) scale(3.75, 2);  /* 300/80=3.75，160/80=2，撑满容器 */
      background: #007271;
    }
    .box:hover img {
      transform: translate(0%, -50%) scale(2);          /* 向右移动并放大 */
    }
    .box:hover .text {
      transform: translate(-100%, -50%) scale(1);       /* 向左移动并显示 */
    }
  </style>
</head>
<body>
  <div class="box">
    <div class="bg"></div>
    <div class="text">清凉止痒，驱风止痛</div>
    <img src="https://picsum.photos/id/30/120/240" alt="风油精">
  </div>
</body>
</html>
```

> [!warning] 注意
> `transform` 写多次时是**整体覆盖**而不是叠加，所以每个状态都要写全需要的变形函数。图片可自行找一张透明背景的风油精图片替换。

## 6.9 常见布局方式与弹性盒

### 6.9.1 为什么要用弹性盒

原来的布局方案无非是常规流、浮动、定位。要让块盒水平排列，只有两种方式：

- **浮动**：但浮动本来不是用来布局的，最初只是用来做文字环绕；当时没有别的方案，只能借用浮动。而且浮动还有**高度坍塌**问题；
- **行块盒**：有**空白折叠**问题，页面效果和源码格式相关联。代码换行，行块盒之间就有空格；写成一行不好看，编辑器格式化又会换行；即便接受这个空格，项目上线时压缩工具会把代码里的空白压缩掉——开发时有空格、上线时没空格，样式不好控制。

CSS3 推出了全新的布局方案：**弹性盒**（Flexbox）和**网格**（Grid）。**弹性盒主要用于单行或单列布局，网格主要用于多行多列布局。**

### 6.9.2 弹性盒的四个概念

1. **弹性容器**（flex container）：给元素设置 `display: flex`，它就成为弹性盒，即弹性容器；
2. **弹性项目**（flex item）：容器内的所有**子元素**自动成为弹性项目，注意只是子元素，不是后代元素；
3. **主轴**（main axis）：弹性项目沿主轴依次排列，默认从左到右；
4. **侧轴**（cross axis，也叫交叉轴）：默认从上到下，弹性项目在侧轴方向上默认是**拉伸**撑满的。

去掉 `display: flex` 就是普通的垂直排列，加上后就水平排列了。给容器设置高度 100px，可以看到没设高度的弹性项目在侧轴上被拉伸撑满；给项目设置了高度后就不会拉伸。

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <title>弹性盒入门</title>
  <style>
    .container {
      display: flex;          /* 弹性容器：子元素沿主轴（默认从左到右）排列 */
      height: 100px;          /* 项目没有设置高度，在侧轴上拉伸撑满 */
      background: #eee;
    }
    .item {
      width: 80px;
      margin: 5px;
      color: #fff;
      background: #1e78ff;
    }
    .fixed { height: 40px; }  /* 设置了高度，不再拉伸 */
  </style>
</head>
<body>
  <div class="container">
    <div class="item">1</div>
    <div class="item">2</div>
    <div class="item fixed">3（固定高度）</div>
    <div class="item"><span>孙元素不是弹性项目</span></div>
  </div>
</body>
</html>
```

> [!note] 补充
> 弹性项目不再区分块盒和行盒，都可以设置宽高，`float` 对弹性项目无效。

### 6.9.3 容器属性

**1. 改变主轴方向 `flex-direction`**

| 值 | 主轴方向 | 侧轴方向 |
|---|---|---|
| `row`（默认） | 从左到右 | 向下 |
| `row-reverse` | 从右到左 | 向下 |
| `column` | 从上到下 | 向右 |
| `column-reverse` | 从下到上 | 向右 |

主轴有四个方向，但**侧轴只有两个方向**：主轴水平时向下，主轴垂直时向右。

**2. 主轴排列 `justify-content`**：只改变项目在主轴上的排列方式，不改变主轴方向。

- `flex-start`（默认）：剩余空间在右边；`flex-end`：剩余空间在左边；
- `space-between`：两端对齐，中间间隙平分；
- `space-around`：两边边距是中间间距的一半（相当于给每个项目加了相同的左右外边距）；
- `center`：居中排列；
- `space-evenly`：间距和边距一样宽。

**3. 侧轴排列 `align-items`**：`stretch`（默认，拉伸）、`flex-start`（靠上/靠左）、`flex-end`（靠下/靠右）、`center`（居中）。

`justify-content: center` + `align-items: center` 一起用，就能让弹性项目在容器中**水平垂直居中**，只有一个项目时也一样。

> [!tip] 常规流的标准居中方式
> 绝对定位中用平移居中，常规流中用弹性盒居中。这段代码以后会写无数次，不用背，自然就记住了。

### 6.9.4 项目属性

**1. 弹性项目伸缩 `flex`**：项目在主轴上排不满时有剩余空间，`flex` 属性控制项目是否在主轴方向伸缩以撑满主轴。注意它**设置给弹性项目**，不是弹性容器。写法 `flex: 拉伸比例 压缩比例 初始尺寸`：

```css
.item1 { flex: 0 0 120px; }  /* 不拉伸也不压缩，宽度就是 120px */
.item2 { flex: 1 1 0; }      /* 拉伸比例 1，剩余空间分 1 份 */
.item3 { flex: 2 1 0; }      /* 拉伸比例 2，剩余空间分 2 份 */
/* 默认值：0 1 auto（不拉伸，空间不足时压缩，初始尺寸自动） */
```

- **拉伸**：第二个项目拉伸比例 1，第三个拉伸比例 2，剩余空间分成 3 份，前者占 1 份，后者占 2 份；
- **压缩**：三个项目宽度都是 240px，空间放不下，设置压缩比例 1 和 2，超出的空间分成 3 份，分别减去 1 份和 2 份；
- `auto` 指初始尺寸自动，根据内容或其他样式（如 width）决定。

**2. 换行 `flex-wrap`**：默认空间不足时压缩项目，设置 `flex-wrap: wrap` 后，排不下就像浮动一样**自动换行**。

> [!warning] 垂直排列换行
> 垂直排列再换行需要**固定容器高度**，否则没有高度限制会一直往下排，也就不存在换行了。

**完整示例：**

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <title>弹性盒布局</title>
  <style>
    .container { display: flex; height: 120px; margin-bottom: 15px; background: #eee; }
    .item { width: 80px; color: #fff; background: #1e78ff; border: 1px solid #fff; }

    .c1 { flex-direction: row-reverse; }                           /* 主轴从右到左 */
    .c2 { justify-content: space-between; align-items: flex-end; } /* 两端对齐，侧轴靠下 */
    .c3 { justify-content: center; align-items: center; }          /* 水平垂直居中 */

    /* 伸缩：剩余空间分 3 份，b 占 1 份，c 占 2 份 */
    .c4 { width: 600px; }
    .c4 .a { flex: 0 0 120px; }   /* 不拉伸不压缩，固定 120px */
    .c4 .b { flex: 1 1 0; }       /* 拉伸比例 1 */
    .c4 .c { flex: 2 1 0; }       /* 拉伸比例 2 */

    /* 压缩：3 × 240 = 720 > 600，超出 120px 分 3 份，y 减 40px，z 减 80px */
    .c5 { width: 600px; }
    .c5 .item { width: 240px; }
    .c5 .x { flex-shrink: 0; }    /* 不压缩 */
    .c5 .y { flex-shrink: 1; }    /* 减去 1 份 */
    .c5 .z { flex-shrink: 2; }    /* 减去 2 份 */

    .c6 { flex-wrap: wrap; height: auto; }                    /* 排不下自动换行 */
    .c6 .item { height: 40px; }
    .c7 { flex-direction: column; flex-wrap: wrap; height: 120px; } /* 垂直排列后换列，需固定高度 */
    .c7 .item { height: 40px; }
  </style>
</head>
<body>
  <div class="container c1"><div class="item">1</div><div class="item">2</div><div class="item">3</div></div>
  <div class="container c2"><div class="item">1</div><div class="item">2</div><div class="item">3</div></div>
  <div class="container c3"><div class="item">居中</div></div>
  <div class="container c4"><div class="item a">120px</div><div class="item b">1 份</div><div class="item c">2 份</div></div>
  <div class="container c5"><div class="item x">不压缩</div><div class="item y">压缩 1 份</div><div class="item z">压缩 2 份</div></div>
  <div class="container c6">
    <div class="item">1</div><div class="item">2</div><div class="item">3</div><div class="item">4</div>
    <div class="item">5</div><div class="item">6</div><div class="item">7</div><div class="item">8</div>
    <div class="item">9</div><div class="item">10</div><div class="item">11</div><div class="item">12</div>
  </div>
  <div class="container c7">
    <div class="item">1</div><div class="item">2</div><div class="item">3</div><div class="item">4</div><div class="item">5</div>
  </div>
</body>
</html>
```

> [!note] 补充
> 严格来说，`flex-shrink` 的压缩量还会按项目初始尺寸加权（压缩量 ∝ 压缩比例 × 初始尺寸），项目初始尺寸相同时才是简单的按比例分配。`flex: 1` 是 `flex: 1 1 0%` 的简写，常用于"平分剩余空间"。此外还有 `align-content`（多行时各行在侧轴上的分布）、`order`（排列顺序）、`align-self`（单个项目的侧轴对齐）、`gap`（项目间距）等属性，需要时查文档即可。

## 6.10 网格布局 Grid

弹性盒虽然可以换行，做出多行多列布局，但**多行多列推荐使用网格布局**，它处理多行多列时更灵活、更强大。

**1. 网格容器与网格项目**：给元素设置 `display: grid`，它就成为网格容器，子元素就是网格项目。只设置 `display: grid` 还不够，默认只有一列。

**2. 设置列和行 `grid-template-columns` / `grid-template-rows`**

- `grid-template-columns: 100px 100px 100px 100px;` 表示 4 列，每列宽 100px；少写两个就变成 2 列；默认没有间隙；
- 行可以不设置，会根据网格项目数量自动增加；也可以用同样方式设置行高，但这种方式无法限制行的数量；
- 列较多时用 `repeat()` 函数指定列数和每列宽度，如 `repeat(4, 100px)`，行也一样；
- `fr` 单位**瓜分剩余空间**，和弹性拉伸一样：`100px 1fr 1fr` 表示第二、三列按 1:1 分剩余空间；某列写 `2fr` 就分两份；`repeat(4, 1fr)` 即每列平均分配。

**3. 排列方向 `grid-auto-flow`**：默认先排行，改成 `column` 后从上往下排；此时需要设置行数，否则只有一行（就像不设置列时默认只有一列）。

**4. 单元格间隙 `gap`**：设置行和列的间隙，是速写属性，也可用 `row-gap`、`column-gap` 分别设置。

**5. 单元格内对齐**：默认网格项目在单元格内水平、垂直都**拉伸撑满**。用 `justify-items`（水平）和 `align-items`（垂直）分别设置，如都设为 `center` 就居中而不拉伸；速写属性为 `place-items`。

**6. 网格项目定位 `grid-area`**：默认每个网格项目占一个单元格，可以让一个项目占多个单元格（类似表格的合并单元格）。`grid-area: 2 / 3 / 4 / 5` 表示从第 2 行第 3 列开始，到第 4 行第 5 列结束。这里的数字其实是**网格线编号**：`行开始线 / 列开始线 / 行结束线 / 列结束线`。

注意这个样式**设置给网格项目**：谁要占多个单元格或改变位置，就给谁设置。

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <title>网格布局</title>
  <style>
    html { scroll-behavior: smooth; }               /* 整个页面平滑滚动：设置给根元素 */
    .grid {
      display: grid;                                /* 网格容器 */
      grid-template-columns: 100px repeat(3, 1fr);  /* 第 1 列 100px，其余 3 列平分剩余空间 */
      grid-auto-rows: 80px;                         /* 自动增加的行，每行 80px */
      gap: 10px;                                    /* 行列间隙 */
      place-items: center;                          /* 单元格内水平垂直居中（不拉伸） */
      width: 80vw;                                  /* 视口宽度的 80% */
      margin: 20px auto;
      background: #eee;
    }
    .grid div { padding: 10px; color: #fff; background: #1e78ff; }
    .big {
      grid-area: 1 / 2 / 3 / 4;   /* 行线 1→3，列线 2→4：占 2 行 2 列 */
      justify-self: stretch;      /* 自己在单元格内水平拉伸 */
      align-self: stretch;
      background: #e74c3c !important;
    }
    .last { grid-area: 3 / -2 / 4 / -1; }  /* 负数：倒数第 2 根到倒数第 1 根列线（最后一列） */
    .tall { height: 100vh; }
  </style>
</head>
<body>
  <a href="#bottom">平滑滚动到底部</a>
  <div class="grid">
    <div>1</div><div class="big">2（合并）</div><div>3</div><div>4</div>
    <div>5</div><div>6</div><div class="last">7</div>
  </div>
  <div class="tall"></div>
  <p id="bottom">底部</p>
</body>
</html>
```

**7. 视口单位 `vw` / `vh`**：分别表示视口宽度、高度的百分比，`100vw` 即视口宽度。

**8. 平滑滚动**：`scroll-behavior: smooth;`，以前这种效果需要 JS 配合，现在一个属性就行。谁有滚动条就加给谁；要给整个页面加，需要设置给根元素 `html`。

> [!note] 补充
> `grid-area` 是 `grid-row-start / grid-column-start / grid-row-end / grid-column-end` 的速写，也可写成 `grid-row: 1 / 3; grid-column: 2 / 4;` 或 `grid-column: span 2`（跨 2 列）。也可以写负数，`-1` 表示倒数第一根网格线。

## 6.11 实战：商城首页布局骨架

下面是用本章所学（弹性盒 + 网格）搭建商城首页骨架的示意，便于在开始完整实战前整体把握布局思路。

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <title>商城首页骨架</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    html { scroll-behavior: smooth; }
    ul { list-style: none; }
    .w { width: 1200px; margin: 0 auto; }           /* 版心 */

    /* 顶部导航：弹性盒，logo 左、菜单中、搜索右 */
    .header .w {
      display: flex;
      justify-content: space-between;
      align-items: center;
      height: 80px;
    }
    .menu { display: flex; gap: 30px; }

    /* 轮播区：左侧分类导航 + 右侧轮播图 */
    .banner .w { display: flex; height: 400px; }
    .category { flex: 0 0 240px; background: #333; color: #fff; }
    .slider { flex: 1; background: #ccc; }          /* 占满剩余宽度 */

    /* 商品列表：网格，每行 5 个 */
    .goods {
      display: grid;
      grid-template-columns: repeat(5, 1fr);
      gap: 12px;
      margin-top: 20px;
    }
    .good { height: 300px; background: #fff; transition: .3s; }
    .good:hover { transform: translateY(-5px); box-shadow: 0 10px 20px rgba(0, 0, 0, .1); }
    .goods .big { grid-area: 1 / 1 / 3 / 2; height: auto; }   /* 首个商品占两行 */

    body { background: #f5f5f5; }
    .footer { height: 200px; margin-top: 40px; background: #fff; }

    /* 回到顶部：固定定位 */
    .to-top { position: fixed; right: 30px; bottom: 30px; }
  </style>
</head>
<body id="top">
  <header class="header">
    <div class="w">
      <div class="logo">LOGO</div>
      <ul class="menu"><li>手机</li><li>笔记本</li><li>平板</li><li>智慧屏</li></ul>
      <input type="search" placeholder="搜索">
    </div>
  </header>
  <section class="banner">
    <div class="w">
      <ul class="category"><li>分类导航</li></ul>
      <div class="slider">轮播图</div>
    </div>
  </section>
  <section class="w goods">
    <div class="good big">推荐</div>
    <div class="good"></div><div class="good"></div><div class="good"></div><div class="good"></div>
    <div class="good"></div><div class="good"></div><div class="good"></div><div class="good"></div>
  </section>
  <footer class="footer"></footer>
  <a class="to-top" href="#top">回到顶部</a>
</body>
</html>
```

**布局要点：**

1. **顶部导航**：弹性盒 + `space-between` 让 logo、菜单、搜索框分布两端；
2. **轮播区**：弹性盒，左侧固定宽度，右侧 `flex: 1` 占满剩余；
3. **商品列表**：网格 `repeat(5, 1fr)` 每行 5 个，首个商品 `grid-area` 占两行；
4. **回到顶部**：固定定位 + 平滑滚动。

## 本章小结

- BFC 是页面上规定常规流块盒布局的一块区域；根元素、浮动元素、绝对定位元素、`overflow` 非 `visible` 的块盒会在内部创建 BFC，不同 BFC 渲染时互不影响。
- BFC 三条规则：不与子元素合并外边距；边框盒避开浮动元素；自动高度计算内部浮动元素（可解决高度坍塌，但需要溢出显示时仍用清除浮动）。
- 同一行的行盒基线对齐；行块盒和可替换元素的基线是下外边距边缘；`vertical-align` 修改对齐方式。
- 图片底部白边源于块盒内的基线参考线，可用父元素 `font-size: 0` 或图片 `display: block` 解决。
- 厂商前缀源于浏览器抢先支持未定稿的属性；用 Autoprefixer 插件（基于 Can I use 数据）自动添加前缀，带前缀的写在前面、标准写法写在最后。
- `writing-mode` 改变文本排列方向，由此可理解 `text-align: start`、`margin-block-start` 等逻辑方向。
- CSS3 视觉效果（圆角、渐变、阴影）和变形都不影响布局，不要死记，用时查文档。
- **重排 > 重绘 > 合成**，`transform` 只在合成阶段由 GPU 处理，效率极高；修改位置和大小优先用 `translate`、`scale`。
- 变形有平移、缩放、旋转（含 rotateX/Y/Z）、倾斜；`transform-origin` 改变原点；旋转会带着坐标系旋转，多种变形注意顺序。
- **过渡一定要写在默认样式里**：`transition: 属性 时长 时间函数 延迟`，时间函数是贝塞尔曲线。
- `@keyframes` 定义关键帧，`animation` 应用动画，`infinite` 无限循环，`alternate` 交替反向；**只有数值类属性能过渡和动画**。
- **两种标准居中方式**：绝对定位用 `top/left: 50%` + `translate(-50%, -50%)`；常规流用弹性盒 `justify-content: center` + `align-items: center`。
- 弹性盒四概念：容器、项目（仅子元素）、主轴、侧轴；常用容器属性 `flex-direction`、`justify-content`、`align-items`、`flex-wrap`，项目属性 `flex`、`flex-shrink`、`flex-basis`。
- 多行多列用网格：`grid-template-columns`、`repeat()`、`fr`、`gap`、`place-items`、`grid-area`；另有视口单位 `vw`/`vh` 与 `scroll-behavior: smooth`（设置给 `html`）。

## 练习

1. 列举 4 种会在内部创建 BFC 的元素，并说出 BFC 的三条规则。
2. 一个父元素中有多个浮动子元素，父元素高度坍塌为 0。分别用清除浮动和 BFC 两种方法解决；什么情况下不宜用 `overflow: hidden`？
3. 一个 div 中只有一张图片，div 的高度比图片高出几像素，这是为什么？给出两种解决办法。
4. 为什么 `text-align` 的默认值是 `start` 而不是 `left`？
5. 为什么把注册页面中提示文字的"上移 + 变小"效果改用 `transform` 实现更好？写出对应的 CSS。
6. 一个元素悬停时放大到 1.2 倍，要求移入移出都有 0.5 秒过渡，`transition` 应该写在哪里？为什么？
7. 写一个 `@keyframes`，让一个小球在 2 秒内上下弹跳（上升 100px 再落下），无限循环。
8. 分别用"绝对定位 + 平移"和"弹性盒"两种方式，让一个盒子在父元素中水平垂直居中。
9. 用网格布局实现一个 3 行 4 列的相册，其中第一个图片占 2 行 2 列。

<details><summary>参考答案</summary>

**第 1 题** 根元素 html；浮动元素；绝对定位元素；`overflow` 不为 `visible` 的块盒（另有行块盒、弹性项目等）。规则：①创建 BFC 的元素不会和子元素进行外边距合并；②创建 BFC 的元素，其边框盒会避开浮动元素；③创建 BFC 的元素，自动高度会计算内部浮动元素。

**第 2 题**

```css
/* 方法一：清除浮动 */
.clearfix::after {
  content: "";
  display: block;
  clear: both;
}
/* 方法二：父元素创建 BFC */
.parent {
  overflow: hidden;
}
```

当父元素中有内容需要溢出显示（如下拉菜单）时，不宜用 `overflow: hidden`，应使用清除浮动。

**第 3 题** img 是行内可替换元素，基线是下外边距边缘；块盒内出现行盒时会产生一根参考线（参考块盒字体的基线），图片要与之对齐，下方就留出了空白。解决：父元素 `font-size: 0`，或图片 `display: block`（也可设置 `vertical-align: top/middle/bottom`）。

**第 4 题** 文本排列方向可以改变（如 `writing-mode: vertical-rl`）。竖排时"左对齐"没有意义，而 start 表示书写开始的一侧：水平书写时 start 是左边，竖排时 start 是上边，适用于所有排列方向。

**第 5 题** 修改 `top`、`font-size` 会触发重排和重绘，效率低；`transform` 只在合成阶段由 GPU 处理，不影响布局。

```css
.form-item label {
  position: absolute;
  top: 12px;
  transition: .3s;
}
.form-item input:focus + label {
  transform: translateY(-20px) scale(.8);  /* 用平移代替改 top，用缩放代替改字号 */
}
```

**第 6 题** 写在元素的默认样式里。若写在 `:hover` 里，鼠标移出后 hover 样式失效，过渡也随之失效，变回去时就没有过渡了。

```css
.box { transition: .5s; }
.box:hover { transform: scale(1.2); }
```

**第 7 题**

```css
@keyframes bounce {
  0%, 100% { transform: translateY(0); }
  50%      { transform: translateY(-100px); }
}
.ball {
  width: 50px;
  height: 50px;
  border-radius: 50%;
  background: orange;
  animation: bounce 2s ease-in-out infinite;
}
```

**第 8 题**

```css
/* 方式一：绝对定位 + 平移（子元素无需固定宽高） */
.parent1 { position: relative; height: 300px; }
.child1 {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
}

/* 方式二：弹性盒 */
.parent2 {
  display: flex;
  justify-content: center;  /* 主轴居中 */
  align-items: center;      /* 侧轴居中 */
  height: 300px;
}
```

**第 9 题**

```css
.gallery {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  grid-auto-rows: 200px;
  gap: 10px;
}
.gallery img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.gallery img:first-child {
  grid-area: 1 / 1 / 3 / 3;  /* 占 2 行 2 列 */
}
```

</details>
