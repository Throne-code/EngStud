// Local preview for environments without PHP. The PHP application runs independently.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const root = __dirname;
const bank = JSON.parse(fs.readFileSync(path.join(root, 'data/bank.json'), 'utf8'));
const rules = JSON.parse(fs.readFileSync(path.join(root, 'data/grammar-rules.json'), 'utf8'));
const games = JSON.parse(fs.readFileSync(path.join(root, 'data/games.json'), 'utf8'));
const files = {
  '/': ['index.php', 'text/html; charset=utf-8'],
  '/index.php': ['index.php', 'text/html; charset=utf-8'],
  '/assets/style.css': ['assets/style.css', 'text/css; charset=utf-8'],
  '/assets/art.js': ['assets/art.js', 'text/javascript; charset=utf-8'],
  '/assets/app.js': ['assets/app.js', 'text/javascript; charset=utf-8'],
  '/data/bank.json': ['data/bank.json', 'application/json; charset=utf-8'],
  '/data/games.json': ['data/games.json', 'application/json; charset=utf-8']
};
function reply(res, status, data) {
  res.writeHead(status, {'Content-Type':'application/json; charset=utf-8'});
  res.end(JSON.stringify(data));
}
function handler(req, res) {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/api.php' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => { body += chunk; if (body.length > 30000) req.destroy(); });
    req.on('end', () => {
      try {
        const input = JSON.parse(body);
        if (input.action === 'progress') return reply(res, 200, {progress:input.progress || null});
        if (input.action === 'grade') {
          const entry = [...bank.lessons, ...bank.tests, games.sprint].find(x => x.id === input.id);
          const q = entry && Number.isInteger(input.index) && entry.questions[input.index];
          if (q?.type === 'text') {
            if (typeof input.answer !== 'string' || !input.answer.trim()) return reply(res, 400, {error:'Enter a short answer.'});
            const normalize = value => String(value).trim().toLowerCase().replace(/[’‘]/g,"'").replace(/[.,!?;:]/g,'').replace(/\s+/g,' ');
            const accepted = q.acceptedAnswers || [q.answer];
            return reply(res, 200, {correct:accepted.some(value=>normalize(value)===normalize(input.answer)),answer:q.answer,why:q.why});
          }
          if (!q || !Number.isInteger(input.answer) || !q.options[input.answer]) return reply(res, 400, {error:'Invalid answer.'});
          return reply(res, 200, {correct:input.answer === q.answer, answer:q.answer, why:q.why});
        }
        if (input.action === 'grammar') {
          let text = String(input.text || '').trim();
          if (!text || text.length > 5000) return reply(res, 400, {error:'Enter 1–5000 characters.'});
          const notes = [];
          for (const rule of rules) {
            const re = new RegExp(rule.pattern, 'gi');
            if (!new RegExp(rule.pattern, 'i').test(text)) continue;
            notes.push(rule.label);
            text = rule.replace ? text.replace(re, rule.replace) : text.replace(re, (_, subject, verb) => subject+' '+(verb.toLowerCase()==='study'?'studies':verb.toLowerCase()+'s'));
          }
          return reply(res, 200, {corrected:text, notes});
        }
        return reply(res, 400, {error:'Unknown action.'});
      } catch (e) { return reply(res, 400, {error:'Invalid request.'}); }
    });
    return;
  }
  const file = files[url.pathname];
  if (!file) { res.writeHead(404); res.end('Not found'); return; }
  res.writeHead(200, {'Content-Type':file[1]});
  fs.createReadStream(path.join(root, file[0])).pipe(res);
}
if (require.main === module) {
  const server = http.createServer(handler);
  const port = Number(process.env.PORT || 8080);
  server.listen(port, '127.0.0.1', () => console.log('LinguaQuest preview: http://127.0.0.1:'+port));
}
module.exports = {handler};
