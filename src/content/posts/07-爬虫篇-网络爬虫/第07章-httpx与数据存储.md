---
title: "Python 爬虫篇 · 第 7 章：httpx 与数据存储"
slug: python-crawler-07
published: 2026-11-23
updated: 2026-11-23
description: "先补齐 robots 协议和 HTTP 基本认证这两块拼图；再用 httpx 解决\"requests 打不开某些网站\"的协议问题；最后把爬到的数据落到磁盘——文本文件、MySQL、MongoDB 三种方案各讲一遍。"
tags: ["Python 爬虫篇"]
category: Python 学习
draft: false
lang: zh_CN
---

上一章：[Python 爬虫篇第 6 章：数据解析](/posts/python-crawler-06/) · [课程目录](/posts/python-course/) · 下一章：[Python Django 篇第 1 章：Django 概览与环境搭建](/posts/django-01/)

---

> 本章内容：先补齐 robots 协议和 HTTP 基本认证这两块拼图；再用 httpx 解决"requests 打不开某些网站"的协议问题；最后把爬到的数据落到磁盘——文本文件、MySQL、MongoDB 三种方案各讲一遍。

## 7.1 robots 协议与基本认证

### 7.1.1 robots 协议

**robots.txt** 是网站根目录下的一个协议文件，相当于网站主人给爬虫写的"使用说明书"，告诉爬虫哪些页面可以抓、哪些最好别碰。

一个典型的 robots.txt：

```text
# 针对谷歌、百度、必应的爬虫：不允许访问 /api，其他路径都可以
User-agent: Googlebot
User-agent: Baiduspider
User-agent: Bingbot
Disallow: /api

# 其他所有爬虫：只允许访问 /playground，其他路径都不允许
User-agent: *
Allow: /playground
Disallow: /
```

**重要特性**：

- robots 协议本质上是**君子协议**：技术上完全可以不遵守，网站也拦不住
- 但从法律和道德角度，应该把它当作明确的风险提示
- **搜索引擎本质就是大型爬虫**：抓取各网站数据存进自己的数据库，我们搜索时从数据库返回结果；搜索引擎一般严格遵守 robots 协议

**用代码检查 robots 协议**：标准库 `urllib.robotparser` 可以判断某个地址是否允许抓取：

```python
from urllib.robotparser import RobotFileParser

rules = """
User-agent: Googlebot
Disallow: /api

User-agent: *
Allow: /playground
Disallow: /
""".splitlines()

rp = RobotFileParser()
rp.parse(rules)                     # 实际使用：rp.set_url(".../robots.txt"); rp.read()
print(rp.can_fetch("Googlebot", "https://example.com/api/list"))     # 输出: False
print(rp.can_fetch("Googlebot", "https://example.com/news"))         # 输出: True
print(rp.can_fetch("MySpider", "https://example.com/playground/1"))  # 输出: True
print(rp.can_fetch("MySpider", "https://example.com/news"))          # 输出: False
```

`rp.parse()` 是直接给规则文本；真实使用时更常见的是 `rp.set_url("https://站点/robots.txt")` 加 `rp.read()`，让它自己去下载并解析。

> [!warning] 注意
> 本书所有爬虫示例都应在遵守目标站点 robots 协议和服务条款的前提下运行，并用 `time.sleep()` 控制请求频率，避免给服务器造成压力。

### 7.1.2 HTTP 基本身份认证

有些网站会弹出浏览器原生的登录窗口，这说明启用了 **HTTP 基本身份认证**（HTTP Basic Auth）。客户端请求时需要提供用户名和密码作为身份凭证。

用代码直接访问这类网站会返回 401 状态码（未授权）。requests 和 httpx 处理基本认证的方式一样：传 `auth` 参数，值是 `(用户名, 密码)` 元组。

```python
import requests
import time

url = "https://httpbin.org/basic-auth/user/pass"     # httpbin 提供的测试端点
headers = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/128.0.0.0"}

response = requests.get(url, headers=headers, timeout=5)
print(response.status_code)                          # 输出: 401

time.sleep(1)                                        # 控制请求频率

response = requests.get(url, headers=headers, auth=("user", "pass"), timeout=5)
print(response.status_code)                          # 输出: 200
print(response.json())                               # 输出: {'authenticated': True, 'user': 'user'}
```

## 7.2 httpx 与 HTTP/2

### 7.2.1 HTTP/2 协议问题

有时用 requests 请求某些网站会直接失败，报错如下：

