---
title: "Python Django 篇 · 第 7 章：Admin 后台管理"
slug: django-07
published: 2026-12-02
updated: 2026-12-03
description: "启用 Django 自带的后台，创建管理员，注册模型；定制列表页（显示列、筛选、搜索、日期导航）、编辑页（分组、只读、多对多选择）、内联编辑评论、批量操作，以及保存时的钩子函数。用不到一百行配置，得到一套能管理整个博客内容的后台。"
tags: ["Python Django 篇"]
category: Web框架
draft: false
lang: zh_CN
---

上一章：[Python Django 篇第 6 章：模型关系与关联查询](/posts/django-06/) · [课程目录](/posts/python-course/) · 下一章：[Python Django 篇第 8 章：视图进阶：分页、类视图与错误页](/posts/django-08/)

---

> 本章内容：启用 Django 自带的后台，创建管理员，注册模型；定制列表页（显示列、筛选、搜索、日期导航）、编辑页（分组、只读、多对多选择）、内联编辑评论、批量操作，以及保存时的钩子函数。用不到一百行配置，得到一套能管理整个博客内容的后台。

## 7.1 Admin 是什么

几乎每个网站都需要一个"后台"，供管理员在里面增删改查数据。这类界面的结构非常相似，所以 Django 的做法是**根据模型自动生成**它，这就是 `django.contrib.admin`。

它已经在第 1 章的项目里启用了：

- `INSTALLED_APPS` 里有 `'django.contrib.admin'`；
- `config/urls.py` 里有 `path("admin/", admin.site.urls)`。

Admin 依赖 `auth`（登录和权限）、`sessions`（保持登录状态）、`messages`（操作提示），它们也都在默认的 `INSTALLED_APPS` 和 `MIDDLEWARE` 里，第 1 章执行的 `migrate` 已经为它们建好了表。

> [!warning] 注意
> Admin 是给**网站内部人员**用的管理工具，不是给普通用户用的前台。面向访客的页面（博客的列表、详情），仍然要自己写视图和模板。

## 7.2 创建管理员并登录

### 7.2.1 createsuperuser

```text
uv run python manage.py createsuperuser
```

命令会依次询问用户名、邮箱和密码（输入密码时，终端不会显示字符）：

```text
Username (leave blank to use 'xxx'): admin
Email address: admin@example.com
Password:
Password (again):
Superuser created successfully.
```

密码如果太简单、太像用户名，或者是纯数字，Django 会按第 12 章讲的密码校验规则给出警告。这一步本册没有实测交互式的流程，具体提示以你看到的为准；本地学习可以用简单的密码，真实的网站不要。

在脚本或自动化环境里没有人可以输入，可以用非交互的写法，密码通过环境变量传入：

```text
DJANGO_SUPERUSER_PASSWORD=admin-pass-123 uv run python manage.py createsuperuser --noinput --username admin --email admin@example.com
```

（这是 Linux 和 macOS 的写法；Windows PowerShell 要先设置 `$env:DJANGO_SUPERUSER_PASSWORD = "..."`。）

### 7.2.2 登录

启动服务器，访问 `http://127.0.0.1:8000/admin/`。没登录时，会被重定向到登录页（实测：302，地址为 `/admin/login/?next=/admin/`），输入刚才的用户名和密码，就能进入后台。

页面是中文的，这得益于第 1 章设置的 `LANGUAGE_CODE = 'zh-hans'`。

> [!note] 补充
> 能登录后台的条件是账号的 `is_staff` 为 `True`，超级用户（`is_superuser`）还额外拥有所有权限。普通用户（如 6.4 节创建的 `alice`），`is_staff` 是 `False`，访问 `/admin/` 同样会被送回登录页，进不去。用户、权限、分组的详细机制放在第 12 章讲。

此时后台首页只有"认证和授权"下的"用户"和"用户组"，看不到博客的模型，因为还没有注册。

## 7.3 注册模型

最简单的注册方式，是在 `blog/admin.py` 里这样写：

```python
from django.contrib import admin

from .models import Article

admin.site.register(Article)
```

刷新后台，首页多了"Blog"一栏，下面有"文章"，可以增删改查。`Meta.verbose_name` 在这里起了作用：栏目显示的是"文章"，而不是 `Article`；`__str__` 让列表里的每一行显示标题。这两处都是第 4 章写的。

