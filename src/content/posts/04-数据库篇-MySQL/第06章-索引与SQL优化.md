---
title: "数据库 MySQL 篇 · 第 6 章：索引与SQL优化"
slug: python-mysql-06
published: 2026-10-17
updated: 2026-12-02
description: "先弄懂索引为什么能大幅提升查询速度——它本质是一棵以 B+Tree 组织起来的有序数据结构；再掌握索引的创建与管理语法、InnoDB 里聚集索引与二级索引的分工、回表与覆盖索引的含义；接着学会用执行频次、慢查询日志、profile、`explain` 这套工具定位慢 SQL；最后落地到最左前缀等索引使用规则，以及 insert、order by、limit、count、update 的实战优化。"
tags: ["数据库 MySQL 篇"]
category: 数据库
draft: false
lang: zh_CN
---

上一章：[数据库 MySQL 篇第 5 章：用户权限、事务与体系结构](/posts/python-mysql-05/) · [课程目录](/posts/python-course/) · 下一章：[数据库 MySQL 篇第 7 章：视图、存储过程与触发器](/posts/python-mysql-07/)

---

> 本章内容：先弄懂索引为什么能大幅提升查询速度——它本质是一棵以 B+Tree 组织起来的有序数据结构；再掌握索引的创建与管理语法、InnoDB 里聚集索引与二级索引的分工、回表与覆盖索引的含义；接着学会用执行频次、慢查询日志、profile、`explain` 这套工具定位慢 SQL；最后落地到最左前缀等索引使用规则，以及 insert、order by、limit、count、update 的实战优化。

## 6.1 索引基础

### 6.1.1 索引是什么

**索引（Index）是一种有序的数据结构，作用是帮助 MySQL 高效获取数据。**

数据库里除了要保存表结构和表数据，MySQL 还要额外维护索引这种数据结构，并通过它**指向原始数据**，从而在这种结构上做高效的查找算法（例如二分查找）。用合适的结构组织起来后，查询效率能提升很多倍。

没有索引时会怎样？假设要查询薪资为 15000 的员工：

- MySQL 只能从第一行开始，逐行比较 `salary` 是否等于 15000；
- 即使中途找到了一条，也必须继续往下找（后面可能还有薪资 15000 的人），所以必须把整张表查完。

这叫**全表扫描**，效率极低。

有索引时（先以最简单的二叉树为例）：为 `salary` 维护一个索引结构，每插入一行就维护一个树节点，**节点指向这一行数据的地址**——注意指向的不是 18000 这个值本身，而是那行记录。依次插入 18000、14000、16000、21000、22000、25000、15000 后，会形成这样的结构：

```text
            18000            ← 根节点
           /     \
       14000     21000
           \         \
          16000     22000
          /             \
       15000           25000
```

查找 15000 的过程：15000 < 18000 走左边 → 15000 > 14000 走右边 → 15000 < 16000 走左边 → 找到 15000，再顺着它指向的地址取出整行数据。一共比较 4 次，每次都能排除掉一部分数据。

这里的二叉树只是为了帮助理解，并不是 MySQL 真实的索引结构，真实结构效率还要高得多，但原理一样。

索引的代价也要记住：

| 优势 | 劣势 |
|---|---|
| 大幅提高查询效率 | 降低增删改的速度：增删改数据时，索引结构中对应的节点也要同步增删改 |
| | 索引本身也要占用磁盘空间 |

不过实际业务中**大部分操作还是查询**（业务系统通常是查询多、增删改少），所以索引非常值得。

```sql
-- 无索引：WHERE salary = 15000 需要全表扫描
-- 为 salary 建立索引后，可以沿着索引结构快速定位
CREATE INDEX idx_emp_salary ON emp(salary);
SELECT * FROM emp WHERE salary = 15000;
```

### 6.1.2 索引的数据结构类型

**索引是在存储引擎层实现的**，所以不同存储引擎的索引结构可能不同。常见的有四种：

| 索引结构 | 说明 |
|---|---|
| B+Tree 索引 | 最常见，大部分存储引擎都支持，InnoDB 默认使用 |
| Hash 索引 | 性能极高（比 B+Tree 还高），但不支持范围查询 |
| Full-text（全文索引） | 把大段文本拆分成单词或词组，记录它们的位置和频率等信息，实现文本检索 |
| R-Tree（空间索引） | 主要用于存储地理空间相关数据 |

后两种用得少，了解即可。常见存储引擎对索引的支持情况：

| 索引 | InnoDB | MyISAM | Memory |
|---|---|---|---|
| B+Tree | 支持 | 支持 | 支持 |
| Hash | 不支持 | 不支持 | 支持 |
| R-Tree | 不支持 | 支持 | 不支持 |
| Full-text | 5.6 版本后支持 | 支持 | 不支持 |

要理解 B+Tree，需要按数据结构演进的顺序走一遍：二叉搜索树 → 红黑树 → B-Tree → B+Tree。

### 6.1.3 从二叉搜索树到红黑树

**二叉搜索树（Binary Search Tree）**：每个节点最多两个孩子，**左孩子一定比父节点小，右孩子一定比父节点大**。在 6.1.1 的树里查 22000，比根节点大走右边，比 21000 大继续走右边，3 次就找到了。

**二叉搜索树的缺点**：如果插入数据时是**有顺序**的，比如从小到大依次插入 8000、12000、13000、14000……22000，每个节点就只有一个向下的分支，树退化成一条**单向链表**。这时查找 22000 就要把整条链表遍历一遍，查询效率大幅降低。

```python
# 用 Python 演示：顺序插入导致二叉搜索树退化成链表，树高 = 节点数
class Node:
    def __init__(self, key):
        self.key, self.left, self.right = key, None, None

def insert(root, key):
    if root is None:
        return Node(key)
    if key < root.key:                 # 比父节点小放左边
        root.left = insert(root.left, key)
    else:                              # 比父节点大放右边
        root.right = insert(root.right, key)
    return root

def height(root):
    return 0 if root is None else 1 + max(height(root.left), height(root.right))

root = None
for k in range(1, 101):                # 顺序插入 1~100
    root = insert(root, k)
print(height(root))                    # 输出: 100
```

**红黑树（Red-Black Tree）**：为了解决链表退化问题引入，它是一种**自平衡的二叉树**。按顺序插入 80、120、130（用可视化网站演示时数据缩小了 100 倍）：插入 130 时本应一直往右走，但红黑树会做一次**自平衡**操作，防止出现单向链表。顺序插入完所有数据后，查找 220 只需 5 次比较，解决了链表问题。

> [!note] 补充
> 演示用的可视化网站是旧金山大学的 Data Structure Visualizations（搜索 "Data Structure Visualizations" 即可），里面有 Binary Search Tree、Red-Black Tree、B-Tree、B+ Tree 等动画，调慢速度逐步观察树的变化很直观。

### 6.1.4 B-Tree：多路平衡查找树

红黑树虽然能自平衡，但**本质还是二叉树**，仍有一个问题：才 11 条数据，红黑树就已经有 5 层，要查 5 次才能定位。数据量很大时层级会非常深，查找依然很慢。

层级过深的根本原因是**每个节点的子节点太少**（二叉树只有 2 个）。如果把每个节点的子节点增加到 20 个、200 个，问题就解决了——这就是 **B-Tree（多路平衡查找树，Balanced Tree）**，"多路"指一个节点下面可以有多个子节点。

以**最大度数（max-degree）为 5** 的 B-Tree（5 阶）为例：每个节点最多 **4 个 key、5 个指针**，每个指针指向一个子节点。指针可以理解为地址——索引存放在磁盘上，所以就是磁盘上的地址。节点内比较规则是：小于第 1 个 key 走第 1 个指针，介于第 1、2 个 key 之间走第 2 个指针，依此类推。

**关键特点：B-Tree 中每个 key 下面都挂着对应的行数据**（非叶子节点和叶子节点都存数据）。

**构建过程**（依次插入 30、45、52、48、16、69、80、71、12、18、25、94、96、91、115、99、110）：

1. 插入 30、45、52、48，节点存满 4 个 key；
2. 插入 16，节点变成 5 个 key、6 个指针，超过 5 阶，发生**裂变：中间元素 45 向上分裂**，根节点 1 个 key、2 个指针，下面分出 2 个子节点；
3. 插入 69、80 后右节点又满 4 个 key，再插入 71（比 69 大、比 80 小），中间元素 **69 向上分裂**，根节点变成 2 个 key、3 个子节点；
4. 插入 12、18，再插入 25，**18 向上分裂**；
5. 插入 94、96，再插入 91，**91 向上分裂**，此时根节点已有 4 个 key；
6. 插入 115、99，再插入 110，**99 向上分裂**，根节点变成 5 个 key，也要分裂，中间元素 **69 继续向上分裂**，树变成 3 层。

```python
# 模拟 5 阶 B-Tree 的插入与分裂（每个节点最多 4 个 key，满 5 个 key 时中间元素向上分裂）
MAX_KEYS = 4

class Node:
    def __init__(self, keys=None, children=None):
        self.keys = keys or []          # 节点里的 key（实际 B-Tree 中每个 key 下还挂着行数据）
        self.children = children or []  # 子节点指针，数量 = key 数 + 1（叶子节点为空）

def insert(node, key):
    """把 key 插入以 node 为根的子树；若节点溢出，返回 (中间key, 左节点, 右节点)"""
    if not node.children:                       # 叶子节点：直接按顺序放入
        node.keys.append(key)
        node.keys.sort()
    else:                                       # 非叶子节点：找到该走的指针
        i = sum(k < key for k in node.keys)
        split = insert(node.children[i], key)
        if split:                               # 子节点分裂，中间元素上移到当前节点
            mid, left, right = split
            node.keys.insert(i, mid)
            node.children[i:i + 1] = [left, right]
    if len(node.keys) > MAX_KEYS:               # 超过 4 个 key，裂变
        m = len(node.keys) // 2
        left = Node(node.keys[:m], node.children[:m + 1])
        right = Node(node.keys[m + 1:], node.children[m + 1:])
        return node.keys[m], left, right
    return None

def add(root, key):
    split = insert(root, key)
    if split:                                   # 根节点分裂，树长高一层
        mid, left, right = split
        return Node([mid], [left, right])
    return root

def show(node, depth=0):
    print("    " * depth + str(node.keys))
    for child in node.children:
        show(child, depth + 1)

root = Node()
for k in [30, 45, 52, 48, 16, 69, 80, 71, 12, 18, 25, 94, 96, 91, 115, 99, 110]:
    root = add(root, k)
show(root)
# 输出:
# [69]
#     [18, 45]
#         [12, 16]
#         [25, 30]
#         [48, 52]
#     [91, 99]
#         [71, 80]
#         [94, 96]
#         [110, 115]
```

分裂算法现在不需要掌握，知道它的演变方式即可。

### 6.1.5 B+Tree

B+Tree 是 B-Tree 的变种，区别有两点：

1. **只有叶子节点挂数据**，非叶子节点只起索引作用；**所有 key 都会出现在叶子节点**（例如非叶子节点中的 18、45、69 在叶子节点中也都有）。
2. 每个叶子节点都有一个指针指向下一个叶子节点，形成**单向链表**，通过当前叶子节点就能直接访问下一个，**范围查询更方便**。

```text
                    [ 18 | 45 | 69 ]                  ← 非叶子节点：只做索引
              /        |       |        \
  [12|16] → [18|25|30] → [45|48|52] → [69|71|80]     ← 叶子节点：存全部数据，单向链表
```

**构建过程**（仍插入 30、45、52、48）：插入 16 时超过 4 个 key，中间元素 45 向上分裂，**同时叶子节点中也保留 45**，叶子节点之间形成链表；再插入 69、80，节点再次溢出，52 向上分裂，同样也保留在叶子节点中。

> [!tip] 技巧
> 可以把 6.1.4 的 Python B-Tree 模拟稍作修改来模拟 B+Tree：叶子节点分裂时，把中间 key **复制**（而不是移动）到父节点，并让左叶子指向右叶子。

### 6.1.6 InnoDB 的索引结构

InnoDB 默认的索引结构是 B+Tree，但它对经典 B+Tree 做了**优化**：增加了一个指向**相邻叶子节点**的链表指针。标准 B+Tree 叶子节点只有一个指针，InnoDB 的有两个，形成**双向链表**，区间查询效率更高，也更利于排序。

```text
                   [ 18 | 45 | 69 ]
              /        |       |        \
  [12|16] ⇄ [18|25|30] ⇄ [45|48|52] ⇄ [69|71|80]     ← 双向链表
   (每个节点 = 一个数据页，默认 16KB)
```

