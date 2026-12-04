---
title: "Python Django 篇 · 第 10 章：切换到 MySQL"
slug: django-10
published: 2026-12-06
updated: 2026-12-06
description: "弄清 Django 5.2 对 MySQL 的版本要求（以及本机是 MySQL 5.7 时怎么办），创建数据库和专用账号，安装驱动 mysqlclient，用环境变量配置 `DATABASES`，把 SQLite 里的博客数据迁移过去，并了解 MySQL 与 SQLite 在行为上的几个差异。"
tags: ["Python Django 篇"]
category: Web框架
draft: false
lang: zh_CN
---

上一章：[Python Django 篇第 9 章：表单](/posts/django-09/) · [课程目录](/posts/python-course/) · 下一章：[Python Django 篇第 11 章：事务、原生 SQL 与性能优化](/posts/django-11/)

---

> 本章内容：弄清 Django 5.2 对 MySQL 的版本要求（以及本机是 MySQL 5.7 时怎么办），创建数据库和专用账号，安装驱动 mysqlclient，用环境变量配置 `DATABASES`，把 SQLite 里的博客数据迁移过去，并了解 MySQL 与 SQLite 在行为上的几个差异。

## 10.1 为什么要换

前九章用的 SQLite 足够学习：不用安装，不用启动服务，所有数据都在一个文件里。但它不适合真正的线上网站：

- 它没有独立的服务进程，写入时整个数据库被锁，**并发写入能力弱**；
- 没有用户和权限管理；
- 数据库文件和程序在同一台机器上，难以单独备份、扩容。

MySQL 是独立运行的数据库服务，有用户权限，可以远程连接，有成熟的备份和主从复制方案，也是国内最常见的选择。数据库 MySQL 篇已经学过 MySQL 本身，这一章只关心**怎么让 Django 连上它**。

模型、迁移、ORM 查询的写法都不用改，这也是用 ORM 的好处，要改的只有配置。

## 10.2 版本要求

这一点很重要，因为它可能让你已经装好的 MySQL 用不了。

Django 5.2 要求的数据库最低版本，写在它的源码里，可以在已安装的包中查到（`django/db/backends/*/features.py` 里的 `minimum_database_version`）：

| 数据库 | 最低版本 |
|---|---|
| **MySQL** | **8.0.11** |
| **MariaDB** | **10.5** |
| SQLite | 3.31 |

版本不足时，Django 在连接数据库后会拒绝工作，报错的格式是这样的（取自源码里的提示模板）：

```text
NotSupportedError: MySQL 8.0.11 or later is required (found 5.7.44).
```

括号里是服务端的实际版本，这里的 `5.7.44` 只是举例。本册没有连接过真实的 MySQL，这条报错信息的具体文字，是根据源码里的模板写出的。

> [!warning] 注意
> **MySQL 5.7 不能与 Django 5.2 一起使用。** 如果你本机装的是 5.7，有三条路可以走：
> 1. **另装一个 MySQL 8.x**（推荐）。本机已有 5.7 时，新装的实例要换一个端口（例如 3307），数据目录也要和旧的分开，避免冲突；也可以用 Docker 起一个 8.x 的容器，把端口映射到本机的 3307。
> 2. **改用 MariaDB 10.5 及以上**。Django 把它当作 MySQL 的一个分支来支持，配置方式相同。
> 3. **继续用 SQLite 学完本册**。后面章节的绝大部分内容，在 SQLite 上同样能运行，涉及数据库差异的地方，正文里会指出来；只是到最后部署时，应该换成服务端数据库。
>
> 不要为了迁就旧版本的 MySQL 而降级 Django，本册的示例都是按 Django 5.2 写的。
>
> MySQL 各个版本的维护状态会随时间变化，选择版本前，请以 MySQL 官网的发布与支持说明为准。

下面的步骤，假设你已经有了一个可用的 MySQL 8.x（或 MariaDB 10.5+）服务，并且知道它的地址和端口。

## 10.3 准备数据库和账号

用管理员账号（如 `root`）登录 MySQL，执行下面的语句。数据库 MySQL 篇已经讲过这些 SQL，这里给出的是 Django 项目需要的具体写法。

```sql
CREATE DATABASE myblog CHARACTER SET utf8mb4;

CREATE USER 'myblog'@'localhost' IDENTIFIED BY '换成你自己的强密码';
GRANT ALL PRIVILEGES ON myblog.* TO 'myblog'@'localhost';
FLUSH PRIVILEGES;
```

有三个要点：

