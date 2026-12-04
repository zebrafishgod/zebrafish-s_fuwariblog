---
title: "Python Django 篇 · 第 11 章：事务、原生 SQL 与性能优化"
slug: django-11
published: 2026-12-07
updated: 2026-12-07
description: "用 `transaction.atomic` 保证一组操作\"要么全成功，要么全失败\"，理解保存点和 `on_commit`；在 ORM 不够用时写原生 SQL（并避免 SQL 注入）；用索引和约束让数据库更快、更可靠；手写一个数据迁移；最后用 `explain`、`defer`、批量操作等手段排查和优化查询。"
tags: ["Python Django 篇"]
category: Web框架
draft: false
lang: zh_CN
---

上一章：[Python Django 篇第 10 章：切换到 MySQL](/posts/django-10/) · [课程目录](/posts/python-course/)

---

> 本章内容：用 `transaction.atomic` 保证一组操作"要么全成功，要么全失败"，理解保存点和 `on_commit`；在 ORM 不够用时写原生 SQL（并避免 SQL 注入）；用索引和约束让数据库更快、更可靠；手写一个数据迁移；最后用 `explain`、`defer`、批量操作等手段排查和优化查询。

## 11.1 事务

### 11.1.1 为什么需要事务

数据库 MySQL 篇讲过事务的 ACID。放到 Django 项目里，典型场景是：一个业务动作需要写多张表，写到一半出错，已经写入的部分不应该留下来。

例如"创建分类，同时在这个分类下创建第一篇文章"。如果分类创建成功了，文章创建时出错，就会留下一个空分类。

Django 默认运行在**自动提交**模式：每条 `save()`、`create()`、`delete()` 等写操作各自是一个独立的事务，执行完就提交。所以下面的代码，第二条出错时，第一条已经永久写入了：

```python
try:
    Category.objects.create(name="先写入")
    raise RuntimeError("之后出错")
except RuntimeError:
    pass

print(Category.objects.filter(name="先写入").exists())
# 输出: True            ← 并没有回滚
```

### 11.1.2 transaction.atomic

用 `transaction.atomic()` 把一组操作包成一个事务：

```python
from django.db import transaction
from blog.models import Article, Category

n0 = (Category.objects.count(), Article.objects.count())
try:
    with transaction.atomic():
        c = Category.objects.create(name="事务测试")
        Article.objects.create(title="事务文章", content="x", category=c)
        raise RuntimeError("中途出错")
except RuntimeError as e:
    print("捕获:", e)

print((Category.objects.count(), Article.objects.count()) == n0)
# 输出:
# 捕获: 中途出错
# True                  ← 数量没变，两条记录都被回滚了
```

`with` 块里的代码**正常结束就提交，抛出异常就回滚**，异常会继续向外传递，所以要在外面 `try/except` 捕获。

`atomic` 也可以当装饰器用，作用于整个函数：

```python
@transaction.atomic
def publish_with_category():
    Category.objects.create(name="装饰器")
    raise ValueError("boom")

# 调用后 Category 里没有"装饰器"这条记录
```

### 11.1.3 事务里不能随便 try/except 数据库错误

这是 `atomic` 最常见的陷阱。数据库操作出错（比如违反唯一约束，抛出 `IntegrityError`）时，当前事务已经被数据库标记为"出错"，**必须回滚才能继续**。如果在同一个 `atomic` 里捕获了异常却不回滚，后面的任何查询都会失败：

```python
from django.db import IntegrityError

try:
    with transaction.atomic():
        try:
            Tag.objects.create(name="唯一标签")     # 已存在同名标签，违反唯一约束
        except IntegrityError:
            pass                                    # 捕获了异常，但事务已经出错了
        Tag.objects.count()
except Exception as e:
    print(type(e).__name__, ":", e)
# 输出: TransactionManagementError : An error occurred in the current transaction. You can't execute queries until the end of the 'atomic' block.
```

正确的写法：**把可能出错的那一步单独包进一个内层的 `atomic`**，它会创建一个**保存点**，出错只回滚到这个保存点，外层事务可以继续：