```text
ConnectionError: ('Connection aborted.', RemoteDisconnected('Remote end closed connection without response'))
```

远程服务器把连接断开了。浏览器能正常访问，说明服务器和网络都没问题，问题出在**客户端之间的差异**上。

**根本原因在 HTTP 协议版本**：

- requests 底层基于 urllib3，**只支持 HTTP/1.1**
- 现代浏览器在 HTTPS 下会和服务器协商，优先使用 **HTTP/2**
- 如果服务器**只接受 HTTP/2**，HTTP/1.1 的请求一进来就发现协议不匹配，直接关闭连接、不返回任何响应
- 客户端这边就表现为 `RemoteDisconnected`

在浏览器开发者工具的网络面板"协议"列能看到 `h2`（HTTP/2）。有些网站同时支持 HTTP/1.1 和 HTTP/2，浏览器优先用 h2，但 requests 发 HTTP/1.1 请求仍然能成功；只有**只支持 HTTP/2** 的网站才会直接拒绝 requests。

> [!warning] 注意
> 不是所有 `RemoteDisconnected` 都是协议问题。如果是缺请求头被反爬，服务器至少会返回 403、401 这类状态码；只有**连响应都没有、直接断连接**时，才可能是协议版本不匹配。

### 7.2.2 httpx 库

既然是协议问题，就换一个支持 HTTP/2 的客户端：第三方库 **httpx**。

**安装方式**：

```bash
pip install "httpx[http2]"
# 或使用 uv：uv add "httpx[http2]"
```

> [!warning] 注意
> 命令里有方括号，所以要加引号，否则终端的通配符会把方括号吃掉。直接 `pip install httpx` 装的那个版本不支持 HTTP/2。

**基本用法**：

httpx 的基本用法和 requests 一模一样，但要启用 HTTP/2，需要用 `Client` 对象并传 `http2=True`：

```python
import httpx
import time

url = "https://httpbin.org/get"
headers = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/128.0.0"}

# 方式一：类似 requests 的用法（默认 HTTP/1.1）
# response = httpx.get(url, headers=headers, timeout=5)

# 方式二：使用 Client 开启 HTTP/2（官方推荐）
with httpx.Client(http2=True, headers=headers, timeout=5) as client:
    response = client.get(url)
    print(response.http_version)                 # 输出: HTTP/2
    print(response.status_code)                  # 输出: 200
    time.sleep(1)                                # 控制请求频率
```

**为什么 httpx 推荐用上下文管理器？**

- `Client` 不是一次性对象：它维护**连接池**和 TCP 长连接
- 在 HTTP/2 下还会有多个并发的 stream
- 这些资源不会在一次请求结束后自动释放
- 用 `with` 才能确保退出时正确释放

而 `requests.get()` 设计时就假设只发一次请求——短连接，用完自动丢掉，不需要手动释放。

> [!note] 补充
> httpx 与 requests 的几个差异：
> - httpx **默认不跟随重定向**，需要 `follow_redirects=True`
> - 异常基类是 `httpx.HTTPError`，超时是 `httpx.TimeoutException`
> - `httpx.Client` 相当于 `requests.Session`
> - httpx 还支持**异步请求**（后面章节详细讲）

## 7.3 数据保存为文件

### 7.3.1 txt 文本文件

最简单的存储方式就是存成纯文本，代价是数据没有结构：

```python
import time

# 假设这是从页面解析出的数据
movies = [
    {"title": "肖申克的救赎", "genre": "剧情/犯罪", "rating": 9.7},
    {"title": "霸王别姬", "genre": "剧情/爱情", "rating": 9.6},
]

with open("movie_items.txt", "w", encoding="utf-8") as f:
    for m in movies:
        f.write(f"{m['title']} {m['genre']} {m['rating']}\n")
        time.sleep(0.01)                         # 模拟处理延迟
```

### 7.3.2 JSON 文件

JSON 格式能保持数据结构，程序读回来还是那个结构：

```python
import json

# 一次性写入所有数据
with open("movie_items.json", "w", encoding="utf-8") as f:
    json.dump(movies, f, indent=2, ensure_ascii=False)

# 流式写入：数据量大时拿到一条写一条
with open("movie_items_stream.json", "w", encoding="utf-8") as f:
    f.write("[\n")
    first = True
    for m in movies:
        if not first:
            f.write(",\n")                       # 不是第一条，先写逗号换行
        first = False
        f.write(json.dumps(m, ensure_ascii=False))
    f.write("\n]")

# 读取 JSON 文件
with open("movie_items.json", encoding="utf-8") as f:
    data = json.load(f)                          # 变成 Python 列表
    print(data)
```

