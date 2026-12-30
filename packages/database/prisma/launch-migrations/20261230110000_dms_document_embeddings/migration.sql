-- DMS 문서 임베딩 저장소를 서버 기동 중 DDL 대신 launch migration 으로 만든다(결함 대장 #10).
-- 서버(SearchService)는 이 테이블이 있는지만 확인하고, 없으면 키워드 검색으로만 동작한다.
-- 정의는 서버가 실행 중 만들던 것과 같다. 이미 만들어진 DB에서는 아무것도 바꾸지 않는다(IF NOT EXISTS).
-- public 스키마에 두는 기존 위치를 유지한다. Prisma datasource 스키마 목록 밖이라 schema drift 검사 대상이 아니다.
-- vector 확장은 0_launch_baseline 이 만든다.
CREATE TABLE IF NOT EXISTS public.dms_document_embeddings (
  id SERIAL PRIMARY KEY,
  file_path TEXT NOT NULL,
  chunk_index INTEGER NOT NULL DEFAULT 0,
  chunk_text TEXT NOT NULL,
  title TEXT,
  embedding vector(1536),
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (file_path, chunk_index)
);

CREATE INDEX IF NOT EXISTS idx_dms_embeddings_vector
  ON public.dms_document_embeddings
  USING ivfflat (embedding vector_cosine_ops)
  WITH (lists = 100);
