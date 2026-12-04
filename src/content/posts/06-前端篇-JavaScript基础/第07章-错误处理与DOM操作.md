---
title: "前端 JavaScript 篇 · 第 7 章：错误处理与DOM操作"
slug: web-js-07
published: 2026-11-07
updated: 2026-11-07
description: "先学会定位和捕获错误（错误类型、try/catch/finally、抛出与堆栈），再集中学习浏览器最核心的 Web API——DOM，包括获取元素、读写属性与内容、增删改节点，用列表增删和穿梭框练手，再学操作样式，用扑克牌巩固，最后用拼图游戏把这一整套 API 串起来。"
tags: ["前端 JavaScript 篇"]
category: 前端开发
draft: false
lang: zh_CN
---

上一章：[前端 JavaScript 篇第 6 章：正则表达式](/posts/web-js-06/) · [课程目录](/posts/python-course/) · 下一章：[前端 JavaScript 篇第 8 章：事件机制与鼠标事件](/posts/web-js-08/)

---

> 本章内容：先学会定位和捕获错误（错误类型、try/catch/finally、抛出与堆栈），再集中学习浏览器最核心的 Web API——DOM，包括获取元素、读写属性与内容、增删改节点，用列表增删和穿梭框练手，再学操作样式，用扑克牌巩固，最后用拼图游戏把这一整套 API 串起来。

## 7.1 运行错误与调试

### 7.1.1 两类运行错误

前面说过**语法错误**（Syntax Error）：代码写错语法时，整个 `<script>` 块都不会执行。与之相对的是**运行错误**（Runtime Error）——代码没有语法错误，但运行时出了问题，它又分两种。

**第一种：运行报错。** 例如打印一个没有定义的变量：

```js
console.log(1);
console.log(a); // a 没有定义
console.log(2); // 不会执行
// 输出:
// 1
// Uncaught ReferenceError: a is not defined
```

报错**之前**的代码正常执行，报错所在脚本块**后面的代码不再执行**。这种错误反而好解决，因为控制台会告诉你哪一行报错、原因是什么。

**第二种：运行结果不符合预期。** 程序不报错，但结果和想象的不一样，这才是最麻烦的一类，因为没有任何提示。例如求和函数：

```js
function sum(a, b) {
  return a + b;
}
const x = '1'; // 模拟从输入框拿到的值
const y = '2';
console.log(sum(x, y)); // 输出: 12（期望 3）
```

**为什么会得到 12？** 因为 `'1' + '2'` 做的是**字符串拼接**而不是数值相加。排查这种问题时，要能顺着"数据从哪来、经过哪些函数"去追，这就是**调试**（Debug）。

> [!note] 补充
> Debug 的本意是"找虫子"。1947 年美国哈佛大学的 Mark II 计算机里飞进一只飞蛾卡住继电器，导致程序异常，Grace Hopper 的团队把这只飞蛾贴进了工作日志，此后 bug 就成了程序错误的代称。

### 7.1.2 输出语句：最简单也最笨的办法

在各个环节打印变量和类型，看打印结果是否符合预期：

```js
function sum(a, b) {
  console.log('函数内:', a, b);             // 参数传进来没有？
  console.log('类型:', typeof a, typeof b); // 类型对不对？
  return a + b;
}
console.log('调用前:', '1', '2');
console.log(sum('1', '2'));
// 输出:
// 调用前: 1 2
// 函数内: 1 2
// 类型: string string   ← 问题找到了
// 12
```

**排查思路**：值看着没错，但类型是两个 `string`，字符串相加就是拼接，只要把参数转成数字即可（`+x` 或 `Number(x)`）。这种方式要一行行加打印，效率比较低。

### 7.1.3 断点调试（浏览器）

断点（Breakpoint）能让代码停在某一行，边停边看变量，比到处加 `console.log` 高效得多。

1. 开发者工具打开 **Sources（源代码）** 面板；
2. 左侧选 **Page**，展开找到自己的代码文件；
3. **点击行号**打上断点（蓝色标志）；
4. 刷新页面，代码运行到这一行会暂停，提示 "Paused in debugger"。

**停在断点那一行时，这一行还没有执行**——把鼠标悬停在变量上可以看到它的当前值。右侧面板（Scope、Breakpoints）和上方按钮：

| 按钮 | 快捷键 | 作用 |
|---|---|---|
| Step over（单步执行） | F10 | 执行完当前这一步，停在下一行 |
| Step into（进入函数） | F11 | 进入当前行调用的函数内部 |
| Step out（跳出函数） | Shift+F11 | 执行完当前函数，回到调用它的地方 |
| Resume（蓝色按钮） | F8 | 继续执行到下一个断点 |

配合 Scope 面板还能展开 **Global** 看全局变量，展开函数的局部作用域看参数。

> [!warning] 注意
> - **函数定义那一行打不了断点**，只有代码块里的语句可以；某行打不上就打在它的前一行或后一行。
> - 右侧 Breakpoints 列表可以临时取消勾选、随时勾回来；勾选 **Pause on uncaught exceptions** 可以让程序在未捕获的异常处暂停。
> - 调试完**记得去掉断点**，否则下次刷新还会被暂停。

> [!tip] 技巧
> 在代码里写一行 `debugger;`，效果等同于在这一行打断点（只在开发者工具打开时生效）。调试完同样要删掉。
> VSCode 里也能断点调试：行号左侧点出小红点，打开左侧 **Run and Debug**，按 **F5** 运行（首次会让你选运行环境，选浏览器），上方出现同样的控制按钮，左侧 **Variables** 面板可看全局与局部变量。结束用停止按钮或 **Shift+F5**。

## 7.2 抛出与捕获错误

### 7.2.1 为什么要主动抛出错误

有时我们**就是要让程序报错**。还是求和函数：我们期望调用者传两个数字，但调用者不一定按期望传参。不传数字目前看没什么严重后果，但如果函数体很复杂，错误数据被放进去、再传给后面一连串函数，最后在某处炸掉时，你根本不知道源头在哪。

**类比**：小时候的小毛病父母没及时纠正，长大后就可能变成大问题。代码也一样——**可预见的错误不处理，错误数据就会带着问题一路传递**。

所以为了**代码的健壮性**（Robustness），对可预见的问题，最好**主动抛出一个错误**，让程序在出问题的地方停下来，而不是带着错误数据继续跑。

```js
throw 错误对象;
```

JS 不强制 `throw` 后面必须是错误对象，写数字、字符串也行，但**约定都写错误对象**——用构造函数 `Error` 创建：

```js
function sum(a, b) {
  a = parseFloat(a);
  b = parseFloat(b);
  if (isNaN(a) || isNaN(b)) {
    throw new Error('参数必须为数字'); // 主动抛出
  }
  return a + b;
}
console.log(sum('1', '2')); // 输出: 3
console.log(sum('a', 'b')); // 会报错: Uncaught Error: 参数必须为数字
```

> [!note] 补充
> 用 `parseFloat` 把参数统一按小数处理（不确定传进来的是整数还是浮点数），这样只需要判断"转不成数字"这一种情况。

### 7.2.2 错误是怎么一层层抛出去的

抛出的错误如果没人处理，会**沿着调用栈层层向上抛**。用杀手的故事理解（全局 → A → B → C → D → E → M）：

```js
function M() { throw new Error('M 报警了'); }
function E() { M(); console.log('E 赚到 10 万'); }
function D() { E(); console.log('D 赚到 30 万'); }
function C() { D(); console.log('C 赚到 30 万'); }
function B() { C(); console.log('B 赚到 50 万'); }
function A() { B(); console.log('A 赚到 100 万'); }

A();
console.log('老板 S 做大做强');
// 输出: 一句都没打印，直接报错
// Uncaught Error: M 报警了
//     at M (...)  at E (...)  at D (...)  at C (...)  at B (...) at A (...)
```

**过程**：M 抛出错误后没处理 → M 立即中止、后续代码不执行 → 错误抛到 E 中调用 `M()` 的那一行，**相当于这一行报错了**，E 后面的代码也不执行 → 继续抛到 D、C、B、A…… → 最后抛到全局，全局后续代码不执行，程序结束。结果杀手一分钱没赚到，老板也没做大做强。

这段报错信息就叫**错误堆栈**（Error Stack）：**第一行是抛出错误的位置，往下依次是调用者**。代码嵌套越深，堆栈就越长。

```js
// 在捕获处打印堆栈（Node 实测）
function M() { throw new Error('M 报警了'); }
function E() { M(); }
try { E(); } catch (e) { console.log(e.stack); }
// 输出:
// Error: M 报警了
//     at M (...)      ← 抛出位置
//     at E (...)      ← 调用者
//     ...
```

> [!note] 补充
> 错误对象的 `stack` 属性就是这段堆栈文本。它不是 ECMAScript 标准属性，但主流浏览器和 Node.js 都支持，格式略有差异。

### 7.2.3 常见错误类型

除了 `Error`，JS 还提供了一批错误构造函数，用来**区分错误类型**（可在 MDN 搜索 "Error" 查看完整列表）。常见的有：

| 类型 | 含义 | 触发例子 |
|---|---|---|
| `ReferenceError` | 引用错误：变量没定义就使用 | `console.log(abc)` |
| `SyntaxError` | 语法错误 | `JSON.parse('{a:1}')` |
| `TypeError` | 类型错误，最常见 | `(1).hello()` |
| `RangeError` | 数值超出有效范围 | `new Array(-1)` |
| `URIError` | URI 编码/解码错误 | `decodeURIComponent('%')` |

```js
// 实测（node）
const cases = [];
try { (1).hello(); } catch (e) { cases.push(e.name); }       // TypeError
try { new Array(-1); } catch (e) { cases.push(e.name); }      // RangeError
try { decodeURIComponent('%'); } catch (e) { cases.push(e.name); } // URIError
try { JSON.parse('{a:1}'); } catch (e) { cases.push(e.name); }     // SyntaxError
console.log(cases.join(' '));
// 输出: TypeError RangeError URIError SyntaxError
```

> [!warning] 注意
> 视频里常把 `SyntaxError` 举成"语法写错了"。其实**真正写错语法的代码整个脚本都不会执行**，根本轮不到 `throw`；能在运行期抛出的 `SyntaxError` 多半来自 `JSON.parse`、`eval` 这类**运行时解析字符串**的场景。想区分这两件事，记住"解析代码的语法错误在运行前就被拦下，解析字符串的语法错误在运行期才抛出"。

错误对象有三个常用成员：

```js
const err = new ReferenceError('自定义引用错误');
console.log(err.name);              // 输出: ReferenceError
console.log(err.message);           // 输出: 自定义引用错误
console.log(err instanceof Error);  // 输出: true（各类型都继承自 Error）
```

把 `throw new Error(...)` 换成 `throw new ReferenceError(...)`，效果一样，只是控制台显示的类型变了——**类型只是一个提示**，让调试的人知道这是哪一类错误。JS 自己也会自动抛出这些错误，没被捕获时都会带上 `Uncaught`（未捕获的）前缀。

> [!note] 补充
> 也可以自定义错误类型：`class MyError extends Error {}`，再 `throw new MyError('...')`，便于在 `catch` 里用 `instanceof` 精确区分业务错误和系统错误。

### 7.2.4 调试错误与捕获错误的分工

- **调试错误（Debug）**：解决那些**不应该发生**的错误。1 + 2 就该等于 3，不等于 3 一定是代码有问题，通过调试找到原因、从根上避免它。
- **捕获错误（Catch）**：处理那些**无法避免**的错误，比如用户输入了乱七八糟的内容、用户电脑断网了。这类错误不处理的话，用户一断网程序就崩溃、毫无提示，体验极差。捕获之后给用户一句提示（"网络异常，请稍后再试"）即可。

一句话：**能修好的去修，修不了的兜住。**

### 7.2.5 try…catch…finally

```js
try {
  // 代码块 1：尝试执行
} catch (err) {
  // 代码块 2：代码块 1 出错时执行，err 是自动传入的错误对象
} finally {
  // 代码块 3：不管有没有报错，最终都会执行
}
```

`try` 是尝试、`catch` 是捕获：**一旦代码块 1 出错就立即停止它**，转去执行代码块 2；代码块 3 无论如何都会执行。

回到杀手案例，错误会一层层往上抛，我们可以在**任意一个环节**截住它，比如在 D 里捕获：

```js
function M() { throw new Error('M 报警了'); }
function E() { M(); console.log('E 赚到 10 万'); }
function D() {
  try {
    E();
    console.log('D 赚到 30 万');
  } catch (err) {
    console.log('在 D 里捕获：', err.message);
  } finally {
    console.log('D 处理完毕');
  }
}
function C() { D(); console.log('C 赚到 30 万'); }
function B() { C(); console.log('B 赚到 50 万'); }
function A() { B(); console.log('A 赚到 100 万'); }

A();
console.log('老板 S 做大做强');
// 输出:
// 在 D 里捕获： M 报警了
// D 处理完毕
// C 赚到 30 万
// B 赚到 50 万
// A 赚到 100 万
// 老板 S 做大做强
```

**因为 D 处理了错误，错误不再继续往上传**，所以 C、B、A 和全局后面的代码照常执行——这次大家都赚到了钱。

只写 `try...finally` 不写 `catch`，错误依然会继续往上抛，`finally` 里的内容先执行：

```js
function demo() {
  try {
    throw new Error('M 报警了');
  } finally {
    console.log('finally 先执行');
  }
}
try { demo(); } catch (e) { console.log('外层捕获：', e.message); }
// 输出:
// finally 先执行
// 外层捕获： M 报警了
```

### 7.2.6 finally 与 return

`finally` 一定会执行——**即便 `catch` 里已经 `return`**。而且 `finally` 里的 `return` 会**覆盖**前面的返回值：

```js
function test1() {
  try {
    throw new Error('出错');
  } catch (err) {
    return 1;
  } finally {
    return 2; // finally 最后执行，覆盖了前面的 return
  }
}
console.log(test1()); // 输出: 2

function test2() {
  try {
    throw new Error('出错');
  } catch (err) {
    return 1;
  } finally {
    console.log('finally 执行了'); // 没有 return
  }
}
console.log(test2());
// 输出:
// finally 执行了
// 1
```

