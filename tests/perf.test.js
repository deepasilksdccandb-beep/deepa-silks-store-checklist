// Performance report: vacant positions, floors, shared tasks, days with no data.
'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const perf = require('../js/perf.js');

const mod = { exports: {} };
new Function('module', fs.readFileSync(path.join(__dirname, '..', 'backend', 'deepa-core.gs'), 'utf8'))(mod);
const core = mod.exports;

const user = (name, role, floor, active = true, access = 'Staff') => ({ name, role, floor, active, access });
const task = (taskId, who, section = 'S') => ({ taskId, taskName: taskId, section, active: true, frequency: 'daily', assignedTo: [who] });
const sub = (date, taskId, status = 'OK') => ({ date, taskId, status });

const USERS = [
  user('Boss', 'Admin', '', true, 'Super Admin'),
  user('A', 'gf1', 'Ground Floor'),
  user('B', 'ff1', 'First Floor'),
  user('C', 'ff2', 'First Floor', false)
];
const TASKS = [task('T1', 'gf1'), task('T2', 'ff1'), task('T3', 'ff2'), task('T4', 'admin')];

function run(extra) {
  return core.computePerformance(Object.assign({
    tasks: TASKS, users: USERS, history: [], from: '2026-01-01', to: '2026-01-02', today: '2026-01-02',
    subs: [sub('2026-01-01', 'T1'), sub('2026-01-01', 'T2', 'FAIL'), sub('2026-01-02', 'T1')]
  }, extra));
}

test('a vacant position is not counted as missed, and shows as Vacant', () => {
  const r = run();
  assert.deepStrictEqual([r.totals.assigned, r.totals.passed, r.totals.failed, r.totals.missed], [4, 2, 1, 1]);
  const by = Object.fromEntries(r.employees.map((e) => [e.name, e]));
  assert.strictEqual(by.A.status, 'Completed');
  assert.strictEqual(by.B.status, 'Partly done');
  assert.strictEqual(by.C.status, 'Vacant');
  assert.ok(!by.Boss, 'Super Admin has no checklist');
});

test('tasks count only for the days the person was switched on', () => {
  const users = USERS.map((u) => u.name === 'C' ? Object.assign({}, u, { active: true }) : u);
  const r = run({ users, history: [{ date: '2026-01-02', name: 'C', active: true }] });
  assert.deepStrictEqual(r.trend.map((d) => d.assigned), [2, 3]);
});

test('switching someone off keeps the earlier days', () => {
  const users = USERS.map((u) => u.name === 'B' ? Object.assign({}, u, { active: false }) : u);
  const r = run({ users, history: [{ date: '2026-01-02', name: 'B', active: false }] });
  assert.deepStrictEqual(r.trend.map((d) => d.assigned), [2, 1]);
});

test('floor filter narrows the numbers but keeps every floor for comparison', () => {
  const r = run({ floor: 'First Floor' });
  assert.deepStrictEqual([r.totals.assigned, r.totals.done], [2, 1]);
  assert.deepStrictEqual(r.floors.map((f) => f.floor), ['Ground Floor', 'First Floor']);
  assert.deepStrictEqual(r.employees.map((e) => e.name), ['B', 'C']);
});

test('days marked as no data are left out unless something was saved', () => {
  const r = run({ from: '2026-01-01', to: '2026-01-04', today: '2026-01-04', noData: '2026-01-02 to 2026-01-03' });
  assert.deepStrictEqual(r.trend.map((d) => d.date), ['2026-01-01', '2026-01-02', '2026-01-04']);
  assert.deepStrictEqual(r.noDataDays, ['2026-01-03']);
});

test('the range starts at the first saved day', () => {
  assert.strictEqual(run({ from: '2000-01-01' }).from, '2026-01-01');
});

test('long periods group into weeks, then months', () => {
  const days = (n) => Array.from({ length: n }, (_, i) =>
    ({ date: new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10), assigned: 2, done: 1 }));
  assert.strictEqual(perf.bucketTrend(days(31)).unit, 'day');
  assert.strictEqual(perf.bucketTrend(days(60)).unit, 'week');
  assert.strictEqual(perf.bucketTrend(days(200)).unit, 'month');
  assert.ok(perf.pdfLayout(40, 148, 6.5).rowH * 40 <= 148.001, 'every employee fits on the page');
});
