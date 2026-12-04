---
title: "Python Django 篇 · 第 5 章：QuerySet 查询"
slug: django-05
published: 2026-11-29
updated: 2026-12-03
description: "理解 QuerySet 的惰性与缓存，掌握 `filter`/`exclude`/`get`、排序、切片、`values`，常用的字段查找（`__contains`、`__gt`、`__in` 等），`Q` 与 `F` 表达式，聚合与分组，批量更新和删除，以及给模型加自定义的查询方法。"
tags: ["Python Django 篇"]
category: Web框架
draft: false
lang: zh_CN
---

上一章：[Python Django 篇第 4 章：模型与数据库迁移](/posts/django-04/) · [课程目录](/posts/python-course/) · 下一章：[Python Django 篇第 6 章：模型关系与关联查询](/posts/django-06/)

---

> 本章内容：理解 QuerySet 的惰性与缓存，掌握 `filter`/`exclude`/`get`、排序、切片、`values`，常用的字段查找（`__contains`、`__gt`、`__in` 等），`Q` 与 `F` 表达式，聚合与分组，批量更新和删除，以及给模型加自定义的查询方法。

## 5.1 准备测试数据

查询需要有足够的数据，才看得出各种写法的区别。先在 `shell` 里造 8 篇文章。`created_at` 带有 `auto_now_add=True`，创建时即使传了值也会被忽略（实测传入 8 月的时间，存进去的仍是当天），所以先创建，再用 `update()` 把它改成"若干天前"：

```python
from datetime import timedelta
from django.utils import timezone
from blog.models import Article

Article.objects.all().delete()
now = timezone.now()
rows = [
    # 标题, 正文, 状态, 阅读数, 几天前创建
    ("Django 入门笔记", "安装与项目结构", "published", 120, 30),
    ("学习路由", "path 与 include", "published", 80, 25),
    ("学习模板", "模板继承与过滤器", "published", 200, 20),
    ("模型与迁移", "ORM 基础", "published", 150, 15),
    ("Python 装饰器", "函数与闭包", "published", 60, 10),
    ("MySQL 索引笔记", "B+ 树", "published", 90, 5),
    ("未完成的草稿", "待补充", "draft", 0, 2),
    ("Django 部署清单", "Gunicorn 与 Nginx", "draft", 5, 1),
]
for title, content, status, views, days in rows:
    a = Article.objects.create(title=title, content=content, status=status, views=views)
    Article.objects.filter(pk=a.pk).update(created_at=now - timedelta(days=days))
print(Article.objects.count())
# 输出: 8
```

**本章后面的示例，都基于这批数据。** 文中的编号 1 到 8，依次对应上面列表的顺序，前提是这张表刚建好；如果之前删过数据，编号会接着往后排，对照标题看就行。

为了让输出简洁，后面用一个小函数，只显示编号和标题：

```python
A = Article.objects
def t(qs):
    return list(qs.values_list("id", "title"))
```

## 5.2 QuerySet 的本质

### 5.2.1 惰性：构造时不查询

`filter()`、`all()`、`order_by()` 等方法返回的都是 **QuerySet**。它最关键的特性是**惰性**：它只是描述"要查什么"，**直到真正用到结果，才会去访问数据库**。

用 `CaptureQueriesContext` 数一数执行了几条 SQL：

```python
from django.db import connection
from django.test.utils import CaptureQueriesContext

with CaptureQueriesContext(connection) as ctx:
    qs = A.filter(status="published").order_by("-views")
    print("构造后查询数:", len(ctx))
    list(qs); print("第一次遍历后:", len(ctx))
    list(qs); print("第二次遍历后:", len(ctx))
# 输出:
# 构造后查询数: 0
# 第一次遍历后: 1
# 第二次遍历后: 1
```

从输出能看到三个现象：

