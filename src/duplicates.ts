import {normalize,type Company} from './search';

/** Compare registered names across the complete dataset, not just the current page or filters. */
export function makeDuplicateIndex(companies:Company[]){
  const groups=new Map<string,Company[]>();
  for(const c of companies){
    const key=normalize(c.name);
    const group=groups.get(key)||[];
    if(!group.some(row=>row.company_number===c.company_number))group.push(c);
    groups.set(key,group);
  }
  for(const group of groups.values())group.sort((a,b)=>a.state.localeCompare(b.state)||a.incorporated.localeCompare(b.incorporated)||a.company_number.localeCompare(b.company_number));
  return (company:Company):readonly Company[]=>groups.get(normalize(company.name))||[];
}

/** No implicit first result: only a CIN that belongs to the group is selectable. */
export function selectedRegistration(group:readonly Company[],cin:string):Company|undefined{
  return cin?group.find(company=>company.company_number===cin):undefined;
}