```python
with transaction.atomic():
    try:
        with transaction.atomic():                 # 内层：保存点
            Tag.objects.create(name="唯一标签")
    except IntegrityError:
        print("内层回滚了，外层可以继续")
    print(Tag.objects.count())                     # 正常查询
```

规则：**`try/except` 要写在 `atomic` 的外面**，不要写在里面。

### 11.1.4 整个请求一个事务

如果希望每个请求自动包在一个事务里，请求处理失败（抛异常）就整体回滚，可以在 `DATABASES` 里设置：

```python
DATABASES = {
    "default": {
        ...
        "ATOMIC_REQUESTS": True,
    }
}
```

它方便，但代价是每个请求（包括只读的）都开一个事务，长事务会持有锁、占用连接。更常见的做法是**只在需要一致性的视图里**手动用 `atomic`，范围越小越好。

### 11.1.5 on_commit：事务成功后再做某件事

有些动作不能在事务里做：比如发邮件、通知别的系统。如果在事务里发出去了，随后事务回滚，邮件已经发出，数据却没保存。用 `transaction.on_commit()` 注册一个函数，**只在事务真正提交之后才执行**：

```python
log = []
with transaction.atomic():
    transaction.on_commit(lambda: log.append("提交后执行"))
    log.append("块内")
print(log)
# 输出: ['块内', '提交后执行']

log2 = []
try:
    with transaction.atomic():
        transaction.on_commit(lambda: log2.append("不该执行"))
        raise RuntimeError
except RuntimeError:
    pass
print(log2 == [])
# 输出: True            ← 事务回滚了，注册的函数不会执行
```

第 14 章发邮件时会用到。

### 11.1.6 select_for_update：锁住行

并发场景下，"先读再改"可能互相覆盖。`select_for_update()` 在事务内查询时给这些行加锁，其他事务要改同一行得等：

```python
with transaction.atomic():
    article = Article.objects.select_for_update().get(pk=1)
    # 在这里对 article 做"读—判断—写"，期间其他事务无法修改这一行
```

注意：

- **要在 `atomic` 里使用**。在支持行锁的数据库上，事务外使用会抛 `TransactionManagementError`（这是 Django 文档里的说法，本册在 SQLite 上没法验证）。
- **SQLite 不支持行锁**，这个调用会被忽略，实测在 SQLite 上它正常返回结果，没有任何锁的效果。要验证加锁行为，得在 MySQL 上做，本册没有实测。
- 能用一条 `UPDATE ... SET x = x + 1`（第 5 章的 `F` 表达式）解决的问题，就不要用行锁。

## 11.2 原生 SQL

ORM 能覆盖绝大部分需求，但遇到复杂的报表、特定数据库的函数等，写 SQL 更直接。Django 提供两种方式。

### 11.2.1 Manager.raw()

`raw()` 执行一条 SQL，结果映射成模型对象：

```python
rows = Article.objects.raw(
    "SELECT id, title, views FROM blog_article WHERE status = %s ORDER BY views DESC",
    ["published"],
)
print(type(rows).__name__, [(a.id, a.title, a.views) for a in rows][:3])
# 输出: RawQuerySet [(3, '学习模板', 208), (4, '模型与迁移', 150), (1, 'Django 入门笔记', 121)]
```

输出里的数字取决于你自己库里的数据，不必和这里一致。使用时有几条规则：

- **查询必须包含主键列**，否则报 `FieldDoesNotExist: Raw query must include the primary key`（实测）。
- SQL 里没取的字段，访问时 Django 会**再发一条查询**去取（实测访问没取的 `views` 多了 1 条查询），所以用不到的字段不要漏，用得到的也别多取。
- 表名是 `应用名_模型名小写`，这里是 `blog_article`。

### 11.2.2 connection.cursor()

不需要得到模型对象时，直接用游标，得到元组：

```python
from django.db import connection

with connection.cursor() as cur:
    cur.execute("SELECT status, COUNT(*), SUM(views) FROM blog_article GROUP BY status ORDER BY status")
    print(cur.fetchall(), [d[0] for d in cur.description])
# 输出: [('draft', 2, 5), ('published', 6, 709)] ['status', 'COUNT(*)', 'SUM(views)']
```

`cur.fetchall()` 取所有行，`cur.fetchone()` 取一行，`cur.description` 是列信息。`with` 保证游标用完后会关闭。

