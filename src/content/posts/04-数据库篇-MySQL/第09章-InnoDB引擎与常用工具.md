---
title: "数据库 MySQL 篇 · 第 9 章：InnoDB引擎与常用工具"
slug: python-mysql-09
published: 2026-10-21
updated: 2026-10-21
description: "深入 InnoDB 的存储结构与运行机制，理解 redo log、undo log 如何实现事务的持久性与原子性，吃透 MVCC（多版本并发控制）的三大组成与 ReadView 访问规则；最后整理 MySQL 常用的命令行工具，重点掌握 mysqldump 的备份与恢复。"
tags: ["数据库 MySQL 篇"]
category: 数据库
draft: false
lang: zh_CN
---

上一章：[数据库 MySQL 篇第 8 章：锁](/posts/python-mysql-08/) · [课程目录](/posts/python-course/) · 下一章：[前端 HTML 与 CSS 篇第 1 章：前端基础与HTML核心](/posts/web-htmlcss-01/)

---

> 本章内容：深入 InnoDB 的存储结构与运行机制，理解 redo log、undo log 如何实现事务的持久性与原子性，吃透 MVCC（多版本并发控制）的三大组成与 ReadView 访问规则；最后整理 MySQL 常用的命令行工具，重点掌握 mysqldump 的备份与恢复。

## 9.1 InnoDB逻辑存储结构

我们前面学过表、索引、事务、锁，但一直在 SQL 层面打转。这一节先下沉到 InnoDB 底层，看看数据到底是怎么组织的。

### 9.1.1 五层结构

InnoDB 的逻辑存储结构自顶向下分为五层：

```text
表空间(Tablespace) → 段(Segment) → 区(Extent) → 页(Page) → 行(Row)
```

**表空间（tablespace）**：一个表空间对应一个 `.ibd` 文件，用来存储记录、索引等数据。不知道数据放在哪时，可以查 MySQL 配置文件的 `datadir`：

```bash
cat /etc/my.cnf | grep datadir    # 例如 datadir=/var/lib/mysql
cd /var/lib/mysql/db1
ls
# dept.ibd  emp.ibd ...   每个 .ibd 就是一个表空间
```

数据目录里还有几类文件，了解即可：

- `.frm` 是表结构文件，**8.0 之后已合并到 `.ibd` 中**；
- 以 `fts` 开头的 `.ibd` 是全文索引（Full-Text Search）相关文件；
- 以 `.TRG`、`.TRN` 结尾的是触发器相关文件（5.7）。

**段（segment）**：分为数据段、索引段、回滚段。InnoDB 是索引组织表，数据段就是 B+Tree 的叶子节点，索引段就是 B+Tree 的非叶子节点。段的作用是管理多个区。

**区（extent）**：每个区大小为 **1MB**。InnoDB 默认页大小为 16KB，所以**一个区里有 64 个连续的页**。

**页（page）**：InnoDB 磁盘管理的**最小单元**。基于索引扫描时，每一次 IO 操作读取的就是一个页的数据。为保证页的连续性，InnoDB 每次从磁盘申请 **4~5 个区**。

**行（row）**：除了用户定义的字段，InnoDB 还会给每行加上隐藏字段，比如 `Trx_id`（最后一次修改该记录的事务 ID）和 `Roll_pointer`（回滚指针，通过它可以找到增删改之前的数据）。这两个字段在 9.6 节讲 MVCC 时会详细展开。

### 9.1.2 常用参数

页大小可以通过变量查看，默认 16384 字节，即 16KB：

```sql
SHOW VARIABLES LIKE 'innodb_page_size';   -- 16384
```

> [!note] 补充
> 页大小在 MySQL 初始化后一般不可修改，且必须在初始化前通过 `innodb_page_size` 指定。它决定了区的大小（64 × 页大小），页变大区也会跟着变大。

## 9.2 InnoDB内存结构

InnoDB 的架构分为左右两部分，左边是**内存结构**，右边是**磁盘结构**（以 8.0 为准，5.7 与它差异不大）。

| 内存结构（In-Memory Structures） | 磁盘结构（On-Disk Structures） |
|---|---|
| Buffer Pool（缓冲池） | System Tablespace（系统表空间） |
| Adaptive Hash Index（自适应哈希索引） | File-Per-Table Tablespaces（独立表空间） |
| Change Buffer（更改缓冲区） | General Tablespaces（通用表空间） |
| Log Buffer（日志缓冲区） | Undo Tablespaces（撤销表空间） |
| | Temporary Tablespaces（临时表空间） |
| | Doublewrite Buffer Files（双写缓冲区） |
| | Redo Log（重做日志） |

### 9.2.1 缓冲池 Buffer Pool

**缓冲池（Buffer Pool）是内存结构中占比最大的一块**。如果 MySQL 独占一台服务器，这台服务器 80% 的内存可能都会分给它。

缓冲池是主内存中的一块区域，缓存磁盘上经常操作的数据。执行增删改查时：

1. 先操作缓冲池中的数据；
2. 缓冲池中没有，先从磁盘加载到缓冲池；
3. 再以一定频率刷新到磁盘。

这样就**减少了磁盘 IO，加快处理速度**。为什么非要这样绕一圈？如果每次都直接操作磁盘，会产生大量磁盘 IO；复杂业务里这些多是**随机 IO**，需要频繁寻址，效率很低。先操作内存、到适当时机再刷盘，是典型的用空间换时间。

**缓冲池以页为单位，底层用链表管理**。页有三种状态：

| 类型 | 说明 |
|---|---|
| free page | 空闲页：申请了这块内存空间，但还没有使用 |
| clean page | 干净页：被使用了，但数据没被修改过 |
| dirty page | 脏页：被使用且数据被修改过，还没刷新到磁盘，与磁盘数据不一致 |

"按一定频率刷新到磁盘"刷的就是**脏页**，因为只有脏页的数据被修改了。

```sql
SHOW VARIABLES LIKE 'innodb_buffer_pool_size';   -- 默认 134217728 字节（128MB）
```

> [!note] 补充
> 缓冲池使用改进的 LRU（Least Recently Used，最近最少使用）算法，把链表分为 young 区和 old 区，防止全表扫描这类一次性大量读取把热点数据挤出缓冲池。

### 9.2.2 更改缓冲区 Change Buffer

**更改缓冲区（Change Buffer）只针对非唯一的二级索引页**——注意是二级索引页，不是数据页。**唯一索引和主键索引不会使用它**。

为什么需要它？聚集索引通常按主键顺序插入，而二级索引通常是非唯一的，插入顺序相对随机；修改二级索引会影响到索引树中**不相邻**的二级索引页（聚集索引的主键一般不会修改）。如果每次都把页从磁盘读进缓冲池再修改，会产生大量随机 IO。

所以对二级索引的增删改，**如果缓冲池中没有对应的页**，可以先把变更内容放在 Change Buffer；等下次读取该页时再**合并（merge）**到缓冲池对应的索引页，最后在合适的时机把合并后的页刷新到磁盘。

> [!note] 补充
> MySQL 5.x 中它叫 Insert Buffer。唯一索引不能用 Change Buffer，是因为插入前必须读取索引页判断是否违反唯一约束——页已经读进内存了，就没必要缓冲了。

### 9.2.3 自适应哈希索引 Adaptive Hash Index

哈希索引的等值查询效率极高。InnoDB 会监控对表上各索引页的查询，**如果发现建立哈希索引能提高查询速度，就自动建立**，不需要人工操作。