> [!warning] 注意
> `finally` **没有 `return` 时，函数不会变成返回 `undefined`，而是沿用前面 `return` 的值 1**。这一点和直觉不同，容易误判。另外，为了避免"返回值被悄悄改掉"，除回收资源外尽量不要在 `finally` 里写 `return`。

> [!note] 补充
> - 不需要错误对象时，ES2019 起可以省略参数：`catch { ... }`。
> - 捕获后不想现场处理，可以在 `catch` 里重新 `throw err`，交给外层。
> - `try...catch` 只能捕获**同步**执行期间的错误，捕获不到 `setTimeout` 回调等稍后执行代码中的错误；Promise 的错误用 `.catch()`，或在 `async` 函数里配合 `await` 使用 `try...catch`。

## 7.3 DOM 基础

### 7.3.1 浏览器里的 JavaScript

JS 基础部分学的是 **ES 语法基础**——ECMAScript（ES）规定的语言标准，比如有哪些对象、哪些函数。这些在所有 JS 环境中都能用。

接下来学的是**浏览器宿主环境**提供的对象和方法，统称 **Web API**：

- **BOM**（Browser Object Model，浏览器对象模型）：操控浏览器本身，比如获取地址栏网址、新开标签页、`alert` 弹窗、获取窗口尺寸和位置。
- **DOM**（Document Object Model，文档对象模型）：操作页面文档。

浏览器厂商众多，接口必须统一，不然一份代码换个浏览器就跑不了。ES 语言标准由 ECMAScript 规定，而 **Web API 标准由 W3C（万维网联盟）制定**。

### 7.3.2 DOM 树与节点类型

在 DOM 里，元素是对象，属性是对象，文本是对象，连**注释**都是对象，这些对象统称为 **DOM 节点**（Node）。节点之间用父子、兄弟关系关联起来，形成一棵**倒着的树**，叫 **DOM 树**。

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <title>DOM 树</title>
</head>
<body>
  <!-- 这是注释 -->
  <h1>标题</h1>
</body>
</html>
```

```text
document（根节点，表示整个文档）
├─ <!DOCTYPE html>（文档类型节点）
└─ html（元素节点）
   ├─ head（元素节点）
   │  ├─ meta（元素节点）
   │  └─ title（元素节点）── "DOM 树"（文本节点）
   └─ body（元素节点）
      ├─ <!-- 这是注释 -->（注释节点）
      └─ h1（元素节点）── "标题"（文本节点）
```

用 `nodeType` 可以判断节点类型，是一个数字：

| nodeType | 节点类型 |
|---|---|
| 1 | 元素节点 |
| 2 | 属性节点 |
| 3 | 文本节点 |
| 8 | 注释节点 |
| 9 | 文档节点 |
| 10 | 文档类型节点（`<!DOCTYPE>`） |

这个表不用背，需要时查即可。另外两个常用属性：

- **`nodeName`**：节点的名字。元素节点返回**大写**标签名，文本节点是 `#text`、注释节点是 `#comment`、文档节点是 `#document`（小写）。
- **`nodeValue`**：元素节点、文档节点的值是 `null`；文本节点、注释节点、属性节点则是对应的内容。

> [!note] 补充
> 严格来说，属性节点在现代 DOM 规范里不再算作树中的子节点，但通过 `元素.attributes` 仍能拿到属性节点对象。

## 7.4 获取元素

> 以下代码都运行在浏览器中，需要写在 HTML 页面里用浏览器打开；放到 Node 里会报 `document is not defined`。

### 7.4.1 document 与几个快捷属性

- `window.document`（简写 `document`）表示**整个文档**，之后获取节点基本都通过它。控制台里直接打印会显示成页面代码，用 `console.dir(document)` 能看到对象的内部结构。
- `document.body`：获取 `body` 节点；鼠标悬停在它上面，页面上会高亮对应区域。
- `document.documentElement`：获取整个 `html` 元素。

### 7.4.2 按 id / 标签名 / 类名获取

| 方法 | 说明 | 返回值 |
|---|---|---|
| `document.getElementById('id')` | 通过 id 获取 | 单个元素；不存在返回 `null` |
| `document.getElementsByTagName('div')` | 通过标签名获取 | 伪数组（HTMLCollection） |
| `document.getElementsByClassName('c')` | 通过类名获取 | 伪数组（HTMLCollection） |
| `document.getElementsByName('abc')` | 通过 `name` 属性获取 | 伪数组（NodeList） |

要点：

- id 在页面上是唯一的，所以 `getElementById` 一定只返回一个。即使不小心写了两个相同的 id，也只会取到第一个。
- 同名标签、同类名元素可以有多个，所以方法名里 `Element` 后面加了 `s`（复数），返回**伪数组**。伪数组既有索引，元素的 **id 还会成为它的属性**，所以 `divs[0]` 和 `divs.div2` 都能取到元素。
- `name` 属性以前曾被当作 id 使用，现在基本只在表单里用得上，`getElementsByName` 了解即可。

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <title>获取DOM对象</title>
</head>
<body>
  <div id="div1" class="c" name="abc">div1</div>
  <div id="div2" class="c" name="abc">div2</div>
  <div>没有类名的 div</div>
  <script>
    console.log(document.body.tagName);            // 输出: BODY
    console.log(document.documentElement.tagName); // 输出: HTML

    console.log(document.getElementById('div1').textContent); // 输出: div1
    console.log(document.getElementById('xxx'));              // 输出: null

    const divs = document.getElementsByTagName('div');
    console.log(divs.length);                // 输出: 3
    console.log(divs[0].textContent);        // 输出: div1（用索引取）
    console.log(divs.div2.textContent);      // 输出: div2（用 id 取）

    console.log(document.getElementsByClassName('c').length); // 输出: 2
    console.log(document.getElementsByName('abc').length);    // 输出: 2
  </script>
</body>
</html>
```

> [!warning] 注意
> `<script>` 要放在被获取元素的**后面**（通常放在 `</body>` 之前）。否则脚本执行时元素还没被解析出来，拿到的是 `null`。

### 7.4.3 querySelector 与 querySelectorAll

用 CSS 选择器获取元素，**日常用得最多**：

```js
document.querySelector('#div1');          // id 为 div1 的元素
document.querySelector('.c');             // 第一个类名为 c 的元素
document.querySelectorAll('.c');          // 所有类名为 c 的元素
document.querySelectorAll('div ul li a'); // 和 CSS 写法完全一样
```

`querySelector` **只返回第一个**匹配的元素，想拿全部用 `querySelectorAll`。

### 7.4.4 实时集合与静态集合

`querySelectorAll` 返回的 `NodeList` 是**静态集合**：像一份快照，记录获取当时的节点，DOM 变了它不变。而 `getElementsByXxx` 返回的是**实时集合**：像引用，DOM 一变它就跟着变。

```html
<!-- 浏览器中运行 -->
<ul>
  <li>1</li><li>2</li><li>3</li><li>4</li><li>5</li>
</ul>
<script>
  const live = document.getElementsByTagName('li'); // 实时集合
  const stat = document.querySelectorAll('li');     // 静态集合
  console.log(live.length, stat.length); // 输出: 5 5

  document.querySelector('li').remove(); // 删掉一个 li
  console.log(live.length);              // 输出: 4（实时更新）
  console.log(stat.length);              // 输出: 5（静态，不变）
</script>
```

> [!warning] 注意
> 实时集合有个经典的坑：**一边遍历一边删除**，`length` 不断变化会导致漏删。稳妥做法是先转成真数组 `[...集合]` 或 `Array.from(集合)` 再遍历。另外 `NodeList` 自带 `forEach`，`HTMLCollection` 没有。

### 7.4.5 该用哪种方式获取

如果元素有 id，**优先用 `getElementById`**——只找一个，效率最高（类比数据库的索引查找）。但也不是到处都要用 id：需要按复杂关系筛选元素、或元素层级很深时，`querySelector` / `querySelectorAll` 写起来最方便。一个常规网页元素数量有限，知道 id 查更快就够了。

### 7.4.6 id 会成为 window 的属性

**有 id 的元素会自动成为 `window` 的属性，而且是一个实时的单对象。** 既然是 `window` 的属性，就可以像全局变量一样直接使用。看起来方便，其实是**很糟糕的设计**：

1. **命名冲突**：它在全局，如果某天定义了一个同名变量（可能是自己写的，也可能是引入的第三方库里的），元素就用不了了。
2. **实时性**：直接使用 `div2` 时，如果其他代码把元素删掉了，再访问 `div2` 就访问不到了——对象都没了，想把它加回页面也无从下手。

```html
<!-- 浏览器中运行 -->
<div id="div1">div1</div>
<div id="div2">div2</div>
<script>
  console.log(window.div1.textContent); // 输出: div1（不推荐这样用）
  console.log(div2.textContent);        // 输出: div2

  const box2 = document.getElementById('div2'); // 推荐：先获取再存变量
  box2.remove();                        // 别处代码把元素删了
  console.log(window.div2);             // 输出: undefined（全局属性跟着消失）
  console.log(box2.textContent);        // 输出: div2（自己保存的对象还在）
  document.body.appendChild(box2);      // 随时能加回页面
</script>
```

结论：**有 id 也用 `getElementById` 获取并保存到变量里再用**。

**除了 `getElementById`、`getElementsByName`，其余获取方法都可以在元素节点上调用**，表示只在这个元素内部查询：

```html
<!-- 浏览器中运行 -->
<ul>
  <li><a href="#">a1</a><a href="#">a2</a></li>
  <li><a href="#">a3</a></li>
</ul>
<script>
  const li = document.querySelectorAll('li')[0];
  console.log(li.getElementsByTagName('a').length); // 输出: 2
</script>
```

## 7.5 节点关系

### 7.5.1 父子兄弟节点

DOM 是一棵树，每个节点都有父节点、子节点、兄弟节点：

```text
                 parentNode（父节点）
                       ↑
previousSibling ←  当前节点  → nextSibling
（上一个兄弟）          ↓        （下一个兄弟）
        firstChild / lastChild / childNodes
        （第一个 / 最后一个 / 所有子节点）
```

**注意：文本也是节点，注释也是节点。** 所以 `ul.firstChild` 拿到的往往不是 `li`，而是 `ul` 与 `li` 之间那段空白（换行、缩进）形成的**文本节点**。

```html
<!-- 浏览器中运行 -->
<ul>
  <!-- 注释 -->
  <li>1</li>
  <li>2</li>
</ul>
<script>
  const ul = document.querySelector('ul');
  console.log(ul.firstChild.nodeName);                          // 输出: #text（空白）
  console.log(ul.firstChild.nextSibling.nodeName);              // 输出: #comment
  console.log(ul.firstChild.nextSibling.nextSibling.nodeName);  // 输出: #text（空白）
  console.log(ul.childNodes.length); // 输出: 7（文本、注释都在里面）
</script>
```

空白文本和注释节点基本没用，所以这些属性了解即可。

### 7.5.2 只取元素节点

**在属性名里加上 `Element` 就只取元素节点：**

| 所有节点 | 只含元素节点 |
|---|---|
| `parentNode` | `parentElement` |
| `childNodes` | `children` |
| `firstChild` / `lastChild` | `firstElementChild` / `lastElementChild` |
| `previousSibling` / `nextSibling` | `previousElementSibling` / `nextElementSibling` |
| `tagName`（仅元素有） | — |

```html
<!-- 浏览器中运行 -->
<ul>
  <!-- 注释 -->
  <li>1</li>
  <li>2</li>
</ul>
<script>
  const ul = document.querySelector('ul');
  console.log(ul.firstElementChild.textContent); // 输出: 1
  console.log(ul.children.length);               // 输出: 2
  console.log(ul.nextElementSibling);            // 输出: null
</script>
```

> [!note] 补充
> 父节点本来就是元素节点（文本、注释里不可能再嵌套元素），所以 `parentNode` 和 `parentElement` 一般效果相同——**根节点除外**：`html` 的父节点是文档节点 `document`，不是元素节点，此时 `parentElement` 返回 `null`。

> [!warning] 注意
> `tagName` 只对**元素**有效，返回的标签名是**大写**的；`nodeName` 更通用，对任意节点都能用（元素节点同样返回大写）。

## 7.6 事件初步与元素内容

### 7.6.1 注册事件

- **元素事件**：某个元素上发生的一件事，通常由用户触发，比如点击、悬停、按键。
- **事件处理程序**：事件发生后要执行的函数。
- 两者默认**没有关联**，要**注册事件**把它们绑起来。

DOM 对象里有一组以 `on` 开头的属性（`on` 就是"当……发生的时候"），比如 `onclick`。**把一个函数赋值给对应的事件属性，就叫注册事件**。这个函数不需要我们主动调用，浏览器监听到事件会**自动调用**它。

```html
<!-- 浏览器中运行 -->
<button id="btn">来点我呀</button>
<script>
  const btn = document.getElementById('btn');
  let count = 0;
  btn.onclick = function () {
    count++;
    console.log('点击了', count, '次');
  };
  btn.click(); // 模拟点击一次  → 输出: 点击了 1 次
</script>
```

> [!warning] 注意
> 赋值的是**函数本身**，不是 `fn()` 的调用结果。写成 `btn.onclick = fn()` 会在注册时立刻执行一次，并把返回值（通常是 `undefined`）赋给 `onclick`。

### 7.6.2 事件处理函数里的 this

在事件处理函数里打印 `this` 会发现：**`this` 指向触发事件的元素**（也就是这个按钮）。

```html
<!-- 浏览器中运行 -->
<button id="btn">来点我呀</button>
<script>
  const btn = document.getElementById('btn');
  btn.onclick = function () {
    console.log(this === btn); // 输出: true，this 就是触发事件的按钮
  };
  btn.click();
