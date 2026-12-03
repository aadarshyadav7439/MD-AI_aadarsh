// Browser storage is only a convenience (history list, unsaved drafts). The server is the source of truth.
function read(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}
function write(key, value) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch { /* storage blocked: the app still works */ }
}

export const history = {
  list: () => read('interviews', []),
  add: (id) => write('interviews', [id, ...history.list().filter((x) => x !== id)].slice(0, 20)),
};

export const drafts = {
  get: (id, position) => read(`draft:${id}:${position}`, null),
  set: (id, position, draft) => write(`draft:${id}:${position}`, draft),
};