它有一个开关，可以查看或关闭：

```sql
SHOW VARIABLES LIKE '%hash_index%';   -- innodb_adaptive_hash_index = ON
```

### 9.2.4 日志缓冲区 Log Buffer

**日志缓冲区（Log Buffer）保存要写入磁盘的日志数据**，包括 redo log、undo log（9.4 节和 9.5 节详细讲）。默认大小 16MB，写日志时先保存到缓冲区，再定期刷新到磁盘。批量增删改时如果缓冲区不够用，可以适当调大（用修改全局变量的方式即可）。

```sql
SHOW VARIABLES LIKE '%log_buffer_size%';          -- 16777216 字节，即 16MB
SHOW VARIABLES LIKE '%flush_log_at_trx_commit%';  -- 默认 1
```

`innodb_flush_log_at_trx_commit` 控制**日志从缓冲区刷新到磁盘的时机**，三个取值：

| 值 | 含义 | 风险 |
|---|---|---|
| 1（默认） | 每次事务提交时把日志**写入并刷新**到磁盘 | MySQL 崩溃、系统崩溃、断电都不会丢失已提交数据 |
| 0 | 每秒把日志写入并刷新到磁盘一次 | MySQL 崩溃、系统崩溃或断电，都可能丢失 1 秒的数据 |
| 2 | 每次事务提交后**写入**日志，每秒**刷新**到磁盘一次 | MySQL 崩溃不丢数据；系统崩溃或断电仍可能丢 1 秒 |

**"写入"和"刷新"是两个动作**：写文件时操作系统有缓存机制，写入不一定立刻落到磁盘，想立即落盘需要调用 flush（与 Python 中文件操作的 `flush` 同理）。

所以 0 和 2 都有风险，MySQL 默认用最安全的 1。

## 9.3 InnoDB磁盘结构

### 9.3.1 系统表空间与独立表空间

**系统表空间（System Tablespace）**：它是**更改缓冲区的存储区域**，用来保证更改缓冲区数据的安全（这是 8.0 之后重新规划的；8.0 之前双写缓冲区等也在系统表空间里）。如果建表时不使用独立表空间或通用表空间，表的数据和索引也会存在系统表空间中。

```sql
SHOW VARIABLES LIKE 'innodb_data_file_path';   -- ibdata1:12M:autoextend
```

`ibdata1` 就是系统表空间对应的磁盘文件，默认 12MB，`autoextend` 表示按需自动扩展。文件位于数据目录：

```bash
cd /var/lib/mysql
ls      # 可以看到 ibdata1，以及各个数据库目录
```

**独立表空间（File-Per-Table Tablespaces）**：每张表一个独立的表空间文件。开关默认开启；如果关闭，新建的表会存到系统表空间里。开启后每创建一张表就对应创建一个 `.ibd` 文件，里面存储该表的结构、数据和索引（8.0 之前表结构是独立的 `.frm` 文件）。

```sql
SHOW VARIABLES LIKE 'innodb_file_per_table';   -- ON
```

### 9.3.2 通用表空间

**通用表空间（General Tablespaces）**：默认不存在，需要自己用 `CREATE TABLESPACE` 创建，建表时再指定使用它。

```sql
-- 创建通用表空间：文件名要加引号；不指定 ENGINE 时默认 InnoDB
CREATE TABLESPACE ts_data ADD DATAFILE 'mydata.ibd' ENGINE = InnoDB;
-- 执行后数据目录下多了 mydata.ibd

USE db1;
-- 建表时用 TABLESPACE 指定表空间
CREATE TABLE ts_user (
    id   INT,
    name VARCHAR(16)
) TABLESPACE ts_data;
-- 进入 db1 目录会发现并没有 ts_user.ibd：表使用了指定的表空间，不会新建表空间文件

-- 多张表可以共用一个通用表空间
CREATE TABLE ts_user2 (
    id   INT,
    name VARCHAR(16)
) TABLESPACE ts_data;
```

> [!note] 补充
> 删除通用表空间前需先删除其中的表：`DROP TABLE ts_user, ts_user2;` 之后再 `DROP TABLESPACE ts_data;`。

### 9.3.3 撤销表空间与临时表空间

**撤销表空间（Undo Tablespaces）**：MySQL 初始化时自动创建两个默认的 undo 表空间，用来存储 undo log（事务回滚日志），记录正在进行的事务所做的修改。需要回滚事务或把数据库恢复到先前状态时，InnoDB 就用其中的回滚日志来撤销修改。对应磁盘文件 `undo_001`、`undo_002`。

- **MySQL 8.0 之前，undo log 默认存放在系统表空间中**。若 5.7 想把它独立出来，必须在安装好之后、**第一次启动之前**修改配置文件，加上 `innodb_undo_tablespaces = 2`；启动过一次之后再配置，MySQL 会直接报错起不来。8.0 之后撤销表空间默认就是独立的，一般不需要折腾。
- 这两个文件是**循环使用**的：undo log 没必要永久存储，事务提交后（且不再被需要时）对应的 undo log 就没必要存在了。

**临时表空间（Temporary Tablespaces）**：存储用户创建的临时表等数据，对应文件 `ibtmp1`。

### 9.3.4 双写缓冲区

**双写缓冲区（Doublewrite Buffer Files）**：缓冲池中的脏页在一定时机刷新到磁盘，**刷新之前会先把数据页写入双写缓冲区文件**，便于系统异常时恢复数据。对应 `#ib_16384_0.dblwr`、`#ib_16384_1.dblwr` 两个文件。

为什么要多写这一次？脏页刷盘是**以页为单位原地更新**的。如果刷新过程中系统崩溃或断电，磁盘上的这个数据页可能只写了一半而损坏，仅靠 redo log 无法恢复。先写双写缓冲区后：即便刷脏页时断电，也能从双写缓冲区恢复；即便写双写缓冲区时断电，原来的数据页也是完好的。多写一次损失一点性能，换来的是数据安全性。

在 MySQL 5.7 的架构图中，双写缓冲区和 undo log 都在系统表空间里；8.0 中它们都被拆分出来了。

### 9.3.5 重做日志 redo log

**重做日志（redo log）记录事务提交时数据页的物理修改，事务的持久性依赖它**。它包含两部分：

- 重做日志缓冲（redo log buffer）：在内存中，即前面讲的 Log Buffer；
- 重做日志文件（redo log file）：在磁盘中。

事务提交后，所有修改信息都会存到重做日志中，用于刷新脏页到磁盘发生错误时恢复数据。redo log 也是**循环使用**的：它主要是为了防止刷脏页出错，只要脏页刷新成功，对应的 redo log 就没有存在的意义了，会定期清理。

```bash
# MySQL 5.7（8.0.30 之前）：两个重做日志文件
cd /var/lib/mysql
ll -h        # ll 是 ls -l 的缩写；-h（human readable）自动用 K/M 显示大小
# ib_logfile0  48M
# ib_logfile1  48M     并非写满 48M，而是直接预留 48M 空间
```

```sql
-- 5.7：单个 redo 文件大小（字节，换算为 48MB）
SHOW VARIABLES LIKE 'innodb_log_file_size';

-- 8.0.30 之后：不再使用 ib_logfile0/1，改为数据目录下的 #innodb_redo 文件夹
-- 默认总空间 100MB
SHOW VARIABLES LIKE 'innodb_redo_log_capacity';
```

