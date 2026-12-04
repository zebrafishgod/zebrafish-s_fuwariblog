---
title: "Python 爬虫篇 · 第 5 章：requests 请求与图片爬取实战"
slug: python-crawler-05
published: 2026-11-20
updated: 2026-11-20
description: "把标准库 `urllib` 换成更好用的第三方库 requests，掌握 GET/POST、UA 伪装、SSL 证书处理和异常体系；学会用 parsel 按\"一条一条\"提取数据；最后完成一个完整的图片爬取项目，并用生成器把代码拆干净。"
tags: ["Python 爬虫篇"]
category: Python 学习
draft: false
lang: zh_CN
---

上一章：[Python 爬虫篇第 4 章：网页基础与项目环境](/posts/python-crawler-04/) · [课程目录](/posts/python-course/) · 下一章：[Python 爬虫篇第 6 章：数据解析](/posts/python-crawler-06/)

---

> 本章内容：把标准库 `urllib` 换成更好用的第三方库 requests，掌握 GET/POST、UA 伪装、SSL 证书处理和异常体系；学会用 parsel 按"一条一条"提取数据；最后完成一个完整的图片爬取项目，并用生成器把代码拆干净。

## 5.1 requests 基础

### 5.1.1 文件命名陷阱

requests 是第三方库，需要先安装：`uv add requests` 或 `pip install requests`。

> [!warning] 注意
> 新建文件时，**千万不要把文件命名为 `requests.py`**。Python 导入模块时会先从当前执行文件所在目录查找（也就是 `sys.path` 的第一项），然后才去第三方库安装目录。文件叫 `requests.py`，就等于"自己导入自己"，运行时会报错：
> ```text
> AttributeError: module 'requests' has no attribute 'get'
> ```
> PyCharm 也会在 `import` 那一行给出黄色波浪线警告。**任何第三方库、内置模块、关键字，都不要用作文件名或变量名。**

### 5.1.2 发送请求与读取响应

```python
import requests

url = "https://httpbin.org/html"
response = requests.get(url)            # 发送 GET 请求，返回 Response 对象
print(response)                         # 输出: <Response [200]>
print(response.status_code)             # 状态码，200 表示成功

# 响应体是 HTML，用 .text 以文本方式读取源码
print(response.text[:200])
```

对比前面的 `urllib`：不用手动 `read()`、也不用自己 `decode()`，`requests` 把编码、连接、错误这些琐事都封装好了。

**中文乱码怎么办？** requests 会根据响应头的 `Content-Type` 自动识别编码。如果响应头里压根没写编码，就可能乱码，这时需要在读取 `.text` **之前**手动指定：

```python
import requests

url = "https://httpbin.org/html"
response = requests.get(url)
response.encoding = "utf-8"             # 先指定编码，再读取 .text
print(response.text[:200])
print(response.headers)                 # 响应头
print(response.headers.get("Content-Type"))
```

顺序很关键：`response.encoding` 必须在访问 `response.text` 之前设置，因为 `.text` 一旦被读取，解码就已经按旧编码做完了。

**URL 自动编码**：URL 里带中文时，requests 会自动做 URL 编码，可以用 `response.url` 查看实际请求的地址：

```python
import requests

response = requests.get("https://httpbin.org/get?kw=爬虫")
print(response.url)                     # 输出: https://httpbin.org/get?kw=%E7%88%AC%E8%99%AB
```

### 5.1.3 实战：翻页抓取与数据解析

以 books.toscrape.com 为例，抓取多页图书数据。

**分析页面**：查看网页源代码，确认数据都在源码里（属于静态页面）。点击"下一页"后 URL 变成 `catalogue/page-2.html`，第三页是 `page-3.html`，规律很明确。

**控制频率**：多页爬取最好在每次请求之间加延迟（0.5~3 秒）。一是防止请求太快被对方封 IP，二是保护对方服务器——这是基本礼貌，也是法律上"不影响目标站点运行"的底线。

