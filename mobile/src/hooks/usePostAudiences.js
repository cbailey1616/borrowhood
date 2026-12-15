import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import api from '../services/api';
import { initialVisibility, audienceNames } from '../utils/sharingAudiences';
import { requestAudienceProblem } from '../utils/requestForm';

// Refresh access on return from Friends or joining a neighborhood. Only a new
// post gets defaults. Refocusing, retrying or resuming cannot widen the audience.
export default function usePostAudiences({ user, navigation, formData, setFormData,
  draft, request = false, keepPrivate = false, initialCommunityId, originalCommunityId }) {
  const editing = !draft;
  const { visibility, audienceCommunityId } = formData;
  const [access, setAccess] = useState({ loading: true, friends: { count: 0 } });
  const { loading, communities = [], communityError, friends } = access;
  const hasNeighborhood = visibility.includes('neighborhood');
  // A saved selection always wins over the feed shortcut, even after a reorder.
  const selectedId = audienceCommunityId || (hasNeighborhood &&
    (originalCommunityId || formData.__submission?.payload?.communityId));
  const startingId = !draft?.restored && !editing && !keepPrivate ? initialCommunityId : undefined;
  const preferred = communities.find(group => group.id === (selectedId || startingId));
  const community = preferred || (communities.length === 1 && !selectedId ? communities[0] : undefined);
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
    if ((startingId && !preferred) || (!community && (communityError || communities.length > 1))) return;
    setFormData(previous => ({
      ...previous, visibility: initialVisibility({ community, friends }), audienceCommunityId: community?.id,
    }), { markChanged: false });
  }, [draft?.ready, draft?.restored, loading, keepPrivate, community, friends, setFormData,
    startingId, preferred, communities.length, communityError]);

  const townName = user?.city?.trim() && user?.state?.trim() ? user.city.trim() : '';
  const town = townName ? `${townName}, ${user.state.trim()}` : '';
  const hasTown = visibility.includes('town');
  const changedNeighborhood = hasNeighborhood && selectedId && !preferred;
  const unnamedDraft = draft?.restored && hasNeighborhood && !selectedId;
  // Older Wanted responses omit the neighborhood ID. Do not guess a name or
  // overwrite the saved group with the first membership on an unrelated edit.
  const preserveGroup = editing && hasNeighborhood && !audienceCommunityId;
  const communityName = changedNeighborhood || unnamedDraft || (preserveGroup && !originalCommunityId) ? undefined : community?.name;
  const onChange = ({ visibility: next, circleId, communityId }) => {
    chosen.current = true;
    setFormData(previous => ({
      ...previous, visibility: next, ...(!request && { circleId }),
      audienceTown: !next.includes('town') ? undefined : hasTown ? previous.audienceTown : town,
      audienceCommunityId: !next.includes('neighborhood') ? undefined
        : communityId || (hasNeighborhood ? previous.audienceCommunityId : community?.id),
    }));
  };

  // An existing private offer can be edited without publishing it. A new
  // listing (including a restored draft) always needs a real audience.
  const existingPrivate = editing && !request && visibility.length === 1 && visibility[0] === 'private';
  const selected = visibility.filter(scope => ['close_friends', 'neighborhood', 'town'].includes(scope)
    || (editing && !request && scope === 'circle'));
  const names = audienceNames(selected, communityName, townName);
  let problem;
  if (loading && ((!editing && !keepPrivate) || hasNeighborhood)) problem = 'Checking your audience…';
  else if (changedNeighborhood) problem = 'Your neighborhood changed. Deselect Neighborhood and choose who can see this post.';
  else if (unnamedDraft && communities.length) problem = 'Choose a neighborhood for this draft.';
  else if (hasNeighborhood && !communities.length) problem = 'Join a neighborhood or choose a different audience.';
  else if (hasTown && formData.audienceTown && formData.audienceTown !== town) {
    problem = 'Your town changed. Deselect Town and choose who can see this post.';
  } else if (hasTown && !townName && !editing) problem = 'Add your town and state in Profile or deselect Town.';
  else if (!existingPrivate && (!selected.length || selected.length !== visibility.length)) {
    problem = 'Choose who can see your post.';
  } else if (!editing || chosen.current) problem = requestAudienceProblem(visibility, friends);

  const label = existingPrivate ? 'Save changes'
    : !names ? 'Choose an audience'
    : editing ? `Save changes · ${names}`
    : `Post to ${names}`;

  return {
    communityId: editing && !audienceCommunityId ? undefined : hasNeighborhood ? community?.id : null,
    problem, label, names,
    pickerProps: {
      request, value: existingPrivate ? visibility : selected, onChange, circleId: formData.circleId,
      communityName, communities, selectedCommunityId: hasNeighborhood && !unnamedDraft ? selectedId : undefined,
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
