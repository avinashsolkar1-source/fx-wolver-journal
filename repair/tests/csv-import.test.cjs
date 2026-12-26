'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync('repair/public/js/csv-import.js', 'utf8');
const start = source.indexOf('function detectDelimiter(text)');
const end = source.indexOf('\nasync function preview()', start);
assert(start >= 0 && end > start, 'CSV scanner source must exist');
vm.runInThisContext(source.slice(start, end));

class MemoryFile {
  constructor(bytes) { this.bytes = Buffer.from(bytes); this.size = this.bytes.length; }
  slice(from, to) {
    const part = this.bytes.subarray(from, to);
    return { arrayBuffer: async () => part.buffer.slice(part.byteOffset, part.byteOffset + part.byteLength) };
  }
}
async function parse(bytes, delimiter, encoding='utf-8') {
  const rows = [];
  await scanCSV(new MemoryFile(bytes), delimiter, row => { rows.push(row); }, null, encoding);
  return rows;
}

(async () => {
  const basic = 'Date,Symbol,Comment\r\n2026-01-01,EURUSD,"buy, breakout"\r\n2026-01-02,GBPUSD,"said ""hello"""\r\n2026-01-03,USDJPY,"line one\nline two"\r\n';
  const rows = await parse(Buffer.from(basic), ',');
  assert.equal(rows.length, 4);
  assert.deepEqual(rows[1], ['2026-01-01', 'EURUSD', 'buy, breakout']);
  assert.deepEqual(rows[2], ['2026-01-02', 'GBPUSD', 'said "hello"']);
  assert.deepEqual(rows[3], ['2026-01-03', 'USDJPY', 'line one\nline two']);

  const utf16 = Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from('Time;Symbol;Profit\r\n2026.01.01;EURUSD;12.5\r\n', 'utf16le')]);
  const enc = detectCSVEncoding(new Uint8Array(utf16.subarray(0, 8)));
  assert.equal(enc, 'utf-16le');
  const rows16 = await parse(utf16, ';', enc);
  assert.deepEqual(rows16[1], ['2026.01.01', 'EURUSD', '12.5']);

  const prefix = 'Symbol,Comment\nEURUSD,"';
  const padding = 'x'.repeat(131072 - Buffer.byteLength(prefix) - 1);
  const boundary = prefix + padding + '",done\r\nGBPUSD,"ok",done\r\n';
  const rowsBoundary = await parse(Buffer.from(boundary), ',');
  assert.equal(rowsBoundary.length, 3);
  assert.equal(rowsBoundary[1][1].length, padding.length);
  assert.deepEqual(rowsBoundary[2], ['GBPUSD', 'ok', 'done']);

  const bulkText = 'Symbol,Side,Qty,PnL\n' + Array.from({length:108000}, (_, i) => 'EURUSD,BUY,0.1,' + (i % 17)).join('\n') + '\n';
  let bulkCount = 0, browserYields = 0;
  const originalTimeout = global.setTimeout;
  global.setTimeout = (fn, ms, ...args) => { browserYields++; return originalTimeout(fn, 0, ...args); };
  try {
    await scanCSV(new MemoryFile(Buffer.from(bulkText)), ',', () => { bulkCount++; }, null, 'utf-8');
  } finally { global.setTimeout = originalTimeout; }
  assert.equal(bulkCount, 108001, 'header plus 108,000 trade rows should be parsed');
  const fifteenCsv = 'Date,Symbol,Side,Qty,PnL\\n' + Array.from({length:15}, (_, i) => '2026-12-'+String(i+1).padStart(2,'0')+',EURUSD,BUY,0.1,'+(i+1)).join('\\n')+'\\n';
  const fifteenRows = await parse(Buffer.from(fifteenCsv), ',');
  assert.equal(fifteenRows.length, 16, 'CSV with 15 trade lines must parse header plus all 15 rows');
  assert.equal(fifteenRows.slice(1).length, 15, 'all 15 trades must be individually available to importer');
  assert(source.includes('if(previewSample.length<15)previewSample.push(row)'), 'CSV preview should display 15 trade rows');
  assert(source.includes('const current=batch;batch=[];await writeWithRetry(current);saved+=current.length;'), 'batch flush must save each queued row batch cleanly');
  assert(!source.includes('batchIds.clear()'), 'batch flush must not reference an undefined batchIds variable');
  assert(browserYields >= 10, 'large imports must yield control to the browser between chunks');

  // The broker mapper must emit the same fields the journal app renders and saves.
  const mapperStart = source.indexOf('function mappedRow(row)');
  const mapperEnd = source.indexOf('\nfunction setFormField', mapperStart);
  assert(mapperStart >= 0 && mapperEnd > mapperStart, 'mappedRow must exist');
  const mapperContext = {
    mapped: {date:'0',symbol:'1',side:'2',quantity:'3',entry:'4',stopLoss:'5',takeProfit:'6',pnl:'7'},
    num: value => value == null || value === '' ? null : Number(String(value).replace(/[$,\s]/g,'')),
    dateValue: value => value,
    Date
  };
  vm.runInNewContext(source.slice(mapperStart, mapperEnd) + '\nthis.testMappedRow=mappedRow;', mapperContext);
  const mappedTrade = mapperContext.testMappedRow(['2026-12-16','EURUSD','BUY','0.20','1.1000','1.0950','1.1100','125']);
  assert.equal(mappedTrade.direction, 'Buy');
  assert.equal(mappedTrade.size, 0.2);
  assert.equal(mappedTrade.entry, 1.1);
  assert.equal(mappedTrade.stopLoss, 1.095);
  assert.equal(mappedTrade.takeProfit, 1.11);
  assert.equal(mappedTrade.rr, '1:2.00');
  assert.equal(mappedTrade.pnl, 125);
  const shortTrade = mapperContext.testMappedRow(['2026-12-16','EURUSD','SELL','0.10','1.1000','1.1050','1.0900','50']);
  assert.equal(shortTrade.direction, 'Sell');
  assert.equal(shortTrade.rr, '1:2.00');
  const idStart = source.indexOf('function signature(t)');
  const idEnd = source.indexOf('\nfunction formatBytes', idStart);
  assert(idStart >= 0 && idEnd > idStart, 'stable CSV trade IDs must exist');
  vm.runInNewContext(source.slice(idStart, idEnd) + '\nthis.testStableId=stableImportId;this.testSignature=signature;', mapperContext);
  const baseTrade = {date:'2026-12-16',symbol:'EURUSD',side:'buy',entry:1.1,exit:1.11,quantity:.2,stopLoss:1.095,takeProfit:1.12,pnl:125};
  assert.equal(mapperContext.testSignature(baseTrade), mapperContext.testSignature({...baseTrade}), 'duplicate signatures must be stable across uploads');
  assert.equal(mapperContext.testStableId(baseTrade), mapperContext.testStableId({...baseTrade}), 'same trade content must have the same stable ID on every upload');
  assert.notEqual(mapperContext.testStableId(baseTrade), mapperContext.testStableId({...baseTrade,takeProfit:1.13}));
  assert.notEqual(mapperContext.testStableId(baseTrade), mapperContext.testStableId({...baseTrade,brokerId:'DEAL-2002'}), 'broker ticket IDs must distinguish otherwise identical trades');
  assert.notEqual(mapperContext.testSignature(baseTrade), mapperContext.testSignature({...baseTrade,brokerId:'DEAL-2002'}), 'unique broker IDs must preserve distinct trades');



  const mappingStart=source.indexOf('function detectMapping(sourceHeaders)');
  const mappingEnd=source.indexOf('\nfunction normalizeFieldName',mappingStart);
  assert(mappingStart>=0&&mappingEnd>mappingStart,'automatic broker column mapping must exist');
  const mappingContext={Date};
  const aliasesStart=source.indexOf('const aliases=');
  const aliasesEnd=source.indexOf('\nfunction findNewTradeForm',aliasesStart);
  vm.runInNewContext(source.slice(aliasesStart,aliasesEnd)+'\nthis.detectMapping=detectMapping;',mappingContext);
  const autoMap=mappingContext.detectMapping(['Open Time','Symbol','Type','Open Price','Close Price','Volume','S/L','T/P','Profit']);
  assert.deepEqual(JSON.parse(JSON.stringify(autoMap)),{date:'0',symbol:'1',side:'2',entry:'3',exit:'4',quantity:'5',stopLoss:'6',takeProfit:'7',pnl:'8'});
  const dateStart=source.indexOf('function dateValue(v)');const dateEnd=source.indexOf('\nfunction findNewTradeForm',dateStart);const dateContext={Date};
  vm.runInNewContext(source.slice(dateStart,dateEnd)+'\nthis.dateValue=dateValue;',dateContext);
  assert.equal(dateContext.dateValue('16.12.2026'),'2026-12-16');assert.equal(dateContext.dateValue('2026/12/16'),'2026-12-16');assert.equal(dateContext.dateValue('not-a-date'),'');
  assert(source.includes('const BATCH_SIZE=200'),'CSV batches must respect Supabase 200-row RPC limit');
  assert(source.includes("existingTrades=await DB.list('journal_trades',uid)"),'existing CSV imports must be checked before saving');
  assert(source.includes('seenSignatures.add(tradeSignature)'),'deduplication must persist across batch boundaries');
  assert(source.includes('brokerId:get(\'brokerId\')'),'broker ticket IDs must be preserved');assert(source.includes('const writeWithRetry=async(items)=>'),'CSV writes must retry transient failures');assert(!source.includes('setTimeout(()=>window.location.reload()'),'CSV import must not force full-page reload');assert(source.includes('startApp({user:sessionCheck.data.user})'),'CSV import refreshes in place using active session');
  assert.equal(detectDelimiter('A;B;C\n1;2;3'), ';');
  assert.equal(detectDelimiter('A\tB\tC\n1\t2\t3'), '\t');

  console.log('CSV importer tests passed: quoted fields, escaped quotes, multiline cells, CRLF, UTF-16LE, and 128 KB chunk boundary.');
})().catch(error => { console.error(error); process.exitCode = 1; });
