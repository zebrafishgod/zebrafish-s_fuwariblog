---
title: "Python 爬虫篇 · 第 3 章：爬虫入门与 HTTP 协议"
slug: python-crawler-03
published: 2026-11-17
updated: 2026-11-17
description: "先划清法律红线，再用 urllib 写出第一个爬虫；然后从客户端-服务器模型讲到 URL 的组成，最后把 HTTP 协议从请求格式、状态码一路讲到 1.0/1.1/2/3 四个版本的演进。这一章是整门课的理论地基，后面所有工具都是在实现这套协议。"
tags: ["Python 爬虫篇"]
category: Python 学习
draft: false
lang: zh_CN
---

上一章：[Python 爬虫篇第 2 章：函数与面向对象](/posts/python-crawler-02/) · [课程目录](/posts/python-course/) · 下一章：[Python 爬虫篇第 4 章：网页基础与项目环境](/posts/python-crawler-04/)

---

> 本章内容：先划清法律红线，再用 urllib 写出第一个爬虫；然后从客户端-服务器模型讲到 URL 的组成，最后把 HTTP 协议从请求格式、状态码一路讲到 1.0/1.1/2/3 四个版本的演进。这一章是整门课的理论地基，后面所有工具都是在实现这套协议。

## 3.1 法律边界与风险控制

### 3.1.1 爬虫技术的法律定位

**爬虫技术本身是中立的**，真正决定风险的是使用方式。搜索引擎、AI 训练、数据分析、导航聚合这些核心互联网服务，底层全都依赖爬虫技术。所以"爬虫违法"这个说法本身就是错的——违法的是某些**用法**。

相关的法律框架主要有：

- 《数据安全法》《网络安全法》《个人信息保护法》
- 《反不正当竞争法》《著作权法》《刑法》

这些法律限制的是**不当获取数据、滥用个人信息、恶意破坏系统、侵犯版权**等行为，不是爬虫技术本身。

### 3.1.2 风险评估三要素

行业律师普遍从三个维度判断一次爬取行为是否合规：

| 维度 | 判断标准 | 合规示例 | 违规示例 |
|---|---|---|---|
| **动机** | 为什么要爬 | 学术研究、模型训练、个人学习 | 爬取付费内容再出售 |
| **行为** | 怎么爬 | 控制频率、正常访问、只爬公开数据 | 高并发无节制抓取，把网站打挂 |
| **结果** | 造成了什么影响 | 个人学习，不传播、不泄露 | 个人信息外流、敏感数据泄露或出售 |

三个维度是综合看的：动机再正当，如果行为上把对方服务器压垮了，一样构成问题。

### 3.1.3 七大禁区

1. **不碰个人信息**：社保、公积金、账单、身份证号等高度敏感数据，获取、流通、出售都属于严重违法
2. **不影响目标站点运行**：控制请求频率，避免导致服务不可用——这在法律上可能被认定为攻击行为
3. **远离黑产灰产**：验证码识别、批量登录/注册这类需求，背后往往就是黑产；接外包时要警惕成为技术共犯
4. **避免不正当竞争**：搬运视频网站内容、抓取商业平台数据做收费服务、批量搬运内容二次分发
5. **尊重版权**：小说、视频、图书大多有版权，自己读没问题，传播、售卖就违法了
6. **谨慎对待非公开数据**：需要登录或付费才能访问的数据，"能看见"不等于"能爬"，"能爬到"也不等于"能传播"
7. **不公开破解方案**：私下研究一般没人追究，一旦公开分享，可能引来诉讼，也可能变成犯罪工具、让自己成为共犯

> [!warning] 记住这句话
> **能看到不等于能爬，能爬到不等于能传播。** 决定风险的是用途和造成的影响，不是你掌握了什么技术。

### 3.1.4 robots.txt 协议

网站根目录下可以放一个 `robots.txt` 文件，声明：

- 允许或禁止抓取的路径
- 建议的抓取间隔（`Crawl-delay`）

这是典型的"君子协议"，技术上没有强制力，网站也拦不住你，但它常被用来**判断一次爬取行为是否正当**——法院和行业惯例都会参考它。所以应该主动遵守。

用标准库 `urllib.robotparser` 可以在代码里检查某个地址是否允许抓取：