不管 8.0.30 之前还是之后，这两个参数都可以在配置文件中修改后重启 MySQL 生效，但一般没必要改。

## 9.4 后台线程

内存结构中的数据是怎么刷新到磁盘的？靠**后台线程**。主要分为四类：

| 线程 | 职责 |
|---|---|
| **Master Thread** | 核心后台线程，负责调度其他线程；把缓冲池中的数据**异步**刷新到磁盘，包括脏页刷新、合并插入缓存等 |
| **IO Thread** | InnoDB 大量使用异步 IO（AIO）处理 IO 请求，IO Thread 主要负责这些 IO 请求的回调，如读写操作 |
| **Purge Thread** | 清理过期事务，回收已提交事务的 undo log（提交后 undo log 基本用不到了） |
| **Page Cleaner Thread** | 协助 Master Thread 刷新脏页到磁盘，减轻 Master Thread 的压力，减少阻塞 |

可以用一条 SQL 大致查看：

```sql
SHOW VARIABLES LIKE '%thread%';
-- innodb_purge_threads     4   Purge Thread 有 4 个
-- innodb_read_io_threads   4   负责后台读取数据
-- innodb_write_io_threads  4   负责后台写入数据
-- innodb_ddl_threads       4   负责处理 DDL 操作（8.0 新增）
```

5.7 与 8.0 在线程数量上有些区别，不影响理解。

> [!note] 补充
> `SHOW ENGINE INNODB STATUS\G` 的 FILE I/O 段可以看到各 I/O 线程的实时状态。`\G` 表示把结果按列纵向展开显示，常用于查看这种长文本输出。

## 9.5 事务原理：redo log与undo log

### 9.5.1 ACID 的实现分工

**事务**是一组操作的集合，这组操作要么同时成功、要么同时失败，是不可分割的工作单位。它的四大特性 ACID（Atomicity 原子性、Consistency 一致性、Isolation 隔离性、Durability 持久性）可分为两组：

- **原子性、一致性、持久性**：依靠两份日志 **redo log** 和 **undo log** 实现；
- **隔离性**：依靠 InnoDB 的**锁机制**和 **MVCC** 实现。

锁在前面已经讲过，MVCC 是 9.6 节的内容。先看这两份日志。

### 9.5.2 redo log 的工作流程

1. 客户端发起事务操作，比如执行一条 UPDATE；
2. 操作的是缓冲池中的数据页；缓冲池没有对应数据时，由后台线程从磁盘读取并缓存到缓冲池；
3. 更新的是缓冲池中的数据页，它变成脏页，过一段时间后才由后台线程刷新到磁盘。

**问题来了**：如果事务已经提交、也已告诉用户提交成功，但之后脏页往磁盘刷时出错了，持久性就没有保障。

**redo log 登场**：修改缓冲池中的数据后，先把修改内容记录在 **redo log buffer** 中；**事务提交时**，把 redo log buffer 中的数据刷新到磁盘的 **redo log file**。之后刷新脏页如果出错，就可以通过 redo log 恢复，因为它记录了这次数据的变化。

```text
UPDATE  → 修改 Buffer Pool 中的页（脏页）+ 记录到 redo log buffer
COMMIT  → redo log buffer 刷到磁盘 redo log file（顺序写）
稍后    → 后台线程把脏页刷到 .ibd（随机写）；成功后对应 redo log 失去意义，定期清理
出错时  → 用 redo log 恢复
```

### 9.5.3 为什么不直接刷数据页

**为什么不在提交时直接把数据刷到磁盘？** 看似多了一步 redo log 更麻烦，其实不然：

- 事务中操作的记录基本分布在**随机的数据页**上，直接刷盘会产生大量**随机磁盘 IO**，性能很低；
- redo log 是日志文件，**追加写**，属于**顺序磁盘 IO**，性能高很多。

等过一段时间再把脏页刷盘。这样既保证了持久性，又避免了频繁的随机 IO。这种"**先写日志、再写数据**"的机制叫 **WAL（Write-Ahead Logging，预写式日志）**。

> [!note] 补充
> redo log 是 InnoDB 引擎层的**物理日志**；binlog 是 Server 层的**逻辑日志**，用于主从复制和数据恢复。两者都要写，所以提交时要保证它们一致，这就是后面讲到的两阶段提交。

与双写缓冲区的关系：redo log 只记录了数据变更的部分，而脏页刷盘是以页为单位**原地更新**的。如果刷新过程中系统崩溃或断电，磁盘上的数据页可能损坏，仅靠 redo log 无法恢复——这正是 9.3.4 中双写缓冲区存在的理由。

> [!warning] 注意
> redo log 保证的是"**已提交**的事务不会丢"，它并不保证未提交事务的数据不落盘。别把 redo log 和 binlog 混为一谈：前者是物理日志、循环写、InnoDB 私有；后者是逻辑日志、追加写、Server 层共有。

### 9.5.4 undo log 的作用与区别

**回滚日志（undo log）** 有两个作用：

1. 记录数据被修改前的内容，提供回滚操作，保障事务的**原子性**；
2. 用于 **MVCC**：依赖 undo log 找到对应的历史版本。

redo log 记录的是**物理日志**（做了什么修改就记录什么内容）；undo log 记录的是**逻辑日志**：

- 执行 insert 时，undo log 记录一条对应的 delete；
- 执行 delete 时，记录一条对应的 insert；
- 执行 update 时，记录一条相反的 update。

目的就是记录数据被修改前的状态，执行 rollback 时从 undo log 读取对应内容进行回滚。undo log 在事务执行时产生；**事务提交时并不会立即删除**，还要检查 MVCC 是否会用到，确认没用才删除。

| | redo log | undo log |
|---|---|---|
| 日志类型 | 物理日志（记录数据页的物理修改） | 逻辑日志（记录反向操作） |
| 保证的特性 | 持久性 | 原子性、并支撑 MVCC |
| 写入时机 | 事务提交时刷入磁盘 | 事务执行时产生，与修改操作配对 |
| 删除时机 | 脏页刷盘成功后定期清理 | insert 的提交后即可删，update/delete 的要等 MVCC 不再需要 |
| 文件 | `ib_logfile0/1` 或 `#innodb_redo` | `undo_001`、`undo_002` |

## 9.6 MVCC

### 9.6.1 当前读与快照读

**MVCC（Multi-Version Concurrency Control，多版本并发控制）** 维护一个数据的多个版本，使读写操作没有冲突。在讲具体实现前，先分清两种读法。

**当前读**：读取记录的**最新版本**，读取时要保证其他并发事务不能修改当前记录，所以会对读取的记录**加锁**。

- `SELECT ... LOCK IN SHARE MODE`（共享锁）、`SELECT ... FOR UPDATE`（排他锁）是当前读；
- `INSERT`、`UPDATE`、`DELETE` 本身就带锁，读取时也是当前读。

演示（默认 RR 隔离级别，两个客户端都开启事务）：

```sql
-- 客户端 A                                    -- 客户端 B
BEGIN;                                         BEGIN;
SELECT * FROM dept;   -- id=1 的 name 为 总经办
                                               UPDATE dept SET name = '公关部' WHERE id = 1;
SELECT * FROM dept;   -- 总经办（B 未提交，读不到）
                                               COMMIT;
SELECT * FROM dept;   -- 仍是 总经办：B 已提交并持久化，但 A 读不到
                     -- 说明普通 select 不是当前读
SELECT * FROM dept LOCK IN SHARE MODE;   -- 公关部：加锁后是当前读，读到最新数据
COMMIT;
```

