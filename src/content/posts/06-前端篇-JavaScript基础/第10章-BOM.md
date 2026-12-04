---
title: "前端 JavaScript 篇 · 第 10 章：BOM"
slug: web-js-10
published: 2026-11-11
updated: 2026-11-11
description: "把浏览器本身当成一个对象来操作。先认识 BOM 与 window，吃透定时器（`setTimeout`/`setInterval`、清除、回调里的 `this`、为什么计时不准），再用 `location`、`history`、`navigator`、`screen` 等对象拿到地址栏、历史记录、屏幕信息；最后用学到的知识做一个完整的无缝轮播图。"
tags: ["前端 JavaScript 篇"]
category: 前端开发
draft: false
lang: zh_CN
---

上一章：[前端 JavaScript 篇第 9 章：键盘、表单、窗口与其他事件](/posts/web-js-09/) · [课程目录](/posts/python-course/) · 下一章：[前端 JavaScript 篇第 11 章：原型、属性描述符与执行机制](/posts/web-js-11/)

---

> 本章内容：把浏览器本身当成一个对象来操作。先认识 BOM 与 window，吃透定时器（`setTimeout`/`setInterval`、清除、回调里的 `this`、为什么计时不准），再用 `location`、`history`、`navigator`、`screen` 等对象拿到地址栏、历史记录、屏幕信息；最后用学到的知识做一个完整的无缝轮播图。

## 10.1 BOM 与定时器

### 10.1.1 什么是 BOM

**DOM 管文档，BOM 管浏览器。**

- DOM（Document Object Model，文档对象模型）：和**文档**相关，也就是页面里的标签、样式、事件，前面几章学的都是它。
- BOM（Browser Object Model，浏览器对象模型）：和**浏览器**相关，也就是 `window` 对象里**除 `document` 之外**的内容。

早期这两块统称 Web API；后来 `document` 被单独分出去成了 DOM，剩下的就是 BOM。分出去之后，`window` 里剩下的内容并不多，可以分成两类：

| 类别 | 举例 |
|---|---|
| **方法** | `setTimeout`、`setInterval`、`open`、`alert`、`confirm`、`prompt` |
| **对象** | `location`、`navigator`、`history`、`screen`、`console` |

**`window` 的方法可以直接调用，不用写 `window.`**：`window.setTimeout(...)` 和 `setTimeout(...)` 完全等价。原因在全局对象那一章讲过——全局作用域里的变量和函数就是 `window` 的属性，作用域链最后会一路找到 `window`，属性访问符自然可以省略。

```javascript
window.console.log('这两种写法一样');
console.log('省略 window. 也能调用');
// 输出:
// 这两种写法一样
// 省略 window. 也能调用
```

> [!warning] 注意
> 本章讲的几乎全是**浏览器 API**，Node 里根本没有 `window`、`document`、`location`、`history`、`screen`、`alert`、`open`。所以在 Node 里跑本章代码会直接报 `ReferenceError`。能拿到浏览器名字的 `navigator` 在 Node 里虽然存在，但只是个极简版本（只有 `userAgent` 等少数属性），不能用它验证浏览器行为。
>
> 本章里能脱离浏览器演示的部分——定时器、`URL` 对象、`console.time`、轮播图的索引算法——我会用 Node 实测；纯 DOM 的代码只能人工核对。

### 10.1.2 setTimeout

**`setTimeout` 的作用是：设置一个时间，时间到达时做某件事。** `timeout` 就是"超时、时间到了"的意思。

```text
setTimeout(回调函数, 毫秒数)   // 1 秒 = 1000 毫秒
```

两个参数：第一个是**时间到了要执行的函数**（回调函数），第二个是**时间**，单位毫秒。写 2000 就是 2 秒后执行。

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <title>setTimeout</title>
</head>
<body>
  <button class="btn">开始</button>
  <button class="btn2">取消计时</button>
  <script>
    const btn = document.querySelector('.btn');
    const btn2 = document.querySelector('.btn2');
    var timer; // 放在全局，两个按钮的事件函数都能访问

    btn.onclick = function () {
      timer = window.setTimeout(function () {
        console.log('时间到');
      }, 2000);
      console.log('点击了', timer); // 立即打印，不会等 2 秒
    };

    btn2.onclick = function () {
      clearTimeout(timer); // 传入编号，清除计时器
    };
    // 点"开始"     立即输出: 点击了 1；2 秒后输出: 时间到
    // 点"开始"后马上点"取消计时"     只输出: 点击了 2，"时间到"不会出现
  </script>
</body>
</html>
```

三个要点：

1. **计时器是异步的。** 调用 `setTimeout` 不会在原地等待，后面的代码立刻继续执行；只有时间到了，回调才会被自动执行。这是"点击了"先打印、"时间到"后打印的原因。

   在 Node 里也能验证这一点（`setTimeout` 是 ECMAScript 之外各环境都实现的核心 API，Node 同样有）：

   ```javascript
   const timer = setTimeout(() => console.log('B: 时间到'), 1000);
   console.log('A: 立刻执行');
   console.log('编号的类型：', typeof timer);
   // 输出:
   // A: 立刻执行
   // 编号的类型： object
   // 1 秒后 输出: B: 时间到
   ```

2. **`setTimeout` 返回一个编号**，标识这个计时器，习惯上赋值给变量 `timer`（叫什么都可以，就是个变量而已）。

3. **`clearTimeout(编号)` 取消计时器。** 要在别的地方取消，`timer` 变量就必须放在外层作用域，否则访问不到。

> [!warning] 注意
> 计时器编号在**浏览器里是数字**；在 **Node 里 `typeof` 是 `object`**，因为它返回的是一个 `Timeout` 对象而不是编号。好在两者都能原样传给对应的 `clearTimeout`，用法一致，所以示例里用 `typeof` 输出会得到不同结果。

### 10.1.3 setInterval 与重复计时

`setTimeout` 只在时间到达时触发**一次**。想每隔一秒重复触发，有两种办法。

**办法一：用 `setTimeout` 递归。**

思路很直接：第一次时间到了，再开一个 `setTimeout` 做同样的事。**计时器里又用计时器，这不就是递归吗**，所以把逻辑封装成一个函数，时间到了调用自己即可。

进一步优化，把"间隔多久"和"时间到了做什么"都交给调用者决定：前者作为参数 `duration`，后者作为回调 `callback` 传进来，递归调用自己时也要把 `callback` 传下去。这样这个函数就通用了，和定时显示时间、循环切换图片都是一回事。

```javascript
/**
 * 用 setTimeout 递归实现重复计时
 * @param {Function} callback 每次时间到达时执行的逻辑
 * @param {number} duration 间隔毫秒数
 */
function interval(callback, duration) {
  setTimeout(function () {
    callback();
    interval(callback, duration); // 时间到了，再开一个计时器
  }, duration);
}