**参数说明**：

- `indent=2`：缩进 2 个字符，格式更清晰
- `ensure_ascii=False`：保持中文原样显示，否则会被转义成 `\uXXXX`

### 7.3.3 CSV 文件

CSV 用纯文本存表格数据，适合用 Excel 打开或者导入数据库：

```python
import csv

# 方式一：手动指定列
with open("movie_items.csv", "w", encoding="utf-8", newline="") as f:
    writer = csv.writer(f)
    writer.writerow(["title", "genre", "rating"])          # 表头
    for m in movies:
        writer.writerow([m["title"], m["genre"], m["rating"]])
    # 也可以 writer.writerows(多行列表)

# 方式二：DictWriter 自动按字段匹配（推荐）
with open("movie_items_dict.csv", "w", encoding="utf-8", newline="") as f:
    writer = csv.DictWriter(f, fieldnames=["title", "genre", "rating"])
    writer.writeheader()                         # 写入表头
    for m in movies:
        writer.writerow(m)                       # 直接写入字典

# 读取 CSV 文件
with open("movie_items_dict.csv", encoding="utf-8", newline="") as f:
    for row in csv.reader(f):
        print(row)                               # 每行是一个列表
```

> [!tip] 技巧
> 爬虫数据通常就是字典格式，用 `DictWriter` 更方便，它会自动按表头字段匹配，不怕字典里多了别的键。

**文件存储的局限**：

- 数据量小的时候没问题
- 数据量大、需要频繁查询时，文本文件性能很差
- 这时候就得用**数据库**：关系型的 MySQL，非关系型的 MongoDB、Redis

## 7.4 MySQL 数据库

### 7.4.1 连接 MySQL

**前提条件**：

- MySQL 已安装并正在运行
- 安装 pymysql：`pip install pymysql`

**基本连接流程**：

```python
import pymysql

conn = pymysql.connect(
    host="localhost",                # MySQL 在本机；远程则写公网 IP
    user="root",
    password="1234",                 # 改成自己的密码
    port=3306
)
cursor = conn.cursor()               # 获取游标

cursor.execute("SELECT VERSION()")
print(cursor.fetchone())             # 输出: ('9.6.0',) 或其他版本

cursor.execute("CREATE DATABASE IF NOT EXISTS spiders DEFAULT CHARACTER SET utf8mb4")

cursor.close()
conn.close()
```

> [!warning] 注意
> 如果报错提示密码认证需要某个依赖库（MySQL 8.0+ 默认的 `caching_sha2_password` 认证），执行 `pip install cryptography` 即可。

### 7.4.2 建表

连接时指定数据库，然后执行建表 SQL：

```python
import pymysql

conn = pymysql.connect(
    host="localhost",
    user="root",
    password="1234",
    port=3306,
    database="spiders"               # 指定数据库
)
cursor = conn.cursor()

sql = """
CREATE TABLE IF NOT EXISTS movies (
    id INT PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    rating FLOAT
)
"""
cursor.execute(sql)

cursor.close()
conn.close()
```

> [!tip] 技巧
> 在 PyCharm 的 Database 面板添加 MySQL 数据源（主机 localhost、用户 root、密码），测试连接成功后勾上 `spiders` 库，就能看到 `movies` 表，写 SQL 时的提示也会更智能。

### 7.4.3 插入数据与事务

**安全的插入方式**：

```python
import pymysql

conn = pymysql.connect(
    host="localhost",
    user="root",
    password="1234",
    port=3306,
    database="spiders"
)
cursor = conn.cursor()

# 用占位符 %s，传元组
sql = "INSERT INTO movies (id, title, rating) VALUES (%s, %s, %s)"
try:
    cursor.execute(sql, (1, "肖申克的救赎", 9.7))  # 占位符 + 元组传参
    conn.commit()                                # 提交事务
    print("插入成功")
except pymysql.MySQLError as e:
    conn.rollback()                              # 出错回滚
    print("插入失败:", e)

cursor.close()
conn.close()
```

**关键要点**：

- **不要用字符串拼接 SQL**，那样有 SQL 注入风险
- 用占位符 `%s`，执行时用**元组**传参，pymysql 会自动处理转义
- pymysql 默认开启**事务**：一组操作要么全部成功、要么全部失败
- 插入、更新、删除后**必须调用 `conn.commit()` 提交**，否则数据只暂存在内存里，不会写到磁盘
- 加异常处理，出错就 `conn.rollback()` 回滚

