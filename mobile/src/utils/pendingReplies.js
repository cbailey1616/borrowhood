import { deleteDraft, readDraft, saveDraft } from './draftStorage';

// Keep a small encrypted, account-local index so an uncertain reply can be
// found even when its parent is far outside the most recent page. Message
// content and the immutable request stay in the existing scoped draft.
const key = userId => `${userId}.pendingReplies`;
let updates = Promise.resolve();

export function updatePendingReply(userId, row, keep) {
  if (!userId || !row.threadId || !row.conversationId) return;
  updates = updates.then(async () => {
    const rows = await readDraft(key(userId)) || [];
    const next = rows.filter(item => item.scope !== row.scope);
    if (keep) next.unshift(row);
    else if (next.length === rows.length) return;
    if (next.length) await saveDraft(key(userId), next);
    else await deleteDraft(key(userId));
  }).catch(() => {}); // An index failure must never disrupt a send or erase its draft.
}

export async function pendingReplies(userId) {
  if (!userId) return [];
  await updates;
  const rows = await readDraft(key(userId)) || [];
  const pending = await Promise.all(rows.map(async row => {
    const draft = await readDraft(row.scope);
    return draft?.pending?.payload?.parentId === row.threadId ? row : null;
  }));
  return pending.filter(Boolean);
}