let number = 0;
interval(function () {
  number++;
  console.log(number);
  if (number === 3) process.exit(); // 仅为演示：Node 中 3 次后退出
}, 100);
// 输出（每 100 毫秒一行）: 1  2  3
```

**这是无限递归，为什么不会栈溢出？** 调用 `interval` 时它只是设置了一个计时器就立刻执行完毕（计时器是异步的，不会等待），执行栈随即销毁；等时间到了，才回过头执行里面的函数。每次都一样：上一次的 `interval` 调用早已从调用栈弹出。**主线程上从来没有两个 `interval` 叠在一起**，所以不会栈溢出。

**办法二：直接用 `setInterval`。** `setInterval(函数, 毫秒数)` 表示每隔一段时间做某件事，功能和上面自己写的 `interval` 一模一样，同样返回编号，用 `clearInterval(编号)` 取消。

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <title>setInterval</title>
</head>
<body>
  <h1>0</h1>
  <button class="btn">开始</button>
  <button class="btn2">取消计时</button>
  <script>
    const h1 = document.querySelector('h1');
    let number = 0;
    let timer;

    document.querySelector('.btn').onclick = function () {
      timer = setInterval(function () {
        number++;
        h1.innerText = number; // 每秒加 1
      }, 1000);
    };

    document.querySelector('.btn2').onclick = function () {
      clearInterval(timer);
    };
    // 点"开始"后 h1 每秒变化: 1、2、3……；点"取消计时"后停止
  </script>
</body>
</html>
```

| 方法 | 作用 | 清除方法 |
|---|---|---|
| `setTimeout(fn, ms)` | 时间到达时执行**一次** | `clearTimeout(timer)` |
| `setInterval(fn, ms)` | 每隔一段时间**重复**执行 | `clearInterval(timer)` |

> [!warning] 注意
> 取消 `setInterval` 时用 `clearTimeout` 也能生效（浏览器里两者共用同一个编号池），但语义和可读性都不好，**要配对使用**：`setTimeout` 配 `clearTimeout`，`setInterval` 配 `clearInterval`。

> [!note] 补充
> `ms` 只是"**最早**执行时间"，不保证准时，原因见下一节。后台标签页里的计时器还会被浏览器**降频**（通常降到 1 秒甚至 1 分钟一次），所以用计时器做动画本来就不可靠，精确动画应该用 `requestAnimationFrame`。

### 10.1.4 计时不准的原因

**`setTimeout(fn, 1000)` 的含义是"至少等 1000 毫秒后执行 fn"，而不是"1000 毫秒后一定执行"。**

原因是 JS 单线程：回调函数不能插队，只能等**当前同步代码全部执行完、主线程空闲下来**才有机会执行。所以真正的时间 = 你设定的延迟 + 主线程被占用的时间。

下面这段实测（`# 输出` 是实际跑出来的结果）：

```javascript
const t1 = Date.now();
setTimeout(() => console.log('阻塞后回调等了', Date.now() - t1, 'ms'), 0);
const block = Date.now();
while (Date.now() - block < 300) {} // 空转 300ms，模拟主线程被占用
console.log('同步代码结束');
// 输出:
// 同步代码结束
// 阻塞后回调等了 305 ms（具体数值随机器变化，但一定 ≥ 300）
```

设成 0 毫秒的计时器，因为前面有 300 毫秒的死循环，最后也老老实实等了 300 毫秒以上。

> [!tip] 技巧
> 想让某段代码"尽快但晚于当前同步代码"执行，就写 `setTimeout(fn, 0)`（或省略毫秒数）。它会把 `fn` 排到当前任务之后，是常见的"延后执行"手段。注意浏览器对 `setTimeout` 有最小延迟钳制（嵌套层次较深时约 4 毫秒），所以写 0 也不是真的 0。

另外要提醒的是：**同一段同步代码里注册的多个同延迟计时器，按注册顺序执行**。这一点可以用来分析输出顺序题。

### 10.1.5 回调里的 this 与参数传递

计时器的回调是"**由浏览器调用的**"，不是由你的对象调用的。所以回调里的 `this` 不会指向你的对象。

```javascript
var obj = {
  name: '斑马鱼',
  say: function () {
    setTimeout(function () {
      console.log('普通函数回调 this.name =', this.name);
    }, 0);
    setTimeout(() => console.log('箭头函数回调 this.name =', this.name), 0);
  },
};
obj.say();
// 输出:
// 普通函数回调 this.name = undefined
// 箭头函数回调 this.name = 斑马鱼
```

结论：

- **普通函数**作为回调时，`this` 由调用方式决定。计时器回调是直接调用，`this` 指向全局对象（严格模式下是 `undefined`，所以上例输出 `undefined`）。想让 `this` 指向对象，要么在回调里写 `this` 时用 `bind(this)`，要么改用**箭头函数**。
- **箭头函数**没有自己的 `this`，写在哪就继承哪的 `this`，所以上例能拿到 `斑马鱼`。

**回调需要额外参数时**，不用绕道闭包，`setTimeout` 从第三个参数开始都会原样传给回调：

```javascript
setTimeout(function (a, b) {
  console.log('回调收到参数', a, b);
}, 0, 'x', 'y');
// 输出: 回调收到参数 x y
```

## 10.2 location

### 10.2.1 三个对话框方法

这三个方法前面都用过，属于 `window` 的方法：

| 方法 | 作用 | 返回值 |
|---|---|---|
| `alert(内容)` | 弹出提示框 | 无 |
| `confirm(内容)` | 弹出确认框 | 点"确定"返回 `true`，点"取消"返回 `false` |
| `prompt(内容)` | 让用户输入 | 输入的字符串（点"取消"返回 `null`） |

```javascript
const ok = confirm('确定删除吗？');
console.log(ok); // 点确定 输出: true；点取消 输出: false
```

自己测试代码时可以用，**实际项目不会用**：这些弹框的样式由浏览器决定，各浏览器都不一样，无法统一，一般自己写一个居中的 `div` 来模拟弹框。

> [!warning] 注意
> `alert`、`confirm`、`prompt` 都会**阻塞**页面：弹框出来时页面其他操作全部暂停，连计时器回调也得排队等着。调试时如果用它们观察计时器，实际间隔会被拉长，别把它当成计时器不准的证据。

### 10.2.2 URL 的组成

`location` 是**地址栏对象**，表示当前页面地址。以一个真实 URL 为例：

```text
http://127.0.0.1:5500/笔记/index.html?a=1&b=2#top
└─┬─┘ └────┬────┘└┬─┘└──────┬─────┘└───┬───┘└┬─┘
protocol hostname  port   pathname  search   hash
```

