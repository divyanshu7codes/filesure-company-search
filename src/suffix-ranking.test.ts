import {describe,it,expect} from 'vitest';
import data from './companies.json';
import {makeSearch,normalize} from './search';
const search=makeSearch(data);
const cin='U67246MH2007PTC135483';
const privateName=(name:string)=>normalize(name).endsWith(' private limited');
describe('explicit legal suffix ranking',()=>{
 it('ranks both matching Private Limited registrations ahead of Limited even with a typo',()=>{
  const results=search('Arohan Agro Private Limited');
  expect(results).toHaveLength(3);
  expect(results.slice(0,2).every(r=>privateName(r.company.name)&&r.kind==='Fuzzy')).toBe(true);
  expect(results[2].company.name).toBe('Aarohan Agro Limited');
  expect(results[2].score).toBeLessThan(results[1].score);
 });
 it('treats explicit Limited as distinct from Private Limited',()=>{
  const results=search('Arohan Agro Limited');
  expect(results[0].company.name).toBe('Aarohan Agro Limited');
  expect(results[0].kind).toBe('Fuzzy');
 });
 it('normalizes legal suffix abbreviation and punctuation',()=>{
  expect(search('Arohan Agro Pvt. Ltd.')).toEqual(search('Arohan Agro Private Limited'));
 });
 it('ranks an exact registered name above all similar names',()=>{
  const results=search('Aarohan Agro Private Limited');
  expect(results.slice(0,2).every(r=>r.kind==='Exact'&&r.score===1000)).toBe(true);
 });
 it('preserves the exact original score and order when the suffix is omitted',()=>{
  const results=search('Arohan Agro');
  expect(results.map(r=>r.company.company_number)).toEqual(['U84883GJ2013PLC125071','U62177TG1996PTC124660',cin]);
  expect(results.every(r=>r.score===583.3333333333334&&r.kind==='Fuzzy')).toBe(true);
 });
 it('keeps partial-word prefix matching',()=>{
  const results=search('Aarohan Ag');
  expect(results).toHaveLength(3);
  expect(results.every(r=>r.kind==='Partial'&&r.score===850)).toBe(true);
 });
 it('ranks by the historical name suffix, not the current name suffix',()=>{
  const sample=[
   {...data[0],name:'Alpha Foods Limited',old_name:'Sample Agro Private Limited'},
   {...data[1],name:'Beta Foods Private Limited',old_name:'Sample Agro Limited'},
  ];
  const results=makeSearch(sample)('Sampl Agro Pvt Ltd');
  expect(results[0].company.company_number).toBe(sample[0].company_number);
  expect(results[0].match).toBe('Previous name');
 });
 it('does not promote a result that failed the relevance gate',()=>{
  expect(search('Qzxv Unknown Private Limited')).toEqual([]);
 });
 it('preserves CIN lookup regardless of legal-name ranking',()=>{
  expect(search(cin)).toEqual([{company:data.find(c=>c.company_number===cin),match:'CIN',kind:'Exact',score:1200}]);
 });
});
