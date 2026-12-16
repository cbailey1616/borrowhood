-- Keep existing one-neighborhood posts intact. A multi-neighborhood post has
-- one row, one exchange history and no arbitrary "primary" neighborhood.
ALTER TABLE listings ADD COLUMN IF NOT EXISTS community_ids UUID[]
  CHECK (community_ids IS NULL OR (community_id IS NULL AND cardinality(community_ids) > 1
    AND array_ndims(community_ids) = 1 AND array_position(community_ids, NULL) IS NULL));
ALTER TABLE item_requests ADD COLUMN IF NOT EXISTS community_ids UUID[]
  CHECK (community_ids IS NULL OR (community_id IS NULL AND cardinality(community_ids) > 1
    AND array_ndims(community_ids) = 1 AND array_position(community_ids, NULL) IS NULL));