**解析数据**：使用第三方库 **parsel**（`uv add parsel` 或 `pip install parsel`）。几个核心用法：

- `Selector(text=html)` 创建选择器对象
- `.css("选择器")` 用 CSS 选择器查找，返回 `SelectorList`
- 在选择器后面加 `::text` 选中文本节点，加 `::attr(属性名)` 选中属性
- `.get()` 取列表中**第一个**节点的内容（字符串）
- `.getall()` 取**所有**节点的内容，返回普通列表

```python
import time
import requests
from parsel import Selector

base_url = "https://books.toscrape.com/catalogue/page-{}.html"
total_books = 0

for page in range(1, 4):                      # 抓取前 3 页
    url = base_url.format(page)
    response = requests.get(url, timeout=10)
    selector = Selector(text=response.text)

    # 提取书名（示例选择器，实际需根据页面结构调整）
    titles = selector.css("article.product_pod h3 a::attr(title)").getall()
    for title in titles:
        print(title)
        total_books += 1

    print(f"第 {page} 页数据抓取成功")
    time.sleep(1)                             # 控制请求频率

print("总图书数:", total_books)
```

> [!tip] 技巧
> **查询参数用字典传递**：参数一多，全拼在 URL 里又长又难维护，用 `params=` 字典清晰得多，requests 会帮忙拼好并转义。
> ```text
> params = {"page": 1, "size": 25}
> response = requests.get(url, params=params, timeout=10)
> ```

**SelectorList 的链式调用**：

```python
from parsel import Selector

html = '<p class="price">$10</p><p class="price">$20</p>'
selector = Selector(text=html)

items = selector.css(".price")
print(type(items).__name__)                   # 输出: SelectorList
for item in items:                            # 每一项是 Selector，可以继续 .css()
    print(item.css("::text").get())           # 输出: $10 / $20

# 也可以一步到位
print(selector.css(".price::text").getall())  # 输出: ['$10', '$20']
```

## 5.2 UA 伪装

### 5.2.1 为什么需要 UA 伪装

很多网站会检查请求的 `User-Agent`（用户代理）来判断来的是浏览器还是爬虫。requests 默认的 UA 是 `python-requests/x.y.z`，等于举着牌子告诉服务器"我是爬虫"。

**解决办法**：准备一个 `headers` 字典，写上 `User-Agent`，传给 `get` 的 `headers` 参数，把自己伪装成浏览器：

```python
import requests

url = "https://httpbin.org/headers"
headers = {
    # 从浏览器复制的 UA（F12 → Network → 任一请求 → Request Headers）
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
                  "(KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36",
}

response = requests.get(url, headers=headers, timeout=10)
print(response.json())                        # 查看实际发出的请求头
```

> [!warning] 注意
> - UA 伪装是最基本的反爬应对，**只要拿不到正确数据，第一反应就是先加 UA**
> - 有些网站还会校验 UA 的格式，所以一般直接**复制浏览器里的 User-Agent**，不要自己编
> - 后面的请求不管对方有没有 UA 校验，我们都加上——成本几乎为零

### 5.2.2 手动指定编码

有些页面的响应头 `Content-Type` 只写了文档类型、没写编码，requests 没法自动识别，就得手动设置：

```python
response.encoding = "gb18030"                 # 或 "gbk"、"utf-8" 等
html = response.text
```

### 5.2.3 按"一条一条"提取数据

**错误做法**：把各个字段分别抓成多个列表，再用 `zip` 拼起来。

```python
# 反面教材
titles = selector.css(".book-title::text").getall()
prices = selector.css(".book-price::text").getall()
data = list(zip(titles, prices))
```

**问题在于**：一旦两份数据顺序错乱，或者某一份有缺失，拼出来的结果就全错了——价格可能配到了别人家的书名上。

**正确思路**：先找到每条数据的**容器**（在元素面板里选中一个项目，鼠标在代码上移动，高亮刚好覆盖一整条的那个元素就是它），再**在每个容器内部**提取它自己的字段：