### 7.4.4 "存在即更新"

再插一次同样 id 的数据会失败。爬虫里经常需要"**数据已存在就更新，不存在就插入**"，用 `ON DUPLICATE KEY UPDATE`：

```python
import pymysql

data = {"id": 1, "title": "肖申克的救赎", "rating": 9.7}

keys = list(data.keys())
values = list(data.values())
fields = ", ".join(keys)                                  # "id, title, rating"
value_placeholder = ", ".join(["%s"] * len(values))       # "%s, %s, %s"
update_keys = ", ".join(f"{k} = new.{k}" for k in keys if k != "id")   # 主键不更新

sql = (f"INSERT INTO movies ({fields}) VALUES ({value_placeholder}) AS new "
       f"ON DUPLICATE KEY UPDATE {update_keys}")
print(sql)
# INSERT INTO movies (id, title, rating) VALUES (%s, %s, %s) AS new
# ON DUPLICATE KEY UPDATE title = new.title, rating = new.rating

conn = pymysql.connect(host="localhost", user="root", password="1234",
                       port=3306, database="spiders")
cursor = conn.cursor()
try:
    cursor.execute(sql, values)
    conn.commit()
    print("插入或更新成功")
except pymysql.MySQLError as e:
    conn.rollback()
    print("执行失败:", e)
finally:
    cursor.close()
    conn.close()
```

**要点**：

- 拼进 SQL 的只是**字段名**（来自字典的 key），数据值仍然通过 `%s` 占位符传入
- `AS new` 这种行别名写法需要 MySQL 8.0.19+
- 旧版本用 `ON DUPLICATE KEY UPDATE rating = VALUES(rating)`

> [!note] 补充
> 批量写入多条用 `executemany`，比逐条 `execute` 快很多。建库时指定 `utf8mb4` 才能存 emoji 这类 4 字节字符。

### 7.4.5 更新、删除与查询

**更新数据**：

```python
try:
    cursor.execute("UPDATE movies SET rating = %s WHERE id = %s", (9.6, 1))
    conn.commit()
except pymysql.MySQLError as e:
    conn.rollback()
    print("更新失败:", e)
```

**删除数据**：

```python
try:
    cursor.execute("DELETE FROM movies WHERE rating < %s", (9.8,))
    conn.commit()
except pymysql.MySQLError as e:
    conn.rollback()
    print("删除失败:", e)
```

**查询数据**：

```python
# 先插入几条用于查询
rows = [(1, "肖申克的救赎", 9.7), (2, "霸王别姬", 9.6), (3, "阿甘正传", 9.5), (4, "某部电影", 8.0)]
cursor.executemany(
    "INSERT INTO movies (id, title, rating) VALUES (%s, %s, %s) AS new "
    "ON DUPLICATE KEY UPDATE rating = new.rating",
    rows
)
conn.commit()

# 查询
try:
    cursor.execute("SELECT * FROM movies WHERE rating > %s", (9,))
    print("结果数量:", cursor.rowcount)          # 3
    print(cursor.fetchone())                     # 第一条
    print(cursor.fetchall())                     # 只剩后两条：游标已经往下走了一位
except pymysql.MySQLError as e:
    print("查询失败:", e)

# while + fetchone：取一条处理一条
cursor.execute("SELECT * FROM movies WHERE rating > %s", (9,))
row = cursor.fetchone()
while row:
    print(row)
    row = cursor.fetchone()

# 字典游标：结果带字段名
dict_cursor = conn.cursor(pymysql.cursors.DictCursor)
dict_cursor.execute("SELECT * FROM movies LIMIT 1")
print(dict_cursor.fetchone())                    # {'id': 1, 'title': '肖申克的救赎', 'rating': 9.7}

dict_cursor.close()
```

**查询要点**：

- `cursor.rowcount`：查询结果的条数
- `fetchone()` 取一条，`fetchall()` 取全部
- **游标会移动**：先 `fetchone()` 拿走一条，再 `fetchall()` 就只剩后面的
- 默认游标返回元组，创建游标时指定 `pymysql.cursors.DictCursor` 就返回字典

## 7.5 MongoDB 数据库

### 7.5.1 NoSQL 与爬虫

**NoSQL**（Not Only SQL）泛指**非关系型数据库**。它基于键值对，不需要经过 SQL 层解析，数据之间没有耦合，性能很高。