同时，**每个节点都存放在一个数据页（块，Page）中**，一个节点就是一个页。回忆逻辑存储结构：表空间 → 段 → 区 → 页 → 行。**页默认 16KB，是 InnoDB 磁盘管理的最小单元**，也就是说每读一个节点就发生一次**磁盘 IO**，从磁盘读入 16KB 数据。这就是树的层级不能太深的原因——层级越深，磁盘 IO 越多。

**InnoDB 为什么选 B+Tree？**

- 页大小固定（16KB，可修改，此处不考虑）。B-Tree 的非叶子节点要存数据，一页能放的 key 和指针就少；B+Tree 非叶子节点不存数据，一页能放的 key 和指针更多。
- 每个节点存的 key 和指针多了，相同数据量下 **B+Tree 的高度比 B-Tree 更低**，查询次数少，磁盘 IO 少。
- 不管查哪条数据，B+Tree 都要走到叶子节点，**查询效率稳定**，不会忽快忽慢。

> [!note] 补充
> 相比二叉树，B+Tree 层级更少；相比 Hash 索引，B+Tree 支持范围匹配和排序。这就是 B+Tree 成为默认选择的两个理由。

### 6.1.7 一棵 B+Tree 能存多少行数据

算一笔账：InnoDB 中高度为 2 和高度为 3 的 B+Tree 分别能存多少行数据。

- 假设一行数据 1KB，一页 16KB，则一个**叶子节点约存 16 行**（近似值，忽略页头、页尾、前后指针等信息）。
- InnoDB 的**指针占 6 字节**；key 的大小取决于类型，以 `INT`（4 字节）为例（`BIGINT` 为 8 字节）。
- 设非叶子节点存 n 个 key，指针比 key 多一个：`4n + 6(n+1) = 16 × 1024`，即 `10n + 6 = 16384`，`n ≈ 1637.8`。所以一页约存 **1637 个 key、1638 个指针**。

```python
# 估算 InnoDB 中 B+Tree 能存多少行数据
page = 16 * 1024          # 一页 16KB = 16384 字节
key_size, ptr_size = 4, 6 # key 用 INT 占 4 字节，指针占 6 字节
# 设一页存 n 个 key、n+1 个指针：4n + 6(n+1) = 16384
n = (page - ptr_size) / (key_size + ptr_size)
print(n)                  # 输出: 1637.8
keys = int(n)             # 1637 个 key
ptrs = keys + 1           # 1638 个指针
rows = page // 1024       # 一行 1KB，一个叶子页存 16 行
print(ptrs * rows)        # 高度 2，输出: 26208
print(ptrs * ptrs * rows) # 高度 3，输出: 42928704
print(ptrs * ptrs * (page // 512))  # 一行 512 字节时高度 3，输出: 85857408
```

| 树高 | 计算 | 可存行数 |
|---|---|---|
| 2 | 1638 × 16 | 约 2.6 万 |
| 3 | 1638 × 1638 × 16 | 约 4 千多万 |
| 3（一行 512 字节，每页 32 行） | 1638 × 1638 × 32 | 约 8 千多万 |

这里的查询次数指**磁盘 IO 次数**（一次 IO 读一页）。千万级数据，**3 次磁盘 IO** 就够了，总共只读取 48KB 数据就能找到目标记录——打开一个 48KB 的文件有多快可想而知。这就是索引的魅力、数据结构的魅力。

> [!note] 补充
> 如果主键用 `BIGINT`（8 字节），一页约存 `16384 / (8+6) ≈ 1170` 个指针，三层 B+Tree 约存 `1170 × 1170 × 16 ≈ 2190 万` 行。所以常说"三层 B+Tree 能存两千万左右数据"，具体数值取决于 key 类型和行大小。

### 6.1.8 Hash 索引

除了 B+Tree，还有一种 **Hash 索引**。结构由两部分组成：员工表和一张**哈希表**。哈希表可以暂时理解为 Python 中的列表，通过下标就能快速访问对应的值。

假设给 `name` 字段建立哈希索引：

1. 把每行的 name 交给一个特殊的**哈希函数**，计算出一个**哈希码**，哈希码一定等于哈希表中的某个下标；
2. 例如"刘备"算出 2，就把刘备这一行数据的**地址**存到哈希表下标 2 的位置；关羽算出 1、张飞 5、黄忠 6……；
3. 以后找刘备，只要再算一次哈希码，就能直接拿到地址找到数据。

**哈希冲突（哈希碰撞）**：如果"马超"算出的哈希码也是 6，和黄忠相同，就在该位置后面挂一个**链表**，记录马超这行的地址；以后再有哈希码为 6 的，继续追加到链表上。

```python
# 用 Python 模拟哈希索引：哈希表的每个槽位存一个链表（列表），里面放"行地址"
rows = {"0x01": "刘备", "0x02": "关羽", "0x03": "张飞", "0x04": "黄忠", "0x05": "马超"}

SIZE = 8
table = [[] for _ in range(SIZE)]      # 哈希表，下标 0~7

def hash_code(name):
    return sum(map(ord, name)) % SIZE  # 简易哈希函数：结果一定落在下标范围内

for addr, name in rows.items():        # 建索引：把每行地址放进对应槽位
    table[hash_code(name)].append((name, addr))

def find(name):                        # 等值查找：算一次哈希码就能定位
    for n, addr in table[hash_code(name)]:   # 发生冲突时才需要遍历链表
        if n == name:
            return addr
    return None

print(find("刘备"))                    # 输出: 0x01
```

**Hash 索引的特点**：

- 只能做**等值匹配**（`=`、`IN`），**不支持范围查询**，也**无法用于排序**；
- 查询效率大部分情况下比 B+Tree 高，通常**只需检索一次**；但一旦发生哈希冲突，还要到链表里查找。

在 MySQL 中，**Memory 引擎支持 Hash 索引**。Memory 的数据存在内存中，再加上哈希索引，查询速度非常快。不过现在 Memory 引擎基本已被 **Redis** 取代（数据同样存在内存中）。内存空间有限且断电数据丢失，所以一般用来做**缓存**。

```sql
-- Memory 引擎支持显式 Hash 索引
CREATE TABLE t_hash (
    id   INT,
    name VARCHAR(20),
    INDEX idx_name USING HASH (name)
) ENGINE = MEMORY;

SHOW INDEX FROM t_hash;   -- Index_type 列显示 HASH
```

> [!note] 补充
> InnoDB 不支持手动建 Hash 索引，但有**自适应哈希索引（Adaptive Hash Index）**：根据访问频率在 Buffer Pool 中自动为热点数据建立哈希索引（`innodb_adaptive_hash_index`，默认开启），不需要人工干预。

## 6.2 索引分类与回表

### 6.2.1 按功能分类

| 分类 | 含义 | 特点 | 关键字 |
|---|---|---|---|
| 主键索引 | 针对主键创建的索引 | 用 `PRIMARY KEY` 定义主键时自动创建，只能有一个 | `PRIMARY` |
| 唯一索引 | 避免某列值重复 | 用 `UNIQUE` 定义唯一约束时自动创建，可以有多个 | `UNIQUE` |
| 常规索引 | 自己选择给哪个字段创建，快速定位数据 | 可以有多个 | — |
| 全文索引 | 查找文本中的关键字 | 用得较少 | `FULLTEXT` |

### 6.2.2 按存储形式分类：聚集索引与二级索引

| 分类 | 别名 | 判断依据 | 数量 |
|---|---|---|---|
| 聚集索引（Clustered Index） | 聚簇索引 | 叶子节点存的是**行数据** | 必须有，且**只能有一个** |
| 二级索引（Secondary Index） | 辅助索引、非聚集索引 | 叶子节点存的是对应的**主键** | 可以有多个 |

区分两者就看**数据存在哪里**。二级索引如果也存行数据，数据就重复存储了，所以它只存主键。

> [!warning] 注意
> "建表时不指定主键，会找非空且唯一的字段作为主键；没有的话会自动创建一个隐藏主键"——这个说法**不准确**。准确的规则是：
> 1. 如果存在主键，**主键索引就是聚集索引**；
> 2. 如果不存在主键，**第一个唯一索引**将作为聚集索引（官方文档更严谨的表述是"第一个所有列都为 NOT NULL 的 UNIQUE 索引"）；
> 3. 既没有主键也没有唯一索引，InnoDB 会自动生成一个 **row_id** 作为**隐藏的聚集索引**。
>
> 所以自动创建的是**聚集索引**，而不是主键。聚集索引无论如何都存在，因为它要存放真正的数据。

### 6.2.3 回表查询

看一个具体例子：表中 `id` 是主键，`name` 字段也建了索引。

```text
聚集索引（id）：                       二级索引（name）：
          [ 48 ]                                [ Mark ]
        /        \                            /          \
   [12|18|...]  [...]                   [Alan|...]   [Rose|Sam|...]
    ↓  ↓                                  ↓             ↓
  整行 整行  ← 叶子挂行数据               91            18      ← 叶子挂主键 id
```

- 有主键就会自动生成主键索引，它就是**聚集索引**：叶子节点 12 下挂的是 id=12 的整行数据，16 下挂的是 id=16 的整行数据。记住：**叶子节点挂行数据的就是聚集索引，只有一个**。
- `name` 上的索引是**二级索引**，结构同样是 B+Tree，但叶子节点挂的是**主键 id**（例如 Alan 下挂 91、Rose 下挂 18）。

执行 `SELECT * FROM user WHERE name = 'Rose';` 的过程：

1. 按 name 查询，走 name 的**二级索引**：读入根节点页，Rose 与 Mark 比较，R 比 M 大，走右边指针，读入下一页；R 比 S 小，走前面的指针，读入叶子页，找到 Rose，拿到它的主键 **id = 18**；
2. 拿 id = 18 到**聚集索引**中查：读根节点，18 < 48 走左边指针，再找到 id = 18 的叶子，拿到整行数据。

这种**先走二级索引拿到主键，再根据主键到聚集索引中取整行数据**的过程，称为**回表查询**。

```sql
-- 思考：下面哪条效率更高？
SELECT * FROM user WHERE id = 18;          -- 直接走聚集索引，一次即可
SELECT * FROM user WHERE name = 'Rose';    -- 二级索引 + 回表，两次
```

> [!note] 补充
> 如果需要的字段在二级索引中都能拿到（如 `SELECT id, name ... WHERE name = 'Rose'`），就不必回表，这叫**覆盖索引**，见 6.4.6。

## 6.3 索引语法与管理

### 6.3.1 创建、查看与删除索引

```sql
-- 创建索引
-- UNIQUE：唯一索引（字段不能有重复值）；FULLTEXT：全文索引；都不加：常规索引
-- 关联多个字段叫联合索引，只关联一个字段叫单列索引
CREATE [UNIQUE | FULLTEXT] INDEX 索引名 ON 表名 (字段1, 字段2, ...);

-- 查看索引
SHOW INDEX FROM 表名;

-- 删除索引（索引名就是创建时定义的名称）
DROP INDEX 索引名 ON 表名;
```

索引命名一般按 `idx_表名_字段名` 的规范，太长可以简写，但尽量把"这是索引、属于哪张表哪些字段"表达清楚。另外还可以用 `ALTER TABLE 表名 ADD INDEX 索引名(字段)` / `ALTER TABLE 表名 DROP INDEX 索引名` 添加和删除索引。

> [!note] 补充
> 如果要用图形化客户端远程连接虚拟机上的 MySQL，可能连不上，因为 CentOS 防火墙默认没有开放 3306 端口。先 SSH 登录到服务器，执行：
>
> ```bash
> systemctl status firewalld                                   # 查看防火墙服务，显示 running 说明在运行
> firewall-cmd --query-port=3306/tcp                           # 查询 3306 是否开放，输出 no 表示未开放
> firewall-cmd --zone=public --add-port=3306/tcp --permanent   # 永久开放 3306 端口
> firewall-cmd --reload                                        # 重新加载防火墙配置
> ```

### 6.3.2 动手创建各类索引

先准备环境：创建数据库 `db1`，数据还是之前的员工表 `emp`，只是增加了手机号 `phone` 和邮箱 `email` 两个字段：

```sql
CREATE DATABASE db1;
USE db1;

CREATE TABLE emp (
    id        INT PRIMARY KEY AUTO_INCREMENT,  -- 只设置了主键
    name      VARCHAR(16) NOT NULL,
    age       INT NOT NULL,
    salary    INT,
    post      VARCHAR(16),
    leader_id INT,
    phone     VARCHAR(11) NOT NULL,            -- 新增：手机号
    email     VARCHAR(50)                      -- 新增：邮箱
);

INSERT INTO emp (name, age, salary, post, leader_id, phone, email) VALUES
('刘备', 45, 20000, '总经理', NULL, '17700000001', 'liubei@qq.com'),
('关羽', 40, 15000, '经理',   1,    '17700000002', 'guanyu@qq.com'),
('张飞', 38, 12000, '经理',   1,    '17700000003', 'zhangfei@qq.com'),
('赵云', 30,  8000, '销售',   2,    '17700000004', 'zhaoyun@qq.com'),
('周瑜', 28,  6000, '销售',   3,    '17700000005', 'zhouyu@qq.com');
```