```python
import requests
from parsel import Selector

url = "https://books.toscrape.com/"
headers = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/128.0.0.0",
}

response = requests.get(url, headers=headers, timeout=10)
selector = Selector(text=response.text)

data = []
for book in selector.css("article.product_pod"):  # 每个 article 就是一本书
    title = book.css("h3 a::attr(title)").get()
    price = book.css(".price_color::text").get()
    availability = book.css(".availability::text").getall()[1].strip()
    data.append({"title": title, "price": price, "availability": availability})

for item in data[:3]:                         # 打印前 3 本
    print(item)
```

这样每本书的字段都从它自己的容器里取，天生就是配对的，不会串。

## 5.3 POST 请求

前面都是用 GET 拿 HTML 源码；POST 则是**向服务器提交数据**，服务器处理后再返回结果。

### 5.3.1 分析 POST 请求

打开开发者工具的网络（Network）面板，输入内容提交表单，观察：

- 请求方式是 POST
- **载荷（Payload）** 里能看到表单数据
- **响应（Response）** 里是服务器返回的结果

和 GET 不同，POST 的参数一般不放在 URL 里，而是放在载荷（请求体）中，更安全——比如登录时账号密码就不会出现在 URL、历史记录和日志里。

### 5.3.2 用代码发 POST

以 httpbin.org 的测试接口为例：

```python
import requests

url = "https://httpbin.org/post"
headers = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/128.0.0.0"}

data = {"username": "test", "password": "123456"}  # 表单数据 -> data 参数

response = requests.post(url, data=data, headers=headers, timeout=10)
print(response.headers.get("Content-Type"))       # application/json
result = response.json()                          # JSON -> dict
print(result["form"])                             # 查看服务器收到的表单数据
```

> [!note] 补充
> - 载荷是**表单数据**时，用字典传给 `data` 参数
> - 响应是 **JSON** 时，用 `response.json()` 直接得到 Python 字典，比手动用 json 模块反序列化方便

### 5.3.3 上传文件

```python
import requests

url = "https://httpbin.org/post"
headers = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/128.0.0.0"}

# 先准备一个测试文件
with open("test.txt", "w", encoding="utf-8") as f:
    f.write("hello spider")

# 上传文件
with open("test.txt", "rb") as f:                 # 二进制模式打开
    response = requests.post(url, files={"file": f}, headers=headers, timeout=10)
    print(response.json()["files"])

# 多个文件：用列表，每项是 (字段名, 文件对象)
with open("test.txt", "rb") as f1, open("test.txt", "rb") as f2:
    files = [("file", f1), ("file", f2)]
    response = requests.post(url, files=files, headers=headers, timeout=10)
```

> [!note] 补充
> 载荷是 JSON（Payload 面板显示为 Request Payload）时，用 `json=字典` 参数传，requests 会自动序列化并设置 `Content-Type: application/json`。

## 5.4 SSL 证书处理

很多网站使用 HTTPS，但有的证书配置有问题、有的证书过期、有的证书不被 CA 机构认可，就会出现证书错误。用代码请求会抛 `SSLError`（`CERTIFICATE_VERIFY_FAILED`，证书验证失败）。

**解决办法**：

```python
import requests
import urllib3

urllib3.disable_warnings()                        # 关闭 InsecureRequestWarning

url = "https://self-signed.badssl.com/"           # 示例：自签名证书网站
headers = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/128.0.0.0"}

response = requests.get(url, headers=headers, verify=False, timeout=10)  # 不验证证书
print(response.status_code)
```

- `verify` 参数控制是否验证证书，默认 `True`；传 `False` 就不验证
- 不想看到满屏警告：`import urllib3` 后调用 `urllib3.disable_warnings()`
- 也可以用标准库的 `logging.captureWarnings(True)` 把警告交给 logging 处理