**快照读**：普通的 `SELECT`（不加锁）就是快照读，也叫**非阻塞读**，读取的是记录数据的**可见版本**，有可能是历史数据。不同隔离级别下的情况不同：

- **READ COMMITTED（RC）**：每次 select 都生成一个快照读，因为每次读的快照不同，所以会出现**不可重复读**；
- **REPEATABLE READ（RR）**：开启事务后**第一次** select 才生成快照读，之后每次读的都是这个快照，所以能解决不可重复读——上例中第一次读到"总经办"，之后读到的都是"总经办"，除非使用当前读；
- **SERIALIZABLE**：快照读不存在了，会退化为当前读，每次读取都加锁。

> [!warning] 注意
> RR 能解决不可重复读，但**不能**解决幻读——幻读靠的是**临键锁（Next-Key Lock）**，而不是 MVCC。快照读在 RR 下看起来"不会幻读"，是因为读的是快照；一旦出现当前读（如 `SELECT ... FOR UPDATE`），新插入的行就会现身。

### 9.6.2 隐藏字段

MVCC 的具体实现依赖三部分：**表中的隐藏字段**、**undo log 版本链**、**ReadView**。

先看隐藏字段。比如一张表有三个用户字段，InnoDB 还会自动添加隐藏字段：

| 隐藏字段 | 含义 |
|---|---|
| `DB_TRX_ID` | 最近修改事务 ID，记录插入这条记录或最后一次修改该记录的事务 ID |
| `DB_ROLL_PTR` | 回滚指针（roll pointer），指向这条记录的上一个版本，配合 undo log 实现事务回滚 |
| `DB_ROW_ID` | 隐藏主键，**不是每张表都有：建表时没有指定主键才会自动生成** |

**验证**：MySQL 8.0 提供了查看工具 `ibd2sdi`（5.7 没有）。切换到数据目录，跟上对应的 `.ibd` 文件：

```bash
cd /var/lib/mysql/db1
ibd2sdi dept.ibd
```

输出格式类似 JSON，可以看到类型是一张表、表名 dept，`columns` 中依次是 `id`、`name`、`age`，接着是 `DB_TRX_ID`、`DB_ROLL_PTR`，然后就没有了——因为 dept 有主键，不会生成 `DB_ROW_ID`。

再建一张没有主键的表：

```sql
USE db1;
CREATE TABLE row_id_test (
    id   INT,            -- 不指定主键
    name VARCHAR(16)
);
```

```bash
ibd2sdi row_id_test.ibd
# columns 中：id、name、DB_ROW_ID、DB_TRX_ID、DB_ROLL_PTR
```

InnoDB 是索引组织表，每张表都必须有聚集索引，默认主键索引就是聚集索引。建表时连主键都没有就无法组织数据，所以它会创建隐藏主键 `DB_ROW_ID`。当然，如果有**非空且唯一**的字段，也不会创建 `DB_ROW_ID`，因为非空且唯一的字段也可以作为聚集索引。

### 9.6.3 undo log 版本链

事务提交时 undo log 不会立即删除，因为 MVCC 可能还会用到。分两种情况：

- **insert** 产生的 undo log 只在回滚时需要，事务提交后可**立即删除**——刚插进来的数据没有原来的版本，没必要存；
- **update、delete** 产生的 undo log 不仅回滚时需要，**快照读时也需要**（可能要读之前的版本），所以不会立即删除。

**版本链演示**：一条记录被插入时，它的事务 ID 为 1（事务 ID 自增，每开启一个事务就 +1），刚插入的记录没有回滚指针（null）。接着模拟 4 个并发事务 2、3、4、5（插入记录已用掉事务 1，所以从 2 开始）：

| 时刻 | 事务 2 | 事务 3 | 事务 4 | 事务 5 |
|---|---|---|---|---|
| ① | BEGIN | BEGIN | BEGIN | BEGIN |
| ② | 修改 age = 20 | | | |
| ③ | | | **SELECT**（第 1 次） | |
| ④ | COMMIT | | | |
| ⑤ | | 修改 name = '斑马鱼' | | |
| ⑥ | | | | **SELECT**（第 1 次） |
| ⑦ | | COMMIT | | |
| ⑧ | | | 修改 age = 30 | |
| ⑨ | | | | **SELECT**（第 2 次） |
| ⑩ | | | COMMIT | COMMIT |

过程：

1. **事务 2 修改 age = 20**：修改前，InnoDB 先把记录变更前的内容写入 undo log（地址假设为 0x001），再执行更新：age 改为 20，`DB_TRX_ID` 改为 2，`DB_ROLL_PTR` 指向 0x001。回滚事务 2 时就可通过回滚指针找到变更前的数据。
2. 事务 4 第一次查询产生快照读；事务 2 尚未提交，所以读到的应是事务 2 修改前的数据。因此事务 2 提交后，这条 undo log **不会被删除**——事务 4 的快照读要用到它。
3. **事务 3 修改 name = '斑马鱼'**：先把当前记录拷贝到 undo log（0x002，其回滚指针指向 0x001），再修改：name 为斑马鱼，`DB_TRX_ID` = 3，`DB_ROLL_PTR` 指向 0x002。
4. 事务 5 查询不影响数据；事务 3 提交，因为事务 4、5 各有快照读，undo log 同样不会删除。
5. **事务 4 修改 age = 30**：先记录 undo log（0x003），再修改：age = 30，`DB_TRX_ID` = 4，回滚指针指向 0x003。

此时回滚指针串成了一个链表，即 **undo log 版本链**：**链表头是最新的旧记录，链表尾是最早的旧记录**。

```text
当前记录:        age=30 | name=斑马鱼 | DB_TRX_ID=4 | DB_ROLL_PTR=0x003
                                                     │
undo log 0x003:  age=20 | name=斑马鱼 | DB_TRX_ID=3 | DB_ROLL_PTR=0x002
                                                     │
undo log 0x002:  age=20 | name=原值   | DB_TRX_ID=2 | DB_ROLL_PTR=0x001
                                                     │
undo log 0x001:  age=原值 | name=原值 | DB_TRX_ID=1 | DB_ROLL_PTR=null
```

按前面的结论推测：事务 4 第一次查询读到的是最原始的数据（事务 2 未提交）；事务 5 第一次查询时事务 2 已提交、事务 3 未提交，应读到事务 2 修改后的版本。到底是不是这样？又是什么决定了不同查询读到不同版本？下一节揭晓。

### 9.6.4 ReadView 与访问规则

多个事务修改同一条记录会生成版本链，那不同事务读取时应该返回哪个版本？不能只凭"读已提交、可重复读"这些结论推导，还要知其所以然——这就是 **ReadView**。

**ReadView（读视图）** 是快照读 SQL 执行时 MVCC 提取数据的依据。快照读读取的不一定是最新记录，可能是版本链中的历史版本，具体读哪一个由它决定。它包含四个核心字段：

| 字段 | 含义 |
|---|---|
| `m_ids` | 当前活跃的（未提交的）事务 ID 集合 |
| `min_trx_id` | 最小活跃事务 ID |
| `max_trx_id` | **预分配**事务 ID，即当前最大事务 ID + 1（事务 ID 自增，类似自增主键），**不是**最大活跃事务 ID |
| `creator_trx_id` | ReadView 创建者的事务 ID |

