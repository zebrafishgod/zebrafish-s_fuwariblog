---
title: "Python Django 篇 · 第 1 章：Django 概览与环境搭建"
slug: django-01
published: 2026-11-24
updated: 2026-12-03
description: "弄清 Web 框架做了什么，认识 Django 与它的 MTV 结构，用 uv 搭好开发环境，创建博客项目 `myblog`，看懂项目里每个文件的用途，把开发服务器跑起来，并了解\"一次请求在 Django 里经过哪些环节\"。"
tags: ["Python Django 篇"]
category: Web框架
draft: false
lang: zh_CN
---

上一章：[Python 爬虫篇第 7 章：httpx 与数据存储](/posts/python-crawler-07/) · [课程目录](/posts/python-course/) · 下一章：[Python Django 篇第 2 章：应用、路由与视图](/posts/django-02/)

---

> 本章内容：弄清 Web 框架做了什么，认识 Django 与它的 MTV 结构，用 uv 搭好开发环境，创建博客项目 `myblog`，看懂项目里每个文件的用途，把开发服务器跑起来，并了解"一次请求在 Django 里经过哪些环节"。

## 1.1 Web 框架与 Django

### 1.1.1 没有框架时，要自己做什么

访问一个网站，本质上就是浏览器（客户端）向服务端发送一个 HTTP 请求，服务端再返回一个 HTTP 响应，这个过程在网络篇已经讲过。服务端要做的事，用 Python 标准库就能写出来：

```python
# raw_http.py：只用标准库写一个"网站"
from http.server import BaseHTTPRequestHandler, HTTPServer

class Handler(BaseHTTPRequestHandler):
    def do_GET(self):                       # 浏览器发来 GET 请求时执行
        if self.path == "/":
            status, body = 200, "<h1>首页</h1>"
        elif self.path == "/about/":
            status, body = 200, "<h1>关于</h1>"
        else:
            status, body = 404, "<h1>找不到页面</h1>"
        data = body.encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

HTTPServer(("127.0.0.1", 8002), Handler).serve_forever()
```

运行后，用浏览器依次访问 `http://127.0.0.1:8002/`、`/about/`、`/x`，分别得到首页、关于页和 404：

```text
GET /        → <h1>首页</h1>          状态码 200
GET /about/  → <h1>关于</h1>          状态码 200
GET /x       → <h1>找不到页面</h1>    状态码 404
```

才三个页面，代码就已经显得凌乱了。而真实的网站还要做下面这些事：

| 要做的事 | 不用框架时的做法 |
|---|---|
| 根据 URL 找到对应的处理代码 | 手写 `if / elif`，页面一多就失控 |
| 解析请求里的参数、表单、Cookie、上传文件 | 自己按 HTTP 报文格式拆 |
| 生成 HTML | 字符串拼接，容易出错，也没法让前端同事改样式 |
| 读写数据库 | 手写 SQL，手动处理连接和转义 |
| 用户登录、权限、会话 | 全部从零实现，安全漏洞大多出在这里 |
| 出错时的处理、日志、安全防护 | 每一项都要自己补 |

**Web 框架，就是把这些每个网站都要做的事提前写好、测好，整理成统一的用法。** 我们只需要写和业务相关的部分，比如"文章列表长什么样"。

### 1.1.2 Django 是什么

**Django** 是用 Python 写的开源 Web 框架，2005 年发布。它的特点是**自带的功能很全**，常被形容为"自带电池"（batteries included）：

| 功能 | Django 里的对应部分 | 本册哪一章 |
|---|---|---|
| 路由（URL 分发） | `urls.py` | 第 2 章 |
| 模板引擎 | Django Template | 第 3 章 |
| 对象关系映射（ORM） | `models.py` | 第 4～6 章 |
| 后台管理界面 | Admin | 第 7 章 |
| 表单与校验 | Forms | 第 9 章 |
| 用户认证与权限 | `django.contrib.auth` | 第 12 章 |
| Session、中间件、缓存、信号、测试 | 各自的内置模块 | 第 13～16 章 |

> [!note] 补充
> **ORM**（Object Relational Mapping，对象关系映射）：用 Python 的类表示数据库里的表，用类的对象表示表里的一行记录，这样不用手写 SQL，就能完成增删改查。第 4 章开始用到它。