更常用的写法是：自定义一个 `ModelAdmin` 子类，用装饰器 `@admin.register` 注册，所有的配置都写在这个类里：

```python
@admin.register(Article)
class ArticleAdmin(admin.ModelAdmin):
    ...     # 本章后面的所有定制都写在这里
```

## 7.4 定制列表页

默认的列表页，每行只显示 `__str__` 的内容。给 `ArticleAdmin` 加上一些配置项，让它更好用：

```python
@admin.register(Article)
class ArticleAdmin(admin.ModelAdmin):
    list_display = ("title", "author", "category", "status", "views", "created_at")
    list_display_links = ("title",)
    list_editable = ("status",)
    list_filter = ("status", "category", "created_at")
    search_fields = ("title", "content")
    date_hierarchy = "created_at"
    list_select_related = ("author", "category")
    list_per_page = 20
```

| 配置项 | 作用 |
|---|---|
| `list_display` | 列表里显示哪些列。可以是字段名，也可以是方法名（7.4.1） |
| `list_display_links` | 哪些列可以点进编辑页，默认是第一列 |
| `list_editable` | 哪些列可以**直接在列表页修改**（必须在 `list_display` 里，且不能是链接列，否则 `manage.py check` 会报 `admin.E122`、`admin.E124`） |
| `list_filter` | 右侧的筛选栏 |
| `search_fields` | 页面上方的搜索框，在这些字段中做 `icontains` 匹配 |
| `date_hierarchy` | 列表上方按年、月、日逐级导航 |
| `list_select_related` | 列表查询时对这些外键使用 `select_related` |
| `list_per_page` | 每页多少条，默认 100 |

`list_select_related` 对应的是第 6 章讲的 N+1 问题：列表里显示了 `author`、`category`，不加这一项的话，每一行都要多发查询。

用测试客户端模拟登录，访问文章列表，实测结果如下：

```text
/admin/blog/article/                       8 行（全部文章）
/admin/blog/article/?q=django              2 行（标题或正文含 django）
/admin/blog/article/?status__exact=draft   2 行（草稿）
/admin/blog/article/?category__id__exact=2 1 行（"数据库"分类）
/admin/blog/article/?o=-4                  8 行（按第 4 列倒序，此时没有改变总行数）
```

筛选、搜索、排序都是通过网址上的查询参数实现的，可以组合使用；点击列标题，还能切换排序。

### 7.4.1 在列表里显示"计算出来的列"

`list_display` 里的名字也可以是 `ModelAdmin` 上的方法。例如，想在分类列表里显示"每个分类下有多少篇文章"：

```python
from django.db.models import Count

@admin.register(Category)
class CategoryAdmin(admin.ModelAdmin):
    list_display = ("name", "article_count")
    search_fields = ("name",)

    def get_queryset(self, request):
        return super().get_queryset(request).annotate(_n=Count("articles"))

    @admin.display(description="文章数", ordering="_n")
    def article_count(self, obj):
        return obj._n
```

要点有三个：

- `get_queryset` 在后台查询时，给每个分类加上 `_n`（文章数），一次查询统计出所有分类的数量，避免每一行再单独查一次（又是 N+1 的思路）。
- `@admin.display(description=..., ordering=...)` 给这一列设置列标题，并让它可以点击排序。
- 方法的第二个参数 `obj` 是当前这一行对应的模型对象。

实测，分类列表里显示的文章数是 `1` 和 `6`，与 6.6.3 的统计一致。

### 7.4.2 日期导航与排序

`date_hierarchy = "created_at"` 会在列表顶部生成"2026 年 → 12 月 → 2 日"这样的导航条。排序默认沿用 `Meta.ordering`；想让后台使用不同的排序，在 `ModelAdmin` 里写 `ordering = ("-views",)` 即可（实测，设置后查询集按阅读数从高到低排列）。

## 7.5 定制编辑页

编辑页默认把所有字段按模型里定义的顺序，排成一列。下面的配置可以让它更清晰：

