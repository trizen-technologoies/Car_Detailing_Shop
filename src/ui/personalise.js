// A link like  ?shop=Joe's%20Detailing&town=Leeds  makes the demo speak to that studio: it names
// them at the start, at the end, and on the owner's side. The name is kept for the rest of the visit.
const KEY = 'obsidian:for';

export function personalisation() {
  const params = new URLSearchParams(location.search);
  const shop = params.get('shop')?.trim().slice(0, 60);
  if (shop) {
    const who = { shop, town: params.get('town')?.trim().slice(0, 40) || '' };
    try {
      sessionStorage.setItem(KEY, JSON.stringify(who));
    } catch {
      // Without storage the name still shows on this page.
    }
    return who;
  }
  try {
    return JSON.parse(sessionStorage.getItem(KEY));
  } catch {
    return null;
  }
}

/** Writes the studio's name into the page. Plain text only, so a link can't inject anything. */
export function personalise(who) {
  if (!who) return;
  for (const el of document.querySelectorAll('[data-for-shop]')) el.textContent = who.shop;
  for (const el of document.querySelectorAll('[data-for-line]')) {
    el.textContent = who.town ? `A concept for ${who.shop} · ${who.town}` : `A concept for ${who.shop}`;
  }
  document.documentElement.classList.add('is-for');
}