有些轻量框架（如 Flask）只提供基本的骨架，其余功能要自己挑库来组装。和它们相比，Django 的取舍是：**刚上手时要先学的东西更多，但做一个完整的网站时，需要自己挑选和拼装的东西更少。** 这套笔记选 Django，正是因为用它来做一个带数据库和后台的完整网站，要自己动手的部分比较少。

### 1.1.3 MTV 结构

Django 把一个网站拆成三层，简称 **MTV**：

| 层 | 全称 | 负责什么 | 对应文件 |
|---|---|---|---|
| **M** | Model（模型） | 数据：有哪些表、哪些字段、怎么存取 | `models.py` |
| **T** | Template（模板） | 展示：数据最终以什么 HTML 呈现 | `templates/*.html` |
| **V** | View（视图） | 逻辑：收到请求后取什么数据、交给哪个模板 | `views.py` |

此外还有一个角色，它不属于 MTV 三个字母，却必不可少：**URL 路由**（`urls.py`），负责决定"这个网址交给哪个视图处理"。

以"打开文章列表页"为例，这四部分是这样分工的：

```text
浏览器访问 /articles/
  → 路由：/articles/ 对应 article_list 这个视图
  → 视图：向模型要"所有已发布的文章"
  → 模型：去数据库查询，返回文章数据
  → 视图：把文章数据交给模板
  → 模板：把数据填进 HTML
  → 视图：把生成的 HTML 作为响应返回
```

> [!note] 补充
> 其他框架常说 **MVC**（Model、View、Controller）。两者的思路一样：把数据、展示、逻辑分开。对应关系是：Django 的 Model 对应 MVC 的 Model，Django 的 Template 对应 MVC 的 View，Django 的 View 对应 MVC 的 Controller。名字很容易搞混，记住一点就行：**Django 的"视图"是写逻辑的地方，不是写 HTML 的地方**。

这样分层的好处，和面向对象篇里讲的"整合与解耦合"是同一个道理：改页面样式只动模板，改数据库表只动模型，改业务逻辑只动视图，互不牵连。

### 1.1.4 版本选择与支持范围

Django 大约每隔两年发布一个 **LTS**（Long-Term Support，长期支持）版本，LTS 会在较长的时间内持续获得安全补丁。学习和做项目，都建议选 LTS。

本册使用的版本：

| 项目 | 版本 |
|---|---|
| Django | **5.2 LTS**（本册实测 5.2.19） |
| Python | 3.13 |
| 包管理 | uv |
| 数据库 | 前期用 SQLite，第 10 章切换到 MySQL 8.0.11 及以上 |

> [!warning] 注意
> Django 5.2 对数据库有版本要求：**MySQL 不低于 8.0.11，MariaDB 不低于 10.5**。如果装的是低于此版本的 MySQL（比如 5.7），Django 5.2 无法连接它。这就是前期先用 SQLite 的原因，第 10 章会专门处理这个问题。

安装时不要直接写 `uv add django`，那样会装到最新的大版本，可能和本册的内容对不上。要把版本锁定在 5.2 系列，写成 `"django>=5.2,<5.3"`：大版本不会变，又能自动拿到 5.2 系列的补丁更新。

### 1.1.5 本册的代码标注约定

从第 3 章开始，会出现大量写在 `.html` 文件里的 Django 模板代码，里面夹着 `{% %}`、`{{ }}` 这类标记。这些代码块的语言标注用的是 **`jinja`**，不是 `django`。下面是一个例子（模板还没讲，先看看标注是什么样子，第 3 章会详细讲）：

```jinja
{% for article in articles %}
  <li>{{ article.title }}</li>
{% endfor %}
```

**本册里所有标注为 `jinja` 的代码块，写的都是 Django 模板代码，与 Jinja2 这个库无关。** 这样标注，只是因为 Django 模板的语法和 Jinja2 很接近，而许多代码高亮工具并不内置 `django` 这个语言名，用 `jinja` 才能让模板标签、过滤器和 HTML 正常着色。Django 自带的模板引擎和 Jinja2 是两个不同的东西，细节上有差别，本册只讲 Django 自带的。

其余几类标注的含义：

| 标注 | 内容 |
|---|---|
| `python` | Python 代码 |
| `jinja` | **Django 模板代码**（上面已说明） |
| `html` | 不含模板标记的纯 HTML |
| `text` | 命令、目录结构、输出结果、配置片段等不需要着色的文字 |
| `sql`、`toml` 等 | 对应语言的代码 |