- **字符集用 `utf8mb4`。** MySQL 里的 `utf8` 实际上每个字符最多只支持 3 个字节（也就是 `utf8mb3`），存不了表情符号和部分生僻汉字；`utf8mb4` 才是完整的 UTF-8。Django 连接 MySQL 时默认也使用 `utf8mb4`，库和表的字符集要与它一致。
- **为项目建一个专用账号，只授予这一个库的权限。** 不要让 Django 用 `root`。万一应用被攻破，攻击者也只能动 `myblog` 这一个库，动不了服务器上的其他库。
- 密码要自己换成强密码，示例里的文字只是占位。

> [!note] 补充
> 第 16 章运行测试时，Django 会临时创建一个名为 `test_myblog` 的测试库，所以这个账号还需要有创建数据库的权限，到那一章再处理。

## 10.4 安装驱动

Django 通过 **mysqlclient** 这个库与 MySQL 通信：

```text
uv add mysqlclient
```

在本册的环境（Windows、Python 3.13）上，实测直接装好了 `mysqlclient==2.3.2`，没有触发编译，也不需要另外装编译器：

```text
Resolved 7 packages in 1.53s
Installed 1 package in 24ms
 + mysqlclient==2.3.2
```

验证能导入：

```text
uv run python -c "import MySQLdb; print(MySQLdb.version_info)"
# 输出: (2, 3, 2, 'final', 0)
```

（模块名叫 `MySQLdb`，这是历史原因，和包名 `mysqlclient` 不一样。）

> [!warning] 注意
> 在 Linux 和 macOS 上，安装 mysqlclient 往往需要先装好编译工具和 MySQL 的客户端开发库（Debian/Ubuntu 上通常是 `pkg-config`、`libmysqlclient-dev` 或 `libmariadb-dev`，以及 `build-essential`），否则 `uv add` 会在编译阶段失败。这一点本册没有在 Linux 上实测，具体缺什么，报错信息里会说明，按提示安装即可。
>
> 还有一个纯 Python 的驱动 PyMySQL，也可以用于 Django，本册不涉及，统一使用 mysqlclient。

## 10.5 配置 DATABASES

### 10.5.1 不要把密码写进代码

`settings.py` 会被提交到 Git，数据库密码如果直接写在里面，就会泄露。正确的做法是**从环境变量读取**。同时，我们希望需要的时候还能回到 SQLite，所以再用一个环境变量 `DB_BACKEND` 来选择。在 `config/settings.py` 开头加上 `import os`，然后把 `DATABASES` 改成：

```python
import os

...

if os.environ.get("DB_BACKEND") == "mysql":
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.mysql",
            "NAME": os.environ.get("MYSQL_DATABASE", "myblog"),
            "USER": os.environ.get("MYSQL_USER", "myblog"),
            "PASSWORD": os.environ["MYSQL_PASSWORD"],      # 必须提供，缺了直接报 KeyError
            "HOST": os.environ.get("MYSQL_HOST", "127.0.0.1"),
            "PORT": os.environ.get("MYSQL_PORT", "3306"),
            "OPTIONS": {"charset": "utf8mb4"},
        }
    }
else:
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.sqlite3",
            "NAME": os.environ.get("SQLITE_PATH", BASE_DIR / "db.sqlite3"),
        }
    }
```

各项的含义：

| 配置 | 含义 |
|---|---|
| `ENGINE` | 用哪个数据库后端。MySQL 和 MariaDB 都用 `django.db.backends.mysql` |
| `NAME` | 数据库名（10.3 建的 `myblog`） |
| `USER` / `PASSWORD` | 账号和密码 |
| `HOST` / `PORT` | 服务地址和端口。本机 5.7 与新装的 8.x 并存时，端口要写新实例的（例如 3307） |
| `OPTIONS` | 传给驱动的额外参数 |

`PASSWORD` 用的是 `os.environ["MYSQL_PASSWORD"]`，而不是 `.get()`：忘记设置时直接报错，比拿一个空密码去连接要清楚得多。实测，不设置时的报错是：

```text
KeyError: 'MYSQL_PASSWORD'
```

关于 `OPTIONS` 里的 `charset`：从 Django 5.2 的源码看，连接参数里本来就默认是 `utf8mb4`，这一行与默认值相同，写出来是为了让读配置的人一眼就能看到所用的字符集。

> [!note] 补充
> 另一种常见的做法，是把配置写在 `.env` 文件里，用第三方库（如 `python-dotenv`）读入。原理是一样的：**密码不进代码仓库**。本册只用系统的环境变量，不引入额外的依赖。

### 10.5.2 设置环境变量并运行

环境变量只在设置它的那个终端窗口里有效。

Windows PowerShell：

