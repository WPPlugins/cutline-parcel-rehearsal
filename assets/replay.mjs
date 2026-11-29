const allowedSteps = new Set(['', 'update-customer', 'add-item']);
const copy = value => JSON.parse(JSON.stringify(value));
const stamp = value => JSON.stringify(value);

function requireValue(pass, message) {
  if (!pass) throw new Error(message);
}

export function basket(raw) {
  const string = (field, max) => {
    const value = String(raw[field] ?? '').trim();
    requireValue(value.length <= max && !/[\x00-\x1f]/.test(value), 'A basket field is too long or contains a control character.');
    return value;
  };
  const label = string('label', 60);
  const country = string('country', 2).toUpperCase();
  const state = string('state', 30).toUpperCase();
  const city = string('city', 64);
  const postcode = string('postcode', 20).toUpperCase();
  requireValue(label && /^[A-Z]{2}$/.test(country) && postcode, 'Enter a label, a two-letter country and a synthetic postcode.');
  const chunks = string('products', 100).split(',');
  requireValue(chunks.length <= 4, 'Use at most four products per basket.');
  const items = chunks.map(chunk => {
    const match = chunk.trim().match(/^([1-9]\d{0,8})\s*[x×]\s*([1-9]\d?)$/i);
    requireValue(match, 'Enter product IDs and quantities as 42x1, 73x2. The maximum quantity is 99.');
    return { id: Number(match[1]), quantity: Number(match[2]) };
  }).sort((a,b) => a.id-b.id);
  requireValue(new Set(items.map(item => item.id)).size === items.length, 'Combine duplicate product IDs in one basket.');
  return { label, items, destination: { country, state, city, postcode } };
}

function cartURL(base, step) {
  requireValue(allowedSteps.has(step), 'Unsupported cart operation.');
  const url = new URL(base);
  requireValue(url.origin === location.origin && !url.username && !url.password, 'The cart must be on the same site as the staging admin.');
  const extension = step ? '/' + step : '';
  if (url.searchParams.has('rest_route')) {
    const route = url.searchParams.get('rest_route').replace(/\/$/,'');
    requireValue(route === '/wc/store/v1/cart', 'Unexpected cart route.');
    url.searchParams.set('rest_route', route + extension);
  } else {
    requireValue(url.pathname.replace(/\/$/,'').endsWith('/wc/store/v1/cart'), 'Unexpected cart route.');
    url.pathname = url.pathname.replace(/\/$/,'') + extension;
  }
  return url;
}

function digitAmount(value) {
  requireValue(typeof value === 'string' && /^\d{1,15}$/.test(value), 'An unsupported shipping amount was returned.');
  return value.replace(/^0+(?=\d)/,'');
}

function normalized(field) {
  return String(field ?? '').trim().toUpperCase();
}

function sameDestination(expected, actual) {
  return actual && Object.keys(expected).every(field => {
    const clean = v => field === 'postcode' ? normalized(v).replace(/\s/g,'') : normalized(v);
    return clean(expected[field]) === clean(actual[field]);
  });
}