**版本链数据访问规则**（`trx_id` 是版本链上某个版本记录的事务 ID）：

| 规则 | 条件 | 结论 |
|---|---|---|
| ① | `trx_id == creator_trx_id` | 可以访问：数据就是当前事务自己改的 |
| ② | `trx_id < min_trx_id` | 可以访问：该事务已经提交了 |
| ③ | `trx_id >= max_trx_id` | 不可以访问：该事务是在 ReadView 生成之后才开启的 |
| ④ | `min_trx_id <= trx_id < max_trx_id` **且** `trx_id` 不在 `m_ids` 中 | 可以访问：创建 ReadView 时该事务已提交 |

①②④ 任意一条满足即可访问。都不满足，就顺着版本链找下一个版本，用它的事务 ID 继续比对，直到找到可以访问的版本。

> [!tip] 技巧
> 用 Python 把规则写成代码，跑几组数据比死记规则清楚得多：
> ```text
> def visible(trx_id, m_ids, min_trx_id, max_trx_id, creator_trx_id):
>     if trx_id == creator_trx_id:
>         return True                    # ① 自己改的
>     if trx_id < min_trx_id:
>         return True                    # ② 已提交
>     if trx_id >= max_trx_id:
>         return False                   # ③ ReadView 生成后才开启
>     return trx_id not in m_ids         # ④ 区间内且不活跃 → 已提交
>
>
> def snapshot_read(chain, **rv):
>     """chain: 版本链上各版本的 trx_id，从新到旧"""
>     for trx_id in chain:
>         if visible(trx_id, **rv):
>             return trx_id
>     return None
>
>
> # 9.6.5 中事务 4 第一次查询：版本链 [2, 1]
> print(snapshot_read([2, 1], m_ids={2, 3, 4, 5}, min_trx_id=2,
>                     max_trx_id=6, creator_trx_id=4))
> # 输出: 1
> ```

### 9.6.5 RC 下的 ReadView 分析

不同隔离级别，生成 ReadView 的**时机**不同：

- **READ COMMITTED（RC）**：事务中**每一次**执行快照读时都生成 ReadView；
- **REPEATABLE READ（RR）**：仅在事务中**第一次**执行快照读时生成 ReadView，后续复用。

沿用 9.6.3 的时间线，在 RC 下三次快照读各自生成的 ReadView：

| 查询 | creator_trx_id | min_trx_id | max_trx_id | m_ids | 说明 |
|---|---|---|---|---|---|
| 事务 4 第 1 次（③） | 4 | 2 | 6 | {2, 3, 4, 5} | 当前最大事务 ID 是 5，预分配为 6；2~5 都未提交 |
| 事务 5 第 1 次（⑥） | 5 | 3 | 6 | {3, 4, 5} | 事务 2 已提交，最小变为 3；没有新事务，预分配仍是 6 |
| 事务 5 第 2 次（⑨） | 5 | 4 | 6 | {4, 5} | 事务 3 也已提交 |

**分析事务 4 的查询**：此时只有事务 2 做了一次修改，最新版本是 `trx_id = 2` 的记录（后两个版本尚未产生）。

- trx_id = 2：① 2 == 4？否；② 2 < 2？否；③ 2 >= 6？否；④ 2 在 [2, 6) 内，但 2 **在** m_ids 中——前半满足后半不满足，结果不满足。不能访问，顺着版本链找下一个。
- trx_id = 1：① 1 == 4？否；② 1 < 2？**是**，可以访问。

所以事务 4 查到的是最原始的版本，与上一节的推测一致。

> [!warning] 注意
> 某一条规则不满足**不代表**不能访问，要把四条全部比对一遍；规则 ④ 必须前后同时满足。这是代入规则时最容易出错的地方。

**事务 5 第 1 次查询**（creator = 5，min = 3，max = 6，m_ids = {3, 4, 5}）。这时事务 4 的修改其实还没开始，trx_id = 4 的版本尚未产生；即便如此，带进来比对也无妨，就当练习：

- trx_id = 4：4 ≠ 5；4 不小于 3；4 不大于等于 6；4 在 [3, 6) 内，但在 m_ids 中 → 不可访问；
- trx_id = 3：3 ≠ 5；3 不小于 3；3 不大于等于 6；在 [3, 6) 内但在活跃事务中（未提交）→ 不可访问；
- trx_id = 2：2 ≠ 5，但 2 < 3，满足规则 ② → **可访问**，查询到事务 2 修改后的版本。

**事务 5 第 2 次查询**（creator = 5，min = 4，max = 6，m_ids = {4, 5}），从最新记录开始比对：

- trx_id = 4：4 ≠ 5；4 不小于 4；4 不大于等于 6；在 [4, 6) 内但在活跃事务中 → 不可访问；
- trx_id = 3：3 ≠ 5，但 3 < 4 → **可访问**，查询到事务 3 修改后的版本。

同一事务两次查询结果不同，这就是 RC 级别**不可重复读**的原因：每次都生成新的 ReadView，能读到其他事务最新提交的数据。

**如何理解规则 ④？** 前三条很好理解：① 自己改的当然能访问；② 小于最小活跃事务 ID 说明已提交；③ 大于等于预分配 ID，说明生成 ReadView 时该事务还没开启，更谈不上修改，肯定不能访问。规则 ④ 在本例中看起来矛盾：以 min = 4、max = 6 为例，trx_id 只能是 4 或 5，却又要求不在 {4, 5} 中。这是例子不够好造成的。

假设除了 4、5 之外，还有事务 6、7、8、9，且它们在这个 ReadView 生成之前就已经提交，那么预分配事务 ID 就变成了 10。如果事务 8 修改过这条记录，版本链中就多一条 trx_id = 8 的版本。比对：8 ≠ 5；8 不小于 4；8 不大于等于 10；8 在 [4, 10) 内且**不是**活跃事务，说明已提交 → 可以访问。如果事务 8 仍是活跃事务（未提交），就不能访问。这一条理解即可，不需要死记。

### 9.6.6 RR 与事务实现原理

**RR 隔离级别**只在事务开启后**第一次**快照读时生成 ReadView，后续再读直接**复用**第一次的 ReadView。

这就是 RR 能解决不可重复读的原因：同一事务中多次读取用的是同一个 ReadView，ReadView 相同、匹配规则相同，读取到的数据自然也相同。以事务 5 为例，第 2 次查询仍用 {3, 4, 5}、min = 3、max = 6 这个 ReadView，trx_id = 4、3 都不可见，读到的依旧是事务 2 的版本。

```sql
-- 动手验证：两个客户端
-- 客户端 A
SET SESSION TRANSACTION ISOLATION LEVEL READ COMMITTED;   -- 改为 REPEATABLE READ 对比
BEGIN;
SELECT name FROM dept WHERE id = 1;          -- 记录结果
-- 此时客户端 B 执行：UPDATE dept SET name = 'new' WHERE id = 1;（自动提交）
SELECT name FROM dept WHERE id = 1;          -- RC 读到 new；RR 仍是旧值
COMMIT;
```

**MVCC 实现原理小结**：由三部分保证——**隐藏字段、undo log 版本链、ReadView**。

**事务实现原理**：