另外要说明的是：高亮工具对 Django 独有的标签（如 `{% load %}`、`{% csrf_token %}`）着色可能不完全准确，这只影响颜色，不影响代码内容。

## 1.2 搭建开发环境

### 1.2.1 为什么要用虚拟环境

不同项目依赖的库，版本可能不同。如果都装到系统的 Python 里，A 项目要 Django 5.2，B 项目要 Django 4.2，就会冲突。**虚拟环境**给每个项目配一个独立的"库仓库"，项目之间互不影响。

具体做法在爬虫篇的"虚拟环境与依赖管理"和"uv"两节已经讲过，这里只用到 uv 的几个命令，不再展开原理。

### 1.2.2 安装 uv

任选一种方式：

```text
# 方式一：已有 Python 时，用 pip 安装
pip install uv

# 方式二：Windows 官方安装脚本（在 PowerShell 中执行）
powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/install.ps1 | iex"
```

装好后检查：

```text
uv --version
# 输出（版本号可能不同）:
# uv 0.13.12 (093e301bd 2026-12-01 x86_64-pc-windows-msvc)
```

> [!tip] 技巧
> 执行"下载脚本并直接运行"这类命令之前，应当先确认网址确实是官方的。不想这样做，就用方式一。

### 1.2.3 创建项目目录并安装 Django

先创建项目文件夹，再在里面初始化：

```text
mkdir myblog
cd myblog
uv init --bare
```

输出：

```text
Initialized project `myblog`
```

这条命令只生成一个文件 `pyproject.toml`，里面记录项目名、Python 版本要求和依赖：

```toml
[project]
name = "myblog"
version = "0.1.0"
requires-python = ">=3.13"
dependencies = []
```

> [!warning] 注意
> 为什么要加 `--bare`？不加的话，新版 uv 默认把项目建成"可打包的库"：会多生成一个 `src/` 目录和 `build-system` 配置。Django 项目是应用程序，不需要打包，这些多余的东西反而会干扰目录结构。加上 `--bare`，就只生成一个基本的 `pyproject.toml`。

安装 Django：

```text
uv add "django>=5.2,<5.3"
```

输出（版本号以实际为准）：

```text
Resolved 5 packages in 13ms
Installed 4 packages in 5.18s
 + asgiref==3.13.0
 + django==5.2.19
 + sqlparse==0.6.1
 + tzdata==2026.6
```

这条命令一次完成了四件事：

1. 自动创建虚拟环境 `.venv`（如果还没有）。
2. 把 Django 及其依赖装进 `.venv`。
3. 在 `pyproject.toml` 的 `dependencies` 里记下 `"django>=5.2,<5.3"`。
4. 生成 `uv.lock`，记录每个包的精确版本，换一台电脑也能装出完全一样的环境。

除了 Django，另外三个包是 Django 自己依赖的：`asgiref` 提供异步支持，`sqlparse` 用来格式化 SQL，`tzdata` 提供时区数据（Windows 上需要）。

验证安装：

```text
uv run python -m django --version
# 输出: 5.2.19
```

`uv run` 会在项目的虚拟环境里执行它后面的命令，**不用手动激活虚拟环境**。本册之后的命令，都以 `uv run` 开头。

### 1.2.4 创建 Django 项目

```text
uv run django-admin startproject config .
```

**注意最后的那个 `.`**，它表示"就在当前目录里创建"。不加的话，Django 会多套一层同名文件夹，目录变成 `myblog/config/config/`，很容易弄混。

这里的 `config` 是配置包的名字。很多教程直接用项目名（如 `myblog`）当这个包名，结果外层和内层都叫 `myblog`，分不清谁是谁。本册统一把配置包叫 `config`，一看就知道里面放的是配置。

创建后的目录结构：

```text
myblog/
├── .venv/              # 虚拟环境（uv 创建，不要提交到 Git）
├── config/             # 项目配置包
│   ├── __init__.py
│   ├── asgi.py
│   ├── settings.py
│   ├── urls.py
│   └── wsgi.py
├── manage.py           # 项目管理脚本
├── pyproject.toml
└── uv.lock
```

用 `check` 命令检查项目有没有明显的问题：