在创建索引之前，先看表默认带了哪些索引：

```sql
USE db1;
SHOW TABLES;
SELECT * FROM emp;

-- 1. 建表时只设置了主键，所以只有主键索引
SHOW INDEX FROM emp;
```

结果只有一条记录：`Key_name` 为 `PRIMARY`（主键索引），`Column_name` 为 `id`，`Index_type` 显示 `BTREE`——**虽然显示的是 B 树，实际用的是 B+Tree**。

```sql
-- 2. 给 name 字段创建常规索引（不加任何关键字）
CREATE INDEX idx_emp_name ON emp(name);

-- 3. 给 phone 创建唯一索引：前提是该字段没有重复数据
CREATE UNIQUE INDEX idx_emp_phone ON emp(phone);

SHOW INDEX FROM emp;
```

```text
+-------+------------+---------------+--------------+-------------+------------+
| Table | Non_unique | Key_name      | Seq_in_index | Column_name | Index_type |
+-------+------------+---------------+--------------+-------------+------------+
| emp   |          0 | PRIMARY       |            1 | id          | BTREE      |
| emp   |          0 | idx_emp_phone |            1 | phone       | BTREE      |
| emp   |          1 | idx_emp_name  |            1 | name        | BTREE      |
+-------+------------+---------------+--------------+-------------+------------+
```

`Non_unique` 为 0 表示唯一索引，为 1 表示非唯一索引。存储引擎是 InnoDB，创建索引时没有指定索引结构，默认就是 B+Tree。

> [!tip] 技巧
> **唯一索引不需要手动创建**：建表时只要给字段加了唯一约束（`UNIQUE`），就会自动创建同名唯一索引，可以自己试一下。

### 6.3.3 联合索引

联合索引的创建和常规索引一样，只是多写几个字段。例如给 age、salary、post 创建联合索引：

```sql
CREATE INDEX idx_emp_age_salary_post ON emp(age, salary, post);
SHOW INDEX FROM emp;
```

联合索引和单列索引显示得不一样：这里多了三条记录，分别关联三个字段，`Seq_in_index` 列是它们的序号——1 表示索引的第 1 个字段，2 表示第 2 个，3 表示第 3 个。**字段顺序是有讲究的**，最左前缀法则会用到它。

### 6.3.4 全文索引

为了方便测试，新建一张文章表：

```sql
CREATE TABLE articles (
    content VARCHAR(5000)
);

INSERT INTO articles VALUES
('越南的街头到处是摩托车，马路上车流如织。'),
('今天天气很好，我们一起去公园散步吧。'),
('It is a small town, but the people are very friendly.');

-- 创建全文索引；WITH PARSER ngram 指定中文解析器
CREATE FULLTEXT INDEX idx_articles_content ON articles(content) WITH PARSER ngram;

SHOW INDEX FROM articles;   -- Index_type 为 FULLTEXT
```

如果不加 `WITH PARSER ngram`，全文索引只支持英文搜索。`ngram` 解析器可以把中文文本拆分成可以建立全文索引的小片段。注意：**ngram 是 MySQL 5.7.6 以后才内置的**，之前的版本不支持中文解析。

用全文索引搜索时，`SELECT` 语句本身不变，只是查询条件改用 `MATCH(字段) AGAINST(词语)`：

```sql
SELECT * FROM articles WHERE MATCH(content) AGAINST('越南');   -- 查到第 1 段
SELECT * FROM articles WHERE MATCH(content) AGAINST('马路');   -- 同样查到第 1 段
SELECT * FROM articles WHERE MATCH(content) AGAINST('but');    -- 英文也没问题，查到第 3 段
```

全文索引也可以在建表时创建：

```sql
CREATE TABLE articles2 (
    id      INT PRIMARY KEY AUTO_INCREMENT,
    content VARCHAR(5000),
    FULLTEXT INDEX idx_articles2_content (content) WITH PARSER ngram
);
```

最后是删除索引：

```sql
DROP INDEX idx_articles_content ON articles;
SHOW INDEX FROM articles;   -- Empty set，表上已经没有索引了
```

> [!note] 补充
> `ngram` 按 `ngram_token_size`（默认 2）切分中文；英文默认解析器有最小词长限制（InnoDB `innodb_ft_min_token_size` 默认 3）和停用词表，个别常见词可能搜不到，实际结果以自己的环境为准。复杂全文检索场景一般用 Elasticsearch。

## 6.4 索引使用规则

### 6.4.1 最左前缀法则

**最左前缀法则主要针对联合索引：查询时最左列必须存在，并且不跳过索引中间的列；如果跳过了某一列，那么它后面的字段索引失效。**

`SHOW INDEX FROM emp;` 可以看到联合索引 `idx_emp_age_salary_post` 中 `age` 是第 1 个字段、`salary` 第 2 个、`post` 第 3 个（`Seq_in_index` 列）。

```sql
-- ① 三个字段都用上
EXPLAIN SELECT * FROM emp WHERE age = 25 AND salary = 2400 AND post = '销售';
-- key: idx_emp_age_salary_post, key_len: 76

-- ② 去掉 post：最左列 age 存在、中间没跳列，照样走联合索引
EXPLAIN SELECT * FROM emp WHERE age = 25 AND salary = 2400;
-- key_len: 9  → 说明 post 的索引长度占 76-9 = 67

-- ③ 只留 age
EXPLAIN SELECT * FROM emp WHERE age = 25;
-- key_len: 4  → 说明 salary 的索引长度是 5

-- ④ 跳过中间的 salary
EXPLAIN SELECT * FROM emp WHERE age = 25 AND post = '销售';
-- key_len: 4  → 只用到 age；salary 被跳过，后面的 post 索引失效

-- ⑤ 去掉最左列 age
EXPLAIN SELECT * FROM emp WHERE salary = 2400 AND post = '销售';
-- key: NULL, type: ALL → 最左列不存在，索引全部失效，全表扫描
EXPLAIN SELECT * FROM emp WHERE post = '销售';
-- 同样全表扫描
```

强调一点："最左边的列"指的是联合索引里 `Seq_in_index` 为 1 的列，**跟查询时条件书写的位置无关**：只要条件里有 `age`，就满足最左前缀法则。所以设计联合索引时，要考虑哪个字段最常用于查询，并按常用的查询顺序来创建。

### 6.4.2 范围查询中断

联合索引中如果出现了**范围查询**（`>`、`<`），那么**范围查询右侧的列索引失效**。

```sql
EXPLAIN SELECT * FROM emp WHERE age = 25 AND salary = 2400 AND post = '销售';
-- key_len: 76，三个字段都用上

EXPLAIN SELECT * FROM emp WHERE age = 25 AND salary > 2000 AND post = '销售';
-- key_len: 9 → salary 用了范围查询，它右侧的 post 失效
```

这里的"右侧"同样与条件书写位置无关，而是看**索引中的字段顺序**：salary 是第 2 列，它右侧是第 3 列 post。

怎么避免？业务中难免要用范围查询，**把 `>` 改成 `>=` 即可**（`<` 改成 `<=`）：

```sql
EXPLAIN SELECT * FROM emp WHERE age = 25 AND salary >= 2000 AND post = '销售';
-- key_len: 76 → 三个字段又都用上了
```

所以使用联合索引时，需要范围查询的话，尽量使用 `>=` 或 `<=`。联合索引需要注意的就是这两点：最左前缀法则、范围查询加等号。

> [!note] 补充
> 实际是否使用索引还要看优化器的成本评估，表数据很少时可能直接全表扫描，`key_len` 也就随之为 NULL。

### 6.4.3 索引失效的场景

**① 不要在索引列上做运算操作，否则索引失效**

```sql
EXPLAIN SELECT * FROM emp WHERE phone = '17700005020';
-- key: idx_emp_phone

-- 需求变成"只知道手机号以 5020 结尾"：用 SUBSTRING 切片
SELECT * FROM emp WHERE SUBSTRING(phone, 8, 4) = '5020';   -- 能查到
EXPLAIN SELECT * FROM emp WHERE SUBSTRING(phone, 8, 4) = '5020';
-- type: ALL → 对 phone 做了运算，索引失效
```

**② 模糊匹配：尾部模糊不失效，头部模糊失效**

```sql
EXPLAIN SELECT * FROM emp WHERE name LIKE '荀%';   -- 后面模糊：走 idx_emp_name
EXPLAIN SELECT * FROM emp WHERE name LIKE '%亮';   -- 前面模糊：possible_keys、key 都是 NULL，全表扫描
```

数据量大时一定要规避前面模糊的情况。

**③ 字符串字段不加引号，索引失效**

```sql
EXPLAIN SELECT * FROM emp WHERE phone = '17700005020';  -- 走索引
EXPLAIN SELECT * FROM emp WHERE phone = 17700005020;
-- phone 是 VARCHAR，不加引号也能查到数据，
-- 但 possible_keys 是 idx_emp_phone，key 却是 NULL，走了全表扫描
```

> [!warning] 注意
> 不加引号会发生**隐式类型转换**，相当于对索引列做了运算，所以索引失效。这类"能查到结果但没走索引"的情况最容易被忽略——查询结果是相同的，只有看执行计划才能发现问题。
>
> MySQL 8.0.13+ 支持**函数索引**，如 `CREATE INDEX idx_phone_tail ON emp((SUBSTRING(phone, 8, 4)));`，可以让带函数的查询也走索引。

**④ `or` 连接的条件：只要有一侧没有索引，整个索引都失效**

```sql
-- name 有索引，leader_id 没有索引
EXPLAIN SELECT * FROM emp WHERE name = '张飞' OR leader_id = 1;
-- possible_keys: idx_emp_name，key: NULL → 没有用到索引

-- 解决：给 leader_id 建索引
CREATE INDEX idx_emp_leader ON emp(leader_id);
EXPLAIN SELECT * FROM emp WHERE name = '张飞' OR leader_id = 1;
-- possible_keys / key: idx_emp_name, idx_emp_leader

-- salary 虽然在联合索引里，但不是最左列，单独用违背最左前缀法则 → 等于没索引
EXPLAIN SELECT * FROM emp WHERE name = '张飞' OR salary = 8000;
-- key: NULL

-- age 是联合索引的第一列，单独用它索引有效
EXPLAIN SELECT * FROM emp WHERE name = '张飞' OR age = 30;
-- key: idx_emp_name, idx_emp_age_salary_post
-- type: index_merge
```

`or` 必须**两边都有索引**，索引才会生效。

最后一条的 type 是 **index_merge（索引合并）**。它是一种优化策略：用到了多个索引、又没有合适的联合索引时，优化器同时扫描多个单列索引并合并结果，以提高性能。大致排序的话，它在 `range` 和 `ref` 之间：比范围查询性能高一点，比非唯一索引查询低一点。这个排序不是绝对的，实际性能还取决于具体查询和数据情况：数据量较小或索引选择性较差时，全表扫描可能比用索引更快。

**⑤ 数据分布影响——不是失效，是优化器主动放弃**

最后一种"索引失效"其实不是索引失效，而是 **MySQL 优化器根据要查询的数据自主选择的结果**，称为**数据分布影响**：执行 SQL 时优化器会评估，**如果使用索引比全表扫描更慢，就放弃索引，走全表扫描**。

```sql
-- 假设 30 名员工手机号末两位依次为 01 ~ 30
EXPLAIN SELECT * FROM emp WHERE phone > '17700000025';   -- 5 条满足：走索引
EXPLAIN SELECT * FROM emp WHERE phone > '17700000000';   -- 所有手机号都满足：全表扫描
EXPLAIN SELECT * FROM emp WHERE phone > '17700000015';   -- 大部分满足：仍不走索引
EXPLAIN SELECT * FROM emp WHERE phone > '17700000024';   -- 大部分不满足：走索引
EXPLAIN SELECT * FROM emp WHERE phone > '17700000023';   -- 优化器评估后又不走索引
```

要查的是表里全部或大部分数据时，走索引反而不如全表扫描快。这个比例由优化器自动评估，不用关心具体是多少。

`IS NULL` / `IS NOT NULL` 同理：

```sql
-- 30 名员工里只有 2 人 leader_id 为空
EXPLAIN SELECT * FROM emp WHERE leader_id IS NULL;
-- 走 idx_emp_leader：不满足条件的数据占大部分，走索引效率更高

-- 把所有人的 leader_id 都改成 NULL（不加任何条件）
UPDATE emp SET leader_id = NULL;
EXPLAIN SELECT * FROM emp WHERE leader_id IS NULL;
-- possible_keys: idx_emp_leader，但实际走全表扫描：大部分数据都满足条件
```

