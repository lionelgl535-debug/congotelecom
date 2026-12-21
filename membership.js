'use strict';
// A purchase is one renewal, irrespective of the number of months purchased.
const Membership = (() => {
  function quote(gross,previous=0) {
    const discount=previous%6===5 ? Math.round(gross*15/100) : 0;
    const net=gross-discount;
    const fees=Math.ceil(net*35/1000)+(net<10000?50:100);
    return {gross,discount,net,fees,total:net+fees};
  }
  function today(now=Date.now()){
    return new Date(now+3600000).toISOString().slice(0,10); // Brazzaville, UTC+1
  }
  function extend(expiry,months,day=today()){
    const date=new Date((expiry>day?expiry:day)+'T00:00:00Z');
    const original=date.getUTCDate();
    date.setUTCMonth(date.getUTCMonth()+months+1,0);
    date.setUTCDate(Math.min(original,date.getUTCDate()));
    return date.toISOString().slice(0,10);
  }
  function reminders(expiry,day=today()){
    if(!expiry)return {};
    const shift=n=>new Date(Date.parse(expiry)+n*86400000).toISOString().slice(0,10);
    const weeks=Math.max(1,Math.ceil((Date.parse(day)-Date.parse(expiry))/604800000));
    return {before:shift(-7)>=day?shift(-7):null,after:shift(7*weeks)};
  }
  return {quote,today,extend,reminders};
})();
if(typeof module!=='undefined')module.exports=Membership;
