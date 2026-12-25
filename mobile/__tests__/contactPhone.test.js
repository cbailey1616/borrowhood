import { contactPhoneKey } from '../src/utils/contactPhone';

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
