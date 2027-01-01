import {describe,it,expect} from 'vitest';
import data from './companies.json';
import {makeSearch} from './search';
import {makeDuplicateIndex,selectedRegistration} from './duplicates';

const groupFor=makeDuplicateIndex(data);
const example=data.find(c=>c.company_number==='U67246MH2007PTC135483')!;
describe('duplicate-name disambiguation',()=>{
 it('preserves both exact-name registrations, each keyed by CIN',()=>{
  const rows=groupFor(example);
  expect(rows.map(c=>c.company_number).sort()).toEqual(['U62177TG1996PTC124660','U67246MH2007PTC135483']);
  expect(rows.map(c=>c.state).sort()).toEqual(['Maharashtra','Telangana']);
 });
 it('compares alternatives hidden by state filters',()=>{
  const matches=makeSearch(data)('Aarohan Agro Private Limited',{state:'Maharashtra'});
  const row=matches.find(r=>r.company.company_number===example.company_number)!;
  expect(groupFor(row.company)).toHaveLength(2);
 });
 it('does not merge companies with a different legal suffix',()=>{
  expect(groupFor(example).every(c=>c.name==='Aarohan Agro Private Limited')).toBe(true);
 });
 it('groups punctuation and legal abbreviation variants with identical normalized names',()=>{
  const a={...example,name:'Example (India) Pvt. Ltd.'};
  const b={...example,company_number:'OTHER',name:'Example India Private Limited'};
  expect(makeDuplicateIndex([a,b])(a)).toHaveLength(2);
 });
 it('does not silently select the first company',()=>{
  expect(selectedRegistration(groupFor(example),'')).toBeUndefined();
 });
 it('only selects a CIN in the comparison group',()=>{
  expect(selectedRegistration(groupFor(example),'not-in-group')).toBeUndefined();
  expect(selectedRegistration(groupFor(example),example.company_number)).toEqual(example);
 });
 it('keeps all CINs in the maximum-size duplicate group',()=>{
  const max=data.reduce((best,c)=>groupFor(c).length>groupFor(best).length?c:best,data[0]);
  const group=groupFor(max);
  expect(group.length).toBeGreaterThanOrEqual(5);
  expect(new Set(group.map(c=>c.company_number)).size).toBe(group.length);
 });
});