1. **构造阶段是 0 条查询。** 链式地写多少个 `filter`、`order_by`，都不会查库，只是在拼装条件。
2. **第一次遍历时，才发出 1 条 SQL。**
3. **第二次遍历仍然是 1 条。** QuerySet 会把查出来的结果**缓存**在自己身上，再次遍历时直接用缓存。

会触发查询的操作有：遍历（`for`）、`list()`、`len()`、`bool()`（如 `if qs:`）、带步长的切片，以及 `repr()`（在 `shell` 里直接显示它时）。这几项都实测过，各发出 1 条查询；而普通的切片（如 `qs[1:5]`）不会查询，返回的还是 QuerySet。

这种设计的好处是：条件可以分步拼接，在视图里按需追加筛选，最后一次性查询。

### 5.2.2 查看生成的 SQL

`str(qs.query)` 可以看到这个 QuerySet 对应的 SQL，调试时很有用：

```python
print(str(A.filter(status="published", views__gt=100).query))
# 输出:
# SELECT "blog_article"."id", "blog_article"."title", ... FROM "blog_article"
# WHERE ("blog_article"."status" = published AND "blog_article"."views" > 100)
# ORDER BY "blog_article"."created_at" DESC
```

（实际输出只有一行，这里为了便于阅读，做了换行和省略。注意 `ORDER BY` 是 `Meta.ordering` 带来的。另外，这个字符串里的参数值没有加引号，它只是用来查看的，并不是真正执行的 SQL，真正执行时，参数是以安全的方式单独传递的。）

### 5.2.3 链式调用

大多数方法返回的是一个新的 QuerySet，所以可以连着写：

```python
A.filter(status="published").exclude(views__lt=50).order_by("-views")[:3]
```

每一步都不会改动原来的 QuerySet，而是返回一个新的。

## 5.3 基本查询方法

### 5.3.1 filter、exclude、get

| 方法 | 作用 | 返回 |
|---|---|---|
| `all()` | 所有记录 | QuerySet |
| `filter(条件)` | 满足条件的记录 | QuerySet |
| `exclude(条件)` | **不满足**条件的记录 | QuerySet |
| `get(条件)` | 唯一一条记录 | 模型对象 |

`filter()` 里写多个条件时，条件之间是 **AND（且）**的关系。`exclude()` 则取反，下面的例子取出所有**不是**已发布的文章：

```python
t(A.exclude(status="published"))
# [(8, 'Django 部署清单'), (7, '未完成的草稿')]
```

`get()` 要求结果**恰好是一条**。第 4 章讲过，找不到会抛 `DoesNotExist`，找到多条则抛 `MultipleObjectsReturned`：

```python
A.get(status="published")
# MultipleObjectsReturned: get() returned more than one Article -- it returned 6!
```

### 5.3.2 排序

```python
t(A.filter(status="published").order_by("-views")[:3])
# [(3, '学习模板'), (4, '模型与迁移'), (1, 'Django 入门笔记')]
```

`order_by("字段")` 是升序，`order_by("-字段")` 是降序，可以传多个字段，如 `order_by("-views", "title")`。显式调用 `order_by()` 会**覆盖** `Meta.ordering`。

### 5.3.3 切片

QuerySet 支持 Python 的切片语法，对应 SQL 里的 `LIMIT` 和 `OFFSET`：

```python
t(A.order_by("views")[2:4])
# [(5, 'Python 装饰器'), (2, '学习路由')]

print(str(A.all()[2:5].query))
# 输出: SELECT ... FROM "blog_article" ORDER BY "blog_article"."created_at" DESC LIMIT 3 OFFSET 2
```

> [!warning] 注意
> **切片之后不能再 `filter`**，否则会抛出 `TypeError: Cannot filter a query once a slice has been taken.`，所以切片要放在链的最后。QuerySet 也**不支持负数下标**，`qs[-1]` 会抛出 `ValueError: Negative indexing is not supported.`；要取最后一条，用 `last()`，或者反向排序后取第一条。

### 5.3.4 取单个与判断