### 11.2.3 参数化：防 SQL 注入

> [!warning] 注意
> **绝不要用字符串拼接或 f-string 把用户输入放进 SQL。** 这是 SQL 注入的来源。必须使用**参数占位符 `%s`，并把值放在单独的参数列表里**，由驱动负责转义。无论底层是 SQLite 还是 MySQL，Django 里的占位符一律写 `%s`，**不要加引号**。

```python
# 危险：拼接
cur.execute(f"SELECT * FROM blog_article WHERE title = '{user_input}'")

# 正确：参数化
cur.execute("SELECT * FROM blog_article WHERE title = %s", [user_input])
```

实测：传入一个典型的注入字符串 `x' OR '1'='1`，参数化的写法把它当作一个普通的标题去匹配，匹配到 0 行：

```text
参数化，注入字符串当普通文本: (0,)
```

LIKE 的通配符 `%` 要放在**参数**里（`["%Django%"]`），不能写在 SQL 字符串里，那里的 `%` 会和占位符冲突。

### 11.2.4 什么时候用

先考虑 ORM（包括第 5 章的聚合与 `annotate`）。原生 SQL 的代价是：不同数据库的 SQL 方言不同，换库可能要改；绕过了 ORM 的一些保护。只在 ORM 真的写不出来，或者对性能要求很高时才使用，并且写一条注释说明原因。

## 11.3 索引与约束

### 11.3.1 索引为什么重要

数据库 MySQL 篇讲过：没有索引时，按条件查询要扫描整张表；有合适的索引时，可以直接定位。表只有几十行时看不出差别，数据量大了，差距会非常大。

在 Django 里，下面这几种方式会建索引：

| 方式 | 说明 |
|---|---|
| 外键 | 自动建索引（第 6 章的 `sqlmigrate` 里看到过） |
| `db_index=True` | 给单个字段建索引 |
| `Meta.indexes` | 建**组合索引**，或指定索引名等细节 |
| `unique=True` | 唯一约束，本身也是一个索引 |

### 11.3.2 给文章列表建组合索引

博客最常见的查询是"已发布的文章，按创建时间倒序"：`filter(status="published").order_by("-created_at")`。给它建一个组合索引，在 `Article.Meta` 里：

```python
class Meta:
    ordering = ["-created_at"]
    verbose_name = "文章"
    verbose_name_plural = "文章"
    indexes = [
        models.Index(fields=["status", "-created_at"], name="article_status_created_idx"),
    ]
```

字段前的 `-` 表示该列倒序。`name` 是索引名，要唯一，也不要太长（数据库对标识符的长度有限制，具体上限以所用的数据库为准）。

### 11.3.3 用 explain 查看执行计划

QuerySet 的 `explain()` 把这条查询的**执行计划**打印出来，看数据库打算怎么执行：

没有索引时（实测，SQLite）：

```python
Article.objects.filter(status="published").order_by("-created_at").explain()
# 输出:
# 3 0 216 SCAN blog_article
# 21 0 0 USE TEMP B-TREE FOR ORDER BY
```

- `SCAN blog_article`：**全表扫描**。
- `USE TEMP B-TREE FOR ORDER BY`：还要把结果额外排一次序。

建好索引后：

```text
4 0 61 SEARCH blog_article USING INDEX article_status_created_idx (status=?)
```

变成了 `SEARCH ... USING INDEX`：通过索引定位，而且因为索引里 `created_at` 已经是倒序，**排序这一步也不需要了**。

再对比一个用不上索引的查询，`filter(views__gt=100).explain()` 得到的仍然是 `SCAN` 加 `USE TEMP B-TREE FOR ORDER BY`。

> [!note] 补充
> `explain()` 的输出格式因数据库而异：SQLite 是上面这种简短形式；MySQL 返回的是一张表，需要关注 `type`（`ALL` 表示全表扫描，`ref`、`range` 等表示用了索引）、`key`（用了哪个索引）、`rows`（预计扫描行数）。读法在数据库 MySQL 篇第 6 章讲过，本册没有在 MySQL 上实测。