| 属性 | 含义 | 示例值 |
|---|---|---|
| `href` | 完整 URL 地址 | 整个地址 |
| `protocol` | 协议（应用层协议） | `'http:'` |
| `host` | 主机名 + 端口 | `'127.0.0.1:5500'` |
| `hostname` | 主机名（IP 或域名） | `'127.0.0.1'` |
| `port` | 端口号 | `'5500'` |
| `pathname` | 端口后面的**资源路径** | `'/%E7%AC%94%E8%AE%B0/index.html'` |
| `search` | 查询参数，`?` 后面的内容 | `'?a=1&b=2'` |
| `hash` | 哈希（锚链接，`#` 后面的内容） | `'#top'` |
| `origin` | 来源：协议 + 主机名 + 端口（**只读**） | `'http://127.0.0.1:5500'` |

主机名可以是 IP 地址，也可以是域名——**域名可以映射到 IP 地址**。`pathname` 里为什么有一堆"乱码"？因为路径里有中文。为了保证 URL 的标准性和跨平台兼容性，非 ASCII 字符会被转成百分号编码，这叫 **URL 编码**（也叫百分号编码）。如果直接在 URL 里写中文，不同系统或服务器可能误解这些字节，导致传输失败。

这些属性（`origin` 除外）**都是可读可写的**，改了地址栏就变了，从而触发页面重新加载或跳转。

浏览器里可以直接读 `location.protocol`，但 `location` 只能在浏览器里跑；在 Node 里可以用语法完全一致的 `URL` 对象做同样的练习：

```javascript
const url = new URL('http://127.0.0.1:5500/笔记/index.html?a=1&b=2#top');
console.log(url.protocol); // 输出: http:
console.log(url.host);     // 输出: 127.0.0.1:5500
console.log(url.hostname); // 输出: 127.0.0.1
console.log(url.port);     // 输出: 5500
console.log(url.pathname); // 输出: /%E7%AC%94%E8%AE%B0/index.html
console.log(url.search);   // 输出: ?a=1&b=2
console.log(url.hash);     // 输出: #top
console.log(url.origin);   // 输出: http://127.0.0.1:5500
console.log(url.href);     // 输出: http://127.0.0.1:5500/%E7%AC%94%E8%AE%B0/index.html?a=1&b=2#top

// URL 编码与解码
console.log(encodeURIComponent('笔记'));               // 输出: %E7%AC%94%E8%AE%B0
console.log(decodeURIComponent('%E7%AC%94%E8%AE%B0')); // 输出: 笔记
```

### 10.2.3 origin 与同源策略

**`origin` 是同源策略里的"源"。** 浏览器规定：一个网页只能访问与自己**来源相同**（协议、主机名、端口三者都相同）的资源，不能直接访问别人网站的资源，这就是 **同源策略**。前面提到的跨域限制，根子就在这里。要访问其他网站的资源，必须经过对方允许（比如对方响应里带上 CORS 头）。

`origin` 是**只读**的：如果能改，想访问谁的网站就把 `origin` 改成和谁同源，同源策略就形同虚设了。

> [!note] 补充
> 解析查询参数时不用手写字符串切割，用内置的 `URLSearchParams` 更方便。在上面的 Node 例子里：
> ```javascript
> console.log(new URLSearchParams(url.search).get('a')); // 输出: 1
> ```

### 10.2.4 跳转与刷新

| 方法 | 作用 |
|---|---|
| `location.assign(url)` | 跳转到新地址，**保存**历史记录，能用"返回"按钮回来 |
| `location.replace(url)` | 跳转到新地址，**不保存**历史记录，回不到跳转前的页面 |
| `location.reload()` | 重新加载当前页面（刷新） |

**什么时候用 `replace`？** 典型场景：登录成功后跳转到主页，不希望用户再按"返回"退回登录页，就用 `replace`。

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <title>location 跳转</title>
</head>
<body>
  <button class="assign">assign 跳转（可返回）</button>
  <button class="replace">replace 跳转（不可返回）</button>
  <button class="reload">刷新</button>
  <script>
    console.log(location.href, location.search, location.hash);
    document.querySelector('.assign').onclick = () => location.assign('https://www.baidu.com');
    document.querySelector('.replace').onclick = () => location.replace('https://www.baidu.com');
    document.querySelector('.reload').onclick = () => location.reload();
    // 用 assign 跳转后点浏览器"返回"能回到本页；用 replace 则回不来
  </script>
