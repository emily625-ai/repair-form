const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const context = vm.createContext({});
vm.runInContext(fs.readFileSync('客服記錄系統.classification-v31.js', 'utf8') + '\nthis.dictionary = {V3_PROJECT_PRODUCTS,V3_CLASSIFICATIONS,v3Active,v3Match,v3NaturesFor,V3_NATURES,V3_BY_CODE};', context);
const {V3_PROJECT_PRODUCTS, V3_CLASSIFICATIONS, v3Active, v3Match, v3NaturesFor, V3_NATURES, V3_BY_CODE} = context.dictionary;
vm.runInContext(fs.readFileSync('客服記錄系統.classification.js', 'utf8') + '\nthis.validate = validateV2Classification;', context);
const others = {SWIFT:'榮福','榮福':'SWIFT','利澤焚化爐':'SWIFT'};
for (const [project, product] of [['SWIFT','AI地磅查核系統'], ['榮福','廢棄物管理系統'], ['利澤焚化爐','AI輔助垃圾檢查系統']]) {
  assert.deepEqual([...v3NaturesFor(project)], ['故障','諮詢','商務','資訊待補']);
  assert.ok(V3_PROJECT_PRODUCTS[project]?.includes(product), `${project} must expose its product`);
  for (const nature of ['故障','諮詢','商務','資訊待補']) {
    const choices = v3Active(product, nature, project);
    assert.ok(choices.length, `${project}/${nature} must offer a savable choice`);
    for (const choice of choices) {
      context.validate({project_name:project,new_product:product,case_nature:nature,new_category:choice.category,new_subcategory:choice.subcategory,classification_code:choice.code,classification_version:'v3_1_2026-10',classification_note:'待確認資訊'});
      assert.equal(v3Match({project_name:project,new_product:product,case_nature:nature,new_category:choice.category,new_subcategory:choice.subcategory})?.code, choice.code);
      assert.equal(v3Match({project_name:others[project],new_product:product,case_nature:nature,new_category:choice.category,new_subcategory:choice.subcategory}), undefined, 'project boundaries must remain strict');
      assert.throws(()=>context.validate({project_name:project,new_product:product,case_nature:nature,new_category:choice.category,new_subcategory:choice.subcategory,classification_code:'V3-0006',classification_version:'v3_1_2026-10'}), /分類代碼必須一致/);
    }
  }
}
assert.equal(new Set(V3_CLASSIFICATIONS.map(x=>x.code)).size, V3_CLASSIFICATIONS.length, 'codes must be unique');
assert.equal(v3Match({project_name:'FMS',new_product:'GPS',case_nature:'故障/異常',new_category:'GPS定位/軌跡',new_subcategory:'GPS定位未更新'}).code, 'V3-0006');
assert.equal(v3Match({project_name:'利澤焚化爐',new_product:'AI輔助垃圾檢查系統',case_nature:'諮詢',new_category:'利澤－問題諮詢',new_subcategory:'辨識改善進度查詢'}).code, V3_BY_CODE.get('V3-0244').mergedInto);
assert.deepEqual([...v3NaturesFor('FMS')], [...V3_NATURES].filter(n=>n!=='其他/待確認'), 'FMS natures without 其他/待確認');
assert.ok(!V3_PROJECT_PRODUCTS.FMS.includes('產品待確認'), 'FMS form has no 產品待確認');
assert.equal(V3_CLASSIFICATIONS.filter(x=>x.project==='FMS'&&x.status==='使用中'&&x.subcategory==='問題資訊不足').length, 0, 'FMS has no active 問題資訊不足');
for (const old of V3_CLASSIFICATIONS.filter(x=>['SWIFT','榮福','利澤焚化爐'].includes(x.project) && x.status!=='使用中')) {
  const target = V3_BY_CODE.get(old.mergedInto);
  assert.ok(target && target.status==='使用中' && target.project===old.project && target.subcategory===old.subcategory, `${old.code} must point to an active item with the same name`);
}
assert.throws(()=>context.validate({project_name:'SWIFT',new_product:'AI地磅查核系統',case_nature:'資訊待補',new_category:'SWIFT－資訊待補',new_subcategory:'問題資訊不足',classification_code:v3Match({project_name:'SWIFT',new_product:'AI地磅查核系統',case_nature:'資訊待補',new_category:'SWIFT－資訊待補',new_subcategory:'問題資訊不足'}).code,classification_version:'v3_1_2026-10'}), /資訊待補/);
console.log('Project classifications: products, selectable tuples, unique codes, isolation and existing mappings passed.');