> [!warning] 注意
> `verify=False` 有中间人攻击的风险，只在明确知道对方证书有问题、且传输的数据不敏感时才用。如果是公司代理导致 SSL 报错，更好的做法是把根证书路径传给 `verify="path/to/ca.pem"`，而不是一关了之。

## 5.5 请求异常处理

请求不一定成功：服务器崩溃、网络波动、代理失效、证书过期……这些都不受你的代码控制，不处理就会让程序崩溃。

### 5.5.1 异常体系

requests 有一个 `RequestException`（继承自 `IOError`/`OSError`，属于 `Exception` 体系），requests 的**所有异常都继承自它**——捕获它就能一网打尽，也可以细分类型分别处理。

一次请求从发起到拿到结果分几个阶段，**异常本质上就是请求在不同阶段失败了**：

| 阶段 | 异常 | 说明 |
|---|---|---|
| 1. 请求还没发出（URL 有问题） | `MissingSchema` | 缺少协议，如 `example.com` |
| | `InvalidSchema` | 无效协议，如 `ftp://...` |
| | `InvalidURL` | 无效 URL，如 `https://` |
| 2. 连不上服务器 | `ConnectionError` | 断网、IP 不存在、端口没开等 |
| | └ `ProxyError` | 代理异常 |
| | └ `SSLError` | 证书异常 |
| 3. 超时 | `Timeout` | |
| | └ `ConnectTimeout` | 连接超时 |
| | └ `ReadTimeout` | 读取超时 |
| 4. 有响应但状态码不对 | `HTTPError` | 只有调用 `raise_for_status()` 才会抛 |
| 5. 重定向 | `TooManyRedirects` | 重定向超过 30 次 |

### 5.5.2 timeout：requests 默认会无限等

网络不好或服务器响应很慢时，可能等很久甚至一直卡住。**requests 默认没有超时，会无限等待**，所以最好每个请求都带上 `timeout`：

- `timeout=5`：连接、读取两个阶段都用 5 秒限制
- `timeout=(3, 10)`：元组分别指定连接超时、读取超时

```python
import requests

# 该接口延迟 3 秒才响应
try:
    requests.get("https://httpbin.org/delay/3", timeout=(3, 2))  # (连接超时, 读取超时)
except requests.exceptions.ReadTimeout:
    print("读取超时")
```

### 5.5.3 状态码与重定向

- 状态码是 404、500 时 requests **不会抛异常**（毕竟对方有响应），只有调用 `response.raise_for_status()` 才会在状态码不是 2xx 时抛出 `HTTPError`
- requests 默认自动处理重定向，`response.url` 是最终地址；重定向超过 30 次就抛 `TooManyRedirects`

```python
import requests

# 1. URL 问题
for bad_url in ["example.com", "ftp://example.com", "https://"]:
    try:
        requests.get(bad_url, timeout=5)
    except requests.exceptions.RequestException as e:
        print(type(e).__name__)
# 输出: MissingSchema / InvalidSchema / InvalidURL

# 2. 状态码不对：默认不报错，raise_for_status() 才报错
response = requests.get("https://httpbin.org/status/404", timeout=5)
print(response.status_code)                       # 输出: 404
try:
    response.raise_for_status()
except requests.exceptions.HTTPError as e:
    print("HTTPError:", e)
```

### 5.5.4 怎么捕获：能决定下一步行为的才单独捕获

不必每种异常都单独写一个 `except`。判断标准是：**这个异常能不能决定我下一步的行为？** 能决定就单独捕获；不知道怎么处理的，交给父类兜底。

```python
import requests

url = "https://httpbin.org/get"
headers = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/128.0.0.0"}

try:
    response = requests.get(url, headers=headers, timeout=5)
    response.raise_for_status()                   # 状态码不是 2xx 就抛 HTTPError
except requests.exceptions.Timeout:
    print("请求超时")                             # 重试、切换代理的逻辑写在这里
except requests.exceptions.HTTPError as e:
    print("状态码异常:", e.response.status_code)   # 请求通了，但业务失败
except requests.exceptions.RequestException as e:
    print("其他请求异常:", e)                     # 统一兜底
else:
    print("请求成功:", response.status_code)
```

