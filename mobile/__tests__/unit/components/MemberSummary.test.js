import React from 'react';
import { Text, StyleSheet } from 'react-native';
import { render, fireEvent, within } from '@testing-library/react-native';
import MemberSummary from '../../../src/components/MemberSummary';
import VerifiedBadge from '../../../src/components/VerifiedBadge';

jest.mock('../../../src/context/AuthContext', () => ({ useAuth: () => ({ user: null }) }));
jest.mock('../../../src/context/ErrorContext', () => ({ useError: () => ({ showError: jest.fn(), showToast: jest.fn() }) }));

it('keeps compact queue identities together without an exchange count', () => {
  const screen = render(<MemberSummary compact showExchangeCount={false} user={{ endorsement: { completedCount: 6, score: 85 } }}>
    <Text>Alexandra Very Long Display Name</Text><VerifiedBadge />
  </MemberSummary>);
  expect(screen.queryByText(/completed exchanges/)).toBeNull();
  expect(StyleSheet.flatten(screen.getByTestId('MemberSummary.identity').props.style)).toMatchObject({ gap: 4, flexWrap: 'nowrap' });
  fireEvent.press(screen.getByLabelText('Neighbor rating: Good, Archer'));
  expect(screen.getByText('Neighbor rating')).toBeTruthy();
});

it('shows New neighbor once alongside the actual completed count', () => {
  const screen = render(<MemberSummary profileHeader user={{ totalTransactions: 6, endorsement: { completedCount: 1, score: null } }}>
    <Text>Chris Bailey</Text>
  </MemberSummary>);
  const identity = within(screen.getByTestId('MemberSummary.identity'));
  expect(identity.getByText('Chris Bailey')).toBeTruthy();
  expect(screen.getByText('1 completed exchange')).toBeTruthy();
  expect(screen.getByText('New neighbor')).toBeTruthy();
  fireEvent.press(screen.getByRole('button', { name: 'New neighbor. 1 completed exchange' }));
  expect(screen.getByText('Getting started')).toBeTruthy();
});

it.each([false, true])('keeps verification by the name and shows the rank directly on the exchange row (centered: %s)', centered => {
  const screen = render(<MemberSummary profileHeader centered={centered} user={{ endorsement: { completedCount: 6, score: 85 } }}>
    <Text>Chris Bailey</Text><VerifiedBadge />
  </MemberSummary>);
  const identity = within(screen.getByTestId('MemberSummary.identity'));
  expect(identity.getByText('Chris Bailey')).toBeTruthy();
  expect(screen.getByText('Archer')).toBeTruthy();
  expect(identity.getByLabelText('Verified identity')).toBeTruthy();
  expect(screen.getByText('6 completed exchanges')).toBeTruthy();
  expect(screen.queryByText(/% positive/)).toBeNull();
  expect(StyleSheet.flatten(screen.getByTestId('MemberSummary.identity').props.style)).toMatchObject({ flexWrap: 'nowrap', alignItems: 'center' });
  fireEvent.press(screen.getByLabelText('Neighbor rank: Archer. 6 completed exchanges'));
  const row = within(screen.getByTestId('RankInfo.level.Archer'));
  expect(row.getByText('Archer')).toBeTruthy();
  expect(screen.getByLabelText('Archer, Good, Current')).toBeTruthy();
});

it.each([false, true])('keeps profile names clear until a real rank is available (centered: %s)', centered => {
  const screen = render(<MemberSummary profileHeader centered={centered} user={{ totalTransactions: 6 }}>
    <Text>Chris Bailey</Text><VerifiedBadge />
  </MemberSummary>);
  expect(screen.getByText('Chris Bailey')).toBeTruthy();
  expect(screen.getByLabelText('Verified identity')).toBeTruthy();
  expect(screen.queryByText('Rank unavailable')).toBeNull();
  expect(screen.queryByLabelText(/Neighbor rank/)).toBeNull();
  expect(screen.queryByText('New neighbor')).toBeNull();
  expect(screen.getByText('6 completed exchanges')).toBeTruthy();
  screen.rerender(<MemberSummary profileHeader centered={centered} user={{ endorsement: { completedCount: 6, score: 85 } }}>
    <Text>Chris Bailey</Text><VerifiedBadge />
  </MemberSummary>);
  fireEvent.press(screen.getByRole('button', { name: 'Neighbor rank: Archer. 6 completed exchanges' }));
  expect(screen.getByLabelText('Archer, Good, Current')).toBeTruthy();
});

it.each([
  [59, 'Outlaw'], [60, 'Jester'], [75, 'Archer'], [90, 'Ranger'], [97, 'Robin'],
])('shows the illustrated %s level on the profile and opens its guide', (score, name) => {
  const screen = render(<MemberSummary profileHeader user={{ endorsement: { completedCount: 3, score } }} />);
  const row = screen.getByRole('button', { name: `Neighbor rank: ${name}. 3 completed exchanges` });
  expect(within(row).getByText(name)).toBeTruthy();
  fireEvent.press(row);
  expect(screen.getByTestId(`RankInfo.level.${name}`).props.accessibilityLabel).toMatch(/, Current$/);
});