```python
from urllib.robotparser import RobotFileParser

rp = RobotFileParser("https://httpbin.org/robots.txt")
rp.read()  # 下载并解析 robots.txt
print(rp.can_fetch("*", "https://httpbin.org/get"))   # True：允许抓取
print(rp.can_fetch("*", "https://httpbin.org/deny"))  # False：禁止抓取
print(rp.crawl_delay("*"))  # 建议的抓取间隔秒数，没声明返回 None
```

## 3.2 第一个爬虫程序

### 3.2.1 工具准备

写爬虫必备 **Chrome 浏览器**——它自带的开发者工具是分析网页结构的主要武器。

- 务必从官网 `https://www.google.com/chrome/` 下载，不要通过搜索引擎搜"Chrome 下载"，搜索结果里常有假冒站点
- 装好后可以在"设置 → 搜索引擎"里把默认搜索引擎换成国内能用的，省得每次搜索都转圈

### 3.2.2 抓取页面源代码

用 Python 标准库 `urllib` 抓一个网页试试：

```python
import time
from urllib.request import urlopen

# 使用合规的测试站点
url = "https://httpbin.org/html"

response = urlopen(url, timeout=10)  # 发送 GET 请求，返回 HTTPResponse 对象
print(response)  # <http.client.HTTPResponse object at 0x...>

data = response.read()  # read() 返回 bytes 类型
print(data[:100])  # b'<!DOCTYPE html>...' 中文会显示成十六进制

# 解码：根据页面声明的编码转换成字符串
html = data.decode("utf-8")
print(html[:200])  # 正常显示 HTML 源代码

time.sleep(1)  # 连续请求时务必暂停，控制频率
```

**三个关键步骤**：

1. `urlopen(url)` 发送请求，拿到响应对象
2. `response.read()` 读取响应内容，返回的是 `bytes`
3. `data.decode("编码")` 把字节解码成字符串，这一步不做就是一堆 `\x` 乱码

### 3.2.3 确定编码方式

解码的前提是知道原始编码。查找方法：

1. 在拿到的 HTML 源代码里搜 `charset`（`Ctrl+F` / `Command+F`）
2. 找到类似 `<meta charset="utf-8">` 或 `charset=utf-8` 的声明
3. **用什么编码就用什么解码**：声明是 `utf-8` 就用 `utf-8` 解码，是 `gbk` 就用 `gbk` 解码

> [!note] 补充
> 页面源代码就是浏览器拿到的原始 HTML 文本。浏览器在这份文本的基础上解析、渲染，最终呈现为可视化界面。在网页空白处右键 →"显示网页源代码"就能看到它。

### 3.2.4 合规抓取实践

本课程所有示例只用下面这几个合规站点：

- **httpbin.org**：HTTP 请求测试专用站点
- **books.toscrape.com**：图书数据练习站点
- **quotes.toscrape.com**：名言数据练习站点

```python
import time
from urllib.request import urlopen

# 合规站点示例
test_urls = [
    "https://httpbin.org/html",
    "https://books.toscrape.com/",
    "https://quotes.toscrape.com/"
]

for url in test_urls:
    with urlopen(url, timeout=10) as resp:
        charset = resp.headers.get_content_charset() or "utf-8"
        html = resp.read().decode(charset)
        print(f"{url} -> {len(html)} 字符")
    time.sleep(2)  # 请求间隔 2 秒
```

> [!warning] 抓取任何网站前的三条铁律
> 1. 先读 `robots.txt` 和服务条款
> 2. 每次请求之间加 `time.sleep()` 控制频率
> 3. 不做高并发请求

## 3.3 网络通信基础

### 3.3.1 客户端-服务器模型

**核心角色**：

- **客户端（Client）**：发起请求的一方（浏览器、爬虫程序、手机 App）
- **服务器（Server）**：提供资源的一方（存着网页、图片、数据的程序）

**通信流程**：

1. 客户端发送**请求**（Request）："把首页数据给我"
2. 服务器处理后返回**响应**（Response）："这是首页 HTML"

**爬虫的本质就是模拟客户端，向服务器发请求、拿响应。**

> [!note] 补充
> "客户端/服务器"指的是**程序扮演的角色**，不是某台具体的物理设备。手机购物 App 是客户端，淘宝后台系统是服务器；浏览器访问知乎，浏览器是客户端，知乎系统是服务器。同一台电脑上完全可以既是客户端又是服务器。

### 3.3.2 URL 组成结构

URL（Uniform Resource Locator，统一资源定位符）用来精准定位互联网上的资源。完整的 URL 由 6 部分组成：

