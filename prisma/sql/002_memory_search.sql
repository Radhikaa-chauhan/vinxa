CREATE INDEX IF NOT EXISTS transcript_segment_text_search_idx
  ON "TranscriptSegment" USING gin (to_tsvector('english', text));
CREATE INDEX IF NOT EXISTS chat_message_content_search_idx
  ON "ChatMessage" USING gin (to_tsvector('english', content));