it.each([
  [{ count: 0, percent: 95 }, null],
  [{ count: 1, percent: 0 }, '0% positive · 1 rating'],
  [{ count: 2, percent: 100 }, '100% positive · 2 ratings'],
  [{ count: 11, percent: 91 }, '91% positive · 11 ratings'],
  [{ count: 3, percent: null }, '3 ratings'],
  [{ percent: 90 }, null],
])('uses feedback directly and never presents the rank score as a percent for %j', (feedback, label) => {
  const screen = render(<MemberSummary profileHeader user={{ endorsement: { completedCount: 12, score: 78, ...feedback } }} />);
  expect(screen.getByText('12 completed exchanges')).toBeTruthy();
  expect(screen.queryByText(/78%/)).toBeNull();
  if (label) expect(screen.getByText(label)).toBeTruthy();
  else expect(screen.queryByText(/%|ratings?/)).toBeNull();
});

it('does not guess a count for profiles with missing exchange data', () => {
  const screen = render(<MemberSummary profileHeader user={{ endorsement: null }} />);
  expect(screen.getByText('Exchange count unavailable')).toBeTruthy();
  expect(screen.queryByText('New neighbor')).toBeNull();
  expect(screen.queryByText('0 completed exchanges')).toBeNull();
});

it('opens rating details from a notification and clears the request on close', () => {
  const onRatingClose = jest.fn();
  const screen = render(<MemberSummary user={{ endorsement: { completedCount: 6, score: 90 } }} openRating onRatingClose={onRatingClose} />);
  expect(screen.getByLabelText('Rating level: Great')).toBeTruthy();
  fireEvent.press(screen.getByLabelText('Close rank explanation'));
  expect(onRatingClose).toHaveBeenCalledTimes(1);
  screen.rerender(<MemberSummary user={{ endorsement: { completedCount: 6, score: 90 } }} openRating={false} onRatingClose={onRatingClose} />);
  expect(screen.queryByText('Rating levels')).toBeNull();
});

it('shows a temporary New neighbor state, not a sixth tier or a hidden score', () => {
  const screen = render(<MemberSummary user={{ endorsement: { completedCount: 2, count: 1, percent: 100, score: null } }} />);
  expect(screen.getByLabelText('Neighbor rating: New neighbor')).toBeTruthy();
  expect(screen.queryByText('New neighbor')).toBeNull();
  expect(screen.getByText('2 completed exchanges')).toBeTruthy();
  expect(screen.queryByText(/100%|Endorsed/)).toBeNull();
  fireEvent.press(screen.getByLabelText('Neighbor rating: New neighbor'));
  expect(screen.getByText('Getting started')).toBeTruthy();
  expect(screen.getAllByTestId(/^RankInfo.level\./)).toHaveLength(5);
  expect(screen.queryByTestId('RankInfo.level.New neighbor')).toBeNull();
  expect(screen.queryByLabelText(/, Current$/)).toBeNull();
  expect(screen.queryByLabelText(/Rating level:/)).toBeNull();
});

it('replaces New neighbor with the qualitative rating and highlights only its tier', () => {
  const screen = render(<MemberSummary user={{ endorsement: { completedCount: 2, score: null } }} />);
  screen.rerender(<MemberSummary user={{ endorsement: { completedCount: 3, score: 78 } }} />);
  expect(screen.queryByText('New neighbor')).toBeNull();
  expect(screen.getByLabelText('Neighbor rating: Good, Archer')).toBeTruthy();
  expect(screen.queryByText('Good')).toBeNull();
  expect(screen.queryByText('Archer')).toBeNull();
  expect(screen.queryByText('78')).toBeNull();
  fireEvent.press(screen.getByLabelText('Neighbor rating: Good, Archer'));
  expect(screen.getByLabelText('Rating level: Good')).toBeTruthy();
  expect(screen.getByLabelText('Archer, Good, Current')).toBeTruthy();
  expect(screen.getAllByLabelText(/, Current$/)).toHaveLength(1);
  expect(screen.queryByText(/0\s*[-\u2013]\s*59|97\s*[-\u2013]\s*100|out of 100/)).toBeNull();
  expect(screen.getByText('How neighbor ratings work')).toBeTruthy();
  expect(screen.queryByText('Your neighbor journey')).toBeNull();
  fireEvent.press(screen.getByLabelText('Close rank explanation'));
  expect(screen.queryByText('Rating levels')).toBeNull();
});

it('keeps missing rating data distinct from being a new member', () => {
  const screen = render(<MemberSummary user={{ totalTransactions: 20, endorsement: { percent: 100, count: 20 } }} />);
  expect(screen.getByText('20 completed exchanges')).toBeTruthy();
  expect(screen.queryByLabelText(/Neighbor rating:/)).toBeNull();
  expect(screen.queryByText('New neighbor')).toBeNull();
  expect(screen.queryByText('100%')).toBeNull();
  expect(screen.queryByText('Rating levels')).toBeNull();
  expect(screen.queryByLabelText(/, Current$/)).toBeNull();
});

