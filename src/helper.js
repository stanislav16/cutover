// The optional search helper: a small language model in its own folder, running on this computer. It only picks a name from a list made here, so it cannot write a command or change a value.
const HP_URL = 'http://127.0.0.1:8017', hpEx = (ids, l) => l.filter(([, i]) => ids.includes(i)).flatMap(([q, i]) => [{ role: 'user', content: q }, { role: 'assistant', content: i }]);
// The lists stay the same between searches, so the helper reads them only once.
function hpLists(all, topics) {
  // The step by step answers stay out: the list has to fit the memory of helpers that are already in use, and the normal search finds them by their words.
  const commands = all.filter(x => !/^s-/.test(x.id));
  const c = commands.map(x => x.id), t = topics.map(x => x.id);
  return {
    cmd: { slot: 0, ids: c, head: [{ role: 'system', content: `A network engineer types what they want to look up or do on a device. Answer with the name of the best matching entry.\n${commands.map(x => `${x.id}: ${x.t}${x.k ? ` (${x.k.split(' ').slice(0, 8).join(' ')})` : ''}`).join('\n')}` }, ...hpEx(c, [['list the vms on this host', 'vm-kvm-k-find'], ['show me the ospf peers', 'ospf'], ['the clock on the box is off', 'time'], ['is the second firewall ready to take over', 'ha'], ['which ip sits on port 3', 'q-ip-of-if']])] },
    topic: { slot: 1, ids: t, head: [{ role: 'system', content: `A network engineer describes a problem or task in everyday words. Answer with the one word that names the best matching guide.\n${topics.map(x => `${x.id}: ${x.t}${x.eg ? `; e.g. ${x.eg}` : ''}`).join('\n')}` }] }
  };
}
// post(path, body, signal) gives the answer as an object. Returns the picked id, or null when the answer is not from the list.
async function hpPick(list, q, post, signal) {
  if (!list.ids.length) return null; const r = await post('/v1/chat/completions', { messages: [...list.head, { role: 'user', content: q.slice(0, 300) }], temperature: 0, max_tokens: 16, cache_prompt: true, id_slot: list.slot, chat_template_kwargs: { enable_thinking: false }, grammar: `root ::= ${list.ids.map(x => JSON.stringify(x)).join(' | ')}` }, signal);
  const n = String(r?.choices?.[0]?.message?.content ?? '').trim(); return list.ids.includes(n) ? n : null;
}
