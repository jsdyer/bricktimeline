import test from 'node:test';
import assert from 'node:assert/strict';
import {gzipSync} from 'node:zlib';
import {examples, settings, limits} from '../web/config.mjs';
import {readText, importFiles, themeOptions, stats, yearly, select, compare, byTheme} from '../web/model.mjs';

const sets='year,name,set_num,img_url,num_parts,theme_id\r\n';
const sample=sets+'1988,"A, ""boat""",3-1,https://example.com,0,56\r\n'+
  '1988,"Blue\nboat",3-2,,200,56\r\n1990,Apples,92-1,,512,2\n1990,Yellow,8,,42,56';
const themes='id,name,parent_id\n56,Harbour,32\n32,Boats,\n2,Früit,';

test('example facts keep unique instruction IDs, years and links',()=>{
  assert.equal(examples.length,new Set(examples.map(x=>x.id)).size);
  for (const r of examples) {
    assert.match(r.id,/^\d+$/);
    assert.ok(Number.isSafeInteger(r.year) && r.year>=1900 && r.year<=2200);
    assert.ok(Number.isSafeInteger(r.parts) && r.parts>0 && r.name);
    assert.ok(r.path.includes(r.theme));
  }
  const view=yearly(select(examples,{theme:settings.theme,now:2200}));
  assert.equal(view.find(x=>x.year===2007).top.id,'10182');
  assert.equal(view.find(x=>x.year===2017).top.id,'10255');
  assert.equal(compare(2058,4002).percent.toFixed(1),'94.5');
  assert.equal(select(examples,{query:'cafe CORNER'})[0].name,'Café Corner');
});

test('reordered CSV, quoted commas, escaped quotes, multiline fields, BOM and theme hierarchy',()=>{
  const {rows,missing,named}=importFiles([themes,'\ufeff'+sample]);
  assert.equal(rows[0].name,'A, "boat"');
  assert.equal(rows[1].name,'Blue\nboat');
  assert.equal(rows[0].themeName,'Boats › Harbour');
  assert.equal(rows[0].img_url,undefined);
  assert.equal(missing,0);
  assert.equal(named,true);
  assert.equal(select(rows,{theme:'32'}).length,3);
  assert.equal(select(rows,{query:'fruIt'}).length,1);
  assert.equal(select(rows,{query:'blue 3-2'}).length,1);
  assert.deepEqual(themeOptions(rows),[['32','Boats'],['56','Boats › Harbour'],['2','Früit']]);
});

test('old captures, missing themes, added groups and future years',()=>{
  const {rows,named,missing}=importFiles([sample+'\n2091,Example,NX,,99,888']);
  assert.equal(named,false);
  assert.equal(missing,3);
  assert.equal(select(rows,{now:1990}).length,4);
  assert.equal(select(rows,{now:1990,future:true}).length,5);
  assert.equal(select(rows,{theme:'888',now:2091})[0].themeName,'Theme 888');
  const withExtra=importFiles([sample,themes.replace('32,Boats,\n','')]);
  assert.equal(withExtra.missing,1);
  assert.equal(withExtra.rows[0].themeName,'Theme 32 › Harbour');
});

test('two annual medians and top-level themes count each record once',()=>{
  const {rows}=importFiles([sample,themes]);
  const years=yearly(rows);
  assert.equal(years.length,3);
  assert.equal(years[0].positive,1);
  assert.equal(years[0].median,200);
  assert.equal(years[1].median,null);
  assert.equal(years[1].count,0);
  assert.equal(years[2].median,277);
  assert.equal(stats(rows).median,200);
  assert.equal(stats(rows).top.name,'Apples');
  const groups=byTheme(rows,1988,1990);
  assert.equal(groups[0].theme,'32');
  assert.equal(groups[0].first.count,2);
  assert.equal(groups[0].second.count,1);
  assert.equal(groups[1].first.median,null);
  assert.equal(byTheme(rows,1990,1990)[0].first.count,1);
  assert.equal(compare(null,0),null);
  assert.equal(compare(0,10).percent,null);
  assert.equal(compare(200,100).percent,-50);
});

test('invalid files never partially load',()=>{
  for(const bad of [[themes], [sets], [sample,sample], [themes,themes], ['<html>Login</html>'], [sample+'\n"'], [sets+'1988,C,3-1,,1,2,extra'],
      [sample.replace('200,56','-20,56')],[sample.replace('3-2','3-1')],[sample.replace('1988','988')],
      [sample.replace('42,56',',56')],[sample.replace('Yellow','"Yellow"txt')],[sample.replace('name','year')],
      [sample,themes+'\n2,Again,'], [sample,themes.replace('32,Boats,','32,Boats,56')]]) {
    assert.throws(()=>importFiles(bad));
  }
});

test('local compressed and uncompressed files, malformed data and byte limits',async()=>{
  assert.equal(await readText(new Blob([gzipSync(sample)])),sample);
  assert.equal(await readText(new Blob([sample])),sample);
  await assert.rejects(readText(new Blob([Buffer.from([31,139,0,1,9])])),/Could not read/);
  await assert.rejects(readText(new Blob([Buffer.from([255])])),/UTF-8/);
  await assert.rejects(readText({size:limits.bytes+1}),/large/);
  await assert.rejects(readText(new Blob([gzipSync('a'.repeat(limits.bytes+1))])),/large/);
});
