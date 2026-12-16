import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import api from '../services/api';
import { initialVisibility, audienceNames, communityIdsForPost } from '../utils/sharingAudiences';
import { requestAudienceProblem } from '../utils/requestForm';

// Refresh access on return from Friends or joining a neighborhood. Only a new
// post gets defaults. Refocusing, retrying or resuming cannot widen the audience.
export default function usePostAudiences({ user, navigation, formData, setFormData,
  draft, request = false, keepPrivate = false, initialCommunityId, originalCommunityId, originalCommunityIds }) {
  const editing = !draft;
  const { visibility, audienceCommunityId, audienceCommunityIds } = formData;
  const [access, setAccess] = useState({ loading: true, friends: { count: 0 } });
  const { loading, communities = [], communityError, friends } = access;
  const hasNeighborhood = visibility.includes('neighborhood');
  // A saved selection always wins over the feed shortcut, even after a reorder.
  const saved = audienceCommunityIds || audienceCommunityId
    ? { communityIds: audienceCommunityIds, communityId: audienceCommunityId }
    : editing ? { communityIds: originalCommunityIds, communityId: originalCommunityId }
    : formData.__submission?.payload;
  const selectedIds = hasNeighborhood ? communityIdsForPost(saved) : [];
  const startingId = !draft?.restored && !editing && !keepPrivate ? initialCommunityId : undefined;
  const initialGroup = startingId ? communities.find(group => group.id === startingId)
    : communities.length === 1 ? communities[0] : undefined;
  const [retry, setRetry] = useState(0);
  const chosen = useRef(false);

  useFocusEffect(useCallback(() => {
    let active = true;
    setAccess(previous => ({ ...previous, loading: true }));
    Promise.allSettled([api.getFriends(), api.getCommunities({ member: true })]).then(([people, groups]) => {
      if (!active) return;
      const rows = groups.value;
      setAccess({
        loading: false,
        friends: { count: people.value?.length || 0, error: people.status === 'rejected' },
        communities: Array.isArray(rows) ? rows.filter(row => row?.id) : [],
        communityError: groups.status === 'rejected',
      });
    });
    return () => { active = false; };
  }, [user?.id, retry]));

  useEffect(() => {
    if (!draft?.ready || draft.restored || loading || chosen.current || keepPrivate) return;
    chosen.current = true;
    // Never substitute the first membership (or Friends) for a missing group.
    if (!initialGroup && (startingId || communityError || communities.length > 1)) return;
    setFormData(previous => ({
      ...previous, visibility: initialVisibility({ community: initialGroup, friends }),
      audienceCommunityIds: initialGroup ? [initialGroup.id] : undefined,
    }), { markChanged: false });
  }, [draft?.ready, draft?.restored, loading, keepPrivate, initialGroup, friends, setFormData,
    startingId, communities.length, communityError]);

  const townName = user?.city?.trim() && user?.state?.trim() ? user.city.trim() : '';
  const town = townName ? `${townName}, ${user.state.trim()}` : '';
  const hasTown = visibility.includes('town');
  const groups = selectedIds.map(id => communities.find(group => group.id === id));
  const changedNeighborhood = groups.some(group => !group);
  // Older Wanted responses omit the neighborhood ID. Never guess a group on
  // unrelated edits. New posts and restored drafts need an explicit selection.
  const unnamedDraft = !editing && hasNeighborhood && !selectedIds.length;
  const groupNames = groups.length && !changedNeighborhood ? groups.map(group => group.name || 'Neighborhood') : undefined;
  const communityName = !hasNeighborhood && communities.length === 1 ? communities[0].name
    : groupNames?.length > 2 ? `${groupNames[0]}, ${groupNames[1]} and ${groupNames.length - 2} more`
    : groupNames && audienceNames(['neighborhood'], groupNames);
  const onChange = ({ visibility: next, circleId, communityIds }) => {
    chosen.current = true;
    const nextIds = !next.includes('neighborhood') ? undefined : communityIds ??
      (hasNeighborhood ? selectedIds : communities.length === 1 ? [communities[0].id] : []);
    setFormData(previous => ({
      ...previous, visibility: next, ...(!request && { circleId }),
      audienceTown: !next.includes('town') ? undefined : hasTown ? previous.audienceTown : town,
      audienceCommunityId: undefined,
      audienceCommunityIds: nextIds,
    }));
  };

  // An existing private offer can be edited without publishing it. A new
  // listing (including a restored draft) always needs a real audience.
  const existingPrivate = editing && !request && visibility.length === 1 && visibility[0] === 'private';
  const selected = visibility.filter(scope => ['close_friends', 'neighborhood', 'town'].includes(scope)
    || (editing && !request && scope === 'circle'));
  const names = audienceNames(selected, groupNames, townName);
  let problem;
  if (loading && ((!editing && !keepPrivate) || hasNeighborhood)) problem = 'Checking your audience…';
  else if (hasNeighborhood && communityError) problem = 'We couldn’t check your neighborhoods.';
  else if (hasNeighborhood && !communities.length) problem = 'Join a neighborhood or choose a different audience.';
  else if (changedNeighborhood) problem = selectedIds.length > 1
    ? 'A neighborhood you chose is no longer available. Review who can see this post.'
    : 'Your neighborhood changed. Choose who can see this post again.';
  else if (unnamedDraft) problem = 'Choose a neighborhood for this draft.';
  else if (hasTown && formData.audienceTown && formData.audienceTown !== town) {
    problem = 'Your town changed. Deselect Town and choose who can see this post.';
  } else if (hasTown && !townName && !editing) problem = 'Add your town and state in Profile or deselect Town.';
  else if (!existingPrivate && (!selected.length || selected.length !== visibility.length)) {
    problem = 'Choose who can see your post.';
  } else if (!editing || chosen.current) problem = requestAudienceProblem(visibility, friends);

  const label = !existingPrivate && !names ? 'Choose an audience'
    : editing ? 'Save changes'
    : request ? 'Post request' : 'Post item';
  const submitHint = names && !existingPrivate ? `Visible to ${names}.` : undefined;

  return {
    communityId: selectedIds.length === 1 ? selectedIds[0] : null,
    communityIds: selectedIds.length ? selectedIds : undefined,
    problem, label, names, submitHint,
    pickerProps: {
      request, value: existingPrivate ? visibility : selected, onChange, circleId: formData.circleId,
      communityName, communities, selectedCommunityIds: selectedIds,
      neighborhoodAvailable: communities.length > 0,
      townName, friendsAvailable: friends.count > 0, audienceProblem: problem, audienceLoading: loading,
      onRetryAudience: friends.error || communityError ? () => setRetry(index => index + 1) : undefined,
      onInviteFriends: () => navigation.navigate('Friends', { fromPosting: true }),
      onJoinNeighborhood: () => navigation.navigate('JoinCommunity', { fromPosting: true }),
      onCreateNeighborhood: () => navigation.navigate('JoinCommunity', { create: true, fromPosting: true }),
      onAddTown: !townName ? () => navigation.navigate('EditProfile') : undefined,
    },
  };
}