结论：只要查询的数据**占了表的大部分**，MySQL 就会放弃索引，走全表扫描。

> [!warning] 注意
> `!=`（`<>`）的情况和上面的道理相通：它本质是一个范围条件，要选出的是"除某个值以外的所有数据"，往往命中表的大部分，优化器通常直接走全表扫描。不要把它当成"索引坏了"。
>
> 优化器依据统计信息估算成本，统计信息不准时可执行 `ANALYZE TABLE emp;` 重新收集。

### 6.4.4 SQL 提示

先看案例：给 `age` 再建一个单列索引，这样 `age` 就有两个索引——单列索引，以及以它开头的联合索引。

```sql
CREATE INDEX idx_emp_age ON emp(age);

EXPLAIN SELECT * FROM emp WHERE age = 25;
-- possible_keys: idx_emp_age_salary_post, idx_emp_age
-- key: idx_emp_age_salary_post（优化器自己选了联合索引）
```

选哪个索引是优化器自己决策的。如果某些场景下我们想让 MySQL 按指定的索引查询，就用 **SQL 提示（Index Hint）**：在 SQL 中**告诉 MySQL 选择哪个索引**。关键字有三个，写在表名后面：

```sql
-- use index：建议使用某个索引（MySQL 不一定接受，它还会权衡效率）
EXPLAIN SELECT * FROM emp USE INDEX(idx_emp_age) WHERE age = 25;
-- possible_keys、key 都是 idx_emp_age

-- ignore index：忽略某个索引
EXPLAIN SELECT * FROM emp IGNORE INDEX(idx_emp_age) WHERE age = 25;
-- 只能用联合索引
EXPLAIN SELECT * FROM emp IGNORE INDEX(idx_emp_age_salary_post) WHERE age = 25;
-- 走单列索引 idx_emp_age

-- force index：强制使用某个索引
EXPLAIN SELECT * FROM emp FORCE INDEX(idx_emp_age) WHERE age = 25;
```

`use` 与 `force` 的区别：`use` 只是**建议**，MySQL 接不接受不一定；`force` 是**强制**。用 `use` 指定而 MySQL 不接受时，可以改用 `force`。

> [!note] 补充
> MySQL 8.0 还提供优化器提示（Optimizer Hint）写法：`SELECT /*+ INDEX(emp idx_emp_age) */ * FROM emp WHERE age = 25;`。

### 6.4.5 覆盖索引

**覆盖索引（Covering Index）**：查询使用了索引，并且需要返回的列（`SELECT` 后面的字段）**在该索引中已经全部能找到**，就不需要回表查询，直接返回数据。

```sql
-- 四条 SQL 条件相同，只是查询的列不同
EXPLAIN SELECT * FROM emp WHERE age = 25 AND salary = 2400 AND post = '销售';
EXPLAIN SELECT id, name, age FROM emp WHERE age = 25 AND salary = 2400 AND post = '销售';
EXPLAIN SELECT id, salary, post FROM emp WHERE age = 25 AND salary = 2400 AND post = '销售';
EXPLAIN SELECT id, age, salary, post FROM emp WHERE age = 25 AND salary = 2400 AND post = '销售';
```

四条的执行计划看起来一样，区别在最后的 **Extra**：

| SQL | Extra | 说明 |
|---|---|---|
| ① `SELECT *` | Using index condition | 用了索引，但需要回表 |
| ② `id, name, age` | Using index condition | name 不在联合索引中，需要回表 |
| ③ `id, salary, post` | Using where; Using index | 覆盖索引，不回表 |
| ④ `id, age, salary, post` | Using where; Using index | 覆盖索引，不回表 |

后两条性能更高。回顾**回表查询**：先走二级索引，二级索引查到的是 id，再拿 id 到聚集索引里查整行数据。联合索引里有 age、salary、post 三个字段，叶子节点下还挂着 id，所以只要查的列是 id、age、salary、post 中的，都不用回表；`SELECT *` 包含了其他字段，只能回表到聚集索引去查。

再换一种更直观的方式理解。表有 id、name、age 等字段，id 为主键，对应**聚集索引**，叶子节点挂整行数据；name 建了**二级索引**，叶子节点挂主键 id。

```text
SELECT * FROM emp WHERE id = 3;
  → 走聚集索引找到 id=3，叶子节点就是整行数据，直接返回（一次索引扫描）

SELECT id, name FROM emp WHERE name = '张飞';
  → 走二级索引找到"张飞"，叶子节点有 name 和 id，正好是要返回的字段 → 覆盖索引，不回表

SELECT id, name, age FROM emp WHERE name = '张飞';
  → 二级索引中只有 id 和 name，没有 age → 拿着 id 回聚集索引查 → 回表
```

**思考题**（一道面试题）：数据量特别大，需要优化下面的 SQL，最优方案是什么？

```sql
SELECT id, username, password FROM tb_user WHERE username = 'itcast';
```

只给 username 建索引确实能提高效率，但 SQL 还要返回 password，靠二级索引拿不到，必须回表。**最优方案是给 username 和 password 建联合索引**：二级索引里直接有 username、password，叶子节点还挂着 id，无需回表。

```sql
CREATE INDEX idx_user_name_pwd ON tb_user(username, password);
```

> [!warning] 注意
> `Using index condition` 严格来说表示**索引下推（ICP，Index Condition Pushdown）**：在存储引擎层先用索引列过滤，减少回表次数，但**仍然需要回表**。它和 `Using index`（真正的覆盖索引）不是一回事，别看到 "Using index" 开头就以为不回表了。
>
> MySQL 8.0 中覆盖索引的 Extra 常常只显示 `Using index`。总之尽量避免 `SELECT *`。

### 6.4.6 索引的选择性与前缀索引

有些字段要存很长的字符串，整个字段建索引的话，索引体积会很庞大，查询时浪费大量磁盘 IO。解决办法是建立**前缀索引（Prefix Index）**：只用字符串的部分前缀建索引，比如字符串有 100 个字符，只取前 10 个，既节约索引空间，也降低磁盘 IO。

语法与普通索引一样，只是字段后加括号写前缀长度：

```sql
CREATE INDEX 索引名 ON 表名(字段名(n));
```

截取几个字符不是固定的，要根据**索引选择性（Selectivity）**决定：

> 选择性 = 不重复的索引值个数 / 表的总记录数

值越高，选择性越高，查询效率越高。唯一索引的不重复值个数等于总记录数，选择性为 1，是最好的选择性。

以 `emp` 的 `email` 为例：

```sql
SELECT COUNT(email) FROM emp;            -- 30：统计的只是 email 的数量
SELECT COUNT(DISTINCT email) FROM emp;   -- 30：去重后的数量，说明 email 没有重复
SELECT COUNT(*) FROM emp;                -- 30：总记录数

-- 直接算出选择性
SELECT COUNT(DISTINCT email) / COUNT(*) FROM emp;   -- 1.0000
```

选择性为 1，效率最高。现在给 `email` 建前缀索引（email 并不长，这里只是假设它是长字符串）。用 `SUBSTRING` 截取不同长度，比较选择性：

```sql
SELECT COUNT(DISTINCT SUBSTRING(email, 1, 10)) / COUNT(*) FROM emp;  -- 1.0000
SELECT COUNT(DISTINCT SUBSTRING(email, 1, 9))  / COUNT(*) FROM emp;  -- 0.9667，出现重复
SELECT COUNT(DISTINCT SUBSTRING(email, 1, 8))  / COUNT(*) FROM emp;  -- 0.9667
SELECT COUNT(DISTINCT SUBSTRING(email, 1, 5))  / COUNT(*) FROM emp;  -- 0.9667
SELECT COUNT(DISTINCT SUBSTRING(email, 1, 4))  / COUNT(*) FROM emp;  -- 0.9667
SELECT COUNT(DISTINCT SUBSTRING(email, 1, 3))  / COUNT(*) FROM emp;  -- 更低
```

截取前 4 个与前 9 个的选择性一样，从索引体积考虑应选前 4 个；前 3 个选择性更低，重复越多效率可能越低（每个重复的索引值都可能要回表确认）。选择性比例没有绝对要求，根据实际场景权衡体积和效率即可。

```sql
CREATE INDEX idx_emp_email_4 ON emp(email(4));

SHOW INDEX FROM emp;
-- idx_emp_email_4 的 Sub_part 列为 4：表示截取了前 4 个字符
-- 其他索引的 Sub_part 都是 NULL：用整个字段建的索引

EXPLAIN SELECT * FROM emp WHERE email = 'zhangfei@163.com';
-- key: idx_emp_email_4
```

前缀索引的结构和其他索引一样，只是 key 是截取的前 4 个字符。查询流程：

1. 先截取查询值的前 4 个字符，在前缀索引中查找；
2. 拿到 id 回表，查到这一行数据；
3. **不直接返回**：因为索引只比较了前 4 个字符，还要用完整的 email 做**二次校验**，确认匹配才返回。

> [!warning] 注意
> 前缀索引**无法用于覆盖索引**，也不能用于 `ORDER BY` / `GROUP BY` 排序（索引中不是完整值）。`TEXT` / `BLOB` 列建索引时必须指定前缀长度。

### 6.4.7 单列索引与联合索引的选择

`SHOW INDEX FROM emp;` 的 `Non_unique` 列：0 表示唯一索引（如 PRIMARY、idx_emp_phone），1 表示非唯一索引（如 idx_emp_name、联合索引、idx_emp_leader、idx_emp_age、idx_emp_email_4）。

```sql
-- name 和 phone 都有单列索引
EXPLAIN SELECT id, name, phone FROM emp WHERE name = '貂蝉' AND phone = '17700000008';
-- possible_keys: idx_emp_phone, idx_emp_name
-- key: idx_emp_phone（唯一索引理论上效率更高，优化器选了它）
-- Extra: NULL → 需要回表：要查的 name 不在 phone 索引中
```

再给 name 和 phone 建联合索引。phone 本身唯一，二者组合也一定唯一，所以可以加 `UNIQUE`：

```sql
CREATE UNIQUE INDEX idx_emp_name_phone ON emp(name, phone);

EXPLAIN SELECT id, name, phone FROM emp WHERE name = '貂蝉' AND phone = '17700000008';
-- possible_keys 有三个，但 key 仍是 idx_emp_phone（MySQL 自己的选择）

-- 用 SQL 提示让它使用联合索引
EXPLAIN SELECT id, name, phone FROM emp USE INDEX(idx_emp_name_phone)
WHERE name = '貂蝉' AND phone = '17700000008';
-- key: idx_emp_name_phone, Extra: Using index → 覆盖索引，没有回表
```

结论：实际业务中，如果**频繁出现多个查询条件**，就要考虑给这些字段建**联合索引**，而不是建单列索引。

### 6.4.8 索引设计原则与规则速查

**索引设计原则：**

1. 对**数据量较大**且**查询比较频繁**的表建立索引。表数据量超过 100 万时就可以考虑建索引，但这不是绝对的，还要结合分析工具判断 SQL 效率。
2. 选择**查询条件（where）、排序（order by）、分组（group by）**用到的字段建立索引。
3. 尽量选择**区分度高**的列作为索引，尽量建立唯一索引。区分度越高，效率越高；像性别这种存在大量重复的字段，即便建了索引效率也高不了。
4. 尽量建立**联合索引**，减少单列索引；查询时联合索引很多时候能覆盖索引，避免回表，效率更高。建联合索引时注意字段顺序。
5. 字符串较长时，可以建立**前缀索引**，降低索引体积、减少磁盘 IO。
6. 索引**不是越多越好**。索引越多确实能提升查询效率，但增删改时都要维护索引，效率会降低，还会占用更多磁盘空间。
7. 如果字段不能为 NULL，就加上 **NOT NULL 约束**。这样优化器能更准确地估计查询条件的过滤效果，制定更准确的执行计划，更快返回结果。

**索引使用规则速查：**

| 规则 | 要点 |
|---|---|
| 最左前缀法则 | 最左列必须存在，不跳过中间列；与条件书写顺序无关 |
| 范围查询 | `>`、`<` 右侧的列失效，尽量用 `>=`、`<=` |
| 索引列运算 | 索引失效 |
| 模糊查询 | 头部 `%` 失效，尾部 `%` 有效 |
| 字符串不加引号 | 隐式类型转换，索引失效 |
| `or` 连接 | 两侧都有索引才生效（index_merge） |
| 数据分布 | 优化器认为全表扫描更快时放弃索引 |
| SQL 提示 | use / ignore / force index |
| 覆盖索引 | 避免 `SELECT *`，减少回表 |
| 前缀索引 | 按选择性确定前缀长度 |