```python
print(A.first(), "|", A.last())
# 输出: Django 部署清单 | Django 入门笔记
print(A.earliest("created_at"), "|", A.latest("created_at"))
# 输出: Django 入门笔记 | Django 部署清单
print(A.filter(title="没有").exists(), A.filter(status="draft").count())
# 输出: False 2
```

- `first()` / `last()`：按当前的排序取第一条、最后一条，没有数据时返回 `None`，不会报错。因为 `Meta.ordering` 是倒序，所以 `first()` 得到的是最新的文章。
- `earliest("字段")` / `latest("字段")`：按指定字段取最早的、最晚的一条。
- `exists()`：判断有没有结果，比 `if qs:` 高效，因为它只查一条，不会把全部数据加载进来。
- `count()`：只统计个数，用的是 `SELECT COUNT(*)`，同样不加载数据。

> [!tip] 技巧
> 只需要个数时，用 `qs.count()`，不要用 `len(qs)`，因为 `len()` 会先把所有数据取回内存再数。反过来，**已经遍历过**的 QuerySet，再调用 `len()` 用的是缓存，没有额外的开销。

### 5.3.5 values 与 values_list

默认情况下，取回来的是完整的模型对象。如果只需要部分字段，可以用：

```python
list(A.values("id", "title")[:2])
# [{'id': 8, 'title': 'Django 部署清单'}, {'id': 7, 'title': '未完成的草稿'}]

list(A.values_list("title", flat=True)[:3])
# ['Django 部署清单', '未完成的草稿', 'MySQL 索引笔记']
```

- `values()`：每行是字典。
- `values_list()`：每行是元组；只取一个字段时加 `flat=True`，得到平铺的列表。

### 5.3.6 去重与排序的陷阱

`distinct()` 用来去重。看起来，这样写就能得到所有不同的状态：

```python
list(A.values_list("status", flat=True).distinct())
# ['draft', 'draft', 'published', 'published', 'published', 'published', 'published', 'published']
```

结果**没有去重**。看一下 SQL：

```text
SELECT DISTINCT "blog_article"."status", "blog_article"."created_at"
FROM "blog_article" ORDER BY "blog_article"."created_at" DESC
```

原因是 `Meta.ordering` 把 `created_at` 带进了 `SELECT`，于是 `DISTINCT` 是对 `(status, created_at)` 这一对值去重，每一行都不相同。**有默认排序时，`distinct()` 和分组都要先清掉排序，或者指定排序**：

```python
list(A.order_by().values_list("status", flat=True).distinct())      # 清掉排序
# ['published', 'draft']
list(A.order_by("status").values_list("status", flat=True).distinct())
# ['draft', 'published']
```

`order_by()` 不带参数，表示"不排序"。

## 5.4 字段查找

条件里的 `字段名__查找方式=值`（中间是双下划线），决定了怎么比较。不写查找方式时，默认是 `exact`（相等）。

| 查找方式 | 含义 | 示例 |
|---|---|---|
| `exact` / `iexact` | 等于 / 忽略大小写等于 | `title__iexact="django"` |
| `contains` / `icontains` | 包含 / 忽略大小写包含 | `title__icontains="django"` |
| `startswith` / `endswith` | 以…开头 / 结尾 | `title__startswith="学习"` |
| `gt` / `gte` / `lt` / `lte` | 大于 / 大于等于 / 小于 / 小于等于 | `views__gte=100` |
| `in` | 在列表中 | `id__in=[1, 3, 5]` |
| `range` | 在区间内（含两端） | `views__range=(60, 100)` |
| `isnull` | 是否为 `NULL` | `content__isnull=True` |
| `year` / `month` / `day` | 日期的年 / 月 / 日 | `created_at__year=2026` |
| `date` | 日期时间中的日期部分 | `created_at__date=某个日期` |

实测：

