import { wantedTrade } from '../../src/utils/wantedTrade';

it.each([
  ['licensed electrician', 'electrical'], ['anyone know a good plumber?', 'plumbing'],
  ['house painter', 'painting'], ['experienced carpenter', 'carpentry'],
  ['hvac technician', 'hvac'], ['roofer recommendations', 'roofing'],
  ['a reliable handyman', 'repair'], ['handy woman', 'repair'], ['handy person', 'repair'],
  ['handyperson', 'repair'], ['movers', 'moving'], ['auto mechanic', 'auto'],
  ['landscaper', 'landscaping'],
])('recognizes a profession in "%s" even with the default post type', (title, slug) => {
  expect(wantedTrade(title)).toBe(slug);
  expect(wantedTrade(title, 'item')).toBe(slug);
});

it.each([
  ['need someone to fix a leaky faucet', 'plumbing'], ['outlet repair', 'electrical'],
  ['someone to paint my room', 'painting'], ['cabinet repair', 'carpentry'],
  ['ac not working', 'hvac'], ['roof leak', 'roofing'], ['moving help', 'moving'],
  ['car repair', 'auto'], ['landscaping service', 'landscaping'],
  ['electrician and plumber', 'repair'], ['roof and furnace repairs', 'repair'],
  ['fix a broken chair', 'repair'],
])('chooses a trade or generic repair for "%s"', (title, slug) => {
  expect(wantedTrade(title)).toBe(slug);
});

it.each([
  ['furnace', 'hvac'], ['yard work', 'landscaping'], ['ceiling fan', 'electrical'],
  ['painting', 'painting'], ['carpentry', 'carpentry'], ['plumbing', 'plumbing'],
])('requires a service context for "%s"', (title, slug) => {
  expect(wantedTrade(title, 'item')).toBeNull();
  expect(wantedTrade(title, 'service')).toBe(slug);
});

it('ignores supplies, incidental words and unrelated services', () => {
  for (const title of ["plumber's tape", 'electrician tools', 'paint rollers', 'extension ladder',
    'hvac filters', 'carpenter’s square', 'faucet repair kit', 'moving boxes', 'bike repair stand',
    'face painter', 'carpenter ants', 'dog walking', 'carpentering', 'garden patch', 'constructor', '', null]) {
    expect(wantedTrade(title, 'item')).toBeNull();
    expect(wantedTrade(title, 'service')).toBeNull();
  }
});
