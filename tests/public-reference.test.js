import test from "node:test";
import assert from "node:assert/strict";

import { publicReferenceCase, publicReferenceCases } from "../src/public-reference.js";

test("公开资料参考案例仅使用官方链接", () => {
  for (const publicCase of publicReferenceCases) {
    for (const fact of publicCase.factTags) {
      assert.match(fact.sourceUrl, /^https:\/\/([a-z0-9-]+\.)*gov\.cn\//);
    }
  }
});

test("公开产业样本明确使用官方资料且不声明签约合作", () => {
  for (const publicCase of publicReferenceCases) {
    assert.match(publicCase.disclosure, /政府公开信息/);
    assert.match(publicCase.disclosure, /不声明签约合作关系/);
    assert.doesNotMatch(publicCase.disclosure, /已签约|已合作客户案例/);
  }
});

test("单元经济数据统一标注为项目测算假设", () => {
  for (const item of publicReferenceCase.unitEconomics) {
    assert.equal(item.kind, "项目测算假设");
  }
});