```text
https://www.example.com:443/api/movies?page=1&size=10#top
\___/   \_____________/ \_/ \__________/ \____________/ \__/
协议      主机           端口    路径          参数         哈希
```

| 部分 | 作用 | 说明 |
|---|---|---|
| **协议** | 通信规则 | `http` 或 `https`，告诉服务器用哪套规则通信 |
| **主机** | 目标计算机 | 可以是 IP 地址或域名（域名需要 DNS 解析成 IP） |
| **端口** | 服务程序入口 | 一台计算机能跑多个服务，各监听不同端口。类比：IP 是商场地址，端口是店铺门牌号 |
| **路径** | 资源位置 | 指明要取哪个资源。类比：IP+端口找到了超市大门，路径是货架编号 |
| **参数** | 附加信息 | `?` 后面的键值对，如 `page=1&size=10`，多个参数用 `&` 分隔 |
| **哈希** | 页面锚点 | `#` 后面的内容，只影响页面内跳转，**与爬虫无关** |

**端口有默认值**：

- `http://example.com` 等价于 `http://example.com:80`
- `https://example.com` 等价于 `https://example.com:443`

### 3.3.3 URL 编码

URL 里不能直接出现非 ASCII 字符（比如中文），必须编码：

```python
from urllib.parse import quote, unquote

# 编码
encoded = quote("爬虫 入门")
print(encoded)  # 输出: %E7%88%AC%E8%99%AB%20%E5%85%A5%E9%97%A8

# 解码
decoded = unquote(encoded)
print(decoded)  # 输出: 爬虫 入门

# 实际应用
url = "https://www.baidu.com/s?wd=" + quote("Python爬虫")
print(url)  # 输出: https://www.baidu.com/s?wd=Python%E7%88%AC%E8%99%AB
```

> [!tip] 技巧
> 后面用 `requests` 这类第三方库时，它们会像浏览器一样自动处理 URL 编码，不用再手动 `quote()`。手动编码只在用标准库 `urllib` 时才需要。

### 3.3.4 URL 解析与拼接

```python
from urllib.parse import urlparse, urljoin

# 解析 URL
url = "https://books.toscrape.com/catalogue/page-2.html?category=fiction#reviews"
parsed = urlparse(url)
print(parsed.scheme)    # https
print(parsed.hostname)  # books.toscrape.com
print(parsed.port)      # None（用的是默认端口 443）
print(parsed.path)      # /catalogue/page-2.html
print(parsed.query)     # category=fiction
print(parsed.fragment)  # reviews

# 把相对链接拼成绝对链接
base_url = "https://books.toscrape.com/catalogue/"
relative_url = "../index.html"
absolute_url = urljoin(base_url, relative_url)
print(absolute_url)  # 输出: https://books.toscrape.com/index.html
```

## 3.4 HTTP 协议详解

### 3.4.1 协议概述

**HTTP（HyperText Transfer Protocol，超文本传输协议）**规定了客户端与服务器之间传输数据的格式。

**两大特性**：

1. **无状态**：一次请求-响应完成后连接立即断开，服务器不保存历史交互信息（也叫**断开式连接**）
2. **传递纯文本**：请求和响应都是格式化好的字符串，必须严格遵守协议规范

### 3.4.2 HTTP 请求格式

请求由三部分组成：**请求行 + 请求头 + 请求体**，请求头和请求体之间必须有一个空行。

```text
GET /get?name=test HTTP/1.1          ← 请求行：方法 路径 协议版本
Host: httpbin.org                     ← 请求头：键值对
User-Agent: Mozilla/5.0 ...
Referer: https://example.com/
                                     ← 空行（必须有）
(请求体，GET 通常为空)                 ← 请求体
```

**请求方法**：

- **GET**：获取数据（最常用，爬虫主要就用它）
- **POST**：提交数据（比如登录、注册时账号密码放在请求体里）
- **PUT/DELETE/PATCH**：修改、删除资源（爬虫里很少用）

**重要请求头**：

- **User-Agent**：标识客户端类型（是浏览器还是爬虫程序）
  - 示例：`Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0.0.0`
  - 出于历史兼容原因，各浏览器的 UA 里会包含多个浏览器标识
  - **服务器无法验证真伪，所以可以伪造**——这就是后面 UA 伪装的原理
- **Referer**：表示这个请求是从哪个页面发起的
- **Cookie**：携带身份认证信息（后面章节详细讲）

### 3.4.3 用开发者工具看真实请求