```text
$env:DB_BACKEND = "mysql"
$env:MYSQL_PASSWORD = "换成你自己的强密码"
$env:MYSQL_PORT = "3306"
uv run python manage.py migrate
```

Linux、macOS 或 Git Bash：

```text
export DB_BACKEND=mysql
export MYSQL_PASSWORD='换成你自己的强密码'
uv run python manage.py migrate
```

在 PyCharm 或 VS Code 里运行时，把这些变量写进运行配置的"环境变量"里。想回到 SQLite，只要不设置 `DB_BACKEND`（或者把它清掉）就行。

### 10.5.3 连不上时看什么

在本机没有 MySQL 服务的情况下执行 `migrate`，实测的报错是：

```text
django.db.utils.OperationalError: (2002, "Can't connect to server on '127.0.0.1' (10061)")
```

常见的连接问题，可以对照这张表排查（除第一行是实测的以外，其余是常见的情况）：

| 现象 | 可能原因 |
|---|---|
| `(2002, "Can't connect to server on ...")` | MySQL 服务没启动；地址或端口写错（比如 3306 与 3307 弄混） |
| `(1045, "Access denied for user ...")` | 用户名或密码错误；该账号不允许从这个地址登录 |
| `(1049, "Unknown database 'myblog'")` | 没有创建数据库，或 `NAME` 写错 |
| `ImproperlyConfigured: Error loading MySQLdb module` | 没有安装 mysqlclient |
| `NotSupportedError: MySQL 8.0.11 or later is required` | 服务端版本太低（10.2） |

## 10.6 迁移已有数据

切换到 MySQL 之后，它是一个**全新的空库**，里面没有表，也没有前面几章录入的文章。有两种办法。

### 10.6.1 办法一：重新开始

学习阶段的数据都是测试用的，可以直接重来：

```text
uv run python manage.py migrate
uv run python manage.py createsuperuser
```

然后在后台重新录入需要的内容，这是最省事的办法。

### 10.6.2 办法二：导出再导入

想保留数据，就用 `dumpdata`（导出为 JSON）和 `loaddata`（导入）。**先在 SQLite 环境下导出：**

（下面命令里行尾的反斜杠 `\` 是 Linux、macOS、Git Bash 的续行写法；在 PowerShell 里，请把整条命令写成一行。）

```text
uv run python manage.py dumpdata --natural-foreign --natural-primary \
    -e contenttypes -e auth.permission -e admin.logentry -e sessions \
    --indent 2 -o data.json