```python
class ArticleAdmin(admin.ModelAdmin):
    ...
    autocomplete_fields = ("author", "category")
    filter_horizontal = ("tags",)
    readonly_fields = ("views", "created_at", "updated_at")
    fieldsets = (
        ("内容", {"fields": ("title", "content")}),
        ("归属", {"fields": ("author", "category", "tags")}),
        ("发布", {"fields": ("status", "views", "created_at", "updated_at")}),
    )
```

| 配置项 | 作用 |
|---|---|
| `fieldsets` | 把字段分组显示，每组有标题。不想分组的话，可以用 `fields = (...)` 只指定字段和顺序 |
| `readonly_fields` | 只读字段，页面上只显示值，不能修改。**`auto_now_add`、`auto_now` 的字段本来就不可编辑，想让它们显示出来，必须放进这里** |
| `filter_horizontal` | 多对多字段改用"左右两栏穿梭选择"的控件，比默认的多选框好用（`filter_vertical` 是上下排列） |
| `autocomplete_fields` | 外键字段改用带搜索的下拉框，选项很多时，不用翻很长的列表 |

> [!warning] 注意
> `autocomplete_fields` 有一个前提：**被关联模型的 `ModelAdmin` 必须设置了 `search_fields`**。这里 `author` 对应的 `User`，自带的后台已经配置了搜索（实测 `search_fields` 是 `username`、`first_name`、`last_name`、`email`）；`category` 对应的 `CategoryAdmin`，我们写了 `search_fields = ("name",)`。缺了这一项，`manage.py check` 会报错：`admin.E040: CategoryAdmin must define "search_fields", because it's referenced by ArticleAdmin.autocomplete_fields.`（类名以你的代码为准）。

后台保存时会对字段做校验，规则就是模型里字段定义的那些。第 4 章说过"后台会自动校验"，实测提交一个 201 个字符的标题，得到的提示是：

```text
确保该变量包含不超过 200 字符 (目前字符数 201)。
```

必填项留空，则提示"这个字段是必填项。"，页面顶部显示"请更正以下错误。"

## 7.6 内联：在文章页里管理评论

评论属于文章。每次想看某篇文章的评论，都要先去评论列表里筛选，很不方便。**内联**（Inline）可以让"多"的一方，直接嵌在"一"的编辑页里：

```python
from .models import Comment

class CommentInline(admin.TabularInline):
    model = Comment
    extra = 0
    fields = ("nickname", "content", "is_visible", "created_at")
    readonly_fields = ("created_at",)


@admin.register(Article)
class ArticleAdmin(admin.ModelAdmin):
    ...
    inlines = [CommentInline]
```

- `TabularInline` 是表格式的排版，一行一条评论；`StackedInline` 是每条评论各占一块区域。
- `extra = 0` 表示不额外显示空白行（实测 `extra` 默认是 3，也就是默认多出 3 行空白表单）。

打开某篇文章的编辑页，下方就会出现这篇文章的所有评论，可以直接修改、删除，或者勾选"是否显示"来隐藏某条评论。

## 7.7 批量操作

在列表页勾选若干行之后，上方有一个"操作"下拉框，默认只有"删除所选的文章"。我们自己写的操作，可以加到这里面：

```python
@admin.register(Article)
class ArticleAdmin(admin.ModelAdmin):
    ...
    actions = ["make_published", "make_draft"]

    @admin.action(description="将所选文章设为已发布")
    def make_published(self, request, queryset):
        n = queryset.update(status=Article.Status.PUBLISHED)
        self.message_user(request, f"已发布 {n} 篇文章")

    @admin.action(description="将所选文章设为草稿")
    def make_draft(self, request, queryset):
        n = queryset.update(status=Article.Status.DRAFT)
        self.message_user(request, f"已改为草稿 {n} 篇文章")
```

- 操作函数接收三个参数：`self`、`request`、`queryset`（用户勾选的那些行）。
- `@admin.action(description=...)` 设置显示在下拉框里的文字。
- `message_user` 用来在页面顶部显示一条提示。

实测，勾选第 7 篇文章（草稿）执行"设为已发布"，页面提示"已发布 1 篇文章"，已发布的文章数相应增加。（这里用的是第 5 章学过的 `QuerySet.update()`，它不会刷新 `updated_at`，第 5 章强调过这一点。）

