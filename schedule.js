// Local calendar dates use UTC arithmetic to count whole days across DST.
const PlanSchedule = (() => {
  const number = s=>Date.parse(s+'T00:00:00Z')/86400000;
  const date = n=>new Date(n*86400000).toISOString().slice(0,10);
  const validDate = s=>typeof s==='string' && !s.startsWith('0000') && /^\d{4}-\d{2}-\d{2}$/.test(s) && Number.isFinite(number(s)) && date(number(s))===s;
  function parse(value){
    if(typeof value!=='string' || !/^[1-5]\|[0-2]\|\d{4}-\d{2}-\d{2}\|\d{1,3}\|[01]$/.test(value)) return null;
    const [target,extra,anchor,base,paused]=value.split('|');
    if(!validDate(anchor)||Number(base)>365||String(+base)!==base)return null;
    return {target:+target,extra:+extra,anchor,base:+base,paused:paused==='1'};
  }
  const encode = s=>[s.target,s.extra,s.anchor,s.base,+s.paused].join('|');
  const initial = start=>({target:1,extra:0,anchor:start,base:0,paused:false});
  const due = (s,today,total)=>Math.min(total,s.base+(s.paused?0:Math.max(0,number(today)-number(s.anchor))*s.target));
  function edit(s,today,total,changes){
    return {...s,base:due(s,today,total),anchor:s.anchor>today?s.anchor:today,...changes};
  }
  function summary(s,start,today,order,progress){
    const total=order.length, elapsed=due(s,today,total);
    const missed=order.slice(0,elapsed).filter(k=>!progress[k]);
    const upcoming=order.slice(elapsed).filter(k=>!progress[k]);
    const remaining=missed.length+upcoming.length;
    const read=order.filter(k=>progress[k]===today).length;
    const scheduled=start>today;
    const status=!remaining?'Completed':!start?'Available':s.paused?'Paused':scheduled?'Scheduled':'Active';
    const quota=Math.min(remaining+read,s.target+Math.min(s.extra,Math.max(0,elapsed-total+remaining+read)));
    const open=status==='Active'?Math.max(0,quota-read):0;
    const queue=[...missed,...upcoming].slice(0,open);
    let left=remaining, days=0;
    if(!s.paused && left){
      left-=scheduled?s.target:open;
      while(left>0){
        days++;
        const backlog=Math.max(0,Math.min(total,elapsed+days*s.target)-(total-left));
        left-=s.target+Math.min(s.extra,backlog);
      }
    }
    return {status,remaining,read,missed,queue,quota,elapsed,
      finish:start && !s.paused && remaining?date(number(scheduled?start:today)+days):null};
  }
  return {parse,encode,initial,edit,summary,validDate};
})();
