import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

const script = readFileSync(new URL('../public/brothers/story.js', import.meta.url), 'utf8');
const cinema = Function(script + '\nreturn Cinema;')();

describe('兄弟 · 散场以后', () => {
  it('断口在开头、中间和末尾都要接得上', () => {
    expect(cinema.splice([2, 0, 1])).toBe(true);
    for (const order of [[1,2,0], [0,2,1], [2,1,0], [2,0], [], [2,0,1,2]])
      expect(cinema.splice(order)).toBe(false);
  });
  it('座号不能少前面的零，兄弟的座位隔着过道和一排', () => {
    expect(cinema.unlock({code:'407'})).toBe(false);
    expect(cinema.unlock({code:'0407'})).toBe(true);
    expect(cinema.seat(4,7)).toBe('reel');
    expect(cinema.seat(3,8)).toBe('cassette');
    expect(cinema.seat(4,8)).toBe('');
  });
  it('六盏灯的所有开关组合都可以用现场提示解开', () => {
    for(let n=0;n<64;n++) {
      const lamps = Array.from({length:6},(_,i)=>!!(n & (1<<i)));
      const solved = cinema.solution(lamps).reduce(cinema.toggle,lamps);
      expect(solved.every((x:boolean)=>!x)).toBe(true);
    }
    expect(cinema.solution(cinema.lit()).length).toBeGreaterThan(1);
  });
  it('任意次数的敲击都可分辨两个回答', () => {
    for(let n=1;n<=8;n++){
      expect(cinema.reply('green',n)).toBe(n+1);
      expect(cinema.reply('hand',n)).toBe(n);
    }
  });
  it('哥哥先敲时，原样模仿过不了关，换成弟弟的节奏才能接到哥哥', () => {
    for(let n=3;n<=6;n++){
      expect(cinema.matches(n,n)).toBe(false);
      expect(cinema.matches(n,n+1)).toBe(false);
      expect(cinema.matches(n,n-1)).toBe(true);
    }
  });
  it('四个结局读档后能回到原来站的位置，保留胶片和灯光', () => {
    for(let end=0;end<4;end++) {
      const state = {...cinema.fresh(), key:true, lamps:Array(6).fill(false), room:2, end, reel:true,x:48,reverse:end===3};
      expect(cinema.load(JSON.parse(JSON.stringify(state)))).toEqual(state);
    }
  });
  it('旧存档不影响本作，坏坐标和座号不传到页面',()=>{
    expect(cinema.load(null)).toBeNull();
    const state=cinema.load({version:1,code:'<x>',x:Infinity,room:99,end:4,lamps:['a']});
    expect(state).toEqual(cinema.fresh());
  });
});