| 特性 | 实现机制 |
|---|---|
| 隔离性（Isolation） | **锁 + MVCC** |
| 持久性（Durability） | **redo log**：记录事务提交时数据页的物理修改 |
| 原子性（Atomicity） | **undo log**：记录回滚日志，提供回滚操作 |
| 一致性（Consistency） | **redo log + undo log** 共同保证：事务执行成功能保证数据被更新，执行失败能够回滚，保证事务前后数据一致 |

### 9.6.7 插入时若数据已存在则更新

正常插入时如果主键已存在会报错。如果希望"存在就用插入的数据修改原有数据，不存在就插入"，可以用 `ON DUPLICATE KEY UPDATE`：

```sql
-- dept 中 id=8 已存在：直接插入会报主键冲突
INSERT INTO dept (id, name, number) VALUES (8, '客服部', 90)
ON DUPLICATE KEY UPDATE name = VALUES(name), number = VALUES(number);
-- 主键重复，于是更新 id=8 的 name 和 number

-- id=9 不存在：变成普通插入
INSERT INTO dept (id, name, number) VALUES (9, '客服部', 90)
ON DUPLICATE KEY UPDATE name = VALUES(name), number = VALUES(number);

-- 也可以一次插入或更新多条：存在的修改，不存在的插入
INSERT INTO dept (id, name, number) VALUES (10, '客服部', 90), (12, '客服部', 80)
ON DUPLICATE KEY UPDATE name = VALUES(name), number = VALUES(number);
```

> [!warning] 注意
> MySQL 8.0.20 起 `VALUES()` 函数用在这里已被标记为**弃用**，推荐使用行别名写法（8.0.19+）：
> ```sql
> INSERT INTO dept (id, name, number) VALUES (8, '客服部', 90) AS new
> ON DUPLICATE KEY UPDATE name = new.name, number = new.number;
> ```

## 9.7 常用工具

MySQL 提供了 6 个常用命令行工具：`mysql`、`mysqladmin`、`mysqlshow`、`mysqldump`、`mysqlimport`、`mysqlbinlog`。

> [!warning] 注意
> 这些工具都在**操作系统终端**中运行，而不是 `mysql>` 提示符里。下文示例环境为用户 `root`、密码 `1234`、数据库 `db1`。

### 9.7.1 mysql 客户端

`mysql` 是 MySQL 提供的**客户端工具**，用它连接服务端。`-u`、`-p`、`-h` 都很熟悉了，再看两个：

```bash
# 语法
mysql [options] [database]

#   -u, --user=name          指定用户名
#   -p, --password[=name]    指定密码
#   -h, --host=name          指定服务器 IP 或域名
#   -P, --port=port          指定连接端口（大写 P，默认 3306）
#   -e, --execute=name       执行 SQL 语句并退出
```

**`-P` 指定端口**：如果想在同一台机器上运行两个 MySQL 服务端，两个服务不可能用同一个端口，就需要修改端口。方法是在配置文件的 `[mysqld]` 下指定 `port`，然后重启服务：

```ini
[mysqld]
port = 3307
```

之后连接时用 `-P` 指定端口；不指定默认就是 3306。

**`-e` 直接执行 SQL**：不用登录到 MySQL 命令行，直接在终端执行 SQL，主要用在**脚本文件**中。

```bash
# -h、-P 不写时默认就是 127.0.0.1 和 3306；-e 与引号之间的空格可加可不加
# SQL 末尾的分号可写可不写；最后指定数据库 db1
mysql -uroot -p1234 -h127.0.0.1 -P3306 -e "select * from dept" db1

# 不在最后指定数据库也可以，在 SQL 里写 库名.表名
mysql -uroot -p1234 -e "select * from db1.dept"
```

> [!warning] 注意
> 在命令行中直接写密码会出现警告 `Using a password on the command line interface can be insecure`。生产环境建议只写 `-p`，回车后再输入密码，或使用配置文件 `[client]` 段免密登录。

### 9.7.2 mysqladmin

`mysqladmin` 是一个**执行管理操作**的客户端工具，可以查看服务端配置、创建和删除数据库等。

**学会看帮助信息**：在 Linux 中拿到一个不会用的命令，加 `--help` 查看。比如 `mysql --help`：

```bash
mysql --help
# Usage: mysql [OPTIONS] [database]
#   -e, --execute=name   Execute command and quit.
#   -h, -P, -p, -u ...
#   --ssl-mode=name      SSL 连接模式
```

前面遇到过本机与服务端版本不同导致 **SSL 协议不匹配**、无法远程连接的问题，可以用 `--ssl-mode=DISABLED` 解决。但这样连接不使用 SSL 加密，不安全，不建议。

`mysqladmin --help` 中的常用命令：

```bash
mysqladmin --help
# Usage: mysqladmin [OPTIONS] command command....
#   create databasename   创建数据库
#   drop databasename     删除数据库
#   flush-privileges      刷新权限（还有 flush-tables、flush-logs 等刷新操作）
#   processlist           查看服务端活跃的线程
#   kill id,id,...        杀掉 MySQL 线程
#   password [new-password]  把旧密码改为新密码
#   shutdown              关闭服务
#   variables             查看系统变量
#   start-slave / stop-slave  开启 / 停止主从复制
```

**演示：创建数据库**（操作数据库需要账号密码）

```bash
mysqladmin -uroot -p1234 create db2
mysql -uroot -p1234 -e "show databases"     # 可以看到 db2
```

**演示：修改密码**

```bash
mysqladmin -uroot -p1234 password 5678
# 报错：Your password does not satisfy the current policy requirements
```

之前安装时明明降低过密码策略，为什么还报错？因为当时用 `SET GLOBAL` 设置的是**全局变量**，**服务重启后就失效**了，除非写进配置文件。把这两项写到 `/etc/my.cnf` 的 `[mysqld]` 下，然后重启服务：

```ini
[mysqld]
validate_password_policy = 0
validate_password_length = 4
```

```bash
systemctl restart mysqld
mysqladmin -uroot -p1234 password 5678   # 修改成功（警告不影响）
mysql -uroot -p1234                      # 登录失败
mysql -uroot -p5678                      # 登录成功
```

学习时为了方便可以降低密码复杂度，工作中密码当然越复杂越好。其他命令（如 `shutdown`、`variables`）用法一样，写在最后即可。

> [!note] 补充
> MySQL 8.0 中密码策略变量名为 `validate_password.policy`、`validate_password.length`。`mysqladmin status`、`version`、`ping` 也很常用，分别查看简要状态、版本、服务是否存活。

### 9.7.3 mysqlshow

`mysqlshow` 是**客户端对象查找工具**，用来查看数据库、表、字段等信息。

```bash
mysqlshow --help
# Usage: mysqlshow [OPTIONS] [database [table [column]]]
#   --count          Show number of rows per table (may be slow for non-MyISAM tables)
#   -i, --status     Shows a lot of extra information about each table
```

`-i` 是短选项，`--status` 是长选项，两者等价（`-p`、`-h` 等也都有长选项，一般用短选项）。

**`--count`：显示每张表的行数**。帮助提示"对非 MyISAM 表可能很慢"：MyISAM 会专门记录每张表的行数，直接读取即可；InnoDB 不会，必须重新统计。

```bash
# 不指定库：统计每个库的表数量，以及每个库所有表的总行数（Total Rows）
mysqlshow -uroot -p1234 --count

# 指定 db1：统计 db1 中每张表的字段数和行数
mysqlshow -uroot -p1234 --count db1

# 指定 db1 的 emp 表：不但统计行数，还列出各字段的详细信息
mysqlshow -uroot -p1234 --count db1 emp

# 只看 emp 表 name 字段的信息
mysqlshow -uroot -p1234 --count db1 emp name
```