1. 按 `F12`，或者右键 →"检查"，打开开发者工具
2. 切到**网络（Network）**面板
3. 确认录制按钮是打开的，勾上**停用缓存**
4. 刷新页面，能看到所有请求
5. 选类型为 `document` 的那个请求（通常排在第一个，就是页面本身）
6. 在"标头"选项卡里勾**原始**，看到的就是真实的 HTTP 报文格式

> [!tip] 技巧
> 如果列表里缺少某些列（比如"协议"），在表头右键勾选就能显示出来。开发者工具也可以在"设置"里切换成中文界面。

### 3.4.4 HTTP 响应格式

响应同样是三部分：**响应行 + 响应头 + 响应体**。

```text
HTTP/1.1 200 OK                          ← 响应行：协议版本 状态码 状态描述
Content-Type: text/html; charset=utf-8   ← 响应头
Content-Length: 1256
                                         ← 空行（必须有）
<!DOCTYPE html>...                       ← 响应体：真正的数据（HTML/JSON/图片等）
```

**状态码分类**：

| 类别 | 含义 | 常见状态码 |
|---|---|---|
| **1xx** | 继续请求 | 协议协商、分段传输，爬虫里极少遇到 |
| **2xx** | 成功 | `200 OK`：请求成功 |
| **3xx** | 重定向 | `301`：永久重定向（浏览器会缓存）<br>`302`：临时重定向（不缓存） |
| **4xx** | 客户端错误 | `400`：请求格式错误<br>`401`：未授权（需要登录）<br>`403`：无权限<br>`404`：资源不存在<br>`429`：请求过于频繁 |
| **5xx** | 服务器错误 | `500`：服务器内部错误<br>`502`：网关错误<br>`503`：服务不可用 |

**处理错误状态码**：

```python
import time
from urllib.request import urlopen
from urllib.error import HTTPError

# 访问 http://httpbin.org/absolute-redirect/1
# 会自动重定向到 https://httpbin.org/get（301 永久重定向示例）

try:
    with urlopen("https://httpbin.org/status/404", timeout=10) as resp:
        print(resp.status)  # 不会执行，因为已经抛异常了
except HTTPError as e:
    print(f"状态码: {e.code}")  # 输出: 状态码: 404
    print(f"原因: {e.reason}")   # 输出: 原因: NOT FOUND

time.sleep(1)
```

> [!warning] 注意
> **状态码不是绝对的**。有些服务器无论成功还是失败都返回 `200`，把真正的错误信息写在响应体里。所以遇到状态码 `200` 却没拿到数据时，一定要去看看响应体里写了什么。

**重要响应头**：

- **Content-Type**：响应体的数据格式
  - `text/html; charset=utf-8`：HTML 文档，UTF-8 编码
  - `application/json`：JSON 数据
  - `image/png`：PNG 图片
- **Content-Length**：响应体的字节数
- **Location**：重定向的目标 URL（状态码为 3xx 时才有）

### 3.4.5 用 urllib 处理响应

```python
import time
from urllib.request import urlopen
from urllib.error import HTTPError

url = "https://httpbin.org/html"

with urlopen(url, timeout=10) as resp:
    # 获取状态码和描述
    print(resp.status, resp.reason)  # 输出: 200 OK

    # 获取响应头
    print(resp.headers["Content-Type"])  # 输出: text/html; charset=utf-8

    # 自动提取编码
    charset = resp.headers.get_content_charset()  # 输出: utf-8

    # 解码响应体
    html = resp.read().decode(charset)
    print(html[:200])

time.sleep(1)

# 处理 429 错误（请求过频）
try:
    with urlopen("https://httpbin.org/status/429", timeout=10) as resp:
        pass
except HTTPError as e:
    if e.code == 429:
        retry_after = e.headers.get("Retry-After")  # 服务器建议的等待时间
        print(f"请求过频，建议等待 {retry_after} 秒后重试")
```

> [!warning] 注意
> 遇到 `429` 应该立刻降低抓取频率。如果响应头里有 `Retry-After`，就按它建议的时间等一等再重试——服务器已经明确告诉你它需要休息了。

## 3.5 HTTP 版本演进

### 3.5.1 HTTP/1.0：一次请求一次连接

**核心特点**：

- 每个 HTTP 请求对应一次 TCP 连接
- 请求完成后立即断开（三次握手建立 → 传输数据 → 四次挥手断开）
- **问题**：页面稍微复杂一点（HTML + 好几个 CSS/JS + 大量图片），每个资源都要完整地建立和断开连接，时间全浪费在握手和挥手上