> [!note] 补充
> 异常类都在 `requests.exceptions` 模块里；由于 requests 包的 `__init__.py` 已经把它们导入了，也可以直接写 `requests.Timeout`、`requests.HTTPError`、`requests.RequestException`。

## 5.6 图片爬取实战：quotes.toscrape.com

以 quotes.toscrape.com 为例，演示怎么爬图片（这个网站每条名言旁边有作者头像）。

### 5.6.1 分析思路

- 列表页有作者链接和头像缩略图
- 点进作者详情页，有更大的作者照片
- 所以任务是：**列表页拿到所有作者页 URL → 作者页拿到头像 URL → 下载图片**

### 5.6.2 精确定位详情页链接

在源码里搜作者名，能看到 `<a>` 元素的 `href` 就是作者页 URL（相对路径，需要拼成完整 URL）。

```python
import requests
from parsel import Selector

url = "https://quotes.toscrape.com/"
headers = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/128.0.0.0"}

response = requests.get(url, headers=headers, timeout=10)
selector = Selector(text=response.text)

# 提取作者链接（示例选择器，实际需根据页面结构调整）
author_links = selector.css(".author + a::attr(href)").getall()
for link in author_links:
    print(link)
```

### 5.6.3 翻页规律

翻页时 URL 变成 `/page/2/`、`/page/3/` 等，规律很明确。

### 5.6.4 代码实现

多页请求要做异常处理：带 `timeout`，状态码不对就抛异常；捕获 `HTTPError` 时提示状态码异常、`continue` 继续下一页；其他错误用 `RequestException` 兜底。

```python
import time
from pathlib import Path
from urllib.parse import urljoin
import requests
from parsel import Selector

BASE_URL = "https://quotes.toscrape.com"
headers = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/128.0.0.0",
    "Referer": BASE_URL,                          # 应对防盗链
}
save_dir = Path("author_images")
save_dir.mkdir(exist_ok=True)

def my_get(url):
    """发 GET 请求，成功返回 response，失败返回 None"""
    time.sleep(1)                                 # 控制频率
    try:
        response = requests.get(url, headers=headers, timeout=5)
        response.raise_for_status()
        return response
    except requests.HTTPError:
        print("状态码异常:", response.status_code, url)
    except requests.RequestException as e:
        print("请求失败:", e)
    return None

page_count = 0
image_count = 0

for page in range(1, 3):                          # 抓取前 2 页（测试）
    url = f"{BASE_URL}/page/{page}/" if page > 1 else BASE_URL
    response = my_get(url)
    if not response:
        continue
    page_count += 1

    selector = Selector(text=response.text)
    author_links = selector.css(".author + a::attr(href)").getall()

    for author_path in set(author_links):         # 去重（同一页作者可能重复）
        author_url = urljoin(BASE_URL, author_path)
        author_response = my_get(author_url)
        if not author_response:
            continue

        author_selector = Selector(text=author_response.text)
        author_name = author_selector.css("h3.author-title::text").get()
        image_url = author_selector.css(".author-details img::attr(src)").get()

        if image_url:
            image_url = urljoin(BASE_URL, image_url)
            image_response = my_get(image_url)
            if not image_response:
                continue

            # 保存图片（二进制写入）
            safe_name = author_name.replace(" ", "_").replace("/", "_")
            with open(save_dir / f"{safe_name}.jpg", "wb") as f:
                f.write(image_response.content)
            print("下载成功:", author_name)
            image_count += 1

print(f"成功处理页面数量: {page_count}")
print(f"图片数量: {image_count}")
```

