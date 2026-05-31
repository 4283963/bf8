## 1. 架构设计

```mermaid
graph TB
    subgraph "前端 (React + Vite)"
        A[视频列表页] --> B[视频上传组件]
        A --> C[视频播放页]
        B --> D[切片上传逻辑]
    end
    subgraph "后端 (Express.js)"
        E[上传API] --> F[切片存储]
        F --> G[合并服务]
        E --> H[断点查询]
        I[播放API] --> J[流式读取服务]
    end
    subgraph "数据层"
        K[(SQLite 数据库)]
        L[临时切片目录]
        M[视频文件目录]
    end
    D --> E
    C --> I
    G --> M
    G --> K
    H --> L
    J --> M
```

## 2. 技术说明

- 前端：React@18 + TypeScript + Tailwind CSS@3 + Vite
- 初始化工具：vite-init
- 后端：Express@4 + TypeScript (ESM)
- 数据库：SQLite (better-sqlite3)，无需外部服务
- 状态管理：Zustand

## 3. 路由定义

| 路由 | 用途 |
|------|------|
| `/` | 视频列表页，展示所有视频 |
| `/upload` | 视频上传页，切片上传 |
| `/play/:id` | 视频播放页，流式播放 |

## 4. API 定义

### 4.1 切片上传 - 检查已上传切片

```
GET /api/upload/check
Query: { identifier: string (文件标识), fileName: string }
Response: { uploadedChunks: number[] (已上传的切片索引列表) }
```

### 4.2 切片上传 - 上传单个切片

```
POST /api/upload/chunk
Body: FormData { identifier, chunkIndex, fileName, totalChunks, chunk (Blob) }
Response: { success: boolean, chunkIndex: number }
```

### 4.3 切片上传 - 合并切片

```
POST /api/upload/merge
Body: { identifier: string, fileName: string, totalChunks: number, fileSize: number }
Response: { success: boolean, video: { id, name, size, url, createdAt } }
```

### 4.4 视频列表

```
GET /api/videos
Response: { videos: Array<{ id, name, size, createdAt }> }
```

### 4.5 视频流式播放

```
GET /api/videos/:id/stream
Header: Range: bytes=start-end
Response: 206 Partial Content / 200 OK
  Content-Range: bytes start-end/total
  Content-Type: video/mp4
  Body: 对应字节段的视频数据流
```

### 4.6 TypeScript 类型定义

```typescript
interface Video {
  id: number
  name: string
  size: number
  created_at: string
}

interface UploadCheckResponse {
  uploadedChunks: number[]
}

interface ChunkUploadResponse {
  success: boolean
  chunkIndex: number
}

interface MergeUploadResponse {
  success: boolean
  video: Video
}

interface VideosResponse {
  videos: Video[]
}
```

## 5. 服务端架构图

```mermaid
graph LR
    A[Router / Controller] --> B[UploadService]
    A --> C[VideoService]
    B --> D[FileRepository]
    C --> D
    B --> E[TempChunkStore]
    C --> F[VideoFileStore]
    D --> G[(SQLite)]
```

## 6. 数据模型

### 6.1 数据模型定义

```mermaid
erDiagram
    VIDEO {
        int id PK
        text name
        int size
        text file_path
        text created_at
    }
```

### 6.2 数据定义语言

```sql
CREATE TABLE IF NOT EXISTS videos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  size INTEGER NOT NULL,
  file_path TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);
```

### 6.3 目录结构

```
uploads/
  temp/          -- 临时切片目录，按 identifier 分子目录
    {identifier}/
      chunk-0
      chunk-1
      ...
  videos/        -- 合并后的完整视频目录
    {id}.mp4
```
