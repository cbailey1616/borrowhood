import { contactPhoneKey, indexPhoneContacts } from '../src/utils/contactPhone';

describe('address book lookup keys', () => {
  it.each([
    ['+1 (555) 222-3344', '5552223344'],
    ['1-555-222-3344 x 23', '5552223344'],
    ['5552223344 ext. 76', '5552223344'],
    ['5552223344;1234', '5552223344'],
    ['5552223344,32', '5552223344'],
    ['+44 555 222 3344', '445552223344'],
    ['555', null], [null, null], [123, null], ['', null],
    ['1111111111111111', null],
  ])('converts %p to %p', (number, expected) => {
    expect(contactPhoneKey(number)).toBe(expected);
  });
});

describe('saved contact groups', () => {
  it('keeps all aliases locally and never repeats a matched contact in Other contacts', () => {
    const index = indexPhoneContacts([
      { id: 1, name: 'Garden Club', phoneNumbers: [{ number: '2025550111' }, { number: '2025550112' }] },
      { id: 2, name: 'Our gardener', phoneNumbers: [{ number: '+1 (202) 555-0112' }] },
      { id: 3, name: 'Coach', phoneNumbers: [{ number: '2025550113' }] },
      { id: 4, name: 'Gym', phoneNumbers: [{ number: '2025550113' }] },
      { id: 5, firstName: 'Email', lastName: 'Only' },
      { id: 6, phoneNumbers: [{ number: '2025550114' }] },
    ]);
    const member = { id: 'member', matchedPhone: '2025550112' };
    expect(index.numbers).toEqual(['2025550111', '2025550112', '2025550113', '2025550114']);
    expect(index.withSavedNames(member).savedNames).toEqual(['Garden Club', 'Our gardener']);
    expect(index.unmatched([member]).map(contact => contact.name)).toEqual(['Coach', 'Gym', 'Email Only', '2025550114']);
  });
});