</body>
</html>
```

> [!note] 补充
> 直接给 `location` 赋值（`location = 'https://...'` 或 `location.href = '...'`）等价于 `assign`。另外，只修改 `location.hash` 不会重新加载页面，而是滚动到锚点并触发 `hashchange` 事件，早期单页应用（SPA）的路由就是基于它实现的。

## 10.3 history 与 navigator

### 10.3.1 history

`history` 是历史记录对象。**它不是浏览器的历史记录**——那是用户隐私，不允许 JS 读取。它特指**当前标签页**访问过的页面，而且只能拿到很简略的信息。

| 成员 | 作用 |
|---|---|
| `history.length` | 当前标签页的历史记录数量（每条具体是什么拿不到） |
| `history.back()` | 后退一页 |
| `history.forward()` | 前进一页 |
| `history.go(n)` | 正数前进、负数后退：`go(1)` 前进一页、`go(-1)` 后退一页、`go(-3)` 后退 3 页 |

```javascript
console.log(history.length); // 输出: 11（随当前标签页访问情况而定）
history.back(); // 相当于点浏览器"后退"
history.go(-3); // 后退 3 页
```

> [!note] 补充
> HTML5 新增了 `history.pushState(state, title, url)`、`history.replaceState()` 和 `popstate` 事件，它们能在**不刷新页面**的前提下改写地址栏并保存一条记录——这正是现代单页应用路由的实现基础。本章只作了解，后面会再遇到。

### 10.3.2 navigator

`navigator` 和浏览器相关，理论上记录了浏览器名称、版本等信息。但其中**很多内容是假的**，了解即可：

| 属性 | 含义 | Chrome 中的实际返回 |
|---|---|---|
| `appCodeName` | 浏览器代码名 | `'Mozilla'`（并不是 Chrome） |
| `appName` | 浏览器名称 | `'Netscape'`（网景浏览器，早已倒闭） |
| `platform` | 系统平台 | 如 `'MacIntel'`，哪怕电脑是 Windows |

浏览器厂商认为，让 JS 拿到用户的浏览器和系统信息属于侵犯隐私，所以这些属性全都返回固定的假值来保护用户；其他属性有的能拿到、有的拿不到。

```javascript
console.log(navigator.appCodeName); // 输出: Mozilla
console.log(navigator.appName);     // 输出: Netscape
console.log(navigator.platform);    // 输出: MacIntel（或 Win32 等）
```

`userAgent` 是相对可靠的一个，它能反映出浏览器内核与大致版本，但**同样可以伪造**，所以用来做浏览器判断并不稳妥。正确的做法是**特性检测**：需要某个能力就直接判断它是否存在。

```javascript
// 不推荐：按浏览器名字分岔，名字还能被伪造
// 推荐：直接检测要用到的能力
if (typeof requestAnimationFrame === 'function') {
  // 用 requestAnimationFrame 做动画
} else {
  // 退回到计时器方案
}
```

> [!warning] 注意
> `userAgent` 判断写过一次就会变成技术债：新浏览器层出不穷，规则会越写越长。**"能不能用"永远比"是什么浏览器"更准确**。

## 10.4 screen、open 与窗口尺寸

### 10.4.1 screen 对象

`screen` 是屏幕对象，结构很简单：

| 属性 | 含义 |
|---|---|
| `screen.width` / `screen.height` | 屏幕宽高 |
| `screen.availWidth` / `screen.availHeight` | 屏幕可用宽高（扣掉任务栏、Dock 等） |

```javascript
console.log(screen.width, screen.height);           // 输出: 1920 1080
console.log(screen.availWidth, screen.availHeight); // 输出: 1920 1040（少掉任务栏）
```

再提醒一次容易混的一组概念：

- `screen.*`：**显示器**的尺寸；
- `window.innerWidth` / `innerHeight`：**浏览器窗口视口**尺寸，会随窗口缩放变化；
- `document.documentElement.scrollTop` 等：**滚动**相关，属于 DOM。

这三类数值经常一起出现在响应式布局代码里，别搞混。

### 10.4.2 window.open 打开新窗口

以前打开新窗口只能靠 `a` 元素的超链接，现在可以用 JS 打开：

```text
window.open(url, target, windowFeatures)   // 三个参数都可选
```

| 参数 | 说明 |
|---|---|
| `url` | 页面（资源）路径。URL 即 Uniform Resource Locator，统一资源定位符，用来定位网络资源。不传则打开空白页 |
| `target` | 打开目标，与 `a` 元素的 `target` 一致：`_self` 当前窗口、`_blank` 新窗口；默认空字符串，效果同 `_blank` |
| `windowFeatures` | 窗口特性配置，见下 |

`target` 还可以传**自定义字符串**，相当于给新窗口**起个名字**：之后每次都会在这个同名窗口里打开，而不会再新开窗口。这个名字也可以写在 `a` 元素或 `form` 元素的 `target` 属性里。

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <title>window.open</title>
</head>
<body>
  <button class="btn">新页面</button>
  <!-- target 写窗口名：会在 open 打开的 myWindow 窗口里打开 -->
  <a href="https://www.baidu.com" target="myWindow">链接</a>

  <script>
    document.querySelector('.btn').onclick = function () {
      // open();                                    // 不传参：打开空白页
      // open('https://www.baidu.com');             // 新窗口打开
      // open('https://www.baidu.com', '_self');    // 当前窗口打开
      open('https://www.baidu.com', 'myWindow');    // 命名窗口，多次点击只复用这一个
    };
    // 先点"新页面"打开窗口，再回来点"链接"，会在刚才那个窗口中打开
  </script>
</body>
</html>
```

有些网站打开后莫名其妙给你弹出几个新窗口，用的就是这个方法。

**按名字找目标时不只是找窗口，还会找 `iframe`。** 给 `iframe` 加 `name="myWindow"`，`open` 按名字查找时就会找到它，从而在 iframe 内部打开；`target="myWindow"` 的 `a` 元素点击后同样如此。

```html
<iframe name="myWindow" src="https://www.baidu.com" width="600" height="300"></iframe>
<!-- 内联事件里 open 会被解析成 document.open，所以要写 window.open -->
<button onclick="window.open('https://www.baidu.com', 'myWindow')">新页面</button>
```

> [!warning] 注意
> 在 HTML 内联事件里写 `open(...)` 会被当成 `document.open`（用来重写整个文档），结果是把页面清空；必须显式写 `window.open(...)`。这正是"省略 `window.`"的一个例外。

### 10.4.3 第三个参数与弹窗拦截

`windowFeatures` 用字符串传入，多个特性用逗号分隔，用于定义新窗口的外观和行为：

```javascript
open('https://www.baidu.com', 'myWindow', 'width=600,height=400,left=100,top=100');
// 弹出 600×400 的小窗口，距屏幕左边、上边各 100px（不设 left/top 则默认在左上角）
```

现代浏览器都内置了**弹出窗口阻止程序**：只有**直接响应用户输入**（点击、输入等）而打开的窗口才允许弹出，否则会被拦截，地址栏会给出"已拦截弹出式窗口"的提示（可以手动设置允许）。不只是弹窗，打开新标签页同样受限。

- 把 `click` 改成 `mouseenter`（鼠标移入就弹）→ 被拦截；
- `click`、输入框的 `input` 事件 → 不拦截。

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <title>弹窗拦截</title>
</head>
<body>
  <button class="btn">移入弹窗（会被拦截）</button>
  <input class="ipt" placeholder="输入即弹窗（不会拦截）">
  <script>
    const features = 'width=600,height=400,left=100,top=100';
    document.querySelector('.btn').addEventListener('mouseenter', function () {
      const w = window.open('https://www.baidu.com', '', features);
      console.log(w === null ? '被拦截了' : '打开了');
    });
    document.querySelector('.ipt').addEventListener('input', function () {
      window.open('https://www.baidu.com', '', features);
    });
    // 鼠标移入按钮 输出: 被拦截了
  </script>
</body>
</html>
```

这是为了防止恶意网站：用户刚打开网站还没操作就弹出一堆窗口，体验极差。

### 10.4.4 返回的窗口对象

`window.open` 会返回一个对象，就是**新窗口的 `window` 对象**——只要开一个窗口，就有一个对应的 `window` 对象，所以可以像操作当前窗口一样操作它。

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <title>操作弹出的窗口</title>
</head>
<body>
  <button class="open">弹出</button>
  <button class="small">变小</button>
  <button class="big">放大 100</button>
  <button class="scroll">向下滚 100</button>
  <button class="close">关闭</button>
  <script>
    var w; // 放全局，其他按钮也能用
    const $ = (s) => document.querySelector(s);

    $('.open').onclick = function () {
      // 打开空白页并写入内容，这样才能访问它的 document
      w = window.open('', '', 'width=600,height=400');
      w.document.body.innerHTML = '<div style="height:2000px">弹出的窗口</div>';
      console.log(w.document.body.textContent); // 输出: 弹出的窗口
    };
    $('.small').onclick = () => w.resizeTo(100, 100); // 改为 100×100
    $('.big').onclick = () => w.resizeBy(100, 100);   // 宽高各增加 100
    $('.scroll').onclick = () => w.scrollBy(0, 100);  // 相对滚动
    $('.close').onclick = () => w.close();            // 关闭窗口
  </script>
</body>
</html>
```