**`-i`：显示每张表的额外信息**

```bash
mysqlshow -uroot -p1234 -i db1
```

可以看到存储引擎（Engine）、行数（Rows，**预估值，不一定准确**）、平均行长度（Avg_row_length）、数据长度（Data_length，16384 即 16KB，也就是一个数据页）、索引长度（Index_length，表中**二级索引**占的总大小）等。像 `music`、`singer` 这几张表索引长度为 0，因为它们只有聚集索引，没有创建过二级索引。同样可以在后面加上表名、字段名查看更细的信息。

### 9.7.4 mysqldump

`mysqldump` 在讲全局锁时用过，用来**备份数据库**。看帮助信息：

```bash
mysqldump --help
# Usage: mysqldump [OPTIONS] database [tables]
# OR     mysqldump [OPTIONS] --databases [OPTIONS] DB1 [DB2 DB3...]
# OR     mysqldump [OPTIONS] --all-databases [OPTIONS]
```

三种用法本质一样：备份一个库或某几张表，库名后跟表名；备份多个库用 `--databases`（短选项 `-B`）；备份所有库用 `--all-databases`（短选项 `-A`）。

需要注意的选项：

| 选项 | 作用 | 默认值 |
|---|---|---|
| `--add-drop-database` | 在创建库语句前加 `DROP DATABASE` | FALSE |
| `--add-drop-table` | 在创建表语句前加 `DROP TABLE` | TRUE |
| `--skip-选项名` | 跳过某个选项，如 `--skip-add-drop-table` | — |
| `--single-transaction` | 在一个事务中以快照读方式备份，保证一致性 | — |
| `-n, --no-create-db` | 不包含创建库语句 | — |
| `-t, --no-create-info` | 不包含创建表语句 | — |
| `-d, --no-data` | 不包含插入数据语句 | — |
| `-T, --tab=name` | 生成两个文件：`.sql` 建表文件和 `.txt` 数据文件 | — |

- 备份文件其实就是一条条 SQL，里面有创建库、创建表的语句。`--add-drop-*` 的作用是在创建前先加删除语句，存在就先删除。各选项的默认值在帮助信息下方的变量列表里可以看到。
- `--single-transaction`：它在开启事务时创建一个 **ReadView（读视图）**，后续备份都用这个读视图读取数据，保证备份数据一致，**也不需要加全局锁**，所以也有人把读视图称为**一致性视图**。
- `-T` 会给**每张表**生成两个文件：一个存建表语句的 `.sql` 文件，一个以**制表符（Tab）分隔**的 `.txt` 数据文件；`-T` 后面要指定存放路径。它有个条件：**mysqldump 运行的机器必须与 MySQL 服务端一致**，即只能在本地执行，不能远程执行。

**备份到文件**：如果只写 `mysqldump -uroot -p1234 db1`（只备份某张表就在库名后加空格跟表名），结果会直接**打印到终端**。要存到文件里，用 `>`：

```bash
mysqldump -uroot -p1234 db1 > db.sql
```

> [!warning] 注意
> `>` 和文件名**不是 mysqldump 的参数**，而是 **Linux 的输出重定向**——把命令本该打印到终端的结果重定向到文件。执行后当前目录生成 `db.sql`。默认备份的文件中有建表语句，但**没有创建库的语句**；需要的话加上 `-B` 或 `-A`。

**`-t`：只要数据，不要建表语句**

```bash
mysqldump -uroot -p1234 -t db1 > db2.sql   # 文件里只有 INSERT 语句
```

**`-T`：结构与数据分开**。整库每张表生成两个文件会比较多，这里只备份 `emp` 一张表：

```bash
mysqldump -uroot -p1234 -T ./ db1 emp
# 报错：The MySQL server is running with the --secure-file-priv option so it cannot execute this statement
```

登录 MySQL 查看这个变量（**在 SQL 里不能写 `--`**，那只是命令行选项的标志；变量名中的减号也要换成下划线）：

```sql
SELECT @@secure_file_priv;
-- 输出: /var/lib/mysql-files/
```

MySQL 认为数据很重要，不能随便导出到任意路径，**只能导出到它信任的这个目录**。换成它再备份：

```bash
mysqldump -uroot -p1234 -T /var/lib/mysql-files/ db1 emp
cd /var/lib/mysql-files/ && ls     # emp.sql  emp.txt
cat emp.sql                        # 只有创建表的语句
cat emp.txt                        # 表数据，字段之间用制表符分隔
```

演示时为了方便都没有加 `--single-transaction`，**实际备份为了保证数据一致性应该加上**。

> [!note] 补充
> `-d` 只备份表结构：`mysqldump -uroot -p1234 -d db1 > db1_schema.sql`。`secure_file_priv` 为空表示不限制目录，为 `NULL` 表示禁止导入导出。`-T` 生成的 `.txt` 由服务端进程写出，所以服务端须对该目录有写权限。

### 9.7.5 数据导入：source 与 mysqlimport

`mysqlimport` 主要用来导入前面 `-T` 导出的**数据文件**。

```bash
mysqlimport --help
# Usage: mysqlimport [OPTIONS] database textfile ...
```

选项无非 `-u`、`-p` 等，然后指定**数据库**——因为 `-T` 导出的是表数据，一张表一个数据文件，所以要指定导入哪个库，**表名就是文件名**。

**第 1 步：用 `source` 执行表结构文件，重建 emp 表**

`emp.sql` 里有 `DROP TABLE` 语句，原来的 emp 表会被自动删除。文件中还有一个没学过的写法 `KEY`，它就是**创建索引**：唯一索引写作 `UNIQUE KEY`，`KEY` 也可以换成 `INDEX`，二者等价，后面是索引名和括号中的字段。

```sql
CREATE TABLE `emp` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `name` varchar(16) NOT NULL,
  `phone` varchar(11) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `idx_emp_phone` (`phone`),   -- 唯一索引
  KEY `idx_emp_name` (`name`)             -- 常规索引，KEY 等价于 INDEX
);
```

执行 SQL 文件不需要把内容复制到客户端里，MySQL 提供了 `source` 命令：

```sql
USE db1;
SELECT * FROM emp;                          -- 现在有数据
SOURCE /var/lib/mysql-files/emp.sql;        -- 执行建表文件
SELECT * FROM emp;                          -- 表被重建，数据为空
```

**第 2 步：用 `mysqlimport` 导入数据文件**

```bash
# 文件在当前路径可直接写文件名，否则写绝对路径
mysqlimport -uroot -p1234 db1 /var/lib/mysql-files/emp.txt
```

再查 emp，数据都回来了。

| 文件类型 | 导入方式 |
|---|---|
| `.sql`（SQL 脚本） | `SOURCE xxx.sql`（或 `mysql ... < xxx.sql`） |
| `-T` 导出的 `.txt` 数据文件 | `mysqlimport` |
| 自定义格式的文本数据 | `LOAD DATA`（MySQL 8.0 需先做开启 `local_infile` 的前两步，5.7 可直接导入） |

> [!warning] 注意
> `mysqlimport` 只能导入 `mysqldump -T` 导出的文本文件，**不能执行 SQL 脚本**。它的本质是 `LOAD DATA INFILE` 的命令行接口，导入前表必须已存在。