## 6.5 SQL 性能分析

### 6.5.1 从执行频次入手

学习 SQL 性能分析工具，目的是为了**优化 SQL**；而优化之前，得先知道哪些 SQL 快、哪些 SQL 慢。性能优化主要针对**查询语句**：一般业务系统都是查询多、增删改少。如果一个库数据量很大，但只做插入、几乎不查询，就没必要对它做性能优化。

所以拿到一个库，第一步是看它各类语句的**执行频次**：

```sql
-- 不加修饰：查询的是当前会话（SESSION）的频次，等同于 SHOW SESSION STATUS
SHOW STATUS LIKE 'Com_insert';

-- 我们要看整个数据库的情况，加上 GLOBAL
SHOW GLOBAL STATUS LIKE 'Com_insert';   -- 插入次数
SHOW GLOBAL STATUS LIKE 'Com_delete';   -- 删除次数

-- 一次查出增删改查：Com_ 后面跟 7 个下划线（每个 _ 匹配一个字符）
SHOW GLOBAL STATUS LIKE 'Com_______';
```

`Com_______` 会把 `Com_binlog`、`Com_commit`、`Com_signal` 等不想看的也一并查出来。`LIKE` 里不能写正则，可以改用 `WHERE Variable_name RLIKE ...`（`RLIKE` 与前面学过的 `REGEXP` 相同，只是更简洁）：

```sql
-- 一种写法：Com_ + i/d/u/s 开头 + 5 个任意字符结尾
SHOW GLOBAL STATUS WHERE Variable_name RLIKE '^Com_[idus].{5}$';
-- 结果里会多出一个 Com_signal（s 开头、后面正好 5 个字符）

-- 精确写法：只要增删改查四项
SHOW GLOBAL STATUS WHERE Variable_name RLIKE '^Com_(insert|delete|update|select)$';
```

```text
+---------------+-------+
| Variable_name | Value |
+---------------+-------+
| Com_delete    | 0     |
| Com_insert    | 4     |
| Com_select    | 251   |
| Com_update    | 0     |
+---------------+-------+
```

注意：这个频次统计的是**整个数据库软件**的执行次数。再执行一次 `SELECT * FROM emp;` 后重新查询，`Com_select` 就变成 252。若发现查询占了绝大部分，就要对这个库进行优化。

> [!note] 补充
> `SHOW GLOBAL STATUS LIKE 'Innodb_rows_%';` 可以看到 InnoDB 层面读取、插入、更新、删除的**行数**统计，比语句次数更能反映实际负载。

### 6.5.2 慢查询日志

执行频次只告诉我们 select 多，却不知道**具体该优化哪些 select**。这时要借助**慢查询日志（Slow Query Log）**：它记录执行时间超过 `long_query_time`（默认 **10 秒**）的 SQL，查看日志就能定位效率低的语句。慢查询日志**默认关闭**。

```sql
-- 查看 slow 开头的系统变量
SHOW VARIABLES LIKE 'slow%';
```

```text
+---------------------+-----------------------------------+
| Variable_name       | Value                             |
+---------------------+-----------------------------------+
| slow_launch_time    | 2                                 |
| slow_query_log      | OFF                               |
| slow_query_log_file | /var/lib/mysql/localhost-slow.log |
+---------------------+-----------------------------------+
```

- `slow_launch_time`：创建新连接线程超过该秒数时记录警告，现在不用管；
- `slow_query_log`：慢查询日志开关，默认 OFF；
- `slow_query_log_file`：日志文件路径，先记下来，后面会用到。

除了 `SHOW`，也可以用 `SELECT @@变量名` 查询系统变量（之前查看事务提交方式 `@@autocommit` 用的就是它）：

```sql
SELECT @@slow_query_log;          -- 输出: 0

SET @@slow_query_log = 1;
-- ERROR 1229: Variable 'slow_query_log' is a GLOBAL variable and should be set with SET GLOBAL

SET @@global.slow_query_log = 1;  -- 正确：设置全局变量（等价于 SET GLOBAL slow_query_log = 1）
SELECT @@global.slow_query_log;   -- 输出: 1
SELECT @@slow_query_log;          -- 输出: 1
SELECT @@session.slow_query_log;  -- 报错：它只有全局级别，限定只查会话就查不到
```

为什么 `@@变量名` 设置会报错、查询却能查到？`@@变量名` 指向的是**会话级别**变量：查询时，会话级别没有就去全局找（类似 Python 的作用域查找）；但设置时它不会替你去改全局。`slow_query_log` 只有全局级别，所以必须加 `global`。

再设置慢查询的时间阈值 `long_query_time`，它**会话和全局都有**：

```sql
SET @@long_query_time = 2;          -- 设置的是会话级别
SELECT @@long_query_time;           -- 输出: 2.000000（查的也是会话级别）
SELECT @@global.long_query_time;    -- 输出: 10.000000（全局没变）

SET @@global.long_query_time = 2;   -- 全局也设置为 2 秒
SELECT @@global.long_query_time;    -- 输出: 2.000000
```

**全局变量也不是永久有效的**：退出重连，设置还在；但 MySQL **服务端重启**之后，慢查询日志又回到关闭状态，`long_query_time` 不论会话还是全局都还原成 10 秒。

```bash
systemctl restart mysqld    # 重启服务端后再查，设置全部失效
```

要让配置重启后依然生效，就把它写进配置文件（CentOS 上是 `/etc/my.cnf`）。注意这两项是**服务端**的配置，必须写在 `[mysqld]` 下，不要写到 `[client]` 段里：

```bash
vi /etc/my.cnf
```

```ini
[mysqld]
# 开启慢查询日志
slow_query_log = 1
# 执行时间超过 2 秒即记为慢查询
long_query_time = 2
```

```bash
systemctl restart mysqld
```

回到 MySQL 窗口（客户端会自动重连）再查，慢查询日志已打开、阈值为 2 秒；之后无论服务端怎么重启，这两项都不会失效。

> [!note] 补充
> MySQL 8.0 还可以用 `SET PERSIST long_query_time = 2;`，它会同时修改全局值并写入数据目录下的 `mysqld-auto.cnf`，重启后依然生效。

### 6.5.3 准备千万级测试数据

先看一下慢查询日志文件，并实时监控它：

```sql
SELECT @@slow_query_log_file;   -- 输出: /var/lib/mysql/localhost-slow.log
```

```bash
cd /var/lib/mysql
ls                              # 能看到 localhost-slow.log
cat localhost-slow.log          # 只看不改用 cat，目前只有版本号、端口等基本信息
tail -f localhost-slow.log      # 监控文件：尾部一有新内容写入就实时显示
```

回到 MySQL 窗口执行 `USE db1; SELECT * FROM emp;`，耗时远不到 2 秒，所以日志没有任何反应——表的数据量太少了。为了验证慢查询日志，需要准备一张**数据量特别大**的表：

```sql
CREATE TABLE test_data (
    id   INT PRIMARY KEY,   -- 主键（自动建立主键索引）
    name CHAR(16)           -- 暂时没有索引
);
```

MySQL 里虽然也有循环，可以循环执行 insert 插入大批量数据，但数据量大时效率很低。更快的办法是：**用 Python 把数据循环写入文件，再通过导入的方式存入 MySQL**。新建 `make_data.py`：

```python
# make_data.py：生成 5000 万行测试数据，每行 "id,用户id"
# 文件放在桌面（路径按自己的电脑修改）
with open('/Users/fish/Desktop/data.txt', 'wt', encoding='utf8') as f:
    for i in range(1, 50000001):
        # 字段之间用逗号分隔（不是必须，只是习惯），最后加换行符
        f.write('{},用户{}\n'.format(i, i))
# 文件内容：
# 1,用户1
# 2,用户2
# ...
```

生成过程约 20 秒，每行只有两个字段，5000 万行也只有约 1.1 GB。

> [!tip] 技巧
> `encoding='utf8'` 与 `'utf-8'` 等价。先用小一点的范围（如 `range(1, 11)`）试运行，确认格式无误再生成全部数据，可以省掉一次漫长的等待。

再用终端工具的 **SFTP** 功能把 `data.txt` 上传到虚拟机 root 用户的家目录（`/root`），`ls` 确认文件已在。然后用 `LOAD DATA` 导入：

```sql
-- MySQL 5.7 的写法
LOAD DATA LOCAL INFILE '/root/data.txt'
INTO TABLE test_data
FIELDS TERMINATED BY ','     -- 字段分隔符：生成数据时用的逗号
LINES TERMINATED BY '\n';    -- 行分隔符：换行符
```

MySQL **8.0** 要多两步：

```bash
# 第 1 步：连接时加 --local-infile，表示本次登录需要加载本地文件
mysql --local-infile -u root -p
# （配置文件中已写好账号密码时，直接 mysql --local-infile 即可）
```

```sql
-- 第 2 步：打开全局变量 local_infile（它是全局变量，必须加 GLOBAL）
SELECT @@local_infile;        -- 输出: 0
SET GLOBAL local_infile = 1;

-- 建库建表后再加载
CREATE DATABASE db1 CHARSET utf8mb4;
USE db1;
CREATE TABLE test_data (id INT PRIMARY KEY, name CHAR(16));
LOAD DATA LOCAL INFILE '/root/data.txt'
INTO TABLE test_data
FIELDS TERMINATED BY ','
LINES TERMINATED BY '\n';
```

8.0 若跳过前两步直接加载，会报错。

数据导入后（另一个窗口的 `tail -f` 仍在监控慢查询日志），执行一条耗时较长的 SQL：

```sql
SELECT * FROM test_data WHERE name = '用户9999';
-- 1 row in set (13.xx sec)  → 超过 2 秒，是慢查询
```

日志里就多了一条记录：哪个用户在哪台主机上执行、SQL 耗时（Query_time）、锁定时长（Lock_time）、发送行数 1、检查行数 5000 万、时间戳和 SQL 语句本身：

```text
# Time: ...
# User@Host: root[root] @ localhost []  Id:     3
# Query_time: 13.xxxxxx  Lock_time: 0.000xxx Rows_sent: 1  Rows_examined: 50000000
SET timestamp=...;
SELECT * FROM test_data WHERE name = '用户9999';
```

通过慢查询日志，就能知道哪些 SQL 效率低，从而针对性地优化。

> [!note] 补充
> 自带工具 `mysqldumpslow -s t -t 10 慢日志文件` 可以按耗时汇总出最慢的 10 类 SQL。

### 6.5.4 profile：看时间花在哪个环节

慢查询日志只记录超过阈值的 SQL，而且记录的信息不够全面。比如一条 SQL 用了 1.5 秒，想看看它的执行情况，就要用 **profile**：`SHOW PROFILES` 能看到每条 SQL 的耗时，还能看到**时间具体消耗在哪个环节**。

```sql
SELECT @@have_profiling;   -- 输出: YES，说明支持 profile
SELECT @@profiling;        -- 输出: 0，默认没有开启
SET profiling = 1;         -- 开启（会话级别；想全局生效可加 GLOBAL）

-- 执行一些 SQL
SELECT * FROM emp;
SELECT * FROM emp WHERE id = 10;
SELECT * FROM emp WHERE name = '周瑜';
SELECT * FROM test_data WHERE id = 9999;         -- 数据多但很快：id 是主键，自带主键索引
SELECT * FROM test_data WHERE name = '用户9999';  -- name 没有索引，很慢

-- 查看上面这些 SQL 的耗时
SHOW PROFILES;
```

```text
+----------+-------------+-------------------------------------------------+
| Query_ID | Duration    | Query                                           |
+----------+-------------+-------------------------------------------------+
|        1 |  0.00052100 | SELECT * FROM emp                               |
|        2 |  0.00036200 | SELECT * FROM emp WHERE id = 10                 |
|        3 |  0.00041500 | SELECT * FROM emp WHERE name = '周瑜'           |
|        4 |  0.00040300 | SELECT * FROM test_data WHERE id = 9999         |
|        5 | 15.xxxxxxxx | SELECT * FROM test_data WHERE name = '用户9999' |
+----------+-------------+-------------------------------------------------+
```

```sql
-- 第 5 条最慢，看它各个环节的耗时
SHOW PROFILE FOR QUERY 5;
-- 加 CPU 参数，还能看到每个环节的 CPU 消耗
SHOW PROFILE CPU FOR QUERY 5;
```

`SHOW PROFILE FOR QUERY 5` 列出了这条 SQL 的完整流程：开始执行（starting）→ 检查权限 → 打开表 → 初始化 → 加锁（System lock）→ 优化 → 统计 → 准备 → 执行 → **发送数据（Sending data）** → 结束 → 关闭表 → 释放查询资源 → 记录慢查询日志 → 清理释放其他资源。