</script>
```

### 7.6.3 元素内容：innerHTML / innerText / textContent

| 属性 | 获取 | 设置 |
|---|---|---|
| `innerHTML` | 元素内部的 **HTML 文本**（含标签） | 字符串里的标签会被解析成元素 |
| `innerText` | 元素内部**当前可见**的文本（标签、被 CSS 隐藏的部分都拿不到） | 作为纯文本显示，标签符号转成 HTML 实体 |
| `textContent` | 去掉所有 HTML 标签后的**全部文本**（换行、空白、`<script>` 里的代码也算） | 作为纯文本显示 |

这三个属性比 `nodeValue` 方便多了——`nodeValue` 还得先拿到文本节点。

```html
<!-- 浏览器中运行 -->
<div id="box">你好，<b>世界</b><span style="display: none">（隐藏）</span></div>
<div id="d1"></div>
<div id="d2"></div>
<script>
  const box = document.getElementById('box');
  console.log(box.innerHTML);   // 输出: 你好，<b>世界</b><span style="display: none">（隐藏）</span>
  console.log(box.textContent); // 输出: 你好，世界（隐藏）（含被隐藏的内容）
  console.log(box.innerText);   // 输出: 你好，世界（不含被隐藏的内容）

  document.getElementById('d1').innerHTML = '<h1>123</h1>'; // 解析成标题元素
  document.getElementById('d2').innerText = '<h1>123</h1>'; // 原样显示文字
  console.log(document.getElementById('d2').innerHTML);     // 输出: &lt;h1&gt;123&lt;/h1&gt;
</script>
```

> [!warning] 注意
> 用 `innerHTML` 插入**用户输入**的内容，可能被注入恶意脚本（XSS 攻击），例如 `<img src=x onerror="alert(1)">`。展示用户输入的纯文本时，请用 `textContent`。

## 7.7 元素属性

### 7.7.1 标准属性与自定义属性

- **标准属性**（固有属性）：标准里规定好的，比如 `input` 的 `value`、`type`。
- **自定义属性**：标准里没有的，比如给 `div` 写一个 `value`（`div` 本来没有 `value`）。

**标准属性用"DOM 对象直接点属性名"获取和设置；自定义属性这样取不到，结果是 `undefined`。**

```html
<!-- 浏览器中运行 -->
<div value="abc">div</div>
<input type="text" value="默认内容">
<button id="getText">获取输入框内容</button>
<script>
  const input = document.querySelector('input');
  const div = document.querySelector('div');

  document.querySelector('#getText').onclick = function () {
    console.log(input.value); // 输出: 默认内容（标准属性）
    console.log(input.type);  // 输出: text
    console.log(div.value);   // 输出: undefined（div 的 value 是自定义属性）
  };
  document.querySelector('#getText').click();

  input.value = '';                 // 设置：清空输入框
  input.placeholder = '请输入账号'; // 设置提示文字
  console.log(input.value === '', input.placeholder); // 输出: true 请输入账号
</script>
```

再举个例子——点击图片切换下一张。**任何元素都有点击事件**，不只是按钮：

```html
<!-- 浏览器中运行，同目录准备 1.png、2.png -->
<img src="1.png" alt="图片">
<script>
  let i = 1;
  const img = document.querySelector('img');
  img.onclick = function () {
    i++;
    if (i > 2) i = 1;
    img.src = i + '.png';                  // 直接设置 src 属性
    console.log(img.getAttribute('src'));  // 输出: 2.png（再点一次输出 1.png）
  };
  img.click();
</script>
```

### 7.7.2 点属性名的几个坑

**1. 标准属性有默认值**（就像 CSS 属性一样）。输入框不写 `value`，取到的是空字符串。

**2. 布尔属性**：如复选框的 `checked`，可以只写属性名（写了表示选中）。对应 DOM 属性的值是 `true` / `false`，也可以直接改：改成 `false` 取消勾选，改成 `true` 勾上。

**3. 映射属性值**：有些表单元素本身没有某个属性，但依然能通过它访问或设置对应的值。

- `select.value`：获取的是**选中 `option` 的 `value`**；设置 `select.value = '2'`，`value` 为 `2` 的选项就被选中。这就是 `option` 的 `value` 的用途——**内容用于显示，`value` 为了方便程序处理**。
- `textarea.value`：多行文本框的内容直接写在元素里，它本身没有 `value` 属性，但为了方便也支持用 `value` 读写。

**4. 保留字冲突**：某些 HTML 属性名与 JS 的关键字冲突，不能直接用点语法：

- `class`：ES6 引入了 `class` 关键字，与 HTML 的 `class` 冲突，`div.class` 取不到，要用 **`className`**。
- `for`：`label` 的 `for` 属性与 JS 的 `for` 冲突，要用 **`htmlFor`**。

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head><meta charset="UTF-8"><title>属性注意事项</title></head>
<body>
  <input type="text">
  <input type="checkbox" id="agree">
  <label for="agree">同意协议</label>
  <select>
    <option value="1">北京</option>
    <option value="2">上海</option>
    <option value="3" selected>广州</option>
  </select>
  <textarea>多行文本内容</textarea>
  <div class="div">div</div>
  <script>
    const text = document.querySelector('input[type=text]');
    console.log(text.value === '');          // 输出: true（没写 value，默认空字符串）

    const checkbox = document.querySelector('input[type=checkbox]');
    console.log(checkbox.checked);           // 输出: false
    checkbox.checked = true;                 // 勾上

    const select = document.querySelector('select');
    console.log(select.value);               // 输出: 3（选中项 option 的 value）
    select.value = '2';                      // 选中"上海"
    console.log(select.options[select.selectedIndex].textContent); // 输出: 上海

    const textarea = document.querySelector('textarea');
    console.log(textarea.value);             // 输出: 多行文本内容

    const div = document.querySelector('div');
    console.log(div.class);                  // 输出: undefined
    console.log(div.className);              // 输出: div
    div.className = 'box';

    const label = document.querySelector('label');
    console.log(label.for);                  // 输出: undefined
    console.log(label.htmlFor);              // 输出: agree
    label.htmlFor = 'xxx';                   // 改了之后点文字就不能勾选复选框了
  </script>
</body>
</html>
```

### 7.7.3 getAttribute / setAttribute / removeAttribute

这组方法**既能获取标准属性，也能获取自定义属性**：

- `元素.getAttribute(名)`：只能获取**代码里明确写了**的属性，没写返回 `null`（即使是有默认值的标准属性）；而且只能拿到**写在代码里的值**——用户在页面上改了输入框内容，`getAttribute('value')` 拿到的仍是原来的值。
- `元素.setAttribute(名, 值)`：改的是**标签代码上的属性**。对输入框而言，用户改过内容之后再 `setAttribute('value', ...)`，代码里变了，但输入框显示的内容不变——它和输入框当前的 `value` **没有直接关系**。
- `元素.removeAttribute(名)`：删除属性，比如删掉图片的 `src`，图片就没了。

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head><meta charset="UTF-8"><title>getAttribute</title></head>
<body>
  <input type="text" value="原始值">
  <img src="1.png" alt="图片">
  <div a="1" b="2">div</div>
  <script>
    const input = document.querySelector('input');
    console.log(input.getAttribute('type'));  // 输出: text
    console.log(input.getAttribute('name'));  // 输出: null（代码里没写）

    input.value = '用户输入的新内容';           // 相当于用户在页面上改了内容
    console.log(input.getAttribute('value')); // 输出: 原始值（只反映代码里写的）
    input.setAttribute('value', 'abc');       // 代码里变了
    console.log(input.value);                 // 输出: 用户输入的新内容（显示不变）

    const img = document.querySelector('img');
    img.setAttribute('src', '2.png');         // 切换图片
    img.removeAttribute('src');               // 删除 src，图片就没了

    const div = document.querySelector('div');
    console.log(div.a);                       // 输出: undefined
    console.log(div.getAttribute('a'), div.getAttribute('b')); // 输出: 1 2
  </script>
</body>
</html>
```

这组方法用在标准属性上行为复杂（`value` 的"代码值"与"当前值"就是典型），**不推荐**；它们最适合用在自定义属性上。

### 7.7.4 data- 前缀与 dataset

HTML5 建议自定义属性统一加 `data-` 前缀。好处是**好阅读**——一眼就知道它是自定义属性（比如 `div` 上的 `value`，第一眼还以为是标准属性）。

更方便的读取方式是 **`dataset`**（data 是数据，set 是集合，即"数据集合"）：它是一个对象，里面是全部带 `data-` 前缀的属性，属性名是**去掉前缀后**的名字。

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head><meta charset="UTF-8"><title>dataset</title></head>
<body>
  <div data-a="1" data-b="2" data-value="v" data-a-bb-cc-11-dd="x">div</div>
  <script>
    const div = document.querySelector('div');

    console.log(div.getAttribute('data-a')); // 输出: 1
    console.log(div.dataset.a, div.dataset.b, div.dataset.value); // 输出: 1 2 v

    div.dataset.value = 'new';                    // 修改
    console.log(div.getAttribute('data-value'));  // 输出: new

    console.log(Object.keys(div.dataset));
    // 输出: [ 'a', 'b', 'value', 'aBbCc-11Dd' ]
    // 连字符转小驼峰，但"连字符 + 数字"的部分不变

    div.dataset.abc = 123;                        // 新增，自动补上 data- 前缀
    console.log(div.getAttribute('data-abc'));    // 输出: 123

    delete div.dataset.abc;                       // 删除
    console.log(div.hasAttribute('data-abc'));    // 输出: false
  </script>
</body>
</html>
```

> [!warning] 注意
> `dataset` 里的值**都是字符串**，数字要自己转换（如 `Number(div.dataset.a)`）。
> 另外 `data-a-bb-cc-11-dd` 对应的键是 `aBbCc-11Dd` 这样一个**带连字符的键**，用点语法访问不了，得写 `div.dataset['aBbCc-11Dd']`。自定义属性命名尽量避开"连字符紧挨数字"这种形式。

## 7.8 增删改节点

### 7.8.1 创建元素

`document.createElement('元素名')`（大小写都可以）返回一个元素对象。**注意：它现在只是内存里的一个对象，还没有添加到页面上。**

```html
<!-- 浏览器中运行 -->
<ul id="u1"><li>苹果</li></ul>
<script>
  const u1 = document.getElementById('u1');
  const li = document.createElement('li');
  li.innerText = '葡萄';
  u1.append(li);                    // 加到页面上
  u1.append(li);                    // 再加一次：同一个对象，没有效果
  console.log(u1.children.length);  // 输出: 2

  u1.append(document.createElement('li')); // 新对象才行，长度变成 3
  console.log(u1.children.length);  // 输出: 3
</script>
```

> [!note] 补充
> 想做属性、注释、文本节点也有对应的 `create...` 方法（`createAttribute`、`createComment`、`createTextNode`），但都不常用。真正常用的是下面这个文档片段。

### 7.8.2 添加元素：appendChild 与 append

两者都是把节点作为**子节点**加到父节点**末尾**：

- `父.appendChild(节点)`：只能添加**一个**，且只能传**节点对象**；
- `父.append(节点1, 节点2, ..., '字符串')`：可以添加**多个**，还能添加字符串（作为文本节点加进去）。

**添加已在页面上的元素，是移动而不是复制。** 一个元素就是一个对象，它要么在这里、要么在那里，不可能同时出现在两个位置。

```html
<!-- 浏览器中运行 -->
<ul id="u1"><li>苹果</li><li>香蕉</li><li id="li3">番茄</li><li>橙子</li></ul>
<ul id="u2"><li>白菜</li></ul>
<script>
  const u1 = document.getElementById('u1');
  const u2 = document.getElementById('u2');

  const li = u1.children[2];
  u2.appendChild(li);                                  // 移动
  console.log(u1.children.length, u2.children.length); // 输出: 3 2
  u1.appendChild(li);                                  // 再加回去
  console.log(u1.children.length, u2.children.length); // 输出: 4 1

  const li0 = u1.children[0];
  const li1 = u1.children[1];
  u2.append(li0, li1);
  console.log(u2.children.length); // 输出: 3

  u2.append(...u1.children);       // 展开运算符把伪数组打散
  console.log(u1.children.length); // 输出: 0（全移下来了）

  u2.append('一段文本');            // 字符串会变成文本节点
  console.log(u2.lastChild.nodeName); // 输出: #text
  // u2.appendChild('一段文本');     // 会报错：appendChild 只能传节点对象
</script>
```

### 7.8.3 复制元素：cloneNode

`节点.cloneNode(deep)`：

- 不传参或传 `false`：**浅拷贝**，保留标签和所有属性，**内容为空**；
- 传 `true`：**深拷贝**，连同所有子节点、子孙节点一起拷贝。

克隆得到的是**新对象**，加到别处时原位置不受影响。

```html
<!-- 浏览器中运行 -->
<li id="li3">番茄</li>
<script>
  const li = document.getElementById('li3');
  console.log(li.cloneNode().outerHTML);     // 输出: <li id="li3"></li>
  console.log(li.cloneNode(true).outerHTML); // 输出: <li id="li3">番茄</li>
</script>
```

> [!warning] 注意
> `id` 在页面上必须唯一。深拷贝一个带 `id` 的元素并放回页面，就会出现两个相同 id，实际开发中克隆后应修改或移除它的 id。

### 7.8.4 插入：insertBefore

`append` / `appendChild` 只能加到末尾。`父.insertBefore(要插入的节点, 参照子节点)` 可以把节点插到某个**子节点前面**。

**没有"在之后插入"的方法**，但可以做到：插到某元素之后，就是插到它的**下一个兄弟元素之前**。如果目标本来就是最后一个，它的 `nextElementSibling` 是 `null`——第二个参数**传 `null` 就表示插到末尾**。