## 7.8 保存时的钩子

有些逻辑需要在保存的时候执行。比如在后台新建文章时，如果没选作者，就默认设成当前登录的人。这要重写 `save_model`：

```python
class ArticleAdmin(admin.ModelAdmin):
    ...
    def save_model(self, request, obj, form, change):
        if not change and obj.author is None:    # change 为 False 表示是新建
            obj.author = request.user
        super().save_model(request, obj, form, change)
```

参数的含义：`obj` 是即将保存的模型对象，`form` 是表单，`change` 表示这是"修改（`True`）"还是"新建（`False`）"。实测，用 `admin` 账号提交一篇没选作者的文章，保存后作者显示为 `admin`。

类似的钩子还有 `delete_model`、`get_queryset`（限定能看到哪些数据）等，需要时查 `ModelAdmin` 的文档。

## 7.9 站点外观

后台页面顶部的标题和浏览器标题栏里的文字都可以修改，写在 `admin.py` 的开头：

```python
admin.site.site_header = "博客管理后台"
admin.site.site_title = "博客后台"
admin.site.index_title = "内容管理"
```

实测，后台首页顶部显示"博客管理后台"，浏览器标题变成了"内容管理 | 博客后台"。

## 7.10 完整的 admin.py

```python
from django.contrib import admin
from django.db.models import Count

from .models import Article, Category, Comment, Tag

admin.site.site_header = "博客管理后台"
admin.site.site_title = "博客后台"
admin.site.index_title = "内容管理"


@admin.register(Category)
class CategoryAdmin(admin.ModelAdmin):
    list_display = ("name", "article_count")
    search_fields = ("name",)

    def get_queryset(self, request):
        return super().get_queryset(request).annotate(_n=Count("articles"))

    @admin.display(description="文章数", ordering="_n")
    def article_count(self, obj):
        return obj._n


@admin.register(Tag)
class TagAdmin(admin.ModelAdmin):
    search_fields = ("name",)


class CommentInline(admin.TabularInline):
    model = Comment
    extra = 0
    fields = ("nickname", "content", "is_visible", "created_at")
    readonly_fields = ("created_at",)


@admin.register(Article)
class ArticleAdmin(admin.ModelAdmin):
    list_display = ("title", "author", "category", "status", "views", "created_at")
    list_display_links = ("title",)
    list_editable = ("status",)
    list_filter = ("status", "category", "created_at")
    search_fields = ("title", "content")
    date_hierarchy = "created_at"
    list_select_related = ("author", "category")
    list_per_page = 20
    autocomplete_fields = ("author", "category")
    filter_horizontal = ("tags",)
    readonly_fields = ("views", "created_at", "updated_at")
    fieldsets = (
        ("内容", {"fields": ("title", "content")}),
        ("归属", {"fields": ("author", "category", "tags")}),
        ("发布", {"fields": ("status", "views", "created_at", "updated_at")}),
    )
    inlines = [CommentInline]
    actions = ["make_published", "make_draft"]

    def save_model(self, request, obj, form, change):
        if not change and obj.author is None:
            obj.author = request.user
        super().save_model(request, obj, form, change)

    @admin.action(description="将所选文章设为已发布")
    def make_published(self, request, queryset):
        n = queryset.update(status=Article.Status.PUBLISHED)
        self.message_user(request, f"已发布 {n} 篇文章")

    @admin.action(description="将所选文章设为草稿")
    def make_draft(self, request, queryset):
        n = queryset.update(status=Article.Status.DRAFT)
        self.message_user(request, f"已改为草稿 {n} 篇文章")


@admin.register(Comment)
class CommentAdmin(admin.ModelAdmin):
    list_display = ("nickname", "short_content", "article", "is_visible", "created_at")
    list_filter = ("is_visible",)
    list_select_related = ("article",)
    search_fields = ("nickname", "content")

    @admin.display(description="内容")
    def short_content(self, obj):
        return obj.content[:20]
```

写完之后，用 `uv run python manage.py check` 检查一下。它能查出一部分配置错误（如拼错字段名、`autocomplete_fields` 缺少 `search_fields`、`list_editable` 配错），但查不出全部（如 7.5 节提到的，把不可编辑的字段直接写进 `fields`），最终还是要在浏览器里把每个页面点一遍。