索引也有代价：占空间，并且每次写入都要维护。**不要给所有字段都建索引**，只给确实频繁用于过滤、排序、关联的字段建。组合索引还要遵守最左前缀原则，字段顺序影响它能否被用到。

### 11.3.4 约束

**约束**是数据库层面的规则，不管数据从哪里写入（表单、后台、脚本、原生 SQL），都必须满足。除了 `unique`、`null`、外键之外，还可以在 `Meta.constraints` 里写更多：

```python
class Comment(models.Model):
    ...
    class Meta:
        ordering = ["created_at"]
        constraints = [
            models.CheckConstraint(condition=~models.Q(nickname=""), name="comment_nickname_not_empty"),
        ]
```

这条约束要求评论的昵称不能是空字符串。`CheckConstraint` 的条件用 `Q` 对象表示（第 5 章）。（旧资料里这个参数叫 `check`。实测在 Django 5.2 里写 `check=` 仍然能用，但会给出 `RemovedInDjango60Warning: CheckConstraint.check is deprecated in favor of .condition` 的警告，所以新代码用 `condition`。）

用 ORM 绕过表单直接创建，会被数据库拒绝：

```python
Comment.objects.create(article=art, nickname="", content="x")
# 抛出: IntegrityError CHECK constraint failed: comment_nickname_not_empty
```

在表单、后台走 `full_clean()` 时，会先被模型字段本身的"不能为空"规则（`blank=False`）拦住，给出中文提示，实测：`{'nickname': ['此字段不能为空。']}`。数据库约束是**最后的保障**，用来应对各种校验都被绕过的情况。

> [!warning] 注意
> 检查约束是否生效，取决于数据库的版本。据 MySQL 的官方说明，**从 8.0.16 起才真正执行 `CHECK` 约束**，更早的版本会接受语法，但不检查（本册没有在 MySQL 上实测）。Django 5.2 要求的最低版本是 8.0.11，所以迁移到 MySQL 之后，要确认你的版本是否满足。

唯一约束还有更灵活的写法 `UniqueConstraint`，可以对多个字段联合唯一，也可以附加条件。例如"同一篇文章下，同一昵称不能重复评论"：

```python
models.UniqueConstraint(fields=["article", "nickname"], name="uniq_comment_per_nickname")
```

这一条只是演示写法，博客项目里没有加。实测，临时加上它并迁移之后：同一篇文章下，用同一个昵称发第二条评论，会抛出 `IntegrityError: UNIQUE constraint failed: blog_comment.article_id, blog_comment.nickname`；换一篇文章用同一个昵称，则可以正常创建。

### 11.3.5 迁移里的索引和约束

加了索引和约束，同样要 `makemigrations`、`migrate`：

```text
uv run python manage.py makemigrations -n index_and_constraint
# 输出:
# Migrations for 'blog':
#   blog\migrations\0007_index_and_constraint.py
#     + Create index article_status_created_idx on field(s) status, -created_at of model article
#     + Create constraint comment_nickname_not_empty on model comment
```

用 `sqlmigrate` 看 SQLite 上的 SQL，索引是一条简单的 `CREATE INDEX`：

```sql
CREATE INDEX "article_status_created_idx" ON "blog_article" ("status", "created_at" DESC);
```

而添加约束时，SQLite 没法直接给已有的表加约束，所以 Django 会**重建整张表**（新建表、复制数据、删旧表、改名）。这是 SQLite 的限制；MySQL 上一般是直接的 `ALTER TABLE`，本册没有实测。

## 11.4 手写数据迁移

前面的迁移都是"改表结构"，由 Django 自动生成。有时需要**迁移数据**：给已有的记录批量补值、拆分字段等。这需要自己写迁移。

场景：给文章增加一个"摘要"字段 `summary`，并且已有的文章要用正文的前 50 个字补上摘要。

**第一步：加字段并生成结构迁移。**

```python
summary = models.CharField("摘要", max_length=100, blank=True)
```

```text
uv run python manage.py makemigrations -n article_summary
# 生成 0005_article_summary
```

**第二步：生成一个空迁移，手写数据处理逻辑。**

```text
uv run python manage.py makemigrations blog --empty -n fill_article_summary
# 生成 0006_fill_article_summary
```

把文件改成：

