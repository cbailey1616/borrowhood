import React from 'react';
import { ThemedAlert as Alert } from '../../../src/components/ThemedAlert';
import { render, fireEvent } from '@testing-library/react-native';
import SharingPicker from '../../../src/components/SharingPicker';

jest.mock('../../../src/hooks/useReduceMotion', () => () => true);

const onChange = jest.fn();
const onVerify = jest.fn();
beforeEach(() => { jest.clearAllMocks(); });
afterEach(() => jest.restoreAllMocks());

it('describes Town visibility without a borrowing verification prompt', () => {
  const screen = render(<SharingPicker value={['town']} onChange={onChange} />);
  expect(screen.getByText('People in your town can see this item.')).toBeTruthy();
  expect(screen.queryByText(/verify your identity/)).toBeNull();
  for (const props of [{ request: true }, { listingType: 'giveaway' }, { listingType: 'sell' }]) {
    screen.rerender(<SharingPicker value={['town']} onChange={onChange} {...props} />);
    expect(screen.getByText('Town members can see this post, your name, and your profile.')).toBeTruthy();
    expect(screen.queryByText(/Your name and profile are hidden/)).toBeNull();
  }
});

it('selecting Town keeps Friends without adding Neighborhood', () => {
  const { getByLabelText } = render(<SharingPicker value={['close_friends']} onChange={onChange} verified />);
  fireEvent.press(getByLabelText('Town'));
  expect(onChange).toHaveBeenCalledWith({ visibility: ['close_friends', 'town'], circleId: null });
});

it('clears the audience instead of creating a private post when the last choice is unchecked', () => {
  const { getByLabelText } = render(<SharingPicker value={['close_friends']} onChange={onChange} />);
  fireEvent.press(getByLabelText('Friends'));
  expect(onChange).toHaveBeenCalledWith({ visibility: [], circleId: null });
});

it.each(['lend', 'sell', 'giveaway'])('offers three audiences and does not publish on mount for %s', listingType => {
  const { getByLabelText, getAllByRole, queryByLabelText } = render(<SharingPicker listingType={listingType} onChange={onChange} />);
  expect(queryByLabelText('Only me')).toBeNull();
  expect(queryByLabelText('Change who can see this item')).toBeNull();
  expect(getAllByRole('checkbox')).toHaveLength(3);
  for (const label of ['Friends', 'Neighborhood', 'Town']) {
    expect(getByLabelText(label).props.accessibilityState.checked).toBe(false);
  }
  expect(onChange).not.toHaveBeenCalled();
});

it('selects friends directly without a blocking popup', () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  const { getByLabelText } = render(<SharingPicker onChange={onChange} />);
  fireEvent.press(getByLabelText('Friends'));
  expect(alert).not.toHaveBeenCalled();
  expect(onChange).toHaveBeenCalledWith({ visibility: ['close_friends'], circleId: null });
});

it('keeps all three checked when selected sequentially', () => {
  function Form() {
    const [value, setValue] = React.useState(['private']);
    return <SharingPicker value={value} verified onChange={next => setValue(next.visibility)} />;
  }
  const { getByLabelText } = render(<Form />);
  ['Friends', 'Neighborhood', 'Town'].forEach(label => fireEvent.press(getByLabelText(label)));
  ['Friends', 'Neighborhood', 'Town'].forEach(label =>
    expect(getByLabelText(label).props.accessibilityState.checked).toBe(true));
});

const communities = [{ id: 'south', name: 'South Hill' }, { id: 'north', name: 'North End' }];

it('shares directly with the only available neighborhood when explicitly checked', () => {
  const screen = render(<SharingPicker value={['private']} onChange={onChange} communities={[communities[0]]} />);
  fireEvent.press(screen.getByLabelText('Neighborhood'));
  expect(screen.queryByText('Choose neighborhoods')).toBeNull();
  expect(onChange).toHaveBeenCalledWith({ visibility: ['neighborhood'], communityIds: ['south'], circleId: null });
});