类比：打电话只说一句话就挂断，想再说一句得重新拨号。

### 3.5.2 HTTP/1.1：长连接与队头阻塞

**改进**：

- 引入**长连接（Keep-Alive）**：TCP 连接建立一次，可以连续发多个 HTTP 请求
- 请求头/响应头里的 `Connection: keep-alive` 表示保持连接
- 客户端通过心跳检测（通常每秒一次）让连接保持活跃
- 连接关闭的条件：客户端停止心跳、发送 `Connection: close`、或者长时间没有新请求

**遗留问题——队头阻塞（Head-of-Line Blocking）**：

- 同一条 TCP 连接里，响应必须按请求的顺序返回
- 前一个请求还没处理完，后面即使处理好了也只能排队等
- 浏览器用**开多条 TCP 连接**的办法绕过这个限制（本质上又部分退回了 HTTP/1.0）

```python
import time
from urllib.request import urlopen

# HTTP/1.1 示例
with urlopen("https://httpbin.org/get", timeout=10) as resp:
    print(resp.version)  # 输出: 11 (表示 HTTP/1.1)
    print(resp.headers.get("Connection"))  # 输出: keep-alive

time.sleep(1)
```

在 Chrome 里观察队头阻塞：

1. Network 面板表头右键，勾上"连接 ID"和"协议"
2. 按连接 ID 排序，同一连接下的请求会按顺序完成
3. 看瀑布图（Waterfall）：同连接的请求是串行的，不同连接的请求才能并行

### 3.5.3 HTTP/2：多路复用与头部压缩

**关键改进**：

1. **二进制分帧（Binary Framing）**
   - 不再以一个完整的请求/响应作为传输单位
   - 数据被拆成更小的**帧（Frame）**，每个帧标记自己属于哪个**流（Stream）**
   - 即使帧乱序到达也能正确组装

2. **多路复用（Multiplexing）**
   - 同一条 TCP 连接里并发处理多个请求和响应
   - 解决了**应用层**的队头阻塞
   - 同域名的请求会共用同一个连接 ID

3. **头部压缩（HPACK）**
   - 维护一张**静态表**（61 个常见字段，如 `:method`、`:path`、`:status`）
   - 再维护一张**动态表**（记录本次连接里出现过的差异数据）
   - 后续请求只传索引和差异部分，数据量大幅减少
   - **伪首部字段**：以冒号开头的字段（如 `:method`、`:path`、`:status`），是 HTTP/2 独有的，用来替代 HTTP/1.1 的请求行和状态行

4. **服务器推送（Server Push）**
   - 客户端还没请求，服务器主动把资源推过去
   - 客户端后面真要用时直接用，不用再发请求

**遗留问题——TCP 层队头阻塞**：

- HTTP/2 解决的是应用层阻塞，但 TCP 协议本身仍然按顺序传输数据段
- 只要有一个 TCP 段丢包，就必须等它重传成功，才能继续传输后面的数据
- 整条 TCP 连接都会被卡住，这条连接上的所有 HTTP/2 流一起受影响

在 Chrome 里观察 HTTP/2：

1. Network 面板的协议列会显示 `h2` 或 `http/2`
2. 同域名的请求连接 ID 相同
3. 请求头/响应头看不了"原始"数据（因为已经是二进制帧格式了）
4. 瀑布图里同连接的请求可以并行

> [!note] 补充
> `urllib` 和 `requests` 只支持 HTTP/1.1。想用 HTTP/2 得上 `httpx`：
> ```text
> import httpx
> import time
>
> with httpx.Client(http2=True) as client:
>     resp = client.get("https://httpbin.org/get")
>     print(resp.http_version)  # HTTP/2
> time.sleep(1)
> ```

### 3.5.4 HTTP/3：基于 QUIC 的传输层优化

**核心改进**：

- 把底层协议从 **TCP** 换成了 **UDP**
- 在 UDP 之上实现 **QUIC 协议**：
  - 自己维护连接状态
  - 实现分帧、分流、可靠传输
  - 解决传输层队头阻塞（某个流丢包，只影响它自己，不阻塞其他流）
- 握手速度更快
- 连接 ID 的设计让网络切换（Wi-Fi 换到移动网络）时不用重新握手

**现状**：还没有广泛落地，了解一下即可。