```python
t(A.filter(title__contains="Django"))      # [(8, 'Django 部署清单'), (1, 'Django 入门笔记')]
t(A.filter(title__startswith="学习"))      # [(3, '学习模板'), (2, '学习路由')]
t(A.filter(title__endswith="笔记"))        # [(6, 'MySQL 索引笔记'), (1, 'Django 入门笔记')]
t(A.filter(views__gte=120, views__lt=200)) # [(4, '模型与迁移'), (1, 'Django 入门笔记')]
t(A.filter(id__in=[1, 3, 5]))              # [(5, 'Python 装饰器'), (3, '学习模板'), (1, 'Django 入门笔记')]
t(A.filter(views__range=(60, 100)))        # [(6, ...), (5, ...), (2, ...)]
```

> [!note] 补充
> 大小写是否敏感，**由数据库决定，Django 不做统一保证**。SQLite 的 `LIKE` 对 ASCII 字母不区分大小写，MySQL 默认的排序规则（如 `utf8mb4_0900_ai_ci`）同样不区分，所以 `contains` 在这两种数据库上实际上都不分大小写；换成 PostgreSQL 则区分。代码里想表达"不分大小写"的意图时，就写 `icontains`，这样在各个数据库上的行为是一致的。

`__year`、`__month` 这类日期查找，会先按 `TIME_ZONE` 转换再比较，这也是第 1 章设置 `USE_TZ = True` 并指定 `Asia/Shanghai` 的作用。表里的 `date` 查找本册没有专门实测，用法见 Django 官方文档。

## 5.5 Q 与 F 表达式

### 5.5.1 Q：或与非

`filter()` 里用逗号分隔的多个条件，只能表示"且"。要表达"或"和"非"，就要用 `Q` 对象，`Q` 之间用 `|`（或）、`&`（且）、`~`（非）组合：

```python
from django.db.models import Q

t(A.filter(Q(status="draft") | Q(views__gt=150)))
# [(8, ...部署清单), (7, ...草稿), (3, '学习模板')]

t(A.filter(~Q(status="published")))
# [(8, ...), (7, ...)]

t(A.filter(Q(title__icontains="django") & ~Q(status="draft")))
# [(1, 'Django 入门笔记')]
```

做搜索功能时，经常要用到 `Q`，比如"标题或正文包含关键字"：

```python
A.published().filter(Q(title__icontains=q) | Q(content__icontains=q))
```

### 5.5.2 F：引用字段本身的值

`F("字段名")` 表示"这一行里这个字段的值"，让数据库去计算，而不是先取到 Python 里再算。它有两个用途。

**用途一：比较同一行的两个字段**

```python
from django.db.models import F

t(A.filter(updated_at__gt=F("created_at")))
```

**用途二：基于原值更新，不会丢失更新**

给文章加阅读数，直觉上的写法是：

```python
article = A.get(pk=1)
article.views += 1       # 先读到 Python 里，加 1
article.save()
```

这在并发访问时有问题：两个请求同时读到 `views=120`，各自加 1 后都写入 121，**少算了一次**。改用 `F`，把加法交给数据库，一条 SQL 就完成"读取、相加、写入"：

```python
from django.db.models import F

A.filter(pk=1).update(views=F("views") + 1)
print(A.get(pk=1).views)
# 输出: 121
```

它生成的 SQL 是 `UPDATE ... SET views = views + 1 WHERE id = 1`，这是一个原子操作。第 8 章统计阅读数时，会用到这种写法。

## 5.6 聚合与分组

### 5.6.1 aggregate：对整个查询集做统计

`aggregate()` 对整个结果集计算统计值，返回一个字典：

```python
from django.db.models import Count, Sum, Avg, Max, Min

A.aggregate(n=Count("id"), total=Sum("views"), avg=Avg("views"), top=Max("views"), low=Min("views"))
# {'n': 8, 'total': 706, 'avg': 88.25, 'top': 200, 'low': 0}
```

### 5.6.2 values + annotate：分组统计