it.each([false, true])('adds a second neighborhood without toggling the audience (request=%s)', request => {
  const visibility = ['close_friends', 'neighborhood'];
  const screen = render(<SharingPicker request={request} value={visibility} onChange={onChange}
    communityName="South Hill" communities={communities} selectedCommunityIds={['south']} />);

  expect(screen.getByRole('checkbox', { name: 'South Hill', checked: true })).toBeTruthy();
  expect(screen.getByText('Neighborhood')).toBeTruthy();
  expect(screen.getByText('South Hill')).toBeTruthy();
  fireEvent.press(screen.getByRole('button', { name: 'Change neighborhood' }));
  expect(screen.getByText('Choose neighborhoods')).toBeTruthy();
  expect(screen.getByRole('checkbox', { name: 'South Hill', checked: true })).toBeTruthy();
  fireEvent.press(screen.getByText('North End'));
  expect(screen.getByText('2 selected')).toBeTruthy();
  expect(onChange).not.toHaveBeenCalled();
  fireEvent.press(screen.getByText('Done'));
  expect(onChange).toHaveBeenCalledTimes(1);
  expect(onChange).toHaveBeenCalledWith({ visibility, communityIds: ['south', 'north'], circleId: null });
  expect(screen.queryByText('Choose neighborhoods')).toBeNull();

  screen.rerender(<SharingPicker request={request} value={visibility} onChange={onChange}
    communityName="South Hill and North End" communities={communities} selectedCommunityIds={['south', 'north']} />);
  expect(screen.getByText('Neighborhoods')).toBeTruthy();
  fireEvent.press(screen.getByText('South Hill and North End'));
  expect(onChange).toHaveBeenLastCalledWith({ visibility: ['close_friends'], circleId: null });
});

it('starts with no preselection and keeps the existing audiences on confirmation', () => {
  const screen = render(<SharingPicker value={['circle', 'town']} circleId="circle-1" onChange={onChange}
    communities={communities} />);
  fireEvent.press(screen.getByLabelText('Neighborhood'));
  expect(screen.getAllByRole('checkbox', { checked: false })).toHaveLength(2);
  expect(screen.getByRole('button', { name: 'Done' })).toBeDisabled();
  fireEvent.press(screen.getByText('North End'));
  fireEvent.press(screen.getByText('South Hill'));
  expect(onChange).not.toHaveBeenCalled();
  fireEvent.press(screen.getByText('Done'));
  expect(onChange).toHaveBeenCalledWith({
    visibility: ['circle', 'town', 'neighborhood'], communityIds: ['north', 'south'], circleId: 'circle-1',
  });
});

it('discards unconfirmed changes on Cancel or accessibility escape and allows replacing a selection', () => {
  const screen = render(<SharingPicker value={['neighborhood']} onChange={onChange}
    communityName="South Hill" communities={communities} selectedCommunityIds={['south']} />);
  for (const cancel of [true, false]) {
    fireEvent.press(screen.getByLabelText('Change neighborhood'));
    fireEvent.press(screen.getByRole('checkbox', { name: 'North End', checked: false }));
    if (cancel) fireEvent.press(screen.getByText('Cancel'));
    else fireEvent(screen.getByRole('checkbox', { name: 'North End' }), 'accessibilityEscape');
    expect(screen.queryByText('Choose neighborhoods')).toBeNull();
    expect(onChange).not.toHaveBeenCalled();
  }
  fireEvent.press(screen.getByLabelText('Change neighborhood'));
  fireEvent.press(screen.getByText('South Hill'));
  expect(screen.getByRole('button', { name: 'Done' })).toBeDisabled();
  fireEvent.press(screen.getByText('North End'));
  fireEvent.press(screen.getByText('Done'));
  expect(onChange).toHaveBeenCalledWith({ visibility: ['neighborhood'], communityIds: ['north'], circleId: null });
});

it('never confirms unavailable memberships or chooses a replacement automatically', () => {
  const screen = render(<SharingPicker value={['neighborhood']} onChange={onChange}
    communities={[communities[1]]} selectedCommunityIds={['south']} />);
  fireEvent.press(screen.getByLabelText('Change neighborhood'));
  expect(screen.getByRole('button', { name: 'Done' })).toBeDisabled();
  fireEvent.press(screen.getByText('North End'));
  fireEvent.press(screen.getByText('Done'));
  expect(onChange).toHaveBeenCalledWith({ visibility: ['neighborhood'], communityIds: ['north'], circleId: null });
});

it('lets unverified users select Town without opening verification', () => {
  const { getByLabelText } = render(<SharingPicker onChange={onChange} onVerify={onVerify} verified={false} />);
  fireEvent.press(getByLabelText('Town'));
  expect(onVerify).not.toHaveBeenCalled();
  expect(onChange).toHaveBeenCalledWith({ visibility: ['town'], circleId: null });
});

it('does not add unavailable groups when Town is selected', () => {
  const screen = render(<SharingPicker onChange={onChange} friendsAvailable={false} neighborhoodAvailable={false} />);
  fireEvent.press(screen.getByLabelText('Town'));
  expect(onChange).toHaveBeenCalledWith({ visibility: ['town'], circleId: null });
});