```

参数说明：

| 参数 | 作用 |
|---|---|
| `--natural-foreign`、`--natural-primary` | 对象之间用"自然键"（如应用名加模型名）而不是数字编号来互相引用，避免两个库里自动生成的编号不一致，造成冲突 |
| `-e contenttypes -e auth.permission` | **排除**这两类数据。它们是 `migrate` 时自动创建的，让目标库自己生成就行，导出文件也小得多 |
| `-e admin.logentry -e sessions` | 排除后台的操作日志和会话，这些不需要搬 |
| `--indent 2` | 缩进输出，便于阅读 |
| `-o data.json` | 输出到文件 |

> [!warning] 注意
> 在 Windows 上，文件的默认编码不一定是 UTF-8，中文可能被写坏。执行前先设置环境变量 `PYTHONUTF8=1`（PowerShell 里写 `$env:PYTHONUTF8 = "1"`），让 Python 统一使用 UTF-8。导入时同样要设置。

用本册的博客数据实测，导出的 `data.json` 包含 20 个对象：

```text
blog.article 8，auth.user 3，blog.tag 3，blog.comment 3，blog.category 2，blog.profile 1
```

**然后切换到目标库，先建表，再导入：**

```text
# 此时已设置好 DB_BACKEND=mysql 等环境变量
uv run python manage.py migrate
uv run python manage.py loaddata data.json
# 输出: Installed 20 object(s) from 1 fixture(s)
```

顺序不能反：必须先 `migrate` 把表建好，才能导入。

这个流程在本册环境里，用"一个 SQLite 文件导入到另一个全新的 SQLite 文件"实测通过：导入后各表的条数完全一致（文章 8、分类 2、标签 3、评论 3、资料 1、用户 3，文章与标签的关联行 9），随手抽查一篇文章，分类、作者、标签的关联也都正确。目标库换成 MySQL 时，流程是相同的，但本册没有连接 MySQL 实测。

**那 `--natural-*` 和 `-e` 到底各有什么用？** 在目标库里把某个 `ContentType` 的编号弄得和源库不一致（删掉重建，编号就变了），再分别试了三种做法：

| 做法 | 结果 |
|---|---|
| 不用 `--natural-*`，也不排除 | **冲突**：`IntegrityError: Could not load contenttypes.ContentType(pk=7): UNIQUE constraint failed` |
| 用 `--natural-*`，不排除 | 成功，导入 75 个对象 |
| 用 `--natural-*`，并排除（本章的做法） | 成功，导入 20 个对象，`Permission` 由目标库自己生成 |

可见**防止冲突的关键是 `--natural-*`**；再加上排除 `contenttypes`、`auth.permission`，是更稳妥的做法：文件更小，权限也完全由目标库自己决定。

有三点要记住：

- **用户的密码是哈希值，会原样搬过去**，所以账号还能用原来的密码登录。
- **上传的图片文件不在 JSON 里**，JSON 里只有路径记录，`media/` 目录要自己拷贝。
- 导出的 JSON 文件里有用户信息和密码哈希，**不要提交到 Git**，用完就删掉。

> [!note] 补充
> 数据量很大时，`dumpdata` / `loaddata` 会比较慢，也会占较多内存。正式项目的数据迁移，通常用数据库自带的导出工具（如 `mysqldump`）。但是像从 SQLite 迁到 MySQL 这种**换了数据库种类**的场景，Django 的这条路线更方便，因为它不依赖任何一方的专有格式。

## 10.7 MySQL 下需要留意的差异

### 10.7.1 严格模式

MySQL 有一个 `sql_mode`（SQL 模式）设置，决定它遇到不合规的数据时，是报错，还是自动修正后继续。一般认为：**严格模式**（`STRICT_TRANS_TABLES`）下，字符串超过列长度会直接报错；非严格模式下，MySQL 会**直接截断**，数据就丢了，而且没有任何提示。（这是 MySQL 的行为，本册没有连接 MySQL 实测。）

Django 对此很谨慎：连接 MySQL 时，如果发现没有开启严格模式，`manage.py check` 会给出警告（从源码里可以看到，编号是 `mysql.W002`）：

```text
MySQL Strict Mode is not set for database connection 'default'
```

MySQL 8.0 默认是严格模式。如果看到这条警告，多半是服务器的配置被改过，应当把严格模式加回去。

这和第 4 章讲的呼应：在 SQLite 上，写入 201 个字符的标题不会报错；换到开启严格模式的 MySQL，同样的写入通常会失败。所以**用表单或 `full_clean()` 校验用户输入**，在任何数据库上都是正确的做法，换库时行为上的差异也就不会成为问题。

### 10.7.2 事务隔离级别

Django 连接 MySQL 时，默认把事务隔离级别设成 **READ COMMITTED**（可以从源码里看到这个默认值），而 MySQL 自己的默认隔离级别是 REPEATABLE READ。

通常不需要改它。第 11 章讲事务时，会再用到这个概念。

### 10.7.3 大小写与排序规则

字符串比较时是否区分大小写，由列的**排序规则**（collation）决定，名字里带 `_ci` 的表示不区分大小写（case insensitive）。`CREATE DATABASE ... CHARACTER SET utf8mb4` 不写排序规则时，MySQL 8 用的是 `utf8mb4_0900_ai_ci`，即不区分大小写、不区分重音。所以，第 5 章讲到的这两点在 MySQL 上是这样的（同样是 MySQL 的行为，本册没有实测）：

- `title__contains="django"` 与 `title__icontains="django"` 在 MySQL 上结果相同；
- `unique=True` 的字段，`"Python"` 与 `"python"` 会被视为重复，第 6 章的 `Tag.name` 就是这样。

代码里想表达"不区分大小写"时，仍然写 `icontains`，不要依赖数据库的默认行为。

> [!note] 补充
> MariaDB 据说不支持 MySQL 8 特有的 `utf8mb4_0900_ai_ci` 排序规则。在 MariaDB 上建库时，可以不指定排序规则，让它用默认值，或者指定 `utf8mb4_unicode_ci`。这一点本册没有实测。

### 10.7.4 常用的数据库命令

```text
uv run python manage.py dbshell
```

它会打开 MySQL 的命令行客户端（要求本机装有 `mysql` 命令），自动用 `settings.py` 里的账号和库名连接，可以直接执行 SQL，查看表结构和数据。

```text
uv run python manage.py showmigrations
uv run python manage.py check
```

连接成功之后，这两条命令也可以用来确认迁移的状态，以及配置有没有问题。

## 10.8 两种数据库的切换

到这里，`settings.py` 同时支持两种数据库：

| 要用什么 | 怎么做 |
|---|---|
| SQLite（学习、测试） | 不设置 `DB_BACKEND` |
| MySQL | 设置 `DB_BACKEND=mysql` 和 `MYSQL_PASSWORD`（其余有默认值） |

后续章节的命令，在两种数据库上都能运行。凡是会因数据库不同而表现不同的地方，正文里会指出来。

## 本章小结

- Django 5.2 要求 **MySQL ≥ 8.0.11、MariaDB ≥ 10.5**（SQLite ≥ 3.31）。MySQL 5.7 不能用：要么另装 8.x（本机已有 5.7 时换端口），要么用 MariaDB 10.5+，要么继续用 SQLite 学习。
- 数据库字符集用 **`utf8mb4`**（MySQL 的 `utf8` 不完整）。为项目建**专用账号**，只授予该库的权限，不让 Django 用 `root`。
- 驱动用 **mysqlclient**（`uv add mysqlclient`），本册的 Windows 环境直接装好了；Linux、macOS 上常需要先装编译工具和 MySQL 客户端开发库。
- `DATABASES` 的 `ENGINE` 用 `django.db.backends.mysql`；**密码从环境变量读取**，不写进代码；环境变量只对当前终端生效。
- 常见连接错误：2002（连不上服务）、1045（账号密码）、1049（库不存在）、没装驱动、版本过低。
- 迁移数据：学习阶段可以直接重来；要保留数据，就用 `dumpdata`（加 `--natural-*`，并排除 `contenttypes`、`auth.permission` 等）、先 `migrate`、再 `loaddata`。实测，防止冲突的关键是 `--natural-*`，排除是更稳妥的做法。Windows 上要设 `PYTHONUTF8=1`。导出文件含密码哈希，不要提交；上传的文件要另外拷贝。
- MySQL 的差异：严格模式（Django 会用 `check` 提醒）、Django 默认使用 `READ COMMITTED` 隔离级别、字符串比较默认不区分大小写、`max_length` 会被真正执行。这些大多是 MySQL 的行为，本册没有连接 MySQL 实测。
- 表单校验和 `full_clean()` 与数据库的种类无关，能保证换了数据库之后行为也一致。

**博客项目的当前状态**：`settings.py` 通过 `DB_BACKEND` 在 SQLite 和 MySQL 之间切换，默认仍是 SQLite；已装 mysqlclient；迁移文件与第 9 章相同（到 `0004_article_cover`），无需重新生成。

## 练习题

1. 本机装的是 MySQL 5.7，直接把 `DATABASES` 改成 MySQL 配置并执行 `migrate`，会发生什么？有哪些解决办法？
2. 为什么不用 `root` 账号让 Django 连接 MySQL？
3. 把 `data.json` 导入新库时，如果先执行 `loaddata` 再 `migrate`，会怎样？
4. `dumpdata` 为什么要排除 `contenttypes` 和 `auth.permission`？
5. 把 `"PASSWORD": os.environ["MYSQL_PASSWORD"]` 改成 `os.environ.get("MYSQL_PASSWORD", "")`，有什么不好？

<details><summary>参考答案</summary>

1. Django 在检查服务端版本之后会拒绝使用，报 `NotSupportedError: MySQL 8.0.11 or later is required (found 5.7.xx).`。解决办法有：另装 MySQL 8.x（新实例用不同的端口和数据目录，或者用 Docker）；改用 MariaDB 10.5+；或者在学习阶段继续使用 SQLite。

2. `root` 拥有整个 MySQL 服务器的全部权限。应用一旦被攻破（比如 SQL 注入、密码泄露），攻击者就能操作所有的库，甚至删库。专用账号只被授予 `myblog` 这一个库的权限，影响范围被限制在这一个库里，这就是最小权限原则。

3. 目标库里还没有表，`loaddata` 会失败，提示找不到对应的表。必须先用 `migrate` 建表，再导入数据。

4. 这两类数据是 `migrate` 时由 Django 自动创建并编号的，两个库里的编号可能不同。实测，如果既不用 `--natural-*` 又不排除，导入时会因为编号冲突而报 `IntegrityError`；只要用了 `--natural-*`，不排除也能成功。排除它们的好处是：导出文件更小（实测 75 个对象减到 20 个），权限完全由目标库自己生成，不受源库影响。

5. 忘记设置环境变量时，不会有任何提示，而是拿空密码去连接，得到一个令人困惑的 "Access denied"（在某些宽松的配置下甚至真的用空密码连上了），而且这个默认值本身，还会诱导人在生产环境里留空密码。用 `os.environ[...]`，则在启动时就明确报出缺少哪个变量。

</details>