```python
from django.db import migrations


def fill_summary(apps, schema_editor):
    Article = apps.get_model("blog", "Article")           # 取"这个迁移时刻"的模型
    for article in Article.objects.filter(summary=""):
        article.summary = article.content.strip().replace("\n", " ")[:50]
        article.save(update_fields=["summary"])


class Migration(migrations.Migration):

    dependencies = [
        ("blog", "0005_article_summary"),
    ]

    operations = [
        migrations.RunPython(fill_summary, migrations.RunPython.noop),
    ]
```

需要注意几点：

- **用 `apps.get_model("blog", "Article")` 取模型，不要 `from blog.models import Article`。** 迁移要能在任意历史时刻重放，那时的模型和今天的 `models.py` 可能已经不一样（字段多了或少了）。`apps` 提供的是"迁移执行到这一步时的模型状态"。
- `RunPython(正向函数, 反向函数)`：第二个参数用于回退（`migrate blog 0005`）。数据处理通常没法"精确还原"，用内置的 `RunPython.noop` 表示"回退时什么都不做"。不写反向函数的话，这个迁移就不可逆，回退会报错。
- `dependencies` 要依赖前一个结构迁移，保证执行到这里时 `summary` 字段已经存在。

执行 `migrate` 后：

```text
Applying blog.0005_article_summary... OK
Applying blog.0006_fill_article_summary... OK
```

此时已有的文章 `summary` 被补成了正文的前 50 个字（如编号 8 的文章，摘要是 `Gunicorn 与 Nginx`）。回退 `migrate blog 0005` 与重新 `migrate` 也都实测通过；因为反向是 `noop`，回退后摘要内容仍在，再次向前执行时只会补空白的行。

为了让新字段有用，在后台的 `fieldsets` 里加上 `summary`（第 9 章提到过新字段要手动加进 `fieldsets`），并在列表卡片模板里显示：

```jinja
{% if article.summary %}<p>{{ article.summary }}</p>{% endif %}
```

> [!tip] 技巧
> 数据量大时，在 `RunPython` 里逐条 `save()` 很慢。可以用 `update()`、`bulk_update()`（见 11.5.3）批量处理。

## 11.5 查询性能

### 11.5.1 先测量，再优化

优化的第一步是**知道有多少条 SQL、哪些慢**，而不是凭感觉。第 5 章用的 `CaptureQueriesContext` 是最直接的工具，第 6 章已经用它找到了 N+1 问题：

```python
from django.db import connection
from django.test.utils import CaptureQueriesContext

with CaptureQueriesContext(connection) as ctx:
    response = client.get("/")
print(len(ctx))
for q in ctx:
    print(q["sql"])
```

排查顺序：

1. 一个页面的 SQL 条数是否随数据量增长（N+1，用 `select_related`/`prefetch_related`）；
2. 有没有不必要的重复查询；
3. 单条查询慢不慢（`explain()`，建索引）；
4. 是不是取了不需要的数据（`defer`/`only`/`values`）。

> [!note] 补充
> 社区里有一个很流行的第三方工具 `django-debug-toolbar`，在页面上直接显示每个请求的 SQL 条数和耗时。不过它是额外依赖，本册只用 Django 自带的手段。

### 11.5.2 defer 与 only：只取需要的字段

文章的正文 `content` 可能很长。列表页不显示正文，却把它从数据库取回来，白白浪费。用 `defer()` 排除，或者用 `only()` 只取指定的：

```python
Article.objects.published().defer("content")
Article.objects.published().only("title", "created_at")
```

实测，`defer("content")` 生成的 SQL 里没有 `content` 这一列；`only("title", "created_at")` 的 SQL 只取 `id`、`title`、`created_at`（主键总会被取）。

但这是一把双刃剑：**之后访问被推迟的字段，Django 会为每个对象再发一条查询**，这就制造了新的 N+1：

```python
objs = list(Article.objects.published().defer("content"))
for o in objs:
    o.content            # 每访问一次就多一条 SQL
# 实测：6 个对象，访问 content 多了 6 条查询
```

所以用 `defer` 前要确认**模板和后续代码确实不会用到那个字段**。把它用到文章列表（`blog/views.py`）：