export function snapshot(cart, test) {
  requireValue(Array.isArray(cart.errors) && cart.errors.length === 0, 'The store reported a cart error.');
  requireValue(cart.needs_shipping === true && cart.has_calculated_shipping === true, 'The store did not confirm a shipping calculation.');
  requireValue(sameDestination(test.destination,cart.shipping_address), 'The store did not confirm the requested destination.');
  requireValue(Array.isArray(cart.coupons) && cart.coupons.length === 0, 'A coupon changed this guest basket.');
  requireValue(Array.isArray(cart.items) && cart.items.length === test.items.length, 'The returned basket differs from the request.');
  const quantities = new Map(test.items.map(item => [item.id,item.quantity]));
  const itemKeys = new Map();
  for (const item of cart.items) {
    requireValue(quantities.get(item.id) === item.quantity && typeof item.key === 'string' && !itemKeys.has(item.key), 'The store substituted an item or quantity.');
    quantities.delete(item.id);
    itemKeys.set(item.key,item.id);
  }
  requireValue(!quantities.size, 'An expected product is missing.');
  requireValue(Array.isArray(cart.shipping_rates) && cart.shipping_rates.length > 0 && cart.shipping_rates.length <= 12, 'The store returned no identifiable shipping package.');
  const assigned = new Map();
  const packages = cart.shipping_rates.map(pack => {
    requireValue(sameDestination(test.destination,pack.destination), 'A package was sent to a different destination.');
    requireValue(Array.isArray(pack.items) && pack.items.length > 0 && Array.isArray(pack.shipping_rates) && pack.shipping_rates.length <= 50, 'Incomplete shipping package.');
    const contents = pack.items.map(line => {
      const id = itemKeys.get(line.key);
      requireValue(id && Number.isSafeInteger(line.quantity) && line.quantity > 0, 'Unknown package item or quantity.');
      assigned.set(id,(assigned.get(id) || 0) + line.quantity);
      return id + 'x' + line.quantity;
    }).sort();
    const offers = pack.shipping_rates.map(rate => {
      requireValue(typeof rate.rate_id === 'string' && rate.rate_id.length > 0 && rate.rate_id.length <= 180 &&
        typeof rate.name === 'string' && rate.name.length <= 160 && /^[A-Z]{3}$/.test(rate.currency_code) &&
        Number.isInteger(rate.currency_minor_unit) && rate.currency_minor_unit >= 0 && rate.currency_minor_unit <= 6 && typeof rate.selected === 'boolean', 'The store returned an unsupported rate.');
      return { id: rate.rate_id, name: rate.name, amount: digitAmount(rate.price), tax: digitAmount(rate.taxes),
        currency: rate.currency_code, decimals: rate.currency_minor_unit, selected: rate.selected };
    }).sort((a,b) => a.id.localeCompare(b.id,'en'));
    requireValue(new Set(offers.map(r=>r.id)).size === offers.length, 'A package contains duplicate rate IDs.');
    return { contents: contents.join(', '), offers };
  }).sort((a,b)=>a.contents.localeCompare(b.contents,'en'));
  requireValue(new Set(packages.map(p=>p.contents)).size===packages.length, 'Two packages have indistinguishable item contents.');
  requireValue(test.items.every(item=>assigned.get(item.id)===item.quantity), 'Package quantities do not add up to the requested basket.');
  return { packages };
}

export async function quote(base, test) {
  let token = '';
  async function call(step, payload) {
    const headers = { 'X-Parcel-Rehearsal':'pilot-1' };
    if (token) headers['Cart-Token'] = token;
    if (payload) headers['Content-Type'] = 'application/json';
    const r = await fetch(cartURL(base,step), { method: payload ? 'POST' : 'GET', headers,
      ...(payload && {body: JSON.stringify(payload)}), credentials:'omit', cache:'no-store', redirect:'error',
      referrerPolicy:'no-referrer', signal:AbortSignal.timeout(18000) });
    const guard = r.headers.get('X-Parcel-Rehearsal-Guard');
    requireValue(guard !== 'external-blocked', 'A shipping extension attempted an external request. No quote can be verified.');
    requireValue(guard === 'pilot-1', 'The staging guard did not acknowledge the request. Check the site environment, cache and Store API.');
    requireValue(r.ok, 'The Store API returned HTTP ' + r.status + '. Check the destination, stock and product ID.');
    const json = await r.json();
    requireValue(!json.code && Array.isArray(json.items), 'The store did not return a usable cart.');
    const freshToken = r.headers.get('Cart-Token');
    requireValue(token || freshToken, 'A fresh guest cart token was unavailable.');
    if (freshToken) token=freshToken;
    return json;
  }
  const start = await call('');
  requireValue(start.items.length === 0 && Array.isArray(start.coupons) && !start.coupons.length, 'The new guest cart was not empty.');
  await call('update-customer',{ shipping_address: test.destination });
  let cart;
  for (const item of test.items) cart = await call('add-item',item);
  return snapshot(cart,test);
}

export function judge(test, value, baseline) {
  if (value.error) return 'Inconclusive';
  if (!baseline) return 'No reference';
  if (stamp(baseline.test) !== stamp(test)) return 'Basket changed';
  return stamp(baseline.value) === stamp(value) ? 'Matches reference' : 'Shipping changed';
}

export function approvedReference(rows) {
  requireValue(rows.length && rows.every(row => row.value.packages?.length && row.value.packages.every(p=>p.offers.length)), 'Only successful baskets with complete shipping offers can be approved.');
  return copy(rows.map(({test,value})=>({test,value})));
}

export function money(rate, key) {
  const n=rate[key].padStart(rate.decimals+1,'0');
  return rate.currency+' '+(rate.decimals ? n.slice(0,-rate.decimals)+'.'+n.slice(-rate.decimals) : n);
}

export function describe(value) {
  if (value.error) return value.error;
  return value.packages.map(p => p.contents+' — '+(p.offers.length ? p.offers.map(r=>r.name+' ['+r.id+'] '+money(r,'amount')+' + '+money(r,'tax')+' tax'+(r.selected?' (selected)':'')).join(' | ') : 'No shipping offer returned')).join('\n');
}