```text
uv run python manage.py check
# 输出: System check identified no issues (0 silenced).
```

## 1.3 项目文件解析

### 1.3.1 manage.py

`manage.py` 是项目的**命令行入口**，之后创建应用、执行迁移、启动服务器，都要靠它。

```python
#!/usr/bin/env python
import os
import sys


def main():
    os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
    try:
        from django.core.management import execute_from_command_line
    except ImportError as exc:
        raise ImportError("Couldn't import Django. ...") from exc
    execute_from_command_line(sys.argv)


if __name__ == '__main__':
    main()
```

（报错信息太长，这里省略了，只保留整体结构。）它做的事其实不多：设置环境变量 `DJANGO_SETTINGS_MODULE`，告诉 Django **配置文件是哪一个**（这里是 `config.settings`），再把命令行参数交给 Django 处理。

查看所有可用命令：

```text
uv run python manage.py --help
```

输出里的命令按来源分组。本册会用到的主要有这些：

| 命令 | 用途 | 章节 |
|---|---|---|
| `startapp` | 创建应用 | 第 2 章 |
| `runserver` | 启动开发服务器 | 本章 |
| `makemigrations` / `migrate` | 生成、执行数据库迁移 | 第 4 章 |
| `shell` | 进入带 Django 环境的交互式命令行 | 第 4 章 |
| `createsuperuser` | 创建管理员账号 | 第 7 章 |
| `test` | 运行测试 | 第 16 章 |
| `collectstatic` | 收集静态文件 | 第 17 章 |

> [!note] 补充
> `django-admin` 和 `manage.py` 功能几乎相同。区别在于 `manage.py` 已经设置好了 `DJANGO_SETTINGS_MODULE`，所以项目创建完成之后，用 `manage.py` 更方便。`django-admin` 一般只在创建项目时用一次。

### 1.3.2 settings.py

`settings.py` 是项目的**配置文件**，它本质上是一个只写变量的 Python 模块。先认识最重要的几项，其余的在后面的章节里再逐个讲：

| 配置项 | 默认值 | 作用 |
|---|---|---|
| `BASE_DIR` | 项目根目录的 `Path` 对象 | 拼接其他路径的基准，这里指向 `myblog/` |
| `SECRET_KEY` | 自动生成的随机字符串 | 用于签名 Session、Cookie 等，**必须保密** |
| `DEBUG` | `True` | 调试模式开关，上线时必须改成 `False` |
| `ALLOWED_HOSTS` | `[]` | 允许访问的域名列表 |
| `INSTALLED_APPS` | 六个内置应用 | 本项目启用了哪些应用 |
| `MIDDLEWARE` | 七个内置中间件 | 请求和响应经过的"关卡" |
| `ROOT_URLCONF` | `'config.urls'` | 总路由文件的位置 |
| `DATABASES` | SQLite | 数据库配置 |
| `LANGUAGE_CODE` | `'en-us'` | 界面语言 |
| `TIME_ZONE` | `'UTC'` | 时区 |
| `STATIC_URL` | `'static/'` | 静态文件的网址前缀 |

先看 `INSTALLED_APPS`，它涉及 Django 的一个核心概念：

```python
INSTALLED_APPS = [
    'django.contrib.admin',          # 后台管理
    'django.contrib.auth',           # 用户认证
    'django.contrib.contenttypes',   # 内容类型框架（认证和后台依赖它）
    'django.contrib.sessions',       # Session 支持
    'django.contrib.messages',       # 一次性提示消息
    'django.contrib.staticfiles',    # 静态文件管理
]
```

**应用（app）** 是 Django 里组织代码的单位：一个应用负责一块相对独立的功能。Django 自带的功能（后台、认证等）本身就是应用。我们之后写的博客功能，也要放进一个自己的应用里（第 2 章创建），并且加到这个列表里，Django 才认识它。

`MIDDLEWARE` 和 `DATABASES` 现在先不展开，分别在第 13 章和第 10 章讲。

> [!warning] 注意
> `SECRET_KEY` 和 `DEBUG = True` 只适合本地开发。`SECRET_KEY` 一旦泄露，攻击者就能伪造签名；`DEBUG = True` 时，出错页面会暴露代码、配置等内部信息。这两项在第 17 章部署时会专门处理。眼下只需记住：**不要把含有真实密钥的 `settings.py` 上传到公开仓库。**

