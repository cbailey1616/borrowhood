import { query } from '../utils/db.js';
import { ensureReactionEmojiSchema, REACTION_EMOJIS } from './reactionEmojiSchema.js';

export async function ensureCommunityChatSchema(db = { query }) {
  await db.query(`CREATE TABLE IF NOT EXISTS community_chat_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(), sequence BIGSERIAL UNIQUE,
    community_id UUID NOT NULL REFERENCES communities(id) ON DELETE CASCADE,
    sender_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    content TEXT NOT NULL CHECK (length(content) BETWEEN 1 AND 2000),
    parent_id UUID REFERENCES community_chat_messages(id) ON DELETE SET NULL,
    client_request_id UUID NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ, UNIQUE(sender_id, client_request_id))`);
  await db.query(`CREATE TABLE IF NOT EXISTS community_chat_reactions (message_id UUID NOT NULL REFERENCES community_chat_messages(id) ON DELETE CASCADE, user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE, emoji TEXT NOT NULL CHECK (emoji IN (${REACTION_EMOJIS.map(emoji => `'${emoji}'`).join(',')})), PRIMARY KEY(message_id,user_id))`);
  // Sparse receipts for pages opened out of order. The existing membership
  // cursor still covers everything through a normal "mark all read".
  await db.query(`CREATE TABLE IF NOT EXISTS community_chat_seen (
    message_id UUID NOT NULL REFERENCES community_chat_messages(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    PRIMARY KEY(message_id, user_id))`);
  await db.query('CREATE INDEX IF NOT EXISTS community_chat_seen_user ON community_chat_seen(user_id)');
  await ensureReactionEmojiSchema(db);
  await db.query('CREATE INDEX IF NOT EXISTS community_chat_timeline ON community_chat_messages(community_id, sequence DESC)');
  await db.query('CREATE INDEX IF NOT EXISTS community_chat_since_join ON community_chat_messages(community_id, created_at, sequence DESC)');
  await db.query(`ALTER TABLE community_memberships
    ADD COLUMN IF NOT EXISTS chat_read_sequence BIGINT NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS chat_muted BOOLEAN NOT NULL DEFAULT false`);
  // An unknown legacy join date starts now instead of exposing the archive.
  // Keep every known join date intact, including on repeated startup checks.
  await db.query('UPDATE community_memberships SET joined_at = NOW() WHERE joined_at IS NULL');
  // Run outside a transaction so existing neighborhoods can continue sending
  // during the one-time index build for thread pages and reply counts.
  await db.query('CREATE INDEX CONCURRENTLY IF NOT EXISTS community_chat_threads ON community_chat_messages(community_id, parent_id, sequence DESC)');
}

// Internal SQL aliases/parameter slots only. An older thread must not reappear
// through its replies, preview, or unread badge after someone joins.
export function communityChatVisibleSql(message, joinedAt, viewer) {
  return `${message}.created_at >= ${joinedAt}
    AND (${message}.parent_id IS NULL OR EXISTS (
      SELECT 1 FROM community_chat_messages chat_root
      WHERE chat_root.id = ${message}.parent_id AND chat_root.community_id = ${message}.community_id
      AND chat_root.created_at >= ${joinedAt}
      ${viewer ? `AND NOT EXISTS (SELECT 1 FROM user_blocks block WHERE
        (block.user_id = ${viewer} AND block.blocked_id = chat_root.sender_id)
        OR (block.blocked_id = ${viewer} AND block.user_id = chat_root.sender_id))` : ''}))`;
}

// Both queries use $1 for the viewer and the current membership's join date.
// Rejoining starts a new history boundary, including for replies to older posts.
const UNREAD_COMMUNITY_MESSAGES = `FROM community_chat_messages msg
  WHERE msg.community_id = c.id AND msg.sequence > cm.chat_read_sequence
    AND ${communityChatVisibleSql('msg', 'cm.joined_at', '$1')}
    AND msg.sender_id != $1 AND msg.deleted_at IS NULL
    AND NOT EXISTS (SELECT 1 FROM community_chat_seen seen WHERE seen.message_id = msg.id AND seen.user_id = $1)
    AND NOT EXISTS (SELECT 1 FROM user_blocks b WHERE
      (b.user_id = $1 AND b.blocked_id = msg.sender_id) OR
      (b.blocked_id = $1 AND b.user_id = msg.sender_id))`;

// A badge needs just one qualifying message per unmuted neighborhood.
export const UNREAD_COMMUNITY_COUNT_SQL = `SELECT COUNT(*)
  FROM community_memberships cm JOIN communities c ON c.id = cm.community_id
  WHERE cm.user_id = $1 AND c.is_active = true AND cm.chat_muted IS NOT TRUE
    AND EXISTS (SELECT 1 ${UNREAD_COMMUNITY_MESSAGES})`;

export async function communityConversations(userId, db = { query }, communityId = null) {
  const result = await db.query(`SELECT c.id, c.name, c.banner_url, cm.chat_muted,
    m.content, m.deleted_at, m.created_at, m.sender_id, m.parent_id,
    (SELECT COUNT(*) ${UNREAD_COMMUNITY_MESSAGES}) AS unread_count
    FROM community_memberships cm JOIN communities c ON c.id = cm.community_id
    LEFT JOIN LATERAL (SELECT content, deleted_at, created_at, sender_id, parent_id FROM community_chat_messages msg
      WHERE msg.community_id = c.id AND ${communityChatVisibleSql('msg', 'cm.joined_at', '$1')}
      AND NOT EXISTS (SELECT 1 FROM user_blocks b WHERE
        (b.user_id = $1 AND b.blocked_id = msg.sender_id) OR
        (b.blocked_id = $1 AND b.user_id = msg.sender_id))
      ORDER BY sequence DESC LIMIT 1) m ON true
    WHERE cm.user_id = $1 AND c.is_active = true
    ${communityId ? 'AND c.id = $2' : ''}`, communityId ? [userId, communityId] : [userId]);
  return result.rows.map(c => ({ id: `community:${c.id}`, kind: 'community', communityId: c.id,
    name: c.name, photoUrl: c.banner_url, muted: c.chat_muted,
    lastMessage: c.deleted_at ? 'Message removed' : c.content,
    lastMessageParentId: c.parent_id || null, lastMessageAt: c.created_at, lastMessageSenderId: c.sender_id,
    unreadCount: c.chat_muted ? 0 : Number(c.unread_count),
  }));
}
