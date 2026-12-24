const express = require('express');
const cookieParser = require('cookie-parser');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const app = express();
app.use(express.json());
app.use(cookieParser());
app.use(express.static(__dirname));

const SEED = [
  { id: "1", name: "Espresso", origin: "Italy", notes: "Bold, Rich", votes: 12 },
  { id: "2", name: "Cappuccino", origin: "Italy", notes: "Creamy, Foamy", votes: 18 },
  { id: "3", name: "Latte", origin: "Italy", notes: "Smooth, Milky", votes: 22 },
  { id: "4", name: "Mocha", origin: "Yemen", notes: "Chocolate, Sweet", votes: 15 },
  { id: "5", name: "Americano", origin: "USA", notes: "Strong, Black", votes: 9 },
  { id: "6", name: "Macchiato", origin: "Italy", notes: "Espresso + Foam", votes: 11 },
  { id: "7", name: "Flat White", origin: "Australia", notes: "Velvety", votes: 14 },
  { id: "8", name: "Cold Brew", origin: "USA", notes: "Smooth, Cold", votes: 20 },
  { id: "9", name: "Turkish Coffee", origin: "Turkey", notes: "Thick, Spiced", votes: 16 },
  { id: "10", name: "French Press", origin: "France", notes: "Full-bodied", votes: 8 },
  { id: "11", name: "Affogato", origin: "Italy", notes: "Coffee + Ice Cream", votes: 19 },
  { id: "12", name: "Irish Coffee", origin: "Ireland", notes: "Whiskey, Cream", votes: 7 }
];

let coffees = JSON.parse(JSON.stringify(SEED));
try {
  const seedPath = path.join(__dirname, 'data', 'coffees.seed.json');
  if (fs.existsSync(seedPath)) {
    coffees = JSON.parse(fs.readFileSync(seedPath, 'utf8'));
  }
} catch (e) { coffees = JSON.parse(JSON.stringify(SEED)); }

let votedBy = {};
let queue = Promise.resolve();
let clients = [];

function getLeaderboard() {
  const sorted = [...coffees].sort((a, b) => b.votes - a.votes || a.name.localeCompare(b.name));
  let rank = 0, prev = -1;
  return sorted.slice(0, 5).map((c, i) => {
    if (c.votes !== prev) { rank = i + 1; prev = c.votes; }
    return { ...c, rank };
  });
}

function broadcast() {
  const data = JSON.stringify({ coffees, leaderboard: getLeaderboard() });
  clients.forEach(res => { try { res.write(`data: ${data}\n\n`); } catch (e) {} });
}

function getVoterId(req, res) {
  let id = req.cookies.voterId;
  if (!id) {
    id = crypto.randomUUID();
    res.cookie('voterId', id, { maxAge: 365 * 24 * 3600 * 1000 });
  }
  return id;
}

app.get('/api/coffees', (req, res) => {
  res.json({ coffees, leaderboard: getLeaderboard() });
});

app.get('/api/leaderboard', (req, res) => res.json(getLeaderboard()));
app.get('/api/top5', (req, res) => res.json(getLeaderboard()));

app.get('/api/events', (req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', 'Connection': 'keep-alive' });
  res.write(`data: ${JSON.stringify({ coffees, leaderboard: getLeaderboard() })}\n\n`);
  clients.push(res);
  req.on('close', () => { clients = clients.filter(c => c !== res); });
});

async function doVote(req, res, coffeeId) {
  const voterId = getVoterId(req, res);
  const coffee = coffees.find(c => String(c.id) === String(coffeeId));
  if (!coffee) return res.status(404).json({ error: 'Coffee not found' });
  if ((votedBy[voterId] || []).includes(String(coffee.id))) {
    return res.status(409).json({ error: 'Already voted for this coffee', coffee });
  }
  await (queue = queue.then(() => {
    coffee.votes += 1;
    if (!votedBy[voterId]) votedBy[voterId] = [];
    votedBy[voterId].push(String(coffee.id));
  }));
  broadcast();
  res.json({ message: 'Vote counted', coffee, leaderboard: getLeaderboard() });
}

app.post('/api/coffees/:id/vote', (req, res) => doVote(req, res, req.params.id));
app.post('/api/vote', (req, res) => doVote(req, res, req.body.coffeeId || req.body.id));

app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'index.html')));

const PORT = process.env.PORT || 3000;
if (require.main === module) app.listen(PORT, () => console.log('Brew Board running on ' + PORT));
module.exports = app;