### 1.3.3 urls.py

`urls.py` 是**总路由文件**，记录着"什么网址交给谁处理"。刚创建时，它里面只有一条规则：

```python
from django.contrib import admin
from django.urls import path

urlpatterns = [
    path('admin/', admin.site.urls),
]
```

`urlpatterns` 是一个列表，里面的每个 `path()` 就是一条规则。这一条的意思是：网址以 `admin/` 开头的请求，交给 Django 自带的后台处理。第 2 章会往里加我们自己的规则。

### 1.3.4 wsgi.py 与 asgi.py

这两个文件是项目与 **Web 服务器**对接的入口，开发时用不到，部署时才会用到（第 17 章）：

- **WSGI**（Web Server Gateway Interface）：Python Web 应用和 Web 服务器之间的同步接口标准。
- **ASGI**（Asynchronous Server Gateway Interface）：WSGI 的异步版本，支持 WebSocket 等长连接。

本册的博客用 WSGI 部署。现在只要知道有这两个文件就可以了。

## 1.4 启动开发服务器

### 1.4.1 runserver

```text
uv run python manage.py runserver
```

输出：

```text
Performing system checks...

System check identified no issues (0 silenced).

You have 18 unapplied migration(s). Your project may not work properly until you apply the migrations for app(s): admin, auth, contenttypes, sessions.
Run 'python manage.py migrate' to apply them.
December 02, 2026 - 13:31:16
Django version 5.2.19, using settings 'config.settings'
Starting development server at http://127.0.0.1:8000/
Quit the server with CTRL-BREAK.

WARNING: This is a development server. Do not use it in a production setting. Use a production WSGI or ASGI server instead.
For more information on production servers see: https://docs.djangoproject.com/en/5.2/howto/deployment/
```

（日期和时间以你自己的机器为准。）逐段看一下：

- `System check identified no issues`：启动前自动做了和 `check` 命令一样的检查。
- `You have 18 unapplied migration(s)`：Django 自带的应用需要在数据库里建表，现在还没建。**这只是警告，不影响启动**，下一节处理。
- `Starting development server at http://127.0.0.1:8000/`：服务器地址。`127.0.0.1` 是本机，`8000` 是端口。
- `Quit the server with CTRL-BREAK`：退出服务器的按键，提示会因系统而异，Windows 上显示 `CTRL-BREAK`，其他系统显示 `CONTROL-C`（这是 Django 源码里按平台决定的）。
- 最后的 `WARNING` 在提醒：这个服务器**只用于开发**，没有经过性能和安全方面的加固，上线要换成 Gunicorn 等（第 17 章）。

在浏览器里打开 `http://127.0.0.1:8000/`，会看到 Django 的欢迎页，页面标题是 "The install worked successfully! Congratulations!"，说明项目运行成功。

终端里同时会输出一行访问日志：

```text
[02/Dec/2026 13:31:04] "GET / HTTP/1.1" 200 12068
```

它的格式依次是：时间、请求行（方法、路径、协议版本）、状态码、响应体的字节数。**学习阶段要养成看这行日志的习惯**：请求到没到、状态码是多少，看一眼就知道。

随便访问一个不存在的地址，比如 `http://127.0.0.1:8000/nope/`，得到 404，日志中会多出：

```text
Not Found: /nope/
[02/Dec/2026 13:31:04] "GET /nope/ HTTP/1.1" 404 2190
```

此时浏览器里显示的是一份详细的调试页，会列出 Django 尝试匹配过的所有路由。这份调试页只在 `DEBUG = True` 时才有。

### 1.4.2 自动重载与常用参数

开发服务器默认开启**自动重载**：保存任何 Python 文件之后，服务器会检测到变化并自动重启，不用手动停止再启动。

> [!warning] 注意
> 自动重载只针对已有的 Python 代码，改动 `settings.py` 也会触发重启。**但新建文件、新增应用之后，如果页面的表现不对，先手动重启一次服务器，再去排查别的原因。**

`runserver` 的几个常用写法：

```text
uv run python manage.py runserver 8080            # 换端口
uv run python manage.py runserver 0.0.0.0:8000    # 允许局域网内其他设备访问
uv run python manage.py runserver --noreload      # 关闭自动重载
```