其中 Sending data 耗时最多（约 15 秒）。发送数据本身用不了这么久，这个阶段**还包含了收集数据**，因为 name 字段没有索引，只能一行行扫描。所以优化方向就是给 name 加索引。

> [!note] 补充
> `SHOW PROFILE` 已被标记为弃用（deprecated），官方推荐 Performance Schema，但学习排查仍然够用。MySQL 8.0 中阶段名称略有变化，耗时大头可能显示为 `executing` 而非 `Sending data`。

### 6.5.5 explain 执行计划

慢查询日志和 profile 看的都是**耗时**。只靠时间评判 SQL 性能是很粗糙的，要更全面地判断，就要用 **EXPLAIN** 查看 SQL 的**执行计划**——这才是最常用的 SQL 性能分析工具。

用法：在 `SELECT` 前加 `EXPLAIN` 或 `DESC`。一般用 `EXPLAIN`：`DESC` 主要用来看表结构，而且它底层还是会转成 `EXPLAIN`。

```sql
SELECT * FROM test_data WHERE id = 999;           -- 正常的 DQL
EXPLAIN SELECT * FROM test_data WHERE id = 999;   -- 查看它的执行计划
DESC SELECT * FROM test_data WHERE id = 999;      -- 效果相同
```

```text
+----+-------------+-----------+------------+-------+---------------+---------+---------+-------+------+----------+-------+
| id | select_type | table     | partitions | type  | possible_keys | key     | key_len | ref   | rows | filtered | Extra |
+----+-------------+-----------+------------+-------+---------------+---------+---------+-------+------+----------+-------+
|  1 | SIMPLE      | test_data | NULL       | const | PRIMARY       | PRIMARY | 4       | const |    1 |   100.00 | NULL  |
+----+-------------+-----------+------------+-------+---------------+---------+---------+-------+------+----------+-------+
```

逐个字段看：

- **id**：网上很多资料说"id 相同从上到下执行，id 不同越大越先执行"，其实 **id 并不直接表示执行顺序**。实际执行顺序由查询优化器在运行时动态决策，受索引选择、统计信息、连接顺序、查询条件等多种因素影响，所以不必深究。单表查询只有一行，多表查询会有多行。
- **select_type**：查询类型。`SIMPLE` 为简单查询（没有表连接或子查询）；用到表连接或子查询时，可能出现 `PRIMARY`（最外层查询）、`SUBQUERY` 等。
- **partitions**：分区。分区是把一张表分配到不同的物理文件，一个分区对应一个 `.ibd` 文件，现在不用掌握。
- **type**：**访问类型**，需要重点掌握，它直接关系到查询性能。性能**由差到好**为：

```text
ALL < index < range < ref < eq_ref < const < system < NULL
```

优化 SQL 时，尽量让 type 往好的方向（右边）优化。上面的执行计划 type 是 `const`，已经比较接近 NULL，性能不错。

`NULL` 表示**不访问任何表**，性能最高，但实际业务 SQL 不太可能优化到 NULL：

```sql
EXPLAIN SELECT @@local_infile;   -- type: NULL（查询系统变量，不访问表），Extra: No tables used
EXPLAIN SELECT 'abc';            -- type: NULL
```

### 6.5.6 type 各取值的含义

**system**：一般遇不到，只有 **MyISAM** 存储引擎的表、并且表里**只有一条数据**时才会出现。

```sql
CREATE TABLE t_system (
    id   INT PRIMARY KEY,
    name CHAR(16)
) ENGINE = MyISAM;
INSERT INTO t_system VALUES (1, 'fish');

EXPLAIN SELECT * FROM t_system;                -- type: system
EXPLAIN SELECT * FROM t_system WHERE id = 1;   -- type: system

INSERT INTO t_system VALUES (2, 'egon');       -- 再插一条
EXPLAIN SELECT * FROM t_system;                -- type: ALL（查所有，全表扫描）
EXPLAIN SELECT * FROM t_system WHERE id = 1;   -- type: const，system 不再出现
```

MyISAM 本来就很少用，所以 system 一般遇不到。其余类型：

| type | 出现场景 |
|---|---|
| const | 根据**主键或唯一索引**等值查询，比较常见 |
| eq_ref | 连表查询时，连接条件使用的字段是主键或唯一索引 |
| ref | 使用**非唯一索引**等值查询 |
| range | 索引范围查询 |
| index | 走索引，但要遍历**整个索引树** |
| ALL | 不走索引，全表扫描，效率最低 |

用 `emp` 表试一下（`phone` 建的是唯一索引，`name` 是非唯一索引）：

```sql
EXPLAIN SELECT * FROM emp WHERE phone = '17700000001';  -- type: const（唯一索引）
EXPLAIN SELECT * FROM emp WHERE name = '刘备';          -- type: ref（非唯一索引）
EXPLAIN SELECT * FROM emp WHERE id > 10;                -- type: range（范围查询）
```

> [!warning] 注意
> 这些类型**不是绝对的**：自己测试时会发现，有时满足上面的条件，type 也会变化，甚至变成 ALL 走全表扫描（原因见 6.4.3 的"数据分布影响"）。type 只是优化器基于成本估算的结果，不是 SQL 写法决定的固定值。

### 6.5.7 其余执行计划字段

| 字段 | 含义 |
|---|---|
| possible_keys | **可能**用到的索引 |
| key | 查询过程中**实际**用到的索引，NULL 表示没用索引 |
| key_len | 用到的索引的字节数，和索引字段的定义长度有关 |
| ref | 连表查询时的连接条件（与索引比较的列或常量） |
| rows | MySQL 预估本次查询需要读取的行数，不一定准确，可作参考 |
| filtered | 返回结果占读取行数的百分比，**越大越好** |
| Extra | 额外信息，很重要，后面用到时再讲 |

- `key_len`：按 `id` 查，索引长度为 4（INT 占 4 字节）；按 `name` 查为 66；按手机号查也有对应的长度。
- `filtered`：比如读了 100 行只返回 1 行，值就是 1%，说明 99% 读到的数据在返回前都被过滤掉了，是无效读取；按主键查询只读 1 行、返回 1 行，值为 100%，性能最高。前面按索引查的几条，这个值都是 100%。

> [!note] 补充
> `key_len` 计算规则（utf8mb4 每字符最多 4 字节）：`INT` 4 字节；`CHAR(n)`/`VARCHAR(n)` 为 n × 4；`VARCHAR` 额外 +2 字节存长度；字段允许 NULL 再 +1。例如 `name VARCHAR(16) NOT NULL` → 16×4+2 = 66。通过 key_len 可以判断联合索引用到了几列（6.4.1 就是用它判断的）。

总结一下，执行计划主要关注：

- **type**：ALL 性能最低、NULL 性能最高，快速判断 SQL 的大致情况；
- **possible_keys、key、key_len**：快速知道 SQL 用了哪个索引、用了几列；
- **rows、filtered**：稍微关注，作为参考；
- **Extra**：后面用到时再讲。

> [!note] 补充
> MySQL 8.0.18+ 提供 `EXPLAIN ANALYZE`，会**真正执行** SQL 并给出每一步的实际耗时与行数；`EXPLAIN FORMAT=TREE` 以树形展示执行计划。

### 6.5.8 索引效率验证

讲了这么久索引，现在用 5000 万行的 `test_data` 亲自感受一下。它目前只有主键索引，`name` 没有索引：

```sql
-- 1. 主键查询：很快
SELECT * FROM test_data WHERE id = 9999;
-- 1 row in set (0.01 sec)

-- 2. 没有索引的 name：全表扫描，一行数据用了 16 秒
SELECT * FROM test_data WHERE name = '用户9999';
-- 1 row in set (16.xx sec)

-- 3. 给 name 建索引（5000 万数据构建索引结构本身要两分多钟）
CREATE INDEX idx_data_name ON test_data(name);

-- 4. 再查：瞬间拿到结果
SELECT * FROM test_data WHERE name = '用户9999';
-- 1 row in set (0.01 sec)
SELECT * FROM test_data WHERE name = '用户49999999';
-- 1 row in set (0.00 sec)

-- 5. 看执行计划
EXPLAIN SELECT * FROM test_data WHERE name = '用户9999';
-- possible_keys: idx_data_name, key: idx_data_name
```

从 16 秒到 0.01 秒，差了好几个数量级，这就是索引对性能的影响。

> [!note] 补充
> 具体耗时与机器配置、Buffer Pool 大小有关，以上数值仅为示意。

## 6.6 SQL 优化实战

### 6.6.1 insert 优化

**① 批量插入**

每条 insert 语句都要与数据库建立连接、传输数据，一条一条插效率低。要插入多条数据，建议用**一条 insert 语句插入多行**；但一次也不建议超过 1000 条，超过的话拆成多条 insert 分批插入。

```sql
-- 不推荐：一条一条插入
INSERT INTO emp(name, age, phone) VALUES ('张三', 20, '17700000101');
INSERT INTO emp(name, age, phone) VALUES ('李四', 21, '17700000102');

-- 推荐：一条 insert 插入多行（每批不超过 1000 条）
INSERT INTO emp(name, age, phone) VALUES
    ('张三', 20, '17700000101'),
    ('李四', 21, '17700000102'),
    ('王五', 22, '17700000103');
```

**② 手动提交事务**

MySQL 默认自动提交事务，执行一条 insert 就开启、提交一次事务，涉及事务的频繁开启和提交。建议执行前手动开启事务，执行多条 insert 后再统一提交。

```sql
START TRANSACTION;
INSERT INTO emp(name, age, phone) VALUES ('赵六', 23, '17700000104'), ('孙七', 24, '17700000105');
INSERT INTO emp(name, age, phone) VALUES ('周八', 25, '17700000106'), ('吴九', 26, '17700000107');
COMMIT;
```

**③ 大批量数据用 LOAD DATA**

百万级、千万级数据用 insert 就很慢了。5000 万数据用 `LOAD DATA` 导入只用了约 2 分钟，用 insert 插入的话得以小时为单位。

```sql
-- MySQL 5.7
LOAD DATA LOCAL INFILE '/root/data.txt' INTO TABLE test_data
FIELDS TERMINATED BY ','      -- 字段分隔符
LINES TERMINATED BY '\n';     -- 行分隔符

-- MySQL 8.0 前面还有两步：
--   1. 连接时加参数：mysql --local-infile -u root -p
--   2. 设置全局参数：SET GLOBAL local_infile = 1;
```

**④ 主键顺序插入**

不管是 insert 还是 load，最好**按主键顺序插入**（id 从小到大）；load 的数据文件里也最好按主键从小到大排列。顺序插入的性能比乱序插入更高，这是由 InnoDB 的数据存储结构决定的。

```text
乱序：8 1 9 21 88 2 4 15 89 5 7 3
顺序：1 2 3 4 5 7 8 9 15 21 88 89
```

### 6.6.2 页分裂与页合并

为什么主键顺序插入更快？先要知道 InnoDB 里数据的组织方式，一句话：**根据主键顺序存放**。表的主键索引就是聚集索引，所有数据都在叶子节点，非叶子节点只起索引作用；叶子节点按主键从小到大（如 12、16、18、25）排列，每个主键下存它对应的行数据。每个节点都存放在**页**里，页大小固定，默认 **16KB**。

**顺序插入**：先插入 id 为 1 的记录，再插 2、3……7；插入第 8 条时第 1 页已满（剩一点空间但不够放一条），就向磁盘申请第 2 页，id 8 写入第 2 页，接着 9、10……14；还有数据就再开新页。InnoDB 的索引结构里，**叶子节点（页）之间维护着双向指针**。

```text
页1 [1 2 3 4 5 6 7]  ⇄  页2 [8 9 10 11 12 13 14]  ⇄  页3 ...
```

**乱序插入 → 页分裂（Page Split）**：已有两个数据页都写满了，现在要插入 id 为 52 的记录。按"根据主键顺序存放"的规则，52 应该放到第 1 页里它该在的位置，而不能直接放进新页末尾，但第 1 页空间已经不够。InnoDB 的做法是：

1. 开辟新的第 3 页；
2. 找到第 1 页 **50%** 的位置，把超过 50% 的那部分数据移动到第 3 页；
3. 把 52 插入第 3 页；
4. 重新调整链表指针：第 1 页 → 第 3 页 → 第 2 页。

```text
插入前：页1 [1 5 18 | 25 30 45]  ⇄  页2 [60 67 89 101 ...]
插入 52 后：
        页1 [1 5 18]  ⇄  页3 [25 30 45 52]  ⇄  页2 [60 67 89 101 ...]
```

这就是页分裂：乱序插入会导致数据移动和页的重新链接，性能比顺序插入低。