```html
<!-- 浏览器中运行 -->
<ul id="u1"><li>苹果</li><li>香蕉</li><li>番茄</li><li>西瓜</li></ul>
<ul id="u2"><li>白菜</li><li>萝卜</li><li>茄子</li></ul>
<script>
  const u1 = document.getElementById('u1');
  const u2 = document.getElementById('u2');
  const show = ul => [...ul.children].map(li => li.textContent).join(' ');

  // 把 u1 的番茄插入到 u2 的茄子前面
  const res = u2.insertBefore(u1.children[2], u2.children[2]);
  console.log(res.textContent); // 输出: 番茄（返回被操作的元素）
  console.log(show(u2));        // 输出: 白菜 萝卜 番茄 茄子

  // 插入到番茄之后 = 插入到番茄的下一个兄弟元素之前
  u2.insertBefore(u1.children[2], u2.children[2].nextElementSibling);
  console.log(show(u2));        // 输出: 白菜 萝卜 番茄 西瓜 茄子

  // 插到最后：传 null
  console.log(u2.lastElementChild.nextElementSibling); // 输出: null
  u2.insertBefore(u1.firstElementChild, null);
  console.log(show(u2));        // 输出: 白菜 萝卜 番茄 西瓜 茄子 苹果
  console.log(show(u1));        // 输出: 香蕉
</script>
```

> [!note] 补充
> 这些操作元素的方法**大多会返回被操作的元素**，可以拿着它继续链式调用：`insertBefore`、`appendChild` 都返回被插入的节点，但 **`append` 返回 `undefined`**。
> 较新的 API 还有 `父.prepend(...)`（插到父元素内部最前）、`元素.before(...)`、`元素.after(...)`（插到元素自身前、后）。

### 7.8.5 替换

- `父.replaceChild(新节点, 被替换的子节点)`：替换子节点，**返回被替换掉的节点**（还想用它就用变量接住）。
- `父.replaceChildren(节点1, 节点2, ..., '字符串')`：**把所有子节点全部换掉**，可以传多个节点或字符串。
- `元素.replaceWith(节点或字符串...)`：不是替换子节点，而是把**整个元素自身**换掉。

```html
<!-- 浏览器中运行 -->
<ul id="u1"><li>苹果</li><li>香蕉</li><li>番茄</li></ul>
<ul id="u2"><li>白菜</li><li>萝卜</li><li>茄子</li></ul>
<ul id="u3"><li>土豆</li></ul>
<script>
  const u1 = document.getElementById('u1');
  const u2 = document.getElementById('u2');
  const u3 = document.getElementById('u3');

  const old = u2.replaceChild(u1.children[2], u2.children[2]);
  console.log(old.textContent);            // 输出: 茄子（被换下来的）
  console.log(u2.children[2].textContent); // 输出: 番茄

  u2.replaceChildren(...u1.children);
  console.log(u2.children.length, u1.children.length); // 输出: 2 0

  u2.replaceChildren('文本1', '文本2'); // 也能传字符串
  console.log(u2.childNodes.length, u2.children.length); // 输出: 2 0

  u3.replaceWith('u3 被替换了', '！');
  console.log(document.getElementById('u3')); // 输出: null
</script>
```

### 7.8.6 删除

- `元素.remove()`：删除**自己**；
- `父.removeChild(子节点)`：删除**子节点**，并**返回被删除的元素**。

**删除的只是页面上的内容，对象还在内存里**：

- 通过 id 直接访问的元素（`window` 属性）删除后就访问不到了；
- 用 `getElementById` 获取并保存到变量里的对象，删除后仍**可以继续修改，也可以随时加回页面**；
- 没有保存到变量里的，删除后会作为**垃圾被回收**，就真的没了。

```html
<!-- 浏览器中运行 -->
<h3>水果</h3>
<ul id="u1"><li>苹果</li><li>香蕉</li><li>橙子</li></ul>
<h3>蔬菜</h3>
<ul id="u2"><li>白菜</li></ul>
<script>
  const u1 = document.getElementById('u1');
  const u2 = document.getElementById('u2');

  u1.remove();
  console.log(document.getElementById('u1')); // 输出: null
  u1.append('新加的文本');                     // 内存中的对象还在，可以修改

  // 加回去：放到"蔬菜"标题前面
  document.body.insertBefore(u1, u2.previousElementSibling);
  console.log(u1.lastChild.nodeValue);        // 输出: 新加的文本（修改保留着）

  const removed = u1.removeChild(u1.firstElementChild);
  console.log(removed.textContent);           // 输出: 苹果
  console.log(u1.children.length);            // 输出: 2
</script>
```

### 7.8.7 批量添加：文档片段 DocumentFragment

需求：往列表里加 100 项。直接循环添加当然能跑，但**每次添加都在改变页面结构**，会导致页面频繁重新渲染（reflow 回流与 repaint 重绘，讲 CSS 时提过）——改 100 次结构就渲染 100 次，效率很低。

更好的做法：先把元素创建好放一边，全部建完后**一次性**加到页面。这就要用到文档片段：

```html
<!-- 浏览器中运行 -->
<ul id="u2"></ul>
<script>
  const u2 = document.getElementById('u2');
  const f = document.createDocumentFragment(); // 文档片段节点
  for (let i = 1; i <= 100; i++) {
    const item = document.createElement('li');
    item.innerText = '水果' + i;
    f.append(item); // 先放进片段，页面上看不到
  }
  u2.append(f);                        // 统一加到页面，只改变一次页面结构
  console.log(u2.children.length);     // 输出: 100
  console.log(f.childNodes.length);    // 输出: 0（片段本身不进页面，里面的节点被移走了）
</script>
```

`document.createDocumentFragment()` 没有参数，返回一个**文档片段节点**。它不显示在页面上，只在创建节点时临时用一下；它也是 DOM 节点，同样有 `append` 等方法。

## 7.9 小案例：列表增删与穿梭框

> 这两个案例的 HTML 和 CSS 都很简单，这里只给出关键结构；所有 JS 都是浏览器代码，把"完整代码"保存为 HTML 文件即可运行。案例把前面学过的获取元素、创建元素、事件、`dataset` 和文档片段全部用了一遍。

### 7.9.1 列表项的渲染与删除

页面上有一个 `ul` 列表，和一个准备好的数组。要求：把数组内容渲染成列表项，每一项后面带一个删除按钮，点击后删除该项。

思路：先用 `forEach` 循环数组，每拿到一项，就把它做成 `li` 加到 `ul` 里。但先思考一个问题：**"添加一个列表项"这个操作，是不是只有循环渲染数组时才需要？** 不是。页面上还有一个"添加"按钮，输入内容点击添加时也要加一项。所以**把添加操作单独抽成函数** `addItem(text)`（需要传一个文本进来），循环里每项调用一次，添加按钮也调用它。这个函数只需要考虑一件事：怎么把一段文本做成 `li` 加进列表。

```js
const list = document.getElementById('list');

/** 添加一个列表项 */
function addItem(text) {
  const li = document.createElement('li');
  li.innerText = text;

  const btn = document.createElement('button');
  btn.innerText = '删除';
  btn.className = 'deleteBtn';   // class 是关键字，属性名要写 className
  btn.onclick = function () {
    li.remove();                 // 删的就是它所在的 li，闭包里直接拿到
  };

  li.append(btn);                // 按钮放进 li
  list.append(li);               // li 放进列表
}

const items = ['苹果', '香蕉', '橙子'];
items.forEach(function (item) {
  addItem(item);
});
```

几个要点：

- 要加到列表里，先要拿到 `ul` 对象，它有 id，用 `getElementById` 获取并赋给 `list`。这也是 `script` 要写在 `body` **最后**的原因：确保页面元素在 JS 执行之前都加载完成了；写在前面，元素还没加载就去获取，获取到的就是 `null`。
- 删除按钮有专门的样式 `deleteBtn`，创建元素时要把类名加上。`class` 与关键字冲突，所以用 `className`（见 7.7.2）。
- 点击删除要删的是它所在的 `li`，而 `li` 就在上面刚创建，所以直接 `li.remove()` 即可（见 7.8.6）。
- 最后顺序是：先把按钮 `append` 进 `li`，再把 `li` `append` 进 `list`。保存刷新，数组项都渲染出来了，点删除也能正常删掉。

### 7.9.2 清空列表与添加项目

**清空**比较简单：要清空列表，先要有列表对象。`list` 前面已经获取过了，既然多处要用，就放在函数外面。再获取清空按钮 `clearBtn` 并注册点击事件，把列表内容改成空字符串即可（列表里是 HTML 元素，所以用 `innerHTML`）：

```js
const clearBtn = document.getElementById('clearBtn');
clearBtn.onclick = function () {
  list.innerHTML = '';
};
```

**添加**：先获取添加按钮 `addBtn`（id 为 `addBtn`）并注册点击事件。点击时读取输入框（id 为 `itemInput`）的内容，**有内容才添加**，添加完把输入框清空。输入框对象一开始是写在点击事件函数里面、每次点击都重新获取的，后面再优化成下面这样，只获取一次：

```js
const addBtn = document.getElementById('addBtn');
const itemInput = document.getElementById('itemInput'); // 输入框对象只获取一次，放在事件外
addBtn.onclick = function () {
  const text = itemInput.value.trim(); // trim 去掉两端空格，防止用户手误输入空白
  if (text === '') {
    return;                            // 空内容不添加，直接结束
  }
  addItem(text);
  itemInput.value = '';                // 添加完清空输入框
};
```

> [!tip] 技巧
> 输入框对象不需要每次点击都重新获取：把它放在事件函数外面，点击时只读取它的 `value`（值会变，对象不会变），效率更高一些。