it.each([false, true])('keeps explicit opt-outs when Town is toggled (request=%s)', request => {
  function Form() {
    const [value, setValue] = React.useState(['close_friends', 'neighborhood', 'town']);
    return <SharingPicker value={value} request={request} onChange={next => setValue(next.visibility)} />;
  }
  const screen = render(<Form />);
  fireEvent.press(screen.getByLabelText('Friends'));
  fireEvent.press(screen.getByLabelText('Town'));
  fireEvent.press(screen.getByLabelText('Town'));
  expect(screen.getByLabelText('Friends').props.accessibilityState.checked).toBe(false);
  expect(screen.getByLabelText('Neighborhood').props.accessibilityState.checked).toBe(true);
  expect(screen.getByLabelText('Town').props.accessibilityState.checked).toBe(true);
  fireEvent.press(screen.getByLabelText('Friends'));
  expect(screen.getByLabelText('Friends').props.accessibilityState.checked).toBe(true);
});

it('leaves a restored Town-only choice unchanged, including when Town is toggled', () => {
  function Form() {
    const [value, setValue] = React.useState(['town']);
    return <SharingPicker value={value} onChange={next => { onChange(next); setValue(next.visibility); }} />;
  }
  const screen = render(<Form />);
  expect(onChange).not.toHaveBeenCalled();
  fireEvent.press(screen.getByLabelText('Town'));
  fireEvent.press(screen.getByLabelText('Town'));
  expect(onChange).toHaveBeenLastCalledWith({ visibility: ['town'], circleId: null });
});

it('allows unchecking an unavailable group without opening its join flow', () => {
  const screen = render(<SharingPicker value={['neighborhood', 'town']} neighborhoodAvailable={false} onChange={onChange} />);
  fireEvent.press(screen.getByLabelText('Neighborhood'));
  expect(onChange).toHaveBeenCalledWith({ visibility: ['town'], circleId: null });
  expect(screen.queryByText('Find your neighborhood')).toBeNull();
});

it('offers the same friends, neighborhood, and town choices used elsewhere', () => {
  const { getByLabelText, queryByLabelText } = render(<SharingPicker onChange={onChange} />);
  expect(getByLabelText('Friends')).toBeTruthy();
  expect(getByLabelText('Neighborhood')).toBeTruthy();
  expect(getByLabelText('Town')).toBeTruthy();
  expect(queryByLabelText('A group')).toBeNull();
});

it.each(['Join a neighborhood', 'Create a neighborhood'])('opens %s after removing the local prompt', label => {
  const join = jest.fn(); const create = jest.fn();
  const screen = render(<SharingPicker onChange={onChange} neighborhoodAvailable={false}
    onJoinNeighborhood={join} onCreateNeighborhood={create} />);
  fireEvent.press(screen.getByLabelText('Neighborhood'));
  expect(screen.getByText('Find your neighborhood')).toBeTruthy();
  expect(onChange).not.toHaveBeenCalled();
  fireEvent.press(screen.getByText(label));
  expect(label.startsWith('Join') ? join : create).toHaveBeenCalledTimes(1);
  expect(screen.queryByText('Find your neighborhood')).toBeNull();
});

it('dismissing the neighborhood prompt leaves the selection alone and can reopen', () => {
  const screen = render(<SharingPicker onChange={onChange} neighborhoodAvailable={false} />);
  for (let i = 0; i < 3; i++) {
    fireEvent.press(screen.getByLabelText('Neighborhood'));
    fireEvent.press(screen.getByText('Not now'));
    expect(screen.queryByText('Find your neighborhood')).toBeNull();
  }
  expect(onChange).not.toHaveBeenCalled();
});

it('lets an owner remove a previously shared group without losing Town', () => {
  const screen = render(<SharingPicker value={['circle', 'town']} circleId="circle-1" onChange={onChange} />);
  expect(screen.queryByLabelText('Only me')).toBeNull();
  fireEvent.press(screen.getByLabelText('Private group'));
  expect(onChange).toHaveBeenCalledWith({ visibility: ['town'], circleId: null });
});

it('never offers Only me on a Wanted post and allows clearing the final audience', () => {
  const screen = render(<SharingPicker request value={['town']} onChange={onChange} />);
  expect(screen.queryByLabelText('Only me')).toBeNull();
  fireEvent.press(screen.getByLabelText('Town'));
  expect(onChange).toHaveBeenCalledWith({ visibility: [], circleId: null });
});
