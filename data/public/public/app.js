let voted = new Set(JSON.parse(localStorage.getItem('voted') || '[]'));

async function load() {
  try {
    const r = await fetch('/api/coffees');
    const d = await r.json();
    render(d.coffees, d.leaderboard);
  } catch (e) { console.log(e); }
}

function render(coffees, leaderboard) {
  document.getElementById('leaderboard').innerHTML = leaderboard.map(c => `<li><b>#${c.rank} ${c.name}</b> - ${c.votes} votes</li>`).join('');
  document.getElementById('grid').innerHTML = coffees.map(c => `
    <div class="card"><h3>${c.name}</h3><p>${c.origin} - ${c.notes}</p><p class="votes">❤️ ${c.votes} votes</p>
    <button ${voted.has(String(c.id)) ? 'disabled' : ''} onclick="vote('${c.id}',this)">${voted.has(String(c.id)) ? '✓ Voted' : 'Vote 👍'}</button></div>`).join('');
}

async function vote(id, btn) {
  btn.disabled = true; btn.textContent = 'Voting...';
  const r = await fetch(`/api/coffees/${id}/vote`, { method: 'POST' });
  const d = await r.json();
  if (r.status === 409) { alert('Tum is coffee ko pehle hi vote de chuki ho!'); }
  else { voted.add(String(id)); localStorage.setItem('voted', JSON.stringify([...voted])); }
  load();
}

load();
const es = new EventSource('/api/events');
es.onmessage = (e) => { const d = JSON.parse(e.data); render(d.coffees, d.leaderboard); };