> [!tip] 技巧
> **urljoin 拼接 URL**：`urllib.parse.urljoin` 能自动处理相对路径和绝对路径的拼接，不用自己判断该不该加斜杠。
> ```text
> from urllib.parse import urljoin
> print(urljoin("https://a.com/b/c", "d"))      # https://a.com/b/d
> print(urljoin("https://a.com/b/c/", "d"))     # https://a.com/b/c/d
> print(urljoin("https://a.com/b/c", "/d"))     # https://a.com/d
> ```

### 5.6.5 防盗链与 Referer

如果直接请求图片地址返回 403（没有权限），很可能是**防盗链**：服务器要校验请求是从哪里来的，必须从它自己的网站过来才允许访问。

**解决办法**：在 headers 里带上 `Referer`（主站地址）。

```python
headers = {
    "User-Agent": "Mozilla/5.0 ...",
    "Referer": BASE_URL,                          # 告诉服务器"我是从主站过来的"
}
```

### 5.6.6 保存二进制数据

图片响应的 `Content-Type` 是 `image/jpeg` 或 `image/png`，只能以二进制方式读取：

- `.text` 是文本
- **`.content` 是响应体的原始字节**

```python
with open("image.jpg", "wb") as f:                # 二进制写入
    f.write(response.content)
```

> [!note] 补充
> 真实网站的标题里可能含有 `\ / : * ? " < > |` 这些 Windows 文件名非法字符，保存前可以用 `re.sub(r'[\\/:*?"<>|]', "_", title)` 替换掉。大文件可以用 `requests.get(url, stream=True)` + `response.iter_content(8192)` 分块写入，避免一次性读进内存。

## 5.7 生成器重构

### 5.7.1 代码为什么乱

现在的代码一层套一层，又是 `break` 又是 `continue`，看着费劲。分析一下，它把好几件事揉在了一起：

1. 翻页
2. 从列表页提取详情页 URL
3. 从详情页提取图片下载信息
4. 下载并保存图片

**写函数的黄金法则**：**一个函数只干一件事，最好能用一句话说清楚。** 这里有 4 件事，就拆成 4 个函数。

### 5.7.2 用生成器拆分

翻页函数可以把所有 URL 放进列表一起返回，但这样内存里要一直存着全部 URL，URL 一多就不优雅。改成**生成器**：用 `yield` 每次产出一个 URL，生成一个处理一个，任何时候内存里只有一个 URL。

```python
import time
from urllib.parse import urljoin
import requests
from parsel import Selector

BASE_URL = "https://quotes.toscrape.com"
HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/128.0.0.0",
    "Referer": BASE_URL,
}
DELAY = 1                                         # 请求间隔（秒）

def my_get(url):
    """发 GET 请求，成功返回 response，失败返回 None"""
    time.sleep(DELAY)
    try:
        response = requests.get(url, headers=HEADERS, timeout=5)
        response.raise_for_status()
        return response
    except requests.RequestException as e:
        print("请求失败:", url, e)
        return None

def iter_page_urls(total=2):
    """翻页：逐个产出列表页 URL"""
    for page in range(1, total + 1):
        yield f"{BASE_URL}/page/{page}/" if page > 1 else BASE_URL

def iter_author_urls(page_url):
    """列表页 -> 逐个产出作者页 URL"""
    response = my_get(page_url)
    if not response:
        return                                    # 生成器中 return 表示结束
    author_paths = Selector(text=response.text).css(".author + a::attr(href)").getall()
    for path in set(author_paths):                # 去重
        yield urljoin(page_url, path)

def iter_image_info(author_url):
    """作者页 -> 产出图片信息字典"""
    response = my_get(author_url)
    if not response:
        return
    selector = Selector(text=response.text)
    image_url = selector.css(".author-details img::attr(src)").get()
    if image_url:
        yield {
            "download_url": urljoin(BASE_URL, image_url),
            "name": selector.css("h3.author-title::text").get(),
            "author_url": author_url,
        }

def image_stream():
    """把三个生成器组装成图片信息流"""
    for page_url in iter_page_urls():
        for author_url in iter_author_urls(page_url):
            yield from iter_image_info(author_url)

def download_image(info):
    """下载图片并保存"""
    response = my_get(info["download_url"])
    if not response:
        return False
    safe_name = info["name"].replace(" ", "_").replace("/", "_")
    with open(f"author_images/{safe_name}.jpg", "wb") as f:
        f.write(response.content)
    return True

def main():
    from pathlib import Path
    Path("author_images").mkdir(exist_ok=True)

    for idx, info in enumerate(image_stream(), start=1):
        print(f"正在处理第 {idx} 张图片: {info['name']}")
        if download_image(info):
            print("下载成功")

if __name__ == "__main__":
    main()
```