SQL 里的 `GROUP BY`，在 Django 里的写法是：**先用 `values()` 指定按什么分组，再用 `annotate()` 指定算什么**：

```python
list(A.values("status").annotate(n=Count("id"), v=Sum("views")).order_by("status"))
# [{'status': 'draft', 'n': 2, 'v': 5}, {'status': 'published', 'n': 6, 'v': 701}]
```

结果里的每一项是一个分组。注意最后的 `.order_by("status")`：原因和 5.3.6 一样，有默认排序时如果不指定排序，`created_at` 会被带进分组，分组就不起作用了。

`aggregate()` 与 `annotate()` 的区别：

| | `aggregate` | `annotate` |
|---|---|---|
| 作用范围 | 整个查询集 | 每个对象（或每个分组）一行 |
| 返回 | 字典 | QuerySet |

第 6 章还会用 `annotate` 统计"每个分类下有几篇文章"。

## 5.7 批量更新与创建

### 5.7.1 update 与 delete

QuerySet 的 `update()` 和 `delete()` 可以一次修改或删除多条记录，直接在数据库里执行：

```python
A.filter(status="draft").update(status="published")   # 返回受影响的行数: 2
A.filter(title__in=["未完成的草稿", "Django 部署清单"]).update(status="draft")   # 改回去
```

`delete()` 返回 `(删除总数, {模型: 数量})`：

```python
A.filter(title__startswith="批量").delete()
# (3, {'blog.Article': 3})
```

> [!warning] 注意
> `QuerySet.update()` **不会调用模型的 `save()`，所以不会触发 `auto_now`**。用 `update()` 改了文章，`updated_at` 不会自动更新；需要同步时，要手动加上，比如 `update(status="draft", updated_at=timezone.now())`。5.1 节正是利用这一点，才改动了 `created_at`。
>
> 另外，`A.all().delete()` 会清空整张表，而且没有任何确认步骤，执行前要看清楚前面的筛选条件。

### 5.7.2 bulk_create

一次插入多条记录，只发一条 SQL，比循环调用 `create()` 快得多：

```python
objs = [Article(title=f"批量{i}", content="x") for i in range(3)]
A.bulk_create(objs)
print(A.count())
# 输出: 11
```

`bulk_create` 不会调用每个对象的 `save()`，也不会发出保存相关的信号（第 14 章会实测这一点）。

### 5.7.3 get_or_create 与 update_or_create

"有就取，没有就建"：

```python
obj, created = A.get_or_create(title="批量0", defaults={"content": "新"})
print(created, obj.content)
# 输出: False x          ← 已存在，返回原来的，defaults 不生效

obj, created = A.get_or_create(title="新标题", defaults={"content": "新"})
print(created)
# 输出: True             ← 不存在，创建
```

- 返回一个元组 `(对象, 是否新建)`。
- 查找条件用关键字参数传入，`defaults` 里放的是**只在创建时**才使用的额外的值。

"有就更新，没有就建"用 `update_or_create`：

```python
obj, created = A.update_or_create(title="新标题", defaults={"content": "更新了"})
print(created, A.get(title="新标题").content)
# 输出: False 更新了
```

## 5.8 自定义查询方法

视图里会反复写 `filter(status="published")`，状态值一改，就要改很多处。可以把它封装成一个方法，放进模型里。

先在 `blog/models.py` 里增加一个自定义的 QuerySet：

```python
class ArticleQuerySet(models.QuerySet):
    def published(self):
        return self.filter(status="published")


class Article(models.Model):
    ...
    objects = ArticleQuerySet.as_manager()     # 用它替换默认的管理器

    class Meta:
        ...
```

`as_manager()` 让 `Article.objects` 也能直接调用这个方法，并且可以和别的条件继续链式调用：

```python
t(A.published().order_by("-views")[:2])
# [(3, '学习模板'), (4, '模型与迁移')]
```

这只改了 Python 层面的东西，不涉及表结构，所以不需要迁移，`makemigrations --check` 的结果是 `No changes detected`。

