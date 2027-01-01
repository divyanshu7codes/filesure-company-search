import {describe,it,expect} from 'vitest';
import data from './companies.json';
import fixture from './normal-search-baseline.json';
import {makeSearch} from './search';
const search=makeSearch(data);
// Captured from v2 before adding legal-suffix ranking. Compare exact result
// membership, order, display match type, and score (not just result count).
describe('v2 normal-query regression fixture',()=>{
 for(const [i,{query,expected}] of fixture.entries()){
  it(`preserves query ${i+1}: ${query.slice(0,60)}`,()=>{
   expect(search(query).map(r=>[r.company.company_number,r.match,r.kind,r.score])).toEqual(expected);
  });
 }
});
