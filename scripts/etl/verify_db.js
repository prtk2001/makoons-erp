#!/usr/bin/env node
/** Check what actually landed in Postgres against scripts/etl/dataset.json. */
const fs = require('fs');
const { newClient } = require('../lib/pgconn');
const data = JSON.parse(fs.readFileSync('scripts/etl/dataset.json', 'utf8'));
const fail = [];
const round = (n) => Math.round(n * 100) / 100;

(async () => {
  const c = await newClient();
  await c.connect();

  const q = (s, p) => c.query(s, p).then(r => r.rows);

  // counts
  const [{ n: nStu }] = await q('SELECT count(*)::int n FROM "Student"');
  const [{ n: nPay }] = await q('SELECT count(*)::int n FROM "Payment"');
  if (nStu !== data.students.length) fail.push(`student count ${nStu} != ${data.students.length}`);
  if (nPay !== data.payments.length) fail.push(`payment count ${nPay} != ${data.payments.length}`);

  // duplicates
  const dupStu = await q(`SELECT name, class, count(*)::int n FROM "Student"
                          GROUP BY name, class HAVING count(*) > 1`);
  dupStu.forEach(r => fail.push(`duplicate student ${r.name} [${r.class}] x${r.n}`));

  const dupName = await q(`SELECT lower(replace(name,' ','')) k, count(*)::int n, string_agg(name,' | ') names
                           FROM "Student" GROUP BY 1 HAVING count(*) > 1`);
  dupName.forEach(r => fail.push(`near-duplicate student names: ${r.names}`));

  const dupPay = await q(`SELECT "studentId", "receiptNo", "feeType", "month", amount, count(*)::int n
                          FROM "Payment" GROUP BY 1,2,3,4,5 HAVING count(*) > 1`);
  dupPay.forEach(r => fail.push(
    `duplicate payment studentId=${r.studentId} receipt=${r.receiptNo} ${r.feeType} ${r.month} ${r.amount} x${r.n}`));

  // orphans
  const orphans = await q(`SELECT count(*)::int n FROM "Payment" p
                           LEFT JOIN "Student" s ON s.id = p."studentId" WHERE s.id IS NULL`);
  if (orphans[0].n) fail.push(`${orphans[0].n} orphan payments`);

  // money, per student and per fee type
  const rows = await q(`SELECT s.name, p."feeType", p.month, sum(p.amount)::float total
                        FROM "Payment" p JOIN "Student" s ON s.id = p."studentId"
                        GROUP BY 1,2,3`);
  const dbMap = new Map(rows.map(r => [`${r.name}|${r.feeType}|${r.month ?? ''}`, round(r.total)]));
  const srcMap = new Map();
  for (const p of data.payments) {
    const k = `${p._s}|${p.feeType}|${p.month ?? ''}`;
    srcMap.set(k, round((srcMap.get(k) ?? 0) + p.amount));
  }
  for (const [k, v] of srcMap) if (dbMap.get(k) !== v) fail.push(`amount mismatch ${k}: db=${dbMap.get(k)} src=${v}`);
  for (const [k, v] of dbMap) if (!srcMap.has(k)) fail.push(`extra row in db ${k} = ${v}`);

  // per-class roster
  const cls = await q('SELECT class, count(*)::int n FROM "Student" GROUP BY 1 ORDER BY 1');
  const srcCls = {};
  data.students.forEach(s => { srcCls[s.class] = (srcCls[s.class] ?? 0) + 1; });
  cls.forEach(r => { if (srcCls[r.class] !== r.n) fail.push(`class ${r.class}: db=${r.n} src=${srcCls[r.class]}`); });

  // student fee fields
  const sf = await q('SELECT name, class, "monthlyFee"::float mf, "annualFee"::float af, "annualFeePaid"::float ap, "registrationFee"::float rf FROM "Student"');
  const srcS = new Map(data.students.map(s => [s.name, s]));
  for (const r of sf) {
    const s = srcS.get(r.name);
    if (!s) { fail.push(`db student not in source: ${r.name}`); continue; }
    if (round(s.monthlyFee) !== round(r.mf)) fail.push(`${r.name} monthlyFee db=${r.mf} src=${s.monthlyFee}`);
    if (round(s.annualFee) !== round(r.af)) fail.push(`${r.name} annualFee db=${r.af} src=${s.annualFee}`);
    if (round(s.annualFeePaid) !== round(r.ap)) fail.push(`${r.name} annualFeePaid db=${r.ap} src=${s.annualFeePaid}`);
    if (round(s.registrationFee) !== round(r.rf)) fail.push(`${r.name} registrationFee db=${r.rf} src=${s.registrationFee}`);
    if (s.class !== r.class) fail.push(`${r.name} class db=${r.class} src=${s.class}`);
  }

  // summary
  const [tot] = await q('SELECT sum(amount)::float t FROM "Payment"');
  const [tr] = await q('SELECT count(*)::int n FROM "TransportStudent"');
  const [cc] = await q('SELECT count(*)::int n FROM "CCTVStudent"');
  const [ex] = await q('SELECT count(*)::int n FROM "Expense"');
  console.log(`students ${nStu}  payments ${nPay}  transport ${tr.n}  cctv ${cc.n}  expenses ${ex.n}`);
  console.log(`collected total ${tot.t.toLocaleString('en-IN')}`);
  console.log('by class:', cls.map(r => `${r.class}=${r.n}`).join('  '));
  console.log();
  if (fail.length) { console.log(`${fail.length} FAILURE(S):`); fail.slice(0,40).forEach(f => console.log('  FAIL', f)); process.exitCode = 1; }
  else console.log('DATABASE MATCHES SOURCE — no duplicates, no orphans, all amounts equal');
  await c.end();
})();
