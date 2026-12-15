import { PROJECTS, matchesProjectItem, seasonalProjects } from '../preview/projectIdeas';
// The browser target is a local design preview. It never imports the live API.
// Native iOS/Android continue resolving api.js.
import { emptyPreview, previewUser, previewRequest, previewExchanges, listings, conversation, messages, neighbor, comments, commentReplies } from '../preview/fixtures';

let saved = emptyPreview ? [] : [listings[0]];
let chat = emptyPreview ? [] : [...messages];
let discussion = emptyPreview ? [] : [...comments];
let replies = emptyPreview ? [] : [...commentReplies];
let profileBlocked = false;
const projectExamples = ['Folding table', 'Folding chairs', 'Cooler'].map((title,n)=>({...listings[0],id:`preview-project-${n}`,title,description:'Sample item for the project preview.',photoUrl:null,photos:[],listingType:'lend',isFree:true}));
const available = emptyPreview ? [] : [...listings,...projectExamples];
const requestQuery = new URLSearchParams(window.location.search);
let requestOffers = emptyPreview ? [] : [{ id: listings[0].id, title: 'Cordless drill with a full set of bits and a spare battery', photoUrl: listings[0].photoUrl, isOwn: true }];
const noop = async () => ({});
let projects = [];
const projectIdeas = () => seasonalProjects(new Date(),previewUser).sort((a,b)=>b.seasonPriority-a.seasonPriority).map(p=>({...p,items:p.items.map(i=>({...i,matches:available.filter(l=>matchesProjectItem(l.title,i.terms))}))}));
const setDemoReaction = (collection,id,emoji) => collection.map(m => m.id !== id ? m : {...m,reactions:[...(m.reactions||[]).filter(r=>r.userId!==previewUser.id),...(emoji?[{userId:previewUser.id,emoji}]:[])]});
const reactDemoComment = (id,emoji) => { discussion=setDemoReaction(discussion,id,emoji);replies=setDemoReaction(replies,id,emoji); };
// In-memory neighborhood conversation for checking inbox, thread and draft UI.
const group = { id: 'preview-group', name: 'Maplewood Estates', memberCount: 18 };
const jamie = { id: neighbor.id, name: 'Jamie Miller' };
const alex = { id: previewUser.id, name: previewUser.displayName };
const morgan = { id: 'preview-morgan', name: 'Morgan Lee' };
const groupMessage = (sequence, sender, content, parentId = null, minutesAgo = 0) => ({
  id: 'group-' + sequence, sequence, sender, content, parentId,
  createdAt: new Date(Date.now() - minutesAgo * 60000).toISOString(),
});
let groupChat = emptyPreview ? [] : [
  groupMessage(1, jamie, 'Does anyone have a folding table I could borrow Saturday?', null, 30),
  groupMessage(2, morgan, 'I have a six-footer.', 'group-1', 27),
  groupMessage(3, jamie, 'That would be great. I’ll text you.', 'group-1', 25),
  groupMessage(4, alex, 'I can bring chairs if you need them.', null, 14),
  groupMessage(5, jamie, 'Could we borrow four?', null, 9),
  groupMessage(6, jamie, 'We can pick them up after work.', null, 8),
];
let groupMuted = false;
const api = {
  getProjectIdeas: async () => projectIdeas(),
  getProjects: async () => projects,
  getProject: async id => projects.find(p=>p.id===id),
  createProject: async ({ templateId = 'custom', name, items }) => {
    const existing = projects.find(p => p.templateId === templateId &&
      (templateId !== 'custom' || p.name.toLowerCase() === name.trim().toLowerCase()));
    if (existing) {
      if (templateId === 'custom') {
        const draft = items || [];
        const same = existing.items.length === draft.length && existing.items.every((item, index) =>
          item.label === draft[index].label.trim() && item.owned === !!draft[index].owned);
        if (!same) throw Object.assign(new Error('You have another plan with this name.'), {
          status: 409, code: 'PLAN_NAME_TAKEN', projectId: existing.id,
        });
      }
      return existing;
    }
    const template = projectIdeas().find(p => p.id === templateId) || { name: name.trim(), items: [] };
    const project = {
      ...template, templateId, id: `project-${Date.now()}`,
      items: (items || template.items).map((item, index) => {
        const known = template.items.find(t => t.label === item.label);
        return { ...known, ...item, label: item.label.trim(), id: `item-${Date.now()}-${index}`,
          icon: item.icon || 'basket', matches: known?.matches || [], owned: !!item.owned };
      }),
    };
    projects = [project, ...projects];
    return project;
  },
  updateProjectItem: async (id,itemId,data) => {const p=projects.find(p=>p.id===id);p.items=p.items.map(i=>i.id===itemId?{...i,...data}:i);},
  resetProjectItem: async (id,itemId) => {const p=projects.find(p=>p.id===id);p.items=p.items.map(i=>i.id===itemId?{...i,transactionId:null,transactionStatus:null}:i);},
  linkProjectExchange: async (id,itemId,transactionId) => {const exchange=previewExchanges.find(t=>t.id===transactionId);const p=projects.find(p=>p.id===id);p.items=p.items.map(i=>i.id===itemId?{...i,transactionId,transactionStatus:exchange.status,endDate:exchange.endDate}:i);},
  addProjectItem: async (id,{label}) => {projects.find(p=>p.id===id).items.push({id:`item-${Date.now()}`,label,icon:'basket',matches:[],owned:false});},
  deleteProject: async id => {projects=projects.filter(p=>p.id!==id);},
  deleteProjectItem: async (id,itemId) => {const p=projects.find(p=>p.id===id);p.items=p.items.filter(i=>i.id!==itemId);},
  getMe: async () => previewUser,
  getUser: async id => id === previewUser.id ? previewUser : { ...(comments.find(post => post.user.id === id)?.user || neighbor), friendship: { status: 'none' } },
  getUserSafety: async () => ({ blocked: profileBlocked }),
  blockUser: async () => { profileBlocked = true; return { blocked: true }; },
  unblockUser: async () => { profileBlocked = false; return { blocked: false }; },
  reportUser: noop,
  addFriend: async () => ({ status: 'pending' }),
  getFeed: async (params = {}) => ({ items: available.filter(item =>
    (!params.search || `${item.title} ${item.description}`.toLowerCase().includes(params.search.toLowerCase())) &&
    (!params.categoryId || params.categoryId.split(',').includes(item.categoryId)) &&
    (!params.type || params.type.split(',').some(type => type === 'listings' ? item.listingType !== 'giveaway' : type === 'giveaway' && item.listingType === 'giveaway'))
  ), hasMore: false }),
  getCategories: async () => [{ id: 'tools', name: 'Tools', icon: 'hammer' }, { id: 'outdoors', name: 'Outdoors', icon: 'bonfire' }, { id: 'other', name: 'Other', icon: 'basket' }],
  getCommunities: async () => [{ id: 'preview-town', name: 'Maplewood' }],
  getMyListings: async () => available.slice(1),
  getMyRequests: async () => [],
  getTransactions: async (params = {}) => emptyPreview ? [] : previewExchanges.filter(exchange => !params.role
    || (params.role === 'borrower' ? exchange.isBorrower : !exchange.isBorrower)),
  getDisputes: async () => [],
  getSavedListings: async () => [...saved],
  checkSaved: async id => ({ isSaved: saved.some(item => item.id === id) }),
  saveListing: async id => { if (!saved.some(item => item.id === id)) saved = [...saved, listings.find(item => item.id === id)].filter(Boolean); },
  unsaveListing: async id => { saved = saved.filter(item => item.id !== id); },
  getListing: async id => available.find(item => item.id === id),
  getRequest: async () => ({ ...previewRequest,
    status: requestQuery.get('requestState') === 'closed' ? 'closed' : 'open',
    isExpired: requestQuery.get('requestState') === 'expired',
    isOwner: requestQuery.has('requestOwner'),
  }),
  getRequestOffers: async () => [...requestOffers],
  withdrawOffer: async (_requestId, listingId) => { requestOffers = requestOffers.filter(offer => offer.id !== listingId); },
  reactToMessage: async (id,emoji) => {chat=setDemoReaction(chat,id,emoji);},
  removeReaction: async id => {chat=setDemoReaction(chat,id,null);},
  reactToDiscussion: async (_target,id,emoji) => reactDemoComment(id,emoji),
  removeDiscussionReaction: async (_target,id) => reactDemoComment(id,null),
  reactToRequestDiscussion: async (_target,id,emoji) => reactDemoComment(id,emoji),
  removeRequestDiscussionReaction: async (_target,id) => reactDemoComment(id,null),
  getDiscussions: async () => ({ posts: [...discussion], total: discussion.length }),
  getDiscussionReplies: async () => ({ replies: [...replies] }),
  createDiscussionPost: async (_listingId, { content, parentId }) => {
    const post = { id: `preview-comment-${Date.now()}`, content, user: previewUser, isOwn: true, replyCount: 0, createdAt: new Date().toISOString() };
    if (parentId) { replies = [...replies, post]; discussion = discussion.map(root => root.id === parentId ? { ...root, replyCount: root.replyCount + 1 } : root); }
    else discussion = [post, ...discussion];
    return post;
  },
  deleteDiscussionPost: async (_listingId, postId) => {
    discussion = discussion.filter(post => post.id !== postId);
    replies = replies.filter(post => post.id !== postId);
  },
  getRequestDiscussions: async () => ({ posts: [], total: 0 }),
  getBadgeCount: async () => ({ messages: 0, notifications: emptyPreview ? 0 : 1, actions: 0, total: emptyPreview ? 0 : 1 }),
  getNotifications: async () => ({ notifications: emptyPreview ? [] : [{ id: 'preview-notification', type: 'new_message', title: 'Jamie sent you a message', body: 'Saturday morning works for the drill.', createdAt: new Date().toISOString(), conversationId: conversation.id, isRead: false }], unreadCount: emptyPreview ? 0 : 1 }),
  getConversations: async () => emptyPreview ? [] : [conversation, {
    id: group.id, communityId: group.id, kind: 'community', name: group.name,
    lastMessage: groupChat.at(-1)?.content, lastMessageAt: groupChat.at(-1)?.createdAt, unreadCount: 0,
  }],
  getCommunity: async () => group,
  getCommunityChat: async (_, { parentId = null } = {}) => {
    const rows = groupChat.map(row => ({ ...row, replyCount: groupChat.filter(m => m.parentId === row.id).length }));
    return { messages: rows.filter(row => row.parentId === parentId).reverse(), parent: rows.find(row => row.id === parentId),
      muted: groupMuted, role: 'member', readSequence: rows.length };
  },
  sendCommunityMessage: async (_, { content, parentId }) => {
    const row = groupMessage(groupChat.length + 1, alex, content, parentId);
    groupChat.push(row);
    return row;
  },
  deleteCommunityMessage: async (_, id) => { groupChat = groupChat.map(row => row.id === id ? { ...row, deleted: true, content: '' } : row); },
  markCommunityChatRead: noop,
  getBlockedUsers: async () => ({ people: [], next: null }),
  setCommunityChatMuted: async (_, muted) => { groupMuted = muted; return { muted }; },
  reactToCommunityMessage: async (_, id, emoji) => { groupChat = setDemoReaction(groupChat, id, emoji); },
  removeCommunityReaction: async (_, id) => { groupChat = setDemoReaction(groupChat, id); },
  getMessageCapabilities: async () => ({ idempotentMessages: false, threadedMessages: true }),
  getConversation: async (_id, params = {}) => {
    const rows = chat.map(message => ({ ...message, replyCount: chat.filter(reply => reply.parentId === message.id).length }));
    return { conversation, hasMore: false, thread: params.threadId ? rows.find(message => message.id === params.threadId) : null,
      messages: params.threadId ? rows.filter(message => message.parentId === params.threadId) : params.threaded ? rows.filter(message => !message.parentId) : rows };
  },
  sendMessage: async ({ content, parentId }) => {
    const message = { id: `preview-message-${Date.now()}`, parentId: parentId || null, conversationId: conversation.id, content, senderId: previewUser.id, isOwnMessage: true, createdAt: new Date().toISOString(), reactions: [] };
    chat = [...chat, message];
    return message;
  },
  deleteMessage: async id => { chat = chat.filter(message => message.id !== id); },
  markConversationRead: noop, markAllNotificationsRead: noop, markNotificationRead: noop,
};
export default new Proxy(api, {
  get(target, name) {
    if (name in target) return target[name];
    return async () => { throw new Error('This action needs the iPhone app. This preview uses sample data.'); };
  },
});