几个要点：

- **跨域限制**：打开百度后访问 `w.document` 会抛 `Uncaught SecurityError`（未捕获的安全错误）。不是没有这个属性，而是域名不同、没有权限控制它，这就是**跨域**。打开自己的页面（比如本章的轮播图）就能访问 `w.document`。
- **调整尺寸**：`w.resizeTo(宽, 高)` 设为指定尺寸，`w.resizeBy(宽增量, 高增量)` 在当前尺寸上增减。
- **滚动**：`w.scroll(x, y)` / `scrollTo` 滚动到指定位置，`scrollBy(x, y)` 相对滚动。
- **关闭**：`w.close()`。

> [!warning] 注意
> `resizeTo` / `resizeBy` **只能改变通过代码弹出的窗口**。用户自己打开的窗口，或代码打开的新标签页，都改不了。原因也很合理：如果浏览器窗口能被 JS 随意控制，恶意网站就能把窗口缩到极小，再监听 `resize` 事件——你一放大它立刻缩回去，用户就没法用浏览器了。

> [!note] 补充
> `open` 第三个参数还有很多特性，但兼容性差、各浏览器表现不一，实际基本用不到，可查 MDN 了解。实际开发中连弹窗都很少用 `open`——需要弹窗时用一个居中的 `div` 模拟即可。`open` 一般只用来打开新窗口。另外，打开第三方网站时新页面可以通过 `window.opener` 反向访问原页面（甚至改 `opener.location`）；安全的做法是在第三个参数里加 `noopener`，或在 `a` 上写 `rel="noopener"`（现代浏览器对 `target="_blank"` 已默认 `noopener`）。不同源窗口之间要通信，得用 `postMessage`。

## 10.5 console 与调试

### 10.5.1 log 与 dir

我们一直在用 `console.log`。打印普通对象时它和 `console.dir` 看起来一样；但打印 `document`、DOM 元素这类对象时，`log` 显示的是 `#document` 加 HTML 元素结构，想看**对象本身的结构**（属性和方法），就要用 `console.dir`。

```javascript
const obj = { a: 1 };
console.log(obj.valueOf() === obj); // 输出: true（普通对象的 valueOf 返回自身）
console.log(obj);                   // 输出: { a: 1 }
console.dir(obj);                   // 输出: { a: 1 }（普通对象两者一样）
// 浏览器中：
// console.log(document); // 显示 #document 及 HTML 元素树
// console.dir(document); // 显示 document 对象的属性结构（可逐层展开）
```

> [!warning] 注意
> 有一种流传的说法是"`log` 打印的是 `valueOf` 的返回值，`dir` 打印的是对象结构"。这个解释并不准确：`document.valueOf()` 返回的就是 `document` 本身，两者的差别不在 `valueOf`。真实原因是**浏览器控制台对 DOM 节点做了特殊显示**——`log` 把 DOM 节点渲染成 HTML 元素树，`dir` 则始终按 JS 对象展示属性。所以 `resizeTo` 这类方法在 `log` 里看不到、在 `dir` 里能看到。

### 10.5.2 time 与 timeEnd

`console.time()` 和 `console.timeEnd()` 是一对，用于**计算一段代码的执行时间**。可以传一个参数作为计时器名字，**名字相同的才是一组**——因为页面上可以同时存在多组计时。

```javascript
console.time('全部');

console.time('计时');
let sum = 0;
for (let i = 0; i < 100000; i++) {
  sum += i;
}
console.timeEnd('计时'); // 输出: 计时: 1.2ms（随机器变化）

let sum2 = 0;
for (let i = 0; i < 100000; i++) {
  sum2 += i;
}
console.timeEnd('全部'); // 输出: 全部: 2.5ms（两个循环的总耗时）
```

### 10.5.3 screen 之外：这些方法放在哪

到这里 BOM 的常用内容就齐了。回看一遍，本章的知识点可以按"窗口、地址、记录、屏幕"四类记住：

| 类别 | 对象 / 方法 | 一句话作用 |
|---|---|---|
| 窗口本身 | `open` / `close` / `resizeTo` / `resizeBy` / `scroll*` | 开窗、关窗、改尺寸、滚动 |
| 地址栏 | `location.*` / `assign` / `replace` / `reload` | 读 URL、跳转、刷新 |
| 历史记录 | `history.*` | 前进、后退 |
| 环境信息 | `navigator` / `screen` | 浏览器与屏幕信息 |
| 交互与调试 | `alert` / `confirm` / `prompt` / `console.*` | 弹框与调试 |

## 10.6 实战：无缝轮播图

### 10.6.1 需求与整体思路

**轮播图的逻辑很简单：隔一段时间切换一张图片。** 难的是"无缝"——滚到最后一张还能继续往后，滚到第一张还能继续往前，用户感觉不到边界。

实现思路分两半：

- **横向滚动**：把所有图片横向排成一排，容器只露出一张图，切换时整体做 `transform` 位移。位移由 `transition` 补间，就有滑动动画。
- **无缝**：在最前面放一张**最后一张图的克隆**，在最后面放一张**第一张图的克隆**。滑到克隆图之后，再**无过渡地瞬间弹回**真正的图——因为两张图长得一模一样，用户看不出来。

```text
原始：      [0] [1] [2] [3] [4]
克隆后：[4'] [0] [1] [2] [3] [4] [0']
索引：   -1   0   1   2   3   4   len
```

**注意索引的约定：`currentIndex` 只按真实图片计算，不含克隆图**，所以 5 张图索引是 0~4；`-1` 表示前面那张克隆图，`5`（即 `images.length`）表示后面那张克隆图。这个约定贯穿整套代码。

### 10.6.2 页面结构与样式

结构分四层：最外层 `.carousel-container` 是可视窗口；`.carousel` 横向装所有图片；左右各一个箭头按钮；底部一排指示器（indicator，就是小圆点）。

样式上几个关键点，都直接写在下面的完整代码里：

- 容器固定宽高、`overflow: hidden`——只露出当前这一张；
- `.carousel` 用 `display: flex` 让图片横向排列；
- 每个 `a` 设 `flex: 0 0 100%`——**不拉伸、不压缩、宽度 100%**，保证一屏正好一张；
- 图片 `object-fit: cover` 防止拉伸，`display: block` 去掉图片下方的基线缝隙；
- 箭头按钮绝对定位，用到 SVG 时父元素要显式给宽高，否则绝对定位后宽度为 0，SVG 会跟着缩没；
- 过渡**不写在 CSS 里**，由 JS 控制（因为要能瞬时取消，见 10.6.5）。

### 10.6.3 构造函数与生成图片