```python
def get_queryset(self):
    return (
        Article.objects.published()
        .select_related("category", "author")
        .prefetch_related("tags")
        .defer("content")          # 列表页不显示正文，不必从数据库取回
    )
```

分类页、标签页、搜索页都继承自它，一起生效。实测各页面的 SQL 条数没有增加，并且没有任何查询带 `content` 列（条数里包含第 8 章侧边栏的 2 条；后面章节加了 Session、缓存等功能之后，条数会跟着变）：

```text
/                 200  5 条（含侧边栏 2 条）
/?page=2          200  5 条
/categories/1/    200  6 条
/tags/3/          200  6 条
/search/?q=django 200  5 条
```

详情页要显示正文，所以不用 `defer`。

### 11.5.3 批量操作

循环里逐条 `save()`，每条都是一次数据库往返。能批量就批量：

| 需求 | 方法 | 说明 |
|---|---|---|
| 一次插入多条 | `bulk_create(objs)` | 第 5 章讲过 |
| 一次更新多条为**不同的值** | `bulk_update(objs, fields)` | 见下 |
| 一次更新多条为**同一个值** | `queryset.update(...)` | 一条 UPDATE |
| 一次取多个主键对应的对象 | `in_bulk([1, 3])` | 返回 `{pk: 对象}` |

```python
arts = list(Article.objects.filter(pk__in=[1, 2]))
for a in arts:
    a.views += 1
Article.objects.bulk_update(arts, ["views"])
```

`bulk_update` 只发一条 `UPDATE`，用 `CASE WHEN` 给不同的行设不同的值（实测的 SQL，SQLite）：

```sql
UPDATE "blog_article" SET "views" = CASE WHEN ("blog_article"."id" = 2) THEN 81 WHEN ("blog_article"."id" = 1) THEN 122 ELSE NULL END WHERE "blog_article"."id" IN (2, 1)
```

> [!warning] 注意
> `bulk_create`、`bulk_update`、`QuerySet.update()` 都**不会调用模型的 `save()`**，所以不会触发 `auto_now` 更新，也不会发出保存信号（第 14 章会讲信号）。

### 11.5.4 大量数据：iterator

默认情况下，遍历 QuerySet 会把所有结果缓存在内存里，处理几十万行时可能占用过多内存。`iterator()` 分批读取，不缓存结果：

```python
for a in Article.objects.iterator(chunk_size=2000):
    ...
```

适合只遍历一次的场景（如导出、批处理）。它不会把结果存进 QuerySet 的缓存，所以再遍历一次，就会重新查询数据库（这是文档里的说法，本册没有单独实测）。

### 11.5.5 其他小习惯

- 只要个数用 `count()`，判断有无用 `exists()`，不要为此取回全部对象。
- 在循环里，不要反复构造同一个 QuerySet，提前取到变量里。
- 需要的只是几个字段时，`values()`/`values_list()` 比取完整对象更轻，第 5 章讲过。
- 对频繁访问、很少变化的数据，缓存比任何查询优化都有效，第 14 章讲。

## 本章小结

- Django 默认**自动提交**，每条写操作各自提交。多个写操作要保持一致，用 `transaction.atomic()`（`with` 或装饰器）：正常结束提交，异常回滚。
- **`try/except` 写在 `atomic` 外面**。在 `atomic` 内部捕获数据库错误却不处理，会得到 `TransactionManagementError`；需要局部恢复时，用内层 `atomic`（保存点）。
- `ATOMIC_REQUESTS` 让每个请求一个事务，方便但有代价，一般只在需要的地方手动 `atomic`，范围越小越好。
- `transaction.on_commit(函数)`：事务提交后才执行（发邮件、通知），回滚则不执行。
- `select_for_update()` 在事务内给行加锁，SQLite 上被忽略，要在 MySQL 上验证。
- 原生 SQL：`Model.objects.raw()`（映射成对象，必须含主键）、`connection.cursor()`。**一律用 `%s` 占位符参数化，不拼接字符串。**
- 索引：外键自动建索引；`db_index`、`Meta.indexes` 建组合索引。用 `explain()` 看执行计划：`SCAN` 是全表扫描，`SEARCH ... USING INDEX` 是走索引。索引不是越多越好。
- 约束（`CheckConstraint`、`UniqueConstraint`）是数据库层面的最后保障；`CheckConstraint` 的参数叫 `condition`（旧名 `check` 在 5.2 里已弃用）；据 MySQL 官方说明，8.0.16 起才真正执行 `CHECK`。
- 数据迁移：`makemigrations --empty` 生成空迁移，用 `RunPython(正向, 反向)` 写数据逻辑；**用 `apps.get_model` 取模型，不 import**；反向用 `RunPython.noop` 表示不处理。
- 性能：先测量（`CaptureQueriesContext`、`explain()`），再优化。`defer`/`only` 减少取回的字段，但访问被推迟的字段会引发额外查询；批量操作用 `bulk_create`、`bulk_update`、`update()`、`in_bulk`；大量数据遍历用 `iterator()`。
- 批量方法不调用 `save()`，不会更新 `auto_now` 字段，也不触发保存信号。

