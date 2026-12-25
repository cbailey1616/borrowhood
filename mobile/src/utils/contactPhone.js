// Keep this in sync with /users/contacts/match. An extension is not part of
// a member's number. Only the North American country code can be omitted.
export function contactPhoneKey(number) {
  if (typeof number !== 'string') return null;
  const main = number.split(/(?:ext\.?|x|#|[,;])/i, 1)[0];
  const digits = main.replace(/\D/g, '');
  if (digits.length < 10 || digits.length > 15) return null;
  return digits.length === 11 && digits.startsWith('1') ? digits.slice(1) : digits;
}

// Only the keys go to the matching endpoint. Labels and the original number
// used by the optional SMS action stay on this device.
export function indexPhoneContacts(contacts) {
  const namesByPhone = new Map();
  const savedContacts = [];
  for (const contact of contacts) {
    const name = contact.name?.trim() || [contact.firstName, contact.lastName].filter(Boolean).join(' ').trim();
    const keys = [];
    let firstPhone;
    for (const phone of contact.phoneNumbers || []) {
      const key = contactPhoneKey(phone?.number);
      if (!key) continue;
      keys.push(key);
      firstPhone ||= phone.number;
      if (!namesByPhone.has(key)) namesByPhone.set(key, new Set());
      if (name) namesByPhone.get(key).add(name);
    }
    // A named contact with no usable phone can still be found by manual search.
    // Preserve separate local labels even when two records share a phone number.
    if (name || firstPhone) savedContacts.push({ id: contact.id, name: name || firstPhone, phone: firstPhone, keys });
  }
  return {
    numbers: [...namesByPhone.keys()],
    withSavedNames(person) {
      const savedNames = [...(namesByPhone.get(person.matchedPhone) || [])];
      return { ...person, contactName: savedNames[0], savedNames };
    },
    unmatched(matches) {
      const matched = new Set(matches.map(person => person.matchedPhone));
      return savedContacts.filter(contact => !contact.keys.some(key => matched.has(key)));
    },
  };
}