按老规矩先写构造函数 `Carousel`，需要的数据只有两个：容器 `container` 和图片数组 `images`。获取元素的代码不要写在全局，应该在 DOM 树构建完成时取，所以放进 `DOMContentLoaded` 回调里。

生成图片的 `initImages` 方法遍历 `images` 拼出 `<a><img></a>` 字符串，赋给 `.carousel` 的 `innerHTML`；随后克隆首尾两张：把**第一张的克隆加到末尾**，把**最后一张的克隆插到开头**。克隆必须用 `cloneNode(true)`（深拷贝，因为 `a` 里面才是图片），而且**一定要先克隆再插入**——直接 `appendChild` 原来的节点是"移动"而不是"复制"。

> [!note] 补充
> `a` 的 `href` 如果每张图都不同，可以把 `images` 的每一项写成 `{ src, href }` 对象。示例里统一用 `'#'` 代替。为了让代码不依赖本地图片文件，示例用 JS 生成纯色 SVG 图片当占位；换真实项目时把 `images` 换成 `'./images/1.jpg'` 这样的路径即可，其余代码不用动。

### 10.6.4 索引、位置与指示器

- `updatePosition(transition)`：把 `.carousel` 整体左移。因为前面多了一张克隆图，偏移量是 `-(currentIndex + 1) * 100%`——`currentIndex` 为 0 时正好是 `translateX(-100%)`，显示真正的第一张。
- `initIndicators`：拼出和图片数量相同的指示器，每个带 `data-index` 自定义属性，方便点击时知道跳哪一张。
- `updateIndicators`：循环所有指示器，索引等于 `currentIndex` 的加 `active`，其他移除。
- `toIndex(index)`：统一入口——改 `currentIndex`，再更新位置和指示器。里面有两道 `return`：索引没变就直接返回；`index < -1` 或 `index > images.length` 也返回（`-1` 和 `5` 是克隆图，可以到达；`-2`、`6` 就越界了）。

用 Node 单独验证这段索引推进与越界逻辑（不涉及 DOM 的部分）：

```javascript
function canGo(images, currentIndex, index) {
  return !(index === currentIndex || index < -1 || index > images.length);
}
const images = ['1', '2', '3', '4', '5']; // 5 张真实图片
console.log(canGo(images, 0, -1)); // 输出: true  （前克隆图，可以到达）
console.log(canGo(images, 0, 0));  // 输出: false （和当前相同，跳过）
console.log(canGo(images, 0, 5));  // 输出: true  （后克隆图，可以到达）
console.log(canGo(images, 0, 6));  // 输出: false （越界）
console.log(canGo(images, 0, -2)); // 输出: false （越界）
```

调试技巧：把创建的对象赋给全局变量 `carousel`，就能在控制台直接调用 `carousel.toIndex(2)` 测试。

### 10.6.5 无缝循环的关键

切到索引 5（后面那张克隆图）之后，要**在用户感知不到的情况下瞬间切回 0**，这样用户又能继续往后切，感觉就像无限循环；往前切到 `-1` 时同理，瞬间切到 4。这个判断写在 `handleLoop` 里。

**难点一：什么时候执行。** 如果在 `toIndex` 末尾直接调用，会发现从 4 切到 5 时直接跳到了第一张——因为 JS 执行很快，浏览器不会每行代码渲染一次，等代码执行完再渲染时，位置已经是第一张了，滑动动画整个丢失。正确做法是**等过渡动画结束再执行**，也就是监听 `transitionend` 事件（和手风琴案例里用过的是同一个事件）。

**难点二：瞬移不能带过渡。** 所以 `updatePosition` 加一个参数 `transition`：为 `true` 时设置 `transition: transform .3s`，为 `false` 时设为 `none`。`handleLoop` 里传 `false`，其余地方传 `true`。

**难点三：`this` 指向。** `transitionend` 的回调不是由我们的对象调用的，所以要给 `handleLoop` 加 `bind(this)`。

用 5 张图的例子把整条流程走一遍，看看每次位移到哪（`translateX` 数值为 Node 实测）：

```javascript
function translateX(currentIndex) {
  return 'translateX(-' + (currentIndex + 1) * 100 + '%)';
}
console.log(translateX(0)); // 输出: translateX(-100%)   真图 0
console.log(translateX(4)); // 输出: translateX(-500%)   真图 4
console.log(translateX(5)); // 输出: translateX(-600%)   后克隆图 0'
console.log(translateX(-1)); // 输出: translateX(-0%)    前克隆图 4'
```

> [!tip] 技巧
> `transitionend` 会在**子元素**的过渡结束时也冒泡到 `.carousel` 上。本例中图片本身没有过渡，所以不判断 `e.target` 也不会出问题；但更稳妥的写法是在回调里加一句 `if (e.target !== this.carousel) return;`，避免以后给图片加上过渡后触发意外的 `handleLoop`。

### 10.6.6 箭头、指示器与自动播放

- **箭头**：`prev` 点击 → `toIndex(currentIndex - 1)`；`next` 点击 → `toIndex(currentIndex + 1)`，都要 `bind(this)`。
- **指示器**：用**事件委托**给 `.indicators` 容器注册点击，判断 `e.target.classList.contains('indicator')`；跳哪一张从 `e.target.dataset.index` 取，注意它是**字符串**，要用 `parseInt` 转成整数。
- **自动播放**：用 `setInterval` 每隔一段时间调用 `toIndex(currentIndex + 1)`，返回值存进 `this.autoPlayTimer`，在 `init` 中调用。
- **悬停暂停**：用户把鼠标移上来，多半是想仔细看这张图。写一个 `stopAutoPlay` 方法清理计时器，在容器上注册 `mouseenter`（停）和 `mouseleave`（继续）。