it.each([false, true])('keeps the name, verification, and tappable rank together (centered: %s)', centered => {
  const screen = render(<MemberSummary user={{ endorsement: { completedCount: 6, score: 85 } }} centered={centered}>
    <Text style={{ flexShrink: 1 }}>Alexandra Very Long Display Name</Text>
    <VerifiedBadge />
  </MemberSummary>);
  const identity = within(screen.getByTestId('MemberSummary.identity'));
  expect(identity.getByText('Alexandra Very Long Display Name')).toBeTruthy();
  expect(identity.getByLabelText('Verified identity')).toBeTruthy();
  const badge = identity.getByRole('button', { name: 'Neighbor rating: Good, Archer' });
  expect(StyleSheet.flatten(badge.props.style)).toMatchObject({ width: 44, minHeight: 44 });
  expect(identity.queryByText('6 completed exchanges')).toBeNull();
  expect(screen.getByText('6 completed exchanges')).toBeTruthy();
  const stopPropagation = jest.fn();
  fireEvent.press(badge, { stopPropagation });
  expect(stopPropagation).toHaveBeenCalledTimes(1);
  expect(screen.getByText('Neighbor rating')).toBeTruthy();
});

it('separates actual feedback from the hidden rank and explains it on demand', () => {
  const user = { endorsement: { completedCount: 24, score: 89, count: 6, percent: 83 } };
  const screen = render(<MemberSummary user={user} profileHeader isOwnProfile />);
  const open = () => fireEvent.press(screen.getByLabelText('Neighbor rank: Archer. 24 completed exchanges. 83% positive · 6 ratings'));
  open();
  const sheet = within(screen.getByTestId('RankInfo.sheet'));
  for (const text of ['24', 'Exchanges', '83%', 'Positive', '6', 'Ratings', 'Good standing', 'Your neighbor journey']) {
    expect(sheet.getByText(text)).toBeTruthy();
  }
  expect(sheet.getByLabelText('Archer, Good, Current')).toBeTruthy();
  const help = sheet.getByRole('button', { name: 'How neighbor ratings work', expanded: false });
  expect(sheet.queryByText(/Neutral feedback/)).toBeNull();
  fireEvent.press(help);
  expect(sheet.getByRole('button', { name: 'How neighbor ratings work', expanded: true })).toBeTruthy();
  expect(sheet.getByText(/Neutral feedback/)).toBeTruthy();
  expect(sheet.queryByText(/89|75%|85%|95%|points|more ratings until/i)).toBeNull();
  fireEvent.press(help);
  expect(sheet.queryByText(/Neutral feedback/)).toBeNull();
  fireEvent.press(help);
  const backdrop = screen.getByTestId('RankInfo.backdrop', { includeHiddenElements: true });
  expect(StyleSheet.flatten(backdrop.props.style)).toMatchObject({ position: 'absolute', bottom: 0, top: 0, left: 0, right: 0 });
  fireEvent.press(backdrop);
  expect(screen.queryByTestId('RankInfo.sheet')).toBeNull();
  open();
  expect(screen.queryByText(/Neutral feedback/)).toBeNull();
  fireEvent(screen.getByTestId('RankInfo.sheet'), 'accessibilityEscape');
  expect(screen.queryByTestId('RankInfo.sheet')).toBeNull();
});

it.each([
  [{ count: 0, percent: 100 }, '0 ratings', 'Positive unavailable'],
  [{ count: 1, percent: 0 }, '1 rating', '0% positive'],
  [{ count: 2, percent: null }, '2 ratings', 'Positive unavailable'],
  [{ count: 3, percent: 101 }, '3 ratings', 'Positive unavailable'],
  [{ percent: 90 }, 'Ratings unavailable', 'Positive unavailable'],
])('keeps absent feedback distinct from zero in the card for %j', (feedback, countLabel, positiveLabel) => {
  const screen = render(<MemberSummary openRating user={{ endorsement: { completedCount: 9, score: 70, ...feedback } }} />);
  const sheet = within(screen.getByTestId('RankInfo.sheet'));
  expect(sheet.getByLabelText(countLabel)).toBeTruthy();
  expect(sheet.getByLabelText(positiveLabel)).toBeTruthy();
  expect(sheet.queryByText('70%')).toBeNull();
});

it('never invents an exchange count or an active rank for an incomplete notification', () => {
  const screen = render(<MemberSummary user={{}} openRating />);
  expect(screen.getByLabelText('Exchanges unavailable')).toBeTruthy();
  expect(screen.getByText('Rank unavailable')).toBeTruthy();
  expect(screen.queryByLabelText(/, Current$/)).toBeNull();
});