**页合并（Page Merge）**：InnoDB 中删除数据并不会在物理层面真正删除，不会立刻从磁盘抹掉，只是给这行记录打一个**删除标记**，有了删除标记的空间就允许被其他记录使用。

当一页中删除的记录多了（比如连续删除 13、12、11 后），这页的可用空间超过了 **50%**——InnoDB 的**页合并阈值（MERGE_THRESHOLD）默认就是 50%**。达到阈值后，InnoDB 会查找相邻页（前一页或后一页），看看能否合并以优化磁盘空间。如果相邻的第 3 页数据满足条件，就把它的数据移动过来；之后再插入数据，接着往后写即可。

### 6.6.3 主键设计原则

1. 插入数据时**尽量顺序插入**，最好给主键设置**自增（AUTO_INCREMENT）**：顺序插入时数据页一个接一个写，乱序插入可能发生页分裂和页合并。
2. **尽量不要用太复杂的值做主键**，比如 UUID（随机生成的字符串，每次都不一样）、身份证号——它们没有顺序，无法保证顺序插入。
3. **尽量降低主键长度**：上面那类值长度也比较长，主键太长会占用过多磁盘空间，导致磁盘 IO 增多（二级索引叶子节点也都存主键）。
4. **尽量不要修改主键**：主键是一条记录的唯一标识，一般也不会改；改了的话索引结构还要重新调整。

```sql
-- 推荐：自增整型主键
CREATE TABLE t_order (
    id       INT PRIMARY KEY AUTO_INCREMENT,
    order_no VARCHAR(32) NOT NULL
);

-- UUID：36 个字符，且每次随机，不适合做主键
SELECT UUID();   -- 输出类似: 6ccd780c-baba-1026-9564-5b8c656024db
```

> [!note] 补充
> 合并阈值可以在建表或建索引时用注释设置，如 `CREATE TABLE t_merge (id INT PRIMARY KEY) COMMENT = 'MERGE_THRESHOLD=45';`。

### 6.6.4 group by 优化

主要研究**索引对分组的影响**。先把 `emp` 的索引都删掉，只留主键索引：

```sql
-- 按职位分组，统计每个职位的人数（分组后 SELECT 后面不能再写 *）
SELECT post, COUNT(*) FROM emp GROUP BY post;

EXPLAIN SELECT post, COUNT(*) FROM emp GROUP BY post;
-- type: ALL, Extra: Using temporary; Using filesort
```

- `Using temporary`：执行分组时临时创建了中间结果，也就是**临时表**，用来帮助完成分组；
- `Using filesort`：文件排序，下一节讲排序时再说。

只要出现 `Using temporary` 或 `Using filesort`，性能就比较低。建一个联合索引：

```sql
CREATE INDEX idx_emp_post_salary_age ON emp(post, salary, age);

EXPLAIN SELECT post, COUNT(*) FROM emp GROUP BY post;
-- key: idx_emp_post_salary_age, Extra: Using index → 性能比之前好

-- 换成按 salary 分组：违背最左前缀法则
EXPLAIN SELECT salary, COUNT(*) FROM emp GROUP BY salary;
-- 用到了索引，但 Extra: Using index; Using temporary; Using filesort → 性能不高

-- 按 post 和 salary 分组（两个字段都一样才分为一组，如两个薪资都是 2400 的销售为一组）
SELECT post, salary, COUNT(*) FROM emp GROUP BY post, salary;
EXPLAIN SELECT post, salary, COUNT(*) FROM emp GROUP BY post, salary;
-- Extra: Using index → 满足最左前缀，没有临时表和文件排序

-- 先用 post 过滤，再按 salary 分组
EXPLAIN SELECT salary, COUNT(*) FROM emp WHERE post = '销售' GROUP BY salary;
-- Extra: Using where; Using index → 没有 Using temporary
```

最后一条虽然按 salary 分组，但 where 中用了 post 过滤，最左边的 post 存在，同样满足最左前缀法则。

结论：分组时可以根据需求建立单列或联合索引来提高效率，同样要遵循最左前缀法则，否则会出现临时表，降低效率。

> [!note] 补充
> `Using filesort` 出现在 5.7 是因为 5.7 的 `GROUP BY` 会隐式按分组列排序。MySQL 8.0 起不再隐式排序，Extra 一般只有 `Using temporary`；需要有序结果时请显式加 `ORDER BY`。

### 6.6.5 order by 优化

MySQL 的排序有两种方式：

| Extra | 含义 | 效率 |
|---|---|---|
| Using index | 通过有序索引顺序扫描，**直接返回有序数据**，不需要额外排序 | 高 |
| Using filesort | 通过索引或全表扫描读取满足条件的记录，再在**排序缓冲区（sort buffer）**中完成排序 | 低 |

只要不是通过索引直接返回排序结果的，都是 filesort 排序——这就是为什么出现 Using filesort 意味着效率低。优化 order by 时，要尽量优化成 **Using index**。

```sql
EXPLAIN SELECT id, salary, age FROM emp ORDER BY salary;
-- Extra: Using filesort
```

再建一个 `(salary, age)` 联合索引：

```sql
CREATE INDEX emp_salary_age_index ON emp(salary, age);

EXPLAIN SELECT id, salary, age FROM emp ORDER BY salary;
-- Extra: Using index → 直接通过索引返回有序数据，没有二次排序

-- 薪资相同时按年龄升序
EXPLAIN SELECT id, salary, age FROM emp ORDER BY salary, age;
-- Extra: Using index
```

**为什么能直接返回有序数据？** 这要从联合索引的结构理解。联合索引和普通索引结构一样，只是每个 key 有两项（salary、age）：**先按 salary 升序存储，salary 相同（比如都是 6800）再按 age 升序**。

```text
(2400, 20) → (2400, 25) → (6800, 19) → (6800, 20) → (8000, 30) → ...
              └─ salary 相同时按 age 升序 ─┘
```

所以正常升序排序，直接按索引扫描出的就是需要的顺序；全部降序时**反向扫描索引**，结果同样直接返回，不用二次排序，所以也是 Using index。

```sql
EXPLAIN SELECT id, salary, age FROM emp ORDER BY salary DESC, age DESC;
-- Extra: Using index（8.0 还会显示 Backward index scan；5.7 没有这个显示，但原理一样）

-- salary 升序、age 降序
EXPLAIN SELECT id, salary, age FROM emp ORDER BY salary ASC, age DESC;
-- Extra: Using index; Using filesort
-- salary 升序直接扫描索引即可，但索引中 age 是升序的，需要对 age 重新排序

-- salary 降序、age 升序：反向扫描得到 salary 降序，但 age 也成了降序，仍要重排
EXPLAIN SELECT id, salary, age FROM emp ORDER BY salary DESC, age ASC;
-- Extra: Using index; Using filesort

-- 交换顺序：age 在前
EXPLAIN SELECT id, salary, age FROM emp ORDER BY age, salary;
-- Extra: Using index; Using filesort → 违背最左前缀法则
```

最后一条虽然 salary 也在，但排序和查询不同：排序时**前面的字段是主要排序字段**，决定大部分数据的顺序；后面的是次要字段，只有前面字段相同时才起作用。所以排序字段的顺序必须和索引一致，否则违背最左前缀法则，出现 Using filesort。

### 6.6.6 降序索引与 sort_buffer_size

联合索引默认都是升序的。能否让某个字段降序？可以，在创建索引时指定，但要 **8.0 之后**才支持。

`SHOW INDEX FROM emp;` 的 `Collation` 列都是 `A`，即 ASC 升序。先在 5.7 上尝试建一个 "salary 升序、age 降序" 的索引：

```sql
-- ad：表示一个升序一个降序；salary 不写默认升序，age 加 DESC
CREATE INDEX idx_emp_salary_age_ad ON emp(salary, age DESC);
SHOW INDEX FROM emp;
-- MySQL 5.7 中 age 的 Collation 显示的仍是 A：降序设置无效
```

换成 8.0 再试：

```sql
USE db1;
CREATE INDEX idx_emp_salary_age_ad ON emp(salary, age DESC);
SHOW INDEX FROM emp;
-- age 的 Collation 为 D：在这个索引里整体按 salary 升序，salary 相同时 age 降序
-- （例如 age 20 排在 19 前面）

EXPLAIN SELECT id, salary, age FROM emp ORDER BY salary ASC, age DESC;
-- key: idx_emp_salary_age_ad, Extra: Using index → 没有 Using filesort，不用二次排序

EXPLAIN SELECT id, salary, age FROM emp ORDER BY salary, age;
-- 选择了之前两个字段都升序的索引，Extra: Using index
```

需要联合索引里一个升序一个降序时，可以选择 8.0，5.7 不支持。

注意：上面这些排序规则都有一个**前提——覆盖索引**。如果换成 `SELECT *`：

```sql
EXPLAIN SELECT * FROM emp ORDER BY salary, age;
-- type: ALL, Extra: Using filesort
-- 走全表扫描，把数据全部查出来后在排序缓冲区里排序（5.7 上效果一样）
```

**order by 优化总结：**

1. 尽量使用**覆盖索引**（很重要，效果刚刚看到了）；
2. 多字段排序遵循**最左前缀法则**；
3. 需要一个升序一个降序时，创建联合索引时指定好排序规则（8.0 以后才支持）；
4. 不可避免出现 filesort、且是大数据量排序时，可适当增大**排序缓冲区** `sort_buffer_size`（默认 256K）。最好还是避免 filesort，避免不了时再考虑调整缓冲区大小。

```sql
SELECT @@sort_buffer_size;
-- 输出: 262144（单位字节，262144 / 1024 = 256K）

-- 和其他系统参数一样，有会话级别和全局级别，例如当前会话调到 1MB：
SET SESSION sort_buffer_size = 1048576;
```

排序时如果 256K 被占满，就会使用磁盘空间排序，性能会非常低。

> [!warning] 注意
> `sort_buffer_size` 是**每个连接**独立分配的，全局调得过大在高并发时会消耗大量内存，一般只在会话级按需调整。

> [!tip] 技巧
> 跨设备复制表可以用命令行完成：`mysqldump -h 192.168.30.172 -u root -p db1 emp > emp.sql` 导出，再在另一台机器上 `mysql -u root -p db1 < emp.sql` 导入。mysqldump 会连同主键与索引一起导出。图形化客户端的"Copy Table to"有时**只复制数据、不复制主键和索引**，复制完要检查一下表结构。

### 6.6.7 limit 深分页优化

使用之前准备的 5000 万行 `test_data`：

```sql
SHOW TABLES;
SELECT COUNT(*) FROM test_data;    -- 50000000

SELECT * FROM test_data LIMIT 0, 10;
-- 返回的竟然不是 id 1~10？
EXPLAIN SELECT * FROM test_data LIMIT 0, 10;
-- key: idx_data_name → 用了 name 索引，返回的是按 name 排序后的前 10 条
```

前面给 name 建过索引，优化器选择了它。不想用它的话可以加 SQL 提示，或者直接删掉：

```sql
DROP INDEX idx_data_name ON test_data;

SELECT * FROM test_data LIMIT 0, 10;          -- 第 1 页，正常了，速度很快
SELECT * FROM test_data LIMIT 10, 10;         -- 第 2 页
SELECT * FROM test_data LIMIT 10000000, 10;   -- 2 秒多
SELECT * FROM test_data LIMIT 40000000, 10;   -- 9 秒多
```

**越往后分页耗时越长**：取 4000 万往后的 10 条，需要先排序前 40000010 条记录，最后只返回 40000000 ~ 40000010 之间的记录，前面的全部丢弃。

优化思路：**覆盖索引 + 子查询**。

```sql
-- 1. 只查 id：走覆盖索引
SELECT id FROM test_data LIMIT 40000000, 10;   -- 8 秒多（之前 9 秒多）

-- 2. 想用 IN 子查询取整行：报错
SELECT * FROM test_data WHERE id IN (SELECT id FROM test_data LIMIT 40000000, 10);
-- ERROR 1235 (42000): This version of MySQL doesn't yet support 'LIMIT & IN/ALL/ANY/SOME subquery'
-- MySQL 不支持在 IN / ALL / ANY / SOME 后的子查询中使用 LIMIT

-- 3. 把子查询结果当成一张表，用连表查询
SELECT d.*
FROM test_data d,
     (SELECT id FROM test_data LIMIT 40000000, 10) t
WHERE d.id = t.id;                               -- 8 秒，比 9 秒多快了一点
```

这里差距不大，是因为 `test_data` 一条记录只有两个字段；如果是字段多、比较复杂的表，差距会更大。

