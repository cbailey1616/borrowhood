import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import api from '../services/api';
import { initialVisibility, audienceNames } from '../utils/sharingAudiences';
import { requestAudienceProblem } from '../utils/requestForm';

// Refresh access on return from Friends or joining a neighborhood. Only a new
// post gets defaults. Refocusing, retrying or resuming cannot widen the audience.
export default function usePostAudiences({ user, navigation, formData, setFormData,
  draft, request = false, keepPrivate = false, originalCommunityId }) {
  const editing = !draft;
  const { visibility, audienceCommunityId } = formData;
  const [access, setAccess] = useState({ loading: true, friends: { count: 0 } });
  const { loading, community, communityError, friends } = access;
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
        community: rows?.find(row => row.id === originalCommunityId) || rows?.[0],
        communityError: groups.status === 'rejected',
      });
    });
    return () => { active = false; };
  }, [user?.id, originalCommunityId, retry]));

  useEffect(() => {
    if (!draft?.ready || draft.restored || loading || chosen.current || keepPrivate) return;
    chosen.current = true;
    const next = initialVisibility({ community, friends });
    setFormData(previous => ({
      ...previous, visibility: next, audienceCommunityId: community?.id,
    }), { markChanged: false });
  }, [draft?.ready, draft?.restored, loading, keepPrivate, community, friends, setFormData]);

  const townName = user?.city?.trim() && user?.state?.trim() ? user.city.trim() : '';
  const town = townName ? `${townName}, ${user.state.trim()}` : '';
  const hasTown = visibility.includes('town');
  const hasNeighborhood = visibility.includes('neighborhood');
  const selectedId = audienceCommunityId || originalCommunityId || formData.__submission?.payload?.communityId;
  const changedNeighborhood = hasNeighborhood && selectedId && selectedId !== community?.id;
  // Older Wanted responses omit the neighborhood ID. Do not guess a name or
  // overwrite the saved group with the first membership on an unrelated edit.
  const preserveGroup = editing && hasNeighborhood && !audienceCommunityId;
  const communityName = changedNeighborhood || (preserveGroup && !originalCommunityId) ? undefined : community?.name;
  const onChange = ({ visibility: next, circleId }) => {
    chosen.current = true;
    setFormData(previous => ({
      ...previous, visibility: next, ...(!request && { circleId }),
      audienceTown: !next.includes('town') ? undefined : hasTown ? previous.audienceTown : town,
      audienceCommunityId: !next.includes('neighborhood') ? undefined
        : hasNeighborhood ? previous.audienceCommunityId : community?.id,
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
  else if (hasNeighborhood && !community?.id) problem = 'Join a neighborhood or choose a different audience.';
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
    communityId: editing && !audienceCommunityId ? undefined : community?.id || null,
    problem, label,
    pickerProps: {
      request, value: existingPrivate ? visibility : selected, onChange, circleId: formData.circleId,
      communityName, neighborhoodAvailable: Boolean(community?.id),
      townName, friendsAvailable: friends.count > 0, audienceProblem: problem, audienceLoading: loading,
      onRetryAudience: friends.error || communityError ? () => setRetry(index => index + 1) : undefined,
      onInviteFriends: () => navigation.navigate('Friends', { fromPosting: true }),
      onJoinNeighborhood: () => navigation.navigate('JoinCommunity', { fromPosting: true }),
      onCreateNeighborhood: () => navigation.navigate('JoinCommunity', { create: true, fromPosting: true }),
      onAddTown: !townName ? () => navigation.navigate('EditProfile') : undefined,
    },
  };
}