拆分之后每个功能都很清晰、简单。以后要加重试也很方便：列表页出错就重新调用 `iter_author_urls`，作者页出错就重新调用 `iter_image_info`。

> [!note] 补充
> - `yield from 生成器` 等价于 `for x in 生成器: yield x`
> - 生成器是惰性的，只有被遍历时才执行，而且只能遍历一次
> - Scrapy 框架的 `parse()` 也是用 `yield` 产出数据和新请求，思路与本节一致

## 本章小结

- `requests.get/post` 发请求；常用属性/方法有 `status_code`、`text`、`content`、`json()`、`headers`、`request.headers`、`url`；乱码时在读 `text` 之前设置 `encoding`
- 文件不要命名成 `requests.py` 这类与库同名的名字
- parsel：`Selector(text=...)` → `.css()` 返回 `SelectorList`；`::text`、`::attr()` 取文本/属性；`.get()` 取第一个、`.getall()` 取全部
- 翻页用 `params` 字典构造参数，每次请求之间加延迟（0.5~3 秒）
- UA 伪装用 `headers`；提取数据要**以每条数据的容器为单位**，不要分别抓字段再 `zip`
- POST 表单用 `data=`，上传文件用 `files=`；SSL 证书错误用 `verify=False` 并关闭警告
- 异常按阶段分：URL → 连接 → 超时 → 状态码 → 重定向；一律带 `timeout`，用 `raise_for_status()` 检查状态码，`RequestException` 兜底
- 图片爬取：列表页 → 详情页 → 图片地址；`urljoin` 拼接 URL；403 防盗链加 `Referer`；`content` + `"wb"` 保存；用生成器把"翻页、取链接、取图片信息、下载保存"拆成独立函数

## 练习题

1. 某页面响应头是 `Content-Type: text/html`（没写编码），源码里是 `<meta charset="gbk">`，用 requests 读出来中文乱码。写出修正代码。
2. 下面代码有什么隐患？请改写。

```python
titles = selector.css(".book-title::text").getall()
prices = selector.css(".book-price::text").getall()
data = list(zip(titles, prices))
```

3. 请求图片返回 403，而在网站页面上能正常显示，最可能的原因是什么？怎么解决？
4. 写一个生成器 `iter_page_urls(total, base_url)`，产出 `base_url/page/1/`、`base_url/page/2/` 等共 `total` 个 URL，并用 `list()` 验证。

<details><summary>参考答案</summary>

```python
# 1：在读取 .text 之前指定编码
import requests
response = requests.get("https://example.com/", timeout=10)
response.encoding = "gbk"
html = response.text

# 2：两份数据一旦顺序错乱或缺失，合并结果就是错的；应以每本书的容器为单位提取
data = []
for book in selector.css(".book-item"):
    data.append({
        "title": book.css(".book-title::text").get(),
        "price": book.css(".book-price::text").get(),
    })

# 3：防盗链——服务器校验 Referer，要求请求"从本站过来"。
#    在 headers 里加 "Referer": 主站地址

# 4
def iter_page_urls(total, base_url):
    for page in range(1, total + 1):
        yield f"{base_url}/page/{page}/"

print(list(iter_page_urls(3, "https://example.com")))
# ['https://example.com/page/1/', 'https://example.com/page/2/', 'https://example.com/page/3/']
```

</details>