用 `0.0.0.0` 让手机访问电脑上的网站时，手机要用 `http://电脑的局域网IP:8000/` 去访问，同时要把这个 IP 加进 `settings.py` 的 `ALLOWED_HOSTS`，否则 Django 会拒绝这个请求。

这里顺便讲一下 `ALLOWED_HOSTS` 的规则：**`DEBUG = True` 且 `ALLOWED_HOSTS` 为空时，Django 只允许 `localhost`、`127.0.0.1`、`[::1]` 这几个本机地址访问。** 一旦 `DEBUG = False`，就必须在 `ALLOWED_HOSTS` 里写明域名，空列表时 `runserver` 会直接报错：`You must set settings.ALLOWED_HOSTS if DEBUG is False.`

### 1.4.3 执行初始迁移

现在来处理启动时那条"18 个未应用的迁移"的提示。

```text
uv run python manage.py migrate
```

输出：

```text
Operations to perform:
  Apply all migrations: admin, auth, contenttypes, sessions
Running migrations:
  Applying contenttypes.0001_initial... OK
  Applying auth.0001_initial... OK
  Applying admin.0001_initial... OK
  Applying admin.0002_logentry_remove_auto_add... OK
  ...（中间省略）
  Applying sessions.0001_initial... OK
```

输出一共有 18 行 `Applying ... OK`。执行完之后，项目根目录多了一个文件 `db.sqlite3`，这就是 SQLite 数据库，所有数据都存在这一个文件里。

这条命令的作用是：Django 内置的认证、后台、Session 等应用都需要数据表，`migrate` 会根据它们各自的"迁移文件"，在数据库里把这些表建好。现在只要记住"建表要用 `migrate`"就行，**迁移的原理，以及我们自己的表怎么建，留到第 4 章讲**。

再启动一次 `runserver`，"unapplied migration(s)" 那段提示就不会再出现了。

## 1.5 基础配置调整

默认配置用的是英文和 UTC 时区。要把它改成适合中文环境的设置，打开 `config/settings.py`，找到这两行并修改：

```python
LANGUAGE_CODE = 'zh-hans'        # 简体中文
TIME_ZONE = 'Asia/Shanghai'      # 北京时间
```

`USE_TZ = True` 保持不变。它的含义是：**数据库里统一按 UTC 存时间，显示时再转换成 `TIME_ZONE` 指定的时区**。这样即使服务器或用户跨了时区，存下来的时间也不会混乱。可以在 `shell` 里验证：

```text
uv run python manage.py shell
```

```python
>>> from django.utils import timezone
>>> print(timezone.now().tzinfo, timezone.localtime().tzinfo)
UTC Asia/Shanghai
```

`timezone.now()` 返回 UTC 时间，`timezone.localtime()` 返回转换后的北京时间。

修改并保存后，刷新欢迎页，页面标题变成"安装成功！"。

> [!note] 补充
> `LANGUAGE_CODE` 影响的是 Django 自带界面（后台、表单校验提示等）的语言。**调试用的 404 页面和报错页面不会被翻译，仍然是英文**，这是正常的，因为上线之后用户本来就看不到它们。

另外，用 Git 管理项目时，下面这些**不要提交**：

```text
.venv/
db.sqlite3
__pycache__/
```

`uv init --bare` 不会生成 `.gitignore`，需要的话自己新建一个，把以上几行写进去。

## 1.6 一次请求的过程

用一张流程图回顾本章的内容。浏览器访问 `http://127.0.0.1:8000/admin/` 时，请求在项目里的处理过程是：

```text
浏览器
  │  GET /admin/
  ▼
runserver（开发服务器，通过 WSGI 把请求交给 Django）
  ▼
MIDDLEWARE（settings.py 里列出的中间件，按顺序依次处理请求）
  ▼
ROOT_URLCONF = 'config.urls'  →  urls.py 里的 urlpatterns 逐条匹配
  ▼
匹配到 path('admin/', ...)  →  交给对应的视图
  ▼
视图生成响应（可能用到模型取数据、模板生成 HTML）
  ▼
响应原路返回，再次经过中间件
  ▼
浏览器收到 HTML 并渲染
```

图里的每一环，之后都有对应的章节：