**完整代码**：

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <title>列表增删</title>
  <style>
    li { margin: 6px 0; }
    .deleteBtn { margin-left: 10px; color: #fff; background: #e55; border: none; cursor: pointer; }
  </style>
</head>
<body>
  <input id="itemInput" type="text" placeholder="输入内容">
  <button id="addBtn">添加</button>
  <button id="clearBtn">清空</button>
  <ul id="list"></ul>

  <!-- script 放在 body 最后，确保上面的元素都已经加载 -->
  <script>
    const list = document.getElementById('list');
    const clearBtn = document.getElementById('clearBtn');
    const addBtn = document.getElementById('addBtn');
    const itemInput = document.getElementById('itemInput');

    /** 添加一个列表项 */
    function addItem(text) {
      const li = document.createElement('li');
      li.innerText = text;

      const btn = document.createElement('button');
      btn.innerText = '删除';
      btn.className = 'deleteBtn';
      btn.onclick = function () {
        li.remove();
      };

      li.append(btn);
      list.append(li);
    }

    // 初始数据渲染到页面
    ['苹果', '香蕉', '橙子'].forEach(function (item) {
      addItem(item);
    });

    // 清空
    clearBtn.onclick = function () {
      list.innerHTML = '';
    };

    // 添加
    addBtn.onclick = function () {
      const text = itemInput.value.trim();
      if (text === '') return;
      addItem(text);
      itemInput.value = '';
    };
  </script>
</body>
</html>
```

### 7.9.3 穿梭框：moveItems(from, to)

穿梭框由左右两个 `select` 列表（加了 `multiple`，可以多选）和中间 4 个按钮组成：把选中的移到另一边、把全部移到另一边，两个方向，共 4 个按钮。

最直观的写法是先通过 id（`toRight`、`toLeft`、`allToRight`、`allToLeft`）获取 4 个按钮，分别注册点击事件。但这 4 个按钮点击后做的事情是一样的——**移动选项**，只是移动的内容和方向不同。所以把"移动"单独写成一个函数 `moveItems`，不要写四遍。它至少需要两个参数：从哪个列表移出（`fromList`），移到哪个列表（`toList`）。

先实现最简单的一步：把 `fromList` 里的**所有**子元素移到 `toList`，所以要循环 `fromList`，把每一项 `toList.append(item)`（`fromList` 可能是伪数组，所以循环前先转成真数组；参数既可以传列表元素的 `children`，也可以传一个数组）。下面的写法已经用文档片段优化过：一开始是直接 `toList.append(item)`，后来改成每项先加到片段 `f` 里，循环完再一次性加进 `toList`，避免每循环一次就改一次页面结构：

```js
/**
 * 移动列表项
 * @param {ArrayLike} fromList 要移出的选项（可能是伪数组）
 * @param {HTMLElement} toList 移入的列表
 */
function moveItems(fromList, toList) {
  const f = document.createDocumentFragment(); // 文档片段：避免每次循环都改一次页面结构
  Array.from(fromList).forEach(function (item) {
    item.selected = false;   // 移动之后没必要保持选中状态
    f.append(item);
  });
  toList.append(f);
}
```

- `fromList` 可能是**伪数组**，循环前先用 `Array.from` 转成真数组再 `forEach`。
- 移动后选中状态没必要保持，把每项的 `selected` 改成 `false`。这是测试"移动全部"之后发现的小细节：不改的话，移过去的选项还保持着选中。
- 用文档片段（见 7.8.7）先把元素都放进去，最后一次性加到 `toList`。

> [!note] 补充
> 这里转真数组还有一个更实际的原因：`children` 是**实时集合**（见 7.4.4）。循环中每把一个元素移走，集合就少一项，直接按下标遍历会漏掉元素。转成真数组相当于先拍了一张"快照"，再逐个处理就安全了。

然后分别给 4 个按钮注册事件，目标就是得到 `fromList` 和 `toList`。`toList` 好办：向右移就是右边的 `list2`，向左移就是左边的 `list1`，所以两个列表先在前面获取好。"移动全部"的 `fromList` 也好办，就是列表里所有的子元素，保存后"移动全部"就实现了：

```js
const list1 = document.getElementById('list1');
const list2 = document.getElementById('list2');
// 移动全部：fromList 就是列表的全部子元素；toList 向右就是 list2，向左就是 list1
document.getElementById('allToRight').onclick = function () {
  moveItems(list1.children, list2);
};
document.getElementById('allToLeft').onclick = function () {
  moveItems(list2.children, list1);
};
```

### 7.9.4 移动选中项：selectedOptions

"移动选中"的 `fromList` 是**选中的那些选项**。你可以先想想怎么获取。

**第一种方式**：循环所有 `option`（`list1.children` 是伪数组，先转成真数组），挑出 `selected` 为 `true` 的，`push` 到一个事先定义好的空数组里：

```js
document.getElementById('toRight').onclick = function () {
  const selected = [];
  Array.from(list1.children).forEach(function (item) {
    if (item.selected) {
      selected.push(item);
    }
  });
  moveItems(selected, list2);   // 第一个参数传数组，选中的选项被移走
};
```

测试一下选中一个、选中两个都能正常移动，说明逻辑没问题；"向左移"同理，只是改成获取 `list2`。但**获取下拉列表的选中项居然要用这么原始的方法，肯定不合理**。`select` 对象有专门的属性：

- `select.selectedOptions`：所有被选中的选项；
- `select.options`：所有选项（效果与 `children` 一样）。

```js
console.log(list1.selectedOptions); // 选中的选项
console.log(list1.options);         // 全部选项
```

循环、数组统统可以不要了。因此 `moveItems` 的第一个参数可以直接传"要移动的选项集合"：

```js
document.getElementById('toRight').onclick = function () {
  moveItems(list1.selectedOptions, list2);
};
document.getElementById('toLeft').onclick = function () {
  moveItems(list2.selectedOptions, list1);
};
// 移动全部时传 options
document.getElementById('allToRight').onclick = function () {
  moveItems(list1.options, list2);
};
document.getElementById('allToLeft').onclick = function () {
  moveItems(list2.options, list1);
};
```

> [!note] 补充
> `selectedOptions` 和 `options` 返回的都是 `HTMLCollection`（伪数组、**实时集合**）：选项被移走，集合马上跟着变化，这正是 `moveItems` 里必须先 `Array.from` 转成真数组的原因，否则循环到一半集合就缩水了。

### 7.9.5 统一注册事件：data-from / data-to

现在每个按钮的事件函数结构都一样，都是在调用 `moveItems`。能不能不写 4 个函数？可以：**获取所有按钮，循环统一注册**。

按钮都放在一个有 `buttons` 类的父元素下，用 `querySelectorAll` 通过父元素获取其中的 `button`，就用不上按钮的 id 了（前面的 4 个函数和按钮对象都可以删掉）：

```js
const buttons = document.querySelectorAll('.buttons button');
buttons.forEach(function (btn) {
  btn.onclick = function () {
    // 这里需要 from 和 to，但每个按钮不一样，怎么得到？
  };
});
```

> [!note] 补充
> `querySelectorAll` 返回的 `NodeList` 是伪数组，但现代浏览器里它自带 `forEach`（这是 DOM 标准给 `NodeList` 加的，不是数组的方法），所以**不需要先转成真数组**。

之前每个按钮单独定义，我们自然知道它的 `from` 和 `to`；现在统一定义，每个按钮的 `from`、`to` 不同，怎么区分？用学过的**自定义属性**：把 `from` 和 `to` 写到每个按钮的 `data-*` 属性里，属性值写对应列表的 id：

```html
<div class="buttons">
  <button data-from="list1" data-to="list2">&gt;</button>
  <button data-from="list2" data-to="list1">&lt;</button>
  <button data-from="list1" data-to="list2" class="all">&gt;&gt;</button>
  <button data-from="list2" data-to="list1" class="all">&lt;&lt;</button>
</div>
```

事件函数里按按钮的 `dataset` 找到两个列表。例如点第一个按钮，`dataset.from` 是 `'list1'`，用它做 id 就找到了左边的列表：

```js
const fromList = document.getElementById(btn.dataset.from);
const toList = document.getElementById(btn.dataset.to);
```

但这样传给 `moveItems` 的，不管点哪个按钮都是**整个 `select` 元素**，所以还要区分"移动选中"和"移动全部"。给 `moveItems` 加第三个参数 `moveAll`，函数内部判断：

```js
function moveItems(fromList, toList, moveAll) {
  // 移动全部用 options，否则用 selectedOptions
  const list = moveAll ? fromList.options : fromList.selectedOptions;
  const f = document.createDocumentFragment();
  Array.from(list).forEach(function (item) {
    item.selected = false;
    f.append(item);
  });
  toList.append(f);
}
```

调用时第三个参数怎么得到？给两个"移动全部"的按钮加一个类名 `all`，判断按钮的类名里有没有 `all`。事件函数由按钮触发，所以 `this` 就是按钮。

**不推荐的写法**：`this.className.includes('all')`。`className` 是字符串，别的类名里也可能刚好包含 `all`（如 `small`），会被误判。

**推荐的写法**：`classList.contains`。`classList` 也是伪数组，写在 `class` 里的类名都在里面。可以在控制台试一下：`document.querySelector('.buttons').lastElementChild.classList.contains('all')` 得到 `true`，传一个不存在的类名得到 `false`（`classList` 还能添加、删除类名，后面讲元素样式时再详细说，见 7.10.1）：

```js
btn.onclick = function () {
  moveItems(fromList, toList, this.classList.contains('all'));
};
```

相比之前"每个按钮单独注册"，现在的代码简洁很多。当然之前的写法可能更容易理解，只是重复逻辑多。

### 7.9.6 穿梭框完整代码

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <title>穿梭框</title>
  <style>
    .box { display: flex; align-items: center; }
    select { width: 120px; height: 160px; }
    .buttons { display: flex; flex-direction: column; margin: 0 10px; }
    .buttons button { margin: 4px 0; }
  </style>
</head>
<body>
  <div class="box">
    <select id="list1" multiple>
      <option>张三</option>
      <option>李四</option>
      <option>王五</option>
      <option>赵六</option>
    </select>
    <div class="buttons">
      <!-- 用 data-from / data-to 记录方向（值是列表 id），类名 all 表示移动全部 -->
      <button data-from="list1" data-to="list2">&gt;</button>
      <button data-from="list2" data-to="list1">&lt;</button>
      <button data-from="list1" data-to="list2" class="all">&gt;&gt;</button>
      <button data-from="list2" data-to="list1" class="all">&lt;&lt;</button>
    </div>
    <select id="list2" multiple></select>
  </div>

  <script>
    /**
     * 移动列表项
     * @param {HTMLSelectElement} fromList 移出的列表
     * @param {HTMLSelectElement} toList 移入的列表
     * @param {boolean} moveAll true 移动全部，false 只移动选中项
     */
    function moveItems(fromList, toList, moveAll) {
      const list = moveAll ? fromList.options : fromList.selectedOptions;
      const f = document.createDocumentFragment(); // 文档片段：只改变一次页面结构
      // 实时集合会随移动而变化，先转成真数组
      Array.from(list).forEach(function (item) {
        item.selected = false; // 移动后取消选中
        f.append(item);
      });
      toList.append(f);
    }

    // 所有按钮统一注册事件
    document.querySelectorAll('.buttons button').forEach(function (btn) {
      btn.onclick = function () {
        const fromList = document.getElementById(this.dataset.from);
        const toList = document.getElementById(this.dataset.to);
        moveItems(fromList, toList, this.classList.contains('all'));
      };
    });
  </script>
</body>
</html>
```

## 7.10 元素样式

### 7.10.1 类样式：className 与 classList

类名改了，只要 CSS 里写了对应样式，元素样式就变了——这是最常用的做法。但用字符串操作 `className` 很麻烦：要判断有没有某个类、还要注意别多出空格。

```html
<!-- 浏览器中运行 -->
<style>
  .box { width: 100px; height: 100px; background: skyblue; }
  .active { background: orange; }
</style>
<div class="box"></div>
<script>
  const div = document.querySelector('div');
  div.onclick = function () {
    if (this.className.search(/\bactive\b/) !== -1) {
      this.className = this.className.replace(/\s?\bactive\b/, '');
    } else {
      this.className += ' active'; // 前面要留空格
    }
    console.log(JSON.stringify(this.className));
  };
  div.click(); // 输出: "box active"
  div.click(); // 输出: "box"
</script>
```

稍微不慎就会造成各种 bug，**不推荐**。用 **`classList`** 就清爽得多——它是一个**控制元素类名的对象**（类似 `dataset`），方法如下：

| 方法 | 作用 |
|---|---|
| `add(类名)` | 添加类名 |
| `remove(类名)` | 移除类名 |
| `contains(类名)` | 判断类名是否存在 |
| `toggle(类名)` | 不存在就添加，存在就移除 |
| `toggle(类名, true)` | 只添加不移除（等价于 `add`） |
| `toggle(类名, false)` | 只移除不添加（等价于 `remove`） |

```html
<!-- 浏览器中运行 -->
<style>
  .box { width: 100px; height: 100px; background: skyblue; }
  .active { background: orange; }
</style>
<div class="box"></div>
<script>
  const div = document.querySelector('div');

  div.classList.add('active');
  console.log(div.className);                   // 输出: box active
  div.classList.remove('active');
  console.log(div.classList.contains('active')); // 输出: false

  div.onclick = function () {
    this.classList.toggle('active'); // 一行替代 if...else
    console.log(this.className);
  };
  div.click(); // 输出: box active
  div.click(); // 输出: box

  div.classList.toggle('active', true);  // 只添加
  div.classList.toggle('active', true);  // 已经有了，不再添加
  console.log(div.className);            // 输出: box active
  div.classList.toggle('active', false); // 只移除
  console.log(div.className);            // 输出: box
</script>
```

> [!warning] 注意
> 判断类名不要用 `className.includes('all')`：元素若有类名 `ball`，同样包含 `all`，会被误判。用 `classList.contains('all')`。

### 7.10.2 读取样式：style 与 getComputedStyle

### 方式一：元素.style（行内样式）

`style` 是标准属性（写行内样式用的），可以直接点出来，返回一个**行内样式对象**。它里面属性很多，但大部分是空的：**获取的是行内样式，不是最终的计算样式——行内写了什么才能拿到什么。**

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head><meta charset="UTF-8"><title>获取样式</title>
  <style>
    .box { width: 100px; height: 100px; }
    .box::before {
      content: ''; display: block; width: 50px; height: 50px; background: green;
    }
  </style>
</head>
<body>
  <div class="box" style="background: red"></div>
  <script>
    const div = document.querySelector('div');

    console.log(div.style.width);              // 输出: ''（宽度写在 <style> 里，不是行内）
    console.log(div.style.background);         // 输出: red
    // console.log(div.style.background-color); // 会报错: color is not defined
    console.log(div.style['background-color']); // 输出: red（中括号取值）
    console.log(div.style.backgroundColor);     // 输出: red（小驼峰）

    const cs = getComputedStyle(div);
    console.log(cs.width);                      // 输出: 100px（计算样式）
    console.log(cs.backgroundColor);            // 输出: rgb(255, 0, 0)
    console.log(getComputedStyle(div, '::before').width); // 输出: 50px（伪元素）
  </script>
</body>
</html>
```

**为什么 `div.style.background-color` 会报错？** 它把 `color` 当成了一个变量，表达式变成了"`div.style.background` 减去 `color`"，于是报"`color` 没有定义"。所以短横线命名的样式名要用**中括号**取值（`div.style['background-color']`），或者改成**小驼峰**（`div.style.backgroundColor`）。

### 方式二：getComputedStyle（计算样式）

`window.getComputedStyle(元素[, 伪元素])` 返回**最终计算样式**，所有 CSS 属性都在里面而且**都有值**——元素要渲染出来，每个 CSS 属性都必须有值，没有的通过继承或初始值算出来。它同样支持简写属性（`.background`）和伪元素（第二个参数传 `'::before'`）。

> [!warning] 注意
> `getComputedStyle` 返回的值都是**带单位的字符串**（颜色统一为 `rgb()` 形式），参与计算前先用 `parseFloat` 转成数字；它返回的对象是**只读**的，不能用来设置样式。

### 7.10.3 设置样式

`元素.style.样式名 = 值`，设置的也是**行内样式**，而且**只能设置行内样式**：

- 样式名用点语法时，多个单词要写**小驼峰**（如 `boxSizing`）；用中括号则可以写短横线。
- **值**是字符串，里面直接写 CSS 原本的写法即可（如 `'border-box'`）。

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head><meta charset="UTF-8"><title>设置样式</title></head>
<body>
  <script>
    const d = document.createElement('div');
    document.body.append(d);

    d.style.border = '10px solid';
    d.style.height = '100px';
    d.style.width = '100px';
    d.style.backgroundColor = 'green';
    d.style.boxSizing = 'border-box'; // 样式名小驼峰，值用短横线
    d.style.borderRadius = '50%';

    console.log(d.getAttribute('style'));
    // 输出: border: 10px solid; height: 100px; width: 100px; background-color: green; box-sizing: border-box; border-radius: 50%;
  </script>
</body>
</html>
```

> [!warning] 注意
> 给 `style` 赋**非法值**（如 `d.style.width = '100'` 不带单位）不会报错，而是被浏览器**静默忽略**——样式不生效时先检查单位。
> 批量设置可以用 `d.style.cssText = '...'`，或 `Object.assign(d.style, { width: '100px', height: '100px' })`。

## 7.11 扑克牌

> 本节是浏览器代码，用到上一节的 `classList`、文档片段、`dataset` 和 `style`。页面里只有两个按钮（排序、洗牌）和一个容器；样式也很简单：容器样式、牌的样式（`card`）、鼠标变手型、选中样式（`check`，选中的牌往上抬一点）。容器相对定位，牌绝对定位，完整版本在 7.11.5。

### 7.11.1 需求分析与准备

先准备好容器，以及三个数组：

```js
const container = document.getElementById('container');
const suits = ['♥', '♠', '♦', '♣']; // 四种花色：红桃、黑桃、方片、梅花
const ranks = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K']; // 点数，A 最小，K 最大
const cards = [];                     // 存放所有扑克牌（DOM 对象）
```

要做的事情：创建 52 张牌、排序、洗牌，另外还有选中和取消选中。思考一个问题：**生成牌的时候，每张牌的位置要计算；排序和洗牌之后，牌的位置要变，又要重新计算。**三个功能都要计算牌的位置，所以把它**单独抽成一个函数** `updatePosition`。

另外，选中牌之后，点击容器空白处要能取消所有选中，所以容器也要单独注册一个点击事件。

总共这么几个功能：

1. `createCards`：创建 52 张牌；
2. `updatePosition`：计算并更新所有牌的位置；
3. 容器的点击事件：取消所有选中；
4. 排序、洗牌。

### 7.11.2 创建 52 张牌

循环花色和点数，把它们两两拼起来就行了：

```js
function createCards() {
  const fragment = document.createDocumentFragment(); // 避免频繁改变页面结构
  suits.forEach(function (suit) {
    ranks.forEach(function (rank) {
      const card = document.createElement('div');
      card.classList.add('card');            // 样式里已经为 card 类设置好了外观
      card.innerText = rank + suit;          // 点数拼接花色
      card.dataset.rank = rank;              // 点数单独存一份，排序时要用
      if (['♥', '♦'].includes(suit)) {
        card.style.color = 'red';            // 红桃和方片是红色
      }
      card.onclick = function () {
        this.classList.toggle('check');      // 选中就取消，没选中就选中
      };
      cards.push(card);                      // 之后还要操作它们，先放进数组
      fragment.append(card);
    });
  });
  updatePosition();                          // 计算位置
  container.append(fragment);
}
```

几个要点：

- 选中样式叫 `check`。`classList.toggle('check')` 有这个类就移除，没有就添加，一句话就实现了"选中、取消"切换（最直观的写法是 `if` 判断有没有这个类再分别 `add` / `remove`，`toggle` 把它合成了一步）。
- 红桃和方片要设置成红色：判断 `['♥', '♦']` 是否包含当前花色，是就把 `color` 改成 `red`。
- 牌之后还要继续操作（排序、洗牌），所以创建时顺手放进 `cards` 数组；为了避免频繁改变页面结构，在函数开头定义文档片段 `fragment`，牌先加进片段，最后一次性加到容器。
- 为什么要 `card.dataset.rank = rank`？因为点数在 `innerText` 里和花色拼在了一起，想单独拿点数很麻烦，不如写成自定义属性（见 7.7.4）。这一行是写排序时才回头补上的。

### 7.11.3 更新位置、取消选中与阻止事件冒泡

**更新位置**：每张牌向后偏移一段距离。`forEach` 的回调有第二个参数 `index`，表示当前元素的下标。样式里牌都是**绝对定位**，所以只需要设置 `left`：下标为 0 的牌 `left` 为 0，下标为 1 的 `left` 为 15（间距），依次排开。

```js
const GAP = 15; // 牌与牌之间的间距
function updatePosition() {
  cards.forEach(function (card, index) {
    card.style.left = index * GAP + 'px'; // 别忘了单位
  });
}
```

在 `createCards` 里调用一下（放在把片段加进容器之前或之后都行，位置只是样式），所有牌就出来了，都可以选中也可以取消。

**点击空白处取消选中**：给容器注册点击事件，找到所有选中的牌，把 `check` 类移除：

```js
container.onclick = function () {
  document.querySelectorAll('.card.check').forEach(function (card) {
    card.classList.remove('check');
  });
};
```

写完这里会发现一个问题：**一张牌都无法选中了**。排查办法是在两个事件函数里分别打印：牌的点击事件里打印 `this.classList`，发现 `check` 确实加上了；取消选中的函数里打印一句"取消"，发现**点击牌的时候它也被打印了**。原因是：**点击牌触发牌自己的点击事件之后，这个事件还会往上传递给它的父元素**（容器），导致容器的点击事件也被触发，刚加上的 `check` 又被移除了。这与前面讲的抛出错误很像——不处理的话，就一层一层往上抛。

既然牌的点击事件已经处理了，就没必要再往父元素传递。事件函数有一个**事件对象参数**（通常写作 `e`），调用 `e.stopPropagation()` 就能**阻止事件冒泡**。"冒泡"就像气泡从水底升到水面：事件从最内层的元素一层层往上传递。

```js
card.onclick = function (e) {
  e.stopPropagation();               // 阻止事件冒泡，不要传给容器
  this.classList.toggle('check');
};
```

现在选中、取消都正常了。

> [!note] 补充
> 事件冒泡和事件对象会在下一章（事件机制）里系统讲解，这里先知道 `e.stopPropagation()` 可以阻止事件往父元素传递即可。

### 7.11.4 排序与洗牌

`cards` 数组已经有了，**排序就是给数组排序**。找到排序按钮（id 为 `sort`）注册点击事件，调用数组的 `sort`。排序的逻辑：花色不考虑，**只按点数排**。

比较函数接收两张牌 `a`、`b`，正常来说返回 `a.dataset.rank - b.dataset.rank` 即可（大于 0 表示 `a` 大，小于 0 表示 `a` 小，等于 0 相等）。但点数有数字也有字母，**字符串不能直接相减**。不过 `ranks` 数组本身就是从 A 到 K 按顺序排的，所以**比较它们在 `ranks` 里的下标**即可：

```js
document.getElementById('sort').onclick = function () {
  cards.sort(function (a, b) {
    return ranks.indexOf(a.dataset.rank) - ranks.indexOf(b.dataset.rank);
  });
  updatePosition(); // 排序只改变了数组里的顺序，页面上要变化，就要重新计算位置
};
```

点击排序，顺序没问题（A 最小、K 最大），但牌叠在一起时有点小问题：层叠关系不对。所以更新位置时顺便设置一下 `zIndex`，**下标越大越在上面**（最后一张最大、在最上面）：

```js
function updatePosition() {
  cards.forEach(function (card, index) {
    card.style.left = index * GAP + 'px';
    card.style.zIndex = index; // 后面的牌盖住前面的牌
  });
}
```

**洗牌**和排序几乎一样（代码直接复制过来，按钮换成 `shuffle`），只是比较函数不再比较：`sort` 的比较函数返回的是负数、正数或 0，如果**随机**返回这三类值，就相当于随机排序，也就达到了洗牌的效果。`Math.random()` 返回 0~1 的随机小数，减去 0.5 就得到随机的正数、负数（或极小概率的 0），也不需要参数了：

```js
document.getElementById('shuffle').onclick = function () {
  cards.sort(function () {
    return Math.random() - 0.5; // 随机返回正数、负数或 0，不需要参数
  });
  updatePosition();
};
```

先排序、再洗牌，每次洗出来都不一样。

> [!warning] 注意
> `sort(() => Math.random() - 0.5)` 写起来最短，但打乱得**并不均匀**（各种排列出现的概率不同），做扑克牌这种演示足够，要求公平时请用 Fisher-Yates 算法（7.12.5 拼图游戏里就是这样洗位置的）。

### 7.11.5 完整代码

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <title>扑克牌</title>
  <style>
    #container { position: relative; height: 160px; margin: 40px 20px; }
    .card {
      position: absolute; top: 20px;      /* 绝对定位，left 由 JS 计算 */
      width: 60px; height: 90px; line-height: 90px;
      border: 1px solid #333; border-radius: 6px; background: #fff;
      text-align: center; font-size: 20px; cursor: pointer;
      user-select: none; transition: 0.3s;
    }
    .card.check { top: 0; background: #ffe58f; } /* 选中的牌往上抬 */
  </style>
</head>
<body>
  <button id="sort">排序</button>
  <button id="shuffle">洗牌</button>
  <div id="container"></div>

  <script>
    const container = document.getElementById('container');
    const suits = ['♥', '♠', '♦', '♣'];
    const ranks = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
    const cards = [];
    const GAP = 15;

    /** 创建 52 张牌 */
    function createCards() {
      const fragment = document.createDocumentFragment();
      suits.forEach(function (suit) {
        ranks.forEach(function (rank) {
          const card = document.createElement('div');
          card.classList.add('card');
          card.innerText = rank + suit;
          card.dataset.rank = rank;
          if (['♥', '♦'].includes(suit)) {
            card.style.color = 'red';
          }
          card.onclick = function (e) {
            e.stopPropagation(); // 阻止冒泡，否则容器的点击事件会立刻取消选中
            this.classList.toggle('check');
          };
          cards.push(card);
          fragment.append(card);
        });
      });
      updatePosition();
      container.append(fragment);
    }

    /** 根据数组顺序更新所有牌的位置，生成、排序、洗牌共用 */
    function updatePosition() {
      cards.forEach(function (card, index) {
        card.style.left = index * GAP + 'px';
        card.style.zIndex = index;
      });
    }

    // 点击容器空白处：取消所有选中
    container.onclick = function () {
      document.querySelectorAll('.card.check').forEach(function (card) {
        card.classList.remove('check');
      });
    };

    // 排序：按点数在 ranks 里的下标比较
    document.getElementById('sort').onclick = function () {
      cards.sort(function (a, b) {
        return ranks.indexOf(a.dataset.rank) - ranks.indexOf(b.dataset.rank);
      });
      updatePosition();
    };

    // 洗牌：比较函数随机返回正负数
    document.getElementById('shuffle').onclick = function () {
      cards.sort(function () {
        return Math.random() - 0.5;
      });
      updatePosition();
    };

    createCards();
  </script>
</body>
</html>
```

## 7.12 拼图游戏

> 本节代码是浏览器代码，把完整版本保存为 HTML 文件、同目录准备一张图片即可运行（本章末尾有完整版本）。

### 7.12.1 一张图片，九个元素

拼图看起来是 9 张图片在区域里移动，其实是 **1 张图片、9 个元素**：每个元素设置同一张背景图，各自通过**背景图位置**只显示图片的一小块。

**为什么不用 9 张切好的图？** 下次想做 4×4 的拼图，又要重新切图。所以用背景图，位置由计算得到。既然位置要算，样式就只能用 JS 生成；格子数量可能会变，HTML 里也不必写格子，只留一个容器。

```js
const config = {
  dom: document.getElementById('game'), // 游戏容器
  width: 500,                           // 容器宽度
  height: 500,                          // 容器高度
  rows: 3,                              // 行数
  cols: 3,                              // 列数
  imageUrl: 'images/1.jpg',             // 背景图（路径相对于页面文件）
};
```

**以后可能变化的内容都放进配置对象**，改尺寸、改行列数只动这里。

> [!warning] 注意
> 若把 JS 单独存成 `scripts/index.js` 再引入页面，JS 里写的图片路径**相对的是页面文件，而不是 JS 文件**——JS 最终是作为脚本导入到页面、由浏览器在页面中运行的。

### 7.12.2 用构造函数组织代码

有了配置就能算出小方块的宽 = 宽度 ÷ 列数。但**在对象字面量里写 `this.width`，`this` 指向的是全局对象**，不是这个对象，所以改成写一个**构造函数** `Game`，在构造函数里做计算，游戏用到的方法也都挂上去，方便管理：

```js
function Game(config) {
  this.dom = config.dom;
  this.width = config.width;
  this.height = config.height;
  this.rows = config.rows;
  this.cols = config.cols;
  this.imageUrl = config.imageUrl;
}

const game = new Game({
  dom: document.getElementById('game'),
  width: 500, height: 500, rows: 3, cols: 3,
  imageUrl: 'images/1.jpg',
});
```

### 7.12.3 初始化：三步走

写一个 `init`，尺寸一变就重新调用一次。它分三步，每步一个函数（全写在一起不好读）：

1. `initComputed`：初始化计算属性——小方块的宽、高、数量；
2. `initGameDom`：初始化游戏容器——设置容器样式；
3. `initBlocks`：初始化容器里的小方块。

```js
/** 游戏初始化 */
this.init = function () {
  this.isOver = false;   // 重置结束标志（重新开始时要用）
  this.initComputed();
  this.initGameDom();
  this.initBlocks();
};

this.initComputed = function () {
  this.blockWidth = this.width / this.cols;   // 小方块宽度
  this.blockHeight = this.height / this.rows; // 小方块高度
  this.blockCount = this.rows * this.cols;    // 小方块数量
};

this.initGameDom = function () {
  this.dom.innerHTML = '';                    // 先清空，以后可能重复初始化
  this.dom.style.width = this.width + 'px';   // 样式不要忘单位
  this.dom.style.height = this.height + 'px';
  this.dom.style.border = '2px solid';
  // 小方块要上下左右移动，用绝对定位，所以容器先设相对定位
  this.dom.style.position = 'relative';
};
```

构造函数的最后直接调用 `this.init()`。

### 7.12.4 小方块 Block：当前位置与目标位置

每个小方块的位置、背景图都不同，由**行号和列号**决定，所以循环要像九九乘法表那样**先循环行、再循环列**。由"行号 0 列号 1 的小方块 `left` 是一个方块宽"可推出：**`left` = 列号 × 方块宽，`top` = 行号 × 方块高**。

每个方块还要记录**目标位置**——要完成拼图，它最终一定回到那个格子。所以：

- `left` / `top` 是**当前位置**，移动时改的是它；
- `targetLeft` / `targetTop` 是**目标位置**，**所有方块的当前位置都等于目标位置时，拼图就完成了**；
- 一开始没打乱，让当前位置 = 目标位置。

对象字面量里 `targetLeft` 引用不了 `left`，而且方块还有自己的 DOM 元素、样式、点击事件，所以也用**构造函数** `Block` 创建，把 `game` 对象传进去（要用它的 `blockWidth`、图片路径等）：

```js
function Block(game, r, c) {
  // 当前位置
  this.left = c * game.blockWidth;
  this.top = r * game.blockHeight;
  // 目标位置：一开始等于当前位置
  this.targetLeft = this.left;
  this.targetTop = this.top;

  this.dom = document.createElement('div');
  this.dom.style.width = game.blockWidth + 'px';
  this.dom.style.height = game.blockHeight + 'px';
  // 背景：图片 不重复 位置（参考目标位置） / 尺寸（与容器统一）
  this.dom.style.background = `url(${game.imageUrl}) no-repeat ${-this.targetLeft}px ${-this.targetTop}px / ${game.width}px ${game.height}px`;
  this.dom.style.position = 'absolute';
  this.dom.style.border = '1px solid #fff';
  this.dom.style.boxSizing = 'border-box';
  this.dom.style.cursor = 'pointer';
  this.dom.style.transition = '0.3s'; // 移动的过渡效果

  /** 更新位置：根据当前位置设置 left、top */
  this.updatePosition = function () {
    this.dom.style.left = this.left + 'px';
    this.dom.style.top = this.top + 'px';
  };
  this.updatePosition();

  game.dom.append(this.dom);
}
```

**背景图位置为什么要用目标位置？** 背景图默认从元素左上角开始显示，要让"上面中间那块"显示在该方块里，就得把背景图**向左、向上**移动，所以坐标是 **`-targetLeft`、`-targetTop`**。另外图片尺寸未必等于容器尺寸，用 `background-size` 把两者统一起来（还记得 `/` 简写吧：`background: url() no-repeat 位置 / 尺寸`）。

最后一块初始时**不显示**（作为空白块），要在循环结束后单独存下来：

```js
this.initBlocks = function () {
  this.blocks = [];
  let block;
  for (let r = 0; r < this.rows; r++) {     // 循环行
    for (let c = 0; c < this.cols; c++) {   // 循环列
      block = new Block(this, r, c);
      this.blocks.push(block);
    }
  }
  // 最后一块隐藏，作为空白块；单独保存，移动时都要和它交换
  block.dom.style.display = 'none';
  this.hideBlock = block;
  this.shuffle();
};
```

### 7.12.5 洗牌：洗的是位置

先把"交换两个方块的位置"抽象出来，因为洗牌和移动都要用：

```js
/**
 * 交换位置
 * @param {Block} b1
 * @param {Block} b2
 */
this.swap = function (b1, b2) {
  let temp = b1.left;
  b1.left = b2.left;
  b2.left = temp;
  temp = b1.top;
  b1.top = b2.top;
  b2.top = temp;
  b1.updatePosition(); // 位置要反映到页面上
  b2.updatePosition();
};
```

**为什么不能只 `sort(() => Math.random() - 0.5)`？** 数组里元素的顺序并不代表方块的显示顺序，**显示位置只和它们的 `left`、`top` 有关**——所以真正要洗的是**位置**。

推荐 **Fisher-Yates 洗牌算法**（Fisher-Yates Shuffle）：依次循环，**每循环一次就在剩下的范围内随机取一个位置交换**：

```js
// 从前往后：索引 i 与 [i, len-1] 中随机一个索引交换
function fisherYates(arr) {
  arr.forEach(function (item, i) {
    const index = Math.floor(Math.random() * (arr.length - i)) + i;
    [arr[i], arr[index]] = [arr[index], arr[i]];
  });
  return arr;
}
console.log(fisherYates([0, 1, 2, 3]));
// 输出（随机）: [ 0, 2, 3, 1 ]
```

**`Math.random()` 的区间公式**：要取 `[min, max]` 之间的随机整数，写 `Math.floor(Math.random() * (max + 1 - min)) + min`。这里 `min` 是 `i`，`max + 1` 就是数组长度 `arr.length`。

拼图里交换的是两个方块的**位置**，而且要 `left`、`top` **一起交换**——只换 `left` 会让原本不同位置的方块重合，出现"空白块变多"的假象。

> [!note] 补充
> 循环里的这个 `this` 是问题所在：传给 `forEach` 的普通函数**不是我们调用的**，是 `forEach` 内部直接调用的，所以函数里的 `this` 指向全局的 `window`（严格模式下是 `undefined`），`this.blocks` 自然是 `undefined`，会报 `Cannot read properties of undefined`。三种解法：
> - `function () {...}.bind(this)`：把回调函数的 `this` 绑到 `game` 对象（因为 `bind` 这句写在 `shuffle` 方法里，外面的 `this` 就是 `game`）；
> - `const that = this;`：在外面存下 `this`，回调里用 `that`（闭包访问）——`that` 用多了容易扰乱思路，不如 `bind` 直观；
> - **箭头函数**：箭头函数没有自己的 `this`，沿用外层的 `this`，写成 `this.blocks.forEach((block, i) => { ... })` 最简洁。

洗牌时**不洗最后一个（空白块）**，所以要取的范围是 `[i, length - 2]`，也就是 `max + 1 = length - 1`：

```js
/** 洗牌（Fisher-Yates，空白块不参与） */
this.shuffle = function () {
  this.blocks.forEach(function (block, i) {
    // 随机范围 [i, length-2]，不洗最后一个（空白块）
    const index = Math.floor(Math.random() * (this.blocks.length - 1 - i)) + i;
    this.swap(block, this.blocks[index]);
  }.bind(this));
  // 逆序数为奇数则无解，交换最后两个可见方块（见 7.12.7）
  if (this.isOddInversions()) {
    this.swap(this.blocks[this.blockCount - 3], this.blocks[this.blockCount - 2]);
  }
};
```

> [!note] 补充
> `i` 会一直循环到 8（数组有 9 个元素）。`i` 为 0~7 时随机数最大只到 7，不会动最后一块；`i` 为 8 时 `Math.random() * 0` 恒为 0，结果是 8，自己和自己交换。所以不影响逻辑。也可以不用 `forEach`，改用 `for (let i = 0; i < 8; i++)` 循环 0~7。

### 7.12.6 相邻判断与游戏结束

点击方块时，先判断它与空白块是否**相邻**，相邻才交换：

- **同一行**：两者 `top` 相等，且 `left` 相减的**绝对值**等于一个方块宽；
- **同一列**：逻辑一样，`left` 相等，`top` 相减的绝对值等于一个方块高。

> [!warning] 注意
> 这些值很可能是**小数**（如 500 ÷ 3 = 166.666…），浮点计算后本应相等的值可能不相等（`0.1 * 3 === 0.3` 就是 `false`）。所以比较之前**先转成整数**（`Math.round`）。

```js
// 相邻判断（node 实测）
const blockWidth = 500 / 3;
const blockHeight = 500 / 3;
const hide = { left: 2 * blockWidth, top: 2 * blockHeight }; // 空白块在右下角

function isAdjacent(b) {
  const sameRow = Math.round(b.top) === Math.round(hide.top) &&
    Math.round(Math.abs(b.left - hide.left)) === Math.round(blockWidth);
  const sameCol = Math.round(b.left) === Math.round(hide.left) &&
    Math.round(Math.abs(b.top - hide.top)) === Math.round(blockHeight);
  return sameRow || sameCol;
}
console.log(0.1 * 3 === 0.3);                                        // 输出: false
console.log(isAdjacent({ left: blockWidth, top: 2 * blockHeight }));  // 输出: true（左边一格）
console.log(isAdjacent({ left: 2 * blockWidth, top: blockHeight }));  // 输出: true（上边一格）
console.log(isAdjacent({ left: 0, top: 2 * blockHeight }));           // 输出: false（隔一格）
console.log(isAdjacent({ left: blockWidth, top: blockHeight }));      // 输出: false（斜对角）
```

在 `Block` 的点击事件里用上它，不相邻就直接 `return`：

```js
// 在 Block 构造函数中
this.dom.onclick = function () {
  if (game.isOver) return;          // 游戏结束不再移动
  const hide = game.hideBlock;
  const sameRow = Math.round(this.top) === Math.round(hide.top) &&
    Math.round(Math.abs(this.left - hide.left)) === Math.round(game.blockWidth);
  const sameCol = Math.round(this.left) === Math.round(hide.left) &&
    Math.round(Math.abs(this.top - hide.top)) === Math.round(game.blockHeight);
  if (!(sameRow || sameCol)) return; // 不相邻，不动
  game.swap(this, hide);
  game.checkIsOver();
}.bind(this); // 事件函数由浏览器调用，this 默认是 DOM 元素，这里绑定为 Block 对象
```

> [!warning] 注意
> 事件函数同样**不是我们调用的**，浏览器调用时 `this` 是 `DOM 元素`，不是 `Block` 对象，所以也要 `bind(this)`。

**游戏结束判定**：所有方块的当前位置都等于各自的 `targetLeft` / `targetTop`。

```js
/** 游戏结束判定：所有方块都归位 */
this.checkIsOver = function () {
  this.isOver = this.blocks.every(function (block) {
    return block.left === block.targetLeft && block.top === block.targetTop;
  });
  if (this.isOver) this.over();
};

/** 游戏结束做的事情 */
this.over = function () {
  this.hideBlock.dom.style.display = 'block'; // 把空白块露出来
  this.blocks.forEach(function (block) {
    block.dom.style.border = 'none';           // 去掉边框
  }.bind(this));
};
```

> [!note] 补充
> 这里可以直接用 `===` 比较位置，因为位置值只是在方块之间**交换**，没有经过新的计算，同一个位置的值完全相同。

### 7.12.7 可解性：逆序数与无解修正

玩到后面会发现，有时**最后两块是反的**，怎么都还原不了——这是洗牌造成的**无解局面**。拼图本质上是**数字华容道**（8-puzzle）。

**逆序数**（Inversion Count）：把空格之外的方块按位置排成一列，**前面的方块编号大于后面的方块编号**的次数。以棋盘

```text
3 1 2
4 6 5
7 8 0      （0 是空白，不参与计算）
```

为例，排成一列是 `3 1 2 4 6 5 7 8`：`3 > 1`、`3 > 2`、`6 > 5`，共有 **3** 个逆序。

可解性条件：

- 棋盘**宽度为奇数**：逆序数为**偶数**才有解；
- 棋盘**宽度为偶数**：逆序数 + 空格所在行数（**从下往上数**）之和为**奇数**才有解。

空白块固定在右下角，行数永远是 1，偶数 + 1 才是奇数，所以**只要保证逆序数是偶数**就行。

```js
// 逆序数计算（node 实测）：blocks 按目标顺序排列，比较的是当前位置
function isOddInversions(blocks) {
  let inversionCount = 0;
  const count = blocks.length;
  for (let i = 0; i < count - 2; i++) {     // 只到倒数第二个方块
    for (let j = i + 1; j < count - 1; j++) { // 空白块不参与比较
      const a = blocks[i];
      const b = blocks[j];
      // top 大的靠后；top 相等时比较 left
      if (a.top > b.top || (a.top === b.top && a.left > b.left)) {
        inversionCount++;
      }
    }
  }
  return inversionCount % 2 !== 0;
}
```

洗牌后判断逆序数的奇偶，**是奇数就交换最后两个方块**——它俩都在末尾，一交换逆序数正好多 1，奇偶翻转，其他不受影响。最后一块是空白块，所以"最后两个"是索引 `blockCount - 3` 和 `blockCount - 2`（9 个方块时是 6、7）。

> [!note] 补充
> **为什么交换最后两块就能翻转逆序数？** 这两个方块都在可见方块序列的末尾，除它俩彼此之外，没有任何方块排在它们后面。交换前后唯一的差别就是这一对的相对顺序，所以逆序数恰好增 1 或减 1，奇偶必变。
> **为什么逆序数为偶数才可解？** 每次滑动都是空白块与相邻方块交换，只改变 1 个逆序（奇偶翻转一次）；空白块从右下角出发再回到右下角，左右和上下都各走了偶数步，总交换次数是偶数，所以**从有序局面出发只能到达逆序数为偶数的局面**。

用程序验证这一半的结论：

```js
// 枚举全部 8! = 40320 种方块排列（空白固定在右下角），统计逆序数为偶数的数量
// 结果：20160 种，正好是总数的一半；BFS 遍历全部可达局面（181440 = 9!/2 个）
// 也确认了"可达局面 ⟺ 逆序数为偶数"
```

因此洗牌后必须修正，否则局面可能无解：

```js
// shuffle 的最后
if (this.isOddInversions()) {
  // 交换最后两个可见方块，逆序数奇偶翻转
  this.swap(this.blocks[this.blockCount - 3], this.blocks[this.blockCount - 2]);
}
```

### 7.12.8 完整代码

把下面这份保存为 `index.html`，在同目录的 `images` 文件夹里放一张图片 `1.jpg`（最好是正方形；不是正方形时按比例改 `width`、`height`）：

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <title>拼图游戏</title>
  <style>
    #game { margin: 20px; }
    #game div { transition: 0.3s; }
  </style>
</head>
<body>
  <!-- 页面上只提供一个容器，内容和样式全部由 JS 生成 -->
  <div id="game"></div>
  <button id="reset">重新开始</button>

  <script>
    /**
     * 拼图游戏
     * @param {object} config 配置信息
     */
    function Game(config) {
      this.dom = config.dom;
      this.width = config.width;
      this.height = config.height;
      this.rows = config.rows;
      this.cols = config.cols;
      this.imageUrl = config.imageUrl;

      /** 游戏初始化 */
      this.init = function () {
        this.isOver = false;
        this.initComputed();
        this.initGameDom();
        this.initBlocks();
      };

      /** 初始化计算属性 */
      this.initComputed = function () {
        this.blockWidth = this.width / this.cols;
        this.blockHeight = this.height / this.rows;
        this.blockCount = this.rows * this.cols;
      };

      /** 初始化游戏容器 */
      this.initGameDom = function () {
        this.dom.innerHTML = '';
        this.dom.style.width = this.width + 'px';
        this.dom.style.height = this.height + 'px';
        this.dom.style.border = '2px solid';
        this.dom.style.position = 'relative';
      };

      /** 初始化小方块 */
      this.initBlocks = function () {
        this.blocks = [];
        let block;
        for (let r = 0; r < this.rows; r++) {
          for (let c = 0; c < this.cols; c++) {
            block = new Block(this, r, c);
            this.blocks.push(block);
          }
        }
        block.dom.style.display = 'none'; // 最后一块作为空白块
        this.hideBlock = block;
        this.shuffle();
      };

      /** 洗牌：Fisher-Yates，不洗最后一个空白块 */
      this.shuffle = function () {
        this.blocks.forEach(function (block, i) {
          const index = Math.floor(Math.random() * (this.blocks.length - 1 - i)) + i;
          this.swap(block, this.blocks[index]);
        }.bind(this));
        // 逆序数为奇数则无解，交换最后两个可见方块
        if (this.isOddInversions()) {
          this.swap(this.blocks[this.blockCount - 3], this.blocks[this.blockCount - 2]);
        }
      };

      /** 判断逆序数是否为奇数 */
      this.isOddInversions = function () {
        let inversionCount = 0;
        for (let i = 0; i < this.blockCount - 2; i++) {
          for (let j = i + 1; j < this.blockCount - 1; j++) {
            const a = this.blocks[i];
            const b = this.blocks[j];
            if (a.top > b.top || (a.top === b.top && a.left > b.left)) {
              inversionCount++;
            }
          }
        }
        return inversionCount % 2 !== 0;
      };

      /** 交换两个方块的位置 */
      this.swap = function (b1, b2) {
        let temp = b1.left;
        b1.left = b2.left;
        b2.left = temp;
        temp = b1.top;
        b1.top = b2.top;
        b2.top = temp;
        b1.updatePosition();
        b2.updatePosition();
      };

      /** 游戏结束判定：所有方块都归位 */
      this.checkIsOver = function () {
        this.isOver = this.blocks.every(function (block) {
          return block.left === block.targetLeft && block.top === block.targetTop;
        });
        if (this.isOver) this.over();
      };

      /** 游戏结束做的事情 */
      this.over = function () {
        this.hideBlock.dom.style.display = 'block';
        this.blocks.forEach(function (block) {
          block.dom.style.border = 'none';
        }.bind(this));
      };

      this.init();
    }

    /**
     * 小方块
     * @param {Game} game 游戏对象
     * @param {number} r 行号
     * @param {number} c 列号
     */
    function Block(game, r, c) {
      // 当前位置
      this.left = c * game.blockWidth;
      this.top = r * game.blockHeight;
      // 目标位置：一开始等于当前位置
      this.targetLeft = this.left;
      this.targetTop = this.top;

      this.dom = document.createElement('div');
      this.dom.style.width = game.blockWidth + 'px';
      this.dom.style.height = game.blockHeight + 'px';
      // 背景图位置参考目标位置，尺寸与容器统一
      this.dom.style.background =
        `url(${game.imageUrl}) no-repeat ${-this.targetLeft}px ${-this.targetTop}px / ${game.width}px ${game.height}px`;
      this.dom.style.position = 'absolute';
      this.dom.style.border = '1px solid #fff';
      this.dom.style.boxSizing = 'border-box';
      this.dom.style.cursor = 'pointer';

      /** 更新位置：根据当前位置设置 left、top */
      this.updatePosition = function () {
        this.dom.style.left = this.left + 'px';
        this.dom.style.top = this.top + 'px';
      };
      this.updatePosition();

      // 点击：与空白块相邻才交换，然后判断是否结束
      this.dom.onclick = function () {
        if (game.isOver) return;
        const hide = game.hideBlock;
        const sameRow = Math.round(this.top) === Math.round(hide.top) &&
          Math.round(Math.abs(this.left - hide.left)) === Math.round(game.blockWidth);
        const sameCol = Math.round(this.left) === Math.round(hide.left) &&
          Math.round(Math.abs(this.top - hide.top)) === Math.round(game.blockHeight);
        if (!(sameRow || sameCol)) return;
        game.swap(this, hide);
        game.checkIsOver();
      }.bind(this);

      game.dom.append(this.dom);
    }

    // 配置变化只改这里：改成 4×4 只需改 rows、cols
    const game = new Game({
      dom: document.getElementById('game'),
      width: 500,
      height: 500,
      rows: 3,
      cols: 3,
      imageUrl: 'images/1.jpg', // 相对页面文件
    });

    // 重新开始：init 会清空容器、重建方块并洗牌，isOver 也重置为 false
    document.getElementById('reset').onclick = function () {
      game.init();
    };
  </script>
</body>
</html>
```

在控制台里执行 `game.rows = 4; game.cols = 4; game.init();` 就能切成 4×4；换成 2:1 的图片时把 `width` 按比例改成 1600，否则图片会被拉伸。

> [!tip] 技巧
> 洗牌有极小概率恰好洗出**已完成**的局面（3×3 约 1/20160）。可以在 `shuffle` 末尾加一个判断：如果所有方块都归位，就重新洗一次。
> `sort(() => Math.random() - 0.5)` 这种写法又短又省事，但**打乱结果并不均匀**（各种排列出现的概率不同）；对公平性有要求时请用 Fisher-Yates。

## 本章小结

- 运行错误分两种：**运行报错**（有提示、中断后续代码）和**结果不符合预期**（无提示、最麻烦）。
- 调试手段：输出语句（打印值和 `typeof`）；断点调试（Sources 面板、`debugger;`、VSCode F5；Step over F10、Step into F11、Step out Shift+F11、Resume F8；Scope 看变量）。
- 可预见的问题要**主动抛出**：`throw new Error('提示')`，让程序在出问题的地方停下。
- 错误没被捕获就沿调用栈**层层向上抛**，每层后续代码都不执行，直到全局；报错信息即**错误堆栈**（第一行是抛出位置，往下是调用者）。
- 常见类型：`ReferenceError`、`TypeError`、`RangeError`、`URIError`、`SyntaxError`；类型只起提示作用，都继承自 `Error`（有 `name`、`message`、`stack`）。
- **调试**解决不该发生的错误；**捕获**处理无法避免的错误（用户输入、断网）。`try...catch...finally` 可在调用链任意环节捕获；`finally` 总会执行，它的 `return` 会覆盖前面的返回值，没有 `return` 时沿用之前的值。
- 浏览器 JS = ECMAScript（所有环境通用）+ Web API（W3C 制定，分 BOM 与 DOM）；DOM 把元素、属性、文本、注释都表示为节点，组成以 `document` 为根的树；`nodeType` 为 1/2/3/8/9/10。
- 获取元素：`getElementById`（唯一、效率最高）、`getElementsByTagName/ClassName/Name`（伪数组、**实时集合**）、`querySelector`（第一个）、`querySelectorAll`（**静态集合**）。除 `getElementById`、`getElementsByName` 外都能在元素上调用。有 id 的元素会成为 `window` 属性，**不要直接用**。
- 节点关系：`parentNode`、`childNodes`、`first/lastChild`、`previous/nextSibling`；属性名加 `Element` 只取元素节点（`parentElement`、`children`、`firstElementChild`…）。`tagName` 只对元素有效且大写，`nodeName` 更通用。
- 内容：`innerHTML`（HTML 文本）、`innerText`（可见文本）、`textContent`（全部文本）。用 `innerHTML` 插入用户输入有 XSS 风险。
- 属性：标准属性直接点，有默认值；布尔属性取 `true` / `false`；`select`、`textarea` 可用 `value`；`class → className`、`for → htmlFor`。`getAttribute` 系列只应适用于自定义属性；**自定义属性统一用 `data-*` + `dataset`**（值是字符串，连字符转小驼峰）。
- 增删改：`createElement` 创建的元素只在内存中；`appendChild`（一个节点）/ `append`（多个、可字符串）加到末尾并**移动**；`cloneNode(true)` 深拷贝；`insertBefore(新, 参照)` 传 `null` 即插到末尾；`replaceChild` / `replaceChildren` / `replaceWith`；`remove` / `removeChild`（删除后对象仍可在内存中使用并加回）；批量添加用 `DocumentFragment`，只改变一次页面结构。
- 列表增删与穿梭框：把重复操作抽成函数（`addItem(text)`、`moveItems(from, to, moveAll)`）；`script` 放 `body` 最后；`className` 加类、`li.remove()` 删除、`innerHTML = ''` 清空、`value.trim()` 判空（输入框对象放在事件外只获取一次）；`Array.from` 把实时集合转成真数组再循环移动，文档片段批量添加，移动后 `selected = false`；`select.selectedOptions` / `options` 取选中项/全部选项；多个按钮用 `data-from` / `data-to` 加 `dataset` 统一注册事件（`querySelectorAll` 返回的 `NodeList` 可直接 `forEach`），用 `classList.contains` 区分移动全部与移动选中。
- 样式：`classList` 的 `add` / `remove` / `contains` / `toggle` 远比操作 `className` 字符串可靠；`style` 只能读写**行内样式**（短横线属性用中括号或小驼峰）；计算样式用 `getComputedStyle(el[, 伪元素])`，值是带单位的只读字符串。
- 扑克牌：花色数组 × 点数数组生成 52 张牌，`data-rank` 保存点数，`classList.toggle` 切换选中；把计算位置抽成 `updatePosition`（`left = index × 间距`，`zIndex = index`），生成、排序、洗牌共用；排序比较点数在 `ranks` 中的 `indexOf`；点击牌需要 `e.stopPropagation()` 阻止冒泡，否则容器的取消选中会立刻触发；`sort(() => Math.random() - 0.5)` 能洗牌但不均匀。
- 拼图游戏：一张背景图 + 多个元素，背景位置由**目标位置**决定（`-targetLeft -targetTop`），绝对定位的 `left` / `top` 由**当前位置**决定；洗牌真正洗的是位置（`left`、`top` 一起换），用 Fisher-Yates，且不含空白块；回调函数与事件函数中的 `this` 需要 `bind` / `that` / 箭头函数；相邻判断要用取整后的小数比较；空白块固定在右下角时，**逆序数为偶数**才有解，奇数就交换最后两个方块。

## 练习

1. 下面代码会输出什么？为什么？
   ```js
   try {
     console.log('A');
     undefinedFn();
     console.log('B');
   } catch (e) {
     console.log('C', e.name);
   } finally {
     console.log('D');
   }
   console.log('E');
   ```
2. 改写求和函数 `sum(a, b)`：参数转不成数字时抛出 `TypeError('参数必须为数字')`。在调用处用 `try...catch` 捕获，打印错误的 `name` 和 `message`。
3. 下面函数返回什么？为什么？
   ```js
   function f() {
     try {
       return 'try';
     } finally {
       console.log('finally');
     }
   }
   console.log(f());
   ```
4. 页面里有 `<ul id="list"><li>1</li><li>2</li><li>3</li></ul>`（写在一行，标签之间没有空白）。`list.childNodes.length` 和 `list.children.length` 分别是多少？如果每个 `li` 都单独一行（有换行缩进）呢？
5. 有 `<div id="card" data-user-id="7" data-vip="true"></div>`，写代码读取 `userId` 并转成数字、判断 `vip` 是否为 `true`，并说明为什么不能写成 `card.dataset.userId` 这样的键名之外的其他形式（提示：`data-user-id` 转成哪个键？若写成 `data-a-bb-cc-11-dd` 呢？）。
6. 现有 `<ul id="list"><li>1</li><li>2</li><li>3</li></ul>`，不使用 `append`，用 `insertBefore` 实现：把第一个 `li` 移到最后，再新建一个内容为 `0` 的 `li` 插到最前面。
7. 为什么 `box.style.width` 有时读出来是空字符串？如何获取元素实际宽度的数字值？
8. 计算棋盘
   ```text
   2 1 3
   4 5 6
   8 7 0
   ```
   （0 为空白）的逆序数，判断它是否有解。
9. 穿梭框里 4 个按钮统一注册事件，每个按钮怎么知道从哪个列表移到哪个列表？怎么区分"移动全部"和"移动选中"？为什么 `moveItems` 里循环前要先 `Array.from`？
10. 扑克牌案例中，如果去掉牌点击事件里的 `e.stopPropagation()`，会出现什么现象？为什么？

<details><summary>参考答案</summary>

1. 依次输出 `A`、`C ReferenceError`、`D`、`E`。`B` 不输出，因为它前面一行就出错了，直接跳到 `catch`；`finally` 一定执行；异常被捕获后，后续代码继续执行。

2.
```js
function sum(a, b) {
  a = parseFloat(a);
  b = parseFloat(b);
  if (isNaN(a) || isNaN(b)) {
    throw new TypeError('参数必须为数字');
  }
  return a + b;
}

try {
  console.log(sum('1.5', '2')); // 输出: 3.5
  console.log(sum('a', 2));     // 抛出错误，后面的不执行
} catch (err) {
  console.log(err.name, err.message);
  // 输出: TypeError 参数必须为数字
}
```

3. 先打印 `finally`，再打印 `try`。`finally` 总会执行；它没有 `return`，所以函数沿用 `try` 中 `return` 的值 `'try'`。

4. 写在一行时两者都是 `3`；有换行时 `childNodes` 还包含 4 个空白文本节点，共 `7`（每两个标签之间一个），`children` 仍是 `3`。

5.
```js
const card = document.getElementById('card');
const userId = Number(card.dataset.userId); // data-user-id → userId
const isVip = card.dataset.vip === 'true';  // dataset 的值都是字符串
console.log(userId, isVip);
// 输出: 7 true
```
`data-user-id` 去掉前缀后是 `user-id`，连字符转小驼峰得到 `userId`。而 `data-a-bb-cc-11-dd` 中，连字符后面跟数字的部分不参与转换，键名是 `aBbCc-11Dd`——**带连字符的键用点语法访问不了**，只能用 `dataset['aBbCc-11Dd']`。

6.
```js
const list = document.getElementById('list');
// 移到最后：第二个参数传 null
list.insertBefore(list.firstElementChild, null);
// 新建 li 插到最前面
const li = document.createElement('li');
li.innerText = '0';
list.insertBefore(li, list.firstElementChild);
console.log(list.textContent);
// 输出: 0231
```

7. `style` 只能读写**行内样式**，宽度写在 CSS 里时读不到，所以是空字符串。用 `parseFloat(getComputedStyle(box).width)` 获取计算后的宽度并转成数字。

8. 去掉空白后排成一列：`2 1 3 4 5 6 8 7`。逆序对是 `(2,1)` 和 `(8,7)`，共 **2** 个，是偶数，**有解**。

9. 给每个按钮加自定义属性 `data-from`、`data-to`，值是两个列表的 id，事件函数里用 `document.getElementById(this.dataset.from)` 和 `this.dataset.to` 找到列表。给两个"移动全部"的按钮加类名 `all`，用 `this.classList.contains('all')` 判断后作为 `moveAll` 参数传入；`moveAll` 为 `true` 取 `fromList.options`，否则取 `fromList.selectedOptions`。不用 `className.includes('all')`，因为别的类名里也可能包含 `all`，会被误判。循环前先 `Array.from`，是因为 `options`、`selectedOptions` 是实时集合，选项被移走后集合会立刻缩小，直接遍历会漏掉元素；转成真数组就不受影响。

10. 牌无法被选中。点击牌时，牌自己的点击事件先给它加上 `check`，但事件会**冒泡**到父元素容器，触发容器的点击事件，把所有 `check` 又移除了。所以牌的事件函数里要用 `e.stopPropagation()` 阻止冒泡。

</details>