视图也相应地改写（`blog/views.py`）：

```python
def index(request):
    articles = Article.objects.published()
    ...

def search(request):
    q = request.GET.get("q", "")
    hits = Article.objects.published().filter(title__icontains=q) if q else []
    ...
```

## 本章小结

- **QuerySet 是惰性的**：构造和链式调用不查库，遍历、`list()`、`len()`、`bool()` 时才查，结果缓存在对象上。
- `str(qs.query)` 查看 SQL；`CaptureQueriesContext` 统计查询次数。
- `filter` 条件是**且**，`exclude` 取反，`get` 要求恰好一条。
- `order_by("-字段")` 表示倒序；切片对应 `LIMIT/OFFSET`，**切片后不能再过滤**，也不支持负下标。
- 只要个数用 `count()`，判断有无用 `exists()`；`first()` 没有数据时返回 `None`。
- `values()` 返回字典，`values_list()` 返回元组（`flat=True` 平铺）。
- 有 `Meta.ordering` 时，`distinct()` 和分组要用 `order_by()` 清掉或指定排序，否则排序字段会混进去。
- 查找方式：`contains`、`startswith`、`gt/gte/lt/lte`、`in`、`range`、`isnull`、`year/month` 等，写法 `字段__方式=值`。
- `Q` 表达"或、非"（`|`、`~`），`F` 引用字段值；`update(views=F("views") + 1)` 是原子的，不会丢更新。
- 统计：`aggregate()` 对整体，`values(...).annotate(...)` 分组。
- `update()` 和 `delete()` 批量执行；**`update()` 不会刷新 `auto_now` 字段**。
- `bulk_create` 批量插入；`get_or_create`、`update_or_create` 返回 `(对象, 是否新建)`。
- 把常用条件封装成自定义 QuerySet 方法（`published()`），再用 `as_manager()` 让 `objects` 也能直接调用它，不需要迁移。

**博客项目的当前状态**：`Article` 有了 `published()` 查询方法，视图使用它；数据库里有 8 篇测试文章（6 篇已发布，2 篇草稿）。

## 练习题

1. 写出查询：已发布的、阅读数大于 100 或标题包含 "MySQL" 的文章，按阅读数倒序。
2. 下面代码有什么隐患？怎么改？
   ```python
   a = Article.objects.get(pk=1)
   a.views = a.views + 1
   a.save()
   ```
3. 说出 `Article.objects.filter(status="published").count()` 与 `len(Article.objects.filter(status="published"))` 的区别，什么情况下后者更合适？
4. 为什么 `A.filter(title__contains="x")[:5].filter(status="draft")` 会报错？怎么调整？
5. 统计每种状态下文章的数量和平均阅读数，写出查询。

<details><summary>参考答案</summary>

1.
   ```python
   from django.db.models import Q
   A.published().filter(Q(views__gt=100) | Q(title__icontains="MySQL")).order_by("-views")
   ```

2. 并发时会丢失更新：两个请求都读到旧的阅读数，各加 1 后写回同一个值。应当让数据库做加法：`Article.objects.filter(pk=1).update(views=F("views") + 1)`。

3. `count()` 发出的是 `SELECT COUNT(*)`，不加载任何数据，只要个数时更高效。`len()` 要先把全部数据取回内存再数。但如果这个 QuerySet 稍后还要遍历（比如要渲染列表），或者已经遍历过，`len()` 用的是缓存，不会多一次查询，这时用 `len()` 更合适。

4. 切片之后不能再追加过滤条件。要把过滤放在切片之前，切片放在最后：`A.filter(title__contains="x", status="draft")[:5]`。

5.
   ```python
   from django.db.models import Count, Avg
   A.values("status").annotate(n=Count("id"), avg=Avg("views")).order_by("status")
   ```

   必须带 `order_by("status")`，否则 `Meta.ordering` 的 `created_at` 会混入分组。

</details>