| 环节 | 章节 |
|---|---|
| 路由匹配 | 第 2 章 |
| 视图、请求和响应对象 | 第 2 章、第 8 章 |
| 模板 | 第 3 章 |
| 模型与数据库 | 第 4～6 章 |
| 中间件 | 第 13 章 |

以后遇到问题，可以先想想"请求现在走到了哪一环"，再到对应的位置去排查。

## 本章小结

- Web 框架把路由、数据库、模板、认证等每个网站都要用到的功能提前做好。Django 的特点是自带的功能全。
- Django 的 **MTV**：Model 管数据，Template 管展示，View 管逻辑，另有 `urls.py` 负责把网址分给视图。
- 本册版本：Django 5.2 LTS、Python 3.13。Django 5.2 要求 **MySQL ≥ 8.0.11**，所以前期用 SQLite。
- 环境搭建流程：`uv init --bare`（`--bare` 避免生成打包相关目录）→ `uv add "django>=5.2,<5.3"` → `uv run django-admin startproject config .`（末尾的 `.` 不能漏）。
- 以后所有命令用 `uv run python manage.py ...`，不用手动激活虚拟环境。
- 项目结构：`manage.py` 是命令入口；`settings.py` 是配置；`urls.py` 是总路由；`wsgi.py` / `asgi.py` 部署时才用。
- `INSTALLED_APPS` 决定哪些应用生效，我们自己的应用写好后要加进去。
- `runserver` 启动开发服务器，保存 Python 文件会自动重载；看终端里的访问日志（方法、路径、状态码），就能判断请求的情况。
- 刚创建项目时要先 `migrate`，才会创建 `db.sqlite3` 和内置应用的表。
- `LANGUAGE_CODE = 'zh-hans'`、`TIME_ZONE = 'Asia/Shanghai'`，`USE_TZ` 保持 `True`（库里存 UTC，显示时转换）。
- `SECRET_KEY` 和 `DEBUG = True` 只适合本地，上线前必须处理。

**博客项目的当前状态**：已有一个能运行的空项目 `myblog`，配置包叫 `config`，数据库是 SQLite，还没有自己的应用。下一章创建博客应用，写出第一个页面。

## 练习题

1. 下面两条命令创建出的目录结构有什么不同？为什么本册选择第二条？

   ```text
   uv run django-admin startproject myblog
   uv run django-admin startproject config .
   ```

2. 项目刚创建时，运行 `runserver` 终端提示 "You have 18 unapplied migration(s)"，页面却能正常打开。这个提示在说什么？怎么消除它？
3. 把 `DEBUG` 改为 `False`，保持 `ALLOWED_HOSTS = []`，再运行 `runserver`，会发生什么？应该怎么改？
4. 用 `uv add django` 和 `uv add "django>=5.2,<5.3"` 安装有什么区别？本册为什么用后者？
5. 判断：Django 的"视图"就是写 HTML 页面的地方。如果不对，请纠正。

<details><summary>参考答案</summary>

1. 第一条会在当前目录下新建一个名为 `myblog` 的文件夹，里面再放 `manage.py` 和同名的配置包，实际路径变成 `.../myblog/myblog/...`，多了一层，而且外层和内层同名，容易弄混。第二条加了 `.`，直接在当前目录创建，`manage.py` 和 `config/` 并列，层级更清楚，配置包也不会和项目名混在一起。

2. 它说的是：Django 自带的应用（admin、auth、contenttypes、sessions）有 18 个迁移还没在数据库里执行，也就是它们的表还没建。页面能打开，是因为欢迎页没有用到数据库。执行 `uv run python manage.py migrate` 就能消除这条提示。

3. `runserver` 根本启动不了，终端直接报错：`CommandError: You must set settings.ALLOWED_HOSTS if DEBUG is False.`。需要把允许访问的主机写进列表，例如 `ALLOWED_HOSTS = ['127.0.0.1', 'localhost']`。

4. `uv add django` 会装当前最新的版本，将来 Django 发布了新的大版本，新建环境时就可能装到和本册不同的版本，示例和输出也就可能对不上。`"django>=5.2,<5.3"` 把版本限定在 5.2 系列，仍然能收到 5.2.x 的安全补丁。

5. 不对。Django 的视图（`views.py`）负责逻辑：接收请求、通过模型取数据、选择模板、返回响应。生成 HTML 的是模板（Template），HTML 写在 `templates/` 目录下的模板文件里。

</details>