**博客项目的当前状态**：迁移到 `0007_index_and_constraint`；`Article` 增加了 `summary` 摘要字段（已用迁移回填、已加进后台和列表卡片）和 `(status, -created_at)` 组合索引；`Comment` 昵称不能为空的数据库约束；列表页不取正文。到这里，第一、二部分（入门、模型与数据库）全部完成，博客已经具备：文章、分类、标签、评论的数据模型，后台管理，分页列表、详情、搜索、评论提交，MySQL 可切换。

## 练习题

1. 下面的代码为什么不能达到"创建订单失败时撤销库存扣减"的目的？应该怎么改？
   ```python
   try:
       Stock.objects.filter(pk=1).update(count=F("count") - 1)
       Order.objects.create(...)          # 这里可能抛异常
   except Exception:
       print("失败")
   ```
2. 在 `atomic` 块里，先 `try: create(...) except IntegrityError: pass`，再执行一次查询，会发生什么？怎么修复？
3. 发送"新评论邮件通知"应该放在 `atomic` 块里直接调用，还是用 `on_commit`？为什么？
4. 下面的写法有什么问题？
   ```python
   Article.objects.raw(f"SELECT * FROM blog_article WHERE title = '{q}'")
   ```
5. 手写数据迁移里，为什么要用 `apps.get_model()`，而不是 `from blog.models import Article`？
6. 为什么 `Article.objects.defer("content")` 之后，在循环里访问 `o.content` 会变慢？

<details><summary>参考答案</summary>

1. 默认自动提交：`update` 执行完就已经提交了，之后 `Order.objects.create` 出错，库存扣减不会撤销。应该把两步放进同一个事务：

   ```python
   try:
       with transaction.atomic():
           Stock.objects.filter(pk=1).update(count=F("count") - 1)
           Order.objects.create(...)
   except Exception:
       print("失败，已整体回滚")
   ```

2. 抛 `TransactionManagementError: An error occurred in the current transaction...`。`IntegrityError` 发生后事务已被标记为出错，必须回滚后才能继续。修复：把可能失败的那一步放进内层 `with transaction.atomic():`，让 `try/except` 包在内层 `atomic` 的外面，这样只回滚到保存点，外层事务可以继续。

3. 用 `on_commit`。如果直接在 `atomic` 里发送，随后事务因为别的错误回滚，邮件已经发出去了，而评论并没有保存。`on_commit` 保证事务提交成功之后才发。

4. 用 f-string 把变量 `q` 直接拼进 SQL，存在 SQL 注入风险：`q` 若是 `' OR '1'='1`，条件就恒为真。应该用参数化：`Article.objects.raw("SELECT * FROM blog_article WHERE title = %s", [q])`。

5. 迁移要能在任意历史时刻重放，那时的模型字段和现在的 `models.py` 可能不同（比如后来的迁移又加了、删了字段）。直接 import 的是当前代码里的最新模型，可能和迁移执行到这一步时的表结构不一致，导致查询出错。`apps.get_model` 返回的是迁移执行到这一步时的模型状态，与当时的表结构一致。

6. `defer` 的字段没有被取回。每个对象第一次访问该字段时，Django 才会为这个对象单独发一条查询。循环 N 个对象就产生 N 条额外查询，变成了 N+1 问题。所以只对确定不会用到的字段使用 `defer`。

</details>