### 3.5.5 版本对比总结

| 版本 | 关键改进 | 解决的问题 | 遗留问题 |
|---|---|---|---|
| HTTP/1.0 | 基础的请求-响应模型 | — | 每次请求都要建立+断开 TCP 连接 |
| HTTP/1.1 | 长连接（Keep-Alive） | 连接复用 | 同一连接内有队头阻塞 |
| HTTP/2 | 二进制分帧、多路复用、头部压缩、服务器推送 | 应用层队头阻塞 | TCP 层队头阻塞 |
| HTTP/3 | 基于 UDP + QUIC | 传输层队头阻塞 | 尚未广泛部署 |

**一句话记住**：HTTP/2 解决**应用层**队头阻塞，HTTP/3 解决**传输层**队头阻塞。

## 本章小结

- 爬虫技术中立，风险看动机、行为、结果；七大禁区要烂熟于心；遵守 robots.txt 和服务条款
- `urlopen(url).read()` 拿到 bytes，按页面声明的 `charset` 用 `decode()` 解码，才得到页面源代码
- 爬虫本质是模拟客户端；URL = 协议 + 主机 + 端口 + 路径 + 参数 + 哈希；http 默认 80、https 默认 443；非 ASCII 字符要 URL 编码（`quote`/`unquote`）
- HTTP 无状态、传纯文本；请求 = 请求行 + 请求头 + 空行 + 请求体；响应 = 响应行 + 响应头 + 空行 + 响应体；GET 取数据、POST 交数据；User-Agent 可以伪造，Referer 表示来源
- 状态码：2xx 成功、3xx 重定向、4xx 客户端错误、5xx 服务器错误；429 表示请求过频；200 也可能藏着错误信息
- HTTP/1.1 长连接、HTTP/2 多路复用 + 头部压缩、HTTP/3 基于 QUIC 解决传输层队头阻塞

## 练习题

1. 判断以下行为的风险并说明理由：(a) 个人学习时以每秒 1 次的频率抓取公开的图书列表；(b) 抓取某付费小说站全部章节并发布到自己网站；(c) 接外包写批量注册账号的脚本。

2. 写出 `https://books.toscrape.com/catalogue/page-2.html?category=fiction` 的协议、主机、端口、路径和参数；并用 `quote` 对"网络 爬虫"进行编码。

3. 301 和 302 有什么区别？为什么状态码是 200 时也可能没拿到有效数据？

4. 什么是队头阻塞？HTTP/2 和 HTTP/3 分别解决了哪一层的队头阻塞？

<details><summary>参考答案</summary>

**1.** 风险判断：

- (a) 动机是学习、频率可控、数据是公开的，一般没问题（仍需遵守 robots.txt 和服务条款，建议把频率降到每 2~3 秒一次）
- (b) 侵犯版权且用于商业传播，违法
- (c) 用途不明，而且是黑灰产的典型需求，可能成为技术共犯，应当拒绝

**2.** URL 解析与编码：

```python
from urllib.parse import urlparse, quote

url = "https://books.toscrape.com/catalogue/page-2.html?category=fiction"
parsed = urlparse(url)

print("协议:", parsed.scheme)        # https
print("主机:", parsed.hostname)      # books.toscrape.com
print("端口:", parsed.port or 443)   # 443（没写端口，https 默认 443）
print("路径:", parsed.path)          # /catalogue/page-2.html
print("参数:", parsed.query)         # category=fiction

# URL 编码
encoded = quote("网络 爬虫")
print("编码结果:", encoded)  # 输出: %E7%BD%91%E7%BB%9C%20%E7%88%AC%E8%99%AB
```

**3.** 重定向与状态码：

- **301 vs 302**：301 是永久重定向，浏览器会缓存这个跳转关系，下次直接访问新地址；302 是临时重定向，每次都重新问一遍服务器
- **200 也可能失败**：有些服务器无论成功失败都返回 200，把错误写在响应体里（比如 `{"code": 500, "msg": "服务器错误"}`），所以必须检查响应内容

**4.** 队头阻塞：

- **定义**：前一个请求（或数据段）没有完成时，后面的请求（或数据段）必须排队等待的现象
- **HTTP/2**：解决**应用层**队头阻塞（靠二进制分帧和多路复用，同一条 TCP 连接上的多个请求可以并发传输）
- **HTTP/3**：解决**传输层**队头阻塞（用 UDP + QUIC，某个流丢包不影响其他流）

</details>