主要分四大类型：**键值数据库、文档数据库、列式数据库、图形数据库**。

**为什么 NoSQL 适合爬虫**：

- 一条数据下来，可能某些字段提取失败、直接就缺失了
- 数据结构调整是常有的事，关系型数据库要先建表、改表才行
- 数据之间有嵌套关系时，关系型数据库得先序列化才能存，很麻烦

### 7.5.2 连接与基本概念

**MongoDB** 是文档型数据库。

**前提条件**：

- MongoDB 已安装并启动服务
- 安装驱动：`pip install pymongo`

**基本概念**：

```python
from pymongo import MongoClient

client = MongoClient("mongodb://root:1234@localhost:27017/")   # 改成自己的账号密码
db = client["spiders"]                          # 指定数据库，不存在会自动创建
# 等价于：db = client.spiders

collection = db["movies"]                       # 指定集合，类似关系型数据库的表
# 等价于：collection = db.movies
```

**重要特性**：

- MongoDB **没有表结构，不需要建表**
- 数据库和集合不存在会自动创建
- 有哪些字段就存哪些字段，非常灵活

### 7.5.3 插入数据

```python
from bson import ObjectId
from pymongo import MongoClient

client = MongoClient("mongodb://root:1234@localhost:27017/")
db = client["spiders"]
collection = db["movies"]

# 插入一条：指定 _id
movie1 = {"_id": 1, "title": "肖申克的救赎", "rating": 9.7}
result = collection.insert_one(movie1)
print(result.inserted_id, result.acknowledged)  # 1 True

# 插入多条：不指定 _id 会自动生成 ObjectId
result = collection.insert_many([
    {"title": "霸王别姬", "rating": 9.6},
    {"title": "阿甘正传", "rating": 9.5},
])
print(result.inserted_ids)                      # ObjectId 列表
```

**要点**：

- 每条文档都有唯一标识 `_id`
- 不显式指定就自动生成 `ObjectId` 类型的 `_id`
- `acknowledged` 为 `True` 表示操作被服务器确认
- 重复运行插入不带 `_id` 的数据，会产生多条内容相同但 `_id` 不同的文档

### 7.5.4 查询数据

```python
# 查询单条
print(collection.find_one({"_id": 1}))          # 结果是字典

oid = result.inserted_ids[0]
print(collection.find_one({"_id": ObjectId(str(oid))}))   # 按 ObjectId 查

print(collection.find_one({"title": "霸王别姬"}))

# 查询多条
cursor = collection.find({"rating": {"$gt": 9}})          # $gt：大于；find 返回游标
print(next(cursor))                             # 可以用 next 取值
for doc in cursor:                              # 也可以直接遍历
    print(doc)

# 排序
for doc in collection.find({}).sort("rating", -1):        # {} 查所有；1 升序，-1 降序
    print(doc["title"], doc["rating"])

# 多字段排序 + 分页
docs = collection.find({}).sort([("rating", -1), ("title", 1)]).skip(1).limit(2)
print(list(docs))

# 统计数量
print(collection.count_documents({}))           # {} 表示全部
```

**查询要点**：

- `find_one` 返回字典
- `find` 返回**游标**，可以 `next()` 取值，也可以直接遍历
- 不传条件或传空字典 `{}` 表示查询全部
- 其他匹配条件：`$lt`（小于）、`$in`（在列表中）、`$regex`（正则）等

**排序与分页**：

- `sort(字段, 1)` 升序、`-1` 降序
- 多字段排序传列表：`sort([("rating", -1), ("title", 1)])`
- `skip(n)` 跳过前 n 条，`limit(n)` 只取 n 条

> [!warning] 注意
> 数据量特别大（千万、亿级）时尽量不要用 `skip` 做偏移，可能内存溢出。可以记录上次查询的最后一个 `_id`，下次查 `{"_id": {"$gt": last_id}}`。

### 7.5.5 更新数据

```python
# 更新一条
result = collection.update_one({"_id": 1}, {"$set": {"rating": 9.8}})
print(result.matched_count, result.modified_count)   # 匹配到几条、修改了几条 -> 1 1

# 更新多条
result = collection.update_many({"rating": {"$gt": 9}}, {"$inc": {"rating": -1}})  # $inc：增量，这里减 1 分
print(result.matched_count, result.modified_count)
```

**更新操作符**：

- `$set`：设置字段值
- `$inc`：增量修改（正数为加，负数为减）