## 本章小结

- Admin 根据模型自动生成管理界面，项目默认已启用，它依赖 `auth`、`sessions`、`messages`。
- 用 `createsuperuser` 创建管理员；能登录后台的账号需要 `is_staff=True`，普通用户进不去。
- 注册模型：`admin.site.register(模型)`，或者更常用的 `@admin.register(模型)` 加一个 `ModelAdmin` 子类。
- 列表页：`list_display`（显示列）、`list_filter`（筛选）、`search_fields`（搜索）、`date_hierarchy`（日期导航）、`list_editable`（列表内直接改）、`list_select_related`（避免 N+1）。
- 计算列：在 `ModelAdmin` 里写方法，用 `@admin.display(description=..., ordering=...)` 修饰；配合 `get_queryset` 用 `annotate` 一次算好。
- 编辑页：`fieldsets` 分组，`readonly_fields` 显示只读字段（`auto_now` 类字段想显示，必须放在这里），`filter_horizontal` 优化多对多的选择，`autocomplete_fields` 要求对方的 admin 设置了 `search_fields`。
- 内联 `TabularInline`/`StackedInline` 在"一"的页面里直接管理"多"的数据。
- 批量操作：写成方法并用 `@admin.action` 修饰，加进 `actions`；方法接收 `request` 和 `queryset`。
- `save_model(request, obj, form, change)` 是保存时的钩子，`change` 为 `False` 表示新建。
- 后台保存同样会校验字段（超长、必填等）。
- `admin.site.site_header` 等三项用来修改后台的标题文字。

**博客项目的当前状态**：后台已能管理文章、分类、标签、评论；有一个超级用户 `admin`（学习用，密码仅限本地）；文章保存时若没选作者，自动填当前登录者。

## 练习题

1. 为什么在 `list_display` 中显示外键字段时，推荐同时设置 `list_select_related`？
2. `created_at` 设置了 `auto_now_add=True`，想在文章的编辑页里显示它，应该怎么写？为什么直接写进 `fields` 不行？
3. 给 `CommentAdmin` 增加两个批量操作："显示所选评论"和"隐藏所选评论"，写出代码。
4. `autocomplete_fields = ("category",)` 报错，提示缺少 `search_fields`。问题出在哪个类里？怎么改？
5. 普通用户 `alice` 能登录 `/admin/` 吗？要怎么才能让她能进去？

<details><summary>参考答案</summary>

1. 列表里每一行都要显示外键对象（默认调用它的 `__str__`），如果不提前取回，每一行就要额外发一条查询，这就是第 6 章讲的 N+1 问题。`list_select_related` 让列表查询时用 `JOIN` 把外键对象一起取回来。

2. 先把它写进 `readonly_fields = ("created_at",)`，再放进 `fields` 或 `fieldsets`，决定它显示的位置。`auto_now_add=True` 的字段在模型里是 `editable=False`，不会出现在可编辑的表单里。如果直接写进 `fields`，又不声明为只读，`manage.py check` 查不出来，要等打开编辑页时才报错：`FieldError: 'created_at' cannot be specified for Article model form as it is a non-editable field.`，页面是 500。声明为只读字段之后，就能把值显示出来了。

3.
   ```python
   @admin.register(Comment)
   class CommentAdmin(admin.ModelAdmin):
       actions = ["show", "hide"]

       @admin.action(description="显示所选评论")
       def show(self, request, queryset):
           n = queryset.update(is_visible=True)
           self.message_user(request, f"已显示 {n} 条评论")

       @admin.action(description="隐藏所选评论")
       def hide(self, request, queryset):
           n = queryset.update(is_visible=False)
           self.message_user(request, f"已隐藏 {n} 条评论")
   ```

4. 问题出在被关联模型的 `ModelAdmin` 上，也就是 `CategoryAdmin`，它缺少 `search_fields`。给它加上 `search_fields = ("name",)` 即可。

5. 不能。`alice` 的 `is_staff` 是 `False`，访问 `/admin/` 会被送回登录页。把她的 `is_staff` 设为 `True`，才能登录后台；而登录之后能看到什么、能改什么，还要由权限决定（第 12 章）。

</details>