> [!tip] 技巧
> 按主键翻页时还可以记住上一页最后一条的 id，用 `SELECT * FROM test_data WHERE id > 40000000 ORDER BY id LIMIT 10;`，直接通过主键索引定位，几乎不受页码影响。这叫"游标分页"，比 `LIMIT 偏移量` 快得多。

### 6.6.8 count 优化

`COUNT` 是聚合函数，用来统计数据量。

- **InnoDB**：执行 count 时要把数据**一行一行读出来再计数**，效率较慢，目前也没有特别好的优化策略。真要优化，可以借助第三方工具自己计数，比如 Redis：插入数据时计数加 1，删除时减 1。但这种方式比较麻烦。
- **MyISAM**：把表的总行数直接存在磁盘上，count 时直接返回，效率很高；但前提是**没有过滤条件**，有条件的话 MyISAM 也很慢。

count 有几种写法，`COUNT(*)`、`COUNT(主键)`、`COUNT(字段)`，还有 `COUNT(数字)`。注意 **`COUNT(字段)` 不统计 NULL 值**：

```sql
SELECT * FROM emp;              -- post 这一列有一个 NULL
SELECT COUNT(post) FROM emp;    -- 29：不统计 NULL
SELECT COUNT(id) FROM emp;      -- 30：主键不可能为 NULL
SELECT COUNT(*) FROM emp;       -- 30

-- count(数字)：0、1、10、-5 都可以，结果都是 30
SELECT COUNT(0) FROM emp;       -- 30
SELECT COUNT(1) FROM emp;       -- 30
SELECT COUNT(-5) FROM emp;      -- 30
```

`COUNT(数字)` 会为查到的每一条记录放一个数字进去，累加时发现它是数字、不是 NULL，计数就加 1。

既然 count 做不了什么优化，那这四种写法哪种性能相对好一点？

| 写法 | InnoDB 的处理方式 |
|---|---|
| `COUNT(字段)` | 先判断字段有无 NOT NULL 约束。没有：遍历整张表，取出每行字段值，判断是否为 NULL，不为 NULL 才计数累加；有：同样遍历整张表取出每行字段值，但不用再判断 NULL，直接累加 |
| `COUNT(主键)` | 遍历整张表，取出每行主键，主键不可能为 NULL，取出一个就加 1 |
| `COUNT(数字)` | 遍历整张表但**不取值**，每遍历一行就用一个数字作为该行的值，直接累加 |
| `COUNT(*)` | 与 `COUNT(数字)` 差不多，也不取值、直接累加，但 InnoDB 还专门做了优化 |

效率：**`COUNT(字段)` < `COUNT(主键)` < `COUNT(数字)` ≈ `COUNT(*)`**。前两种需要取值，后两种不需要取值；`COUNT(*)` 稍好一点。所以以后**尽量使用 `COUNT(*)`**。

> [!note] 补充
> 只需要近似值时，可以用 `SHOW TABLE STATUS LIKE 'test_data';` 中的 `Rows`（估算值），速度很快但不精确。

### 6.6.9 update 优化：行锁与表锁

用两个会话（两个窗口）演示。InnoDB 有三大特性：外键、事务、**行级锁**。在默认隔离级别下，按 id 更新一条记录时，会把这条记录锁住：

```sql
-- ===== 会话 1 =====
BEGIN;
UPDATE emp SET name = '曹操' WHERE id = 1;    -- 成功，但还没提交

-- ===== 会话 2 =====
BEGIN;
UPDATE emp SET name = '张良' WHERE id = 1;    -- 卡住：这一行被会话 1 锁住了

-- ===== 会话 1 =====
COMMIT;                                        -- 提交后，会话 2 才能修改成功
-- 会话 2 COMMIT 后，id=1 的名字变成"张良"
```

```sql
-- 两边改不同的行：畅通无阻，说明是行锁
-- ===== 会话 1 =====
BEGIN;
UPDATE emp SET name = '刘备' WHERE id = 1;
-- ===== 会话 2 =====
BEGIN;
UPDATE emp SET name = '张良' WHERE id = 2;    -- 不阻塞
-- 两边分别 COMMIT
```

但如果更新条件用的字段**没有索引**：

```sql
-- ===== 会话 1 =====
BEGIN;
UPDATE emp SET name = '曹操' WHERE phone = '17700000002';   -- 这是 id=2 的手机号

-- ===== 会话 2 =====
BEGIN;
UPDATE emp SET name = '曹操' WHERE id = 1;    -- 改的不是同一条记录，却被锁住了！
```

原因：会话 1 过滤用的 phone **没有索引**，加的就不是行锁而是**表锁**，把整张表都锁了，会话 2 自然改不了其他记录；只有会话 1 提交、表锁释放后，会话 2 才能修改。

解决：**更新数据一定要根据有索引的字段来更新**。给 phone 建索引：

```sql
CREATE INDEX idx_emp_phone ON emp(phone);

-- 再试一次（条件和刚才一样）
-- ===== 会话 1 =====
BEGIN;
UPDATE emp SET name = '关羽' WHERE phone = '17700000002';
-- ===== 会话 2 =====
BEGIN;
UPDATE emp SET name = '刘备' WHERE id = 1;    -- 不再阻塞，又变回行锁
```

原因在于：**InnoDB 的行锁是针对索引加的锁，不是针对记录加的锁**，而且这个索引不能失效。没有索引或者索引失效，行锁就会升级为表锁。

> [!warning] 注意
> 测试时如果频繁遇到表锁，图形化客户端可能会自动帮你创建索引。如果刚开始会被锁、后来突然不锁了，就去看一下表的索引，可能是客户端自动创建的。
>
> 严格说，无索引时 InnoDB 会对扫描到的所有记录及间隙加临键锁，效果等同于锁住整张表。锁等待超时由 `innodb_lock_wait_timeout`（默认 50 秒）控制。

## 本章小结

- 索引是帮助 MySQL 高效获取数据的有序数据结构，避免全表扫描；代价是降低增删改效率、占用磁盘空间。索引在存储引擎层实现：B+Tree（最常用）、Hash、Full-text、R-Tree。
- 数据结构演进：二叉搜索树顺序插入会退化成链表；红黑树能自平衡但仍是二叉树，数据量大时层级深；B-Tree 多路降低树高，数据挂在每个 key 下；B+Tree 数据只在叶子节点、叶子形成链表；InnoDB 的 B+Tree 叶子为双向链表，一个节点就是一个 16KB 的页，页是磁盘管理的最小单元。
- 高度为 3 的 B+Tree（INT 主键、每行 1KB）约能存 4 千多万行，只需 3 次磁盘 IO（约 48KB）。
- 功能分类：主键、唯一、常规、全文；存储分类：聚集索引（叶子存行数据，只有一个）与二级索引（叶子存主键，可有多个）。没有主键时第一个唯一索引作聚集索引，都没有才用隐藏的 row_id。
- 先查二级索引拿主键，再到聚集索引取整行，称为回表查询；`SELECT` 的列在索引里全都有就是覆盖索引，不回表（Extra 显示 `Using index`）。
- 语法：`CREATE [UNIQUE|FULLTEXT] INDEX ... ON ...`、`SHOW INDEX FROM ...`、`DROP INDEX ... ON ...`；中文全文索引需 `WITH PARSER ngram`，用 `MATCH ... AGAINST` 查询；联合索引的字段顺序由 `Seq_in_index` 体现。
- 联合索引遵循最左前缀法则，跳过的列之后索引失效；范围查询（`>`、`<`）右侧的列失效，改用 `>=`、`<=`。
- 索引失效：索引列运算、头部模糊匹配、字符串不加引号（隐式类型转换）、`or` 一侧无索引；查询数据占表的大部分时优化器会主动放弃索引。
- SQL 提示：`use index` 建议、`ignore index` 忽略、`force index` 强制。
- 选择性 = 不重复值个数 / 总记录数；前缀索引 `字段(n)` 查询后还要二次校验，不能用于覆盖索引和排序。
- 性能分析：执行频次 `SHOW GLOBAL STATUS`；慢查询日志 `slow_query_log` 只有全局级别，`long_query_time` 会话和全局都有，写进 `/etc/my.cnf` 的 `[mysqld]` 才永久生效；profile 用 `SET profiling = 1` → `SHOW PROFILES` → `SHOW PROFILE [CPU] FOR QUERY n`。
- `explain` 重点看 type（由差到好 `ALL < index < range < ref < eq_ref < const < system < NULL`）、possible_keys / key / key_len，参考 rows / filtered，Extra 判断是否回表、是否 filesort / temporary。
- insert：一条 insert 插多行（每批不超过 1000 条）、手动提交事务、大批量用 `LOAD DATA`、按主键顺序插入。乱序插入导致页分裂，删除使页可用空间超过 50%（MERGE_THRESHOLD）时触发页合并。
- group by / order by：利用索引并满足最左前缀，避免 `Using temporary` 与 `Using filesort`；排序要配合覆盖索引；一升一降可在 8.0 建降序索引；必要时增大 `sort_buffer_size`（默认 256K）。
- limit：深分页用"覆盖索引 + 子查询（当作表连接）"，`IN` 子查询中不能用 `LIMIT`，按主键翻页可用游标法。
- count：`COUNT(字段)` < `COUNT(主键)` < `COUNT(数字)` ≈ `COUNT(*)`，尽量用 `COUNT(*)`；`COUNT(字段)` 不统计 NULL。
- update：根据有索引的字段更新，否则行锁升级为表锁。

## 练习

1. 为什么 InnoDB 使用 B+Tree 而不是 B-Tree 作为索引结构？
2. 一张 InnoDB 表没有定义主键，也没有任何唯一索引，它有聚集索引吗？
3. 联合索引 `(a, b, c)`，以下查询分别用到了哪几列？① `WHERE a=1 AND c=3` ② `WHERE b=2 AND c=3` ③ `WHERE a=1 AND b>2 AND c=3` ④ `WHERE c=3 AND b=2 AND a=1`
4. `SELECT * FROM emp WHERE phone = 17700000001;` 为什么没走索引？如何修正？
5. `EXPLAIN` 结果中 `type = ALL`、`type = ref`、`type = const` 分别说明什么？
6. 如何开启慢查询日志并设置阈值为 1 秒，且要求服务重启后依然生效？
7. 为什么推荐自增主键，而不推荐 UUID 做主键？
8. 写出对 `test_data` 查询第 3000 万条开始的 10 条记录的优化 SQL。
9. `post` 列有 1 个 NULL、共 30 行，`COUNT(*)`、`COUNT(1)`、`COUNT(id)`、`COUNT(post)` 结果各是多少？哪个效率最高？
10. `emp` 有联合索引 `(salary, age)`，`SELECT id, salary, age FROM emp ORDER BY salary ASC, age DESC;` 会出现 filesort 吗？在 MySQL 8.0 中如何优化？

<details><summary>参考答案</summary>

1. 页大小固定，B+Tree 非叶子节点不存数据，一页能存更多 key 和指针，相同数据量下树更矮、磁盘 IO 更少；所有查询都要走到叶子节点，效率稳定；叶子节点形成（双向）链表，便于范围查询与排序。
2. 有。InnoDB 会自动生成隐藏的 row_id 作为聚集索引，聚集索引无论如何都存在，因为它要存放真正的数据。
3. ① 只用到 a（跳过 b，c 失效）；② 用不到（缺最左列 a）；③ 用到 a、b（b 为范围查询，c 失效，可改为 `b>=2`）；④ 用到 a、b、c（与书写顺序无关）。
4. phone 是字符串类型，不加引号会发生隐式类型转换，导致索引失效。修正为 `WHERE phone = '17700000001'`。
5. `ALL`：全表扫描，没有使用索引；`ref`：使用非唯一索引等值查询；`const`：根据主键或唯一索引等值查询。
6. 编辑 `/etc/my.cnf`，在 `[mysqld]` 下添加 `slow_query_log = 1` 与 `long_query_time = 1`，然后 `systemctl restart mysqld`。（8.0 也可用 `SET PERSIST slow_query_log = ON; SET PERSIST long_query_time = 1;`）
7. 自增主键短、顺序插入，数据页一个接一个写，不会产生页分裂；UUID 无序且长，插入时容易页分裂，占用磁盘空间大、磁盘 IO 多。
8.

```sql
SELECT d.*
FROM test_data d,
     (SELECT id FROM test_data LIMIT 30000000, 10) t
WHERE d.id = t.id;
```

9. 分别为 30、30、30、29。`COUNT(*)` 效率最高（`COUNT(1)` 与它差不多），推荐使用 `COUNT(*)`。
10. 会出现 `Using index; Using filesort`，因为索引中 age 是升序的，需要对 age 重新排序。8.0 中可建降序索引：`CREATE INDEX idx_emp_salary_age_ad ON emp(salary, age DESC);`，并保持覆盖索引（不要 `SELECT *`）。

</details>