### 10.6.7 完整代码

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <title>无缝轮播图</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }

    .carousel-container {
      position: relative;          /* 作为按钮、指示器的定位参照 */
      width: 1200px;
      height: 600px;
      margin: 30px auto;
      border: 1px solid #ccc;
      border-radius: 10px;
      box-shadow: 0 8px 20px rgba(0, 0, 0, .1);
      overflow: hidden;            /* 只露出一张图 */
    }
    .carousel {
      display: flex;               /* 图片横向排列 */
      height: 100%;
      /* 过渡由 JS 的 updatePosition 控制：要瞬移时必须能砍掉 */
    }
    .carousel a {
      flex: 0 0 100%;              /* 不拉伸、不压缩、宽度 100% */
    }
    .carousel img {
      display: block;              /* 去掉图片下方的基线缝隙 */
      width: 100%;
      height: 100%;
      object-fit: cover;           /* 防止拉伸变形 */
    }

    .carousel-btn {
      position: absolute;
      top: 50%;
      transform: translateY(-50%);
      width: 50px;
      height: 50px;
      border-radius: 50%;
      background: rgba(0, 0, 0, .3);
      cursor: pointer;
      display: none;               /* 默认隐藏 */
      justify-content: center;     /* 让内部 SVG 居中 */
      align-items: center;
    }
    .carousel-btn:hover { background: rgba(0, 0, 0, .5); }
    .carousel-btn svg { width: 32px; height: 32px; fill: #fff; }
    .carousel-btn.prev { left: 20px; }
    .carousel-btn.next { right: 20px; }
    .carousel-container:hover .carousel-btn { display: flex; } /* 鼠标移入才显示 */

    .indicators {
      position: absolute;
      bottom: 20px;
      left: 50%;
      transform: translateX(-50%);
      display: flex;
      gap: 8px;
    }
    .indicator {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: rgba(0, 0, 0, .3);
      cursor: pointer;
      transition: width .3s;       /* 激活时宽度 8 → 20，做补间 */
    }
    .indicator.active {
      width: 20px;
      border-radius: 4px;          /* 宽度变了，圆角改用高度的一半 */
      background: #fff;
      box-shadow: 0 0 4px rgba(0, 0, 0, .3); /* 防止遇到纯白背景看不清 */
    }
  </style>
</head>
<body>
  <div class="carousel-container">
    <div class="carousel"></div>
    <div class="carousel-btn prev">
      <svg viewBox="0 0 24 24"><path d="M15.4 7.4 14 6l-6 6 6 6 1.4-1.4L10.8 12z"/></svg>
    </div>
    <div class="carousel-btn next">
      <svg viewBox="0 0 24 24"><path d="M8.6 16.6 10 18l6-6-6-6-1.4 1.4 4.6 4.6z"/></svg>
    </div>
    <div class="indicators"></div>
  </div>

  <script>
    /**
     * 轮播图构造函数
     * @param {HTMLElement} container 轮播图容器
     * @param {string[]} images 图片路径数组
     */
    function Carousel(container, images) {
      this.container = container;
      this.images = images;
      this.currentIndex = 0; // 当前图片索引（按真实图片算，不含克隆图）
      this.carousel = container.querySelector('.carousel');
      this.indicators = container.querySelector('.indicators');
      this.prev = container.querySelector('.prev');
      this.next = container.querySelector('.next');
      this.autoPlayTimer = null;

      this.init = function () {
        this.initImages();
        this.initIndicators();
        this.registerEvents();
        this.autoPlay();
      };

      // 生成图片，并克隆首尾用于无缝衔接
      this.initImages = function () {
        var html = '';
        this.images.forEach(function (src) {
          html += '<a href="#"><img src="' + src + '" alt=""></a>';
        });
        this.carousel.innerHTML = html;

        // 先克隆再插入，否则就是移动原节点
        var first = this.carousel.firstElementChild;
        var last = this.carousel.lastElementChild;
        this.carousel.appendChild(first.cloneNode(true));          // 第一张的克隆放到最后
        this.carousel.insertBefore(last.cloneNode(true), first);   // 最后一张的克隆放到最前
        this.updatePosition(false);
      };

      // 更新位置；transition 为 true 时带过渡动画
      this.updatePosition = function (transition) {
        this.carousel.style.transition = transition ? 'transform .3s' : 'none';
        // 前面有一张克隆图，所以 +1
        this.carousel.style.transform =
          'translateX(-' + (this.currentIndex + 1) * 100 + '%)';
      };

      // 生成指示器，data-index 记录对应图片索引
      this.initIndicators = function () {
        var html = '';
        this.images.forEach(function (src, index) {
          html += '<div class="indicator" data-index="' + index + '"></div>';
        });
        this.indicators.innerHTML = html;
        this.updateIndicators();
      };

      // 更新指示器激活状态
      this.updateIndicators = function () {
        var items = this.indicators.children;
        for (var i = 0; i < items.length; i++) {
          if (i === this.currentIndex) {
            items[i].classList.add('active');
          } else {
            items[i].classList.remove('active');
          }
        }
      };

      // 跳转到指定图片索引
      this.toIndex = function (index) {
        // 索引没变就不动；-1 和 images.length 是克隆图，再往外就越界
        if (index === this.currentIndex || index < -1 || index > this.images.length) {
          return;
        }
        this.currentIndex = index;
        this.updatePosition(true);
        this.updateIndicators();
      };

      // 过渡结束后调用：从克隆图无过渡地弹回真实的图
      this.handleLoop = function () {
        if (this.currentIndex === -1) {
          this.currentIndex = this.images.length - 1; // 前克隆图 → 最后一张真图
        } else if (this.currentIndex === this.images.length) {
          this.currentIndex = 0;                      // 后克隆图 → 第一张真图
        } else {
          return; // 不在克隆图上，无需处理
        }
        this.updatePosition(false); // 不带过渡，用户感知不到
        this.updateIndicators();
      };

      this.registerEvents = function () {
        // 过渡结束才处理无缝循环；回调不是对象调用的，必须 bind(this)
        this.carousel.addEventListener('transitionend', function (e) {
          if (e.target !== this.carousel) return; // 忽略子元素冒泡上来的过渡
          this.handleLoop();
        }.bind(this));

        this.prev.addEventListener('click', function () {
          this.toIndex(this.currentIndex - 1);
        }.bind(this));
        this.next.addEventListener('click', function () {
          this.toIndex(this.currentIndex + 1);
        }.bind(this));

        // 事件委托：点击指示器跳转
        this.indicators.addEventListener('click', function (e) {
          if (e.target.classList.contains('indicator')) {
            this.toIndex(parseInt(e.target.dataset.index)); // dataset 取到的是字符串
          }
        }.bind(this));

        // 鼠标移入暂停，移出继续
        this.container.addEventListener('mouseenter', function () {
          this.stopAutoPlay();
        }.bind(this));
        this.container.addEventListener('mouseleave', function () {
          this.autoPlay();
        }.bind(this));
      };

      this.autoPlay = function () {
        this.autoPlayTimer = setInterval(function () {
          this.toIndex(this.currentIndex + 1);
        }.bind(this), 1000);
      };

      this.stopAutoPlay = function () {
        clearInterval(this.autoPlayTimer);
      };

      this.init();
    }

    // 用纯色 SVG 生成占位图片，避免依赖本地图片文件
    function makeImage(text, color) {
      var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="600">' +
        '<rect width="100%" height="100%" fill="' + color + '"/>' +
        '<text x="50%" y="50%" font-size="120" fill="#fff" text-anchor="middle" dy=".35em">' +
        text + '</text></svg>';
      return 'data:image/svg+xml,' + encodeURIComponent(svg);
    }

    var carousel; // 放全局，方便在控制台调试：carousel.toIndex(2)
    document.addEventListener('DOMContentLoaded', function () {
      var container = document.querySelector('.carousel-container');
      var images = [
        makeImage('1', '#e74c3c'),
        makeImage('2', '#27ae60'),
        makeImage('3', '#2980b9'),
        makeImage('4', '#8e44ad'),
        makeImage('5', '#f39c12'),
      ];
      carousel = new Carousel(container, images);
      console.log('当前索引', carousel.currentIndex);
      // 输出: 当前索引 0
      // 之后每秒自动切到下一张；5 → 1 无缝衔接；鼠标移入暂停、移出继续
    });
  </script>
</body>
</html>
```

> [!note] 补充
> 这里所有方法都写在构造函数内部（`this.xxx = function`），每创建一个轮播图对象就会把这些函数重新创建一遍。学完原型之后可以把它们挪到 `Carousel.prototype` 上共享，这是原型章节要解决的问题。

## 本章小结

- **BOM** 是浏览器对象模型，即 `window` 中除 `document` 之外的内容，分**方法**和**对象**两类；`window` 的方法可以直接调用（内联 `onclick` 里的 `open` 除外）。
- **`setTimeout(fn, ms)`** 到点执行一次，**异步、不阻塞后续代码**，返回计时器编号，用 `clearTimeout` 取消。
- 用 `setTimeout` 递归可实现重复计时且**不会栈溢出**（每次调用立即出栈）；`setInterval` 直接重复执行，用 `clearInterval` 取消，二者要配对使用。
- **`ms` 只是最早执行时间**：回调要等主线程空闲，真正延迟 = 设定值 + 阻塞时间；后台标签页还会被降频。`setTimeout(fn, 0)` 是常用的"延后到同步代码之后执行"。
- 计时器回调里的 `this` 不指向你的对象（普通函数直接调用，`this` 为全局对象或 `undefined`）；用**箭头函数**或用 `bind(this)` 固定。回调的额外参数从第三个参数往后传。
- **`location`** 提供 `href`、`protocol`、`host`、`hostname`、`port`、`pathname`、`search`、`hash`（大多可读可写，改了会跳转）和只读的 `origin`；中文路径会被 URL 编码；`assign` 可返回、`replace` 不可返回、`reload` 刷新。
- **`origin` 是同源策略的"源"**（协议 + 主机名 + 端口），只读；不同源不能互相访问资源，这就是跨域。
- **`history`** 只能拿到当前标签页的 `length` 和 `back`/`forward`/`go`；`pushState` 能改地址栏而不刷新，是 SPA 路由的基础。
- **`navigator`** 的多数信息是保护隐私的假值；判断浏览器应做**特性检测**而不是看 `userAgent`；**`screen`** 提供屏幕宽高与可用宽高。
- **`window.open(url, target, features)`**：`target` 可用 `_self`/`_blank`/自定义窗口名（也能对应 `iframe` 的 `name`）；非用户输入触发的弹窗会被**拦截**；返回新窗口的 `window` 对象，`resizeTo`/`resizeBy` 只对代码弹出的窗口有效，同源才能访问其 `document`。
- **`alert`/`confirm`/`prompt`** 只用于测试，且会阻塞页面；项目中用 `div` 模拟弹框。
- **`console.dir`** 按对象结构展示（看 DOM 元素属性用它），**`console.time`/`timeEnd`** 按名字配对计时。
- **无缝轮播图** = 首尾克隆 + `translateX(-(index+1)*100%)` 位移 + 过渡结束后无过渡瞬移；再加箭头、事件委托的指示器、自动播放与悬停暂停。

## 练习

1. 写出下面代码的输出顺序，并说明原因：
   ```javascript
   console.log('A');
   setTimeout(() => console.log('B'), 0);
   console.log('C');
   ```

2. 写一个 `countDown(n)`：每秒输出一次 `n`、`n-1`……直到 1，再输出"结束"并停止。

3. 轮播图有 5 张真图，`currentIndex` 为 4 时点击"下一张"，依次会发生什么？为什么 `handleLoop` 不能直接写在 `toIndex` 的末尾？

4. 先执行 `open('a.html', 'win1')`，再执行 `open('b.html', 'win1')`，一共会打开几个新窗口？如果第二次把 `win1` 改成 `'_blank'` 呢？

5. 为什么 `location.origin` 设计成只读？它和同源策略是什么关系？

6. 用 `console.time`/`timeEnd` 测量"数组 `push` 10 万次"和"整段代码"的耗时，要求两组计时同时存在。

7. 判断：`setTimeout(fn, 1000)` 一定会在 1000 毫秒后执行 `fn`。这句话对吗？为什么？

<details><summary>参考答案</summary>

1. `A`、`C`、`B`。计时器是异步的，回调要等当前同步代码全部执行完才执行，即使延迟是 0。

2.
```javascript
function countDown(n) {
  console.log(n);
  if (n === 1) {
    setTimeout(() => console.log('结束'), 1000);
    return; // 不再开启新的计时器，自然停止
  }
  setTimeout(() => countDown(n - 1), 1000);
}
countDown(3);
// 输出（每秒一行）: 3  2  1  结束
```

3. 点击"下一张"调用 `toIndex(5)`：`currentIndex` 从 4 变成 5，带过渡移动到后面那张克隆图（`translateX(-600%)`）；此时没有真实图片对应索引 5，所以指示器都不激活。过渡结束触发 `transitionend` → `handleLoop` 发现索引等于 `images.length`，把索引改成 0，无过渡地瞬移到真正的第一张（`translateX(-100%)`）并激活第一个指示器。

   如果写在 `toIndex` 末尾，两次位置修改发生在**同一段同步代码**里，浏览器只渲染最终结果，用户会看到"直接跳到第一张"，向后滑的动画整个丢失。所以必须等过渡结束（`transitionend`）再执行。

4. 第一种情况只打开 **1 个**新窗口：`win1` 是窗口名，第二次会在同名窗口中打开 `b.html`，把前面的内容替换掉。第二次改成 `'_blank'` 就会再开一个，共 **2 个**。

5. 同源策略规定网页只能访问与自己 `origin`（协议 + 主机名 + 端口）相同的资源。如果 `origin` 可改，任何网站都能把自己伪装成目标网站的源，同源策略立刻失效，所以它必须只读。

6.
```javascript
console.time('整段');
console.time('push');
const arr = [];
for (let i = 0; i < 100000; i++) {
  arr.push(i);
}
console.timeEnd('push'); // 输出: push: 2.19ms（随机器变化）
console.log(arr.length); // 输出: 100000
console.timeEnd('整段'); // 输出: 整段: 2.6ms（随机器变化）
```

7. 不对。`ms` 只是**最早**执行时间，不保证准时。回调必须等主线程上的同步代码全部执行完、主线程空闲后才能运行，所以真实延迟 = 设定值 + 主线程被占用的时间；此外后台标签页里的计时器还会被浏览器降频。

</details>
