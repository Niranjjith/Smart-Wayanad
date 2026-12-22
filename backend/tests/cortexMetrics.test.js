import {test} from 'node:test';import assert from 'node:assert/strict';import {record,metrics} from '../src/services/cortexMetrics.js';
test('empty metrics do not invent latency',()=>assert.equal(metrics().averageMs,null));
test('metrics aggregate real samples',()=>{record('llama-rag',100);record('no-evidence',300);assert.equal(metrics().averageMs,200);assert.equal(metrics().modes['no-evidence'],1);});
test('metrics are bounded',()=>{for(let i=0;i<210;i++)record('test',10);assert.equal(metrics().count,200);assert.equal(metrics().recent.length,20);});