### 9.7.6 其他工具与常用查看命令

最后一个官方工具 `mysqlbinlog` 用来查看**二进制日志（binlog）**，属于主从复制、数据恢复的内容。

平时排查问题，`SHOW VARIABLES`（看配置）和 `SHOW STATUS`（看运行状态）是最常用的两条命令，配合 `LIKE` 过滤：

```sql
-- 查看某个配置项，如缓冲池大小、日志刷盘时机
SHOW VARIABLES LIKE 'innodb_buffer_pool_size';
SHOW VARIABLES LIKE 'innodb_flush_log_at_trx_commit';

-- 查看运行状态，如当前连接数、慢查询次数
SHOW GLOBAL STATUS LIKE 'Threads_connected';
SHOW GLOBAL STATUS LIKE 'Slow_queries';
```

**慢查询日志**：把执行时间超过阈值的 SQL 记下来，是定位慢 SQL 的第一步。

```sql
SHOW VARIABLES LIKE 'slow_query_log';           -- 是否开启
SHOW VARIABLES LIKE 'long_query_time';          -- 阈值，默认 10 秒
SET GLOBAL slow_query_log = ON;                 -- 临时开启（重启失效）
SET GLOBAL long_query_time = 1;                 -- 阈值改为 1 秒
```

配置项同样建议写进配置文件，并使用专门的工具汇总分析慢查询日志——`mysqldumpslow` 可以把日志按执行次数、耗时排序汇总：

```bash
mysqldumpslow -s t -t 10 /var/lib/mysql/slow.log
# -s t 按总耗时排序（c 按次数、l 按查询时间、r 按返回记录数）
# -t 10 只显示前 10 条
```

## 本章小结

- 逻辑存储结构：表空间 `.ibd` → 段 → 区（1MB，64 个页）→ 页（16KB，磁盘管理最小单元）→ 行；行里有 `Trx_id`、`Roll_pointer` 隐藏字段
- 内存结构：Buffer Pool（以页为单位，free/clean/dirty 三种页）、Change Buffer（只针对非唯一二级索引页）、自适应哈希索引（自动建立）、Log Buffer（默认 16MB，`innodb_flush_log_at_trx_commit` 默认 1 最安全）
- 磁盘结构：系统表空间 `ibdata1`、独立表空间 `.ibd`、通用表空间、`undo_001`/`undo_002`、`ibtmp1`、双写缓冲区、redo log（8.0.30 前 `ib_logfile0/1`，之后 `#innodb_redo`）
- 后台线程：Master、IO、Purge、Page Cleaner
- redo log 记录物理修改，提交时**顺序写**盘，保证持久性；undo log 记录反向的逻辑操作，保证原子性并构成版本链。这种"先写日志再写数据"的机制叫 WAL
- 双写缓冲区解决的是脏页原地刷盘时半写损坏的问题，redo log 解决不了这个场景
- 当前读读最新版本并加锁（`FOR UPDATE`、`LOCK IN SHARE MODE`、增删改）；快照读读可见版本、不加锁。RC 每次 select 生成快照，RR 只在第一次，Serializable 退化为当前读
- MVCC = 隐藏字段（`DB_TRX_ID`、`DB_ROLL_PTR`、`DB_ROW_ID`）+ undo log 版本链 + ReadView；ReadView 的 `m_ids`、`min_trx_id`、`max_trx_id`、`creator_trx_id` 配合四条规则决定读到哪个版本
- RC 与 RR 的唯一差别是 **ReadView 的生成时机**：RC 每次都生成，RR 只生成一次并复用
- ACID：隔离性靠锁 + MVCC，持久性靠 redo log，原子性靠 undo log，一致性靠两份日志共同保证；RR 下幻读靠**临键锁**解决，而不是 MVCC
- 常用工具：`mysql`、`mysqladmin`、`mysqlshow`、`mysqldump`、`mysqlimport`、`mysqlbinlog`，不会用就看 `--help`
- `mysqldump` 配合 `>` 重定向备份；`-B` 多库、`-A` 全库、`-t` 只要数据、`-d` 只要结构、`-T` 结构与数据分离（受 `secure_file_priv` 限制）；建议加 `--single-transaction` 保证一致性
- `.sql` 文件用 `source` 执行，`-T` 导出的 `.txt` 用 `mysqlimport` 导入

## 练习

1. `innodb_flush_log_at_trx_commit` 设为 0、1、2 时，MySQL 崩溃和操作系统断电分别会不会丢数据？

2. 为什么 redo log 写入比提交时直接把脏页刷盘快？既然这两者都能保证持久性，为什么还要双写缓冲区？

3. ReadView 为 `m_ids={5,7}`、`min_trx_id=5`、`max_trx_id=9`、`creator_trx_id=7`。判断 trx_id 分别为 3、5、6、7、9 的版本是否可访问。

4. 为什么 RR 能保证可重复读，而 RC 不能？RR 下幻读又是靠什么解决的？

5. 判断：Change Buffer 可以用于主键索引的修改。这句话对吗？为什么？

6. 只备份 `db1` 库的数据（不含建表语句），命令怎么写？如果 `mysqldump -T` 报 `--secure-file-priv` 错误该怎样排查？用 `-T` 备份的 emp 表如何完整恢复？

<details><summary>参考答案</summary>

1. 1：都不会丢已提交数据；0：MySQL 崩溃或断电都可能丢 1 秒数据；2：MySQL 崩溃不丢（已写入操作系统），断电/系统崩溃可能丢 1 秒。

2. 事务修改的记录分布在随机的数据页上，直接刷盘是随机 IO；redo log 是追加写的顺序 IO，性能高得多。之所以还要双写缓冲区，是因为脏页刷盘是以页为单位**原地更新**的：若刷新过程中断电，磁盘上的数据页可能只写了一半而损坏，redo log 只能重放变更、恢复不了一个被写坏的页，所以要先写双写缓冲区。

3. 3：可访问（`< min_trx_id`，规则②）；5：不可访问（在 `m_ids` 中）；6：可访问（在 [5,9) 内且不在 `m_ids`，说明已提交）；7：可访问（等于 `creator_trx_id`，规则①）；9：不可访问（`>= max_trx_id`，规则③）。

4. RR 只在第一次快照读时生成 ReadView 并在后续复用，判断依据不变，读到的版本一致；RC 每次快照读都重新生成 ReadView，其他事务新提交的数据会变得可见。RR 下的幻读由**临键锁（Next-Key Lock）**解决，即当前读会给记录和间隙都加锁，阻止其他事务在范围内插入新行。

5. 不对。Change Buffer 只针对**非唯一的二级索引页**。主键索引（聚集索引）按主键顺序插入，不易产生随机 IO；唯一索引在插入前必须读页判断是否违反唯一约束，页已被读入内存，也就没有缓冲的必要。

6. 备份数据：`mysqldump -uroot -p1234 -t db1 > db1_data.sql`。报 `--secure-file-priv` 是因为服务器限制只能导出到它信任的目录，登录后 `SELECT @@secure_file_priv;` 查到这个目录，把 `-T` 的路径改成它即可。恢复分两步：先在 MySQL 中 `SOURCE /var/lib/mysql-files/emp.sql;` 重建表结构，再在终端执行 `mysqlimport -uroot -p1234 db1 /var/lib/mysql-files/emp.txt` 导入数据。

</details>