**结果属性**：

- `matched_count`：匹配到的文档数
- `modified_count`：实际修改的文档数

### 7.5.6 删除数据

```python
# 删除一条
# collection.delete_one({"_id": 1})

# 删除多条
# collection.delete_many({"rating": {"$lt": 9}})
```

> [!note] 补充
> pymongo 还提供几个组合方法：
> - `find_one_and_update`：查找并更新
> - `find_one_and_delete`：查找并删除
> - `find_one_and_replace`：查找并替换

### 7.5.7 PyCharm 查看数据

在 PyCharm 的 Database 面板添加 MongoDB 数据源（没有驱动按提示下载），勾上 `spiders` 库就能看到 `movies` 集合。

它以表格形式显示，但实际上是一个 **JSON 文档列表**，每个字典就是一个文档。正因为不是表格，字段可以随意增删改，互不影响。

> [!tip] 技巧
> 选型参考：
> - 字段固定、需要关联查询和事务 → MySQL
> - 字段多变、有嵌套结构、想快速落地原始数据 → MongoDB
>
> 爬虫数据去重可以给某个字段建唯一索引：
> ```text
> collection.create_index("url", unique=True)
> ```
> 再配合 `update_one(条件, {"$set": 数据}, upsert=True)` 实现"有则更新、无则插入"。

## 本章小结

- **robots.txt** 是网站给爬虫的"使用说明"，属于君子协议但应当遵守；可用 `urllib.robotparser` 检查
- **HTTP 基本身份认证**会返回 401，requests/httpx 传 `auth=(用户名, 密码)`
- 遇到 `RemoteDisconnected` 且浏览器能访问时，先考虑协议版本：requests 只支持 HTTP/1.1；`pip install "httpx[http2]"` 后用 `with httpx.Client(http2=True) as client:` 发请求
- **文件存储**：txt 无结构；JSON 用 `json.dump(..., indent=2, ensure_ascii=False)`；CSV 用 `csv.DictWriter`
- **pymysql**：`connect` → `cursor` → `execute`（`%s` 占位 + 元组传参）→ `commit`/`rollback`；`ON DUPLICATE KEY UPDATE` 实现存在即更新；`fetchone`/`fetchall` 会移动游标；`DictCursor` 返回字典
- **pymongo**：`MongoClient` → 数据库 → 集合（自动创建、无需建表）；`insert_one/many`、`find_one/find`、`sort/skip/limit`、`count_documents`、`update_one/many`（`$set`/`$inc`）、`delete_one/many`

## 练习题

1. 用 `RobotFileParser` 判断：规则为 `User-agent: *` / `Disallow: /admin` 时，`MySpider` 能否抓取 `/admin/login` 和 `/index`。
2. 用 httpx 以 HTTP/2 请求 `https://httpbin.org/get`（需已安装 `httpx[http2]`），打印实际使用的协议版本，并说明为什么推荐用 `with`。
3. 把一组电影字典 `[{"title": ..., "rating": ...}, ...]` 用 `csv.DictWriter` 写入 `movies.csv`。
4. 在 MongoDB 的 `movies` 集合中，按评分降序取第 2、3 名的标题。

<details><summary>参考答案</summary>

```python
# 1
from urllib.robotparser import RobotFileParser
rp = RobotFileParser()
rp.parse(["User-agent: *", "Disallow: /admin"])
print(rp.can_fetch("MySpider", "https://example.com/admin/login"))   # 输出: False
print(rp.can_fetch("MySpider", "https://example.com/index"))         # 输出: True

# 2：Client 维护连接池和长连接（HTTP/2 下还有多个 stream），with 保证退出时释放资源
import httpx
with httpx.Client(http2=True, timeout=10) as client:
    response = client.get("https://httpbin.org/get")
    print(response.http_version)                 # 输出: HTTP/2

# 3
import csv
movies = [{"title": "肖申克的救赎", "rating": 9.7}, {"title": "霸王别姬", "rating": 9.6}]
with open("movies.csv", "w", encoding="utf-8", newline="") as f:
    writer = csv.DictWriter(f, fieldnames=["title", "rating"])
    writer.writeheader()
    writer.writerows(movies)

# 4
from pymongo import MongoClient
collection = MongoClient("mongodb://root:1234@localhost:27017/")["spiders"]["movies"]
for doc in collection.find({}, {"_id": 0, "title": 1}).sort("rating", -1).skip(1).limit(2):
    print(doc["title"])
```

</details>
