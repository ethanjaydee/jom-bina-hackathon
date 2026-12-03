var Qy=Object.defineProperty;var Jy=(e,t,r)=>t in e?Qy(e,t,{enumerable:!0,configurable:!0,writable:!0,value:r}):e[t]=r;var uc=(e,t,r)=>Jy(e,typeof t!="symbol"?t+"":t,r);import{predictReady as eb}from"./preprocess-Bk-3C8Gi.js";import{webglInfo as tb}from"./profiling-URddMmng.js";var Bi=typeof self<"u"?self:{};function jm(e,t){e:{for(var r=["CLOSURE_FLAGS"],i=Bi,a=0;a<r.length;a++)if((i=i[r[a]])==null){r=null;break e}r=i}return(e=r&&r[e])!=null?e:t}function Zr(){throw Error("Invalid UTF8")}function lc(e,t){return t=String.fromCharCode.apply(null,t),e==null?t:e+t}let ia,zs;const rb=typeof TextDecoder<"u";let ib;const nb=typeof TextEncoder<"u";function Km(e){if(nb)e=(ib||(ib=new TextEncoder)).encode(e);else{let r=0;const i=new Uint8Array(3*e.length);for(let a=0;a<e.length;a++){var t=e.charCodeAt(a);if(t<128)i[r++]=t;else{if(t<2048)i[r++]=t>>6|192;else{if(t>=55296&&t<=57343){if(t<=56319&&a<e.length){const n=e.charCodeAt(++a);if(n>=56320&&n<=57343){t=1024*(t-55296)+n-56320+65536,i[r++]=t>>18|240,i[r++]=t>>12&63|128,i[r++]=t>>6&63|128,i[r++]=63&t|128;continue}a--}t=65533}i[r++]=t>>12|224,i[r++]=t>>6&63|128}i[r++]=63&t|128}}e=r===i.length?i:i.subarray(0,r)}return e}function Xm(e){Bi.setTimeout(()=>{throw e},0)}var Wo,ab=jm(610401301,!1),dc=jm(748402147,!0);function cc(){var e=Bi.navigator;return e&&(e=e.userAgent)?e:""}const pc=Bi.navigator;function Fa(e){return Fa[" "](e),e}Wo=pc&&pc.userAgentData||null,Fa[" "]=function(){};const Zm={};let vn=null;function sb(e){const t=e.length;let r=3*t/4;r%3?r=Math.floor(r):"=.".indexOf(e[t-1])!=-1&&(r="=.".indexOf(e[t-2])!=-1?r-2:r-1);const i=new Uint8Array(r);let a=0;return function(n,s){function o(d){for(;l<n.length;){const p=n.charAt(l++),h=vn[p];if(h!=null)return h;if(!/^[\s\xa0]*$/.test(p))throw Error("Unknown base64 encoding at char: "+p)}return d}Ym();let l=0;for(;;){const d=o(-1),p=o(0),h=o(64),f=o(64);if(f===64&&d===-1)break;s(d<<2|p>>4),h!=64&&(s(p<<4&240|h>>2),f!=64&&s(h<<6&192|f))}}(e,function(n){i[a++]=n}),a!==r?i.subarray(0,a):i}function Ym(){if(!vn){vn={};var e="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789".split(""),t=["+/=","+/","-_=","-_.","-_"];for(let r=0;r<5;r++){const i=e.concat(t[r].split(""));Zm[r]=i;for(let a=0;a<i.length;a++){const n=i[a];vn[n]===void 0&&(vn[n]=a)}}}}var ob=typeof Uint8Array<"u",Qm=!(!(ab&&Wo&&Wo.brands.length>0)&&(cc().indexOf("Trident")!=-1||cc().indexOf("MSIE")!=-1))&&typeof btoa=="function";const hc=/[-_.]/g,ub={"-":"+",_:"/",".":"="};function lb(e){return ub[e]||""}function Jm(e){if(!Qm)return sb(e);e=hc.test(e)?e.replace(hc,lb):e,e=atob(e);const t=new Uint8Array(e.length);for(let r=0;r<e.length;r++)t[r]=e.charCodeAt(r);return t}function xu(e){return ob&&e!=null&&e instanceof Uint8Array}var Mi={};function ci(){return db||(db=new lr(null,Mi))}function ku(e){e1(Mi);var t=e.g;return(t=t==null||xu(t)?t:typeof t=="string"?Jm(t):null)==null?t:e.g=t}var lr=class{h(){return new Uint8Array(ku(this)||0)}constructor(t,r){if(e1(r),this.g=t,t!=null&&t.length===0)throw Error("ByteString should be constructed with non-empty values")}};let db,cb;function e1(e){if(e!==Mi)throw Error("illegal external caller")}function t1(e,t){e.__closure__error__context__984382||(e.__closure__error__context__984382={}),e.__closure__error__context__984382.severity=t}function Go(e){return t1(e=Error(e),"warning"),e}function Ni(e,t){if(e!=null){var r=cb??(cb={}),i=r[e]||0;i>=t||(r[e]=i+1,t1(e=Error(),"incident"),Xm(e))}}function ji(){return typeof BigInt=="function"}var Ki=typeof Symbol=="function"&&typeof Symbol()=="symbol";function pr(e,t,r=!1){return typeof Symbol=="function"&&typeof Symbol()=="symbol"?r&&Symbol.for&&e?Symbol.for(e):e!=null?Symbol(e):Symbol():t}var pb=pr("jas",void 0,!0),fc=pr(void 0,"0di"),dn=pr(void 0,"1oa"),St=pr(void 0,Symbol()),hb=pr(void 0,"0ub"),fb=pr(void 0,"0ubs"),qo=pr(void 0,"0ubsb"),mb=pr(void 0,"0actk"),Pi=pr("m_m","Pa",!0),mc=pr();const r1={Ga:{value:0,configurable:!0,writable:!0,enumerable:!1}},i1=Object.defineProperties,te=Ki?pb:"Ga";var _i;const gc=[];function Dn(e,t){Ki||te in e||i1(e,r1),e[te]|=t}function et(e,t){Ki||te in e||i1(e,r1),e[te]=t}function Ln(e){return Dn(e,34),e}function zn(e){return Dn(e,8192),e}et(gc,7),_i=Object.freeze(gc);var Di={};function It(e,t){return t===void 0?e.h!==pi&&!!(2&(0|e.v[te])):!!(2&t)&&e.h!==pi}const pi={};function Su(e,t){if(e!=null){if(typeof e=="string")e=e?new lr(e,Mi):ci();else if(e.constructor!==lr)if(xu(e))e=e.length?new lr(new Uint8Array(e),Mi):ci();else{if(!t)throw Error();e=void 0}}return e}let _c=class{constructor(t,r,i){this.g=t,this.h=r,this.l=i}next(){const t=this.g.next();return t.done||(t.value=this.h.call(this.l,t.value)),t}[Symbol.iterator](){return this}};var gb=Object.freeze({});function n1(e,t,r){const i=128&t?0:-1,a=e.length;var n;(n=!!a)&&(n=(n=e[a-1])!=null&&typeof n=="object"&&n.constructor===Object);const s=a+(n?-1:0);for(t=128&t?1:0;t<s;t++)r(t-i,e[t]);if(n){e=e[a-1];for(const o in e)!isNaN(o)&&r(+o,e[o])}}var a1={};function Xi(e){return 128&e?a1:void 0}function Va(e){return e.Na=!0,e}var _b=Va(e=>typeof e=="number"),yc=Va(e=>typeof e=="string"),yb=Va(e=>typeof e=="boolean"),Wa=typeof Bi.BigInt=="function"&&typeof Bi.BigInt(0)=="bigint";function Et(e){var t=e;if(yc(t)){if(!/^\s*(?:-?[1-9]\d*|0)?\s*$/.test(t))throw Error(String(t))}else if(_b(t)&&!Number.isSafeInteger(t))throw Error(String(t));return Wa?BigInt(e):e=yb(e)?e?"1":"0":yc(e)?e.trim()||"0":String(e)}var Ho=Va(e=>Wa?e>=wb&&e<=vb:e[0]==="-"?bc(e,bb):bc(e,$b));const bb=Number.MIN_SAFE_INTEGER.toString(),wb=Wa?BigInt(Number.MIN_SAFE_INTEGER):void 0,$b=Number.MAX_SAFE_INTEGER.toString(),vb=Wa?BigInt(Number.MAX_SAFE_INTEGER):void 0;function bc(e,t){if(e.length>t.length)return!1;if(e.length<t.length||e===t)return!0;for(let r=0;r<e.length;r++){const i=e[r],a=t[r];if(i>a)return!1;if(i<a)return!0}}const xb=typeof Uint8Array.prototype.slice=="function";let kb,De=0,je=0;function wc(e){const t=e>>>0;De=t,je=(e-t)/4294967296>>>0}function Li(e){if(e<0){wc(-e);const[t,r]=Iu(De,je);De=t>>>0,je=r>>>0}else wc(e)}function Eu(e){const t=kb||(kb=new DataView(new ArrayBuffer(8)));t.setFloat32(0,+e,!0),je=0,De=t.getUint32(0,!0)}function s1(e,t){const r=4294967296*t+(e>>>0);return Number.isSafeInteger(r)?r:Rn(e,t)}function Sb(e,t){return Et(ji()?BigInt.asUintN(64,(BigInt(t>>>0)<<BigInt(32))+BigInt(e>>>0)):Rn(e,t))}function o1(e,t){return ji()?Et(BigInt.asIntN(64,(BigInt.asUintN(32,BigInt(t))<<BigInt(32))+BigInt.asUintN(32,BigInt(e)))):Et(Tu(e,t))}function Rn(e,t){if(e>>>=0,(t>>>=0)<=2097151)var r=""+(4294967296*t+e);else ji()?r=""+(BigInt(t)<<BigInt(32)|BigInt(e)):(e=(16777215&e)+6777216*(r=16777215&(e>>>24|t<<8))+6710656*(t=t>>16&65535),r+=8147497*t,t*=2,e>=1e7&&(r+=e/1e7>>>0,e%=1e7),r>=1e7&&(t+=r/1e7>>>0,r%=1e7),r=t+$c(r)+$c(e));return r}function $c(e){return e=String(e),"0000000".slice(e.length)+e}function Tu(e,t){if(2147483648&t)if(ji())e=""+(BigInt(0|t)<<BigInt(32)|BigInt(e>>>0));else{const[r,i]=Iu(e,t);e="-"+Rn(r,i)}else e=Rn(e,t);return e}function Ga(e){if(e.length<16)Li(Number(e));else if(ji())e=BigInt(e),De=Number(e&BigInt(4294967295))>>>0,je=Number(e>>BigInt(32)&BigInt(4294967295));else{const t=+(e[0]==="-");je=De=0;const r=e.length;for(let i=t,a=(r-t)%6+t;a<=r;i=a,a+=6){const n=Number(e.slice(i,a));je*=1e6,De=1e6*De+n,De>=4294967296&&(je+=Math.trunc(De/4294967296),je>>>=0,De>>>=0)}if(t){const[i,a]=Iu(De,je);De=i,je=a}}}function Iu(e,t){return t=~t,e?e=1+~e:t+=1,[e,t]}function Kt(e){return Array.prototype.slice.call(e)}const Un=typeof BigInt=="function"?BigInt.asIntN:void 0,Eb=typeof BigInt=="function"?BigInt.asUintN:void 0,hi=Number.isSafeInteger,qa=Number.isFinite,Ui=Math.trunc,Tb=Et(0);function xn(e){if(e!=null&&typeof e!="number")throw Error(`Value of float/double field must be a number, found ${typeof e}: ${e}`);return e}function ur(e){return e==null||typeof e=="number"?e:e==="NaN"||e==="Infinity"||e==="-Infinity"?Number(e):void 0}function Bn(e){if(e!=null&&typeof e!="boolean"){var t=typeof e;throw Error(`Expected boolean but got ${t!="object"?t:e?Array.isArray(e)?"array":t:"null"}: ${e}`)}return e}function u1(e){return e==null||typeof e=="boolean"?e:typeof e=="number"?!!e:void 0}const Ib=/^-?([1-9][0-9]*|0)(\.[0-9]+)?$/;function Fn(e){switch(typeof e){case"bigint":return!0;case"number":return qa(e);case"string":return Ib.test(e);default:return!1}}function Zi(e){if(e==null)return e;if(typeof e=="string"&&e)e=+e;else if(typeof e!="number")return;return qa(e)?0|e:void 0}function l1(e){if(e==null)return e;if(typeof e=="string"&&e)e=+e;else if(typeof e!="number")return;return qa(e)?e>>>0:void 0}function d1(e){const t=e.length;return(e[0]==="-"?t<20||t===20&&e<="-9223372036854775808":t<19||t===19&&e<="9223372036854775807")?e:(Ga(e),Tu(De,je))}function Au(e){if(e=Ui(e),!hi(e)){Li(e);var t=De,r=je;(e=2147483648&r)&&(r=~r>>>0,(t=1+~t>>>0)==0&&(r=r+1>>>0)),e=typeof(t=s1(t,r))=="number"?e?-t:t:e?"-"+t:t}return e}function c1(e){var t=Ui(Number(e));return hi(t)?String(t):((t=e.indexOf("."))!==-1&&(e=e.substring(0,t)),d1(e))}function p1(e){var t=Ui(Number(e));return hi(t)?Et(t):((t=e.indexOf("."))!==-1&&(e=e.substring(0,t)),ji()?Et(Un(64,BigInt(e))):Et(d1(e)))}function h1(e){return hi(e)?e=Et(Au(e)):(e=Ui(e),hi(e)?e=String(e):(Li(e),e=Tu(De,je)),e=Et(e)),e}function Ea(e){const t=typeof e;return e==null?e:t==="bigint"?Et(Un(64,e)):Fn(e)?t==="string"?p1(e):h1(e):void 0}function f1(e){if(typeof e!="string")throw Error();return e}function Vn(e){if(e!=null&&typeof e!="string")throw Error();return e}function at(e){return e==null||typeof e=="string"?e:void 0}function Cu(e,t,r,i){return e!=null&&e[Pi]===Di?e:Array.isArray(e)?((i=(r=0|e[te])|32&i|2&i)!==r&&et(e,i),new t(e)):(r?2&i?((e=t[fc])||(Ln((e=new t).v),e=t[fc]=e),t=e):t=new t:t=void 0,t)}function Ab(e,t,r){if(t)e:{if(!Fn(t=e))throw Go("int64");switch(typeof t){case"string":t=p1(t);break e;case"bigint":t=Et(Un(64,t));break e;default:t=h1(t)}}else t=Ea(e);return(e=t)==null?r?Tb:void 0:e}const Cb={};let Ob=function(){try{return Fa(new class extends Map{constructor(){super()}}),!1}catch{return!0}}(),Rs=class{constructor(){this.g=new Map}get(t){return this.g.get(t)}set(t,r){return this.g.set(t,r),this.size=this.g.size,this}delete(t){return t=this.g.delete(t),this.size=this.g.size,t}clear(){this.g.clear(),this.size=this.g.size}has(t){return this.g.has(t)}entries(){return this.g.entries()}keys(){return this.g.keys()}values(){return this.g.values()}forEach(t,r){return this.g.forEach(t,r)}[Symbol.iterator](){return this.entries()}};const zb=Ob?(Object.setPrototypeOf(Rs.prototype,Map.prototype),Object.defineProperties(Rs.prototype,{size:{value:0,configurable:!0,enumerable:!0,writable:!0}}),Rs):class extends Map{constructor(){super()}};function vc(e){return e}function Bs(e){if(2&e.J)throw Error("Cannot mutate an immutable Map")}var xr=class extends zb{constructor(e,t,r=vc,i=vc){super(),this.J=0|e[te],this.K=t,this.S=r,this.fa=this.K?Rb:i;for(let a=0;a<e.length;a++){const n=e[a],s=r(n[0],!1,!0);let o=n[1];t?o===void 0&&(o=null):o=i(n[1],!1,!0,void 0,void 0,this.J),super.set(s,o)}}V(e){return zn(Array.from(super.entries(),e))}clear(){Bs(this),super.clear()}delete(e){return Bs(this),super.delete(this.S(e,!0,!1))}entries(){if(this.K){var e=super.keys();e=new _c(e,Bb,this)}else e=super.entries();return e}values(){if(this.K){var e=super.keys();e=new _c(e,xr.prototype.get,this)}else e=super.values();return e}forEach(e,t){this.K?super.forEach((r,i,a)=>{e.call(t,a.get(i),i,a)}):super.forEach(e,t)}set(e,t){return Bs(this),(e=this.S(e,!0,!1))==null?this:t==null?(super.delete(e),this):super.set(e,this.fa(t,!0,!0,this.K,!1,this.J))}Ma(e){const t=this.S(e[0],!1,!0);e=e[1],e=this.K?e===void 0?null:e:this.fa(e,!1,!0,void 0,!1,this.J),super.set(t,e)}has(e){return super.has(this.S(e,!1,!1))}get(e){e=this.S(e,!1,!1);const t=super.get(e);if(t!==void 0){var r=this.K;return r?((r=this.fa(t,!1,!0,r,this.ra,this.J))!==t&&super.set(e,r),r):t}}[Symbol.iterator](){return this.entries()}};function Rb(e,t,r,i,a,n){return e=Cu(e,i,r,n),a&&(e=zu(e)),e}function Bb(e){return[e,this.get(e)]}let Mb;function xc(){return Mb||(Mb=new xr(Ln([]),void 0,void 0,void 0,Cb))}function Ha(e){return St?e[St]:void 0}function Ta(e,t){for(const r in e)!isNaN(r)&&t(e,+r,e[r])}xr.prototype.toJSON=void 0;var jo=class{};const Nb={Ka:!0};function Pb(e,t){t<100||Ni(fb,1)}function ja(e,t,r,i){const a=i!==void 0;i=!!i;var n,s=St;!a&&Ki&&s&&(n=e[s])&&Ta(n,Pb),s=[];var o=e.length;let l;n=4294967295;let d=!1;const p=!!(64&t),h=p?128&t?0:-1:void 0;1&t||(l=o&&e[o-1],l!=null&&typeof l=="object"&&l.constructor===Object?n=--o:l=void 0,!p||128&t||a||(d=!0,n=n-h+h)),t=void 0;for(var f=0;f<o;f++){let g=e[f];if(g!=null&&(g=r(g,i))!=null)if(p&&f>=n){const _=f-h;(t??(t={}))[_]=g}else s[f]=g}if(l)for(let g in l){if((o=l[g])==null||(o=r(o,i))==null)continue;let _;f=+g,p&&!Number.isNaN(f)&&(_=f+h)<n?s[_]=o:(t??(t={}))[g]=o}return t&&(d?s.push(t):s[n]=t),a&&St&&(e=Ha(e))&&e instanceof jo&&(s[St]=function(g){const _=new jo;return Ta(g,(b,x,$)=>{_[x]=Kt($)}),_.da=g.da,_}(e)),s}function Db(e){return e[0]=Mn(e[0]),e[1]=Mn(e[1]),e}function Mn(e){switch(typeof e){case"number":return Number.isFinite(e)?e:""+e;case"bigint":return Ho(e)?Number(e):""+e;case"boolean":return e?1:0;case"object":if(Array.isArray(e)){var t=0|e[te];return e.length===0&&1&t?void 0:ja(e,t,Mn)}if(e!=null&&e[Pi]===Di)return m1(e);if(e instanceof lr){if((t=e.g)==null)e="";else if(typeof t=="string")e=t;else{if(Qm){for(var r="",i=0,a=t.length-10240;i<a;)r+=String.fromCharCode.apply(null,t.subarray(i,i+=10240));r+=String.fromCharCode.apply(null,i?t.subarray(i):t),t=btoa(r)}else{r===void 0&&(r=0),Ym(),r=Zm[r],i=Array(Math.floor(t.length/3)),a=r[64]||"";let d=0,p=0;for(;d<t.length-2;d+=3){var n=t[d],s=t[d+1],o=t[d+2],l=r[n>>2];n=r[(3&n)<<4|s>>4],s=r[(15&s)<<2|o>>6],o=r[63&o],i[p++]=l+n+s+o}switch(l=0,o=a,t.length-d){case 2:o=r[(15&(l=t[d+1]))<<2]||a;case 1:t=t[d],i[p]=r[t>>2]+r[(3&t)<<4|l>>4]+o+a}t=i.join("")}e=e.g=t}return e}return e instanceof xr?e=e.size!==0?e.V(Db):void 0:void 0}return e}let Lb,Ub;function m1(e){return ja(e=e.v,0|e[te],Mn)}function si(e,t){return g1(e,t[0],t[1])}function g1(e,t,r,i=0){if(e==null){var a=32;r?(e=[r],a|=128):e=[],t&&(a=-16760833&a|(1023&t)<<14)}else{if(!Array.isArray(e))throw Error("narr");if(a=0|e[te],dc&&1&a)throw Error("rfarr");if(2048&a&&!(2&a)&&function(){if(dc)throw Error("carr");Ni(mb,5)}(),256&a)throw Error("farr");if(64&a)return(a|i)!==a&&et(e,a|i),e;if(r&&(a|=128,r!==e[0]))throw Error("mid");e:{a|=64;var n=(r=e).length;if(n){var s=n-1;const l=r[s];if(l!=null&&typeof l=="object"&&l.constructor===Object){if((s-=t=128&a?0:-1)>=1024)throw Error("pvtlmt");for(var o in l)(n=+o)<s&&(r[n+t]=l[o],delete l[o]);a=-16760833&a|(1023&s)<<14;break e}}if(t){if((o=Math.max(t,n-(128&a?0:-1)))>1024)throw Error("spvt");a=-16760833&a|(1023&o)<<14}}}return et(e,64|a|i),e}function Fb(e,t){if(typeof e!="object")return e;if(Array.isArray(e)){var r=0|e[te];return e.length===0&&1&r?void 0:kc(e,r,t)}if(e!=null&&e[Pi]===Di)return Sc(e);if(e instanceof xr){if(2&(t=e.J))return e;if(!e.size)return;if(r=Ln(e.V()),e.K)for(e=0;e<r.length;e++){const i=r[e];let a=i[1];a=a==null||typeof a!="object"?void 0:a!=null&&a[Pi]===Di?Sc(a):Array.isArray(a)?kc(a,0|a[te],!!(32&t)):void 0,i[1]=a}return r}return e instanceof lr?e:void 0}function kc(e,t,r){return 2&t||(!r||4096&t||16&t?e=Yi(e,t,!1,r&&!(16&t)):(Dn(e,34),4&t&&Object.freeze(e))),e}function Ou(e,t,r){return e=new e.constructor(t),r&&(e.h=pi),e.m=pi,e}function Sc(e){const t=e.v,r=0|t[te];return It(e,r)?e:Ru(e,t,r)?Ou(e,t):Yi(t,r)}function Yi(e,t,r,i){return i??(i=!!(34&t)),e=ja(e,t,Fb,i),i=32,r&&(i|=2),et(e,t=16769217&t|i),e}function zu(e){const t=e.v,r=0|t[te];return It(e,r)?Ru(e,t,r)?Ou(e,t,!0):new e.constructor(Yi(t,r,!1)):e}function Qi(e){if(e.h!==pi)return!1;var t=e.v;return Dn(t=Yi(t,0|t[te]),2048),e.v=t,e.h=void 0,e.m=void 0,!0}function Ji(e){if(!Qi(e)&&It(e,0|e.v[te]))throw Error()}function yi(e,t){t===void 0&&(t=0|e[te]),32&t&&!(4096&t)&&et(e,4096|t)}function Ru(e,t,r){return!!(2&r)||!(!(32&r)||4096&r)&&(et(t,2|r),e.h=pi,!0)}const _1=Et(0),Br={};function Le(e,t,r,i,a){if((t=kr(e.v,t,r,a))!==null||i&&e.m!==pi)return t}function kr(e,t,r,i){if(t===-1)return null;const a=t+(r?0:-1),n=e.length-1;let s,o;if(!(n<1+(r?0:-1))){if(a>=n)if(s=e[n],s!=null&&typeof s=="object"&&s.constructor===Object)r=s[t],o=!0;else{if(a!==n)return;r=s}else r=e[a];if(i&&r!=null){if((i=i(r))==null)return i;if(!Object.is(i,r))return o?s[t]=i:e[a]=i,i}return r}}function Ae(e,t,r,i){Ji(e),Ye(e=e.v,0|e[te],t,r,i)}function Ye(e,t,r,i,a){const n=r+(a?0:-1);var s=e.length-1;if(s>=1+(a?0:-1)&&n>=s){const o=e[s];if(o!=null&&typeof o=="object"&&o.constructor===Object)return o[r]=i,t}return n<=s?(e[n]=i,t):(i!==void 0&&(r>=(s=(t??(t=0|e[te]))>>14&1023||536870912)?i!=null&&(e[s+(a?0:-1)]={[r]:i}):e[n]=i),t)}function ni(){return gb===void 0?2:4}function ai(e,t,r,i,a){let n=e.v,s=0|n[te];i=It(e,s)?1:i,a=!!a||i===3,i===2&&Qi(e)&&(n=e.v,s=0|n[te]);let o=(e=Bu(n,t))===_i?7:0|e[te],l=Mu(o,s);var d=!(4&l);if(d){4&l&&(e=Kt(e),o=0,l=ui(l,s),s=Ye(n,s,t,e));let p=0,h=0;for(;p<e.length;p++){const f=r(e[p]);f!=null&&(e[h++]=f)}h<p&&(e.length=h),r=-513&(4|l),l=r&=-1025,l&=-4097}return l!==o&&(et(e,l),2&l&&Object.freeze(e)),y1(e,l,n,s,t,i,d,a)}function y1(e,t,r,i,a,n,s,o){let l=t;return n===1||n===4&&(2&t||!(16&t)&&32&i)?oi(t)||((t|=!e.length||s&&!(4096&t)||32&i&&!(4096&t||16&t)?2:256)!==l&&et(e,t),Object.freeze(e)):(n===2&&oi(t)&&(e=Kt(e),l=0,t=ui(t,i),i=Ye(r,i,a,e)),oi(t)||(o||(t|=16),t!==l&&et(e,t))),2&t||!(4096&t||16&t)||yi(r,i),e}function Bu(e,t,r){return e=kr(e,t,r),Array.isArray(e)?e:_i}function Mu(e,t){return 2&t&&(e|=2),1|e}function oi(e){return!!(2&e)&&!!(4&e)||!!(256&e)}function b1(e){return Su(e,!0)}function w1(e){e=Kt(e);for(let t=0;t<e.length;t++){const r=e[t]=Kt(e[t]);Array.isArray(r[1])&&(r[1]=Ln(r[1]))}return zn(e)}function Lr(e,t,r,i){Ji(e),Ye(e=e.v,0|e[te],t,(i==="0"?Number(r)===0:r===i)?void 0:r)}function en(e,t,r){if(2&t)throw Error();const i=Xi(t);let a=Bu(e,r,i),n=a===_i?7:0|a[te],s=Mu(n,t);return(2&s||oi(s)||16&s)&&(s===n||oi(s)||et(a,s),a=Kt(a),n=0,s=ui(s,t),Ye(e,t,r,a,i)),s&=-13,s!==n&&et(a,s),a}function Ms(e,t){var r=c2;return Pu(Nu(e=e.v),e,void 0,r)===t?t:-1}function Nu(e){if(Ki)return e[dn]??(e[dn]=new Map);if(dn in e)return e[dn];const t=new Map;return Object.defineProperty(e,dn,{value:t}),t}function $1(e,t,r,i,a){const n=Nu(e),s=Pu(n,e,t,r,a);return s!==i&&(s&&(t=Ye(e,t,s,void 0,a)),n.set(r,i)),t}function Pu(e,t,r,i,a){let n=e.get(i);if(n!=null)return n;n=0;for(let s=0;s<i.length;s++){const o=i[s];kr(t,o,a)!=null&&(n!==0&&(r=Ye(t,r,n,void 0,a)),n=o)}return e.set(i,n),n}function Du(e,t,r){let i=0|e[te];const a=Xi(i),n=kr(e,r,a);let s;if(n!=null&&n[Pi]===Di){if(!It(n))return Qi(n),n.v;s=n.v}else Array.isArray(n)&&(s=n);if(s){const o=0|s[te];2&o&&(s=Yi(s,o))}return s=si(s,t),s!==n&&Ye(e,i,r,s,a),s}function v1(e,t,r,i,a){let n=!1;if((i=kr(e,i,a,s=>{const o=Cu(s,r,!1,t);return n=o!==s&&o!=null,o}))!=null)return n&&!It(i)&&yi(e,t),i}function $e(e,t,r,i){let a=e.v,n=0|a[te];if((t=v1(a,n,t,r,i))==null)return t;if(n=0|a[te],!It(e,n)){const s=zu(t);s!==t&&(Qi(e)&&(a=e.v,n=0|a[te]),n=Ye(a,n,r,t=s,i),yi(a,n))}return t}function x1(e,t,r,i,a,n,s,o){var l=It(e,r);n=l?1:n,s=!!s||n===3,l=o&&!l,(n===2||l)&&Qi(e)&&(r=0|(t=e.v)[te]);var d=(e=Bu(t,a))===_i?7:0|e[te],p=Mu(d,r);if(o=!(4&p)){var h=e,f=r;const g=!!(2&p);g&&(f|=2);let _=!g,b=!0,x=0,$=0;for(;x<h.length;x++){const w=Cu(h[x],i,!1,f);if(w instanceof i){if(!g){const S=It(w);_&&(_=!S),b&&(b=S)}h[$++]=w}}$<x&&(h.length=$),p|=4,p=b?-4097&p:4096|p,p=_?8|p:-9&p}if(p!==d&&(et(e,p),2&p&&Object.freeze(e)),l&&!(8&p||!e.length&&(n===1||n===4&&(2&p||!(16&p)&&32&r)))){for(oi(p)&&(e=Kt(e),p=ui(p,r),r=Ye(t,r,a,e)),i=e,l=p,d=0;d<i.length;d++)(h=i[d])!==(p=zu(h))&&(i[d]=p);l|=8,et(e,p=l=i.length?4096|l:-4097&l)}return y1(e,p,t,r,a,n,o,s)}function Sr(e,t,r){const i=e.v;return x1(e,i,0|i[te],t,r,ni(),!1,!0)}function k1(e){return e==null&&(e=void 0),e}function oe(e,t,r,i,a){return Ae(e,r,i=k1(i),a),i&&!It(i)&&yi(e.v),e}function In(e,t,r,i){e:{var a=i=k1(i);Ji(e);const n=e.v;let s=0|n[te];if(a==null){const o=Nu(n);if(Pu(o,n,s,r)!==t)break e;o.set(r,0)}else s=$1(n,s,r,t);Ye(n,s,t,a)}i&&!It(i)&&yi(e.v)}function ui(e,t){return-273&(2&t?2|e:-3&e)}function Lu(e,t,r,i){var a=i;Ji(e),e=x1(e,i=e.v,0|i[te],r,t,2,!0),a=a??new r,e.push(a),t=r=e===_i?7:0|e[te],(a=It(a))?(r&=-9,e.length===1&&(r&=-4097)):r|=4096,r!==t&&et(e,r),a||yi(i)}function Dt(e,t,r){return Zi(Le(e,t,void 0,r))}function He(e,t){return Le(e,t,void 0,void 0,ur)??0}function Er(e,t,r){if(r!=null){if(typeof r!="number"||!qa(r))throw Go("int32");r|=0}Ae(e,t,r)}function ae(e,t,r){Ae(e,t,xn(r))}function At(e,t,r){Lr(e,t,Vn(r),"")}function Ia(e,t,r){{Ji(e);const s=e.v;let o=0|s[te];if(r==null)Ye(s,o,t);else{var i=e=r===_i?7:0|r[te],a=oi(e),n=a||Object.isFrozen(r);for(a||(e=0),n||(r=Kt(r),i=0,e=ui(e,o),n=!1),e|=5,e|=(4&e?512&e?512:1024&e?1024:0:void 0)??1024,a=0;a<r.length;a++){const l=r[a],d=f1(l);Object.is(l,d)||(n&&(r=Kt(r),i=0,e=ui(e,o),n=!1),r[a]=d)}e!==i&&(n&&(r=Kt(r),e=ui(e,o)),et(r,e)),Ye(s,o,t,r)}}}function Ka(e,t,r){Ji(e),ai(e,t,at,2,!0).push(f1(r))}var Si=class{constructor(t,r,i){if(this.buffer=t,i&&!r)throw Error();this.g=r}};function Uu(e,t){if(typeof e=="string")return new Si(Jm(e),t);if(Array.isArray(e))return new Si(new Uint8Array(e),t);if(e.constructor===Uint8Array)return new Si(e,!1);if(e.constructor===ArrayBuffer)return e=new Uint8Array(e),new Si(e,!1);if(e.constructor===lr)return t=ku(e)||new Uint8Array(0),new Si(t,!0,e);if(e instanceof Uint8Array)return e=e.constructor===Uint8Array?e:new Uint8Array(e.buffer,e.byteOffset,e.byteLength),new Si(e,!1);throw Error()}function Fu(e,t){let r,i=0,a=0,n=0;const s=e.h;let o=e.g;do r=s[o++],i|=(127&r)<<n,n+=7;while(n<32&&128&r);if(n>32)for(a|=(127&r)>>4,n=3;n<32&&128&r;n+=7)r=s[o++],a|=(127&r)<<n;if(li(e,o),!(128&r))return t(i>>>0,a>>>0);throw Error()}function Vu(e){let t=0,r=e.g;const i=r+10,a=e.h;for(;r<i;){const n=a[r++];if(t|=n,(128&n)==0)return li(e,r),!!(127&t)}throw Error()}function Vr(e){const t=e.h;let r=e.g,i=t[r++],a=127&i;if(128&i&&(i=t[r++],a|=(127&i)<<7,128&i&&(i=t[r++],a|=(127&i)<<14,128&i&&(i=t[r++],a|=(127&i)<<21,128&i&&(i=t[r++],a|=i<<28,128&i&&128&t[r++]&&128&t[r++]&&128&t[r++]&&128&t[r++]&&128&t[r++])))))throw Error();return li(e,r),a}function dr(e){return Vr(e)>>>0}function Aa(e){var t=e.h;const r=e.g;var i=t[r],a=t[r+1];const n=t[r+2];return t=t[r+3],li(e,e.g+4),e=2*((a=(i<<0|a<<8|n<<16|t<<24)>>>0)>>31)+1,i=a>>>23&255,a&=8388607,i==255?a?NaN:e*(1/0):i==0?1401298464324817e-60*e*a:e*Math.pow(2,i-150)*(a+8388608)}function Vb(e){return Vr(e)}function li(e,t){if(e.g=t,t>e.l)throw Error()}function S1(e,t){if(t<0)throw Error();const r=e.g;if((t=r+t)>e.l)throw Error();return e.g=t,r}function E1(e,t){if(t==0)return ci();var r=S1(e,t);return e.Y&&e.j?r=e.h.subarray(r,r+t):(e=e.h,r=r===(t=r+t)?new Uint8Array(0):xb?e.slice(r,t):new Uint8Array(e.subarray(r,t))),r.length==0?ci():new lr(r,Mi)}var Ec=[];function T1(e,t,r,i){if(Ca.length){const a=Ca.pop();return a.o(i),a.g.init(e,t,r,i),a}return new Wb(e,t,r,i)}function I1(e){e.g.clear(),e.l=-1,e.h=-1,Ca.length<100&&Ca.push(e)}function A1(e){var t=e.g;if(t.g==t.l)return!1;e.m=e.g.g;var r=dr(e.g);if(t=r>>>3,!((r&=7)>=0&&r<=5)||t<1)throw Error();return e.l=t,e.h=r,!0}function va(e){switch(e.h){case 0:e.h!=0?va(e):Vu(e.g);break;case 1:li(e=e.g,e.g+8);break;case 2:if(e.h!=2)va(e);else{var t=dr(e.g);li(e=e.g,e.g+t)}break;case 5:li(e=e.g,e.g+4);break;case 3:for(t=e.l;;){if(!A1(e))throw Error();if(e.h==4){if(e.l!=t)throw Error();break}va(e)}break;default:throw Error()}}function Wn(e,t,r){const i=e.g.l;var a=dr(e.g);let n=(a=e.g.g+a)-i;if(n<=0&&(e.g.l=a,r(t,e,void 0,void 0,void 0),n=a-e.g.g),n)throw Error();return e.g.g=a,e.g.l=i,t}function Wu(e){var t=dr(e.g),r=S1(e=e.g,t);if(e=e.h,rb){var i,a=e;(i=zs)||(i=zs=new TextDecoder("utf-8",{fatal:!0})),t=r+t,a=r===0&&t===a.length?a:a.subarray(r,t);try{var n=i.decode(a)}catch(o){if(ia===void 0){try{i.decode(new Uint8Array([128]))}catch{}try{i.decode(new Uint8Array([97])),ia=!0}catch{ia=!1}}throw!ia&&(zs=void 0),o}}else{t=(n=r)+t,r=[];let o,l=null;for(;n<t;){var s=e[n++];s<128?r.push(s):s<224?n>=t?Zr():(o=e[n++],s<194||(192&o)!=128?(n--,Zr()):r.push((31&s)<<6|63&o)):s<240?n>=t-1?Zr():(o=e[n++],(192&o)!=128||s===224&&o<160||s===237&&o>=160||(192&(i=e[n++]))!=128?(n--,Zr()):r.push((15&s)<<12|(63&o)<<6|63&i)):s<=244?n>=t-2?Zr():(o=e[n++],(192&o)!=128||o-144+(s<<28)>>30||(192&(i=e[n++]))!=128||(192&(a=e[n++]))!=128?(n--,Zr()):(s=(7&s)<<18|(63&o)<<12|(63&i)<<6|63&a,s-=65536,r.push(55296+(s>>10&1023),56320+(1023&s)))):Zr(),r.length>=8192&&(l=lc(l,r),r.length=0)}n=lc(l,r)}return n}function C1(e){const t=dr(e.g);return E1(e.g,t)}function Xa(e,t,r){var i=dr(e.g);for(i=e.g.g+i;e.g.g<i;)r.push(t(e.g))}var Wb=class{constructor(t,r,i,a){if(Ec.length){const n=Ec.pop();n.init(t,r,i,a),t=n}else t=new class{constructor(n,s,o,l){this.h=null,this.j=!1,this.g=this.l=this.m=0,this.init(n,s,o,l)}init(n,s,o,{Y:l=!1,ea:d=!1}={}){this.Y=l,this.ea=d,n&&(n=Uu(n,this.ea),this.h=n.buffer,this.j=n.g,this.m=s||0,this.l=o!==void 0?this.m+o:this.h.length,this.g=this.m)}clear(){this.h=null,this.j=!1,this.g=this.l=this.m=0,this.Y=!1}}(t,r,i,a);this.g=t,this.m=this.g.g,this.h=this.l=-1,this.o(a)}o({ha:t=!1}={}){this.ha=t}},Ca=[];function Tc(e){return e?/^\d+$/.test(e)?(Ga(e),new Ko(De,je)):null:Gb||(Gb=new Ko(0,0))}var Ko=class{constructor(t,r){this.h=t>>>0,this.g=r>>>0}};let Gb;function Ic(e){return e?/^-?\d+$/.test(e)?(Ga(e),new Xo(De,je)):null:qb||(qb=new Xo(0,0))}var Xo=class{constructor(e,t){this.h=e>>>0,this.g=t>>>0}};let qb;function zi(e,t,r){for(;r>0||t>127;)e.g.push(127&t|128),t=(t>>>7|r<<25)>>>0,r>>>=7;e.g.push(t)}function tn(e,t){for(;t>127;)e.g.push(127&t|128),t>>>=7;e.g.push(t)}function Za(e,t){if(t>=0)tn(e,t);else{for(let r=0;r<9;r++)e.g.push(127&t|128),t>>=7;e.g.push(1)}}function Gu(e){var t=De;e.g.push(t>>>0&255),e.g.push(t>>>8&255),e.g.push(t>>>16&255),e.g.push(t>>>24&255)}function Fi(e,t){t.length!==0&&(e.l.push(t),e.h+=t.length)}function Lt(e,t,r){tn(e.g,8*t+r)}function qu(e,t){return Lt(e,t,2),t=e.g.end(),Fi(e,t),t.push(e.h),t}function Hu(e,t){var r=t.pop();for(r=e.h+e.g.length()-r;r>127;)t.push(127&r|128),r>>>=7,e.h++;t.push(r),e.h++}function Ya(e,t,r){Lt(e,t,2),tn(e.g,r.length),Fi(e,e.g.end()),Fi(e,r)}function Oa(e,t,r,i){r!=null&&(t=qu(e,t),i(r,e),Hu(e,t))}function hr(){const e=class{constructor(){throw Error()}};return Object.setPrototypeOf(e,e.prototype),e}var ju=hr(),O1=hr(),Ku=hr(),Xu=hr(),Zu=hr(),z1=hr(),Hb=hr(),Qa=hr(),R1=hr(),B1=hr();function fr(e,t,r){var i=e.v;St&&St in i&&(i=i[St])&&delete i[t.g],t.h?t.j(e,t.h,t.g,r,t.l):t.j(e,t.g,r,t.l)}var re=class{constructor(t,r){this.v=g1(t,r,void 0,2048)}toJSON(){return m1(this)}j(){var n;var t=Tw,r=this.v,i=t.g,a=St;if(Ki&&a&&((n=r[a])==null?void 0:n[i])!=null&&Ni(hb,3),r=t.g,mc&&St&&mc===void 0&&(a=(i=this.v)[St])&&(a=a.da))try{a(i,r,Nb)}catch(s){Xm(s)}return t.h?t.m(this,t.h,t.g,t.l):t.m(this,t.g,t.defaultValue,t.l)}clone(){const t=this.v,r=0|t[te];return Ru(this,t,r)?Ou(this,t,!0):new this.constructor(Yi(t,r,!1))}};re.prototype[Pi]=Di,re.prototype.toString=function(){return this.v.toString()};var rn=class{constructor(t,r,i){this.g=t,this.h=r,t=ju,this.l=!!t&&i===t||!1}};function Ja(e,t){return new rn(e,t,ju)}function M1(e,t,r,i,a){Oa(e,r,L1(t,i),a)}const jb=Ja(function(e,t,r,i,a){return e.h===2&&(Wn(e,Du(t,i,r),a),!0)},M1),Kb=Ja(function(e,t,r,i,a){return e.h===2&&(Wn(e,Du(t,i,r),a),!0)},M1);var es=Symbol(),ts=Symbol(),Zo=Symbol(),Ac=Symbol(),Cc=Symbol();let N1,P1;function bi(e,t,r,i){var a=i[e];if(a)return a;(a={}).qa=i,a.T=function(h){switch(typeof h){case"boolean":return Lb||(Lb=[0,void 0,!0]);case"number":return h>0?void 0:h===0?Ub||(Ub=[0,void 0]):[-h,void 0];case"string":return[0,h];case"object":return h}}(i[0]);var n=i[1];let s=1;n&&n.constructor===Object&&(a.ba=n,typeof(n=i[++s])=="function"&&(a.ma=!0,N1??(N1=n),P1??(P1=i[s+1]),n=i[s+=2]));const o={};for(;n&&Array.isArray(n)&&n.length&&typeof n[0]=="number"&&n[0]>0;){for(var l=0;l<n.length;l++)o[n[l]]=n;n=i[++s]}for(l=1;n!==void 0;){let h;typeof n=="number"&&(l+=n,n=i[++s]);var d=void 0;if(n instanceof rn?h=n:(h=jb,s--),h==null?void 0:h.l){n=i[++s],d=i;var p=s;typeof n=="function"&&(n=n(),d[p]=n),d=n}for(p=l+1,typeof(n=i[++s])=="number"&&n<0&&(p-=n,n=i[++s]);l<p;l++){const f=o[l];d?r(a,l,h,d,f):t(a,l,h,f)}}return i[e]=a}function D1(e){return Array.isArray(e)?e[0]instanceof rn?e:[Kb,e]:[e,void 0]}function L1(e,t){return e instanceof re?e.v:Array.isArray(e)?si(e,t):void 0}function Yu(e,t,r,i){const a=r.g;e[t]=i?(n,s,o)=>a(n,s,o,i):a}function Qu(e,t,r,i,a){const n=r.g;let s,o;e[t]=(l,d,p)=>n(l,d,p,o||(o=bi(ts,Yu,Qu,i).T),s||(s=Ju(i)),a)}function Ju(e){let t=e[Zo];if(t!=null)return t;const r=bi(ts,Yu,Qu,e);return t=r.ma?(i,a)=>N1(i,a,r):(i,a)=>{for(;A1(a)&&a.h!=4;){var n=a.l,s=r[n];if(s==null){var o=r.ba;o&&(o=o[n])&&(o=Zb(o))!=null&&(s=r[n]=o)}if(s==null||!s(a,i,n)){if(s=(o=a).m,va(o),o.ha)var l=void 0;else l=o.g.g-s,o.g.g=s,l=E1(o.g,l);s=void 0,o=i,l&&((s=o[St]??(o[St]=new jo))[n]??(s[n]=[])).push(l)}}return(i=Ha(i))&&(i.da=r.qa[Cc]),!0},e[Zo]=t,e[Cc]=Xb.bind(e),t}function Xb(e,t,r,i){var a=this[ts];const n=this[Zo],s=si(void 0,a.T),o=Ha(e);if(o){var l=!1,d=a.ba;if(d){if(a=(p,h,f)=>{if(f.length!==0)if(d[h])for(const g of f){p=T1(g);try{l=!0,n(s,p)}finally{I1(p)}}else i==null||i(e,h,f)},t==null)Ta(o,a);else if(o!=null){const p=o[t];p&&a(o,t,p)}if(l){let p=0|e[te];if(2&p&&2048&p&&!(r!=null&&r.Ka))throw Error();const h=Xi(p),f=(g,_)=>{if(kr(e,g,h)!=null){if((r==null?void 0:r.Qa)===1)return;throw Error()}_!=null&&(p=Ye(e,p,g,_,h)),delete o[g]};t==null?n1(s,0|s[te],(g,_)=>{f(g,_)}):f(t,kr(s,t,h))}}}}function Zb(e){const t=(e=D1(e))[0].g;if(e=e[1]){const r=Ju(e),i=bi(ts,Yu,Qu,e).T;return(a,n,s)=>t(a,n,s,i,r)}return t}function rs(e,t,r){e[t]=r.h}function is(e,t,r,i){let a,n;const s=r.h;e[t]=(o,l,d)=>s(o,l,d,n||(n=bi(es,rs,is,i).T),a||(a=U1(i)))}function U1(e){let t=e[Ac];if(!t){const r=bi(es,rs,is,e);t=(i,a)=>F1(i,a,r),e[Ac]=t}return t}function F1(e,t,r){n1(e,0|e[te],(i,a)=>{if(a!=null){var n=function(s,o){var l=s[o];if(l)return l;if((l=s.ba)&&(l=l[o])){var d=(l=D1(l))[0].h;if(l=l[1]){const p=U1(l),h=bi(es,rs,is,l).T;l=s.ma?P1(h,p):(f,g,_)=>d(f,g,_,h,p)}else l=d;return s[o]=l}}(r,i);n?n(t,a,i):i<500||Ni(qo,3)}}),(e=Ha(e))&&Ta(e,(i,a,n)=>{for(Fi(t,t.g.end()),i=0;i<n.length;i++)Fi(t,ku(n[i])||new Uint8Array(0))})}const Yb=Et(0);function nn(e,t){if(Array.isArray(t)){var r=0|t[te];if(4&r)return t;for(var i=0,a=0;i<t.length;i++){const n=e(t[i]);n!=null&&(t[a++]=n)}return a<i&&(t.length=a),(e=-1537&(5|r))!==r&&et(t,e),2&e&&Object.freeze(t),t}}function lt(e,t,r){return new rn(e,t,r)}function an(e,t,r){return new rn(e,t,r)}function dt(e,t,r){Ye(e,0|e[te],t,r,Xi(0|e[te]))}var Qb=Ja(function(e,t,r,i,a){if(e.h!==2)return!1;if(e=Kt(e=Wn(e,si([void 0,void 0],i),a)),a=Xi(i=0|t[te]),2&i)throw Error();let n=kr(t,r,a);if(n instanceof xr)2&n.J?(n=n.V(),n.push(e),Ye(t,i,r,n,a)):n.Ma(e);else if(Array.isArray(n)){var s=0|n[te];8192&s||et(n,s|=8192),2&s&&(n=w1(n),Ye(t,i,r,n,a)),n.push(e)}else Ye(t,i,r,zn([e]),a);return!0},function(e,t,r,i,a){if(t instanceof xr)t.forEach((n,s)=>{Oa(e,r,si([s,n],i),a)});else if(Array.isArray(t)){for(let n=0;n<t.length;n++){const s=t[n];Array.isArray(s)&&Oa(e,r,si(s,i),a)}zn(t)}});function V1(e,t,r){(t=ur(t))!=null&&(Lt(e,r,5),e=e.g,Eu(t),Gu(e))}function W1(e,t,r){if(t=function(i){if(i==null)return i;const a=typeof i;if(a==="bigint")return String(Un(64,i));if(Fn(i)){if(a==="string")return c1(i);if(a==="number")return Au(i)}}(t),t!=null&&(typeof t=="string"&&Ic(t),t!=null))switch(Lt(e,r,0),typeof t){case"number":e=e.g,Li(t),zi(e,De,je);break;case"bigint":r=BigInt.asUintN(64,t),r=new Xo(Number(r&BigInt(4294967295)),Number(r>>BigInt(32))),zi(e.g,r.h,r.g);break;default:r=Ic(t),zi(e.g,r.h,r.g)}}function G1(e,t,r){(t=Zi(t))!=null&&t!=null&&(Lt(e,r,0),Za(e.g,t))}function q1(e,t,r){(t=u1(t))!=null&&(Lt(e,r,0),e.g.g.push(t?1:0))}function H1(e,t,r){(t=at(t))!=null&&Ya(e,r,Km(t))}function j1(e,t,r,i,a){Oa(e,r,L1(t,i),a)}function K1(e,t,r){(t=t==null||typeof t=="string"||t instanceof lr?t:void 0)!=null&&Ya(e,r,Uu(t,!0).buffer)}function X1(e,t,r){(t=l1(t))!=null&&t!=null&&(Lt(e,r,0),tn(e.g,t))}function Z1(e,t,r){return(e.h===5||e.h===2)&&(t=en(t,0|t[te],r),e.h==2?Xa(e,Aa,t):t.push(Aa(e.g)),!0)}var Ke=lt(function(e,t,r){return e.h===5&&(dt(t,r,Aa(e.g)),!0)},V1,Qa),Jb=an(Z1,function(e,t,r){if((t=nn(ur,t))!=null)for(let s=0;s<t.length;s++){var i=e,a=r,n=t[s];n!=null&&(Lt(i,a,5),i=i.g,Eu(n),Gu(i))}},Qa),el=an(Z1,function(e,t,r){if((t=nn(ur,t))!=null&&t.length){Lt(e,r,2),tn(e.g,4*t.length);for(let i=0;i<t.length;i++)r=e.g,Eu(t[i]),Gu(r)}},Qa),ew=lt(function(e,t,r){return e.h===5&&(dt(t,r,(e=Aa(e.g))===0?void 0:e),!0)},V1,Qa),Wr=lt(function(e,t,r){return e.h!==0?e=!1:(dt(t,r,Fu(e.g,o1)),e=!0),e},W1,z1),Ns=lt(function(e,t,r){return e.h!==0?t=!1:(dt(t,r,(e=Fu(e.g,o1))===Yb?void 0:e),t=!0),t},W1,z1),tw=lt(function(e,t,r){return e.h!==0?e=!1:(dt(t,r,Fu(e.g,Sb)),e=!0),e},function(e,t,r){if(t=function(i){if(i==null)return i;var a=typeof i;if(a==="bigint")return String(Eb(64,i));if(Fn(i)){if(a==="string")return a=Ui(Number(i)),hi(a)&&a>=0?i=String(a):((a=i.indexOf("."))!==-1&&(i=i.substring(0,a)),(a=i[0]!=="-"&&((a=i.length)<20||a===20&&i<="18446744073709551615"))||(Ga(i),i=Rn(De,je))),i;if(a==="number")return(i=Ui(i))>=0&&hi(i)||(Li(i),i=s1(De,je)),i}}(t),t!=null&&(typeof t=="string"&&Tc(t),t!=null))switch(Lt(e,r,0),typeof t){case"number":e=e.g,Li(t),zi(e,De,je);break;case"bigint":r=BigInt.asUintN(64,t),r=new Ko(Number(r&BigInt(4294967295)),Number(r>>BigInt(32))),zi(e.g,r.h,r.g);break;default:r=Tc(t),zi(e.g,r.h,r.g)}},Hb),Ze=lt(function(e,t,r){return e.h===0&&(dt(t,r,Vr(e.g)),!0)},G1,Xu),Gn=an(function(e,t,r){return(e.h===0||e.h===2)&&(t=en(t,0|t[te],r),e.h==2?Xa(e,Vr,t):t.push(Vr(e.g)),!0)},function(e,t,r){if((t=nn(Zi,t))!=null&&t.length){r=qu(e,r);for(let i=0;i<t.length;i++)Za(e.g,t[i]);Hu(e,r)}},Xu),Ai=lt(function(e,t,r){return e.h===0&&(dt(t,r,(e=Vr(e.g))===0?void 0:e),!0)},G1,Xu),Ue=lt(function(e,t,r){return e.h===0&&(dt(t,r,Vu(e.g)),!0)},q1,O1),di=lt(function(e,t,r){return e.h===0&&(dt(t,r,(e=Vu(e.g))===!1?void 0:e),!0)},q1,O1),ot=an(function(e,t,r){return e.h===2&&(e=Wu(e),en(t,0|t[te],r).push(e),!0)},function(e,t,r){if((t=nn(at,t))!=null)for(let s=0;s<t.length;s++){var i=e,a=r,n=t[s];n!=null&&Ya(i,a,Km(n))}},Ku),Ur=lt(function(e,t,r){return e.h===2&&(dt(t,r,(e=Wu(e))===""?void 0:e),!0)},H1,Ku),Ce=lt(function(e,t,r){return e.h===2&&(dt(t,r,Wu(e)),!0)},H1,Ku),it=function(e,t,r=ju){return new rn(e,t,r)}(function(e,t,r,i,a){return e.h===2&&(i=si(void 0,i),en(t,0|t[te],r).push(i),Wn(e,i,a),!0)},function(e,t,r,i,a){if(Array.isArray(t)){for(let n=0;n<t.length;n++)j1(e,t[n],r,i,a);1&(e=0|t[te])||et(t,1|e)}}),Me=Ja(function(e,t,r,i,a,n){if(e.h!==2)return!1;let s=0|t[te];return $1(t,s,n,r,Xi(s)),Wn(e,t=Du(t,i,r),a),!0},j1),Y1=lt(function(e,t,r){return e.h===2&&(dt(t,r,C1(e)),!0)},K1,R1),rw=an(function(e,t,r){return(e.h===0||e.h===2)&&(t=en(t,0|t[te],r),e.h==2?Xa(e,dr,t):t.push(dr(e.g)),!0)},function(e,t,r){if((t=nn(l1,t))!=null)for(let s=0;s<t.length;s++){var i=e,a=r,n=t[s];n!=null&&(Lt(i,a,0),tn(i.g,n))}},Zu),iw=lt(function(e,t,r){return e.h===0&&(dt(t,r,(e=dr(e.g))===0?void 0:e),!0)},X1,Zu),ut=lt(function(e,t,r){return e.h===0&&(dt(t,r,Vr(e.g)),!0)},function(e,t,r){(t=Zi(t))!=null&&(t=parseInt(t,10),Lt(e,r,0),Za(e.g,t))},B1);class nw{constructor(t,r){var i=Ot;this.g=t,this.h=r,this.m=$e,this.j=oe,this.defaultValue=void 0,this.l=i.Oa!=null?a1:void 0}register(){Fa(this)}}function mr(e,t){return new nw(e,t)}function qr(e,t){return(r,i)=>{{const n={ea:!0};i&&Object.assign(n,i),r=T1(r,void 0,void 0,n);try{const s=new e,o=s.v;Ju(t)(o,r);var a=s}finally{I1(r)}}return a}}function ns(e){return function(){const t=new class{constructor(){this.l=[],this.h=0,this.g=new class{constructor(){this.g=[]}length(){return this.g.length}end(){const s=this.g;return this.g=[],s}}}};F1(this.v,t,bi(es,rs,is,e)),Fi(t,t.g.end());const r=new Uint8Array(t.h),i=t.l,a=i.length;let n=0;for(let s=0;s<a;s++){const o=i[s];r.set(o,n),n+=o.length}return t.l=[r],r}}var Oc=class extends re{constructor(e){super(e)}},zc=[0,Ur,lt(function(e,t,r){return e.h===2&&(dt(t,r,(e=C1(e))===ci()?void 0:e),!0)},function(e,t,r){if(t!=null){if(t instanceof re){const i=t.Ra;return void(i?(t=i(t),t!=null&&Ya(e,r,Uu(t,!0).buffer)):Ni(qo,3))}if(Array.isArray(t))return void Ni(qo,3)}K1(e,t,r)},R1)];let Ps,Rc=globalThis.trustedTypes;function Bc(e){var t;return Ps===void 0&&(Ps=function(){let r=null;if(!Rc)return r;try{const i=a=>a;r=Rc.createPolicy("goog#html",{createHTML:i,createScript:i,createScriptURL:i})}catch{}return r}()),e=(t=Ps)?t.createScriptURL(e):e,new class{constructor(r){this.g=r}toString(){return this.g+""}}(e)}function na(e,...t){if(t.length===0)return Bc(e[0]);let r=e[0];for(let i=0;i<t.length;i++)r+=encodeURIComponent(t[i])+e[i+1];return Bc(r)}var Q1=[0,Ze,ut,Ue,-1,Gn,ut,-1,Ue],aw=class extends re{constructor(e){super(e)}},J1=[0,Ue,Ce,Ue,ut,-1,an(function(e,t,r){return(e.h===0||e.h===2)&&(t=en(t,0|t[te],r),e.h==2?Xa(e,Vb,t):t.push(Vr(e.g)),!0)},function(e,t,r){if((t=nn(Zi,t))!=null&&t.length){r=qu(e,r);for(let i=0;i<t.length;i++)Za(e.g,t[i]);Hu(e,r)}},B1),Ce,-1,[0,Ue,-1],ut,Ue,-1],e2=[0,3,Ue,-1,2,[0,[2],Ze,Me,[0,lt(function(e,t,r){return e.h===0&&(dt(t,r,dr(e.g)),!0)},X1,Zu)]],[0,ut,Ue,ut,Ue,ut,Ue,Ce,-1],[0,[3,4],Ce,-1,Me,[0,Ze],Me,[0,ut]],[0]],t2=[0,Ce,-2],Mc=class extends re{constructor(e){super(e)}},r2=[0],i2=[0,Ze,Ue,1,Ue,-4],Ot=class extends re{constructor(t){super(t,2)}},Qe={};Qe[336783863]=[0,Ce,Ue,-1,Ze,[0,[1,2,3,4,5,6,7,8,9],Me,r2,Me,J1,Me,t2,Me,i2,Me,Q1,Me,[0,Ce,-2],Me,[0,Ce,ut],Me,e2,Me,[0,ut,-1,Ue]],[0,Ce],Ue,[0,[1,3],[2,4],Me,[0,Gn],-1,Me,[0,ot],-1,it,[0,Ce,-1]],Ce];var Nc=[0,Ns,-1,di,-3,Ns,Gn,Ur,Ai,Ns,-1,di,Ai,di,-2,Ur];function Pe(e,t){Ka(e,3,t)}function ye(e,t){Ka(e,4,t)}var yt=class extends re{constructor(t){super(t,500)}o(t){return oe(this,0,7,t)}},An=[-1,{}],Pc=[0,Ce,1,An],Dc=[0,Ce,ot,An];function Ut(e,t){Lu(e,1,yt,t)}function Fe(e,t){Ka(e,10,t)}function Se(e,t){Ka(e,15,t)}var zt=class extends re{constructor(t){super(t,500)}o(t){return oe(this,0,1001,t)}},n2=[-500,it,[-500,Ur,-1,ot,-3,[-2,Qe,Ue],it,zc,Ai,-1,Pc,Dc,it,[0,Ur,di],Ur,Nc,Ai,ot,987,ot],4,it,[-500,Ce,-1,[-1,{}],998,Ce],it,[-500,Ce,ot,-1,[-2,{},Ue],997,ot,-1],Ai,it,[-500,Ce,ot,An,998,ot],ot,Ai,Pc,Dc,it,[0,Ur,-1,An],ot,-2,Nc,Ur,-1,di,[0,di,iw],978,An,it,zc];zt.prototype.g=ns(n2);var sw=qr(zt,n2),ow=class extends re{constructor(t){super(t)}},a2=class extends re{constructor(t){super(t)}g(){return Sr(this,ow,1)}},s2=[0,it,[0,Ze,Ke,Ce,-1]],as=qr(a2,s2),uw=class extends re{constructor(t){super(t)}},lw=class extends re{constructor(t){super(t)}},Ds=class extends re{constructor(t){super(t)}l(){return $e(this,uw,2)}g(){return Sr(this,lw,5)}},o2=qr(class extends re{constructor(e){super(e)}},[0,ot,Gn,el,[0,ut,[0,Ze,-3],[0,Ke,-3],[0,Ze,-1,[0,it,[0,Ze,-2]]],it,[0,Ke,-1,Ce,Ke]],Ce,-1,Wr,it,[0,Ze,Ke],ot,Wr]),u2=class extends re{constructor(t){super(t)}},Ri=qr(class extends re{constructor(e){super(e)}},[0,it,[0,Ke,-4]]),l2=class extends re{constructor(t){super(t)}},qn=qr(class extends re{constructor(e){super(e)}},[0,it,[0,Ke,-4]]),dw=class extends re{constructor(t){super(t)}},cw=[0,Ze,-1,el,ut],d2=class extends re{constructor(t){super(t)}};d2.prototype.g=ns([0,Ke,-4,Wr]);var pw=class extends re{constructor(t){super(t)}},hw=qr(class extends re{constructor(e){super(e)}},[0,it,[0,1,Ze,Ce,s2],Wr]),Lc=class extends re{constructor(t){super(t)}},fw=class extends re{constructor(t){super(t)}na(){const t=Le(this,1,void 0,void 0,b1);return t??ci()}},mw=class extends re{constructor(t){super(t)}},c2=[1,2],gw=qr(class extends re{constructor(e){super(e)}},[0,it,[0,c2,Me,[0,el],Me,[0,Y1],Ze,Ce],Wr]),tl=class extends re{constructor(t){super(t)}},p2=[0,Ce,Ze,Ke,ot,-1],Uc=class extends re{constructor(t){super(t)}},_w=[0,Ue,-1],Fc=class extends re{constructor(t){super(t)}},xa=[1,2,3,4,5,6],za=class extends re{constructor(t){super(t)}g(){return Le(this,1,void 0,void 0,b1)!=null}l(){return at(Le(this,2))!=null}},Ge=class extends re{constructor(t){super(t)}g(){return u1(Le(this,2))??!1}},h2=[0,Y1,Ce,[0,Ze,Wr,-1],[0,tw,Wr]],Xe=[0,h2,Ue,[0,xa,Me,i2,Me,J1,Me,Q1,Me,r2,Me,t2,Me,e2],ut],ss=class extends re{constructor(t){super(t)}},rl=[0,Xe,Ke,-1,Ze],yw=mr(502141897,ss);Qe[502141897]=rl;var bw=qr(class extends re{constructor(e){super(e)}},[0,[0,ut,-1,Jb,rw],cw]),f2=class extends re{constructor(t){super(t)}},m2=class extends re{constructor(t){super(t)}},Yo=[0,Xe,Ke,[0,Xe],Ue],ww=mr(508968150,m2);Qe[508968150]=[0,Xe,rl,Yo,Ke,[0,[0,h2]]],Qe[508968149]=Yo;var Ei=class extends re{constructor(t){super(t)}l(){return $e(this,tl,2)}g(){Ae(this,2)}},g2=[0,Xe,p2];Qe[478825465]=g2;var $w=class extends re{constructor(t){super(t)}},_2=class extends re{constructor(t){super(t)}},il=class extends re{constructor(t){super(t)}},nl=class extends re{constructor(t){super(t)}},y2=class extends re{constructor(t){super(t)}},Vc=[0,Xe,[0,Xe],g2,-1],b2=[0,Xe,Ke,Ze],al=[0,Xe,Ke],w2=[0,Xe,b2,al,Ke],vw=mr(479097054,y2);Qe[479097054]=[0,Xe,w2,Vc],Qe[463370452]=Vc,Qe[464864288]=b2;var xw=mr(462713202,nl);Qe[462713202]=w2,Qe[474472470]=al;var kw=class extends re{constructor(t){super(t)}},$2=class extends re{constructor(t){super(t)}},v2=class extends re{constructor(t){super(t)}},x2=class extends re{constructor(t){super(t)}},sl=[0,Xe,Ke,-1,Ze],Qo=[0,Xe,Ke,Ue];x2.prototype.g=ns([0,Xe,al,[0,Xe],rl,Yo,sl,Qo]);var k2=class extends re{constructor(t){super(t)}},Sw=mr(456383383,k2);Qe[456383383]=[0,Xe,p2];var S2=class extends re{constructor(t){super(t)}},Ew=mr(476348187,S2);Qe[476348187]=[0,Xe,_w];var E2=class extends re{constructor(t){super(t)}},Wc=class extends re{constructor(t){super(t)}},T2=[0,ut,-1],Tw=mr(458105876,class extends re{constructor(e){super(e)}g(){let e;var t=this.v;const r=0|t[te];return e=It(this,r),t=function(i,a,n,s){var o=Wc;!s&&Qi(i)&&(n=0|(a=i.v)[te]);var l=kr(a,2);if(i=!1,l==null){if(s)return xc();l=[]}else if(l.constructor===xr){if(!(2&l.J)||s)return l;l=l.V()}else Array.isArray(l)?i=!!(2&(0|l[te])):l=[];if(s){if(!l.length)return xc();i||(i=!0,Ln(l))}else i&&(i=!1,zn(l),l=w1(l));return!i&&32&n&&Dn(l,32),n=Ye(a,n,2,s=new xr(l,o,Ab,void 0)),i||yi(a,n),s}(this,t,r,e),!e&&Wc&&(t.ra=!0),t}});Qe[458105876]=[0,T2,Qb,[!0,Wr,[0,Ce,-1,ot]],[0,Gn,Ue,ut]];var ol=class extends re{constructor(e){super(e)}},I2=mr(458105758,ol);Qe[458105758]=[0,Xe,Ce,T2];var Ls=class extends re{constructor(t){super(t)}},Gc=[0,ew,-1,di],Iw=class extends re{constructor(e){super(e)}},A2=class extends re{constructor(t){super(t)}},Jo=[1,2];A2.prototype.g=ns([0,Jo,Me,Gc,Me,[0,it,Gc]]);var C2=class extends re{constructor(e){super(e)}},Aw=mr(443442058,C2);Qe[443442058]=[0,Xe,Ce,Ze,Ke,ot,-1,Ue,Ke],Qe[514774813]=sl;var O2=class extends re{constructor(e){super(e)}},Cw=mr(516587230,O2);function eu(e,t){return t=t?t.clone():new tl,e.displayNamesLocale!==void 0?Ae(t,1,Vn(e.displayNamesLocale)):e.displayNamesLocale===void 0&&Ae(t,1),e.maxResults!==void 0?Er(t,2,e.maxResults):"maxResults"in e&&Ae(t,2),e.scoreThreshold!==void 0?ae(t,3,e.scoreThreshold):"scoreThreshold"in e&&Ae(t,3),e.categoryAllowlist!==void 0?Ia(t,4,e.categoryAllowlist):"categoryAllowlist"in e&&Ae(t,4),e.categoryDenylist!==void 0?Ia(t,5,e.categoryDenylist):"categoryDenylist"in e&&Ae(t,5),t}function z2(e){const t=Number(e);return Number.isSafeInteger(t)?t:String(e)}function ul(e,t=-1,r=""){return{categories:e.map(i=>({index:Dt(i,1)??0??-1,score:He(i,2)??0,categoryName:at(Le(i,3))??""??"",displayName:at(Le(i,4))??""??""})),headIndex:t,headName:r}}function Ow(e){const t={classifications:Sr(e,pw,1).map(r=>{var i;return ul(((i=$e(r,a2,4))==null?void 0:i.g())??[],Dt(r,2)??0,at(Le(r,3))??"")})};return function(r){return r==null?r:typeof r=="bigint"?(Ho(r)?r=Number(r):(r=Un(64,r),r=Ho(r)?Number(r):String(r)),r):Fn(r)?typeof r=="number"?Au(r):c1(r):void 0}(Le(e,2,void 0,void 0,Ea))!=null&&(t.timestampMs=z2(Le(e,2,void 0,void 0,Ea)??_1)),t}function R2(e){var s,o;var t=ai(e,3,ur,ni()),r=ai(e,2,Zi,ni()),i=ai(e,1,at,ni()),a=ai(e,9,at,ni());const n={categories:[],keypoints:[]};for(let l=0;l<t.length;l++)n.categories.push({score:t[l],index:r[l]??-1,categoryName:i[l]??"",displayName:a[l]??""});if((t=(s=$e(e,Ds,4))==null?void 0:s.l())&&(n.boundingBox={originX:Dt(t,1,Br)??0,originY:Dt(t,2,Br)??0,width:Dt(t,3,Br)??0,height:Dt(t,4,Br)??0,angle:0}),(o=$e(e,Ds,4))==null?void 0:o.g().length)for(const l of $e(e,Ds,4).g())n.keypoints.push({x:Le(l,1,void 0,Br,ur)??0,y:Le(l,2,void 0,Br,ur)??0,score:Le(l,4,void 0,Br,ur)??0,label:at(Le(l,3,void 0,Br))??""});return n}function os(e){const t=[];for(const r of Sr(e,l2,1))t.push({x:He(r,1)??0,y:He(r,2)??0,z:He(r,3)??0,visibility:He(r,4)??0});return t}function Cn(e){const t=[];for(const r of Sr(e,u2,1))t.push({x:He(r,1)??0,y:He(r,2)??0,z:He(r,3)??0,visibility:He(r,4)??0});return t}function qc(e){return Array.from(e,t=>t>127?t-256:t)}function Hc(e,t){if(e.length!==t.length)throw Error(`Cannot compute cosine similarity between embeddings of different sizes (${e.length} vs. ${t.length}).`);let r=0,i=0,a=0;for(let n=0;n<e.length;n++)r+=e[n]*t[n],i+=e[n]*e[n],a+=t[n]*t[n];if(i<=0||a<=0)throw Error("Cannot compute cosine similarity on embedding with 0 norm.");return r/Math.sqrt(i*a)}let aa;Qe[516587230]=[0,Xe,sl,Qo,Ke],Qe[518928384]=Qo;const zw=new Uint8Array([0,97,115,109,1,0,0,0,1,5,1,96,0,1,123,3,2,1,0,10,10,1,8,0,65,0,253,15,253,98,11]);async function B2(e){if(e)return!0;if(aa===void 0)try{await WebAssembly.instantiate(zw),aa=!0}catch{aa=!1}return aa}async function sa(e,t,r){return{wasmLoaderPath:`${t}/${e}_${r=`wasm${r?"_module":""}${await B2(r)?"":"_nosimd"}_internal`}.js`,wasmBinaryPath:`${t}/${e}_${r}.wasm`}}var Ii=class{};function M2(){var e=navigator;return typeof OffscreenCanvas<"u"&&(!function(t=navigator){return(t=t.userAgent).includes("Safari")&&!t.includes("Chrome")}(e)||!!((e=e.userAgent.match(/Version\/([\d]+).*Safari/))&&e.length>=1&&Number(e[1])>=17))}async function jc(e){if(typeof importScripts!="function"){const t=document.createElement("script");return t.src=e.toString(),t.crossOrigin="anonymous",new Promise((r,i)=>{t.addEventListener("load",()=>{r()},!1),t.addEventListener("error",a=>{i(a)},!1),document.body.appendChild(t)})}try{importScripts(e.toString())}catch(t){if(!(t instanceof TypeError))throw t;{const r=self.import;r?await r(e.toString()):await import(e.toString())}}}function N2(e){return e.videoWidth!==void 0?[e.videoWidth,e.videoHeight]:e.naturalWidth!==void 0?[e.naturalWidth,e.naturalHeight]:e.displayWidth!==void 0?[e.displayWidth,e.displayHeight]:[e.width,e.height]}function ie(e,t,r){e.m||console.error("No wasm multistream support detected: ensure dependency inclusion of :gl_graph_runner_internal_multi_input target"),r(t=e.i.stringToNewUTF8(t)),e.i._free(t)}function Kc(e,t,r){if(!e.i.canvas)throw Error("No OpenGL canvas configured.");if(r?e.i._bindTextureToStream(r):e.i._bindTextureToCanvas(),!(r=e.i.canvas.getContext("webgl2")||e.i.canvas.getContext("webgl")))throw Error("Failed to obtain WebGL context from the provided canvas. `getContext()` should only be invoked with `webgl` or `webgl2`.");e.i.gpuOriginForWebTexturesIsBottomLeft&&r.pixelStorei(r.UNPACK_FLIP_Y_WEBGL,!0),r.texImage2D(r.TEXTURE_2D,0,r.RGBA,r.RGBA,r.UNSIGNED_BYTE,t),e.i.gpuOriginForWebTexturesIsBottomLeft&&r.pixelStorei(r.UNPACK_FLIP_Y_WEBGL,!1);const[i,a]=N2(t);return!e.l||i===e.i.canvas.width&&a===e.i.canvas.height||(e.i.canvas.width=i,e.i.canvas.height=a),[i,a]}function Xc(e,t,r){e.m||console.error("No wasm multistream support detected: ensure dependency inclusion of :gl_graph_runner_internal_multi_input target");const i=new Uint32Array(t.length);for(let a=0;a<t.length;a++)i[a]=e.i.stringToNewUTF8(t[a]);t=e.i._malloc(4*i.length),e.i.HEAPU32.set(i,t>>2),r(t);for(const a of i)e.i._free(a);e.i._free(t)}function ir(e,t,r){e.i.simpleListeners=e.i.simpleListeners||{},e.i.simpleListeners[t]=r}function Mr(e,t,r){let i=[];e.i.simpleListeners=e.i.simpleListeners||{},e.i.simpleListeners[t]=(a,n,s)=>{n?(r(i,s),i=[]):i.push(a)}}Ii.forVisionTasks=function(e,t=!1){return sa("vision",e??na``,t)},Ii.forTextTasks=function(e,t=!1){return sa("text",e??na``,t)},Ii.forGenAiTasks=function(e,t=!1){return sa("genai",e??na``,t)},Ii.forAudioTasks=function(e,t=!1){return sa("audio",e??na``,t)},Ii.isSimdSupported=function(e=!1){return B2(e)};async function Rw(e,t,r,i){return e=await(async(a,n,s,o,l)=>{if(n&&await jc(n),!self.ModuleFactory||s&&(await jc(s),!self.ModuleFactory))throw Error("ModuleFactory not set.");return self.Module&&l&&((n=self.Module).locateFile=l.locateFile,l.mainScriptUrlOrBlob&&(n.mainScriptUrlOrBlob=l.mainScriptUrlOrBlob)),l=await self.ModuleFactory(self.Module||l),self.ModuleFactory=self.Module=void 0,new a(l,o)})(e,r.wasmLoaderPath,r.assetLoaderPath,t,{locateFile:a=>a.endsWith(".wasm")?r.wasmBinaryPath.toString():r.assetBinaryPath&&a.endsWith(".data")?r.assetBinaryPath.toString():a}),await e.o(i),e}function Us(e,t){const r=$e(e.baseOptions,za,1)||new za;typeof t=="string"?(Ae(r,2,Vn(t)),Ae(r,1)):t instanceof Uint8Array&&(Ae(r,1,Su(t,!1)),Ae(r,2)),oe(e.baseOptions,0,1,r)}function Zc(e){try{const t=e.H.length;if(t===1)throw Error(e.H[0].message);if(t>1)throw Error("Encountered multiple errors: "+e.H.map(r=>r.message).join(", "))}finally{e.H=[]}}function Q(e,t){e.C=Math.max(e.C,t)}function us(e,t){e.B=new yt,At(e.B,2,"PassThroughCalculator"),Pe(e.B,"free_memory"),ye(e.B,"free_memory_unused_out"),Fe(t,"free_memory"),Ut(t,e.B)}function Vi(e,t){Pe(e.B,t),ye(e.B,t+"_unused_out")}function ls(e){e.g.addBoolToStream(!0,"free_memory",e.C)}var tu=class{constructor(t){this.g=t,this.H=[],this.C=0,this.g.setAutoRenderToScreen(!1)}l(t,r=!0){var i,a,n,s,o,l;if(r){const d=t.baseOptions||{};if((i=t.baseOptions)!=null&&i.modelAssetBuffer&&((a=t.baseOptions)!=null&&a.modelAssetPath))throw Error("Cannot set both baseOptions.modelAssetPath and baseOptions.modelAssetBuffer");if(!((n=$e(this.baseOptions,za,1))!=null&&n.g()||(s=$e(this.baseOptions,za,1))!=null&&s.l()||(o=t.baseOptions)!=null&&o.modelAssetBuffer||(l=t.baseOptions)!=null&&l.modelAssetPath))throw Error("Either baseOptions.modelAssetPath or baseOptions.modelAssetBuffer must be set");if(function(p,h){let f=$e(p.baseOptions,Fc,3);if(!f){var g=f=new Fc,_=new Mc;In(g,4,xa,_)}"delegate"in h&&(h.delegate==="GPU"?(h=f,g=new aw,In(h,2,xa,g)):(h=f,g=new Mc,In(h,4,xa,g))),oe(p.baseOptions,0,3,f)}(this,d),d.modelAssetPath)return fetch(d.modelAssetPath.toString()).then(p=>{if(p.ok)return p.arrayBuffer();throw Error(`Failed to fetch model: ${d.modelAssetPath} (${p.status})`)}).then(p=>{try{this.g.i.FS_unlink("/model.dat")}catch{}this.g.i.FS_createDataFile("/","model.dat",new Uint8Array(p),!0,!1,!1),Us(this,"/model.dat"),this.m(),this.L()});if(d.modelAssetBuffer instanceof Uint8Array)Us(this,d.modelAssetBuffer);else if(d.modelAssetBuffer)return async function(p){const h=[];for(var f=0;;){const{done:g,value:_}=await p.read();if(g)break;h.push(_),f+=_.length}if(h.length===0)return new Uint8Array(0);if(h.length===1)return h[0];p=new Uint8Array(f),f=0;for(const g of h)p.set(g,f),f+=g.length;return p}(d.modelAssetBuffer).then(p=>{Us(this,p),this.m(),this.L()})}return this.m(),this.L(),Promise.resolve()}L(){}ca(){let t;if(this.g.ca(r=>{t=sw(r)}),!t)throw Error("Failed to retrieve CalculatorGraphConfig");return t}setGraph(t,r){this.g.attachErrorListener((i,a)=>{this.H.push(Error(a))}),this.g.Ja(),this.g.setGraph(t,r),this.B=void 0,Zc(this)}finishProcessing(){this.g.finishProcessing(),Zc(this)}close(){this.B=void 0,this.g.closeGraph()}};function Fr(e,t){if(!e)throw Error(`Unable to obtain required WebGL resource: ${t}`);return e}tu.prototype.close=tu.prototype.close;let Bw=class{constructor(t,r,i,a){this.g=t,this.h=r,this.m=i,this.l=a}bind(){this.g.bindVertexArray(this.h)}close(){this.g.deleteVertexArray(this.h),this.g.deleteBuffer(this.m),this.g.deleteBuffer(this.l)}};function Yc(e,t,r){const i=e.g;if(r=Fr(i.createShader(r),"Failed to create WebGL shader"),i.shaderSource(r,t),i.compileShader(r),!i.getShaderParameter(r,i.COMPILE_STATUS))throw Error(`Could not compile WebGL shader: ${i.getShaderInfoLog(r)}`);return i.attachShader(e.h,r),r}function Qc(e,t){const r=e.g,i=Fr(r.createVertexArray(),"Failed to create vertex array");r.bindVertexArray(i);const a=Fr(r.createBuffer(),"Failed to create buffer");r.bindBuffer(r.ARRAY_BUFFER,a),r.enableVertexAttribArray(e.O),r.vertexAttribPointer(e.O,2,r.FLOAT,!1,0,0),r.bufferData(r.ARRAY_BUFFER,new Float32Array([-1,-1,-1,1,1,1,1,-1]),r.STATIC_DRAW);const n=Fr(r.createBuffer(),"Failed to create buffer");return r.bindBuffer(r.ARRAY_BUFFER,n),r.enableVertexAttribArray(e.L),r.vertexAttribPointer(e.L,2,r.FLOAT,!1,0,0),r.bufferData(r.ARRAY_BUFFER,new Float32Array(t?[0,1,0,0,1,0,1,1]:[0,0,0,1,1,1,1,0]),r.STATIC_DRAW),r.bindBuffer(r.ARRAY_BUFFER,null),r.bindVertexArray(null),new Bw(r,i,a,n)}function ll(e,t){if(e.g){if(t!==e.g)throw Error("Cannot change GL context once initialized")}else e.g=t}function Mw(e,t,r,i){return ll(e,t),e.h||(e.m(),e.D()),r?(e.u||(e.u=Qc(e,!0)),r=e.u):(e.A||(e.A=Qc(e,!1)),r=e.A),t.useProgram(e.h),r.bind(),e.l(),e=i(),r.g.bindVertexArray(null),e}function P2(e,t,r){return ll(e,t),e=Fr(t.createTexture(),"Failed to create texture"),t.bindTexture(t.TEXTURE_2D,e),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_WRAP_S,t.CLAMP_TO_EDGE),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_WRAP_T,t.CLAMP_TO_EDGE),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_MIN_FILTER,r??t.LINEAR),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_MAG_FILTER,r??t.LINEAR),t.bindTexture(t.TEXTURE_2D,null),e}function D2(e,t,r){ll(e,t),e.B||(e.B=Fr(t.createFramebuffer(),"Failed to create framebuffe.")),t.bindFramebuffer(t.FRAMEBUFFER,e.B),t.framebufferTexture2D(t.FRAMEBUFFER,t.COLOR_ATTACHMENT0,t.TEXTURE_2D,r,0)}function Nw(e){var t;(t=e.g)==null||t.bindFramebuffer(e.g.FRAMEBUFFER,null)}var L2=class{H(){return`
  precision mediump float;
  varying vec2 vTex;
  uniform sampler2D inputTexture;
  void main() {
    gl_FragColor = texture2D(inputTexture, vTex);
  }
 `}m(){const t=this.g;if(this.h=Fr(t.createProgram(),"Failed to create WebGL program"),this.X=Yc(this,`
  attribute vec2 aVertex;
  attribute vec2 aTex;
  varying vec2 vTex;
  void main(void) {
    gl_Position = vec4(aVertex, 0.0, 1.0);
    vTex = aTex;
  }`,t.VERTEX_SHADER),this.W=Yc(this,this.H(),t.FRAGMENT_SHADER),t.linkProgram(this.h),!t.getProgramParameter(this.h,t.LINK_STATUS))throw Error(`Error during program linking: ${t.getProgramInfoLog(this.h)}`);this.O=t.getAttribLocation(this.h,"aVertex"),this.L=t.getAttribLocation(this.h,"aTex")}D(){}l(){}close(){if(this.h){const t=this.g;t.deleteProgram(this.h),t.deleteShader(this.X),t.deleteShader(this.W)}this.B&&this.g.deleteFramebuffer(this.B),this.A&&this.A.close(),this.u&&this.u.close()}};function $r(e,t){switch(t){case 0:return e.g.find(r=>r instanceof Uint8Array);case 1:return e.g.find(r=>r instanceof Float32Array);case 2:return e.g.find(r=>typeof WebGLTexture<"u"&&r instanceof WebGLTexture);default:throw Error(`Type is not supported: ${t}`)}}function ru(e){var t=$r(e,1);if(!t){if(t=$r(e,0))t=new Float32Array(t).map(i=>i/255);else{t=new Float32Array(e.width*e.height);const i=Wi(e);var r=dl(e);if(D2(r,i,U2(e)),"iPad Simulator;iPhone Simulator;iPod Simulator;iPad;iPhone;iPod".split(";").includes(navigator.platform)||navigator.userAgent.includes("Mac")&&"document"in self&&"ontouchend"in self.document){r=new Float32Array(e.width*e.height*4),i.readPixels(0,0,e.width,e.height,i.RGBA,i.FLOAT,r);for(let a=0,n=0;a<t.length;++a,n+=4)t[a]=r[n]}else i.readPixels(0,0,e.width,e.height,i.RED,i.FLOAT,t)}e.g.push(t)}return t}function U2(e){let t=$r(e,2);if(!t){const r=Wi(e);t=V2(e);const i=ru(e),a=F2(e);r.texImage2D(r.TEXTURE_2D,0,a,e.width,e.height,0,r.RED,r.FLOAT,i),iu(e)}return t}function Wi(e){if(!e.canvas)throw Error("Conversion to different image formats require that a canvas is passed when initializing the image.");return e.h||(e.h=Fr(e.canvas.getContext("webgl2"),"You cannot use a canvas that is already bound to a different type of rendering context.")),e.h}function F2(e){if(e=Wi(e),!oa)if(e.getExtension("EXT_color_buffer_float")&&e.getExtension("OES_texture_float_linear")&&e.getExtension("EXT_float_blend"))oa=e.R32F;else{if(!e.getExtension("EXT_color_buffer_half_float"))throw Error("GPU does not fully support 4-channel float32 or float16 formats");oa=e.R16F}return oa}function dl(e){return e.l||(e.l=new L2),e.l}function V2(e){const t=Wi(e);t.viewport(0,0,e.width,e.height),t.activeTexture(t.TEXTURE0);let r=$r(e,2);return r||(r=P2(dl(e),t,e.m?t.LINEAR:t.NEAREST),e.g.push(r),e.j=!0),t.bindTexture(t.TEXTURE_2D,r),r}function iu(e){e.h.bindTexture(e.h.TEXTURE_2D,null)}var oa,tt=class{constructor(t,r,i,a,n,s,o){this.g=t,this.m=r,this.j=i,this.canvas=a,this.l=n,this.width=s,this.height=o,this.j&&--Jc===0&&console.error("You seem to be creating MPMask instances without invoking .close(). This leaks resources.")}Fa(){return!!$r(this,0)}ka(){return!!$r(this,1)}R(){return!!$r(this,2)}ja(){return(r=$r(t=this,0))||(r=ru(t),r=new Uint8Array(r.map(i=>Math.round(255*i))),t.g.push(r)),r;var t,r}ia(){return ru(this)}N(){return U2(this)}clone(){const t=[];for(const r of this.g){let i;if(r instanceof Uint8Array)i=new Uint8Array(r);else if(r instanceof Float32Array)i=new Float32Array(r);else{if(!(r instanceof WebGLTexture))throw Error(`Type is not supported: ${r}`);{const a=Wi(this),n=dl(this);a.activeTexture(a.TEXTURE1),i=P2(n,a,this.m?a.LINEAR:a.NEAREST),a.bindTexture(a.TEXTURE_2D,i);const s=F2(this);a.texImage2D(a.TEXTURE_2D,0,s,this.width,this.height,0,a.RED,a.FLOAT,null),a.bindTexture(a.TEXTURE_2D,null),D2(n,a,i),Mw(n,a,!1,()=>{V2(this),a.clearColor(0,0,0,0),a.clear(a.COLOR_BUFFER_BIT),a.drawArrays(a.TRIANGLE_FAN,0,4),iu(this)}),Nw(n),iu(this)}}t.push(i)}return new tt(t,this.m,this.R(),this.canvas,this.l,this.width,this.height)}close(){this.j&&Wi(this).deleteTexture($r(this,2)),Jc=-1}};tt.prototype.close=tt.prototype.close,tt.prototype.clone=tt.prototype.clone,tt.prototype.getAsWebGLTexture=tt.prototype.N,tt.prototype.getAsFloat32Array=tt.prototype.ia,tt.prototype.getAsUint8Array=tt.prototype.ja,tt.prototype.hasWebGLTexture=tt.prototype.R,tt.prototype.hasFloat32Array=tt.prototype.ka,tt.prototype.hasUint8Array=tt.prototype.Fa;var Jc=250;function Zt(...e){return e.map(([t,r])=>({start:t,end:r}))}const Pw=function(e){return class extends e{Ja(){this.i._registerModelResourcesGraphService()}}}((ep=class{constructor(e,t){this.l=!0,this.i=e,this.g=null,this.h=0,this.m=typeof this.i._addIntToInputStream=="function",t!==void 0?this.i.canvas=t:M2()?this.i.canvas=new OffscreenCanvas(1,1):(console.warn("OffscreenCanvas not supported and GraphRunner constructor glCanvas parameter is undefined. Creating backup canvas."),this.i.canvas=document.createElement("canvas"))}async initializeGraph(e){const t=await(await fetch(e)).arrayBuffer();e=!(e.endsWith(".pbtxt")||e.endsWith(".textproto")),this.setGraph(new Uint8Array(t),e)}setGraphFromString(e){this.setGraph(new TextEncoder().encode(e),!1)}setGraph(e,t){const r=e.length,i=this.i._malloc(r);this.i.HEAPU8.set(e,i),t?this.i._changeBinaryGraph(r,i):this.i._changeTextGraph(r,i),this.i._free(i)}configureAudio(e,t,r,i,a){this.i._configureAudio||console.warn('Attempting to use configureAudio without support for input audio. Is build dep ":gl_graph_runner_audio" missing?'),ie(this,i||"input_audio",n=>{ie(this,a=a||"audio_header",s=>{this.i._configureAudio(n,s,e,t??0,r)})})}setAutoResizeCanvas(e){this.l=e}setAutoRenderToScreen(e){this.i._setAutoRenderToScreen(e)}setGpuBufferVerticalFlip(e){this.i.gpuOriginForWebTexturesIsBottomLeft=e}ca(e){ir(this,"__graph_config__",t=>{e(t)}),ie(this,"__graph_config__",t=>{this.i._getGraphConfig(t,void 0)}),delete this.i.simpleListeners.__graph_config__}attachErrorListener(e){this.i.errorListener=e}attachEmptyPacketListener(e,t){this.i.emptyPacketListeners=this.i.emptyPacketListeners||{},this.i.emptyPacketListeners[e]=t}addAudioToStream(e,t,r){this.addAudioToStreamWithShape(e,0,0,t,r)}addAudioToStreamWithShape(e,t,r,i,a){const n=4*e.length;this.h!==n&&(this.g&&this.i._free(this.g),this.g=this.i._malloc(n),this.h=n),this.i.HEAPF32.set(e,this.g/4),ie(this,i,s=>{this.i._addAudioToInputStream(this.g,t,r,s,a)})}addGpuBufferToStream(e,t,r){ie(this,t,i=>{const[a,n]=Kc(this,e,i);this.i._addBoundTextureToStream(i,a,n,r)})}addBoolToStream(e,t,r){ie(this,t,i=>{this.i._addBoolToInputStream(e,i,r)})}addDoubleToStream(e,t,r){ie(this,t,i=>{this.i._addDoubleToInputStream(e,i,r)})}addFloatToStream(e,t,r){ie(this,t,i=>{this.i._addFloatToInputStream(e,i,r)})}addIntToStream(e,t,r){ie(this,t,i=>{this.i._addIntToInputStream(e,i,r)})}addUintToStream(e,t,r){ie(this,t,i=>{this.i._addUintToInputStream(e,i,r)})}addStringToStream(e,t,r){ie(this,t,i=>{ie(this,e,a=>{this.i._addStringToInputStream(a,i,r)})})}addStringRecordToStream(e,t,r){ie(this,t,i=>{Xc(this,Object.keys(e),a=>{Xc(this,Object.values(e),n=>{this.i._addFlatHashMapToInputStream(a,n,Object.keys(e).length,i,r)})})})}addProtoToStream(e,t,r,i){ie(this,r,a=>{ie(this,t,n=>{const s=this.i._malloc(e.length);this.i.HEAPU8.set(e,s),this.i._addProtoToInputStream(s,e.length,n,a,i),this.i._free(s)})})}addEmptyPacketToStream(e,t){ie(this,e,r=>{this.i._addEmptyPacketToInputStream(r,t)})}addBoolVectorToStream(e,t,r){ie(this,t,i=>{const a=this.i._allocateBoolVector(e.length);if(!a)throw Error("Unable to allocate new bool vector on heap.");for(const n of e)this.i._addBoolVectorEntry(a,n);this.i._addBoolVectorToInputStream(a,i,r)})}addDoubleVectorToStream(e,t,r){ie(this,t,i=>{const a=this.i._allocateDoubleVector(e.length);if(!a)throw Error("Unable to allocate new double vector on heap.");for(const n of e)this.i._addDoubleVectorEntry(a,n);this.i._addDoubleVectorToInputStream(a,i,r)})}addFloatVectorToStream(e,t,r){ie(this,t,i=>{const a=this.i._allocateFloatVector(e.length);if(!a)throw Error("Unable to allocate new float vector on heap.");for(const n of e)this.i._addFloatVectorEntry(a,n);this.i._addFloatVectorToInputStream(a,i,r)})}addIntVectorToStream(e,t,r){ie(this,t,i=>{const a=this.i._allocateIntVector(e.length);if(!a)throw Error("Unable to allocate new int vector on heap.");for(const n of e)this.i._addIntVectorEntry(a,n);this.i._addIntVectorToInputStream(a,i,r)})}addUintVectorToStream(e,t,r){ie(this,t,i=>{const a=this.i._allocateUintVector(e.length);if(!a)throw Error("Unable to allocate new unsigned int vector on heap.");for(const n of e)this.i._addUintVectorEntry(a,n);this.i._addUintVectorToInputStream(a,i,r)})}addStringVectorToStream(e,t,r){ie(this,t,i=>{const a=this.i._allocateStringVector(e.length);if(!a)throw Error("Unable to allocate new string vector on heap.");for(const n of e)ie(this,n,s=>{this.i._addStringVectorEntry(a,s)});this.i._addStringVectorToInputStream(a,i,r)})}addBoolToInputSidePacket(e,t){ie(this,t,r=>{this.i._addBoolToInputSidePacket(e,r)})}addDoubleToInputSidePacket(e,t){ie(this,t,r=>{this.i._addDoubleToInputSidePacket(e,r)})}addFloatToInputSidePacket(e,t){ie(this,t,r=>{this.i._addFloatToInputSidePacket(e,r)})}addIntToInputSidePacket(e,t){ie(this,t,r=>{this.i._addIntToInputSidePacket(e,r)})}addUintToInputSidePacket(e,t){ie(this,t,r=>{this.i._addUintToInputSidePacket(e,r)})}addStringToInputSidePacket(e,t){ie(this,t,r=>{ie(this,e,i=>{this.i._addStringToInputSidePacket(i,r)})})}addProtoToInputSidePacket(e,t,r){ie(this,r,i=>{ie(this,t,a=>{const n=this.i._malloc(e.length);this.i.HEAPU8.set(e,n),this.i._addProtoToInputSidePacket(n,e.length,a,i),this.i._free(n)})})}addBoolVectorToInputSidePacket(e,t){ie(this,t,r=>{const i=this.i._allocateBoolVector(e.length);if(!i)throw Error("Unable to allocate new bool vector on heap.");for(const a of e)this.i._addBoolVectorEntry(i,a);this.i._addBoolVectorToInputSidePacket(i,r)})}addDoubleVectorToInputSidePacket(e,t){ie(this,t,r=>{const i=this.i._allocateDoubleVector(e.length);if(!i)throw Error("Unable to allocate new double vector on heap.");for(const a of e)this.i._addDoubleVectorEntry(i,a);this.i._addDoubleVectorToInputSidePacket(i,r)})}addFloatVectorToInputSidePacket(e,t){ie(this,t,r=>{const i=this.i._allocateFloatVector(e.length);if(!i)throw Error("Unable to allocate new float vector on heap.");for(const a of e)this.i._addFloatVectorEntry(i,a);this.i._addFloatVectorToInputSidePacket(i,r)})}addIntVectorToInputSidePacket(e,t){ie(this,t,r=>{const i=this.i._allocateIntVector(e.length);if(!i)throw Error("Unable to allocate new int vector on heap.");for(const a of e)this.i._addIntVectorEntry(i,a);this.i._addIntVectorToInputSidePacket(i,r)})}addUintVectorToInputSidePacket(e,t){ie(this,t,r=>{const i=this.i._allocateUintVector(e.length);if(!i)throw Error("Unable to allocate new unsigned int vector on heap.");for(const a of e)this.i._addUintVectorEntry(i,a);this.i._addUintVectorToInputSidePacket(i,r)})}addStringVectorToInputSidePacket(e,t){ie(this,t,r=>{const i=this.i._allocateStringVector(e.length);if(!i)throw Error("Unable to allocate new string vector on heap.");for(const a of e)ie(this,a,n=>{this.i._addStringVectorEntry(i,n)});this.i._addStringVectorToInputSidePacket(i,r)})}attachBoolListener(e,t){ir(this,e,t),ie(this,e,r=>{this.i._attachBoolListener(r)})}attachBoolVectorListener(e,t){Mr(this,e,t),ie(this,e,r=>{this.i._attachBoolVectorListener(r)})}attachIntListener(e,t){ir(this,e,t),ie(this,e,r=>{this.i._attachIntListener(r)})}attachIntVectorListener(e,t){Mr(this,e,t),ie(this,e,r=>{this.i._attachIntVectorListener(r)})}attachUintListener(e,t){ir(this,e,t),ie(this,e,r=>{this.i._attachUintListener(r)})}attachUintVectorListener(e,t){Mr(this,e,t),ie(this,e,r=>{this.i._attachUintVectorListener(r)})}attachDoubleListener(e,t){ir(this,e,t),ie(this,e,r=>{this.i._attachDoubleListener(r)})}attachDoubleVectorListener(e,t){Mr(this,e,t),ie(this,e,r=>{this.i._attachDoubleVectorListener(r)})}attachFloatListener(e,t){ir(this,e,t),ie(this,e,r=>{this.i._attachFloatListener(r)})}attachFloatVectorListener(e,t){Mr(this,e,t),ie(this,e,r=>{this.i._attachFloatVectorListener(r)})}attachStringListener(e,t){ir(this,e,t),ie(this,e,r=>{this.i._attachStringListener(r)})}attachStringVectorListener(e,t){Mr(this,e,t),ie(this,e,r=>{this.i._attachStringVectorListener(r)})}attachProtoListener(e,t,r){ir(this,e,t),ie(this,e,i=>{this.i._attachProtoListener(i,r||!1)})}attachProtoVectorListener(e,t,r){Mr(this,e,t),ie(this,e,i=>{this.i._attachProtoVectorListener(i,r||!1)})}attachAudioListener(e,t,r){this.i._attachAudioListener||console.warn('Attempting to use attachAudioListener without support for output audio. Is build dep ":gl_graph_runner_audio_out" missing?'),ir(this,e,(i,a)=>{i=new Float32Array(i.buffer,i.byteOffset,i.length/4),t(i,a)}),ie(this,e,i=>{this.i._attachAudioListener(i,r||!1)})}finishProcessing(){this.i._waitUntilIdle()}closeGraph(){this.i._closeGraph(),this.i.simpleListeners=void 0,this.i.emptyPacketListeners=void 0}},class extends ep{get ga(){return this.i}pa(e,t,r){ie(this,t,i=>{const[a,n]=Kc(this,e,i);this.ga._addBoundTextureAsImageToStream(i,a,n,r)})}Z(e,t){ir(this,e,t),ie(this,e,r=>{this.ga._attachImageListener(r)})}aa(e,t){Mr(this,e,t),ie(this,e,r=>{this.ga._attachImageVectorListener(r)})}}));var ep,Yt=class extends Pw{};async function we(e,t,r){return async function(i,a,n,s){return Rw(i,a,n,s)}(e,r.canvas??(M2()?void 0:document.createElement("canvas")),t,r)}function W2(e,t,r,i){if(e.U){const n=new d2;if(r!=null&&r.regionOfInterest){if(!e.oa)throw Error("This task doesn't support region-of-interest.");var a=r.regionOfInterest;if(a.left>=a.right||a.top>=a.bottom)throw Error("Expected RectF with left < right and top < bottom.");if(a.left<0||a.top<0||a.right>1||a.bottom>1)throw Error("Expected RectF values to be in [0,1].");ae(n,1,(a.left+a.right)/2),ae(n,2,(a.top+a.bottom)/2),ae(n,4,a.right-a.left),ae(n,3,a.bottom-a.top)}else ae(n,1,.5),ae(n,2,.5),ae(n,4,1),ae(n,3,1);if(r!=null&&r.rotationDegrees){if((r==null?void 0:r.rotationDegrees)%90!=0)throw Error("Expected rotation to be a multiple of 90°.");if(ae(n,5,-Math.PI*r.rotationDegrees/180),(r==null?void 0:r.rotationDegrees)%180!=0){const[s,o]=N2(t);r=He(n,3)*o/s,a=He(n,4)*s/o,ae(n,4,r),ae(n,3,a)}}e.g.addProtoToStream(n.g(),"mediapipe.NormalizedRect",e.U,i)}e.g.pa(t,e.X,i??performance.now()),e.finishProcessing()}function Qt(e,t,r){var i;if((i=e.baseOptions)!=null&&i.g())throw Error("Task is not initialized with image mode. 'runningMode' must be set to 'IMAGE'.");W2(e,t,r,e.C+1)}function gr(e,t,r,i){var a;if(!((a=e.baseOptions)!=null&&a.g()))throw Error("Task is not initialized with video mode. 'runningMode' must be set to 'VIDEO'.");W2(e,t,r,i)}function Gi(e,t,r,i){var a=t.data;const n=t.width,s=n*(t=t.height);if((a instanceof Uint8Array||a instanceof Float32Array)&&a.length!==s)throw Error("Unsupported channel count: "+a.length/s);return e=new tt([a],r,!1,e.g.i.canvas,e.P,n,t),i?e.clone():e}var Ct=class extends tu{constructor(t,r,i,a){super(t),this.g=t,this.X=r,this.U=i,this.oa=a,this.P=new L2}l(t,r=!0){if("runningMode"in t&&Ae(this.baseOptions,2,Bn(!!t.runningMode&&t.runningMode!=="IMAGE")),t.canvas!==void 0&&this.g.i.canvas!==t.canvas)throw Error("You must create a new task to reset the canvas.");return super.l(t,r)}close(){this.P.close(),super.close()}};Ct.prototype.close=Ct.prototype.close;var Bt=class extends Ct{constructor(t,r){super(new Yt(t,r),"image_in","norm_rect_in",!1),this.j={detections:[]},oe(t=this.h=new ss,0,1,r=new Ge),ae(this.h,2,.5),ae(this.h,3,.3)}get baseOptions(){return $e(this.h,Ge,1)}set baseOptions(t){oe(this.h,0,1,t)}o(t){return"minDetectionConfidence"in t&&ae(this.h,2,t.minDetectionConfidence??.5),"minSuppressionThreshold"in t&&ae(this.h,3,t.minSuppressionThreshold??.3),this.l(t)}F(t,r){return this.j={detections:[]},Qt(this,t,r),this.j}G(t,r,i){return this.j={detections:[]},gr(this,t,i,r),this.j}m(){var t=new zt;Fe(t,"image_in"),Fe(t,"norm_rect_in"),Se(t,"detections");const r=new Ot;fr(r,yw,this.h);const i=new yt;At(i,2,"mediapipe.tasks.vision.face_detector.FaceDetectorGraph"),Pe(i,"IMAGE:image_in"),Pe(i,"NORM_RECT:norm_rect_in"),ye(i,"DETECTIONS:detections"),i.o(r),Ut(t,i),this.g.attachProtoVectorListener("detections",(a,n)=>{for(const s of a)a=o2(s),this.j.detections.push(R2(a));Q(this,n)}),this.g.attachEmptyPacketListener("detections",a=>{Q(this,a)}),t=t.g(),this.setGraph(new Uint8Array(t),!0)}};Bt.prototype.detectForVideo=Bt.prototype.G,Bt.prototype.detect=Bt.prototype.F,Bt.prototype.setOptions=Bt.prototype.o,Bt.createFromModelPath=async function(e,t){return we(Bt,e,{baseOptions:{modelAssetPath:t}})},Bt.createFromModelBuffer=function(e,t){return we(Bt,e,{baseOptions:{modelAssetBuffer:t}})},Bt.createFromOptions=function(e,t){return we(Bt,e,t)};var cl=Zt([61,146],[146,91],[91,181],[181,84],[84,17],[17,314],[314,405],[405,321],[321,375],[375,291],[61,185],[185,40],[40,39],[39,37],[37,0],[0,267],[267,269],[269,270],[270,409],[409,291],[78,95],[95,88],[88,178],[178,87],[87,14],[14,317],[317,402],[402,318],[318,324],[324,308],[78,191],[191,80],[80,81],[81,82],[82,13],[13,312],[312,311],[311,310],[310,415],[415,308]),pl=Zt([263,249],[249,390],[390,373],[373,374],[374,380],[380,381],[381,382],[382,362],[263,466],[466,388],[388,387],[387,386],[386,385],[385,384],[384,398],[398,362]),hl=Zt([276,283],[283,282],[282,295],[295,285],[300,293],[293,334],[334,296],[296,336]),G2=Zt([474,475],[475,476],[476,477],[477,474]),fl=Zt([33,7],[7,163],[163,144],[144,145],[145,153],[153,154],[154,155],[155,133],[33,246],[246,161],[161,160],[160,159],[159,158],[158,157],[157,173],[173,133]),ml=Zt([46,53],[53,52],[52,65],[65,55],[70,63],[63,105],[105,66],[66,107]),q2=Zt([469,470],[470,471],[471,472],[472,469]),gl=Zt([10,338],[338,297],[297,332],[332,284],[284,251],[251,389],[389,356],[356,454],[454,323],[323,361],[361,288],[288,397],[397,365],[365,379],[379,378],[378,400],[400,377],[377,152],[152,148],[148,176],[176,149],[149,150],[150,136],[136,172],[172,58],[58,132],[132,93],[93,234],[234,127],[127,162],[162,21],[21,54],[54,103],[103,67],[67,109],[109,10]),H2=[...cl,...pl,...hl,...fl,...ml,...gl],j2=Zt([127,34],[34,139],[139,127],[11,0],[0,37],[37,11],[232,231],[231,120],[120,232],[72,37],[37,39],[39,72],[128,121],[121,47],[47,128],[232,121],[121,128],[128,232],[104,69],[69,67],[67,104],[175,171],[171,148],[148,175],[118,50],[50,101],[101,118],[73,39],[39,40],[40,73],[9,151],[151,108],[108,9],[48,115],[115,131],[131,48],[194,204],[204,211],[211,194],[74,40],[40,185],[185,74],[80,42],[42,183],[183,80],[40,92],[92,186],[186,40],[230,229],[229,118],[118,230],[202,212],[212,214],[214,202],[83,18],[18,17],[17,83],[76,61],[61,146],[146,76],[160,29],[29,30],[30,160],[56,157],[157,173],[173,56],[106,204],[204,194],[194,106],[135,214],[214,192],[192,135],[203,165],[165,98],[98,203],[21,71],[71,68],[68,21],[51,45],[45,4],[4,51],[144,24],[24,23],[23,144],[77,146],[146,91],[91,77],[205,50],[50,187],[187,205],[201,200],[200,18],[18,201],[91,106],[106,182],[182,91],[90,91],[91,181],[181,90],[85,84],[84,17],[17,85],[206,203],[203,36],[36,206],[148,171],[171,140],[140,148],[92,40],[40,39],[39,92],[193,189],[189,244],[244,193],[159,158],[158,28],[28,159],[247,246],[246,161],[161,247],[236,3],[3,196],[196,236],[54,68],[68,104],[104,54],[193,168],[168,8],[8,193],[117,228],[228,31],[31,117],[189,193],[193,55],[55,189],[98,97],[97,99],[99,98],[126,47],[47,100],[100,126],[166,79],[79,218],[218,166],[155,154],[154,26],[26,155],[209,49],[49,131],[131,209],[135,136],[136,150],[150,135],[47,126],[126,217],[217,47],[223,52],[52,53],[53,223],[45,51],[51,134],[134,45],[211,170],[170,140],[140,211],[67,69],[69,108],[108,67],[43,106],[106,91],[91,43],[230,119],[119,120],[120,230],[226,130],[130,247],[247,226],[63,53],[53,52],[52,63],[238,20],[20,242],[242,238],[46,70],[70,156],[156,46],[78,62],[62,96],[96,78],[46,53],[53,63],[63,46],[143,34],[34,227],[227,143],[123,117],[117,111],[111,123],[44,125],[125,19],[19,44],[236,134],[134,51],[51,236],[216,206],[206,205],[205,216],[154,153],[153,22],[22,154],[39,37],[37,167],[167,39],[200,201],[201,208],[208,200],[36,142],[142,100],[100,36],[57,212],[212,202],[202,57],[20,60],[60,99],[99,20],[28,158],[158,157],[157,28],[35,226],[226,113],[113,35],[160,159],[159,27],[27,160],[204,202],[202,210],[210,204],[113,225],[225,46],[46,113],[43,202],[202,204],[204,43],[62,76],[76,77],[77,62],[137,123],[123,116],[116,137],[41,38],[38,72],[72,41],[203,129],[129,142],[142,203],[64,98],[98,240],[240,64],[49,102],[102,64],[64,49],[41,73],[73,74],[74,41],[212,216],[216,207],[207,212],[42,74],[74,184],[184,42],[169,170],[170,211],[211,169],[170,149],[149,176],[176,170],[105,66],[66,69],[69,105],[122,6],[6,168],[168,122],[123,147],[147,187],[187,123],[96,77],[77,90],[90,96],[65,55],[55,107],[107,65],[89,90],[90,180],[180,89],[101,100],[100,120],[120,101],[63,105],[105,104],[104,63],[93,137],[137,227],[227,93],[15,86],[86,85],[85,15],[129,102],[102,49],[49,129],[14,87],[87,86],[86,14],[55,8],[8,9],[9,55],[100,47],[47,121],[121,100],[145,23],[23,22],[22,145],[88,89],[89,179],[179,88],[6,122],[122,196],[196,6],[88,95],[95,96],[96,88],[138,172],[172,136],[136,138],[215,58],[58,172],[172,215],[115,48],[48,219],[219,115],[42,80],[80,81],[81,42],[195,3],[3,51],[51,195],[43,146],[146,61],[61,43],[171,175],[175,199],[199,171],[81,82],[82,38],[38,81],[53,46],[46,225],[225,53],[144,163],[163,110],[110,144],[52,65],[65,66],[66,52],[229,228],[228,117],[117,229],[34,127],[127,234],[234,34],[107,108],[108,69],[69,107],[109,108],[108,151],[151,109],[48,64],[64,235],[235,48],[62,78],[78,191],[191,62],[129,209],[209,126],[126,129],[111,35],[35,143],[143,111],[117,123],[123,50],[50,117],[222,65],[65,52],[52,222],[19,125],[125,141],[141,19],[221,55],[55,65],[65,221],[3,195],[195,197],[197,3],[25,7],[7,33],[33,25],[220,237],[237,44],[44,220],[70,71],[71,139],[139,70],[122,193],[193,245],[245,122],[247,130],[130,33],[33,247],[71,21],[21,162],[162,71],[170,169],[169,150],[150,170],[188,174],[174,196],[196,188],[216,186],[186,92],[92,216],[2,97],[97,167],[167,2],[141,125],[125,241],[241,141],[164,167],[167,37],[37,164],[72,38],[38,12],[12,72],[38,82],[82,13],[13,38],[63,68],[68,71],[71,63],[226,35],[35,111],[111,226],[101,50],[50,205],[205,101],[206,92],[92,165],[165,206],[209,198],[198,217],[217,209],[165,167],[167,97],[97,165],[220,115],[115,218],[218,220],[133,112],[112,243],[243,133],[239,238],[238,241],[241,239],[214,135],[135,169],[169,214],[190,173],[173,133],[133,190],[171,208],[208,32],[32,171],[125,44],[44,237],[237,125],[86,87],[87,178],[178,86],[85,86],[86,179],[179,85],[84,85],[85,180],[180,84],[83,84],[84,181],[181,83],[201,83],[83,182],[182,201],[137,93],[93,132],[132,137],[76,62],[62,183],[183,76],[61,76],[76,184],[184,61],[57,61],[61,185],[185,57],[212,57],[57,186],[186,212],[214,207],[207,187],[187,214],[34,143],[143,156],[156,34],[79,239],[239,237],[237,79],[123,137],[137,177],[177,123],[44,1],[1,4],[4,44],[201,194],[194,32],[32,201],[64,102],[102,129],[129,64],[213,215],[215,138],[138,213],[59,166],[166,219],[219,59],[242,99],[99,97],[97,242],[2,94],[94,141],[141,2],[75,59],[59,235],[235,75],[24,110],[110,228],[228,24],[25,130],[130,226],[226,25],[23,24],[24,229],[229,23],[22,23],[23,230],[230,22],[26,22],[22,231],[231,26],[112,26],[26,232],[232,112],[189,190],[190,243],[243,189],[221,56],[56,190],[190,221],[28,56],[56,221],[221,28],[27,28],[28,222],[222,27],[29,27],[27,223],[223,29],[30,29],[29,224],[224,30],[247,30],[30,225],[225,247],[238,79],[79,20],[20,238],[166,59],[59,75],[75,166],[60,75],[75,240],[240,60],[147,177],[177,215],[215,147],[20,79],[79,166],[166,20],[187,147],[147,213],[213,187],[112,233],[233,244],[244,112],[233,128],[128,245],[245,233],[128,114],[114,188],[188,128],[114,217],[217,174],[174,114],[131,115],[115,220],[220,131],[217,198],[198,236],[236,217],[198,131],[131,134],[134,198],[177,132],[132,58],[58,177],[143,35],[35,124],[124,143],[110,163],[163,7],[7,110],[228,110],[110,25],[25,228],[356,389],[389,368],[368,356],[11,302],[302,267],[267,11],[452,350],[350,349],[349,452],[302,303],[303,269],[269,302],[357,343],[343,277],[277,357],[452,453],[453,357],[357,452],[333,332],[332,297],[297,333],[175,152],[152,377],[377,175],[347,348],[348,330],[330,347],[303,304],[304,270],[270,303],[9,336],[336,337],[337,9],[278,279],[279,360],[360,278],[418,262],[262,431],[431,418],[304,408],[408,409],[409,304],[310,415],[415,407],[407,310],[270,409],[409,410],[410,270],[450,348],[348,347],[347,450],[422,430],[430,434],[434,422],[313,314],[314,17],[17,313],[306,307],[307,375],[375,306],[387,388],[388,260],[260,387],[286,414],[414,398],[398,286],[335,406],[406,418],[418,335],[364,367],[367,416],[416,364],[423,358],[358,327],[327,423],[251,284],[284,298],[298,251],[281,5],[5,4],[4,281],[373,374],[374,253],[253,373],[307,320],[320,321],[321,307],[425,427],[427,411],[411,425],[421,313],[313,18],[18,421],[321,405],[405,406],[406,321],[320,404],[404,405],[405,320],[315,16],[16,17],[17,315],[426,425],[425,266],[266,426],[377,400],[400,369],[369,377],[322,391],[391,269],[269,322],[417,465],[465,464],[464,417],[386,257],[257,258],[258,386],[466,260],[260,388],[388,466],[456,399],[399,419],[419,456],[284,332],[332,333],[333,284],[417,285],[285,8],[8,417],[346,340],[340,261],[261,346],[413,441],[441,285],[285,413],[327,460],[460,328],[328,327],[355,371],[371,329],[329,355],[392,439],[439,438],[438,392],[382,341],[341,256],[256,382],[429,420],[420,360],[360,429],[364,394],[394,379],[379,364],[277,343],[343,437],[437,277],[443,444],[444,283],[283,443],[275,440],[440,363],[363,275],[431,262],[262,369],[369,431],[297,338],[338,337],[337,297],[273,375],[375,321],[321,273],[450,451],[451,349],[349,450],[446,342],[342,467],[467,446],[293,334],[334,282],[282,293],[458,461],[461,462],[462,458],[276,353],[353,383],[383,276],[308,324],[324,325],[325,308],[276,300],[300,293],[293,276],[372,345],[345,447],[447,372],[352,345],[345,340],[340,352],[274,1],[1,19],[19,274],[456,248],[248,281],[281,456],[436,427],[427,425],[425,436],[381,256],[256,252],[252,381],[269,391],[391,393],[393,269],[200,199],[199,428],[428,200],[266,330],[330,329],[329,266],[287,273],[273,422],[422,287],[250,462],[462,328],[328,250],[258,286],[286,384],[384,258],[265,353],[353,342],[342,265],[387,259],[259,257],[257,387],[424,431],[431,430],[430,424],[342,353],[353,276],[276,342],[273,335],[335,424],[424,273],[292,325],[325,307],[307,292],[366,447],[447,345],[345,366],[271,303],[303,302],[302,271],[423,266],[266,371],[371,423],[294,455],[455,460],[460,294],[279,278],[278,294],[294,279],[271,272],[272,304],[304,271],[432,434],[434,427],[427,432],[272,407],[407,408],[408,272],[394,430],[430,431],[431,394],[395,369],[369,400],[400,395],[334,333],[333,299],[299,334],[351,417],[417,168],[168,351],[352,280],[280,411],[411,352],[325,319],[319,320],[320,325],[295,296],[296,336],[336,295],[319,403],[403,404],[404,319],[330,348],[348,349],[349,330],[293,298],[298,333],[333,293],[323,454],[454,447],[447,323],[15,16],[16,315],[315,15],[358,429],[429,279],[279,358],[14,15],[15,316],[316,14],[285,336],[336,9],[9,285],[329,349],[349,350],[350,329],[374,380],[380,252],[252,374],[318,402],[402,403],[403,318],[6,197],[197,419],[419,6],[318,319],[319,325],[325,318],[367,364],[364,365],[365,367],[435,367],[367,397],[397,435],[344,438],[438,439],[439,344],[272,271],[271,311],[311,272],[195,5],[5,281],[281,195],[273,287],[287,291],[291,273],[396,428],[428,199],[199,396],[311,271],[271,268],[268,311],[283,444],[444,445],[445,283],[373,254],[254,339],[339,373],[282,334],[334,296],[296,282],[449,347],[347,346],[346,449],[264,447],[447,454],[454,264],[336,296],[296,299],[299,336],[338,10],[10,151],[151,338],[278,439],[439,455],[455,278],[292,407],[407,415],[415,292],[358,371],[371,355],[355,358],[340,345],[345,372],[372,340],[346,347],[347,280],[280,346],[442,443],[443,282],[282,442],[19,94],[94,370],[370,19],[441,442],[442,295],[295,441],[248,419],[419,197],[197,248],[263,255],[255,359],[359,263],[440,275],[275,274],[274,440],[300,383],[383,368],[368,300],[351,412],[412,465],[465,351],[263,467],[467,466],[466,263],[301,368],[368,389],[389,301],[395,378],[378,379],[379,395],[412,351],[351,419],[419,412],[436,426],[426,322],[322,436],[2,164],[164,393],[393,2],[370,462],[462,461],[461,370],[164,0],[0,267],[267,164],[302,11],[11,12],[12,302],[268,12],[12,13],[13,268],[293,300],[300,301],[301,293],[446,261],[261,340],[340,446],[330,266],[266,425],[425,330],[426,423],[423,391],[391,426],[429,355],[355,437],[437,429],[391,327],[327,326],[326,391],[440,457],[457,438],[438,440],[341,382],[382,362],[362,341],[459,457],[457,461],[461,459],[434,430],[430,394],[394,434],[414,463],[463,362],[362,414],[396,369],[369,262],[262,396],[354,461],[461,457],[457,354],[316,403],[403,402],[402,316],[315,404],[404,403],[403,315],[314,405],[405,404],[404,314],[313,406],[406,405],[405,313],[421,418],[418,406],[406,421],[366,401],[401,361],[361,366],[306,408],[408,407],[407,306],[291,409],[409,408],[408,291],[287,410],[410,409],[409,287],[432,436],[436,410],[410,432],[434,416],[416,411],[411,434],[264,368],[368,383],[383,264],[309,438],[438,457],[457,309],[352,376],[376,401],[401,352],[274,275],[275,4],[4,274],[421,428],[428,262],[262,421],[294,327],[327,358],[358,294],[433,416],[416,367],[367,433],[289,455],[455,439],[439,289],[462,370],[370,326],[326,462],[2,326],[326,370],[370,2],[305,460],[460,455],[455,305],[254,449],[449,448],[448,254],[255,261],[261,446],[446,255],[253,450],[450,449],[449,253],[252,451],[451,450],[450,252],[256,452],[452,451],[451,256],[341,453],[453,452],[452,341],[413,464],[464,463],[463,413],[441,413],[413,414],[414,441],[258,442],[442,441],[441,258],[257,443],[443,442],[442,257],[259,444],[444,443],[443,259],[260,445],[445,444],[444,260],[467,342],[342,445],[445,467],[459,458],[458,250],[250,459],[289,392],[392,290],[290,289],[290,328],[328,460],[460,290],[376,433],[433,435],[435,376],[250,290],[290,392],[392,250],[411,416],[416,433],[433,411],[341,463],[463,464],[464,341],[453,464],[464,465],[465,453],[357,465],[465,412],[412,357],[343,412],[412,399],[399,343],[360,363],[363,440],[440,360],[437,399],[399,456],[456,437],[420,456],[456,363],[363,420],[401,435],[435,288],[288,401],[372,383],[383,353],[353,372],[339,255],[255,249],[249,339],[448,261],[261,255],[255,448],[133,243],[243,190],[190,133],[133,155],[155,112],[112,133],[33,246],[246,247],[247,33],[33,130],[130,25],[25,33],[398,384],[384,286],[286,398],[362,398],[398,414],[414,362],[362,463],[463,341],[341,362],[263,359],[359,467],[467,263],[263,249],[249,255],[255,263],[466,467],[467,260],[260,466],[75,60],[60,166],[166,75],[238,239],[239,79],[79,238],[162,127],[127,139],[139,162],[72,11],[11,37],[37,72],[121,232],[232,120],[120,121],[73,72],[72,39],[39,73],[114,128],[128,47],[47,114],[233,232],[232,128],[128,233],[103,104],[104,67],[67,103],[152,175],[175,148],[148,152],[119,118],[118,101],[101,119],[74,73],[73,40],[40,74],[107,9],[9,108],[108,107],[49,48],[48,131],[131,49],[32,194],[194,211],[211,32],[184,74],[74,185],[185,184],[191,80],[80,183],[183,191],[185,40],[40,186],[186,185],[119,230],[230,118],[118,119],[210,202],[202,214],[214,210],[84,83],[83,17],[17,84],[77,76],[76,146],[146,77],[161,160],[160,30],[30,161],[190,56],[56,173],[173,190],[182,106],[106,194],[194,182],[138,135],[135,192],[192,138],[129,203],[203,98],[98,129],[54,21],[21,68],[68,54],[5,51],[51,4],[4,5],[145,144],[144,23],[23,145],[90,77],[77,91],[91,90],[207,205],[205,187],[187,207],[83,201],[201,18],[18,83],[181,91],[91,182],[182,181],[180,90],[90,181],[181,180],[16,85],[85,17],[17,16],[205,206],[206,36],[36,205],[176,148],[148,140],[140,176],[165,92],[92,39],[39,165],[245,193],[193,244],[244,245],[27,159],[159,28],[28,27],[30,247],[247,161],[161,30],[174,236],[236,196],[196,174],[103,54],[54,104],[104,103],[55,193],[193,8],[8,55],[111,117],[117,31],[31,111],[221,189],[189,55],[55,221],[240,98],[98,99],[99,240],[142,126],[126,100],[100,142],[219,166],[166,218],[218,219],[112,155],[155,26],[26,112],[198,209],[209,131],[131,198],[169,135],[135,150],[150,169],[114,47],[47,217],[217,114],[224,223],[223,53],[53,224],[220,45],[45,134],[134,220],[32,211],[211,140],[140,32],[109,67],[67,108],[108,109],[146,43],[43,91],[91,146],[231,230],[230,120],[120,231],[113,226],[226,247],[247,113],[105,63],[63,52],[52,105],[241,238],[238,242],[242,241],[124,46],[46,156],[156,124],[95,78],[78,96],[96,95],[70,46],[46,63],[63,70],[116,143],[143,227],[227,116],[116,123],[123,111],[111,116],[1,44],[44,19],[19,1],[3,236],[236,51],[51,3],[207,216],[216,205],[205,207],[26,154],[154,22],[22,26],[165,39],[39,167],[167,165],[199,200],[200,208],[208,199],[101,36],[36,100],[100,101],[43,57],[57,202],[202,43],[242,20],[20,99],[99,242],[56,28],[28,157],[157,56],[124,35],[35,113],[113,124],[29,160],[160,27],[27,29],[211,204],[204,210],[210,211],[124,113],[113,46],[46,124],[106,43],[43,204],[204,106],[96,62],[62,77],[77,96],[227,137],[137,116],[116,227],[73,41],[41,72],[72,73],[36,203],[203,142],[142,36],[235,64],[64,240],[240,235],[48,49],[49,64],[64,48],[42,41],[41,74],[74,42],[214,212],[212,207],[207,214],[183,42],[42,184],[184,183],[210,169],[169,211],[211,210],[140,170],[170,176],[176,140],[104,105],[105,69],[69,104],[193,122],[122,168],[168,193],[50,123],[123,187],[187,50],[89,96],[96,90],[90,89],[66,65],[65,107],[107,66],[179,89],[89,180],[180,179],[119,101],[101,120],[120,119],[68,63],[63,104],[104,68],[234,93],[93,227],[227,234],[16,15],[15,85],[85,16],[209,129],[129,49],[49,209],[15,14],[14,86],[86,15],[107,55],[55,9],[9,107],[120,100],[100,121],[121,120],[153,145],[145,22],[22,153],[178,88],[88,179],[179,178],[197,6],[6,196],[196,197],[89,88],[88,96],[96,89],[135,138],[138,136],[136,135],[138,215],[215,172],[172,138],[218,115],[115,219],[219,218],[41,42],[42,81],[81,41],[5,195],[195,51],[51,5],[57,43],[43,61],[61,57],[208,171],[171,199],[199,208],[41,81],[81,38],[38,41],[224,53],[53,225],[225,224],[24,144],[144,110],[110,24],[105,52],[52,66],[66,105],[118,229],[229,117],[117,118],[227,34],[34,234],[234,227],[66,107],[107,69],[69,66],[10,109],[109,151],[151,10],[219,48],[48,235],[235,219],[183,62],[62,191],[191,183],[142,129],[129,126],[126,142],[116,111],[111,143],[143,116],[118,117],[117,50],[50,118],[223,222],[222,52],[52,223],[94,19],[19,141],[141,94],[222,221],[221,65],[65,222],[196,3],[3,197],[197,196],[45,220],[220,44],[44,45],[156,70],[70,139],[139,156],[188,122],[122,245],[245,188],[139,71],[71,162],[162,139],[149,170],[170,150],[150,149],[122,188],[188,196],[196,122],[206,216],[216,92],[92,206],[164,2],[2,167],[167,164],[242,141],[141,241],[241,242],[0,164],[164,37],[37,0],[11,72],[72,12],[12,11],[12,38],[38,13],[13,12],[70,63],[63,71],[71,70],[31,226],[226,111],[111,31],[36,101],[101,205],[205,36],[203,206],[206,165],[165,203],[126,209],[209,217],[217,126],[98,165],[165,97],[97,98],[237,220],[220,218],[218,237],[237,239],[239,241],[241,237],[210,214],[214,169],[169,210],[140,171],[171,32],[32,140],[241,125],[125,237],[237,241],[179,86],[86,178],[178,179],[180,85],[85,179],[179,180],[181,84],[84,180],[180,181],[182,83],[83,181],[181,182],[194,201],[201,182],[182,194],[177,137],[137,132],[132,177],[184,76],[76,183],[183,184],[185,61],[61,184],[184,185],[186,57],[57,185],[185,186],[216,212],[212,186],[186,216],[192,214],[214,187],[187,192],[139,34],[34,156],[156,139],[218,79],[79,237],[237,218],[147,123],[123,177],[177,147],[45,44],[44,4],[4,45],[208,201],[201,32],[32,208],[98,64],[64,129],[129,98],[192,213],[213,138],[138,192],[235,59],[59,219],[219,235],[141,242],[242,97],[97,141],[97,2],[2,141],[141,97],[240,75],[75,235],[235,240],[229,24],[24,228],[228,229],[31,25],[25,226],[226,31],[230,23],[23,229],[229,230],[231,22],[22,230],[230,231],[232,26],[26,231],[231,232],[233,112],[112,232],[232,233],[244,189],[189,243],[243,244],[189,221],[221,190],[190,189],[222,28],[28,221],[221,222],[223,27],[27,222],[222,223],[224,29],[29,223],[223,224],[225,30],[30,224],[224,225],[113,247],[247,225],[225,113],[99,60],[60,240],[240,99],[213,147],[147,215],[215,213],[60,20],[20,166],[166,60],[192,187],[187,213],[213,192],[243,112],[112,244],[244,243],[244,233],[233,245],[245,244],[245,128],[128,188],[188,245],[188,114],[114,174],[174,188],[134,131],[131,220],[220,134],[174,217],[217,236],[236,174],[236,198],[198,134],[134,236],[215,177],[177,58],[58,215],[156,143],[143,124],[124,156],[25,110],[110,7],[7,25],[31,228],[228,25],[25,31],[264,356],[356,368],[368,264],[0,11],[11,267],[267,0],[451,452],[452,349],[349,451],[267,302],[302,269],[269,267],[350,357],[357,277],[277,350],[350,452],[452,357],[357,350],[299,333],[333,297],[297,299],[396,175],[175,377],[377,396],[280,347],[347,330],[330,280],[269,303],[303,270],[270,269],[151,9],[9,337],[337,151],[344,278],[278,360],[360,344],[424,418],[418,431],[431,424],[270,304],[304,409],[409,270],[272,310],[310,407],[407,272],[322,270],[270,410],[410,322],[449,450],[450,347],[347,449],[432,422],[422,434],[434,432],[18,313],[313,17],[17,18],[291,306],[306,375],[375,291],[259,387],[387,260],[260,259],[424,335],[335,418],[418,424],[434,364],[364,416],[416,434],[391,423],[423,327],[327,391],[301,251],[251,298],[298,301],[275,281],[281,4],[4,275],[254,373],[373,253],[253,254],[375,307],[307,321],[321,375],[280,425],[425,411],[411,280],[200,421],[421,18],[18,200],[335,321],[321,406],[406,335],[321,320],[320,405],[405,321],[314,315],[315,17],[17,314],[423,426],[426,266],[266,423],[396,377],[377,369],[369,396],[270,322],[322,269],[269,270],[413,417],[417,464],[464,413],[385,386],[386,258],[258,385],[248,456],[456,419],[419,248],[298,284],[284,333],[333,298],[168,417],[417,8],[8,168],[448,346],[346,261],[261,448],[417,413],[413,285],[285,417],[326,327],[327,328],[328,326],[277,355],[355,329],[329,277],[309,392],[392,438],[438,309],[381,382],[382,256],[256,381],[279,429],[429,360],[360,279],[365,364],[364,379],[379,365],[355,277],[277,437],[437,355],[282,443],[443,283],[283,282],[281,275],[275,363],[363,281],[395,431],[431,369],[369,395],[299,297],[297,337],[337,299],[335,273],[273,321],[321,335],[348,450],[450,349],[349,348],[359,446],[446,467],[467,359],[283,293],[293,282],[282,283],[250,458],[458,462],[462,250],[300,276],[276,383],[383,300],[292,308],[308,325],[325,292],[283,276],[276,293],[293,283],[264,372],[372,447],[447,264],[346,352],[352,340],[340,346],[354,274],[274,19],[19,354],[363,456],[456,281],[281,363],[426,436],[436,425],[425,426],[380,381],[381,252],[252,380],[267,269],[269,393],[393,267],[421,200],[200,428],[428,421],[371,266],[266,329],[329,371],[432,287],[287,422],[422,432],[290,250],[250,328],[328,290],[385,258],[258,384],[384,385],[446,265],[265,342],[342,446],[386,387],[387,257],[257,386],[422,424],[424,430],[430,422],[445,342],[342,276],[276,445],[422,273],[273,424],[424,422],[306,292],[292,307],[307,306],[352,366],[366,345],[345,352],[268,271],[271,302],[302,268],[358,423],[423,371],[371,358],[327,294],[294,460],[460,327],[331,279],[279,294],[294,331],[303,271],[271,304],[304,303],[436,432],[432,427],[427,436],[304,272],[272,408],[408,304],[395,394],[394,431],[431,395],[378,395],[395,400],[400,378],[296,334],[334,299],[299,296],[6,351],[351,168],[168,6],[376,352],[352,411],[411,376],[307,325],[325,320],[320,307],[285,295],[295,336],[336,285],[320,319],[319,404],[404,320],[329,330],[330,349],[349,329],[334,293],[293,333],[333,334],[366,323],[323,447],[447,366],[316,15],[15,315],[315,316],[331,358],[358,279],[279,331],[317,14],[14,316],[316,317],[8,285],[285,9],[9,8],[277,329],[329,350],[350,277],[253,374],[374,252],[252,253],[319,318],[318,403],[403,319],[351,6],[6,419],[419,351],[324,318],[318,325],[325,324],[397,367],[367,365],[365,397],[288,435],[435,397],[397,288],[278,344],[344,439],[439,278],[310,272],[272,311],[311,310],[248,195],[195,281],[281,248],[375,273],[273,291],[291,375],[175,396],[396,199],[199,175],[312,311],[311,268],[268,312],[276,283],[283,445],[445,276],[390,373],[373,339],[339,390],[295,282],[282,296],[296,295],[448,449],[449,346],[346,448],[356,264],[264,454],[454,356],[337,336],[336,299],[299,337],[337,338],[338,151],[151,337],[294,278],[278,455],[455,294],[308,292],[292,415],[415,308],[429,358],[358,355],[355,429],[265,340],[340,372],[372,265],[352,346],[346,280],[280,352],[295,442],[442,282],[282,295],[354,19],[19,370],[370,354],[285,441],[441,295],[295,285],[195,248],[248,197],[197,195],[457,440],[440,274],[274,457],[301,300],[300,368],[368,301],[417,351],[351,465],[465,417],[251,301],[301,389],[389,251],[394,395],[395,379],[379,394],[399,412],[412,419],[419,399],[410,436],[436,322],[322,410],[326,2],[2,393],[393,326],[354,370],[370,461],[461,354],[393,164],[164,267],[267,393],[268,302],[302,12],[12,268],[312,268],[268,13],[13,312],[298,293],[293,301],[301,298],[265,446],[446,340],[340,265],[280,330],[330,425],[425,280],[322,426],[426,391],[391,322],[420,429],[429,437],[437,420],[393,391],[391,326],[326,393],[344,440],[440,438],[438,344],[458,459],[459,461],[461,458],[364,434],[434,394],[394,364],[428,396],[396,262],[262,428],[274,354],[354,457],[457,274],[317,316],[316,402],[402,317],[316,315],[315,403],[403,316],[315,314],[314,404],[404,315],[314,313],[313,405],[405,314],[313,421],[421,406],[406,313],[323,366],[366,361],[361,323],[292,306],[306,407],[407,292],[306,291],[291,408],[408,306],[291,287],[287,409],[409,291],[287,432],[432,410],[410,287],[427,434],[434,411],[411,427],[372,264],[264,383],[383,372],[459,309],[309,457],[457,459],[366,352],[352,401],[401,366],[1,274],[274,4],[4,1],[418,421],[421,262],[262,418],[331,294],[294,358],[358,331],[435,433],[433,367],[367,435],[392,289],[289,439],[439,392],[328,462],[462,326],[326,328],[94,2],[2,370],[370,94],[289,305],[305,455],[455,289],[339,254],[254,448],[448,339],[359,255],[255,446],[446,359],[254,253],[253,449],[449,254],[253,252],[252,450],[450,253],[252,256],[256,451],[451,252],[256,341],[341,452],[452,256],[414,413],[413,463],[463,414],[286,441],[441,414],[414,286],[286,258],[258,441],[441,286],[258,257],[257,442],[442,258],[257,259],[259,443],[443,257],[259,260],[260,444],[444,259],[260,467],[467,445],[445,260],[309,459],[459,250],[250,309],[305,289],[289,290],[290,305],[305,290],[290,460],[460,305],[401,376],[376,435],[435,401],[309,250],[250,392],[392,309],[376,411],[411,433],[433,376],[453,341],[341,464],[464,453],[357,453],[453,465],[465,357],[343,357],[357,412],[412,343],[437,343],[343,399],[399,437],[344,360],[360,440],[440,344],[420,437],[437,456],[456,420],[360,420],[420,363],[363,360],[361,401],[401,288],[288,361],[265,372],[372,353],[353,265],[390,339],[339,249],[249,390],[339,448],[448,255],[255,339]);function tp(e){e.j={faceLandmarks:[],faceBlendshapes:[],facialTransformationMatrixes:[]}}var We=class extends Ct{constructor(e,t){super(new Yt(e,t),"image_in","norm_rect",!1),this.j={faceLandmarks:[],faceBlendshapes:[],facialTransformationMatrixes:[]},this.outputFacialTransformationMatrixes=this.outputFaceBlendshapes=!1,oe(e=this.h=new m2,0,1,t=new Ge),this.A=new f2,oe(this.h,0,3,this.A),this.u=new ss,oe(this.h,0,2,this.u),Er(this.u,4,1),ae(this.u,2,.5),ae(this.A,2,.5),ae(this.h,4,.5)}get baseOptions(){return $e(this.h,Ge,1)}set baseOptions(e){oe(this.h,0,1,e)}o(e){return"numFaces"in e&&Er(this.u,4,e.numFaces??1),"minFaceDetectionConfidence"in e&&ae(this.u,2,e.minFaceDetectionConfidence??.5),"minTrackingConfidence"in e&&ae(this.h,4,e.minTrackingConfidence??.5),"minFacePresenceConfidence"in e&&ae(this.A,2,e.minFacePresenceConfidence??.5),"outputFaceBlendshapes"in e&&(this.outputFaceBlendshapes=!!e.outputFaceBlendshapes),"outputFacialTransformationMatrixes"in e&&(this.outputFacialTransformationMatrixes=!!e.outputFacialTransformationMatrixes),this.l(e)}F(e,t){return tp(this),Qt(this,e,t),this.j}G(e,t,r){return tp(this),gr(this,e,r,t),this.j}m(){var e=new zt;Fe(e,"image_in"),Fe(e,"norm_rect"),Se(e,"face_landmarks");const t=new Ot;fr(t,ww,this.h);const r=new yt;At(r,2,"mediapipe.tasks.vision.face_landmarker.FaceLandmarkerGraph"),Pe(r,"IMAGE:image_in"),Pe(r,"NORM_RECT:norm_rect"),ye(r,"NORM_LANDMARKS:face_landmarks"),r.o(t),Ut(e,r),this.g.attachProtoVectorListener("face_landmarks",(i,a)=>{for(const n of i)i=qn(n),this.j.faceLandmarks.push(os(i));Q(this,a)}),this.g.attachEmptyPacketListener("face_landmarks",i=>{Q(this,i)}),this.outputFaceBlendshapes&&(Se(e,"blendshapes"),ye(r,"BLENDSHAPES:blendshapes"),this.g.attachProtoVectorListener("blendshapes",(i,a)=>{if(this.outputFaceBlendshapes)for(const n of i)i=as(n),this.j.faceBlendshapes.push(ul(i.g()??[]));Q(this,a)}),this.g.attachEmptyPacketListener("blendshapes",i=>{Q(this,i)})),this.outputFacialTransformationMatrixes&&(Se(e,"face_geometry"),ye(r,"FACE_GEOMETRY:face_geometry"),this.g.attachProtoVectorListener("face_geometry",(i,a)=>{if(this.outputFacialTransformationMatrixes)for(const n of i)(i=$e(i=bw(n),dw,2))&&this.j.facialTransformationMatrixes.push({rows:Dt(i,1)??0??0,columns:Dt(i,2)??0??0,data:ai(i,3,ur,ni()).slice()??[]});Q(this,a)}),this.g.attachEmptyPacketListener("face_geometry",i=>{Q(this,i)})),e=e.g(),this.setGraph(new Uint8Array(e),!0)}};We.prototype.detectForVideo=We.prototype.G,We.prototype.detect=We.prototype.F,We.prototype.setOptions=We.prototype.o,We.createFromModelPath=function(e,t){return we(We,e,{baseOptions:{modelAssetPath:t}})},We.createFromModelBuffer=function(e,t){return we(We,e,{baseOptions:{modelAssetBuffer:t}})},We.createFromOptions=function(e,t){return we(We,e,t)},We.FACE_LANDMARKS_LIPS=cl,We.FACE_LANDMARKS_LEFT_EYE=pl,We.FACE_LANDMARKS_LEFT_EYEBROW=hl,We.FACE_LANDMARKS_LEFT_IRIS=G2,We.FACE_LANDMARKS_RIGHT_EYE=fl,We.FACE_LANDMARKS_RIGHT_EYEBROW=ml,We.FACE_LANDMARKS_RIGHT_IRIS=q2,We.FACE_LANDMARKS_FACE_OVAL=gl,We.FACE_LANDMARKS_CONTOURS=H2,We.FACE_LANDMARKS_TESSELATION=j2;var _l=Zt([0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[0,17],[17,18],[18,19],[19,20]);function rp(e){e.gestures=[],e.landmarks=[],e.worldLandmarks=[],e.handedness=[]}function ip(e){return e.gestures.length===0?{gestures:[],landmarks:[],worldLandmarks:[],handedness:[],handednesses:[]}:{gestures:e.gestures,landmarks:e.landmarks,worldLandmarks:e.worldLandmarks,handedness:e.handedness,handednesses:e.handedness}}function np(e,t=!0){const r=[];for(const a of e){var i=as(a);e=[];for(const n of i.g())i=t&&Dt(n,1)!=null?Dt(n,1)??0:-1,e.push({score:He(n,2)??0,index:i,categoryName:at(Le(n,3))??""??"",displayName:at(Le(n,4))??""??""});r.push(e)}return r}var wt=class extends Ct{constructor(e,t){super(new Yt(e,t),"image_in","norm_rect",!1),this.gestures=[],this.landmarks=[],this.worldLandmarks=[],this.handedness=[],oe(e=this.j=new y2,0,1,t=new Ge),this.u=new nl,oe(this.j,0,2,this.u),this.D=new il,oe(this.u,0,3,this.D),this.A=new _2,oe(this.u,0,2,this.A),this.h=new $w,oe(this.j,0,3,this.h),ae(this.A,2,.5),ae(this.u,4,.5),ae(this.D,2,.5)}get baseOptions(){return $e(this.j,Ge,1)}set baseOptions(e){oe(this.j,0,1,e)}o(e){var a,n,s,o;if(Er(this.A,3,e.numHands??1),"minHandDetectionConfidence"in e&&ae(this.A,2,e.minHandDetectionConfidence??.5),"minTrackingConfidence"in e&&ae(this.u,4,e.minTrackingConfidence??.5),"minHandPresenceConfidence"in e&&ae(this.D,2,e.minHandPresenceConfidence??.5),e.cannedGesturesClassifierOptions){var t=new Ei,r=t,i=eu(e.cannedGesturesClassifierOptions,(a=$e(this.h,Ei,3))==null?void 0:a.l());oe(r,0,2,i),oe(this.h,0,3,t)}else e.cannedGesturesClassifierOptions===void 0&&((n=$e(this.h,Ei,3))==null||n.g());return e.customGesturesClassifierOptions?(oe(r=t=new Ei,0,2,i=eu(e.customGesturesClassifierOptions,(s=$e(this.h,Ei,4))==null?void 0:s.l())),oe(this.h,0,4,t)):e.customGesturesClassifierOptions===void 0&&((o=$e(this.h,Ei,4))==null||o.g()),this.l(e)}Ha(e,t){return rp(this),Qt(this,e,t),ip(this)}Ia(e,t,r){return rp(this),gr(this,e,r,t),ip(this)}m(){var e=new zt;Fe(e,"image_in"),Fe(e,"norm_rect"),Se(e,"hand_gestures"),Se(e,"hand_landmarks"),Se(e,"world_hand_landmarks"),Se(e,"handedness");const t=new Ot;fr(t,vw,this.j);const r=new yt;At(r,2,"mediapipe.tasks.vision.gesture_recognizer.GestureRecognizerGraph"),Pe(r,"IMAGE:image_in"),Pe(r,"NORM_RECT:norm_rect"),ye(r,"HAND_GESTURES:hand_gestures"),ye(r,"LANDMARKS:hand_landmarks"),ye(r,"WORLD_LANDMARKS:world_hand_landmarks"),ye(r,"HANDEDNESS:handedness"),r.o(t),Ut(e,r),this.g.attachProtoVectorListener("hand_landmarks",(i,a)=>{for(const n of i){i=qn(n);const s=[];for(const o of Sr(i,l2,1))s.push({x:He(o,1)??0,y:He(o,2)??0,z:He(o,3)??0,visibility:He(o,4)??0});this.landmarks.push(s)}Q(this,a)}),this.g.attachEmptyPacketListener("hand_landmarks",i=>{Q(this,i)}),this.g.attachProtoVectorListener("world_hand_landmarks",(i,a)=>{for(const n of i){i=Ri(n);const s=[];for(const o of Sr(i,u2,1))s.push({x:He(o,1)??0,y:He(o,2)??0,z:He(o,3)??0,visibility:He(o,4)??0});this.worldLandmarks.push(s)}Q(this,a)}),this.g.attachEmptyPacketListener("world_hand_landmarks",i=>{Q(this,i)}),this.g.attachProtoVectorListener("hand_gestures",(i,a)=>{this.gestures.push(...np(i,!1)),Q(this,a)}),this.g.attachEmptyPacketListener("hand_gestures",i=>{Q(this,i)}),this.g.attachProtoVectorListener("handedness",(i,a)=>{this.handedness.push(...np(i)),Q(this,a)}),this.g.attachEmptyPacketListener("handedness",i=>{Q(this,i)}),e=e.g(),this.setGraph(new Uint8Array(e),!0)}};function ap(e){return{landmarks:e.landmarks,worldLandmarks:e.worldLandmarks,handednesses:e.handedness,handedness:e.handedness}}wt.prototype.recognizeForVideo=wt.prototype.Ia,wt.prototype.recognize=wt.prototype.Ha,wt.prototype.setOptions=wt.prototype.o,wt.createFromModelPath=function(e,t){return we(wt,e,{baseOptions:{modelAssetPath:t}})},wt.createFromModelBuffer=function(e,t){return we(wt,e,{baseOptions:{modelAssetBuffer:t}})},wt.createFromOptions=function(e,t){return we(wt,e,t)},wt.HAND_CONNECTIONS=_l;var gt=class extends Ct{constructor(e,t){super(new Yt(e,t),"image_in","norm_rect",!1),this.landmarks=[],this.worldLandmarks=[],this.handedness=[],oe(e=this.h=new nl,0,1,t=new Ge),this.u=new il,oe(this.h,0,3,this.u),this.j=new _2,oe(this.h,0,2,this.j),Er(this.j,3,1),ae(this.j,2,.5),ae(this.u,2,.5),ae(this.h,4,.5)}get baseOptions(){return $e(this.h,Ge,1)}set baseOptions(e){oe(this.h,0,1,e)}o(e){return"numHands"in e&&Er(this.j,3,e.numHands??1),"minHandDetectionConfidence"in e&&ae(this.j,2,e.minHandDetectionConfidence??.5),"minTrackingConfidence"in e&&ae(this.h,4,e.minTrackingConfidence??.5),"minHandPresenceConfidence"in e&&ae(this.u,2,e.minHandPresenceConfidence??.5),this.l(e)}F(e,t){return this.landmarks=[],this.worldLandmarks=[],this.handedness=[],Qt(this,e,t),ap(this)}G(e,t,r){return this.landmarks=[],this.worldLandmarks=[],this.handedness=[],gr(this,e,r,t),ap(this)}m(){var e=new zt;Fe(e,"image_in"),Fe(e,"norm_rect"),Se(e,"hand_landmarks"),Se(e,"world_hand_landmarks"),Se(e,"handedness");const t=new Ot;fr(t,xw,this.h);const r=new yt;At(r,2,"mediapipe.tasks.vision.hand_landmarker.HandLandmarkerGraph"),Pe(r,"IMAGE:image_in"),Pe(r,"NORM_RECT:norm_rect"),ye(r,"LANDMARKS:hand_landmarks"),ye(r,"WORLD_LANDMARKS:world_hand_landmarks"),ye(r,"HANDEDNESS:handedness"),r.o(t),Ut(e,r),this.g.attachProtoVectorListener("hand_landmarks",(i,a)=>{for(const n of i)i=qn(n),this.landmarks.push(os(i));Q(this,a)}),this.g.attachEmptyPacketListener("hand_landmarks",i=>{Q(this,i)}),this.g.attachProtoVectorListener("world_hand_landmarks",(i,a)=>{for(const n of i)i=Ri(n),this.worldLandmarks.push(Cn(i));Q(this,a)}),this.g.attachEmptyPacketListener("world_hand_landmarks",i=>{Q(this,i)}),this.g.attachProtoVectorListener("handedness",(i,a)=>{var n=this.handedness,s=n.push;const o=[];for(const l of i){i=as(l);const d=[];for(const p of i.g())d.push({score:He(p,2)??0,index:Dt(p,1)??0??-1,categoryName:at(Le(p,3))??""??"",displayName:at(Le(p,4))??""??""});o.push(d)}s.call(n,...o),Q(this,a)}),this.g.attachEmptyPacketListener("handedness",i=>{Q(this,i)}),e=e.g(),this.setGraph(new Uint8Array(e),!0)}};gt.prototype.detectForVideo=gt.prototype.G,gt.prototype.detect=gt.prototype.F,gt.prototype.setOptions=gt.prototype.o,gt.createFromModelPath=function(e,t){return we(gt,e,{baseOptions:{modelAssetPath:t}})},gt.createFromModelBuffer=function(e,t){return we(gt,e,{baseOptions:{modelAssetBuffer:t}})},gt.createFromOptions=function(e,t){return we(gt,e,t)},gt.HAND_CONNECTIONS=_l;var K2=Zt([0,1],[1,2],[2,3],[3,7],[0,4],[4,5],[5,6],[6,8],[9,10],[11,12],[11,13],[13,15],[15,17],[15,19],[15,21],[17,19],[12,14],[14,16],[16,18],[16,20],[16,22],[18,20],[11,23],[12,24],[23,24],[23,25],[24,26],[25,27],[26,28],[27,29],[28,30],[29,31],[30,32],[27,31],[28,32]);function sp(e){e.h={faceLandmarks:[],faceBlendshapes:[],poseLandmarks:[],poseWorldLandmarks:[],poseSegmentationMasks:[],leftHandLandmarks:[],leftHandWorldLandmarks:[],rightHandLandmarks:[],rightHandWorldLandmarks:[]}}function op(e){try{if(!e.D)return e.h;e.D(e.h)}finally{ls(e)}}function ua(e,t){e=qn(e),t.push(os(e))}var ze=class extends Ct{constructor(e,t){super(new Yt(e,t),"input_frames_image",null,!1),this.h={faceLandmarks:[],faceBlendshapes:[],poseLandmarks:[],poseWorldLandmarks:[],poseSegmentationMasks:[],leftHandLandmarks:[],leftHandWorldLandmarks:[],rightHandLandmarks:[],rightHandWorldLandmarks:[]},this.outputPoseSegmentationMasks=this.outputFaceBlendshapes=!1,oe(e=this.j=new x2,0,1,t=new Ge),this.I=new il,oe(this.j,0,2,this.I),this.W=new kw,oe(this.j,0,3,this.W),this.u=new ss,oe(this.j,0,4,this.u),this.O=new f2,oe(this.j,0,5,this.O),this.A=new $2,oe(this.j,0,6,this.A),this.M=new v2,oe(this.j,0,7,this.M),ae(this.u,2,.5),ae(this.u,3,.3),ae(this.O,2,.5),ae(this.A,2,.5),ae(this.A,3,.3),ae(this.M,2,.5),ae(this.I,2,.5)}get baseOptions(){return $e(this.j,Ge,1)}set baseOptions(e){oe(this.j,0,1,e)}o(e){return"minFaceDetectionConfidence"in e&&ae(this.u,2,e.minFaceDetectionConfidence??.5),"minFaceSuppressionThreshold"in e&&ae(this.u,3,e.minFaceSuppressionThreshold??.3),"minFacePresenceConfidence"in e&&ae(this.O,2,e.minFacePresenceConfidence??.5),"outputFaceBlendshapes"in e&&(this.outputFaceBlendshapes=!!e.outputFaceBlendshapes),"minPoseDetectionConfidence"in e&&ae(this.A,2,e.minPoseDetectionConfidence??.5),"minPoseSuppressionThreshold"in e&&ae(this.A,3,e.minPoseSuppressionThreshold??.3),"minPosePresenceConfidence"in e&&ae(this.M,2,e.minPosePresenceConfidence??.5),"outputPoseSegmentationMasks"in e&&(this.outputPoseSegmentationMasks=!!e.outputPoseSegmentationMasks),"minHandLandmarksConfidence"in e&&ae(this.I,2,e.minHandLandmarksConfidence??.5),this.l(e)}F(e,t,r){const i=typeof t!="function"?t:{};return this.D=typeof t=="function"?t:r,sp(this),Qt(this,e,i),op(this)}G(e,t,r,i){const a=typeof r!="function"?r:{};return this.D=typeof r=="function"?r:i,sp(this),gr(this,e,a,t),op(this)}m(){var e=new zt;Fe(e,"input_frames_image"),Se(e,"pose_landmarks"),Se(e,"pose_world_landmarks"),Se(e,"face_landmarks"),Se(e,"left_hand_landmarks"),Se(e,"left_hand_world_landmarks"),Se(e,"right_hand_landmarks"),Se(e,"right_hand_world_landmarks");const t=new Ot,r=new Oc;At(r,1,"type.googleapis.com/mediapipe.tasks.vision.holistic_landmarker.proto.HolisticLandmarkerGraphOptions"),function(a,n){if(n!=null)if(Array.isArray(n))Ae(a,2,ja(n,0,Mn));else{if(!(typeof n=="string"||n instanceof lr||xu(n)))throw Error("invalid value in Any.value field: "+n+" expected a ByteString, a base64 encoded string, a Uint8Array or a jspb array");Lr(a,2,Su(n,!1),ci())}}(r,this.j.g());const i=new yt;At(i,2,"mediapipe.tasks.vision.holistic_landmarker.HolisticLandmarkerGraph"),Lu(i,8,Oc,r),Pe(i,"IMAGE:input_frames_image"),ye(i,"POSE_LANDMARKS:pose_landmarks"),ye(i,"POSE_WORLD_LANDMARKS:pose_world_landmarks"),ye(i,"FACE_LANDMARKS:face_landmarks"),ye(i,"LEFT_HAND_LANDMARKS:left_hand_landmarks"),ye(i,"LEFT_HAND_WORLD_LANDMARKS:left_hand_world_landmarks"),ye(i,"RIGHT_HAND_LANDMARKS:right_hand_landmarks"),ye(i,"RIGHT_HAND_WORLD_LANDMARKS:right_hand_world_landmarks"),i.o(t),Ut(e,i),us(this,e),this.g.attachProtoListener("pose_landmarks",(a,n)=>{ua(a,this.h.poseLandmarks),Q(this,n)}),this.g.attachEmptyPacketListener("pose_landmarks",a=>{Q(this,a)}),this.g.attachProtoListener("pose_world_landmarks",(a,n)=>{var s=this.h.poseWorldLandmarks;a=Ri(a),s.push(Cn(a)),Q(this,n)}),this.g.attachEmptyPacketListener("pose_world_landmarks",a=>{Q(this,a)}),this.outputPoseSegmentationMasks&&(ye(i,"POSE_SEGMENTATION_MASK:pose_segmentation_mask"),Vi(this,"pose_segmentation_mask"),this.g.Z("pose_segmentation_mask",(a,n)=>{this.h.poseSegmentationMasks=[Gi(this,a,!0,!this.D)],Q(this,n)}),this.g.attachEmptyPacketListener("pose_segmentation_mask",a=>{this.h.poseSegmentationMasks=[],Q(this,a)})),this.g.attachProtoListener("face_landmarks",(a,n)=>{ua(a,this.h.faceLandmarks),Q(this,n)}),this.g.attachEmptyPacketListener("face_landmarks",a=>{Q(this,a)}),this.outputFaceBlendshapes&&(Se(e,"extra_blendshapes"),ye(i,"FACE_BLENDSHAPES:extra_blendshapes"),this.g.attachProtoListener("extra_blendshapes",(a,n)=>{var s=this.h.faceBlendshapes;this.outputFaceBlendshapes&&(a=as(a),s.push(ul(a.g()??[]))),Q(this,n)}),this.g.attachEmptyPacketListener("extra_blendshapes",a=>{Q(this,a)})),this.g.attachProtoListener("left_hand_landmarks",(a,n)=>{ua(a,this.h.leftHandLandmarks),Q(this,n)}),this.g.attachEmptyPacketListener("left_hand_landmarks",a=>{Q(this,a)}),this.g.attachProtoListener("left_hand_world_landmarks",(a,n)=>{var s=this.h.leftHandWorldLandmarks;a=Ri(a),s.push(Cn(a)),Q(this,n)}),this.g.attachEmptyPacketListener("left_hand_world_landmarks",a=>{Q(this,a)}),this.g.attachProtoListener("right_hand_landmarks",(a,n)=>{ua(a,this.h.rightHandLandmarks),Q(this,n)}),this.g.attachEmptyPacketListener("right_hand_landmarks",a=>{Q(this,a)}),this.g.attachProtoListener("right_hand_world_landmarks",(a,n)=>{var s=this.h.rightHandWorldLandmarks;a=Ri(a),s.push(Cn(a)),Q(this,n)}),this.g.attachEmptyPacketListener("right_hand_world_landmarks",a=>{Q(this,a)}),e=e.g(),this.setGraph(new Uint8Array(e),!0)}};ze.prototype.detectForVideo=ze.prototype.G,ze.prototype.detect=ze.prototype.F,ze.prototype.setOptions=ze.prototype.o,ze.createFromModelPath=function(e,t){return we(ze,e,{baseOptions:{modelAssetPath:t}})},ze.createFromModelBuffer=function(e,t){return we(ze,e,{baseOptions:{modelAssetBuffer:t}})},ze.createFromOptions=function(e,t){return we(ze,e,t)},ze.HAND_CONNECTIONS=_l,ze.POSE_CONNECTIONS=K2,ze.FACE_LANDMARKS_LIPS=cl,ze.FACE_LANDMARKS_LEFT_EYE=pl,ze.FACE_LANDMARKS_LEFT_EYEBROW=hl,ze.FACE_LANDMARKS_LEFT_IRIS=G2,ze.FACE_LANDMARKS_RIGHT_EYE=fl,ze.FACE_LANDMARKS_RIGHT_EYEBROW=ml,ze.FACE_LANDMARKS_RIGHT_IRIS=q2,ze.FACE_LANDMARKS_FACE_OVAL=gl,ze.FACE_LANDMARKS_CONTOURS=H2,ze.FACE_LANDMARKS_TESSELATION=j2;var Mt=class extends Ct{constructor(e,t){super(new Yt(e,t),"input_image","norm_rect",!0),this.j={classifications:[]},oe(e=this.h=new k2,0,1,t=new Ge)}get baseOptions(){return $e(this.h,Ge,1)}set baseOptions(e){oe(this.h,0,1,e)}o(e){return oe(this.h,0,2,eu(e,$e(this.h,tl,2))),this.l(e)}sa(e,t){return this.j={classifications:[]},Qt(this,e,t),this.j}ta(e,t,r){return this.j={classifications:[]},gr(this,e,r,t),this.j}m(){var e=new zt;Fe(e,"input_image"),Fe(e,"norm_rect"),Se(e,"classifications");const t=new Ot;fr(t,Sw,this.h);const r=new yt;At(r,2,"mediapipe.tasks.vision.image_classifier.ImageClassifierGraph"),Pe(r,"IMAGE:input_image"),Pe(r,"NORM_RECT:norm_rect"),ye(r,"CLASSIFICATIONS:classifications"),r.o(t),Ut(e,r),this.g.attachProtoListener("classifications",(i,a)=>{this.j=Ow(hw(i)),Q(this,a)}),this.g.attachEmptyPacketListener("classifications",i=>{Q(this,i)}),e=e.g(),this.setGraph(new Uint8Array(e),!0)}};Mt.prototype.classifyForVideo=Mt.prototype.ta,Mt.prototype.classify=Mt.prototype.sa,Mt.prototype.setOptions=Mt.prototype.o,Mt.createFromModelPath=function(e,t){return we(Mt,e,{baseOptions:{modelAssetPath:t}})},Mt.createFromModelBuffer=function(e,t){return we(Mt,e,{baseOptions:{modelAssetBuffer:t}})},Mt.createFromOptions=function(e,t){return we(Mt,e,t)};var $t=class extends Ct{constructor(e,t){super(new Yt(e,t),"image_in","norm_rect",!0),this.h=new S2,this.embeddings={embeddings:[]},oe(e=this.h,0,1,t=new Ge)}get baseOptions(){return $e(this.h,Ge,1)}set baseOptions(e){oe(this.h,0,1,e)}o(e){var t=this.h,r=$e(this.h,Uc,2);return r=r?r.clone():new Uc,e.l2Normalize!==void 0?Ae(r,1,Bn(e.l2Normalize)):"l2Normalize"in e&&Ae(r,1),e.quantize!==void 0?Ae(r,2,Bn(e.quantize)):"quantize"in e&&Ae(r,2),oe(t,0,2,r),this.l(e)}za(e,t){return Qt(this,e,t),this.embeddings}Aa(e,t,r){return gr(this,e,r,t),this.embeddings}m(){var e=new zt;Fe(e,"image_in"),Fe(e,"norm_rect"),Se(e,"embeddings_out");const t=new Ot;fr(t,Ew,this.h);const r=new yt;At(r,2,"mediapipe.tasks.vision.image_embedder.ImageEmbedderGraph"),Pe(r,"IMAGE:image_in"),Pe(r,"NORM_RECT:norm_rect"),ye(r,"EMBEDDINGS:embeddings_out"),r.o(t),Ut(e,r),this.g.attachProtoListener("embeddings_out",(i,a)=>{i=gw(i),this.embeddings=function(n){return{embeddings:Sr(n,mw,1).map(s=>{var d,p;const o={headIndex:Dt(s,3)??0??-1,headName:at(Le(s,4))??""??""};var l=s.v;return v1(l,0|l[te],Lc,Ms(s,1))!==void 0?(s=ai(s=$e(s,Lc,Ms(s,1),void 0),1,ur,ni()),o.floatEmbedding=s.slice()):(l=new Uint8Array(0),o.quantizedEmbedding=((p=(d=$e(s,fw,Ms(s,2),void 0))==null?void 0:d.na())==null?void 0:p.h())??l),o}),timestampMs:z2(Le(n,2,void 0,void 0,Ea)??_1)}}(i),Q(this,a)}),this.g.attachEmptyPacketListener("embeddings_out",i=>{Q(this,i)}),e=e.g(),this.setGraph(new Uint8Array(e),!0)}};$t.cosineSimilarity=function(e,t){if(e.floatEmbedding&&t.floatEmbedding)e=Hc(e.floatEmbedding,t.floatEmbedding);else{if(!e.quantizedEmbedding||!t.quantizedEmbedding)throw Error("Cannot compute cosine similarity between quantized and float embeddings.");e=Hc(qc(e.quantizedEmbedding),qc(t.quantizedEmbedding))}return e},$t.prototype.embedForVideo=$t.prototype.Aa,$t.prototype.embed=$t.prototype.za,$t.prototype.setOptions=$t.prototype.o,$t.createFromModelPath=function(e,t){return we($t,e,{baseOptions:{modelAssetPath:t}})},$t.createFromModelBuffer=function(e,t){return we($t,e,{baseOptions:{modelAssetBuffer:t}})},$t.createFromOptions=function(e,t){return we($t,e,t)};var nu=class{constructor(e,t,r){this.confidenceMasks=e,this.categoryMask=t,this.qualityScores=r}close(){var e,t;(e=this.confidenceMasks)==null||e.forEach(r=>{r.close()}),(t=this.categoryMask)==null||t.close()}};function Dw(e){var r,i;const t=function(a){return Sr(a,yt,1)}(e.ca()).filter(a=>(at(Le(a,1))??"").includes("mediapipe.tasks.TensorsToSegmentationCalculator"));if(e.u=[],t.length>1)throw Error("The graph has more than one mediapipe.tasks.TensorsToSegmentationCalculator.");t.length===1&&(((i=(r=$e(t[0],Ot,7))==null?void 0:r.j())==null?void 0:i.g())??new Map).forEach((a,n)=>{e.u[Number(n)]=at(Le(a,1))??""})}function up(e){e.categoryMask=void 0,e.confidenceMasks=void 0,e.qualityScores=void 0}function lp(e){try{const t=new nu(e.confidenceMasks,e.categoryMask,e.qualityScores);if(!e.j)return t;e.j(t)}finally{ls(e)}}nu.prototype.close=nu.prototype.close;var ft=class extends Ct{constructor(e,t){super(new Yt(e,t),"image_in","norm_rect",!1),this.u=[],this.outputCategoryMask=!1,this.outputConfidenceMasks=!0,this.h=new ol,this.A=new E2,oe(this.h,0,3,this.A),oe(e=this.h,0,1,t=new Ge)}get baseOptions(){return $e(this.h,Ge,1)}set baseOptions(e){oe(this.h,0,1,e)}o(e){return e.displayNamesLocale!==void 0?Ae(this.h,2,Vn(e.displayNamesLocale)):"displayNamesLocale"in e&&Ae(this.h,2),"outputCategoryMask"in e&&(this.outputCategoryMask=e.outputCategoryMask??!1),"outputConfidenceMasks"in e&&(this.outputConfidenceMasks=e.outputConfidenceMasks??!0),super.l(e)}L(){Dw(this)}segment(e,t,r){const i=typeof t!="function"?t:{};return this.j=typeof t=="function"?t:r,up(this),Qt(this,e,i),lp(this)}La(e,t,r,i){const a=typeof r!="function"?r:{};return this.j=typeof r=="function"?r:i,up(this),gr(this,e,a,t),lp(this)}Da(){return this.u}m(){var e=new zt;Fe(e,"image_in"),Fe(e,"norm_rect");const t=new Ot;fr(t,I2,this.h);const r=new yt;At(r,2,"mediapipe.tasks.vision.image_segmenter.ImageSegmenterGraph"),Pe(r,"IMAGE:image_in"),Pe(r,"NORM_RECT:norm_rect"),r.o(t),Ut(e,r),us(this,e),this.outputConfidenceMasks&&(Se(e,"confidence_masks"),ye(r,"CONFIDENCE_MASKS:confidence_masks"),Vi(this,"confidence_masks"),this.g.aa("confidence_masks",(i,a)=>{this.confidenceMasks=i.map(n=>Gi(this,n,!0,!this.j)),Q(this,a)}),this.g.attachEmptyPacketListener("confidence_masks",i=>{this.confidenceMasks=[],Q(this,i)})),this.outputCategoryMask&&(Se(e,"category_mask"),ye(r,"CATEGORY_MASK:category_mask"),Vi(this,"category_mask"),this.g.Z("category_mask",(i,a)=>{this.categoryMask=Gi(this,i,!1,!this.j),Q(this,a)}),this.g.attachEmptyPacketListener("category_mask",i=>{this.categoryMask=void 0,Q(this,i)})),Se(e,"quality_scores"),ye(r,"QUALITY_SCORES:quality_scores"),this.g.attachFloatVectorListener("quality_scores",(i,a)=>{this.qualityScores=i,Q(this,a)}),this.g.attachEmptyPacketListener("quality_scores",i=>{this.categoryMask=void 0,Q(this,i)}),e=e.g(),this.setGraph(new Uint8Array(e),!0)}};ft.prototype.getLabels=ft.prototype.Da,ft.prototype.segmentForVideo=ft.prototype.La,ft.prototype.segment=ft.prototype.segment,ft.prototype.setOptions=ft.prototype.o,ft.createFromModelPath=function(e,t){return we(ft,e,{baseOptions:{modelAssetPath:t}})},ft.createFromModelBuffer=function(e,t){return we(ft,e,{baseOptions:{modelAssetBuffer:t}})},ft.createFromOptions=function(e,t){return we(ft,e,t)};var au=class{constructor(e,t,r){this.confidenceMasks=e,this.categoryMask=t,this.qualityScores=r}close(){var e,t;(e=this.confidenceMasks)==null||e.forEach(r=>{r.close()}),(t=this.categoryMask)==null||t.close()}};au.prototype.close=au.prototype.close;var nr=class extends Ct{constructor(e,t){super(new Yt(e,t),"image_in","norm_rect_in",!1),this.outputCategoryMask=!1,this.outputConfidenceMasks=!0,this.h=new ol,this.u=new E2,oe(this.h,0,3,this.u),oe(e=this.h,0,1,t=new Ge)}get baseOptions(){return $e(this.h,Ge,1)}set baseOptions(e){oe(this.h,0,1,e)}o(e){return"outputCategoryMask"in e&&(this.outputCategoryMask=e.outputCategoryMask??!1),"outputConfidenceMasks"in e&&(this.outputConfidenceMasks=e.outputConfidenceMasks??!0),super.l(e)}segment(e,t,r,i){const a=typeof r!="function"?r:{};if(this.j=typeof r=="function"?r:i,this.qualityScores=this.categoryMask=this.confidenceMasks=void 0,r=this.C+1,i=new A2,t.keypoint&&t.scribble)throw Error("Cannot provide both keypoint and scribble.");if(t.keypoint){var n=new Ls;Lr(n,3,Bn(!0),!1),Lr(n,1,xn(t.keypoint.x),0),Lr(n,2,xn(t.keypoint.y),0),In(i,1,Jo,n)}else{if(!t.scribble)throw Error("Must provide either a keypoint or a scribble.");{const o=new Iw;for(n of t.scribble)Lr(t=new Ls,3,Bn(!0),!1),Lr(t,1,xn(n.x),0),Lr(t,2,xn(n.y),0),Lu(o,1,Ls,t);In(i,2,Jo,o)}}this.g.addProtoToStream(i.g(),"mediapipe.tasks.vision.interactive_segmenter.proto.RegionOfInterest","roi_in",r),Qt(this,e,a);e:{try{const o=new au(this.confidenceMasks,this.categoryMask,this.qualityScores);if(!this.j){var s=o;break e}this.j(o)}finally{ls(this)}s=void 0}return s}m(){var e=new zt;Fe(e,"image_in"),Fe(e,"roi_in"),Fe(e,"norm_rect_in");const t=new Ot;fr(t,I2,this.h);const r=new yt;At(r,2,"mediapipe.tasks.vision.interactive_segmenter.InteractiveSegmenterGraphV2"),Pe(r,"IMAGE:image_in"),Pe(r,"ROI:roi_in"),Pe(r,"NORM_RECT:norm_rect_in"),r.o(t),Ut(e,r),us(this,e),this.outputConfidenceMasks&&(Se(e,"confidence_masks"),ye(r,"CONFIDENCE_MASKS:confidence_masks"),Vi(this,"confidence_masks"),this.g.aa("confidence_masks",(i,a)=>{this.confidenceMasks=i.map(n=>Gi(this,n,!0,!this.j)),Q(this,a)}),this.g.attachEmptyPacketListener("confidence_masks",i=>{this.confidenceMasks=[],Q(this,i)})),this.outputCategoryMask&&(Se(e,"category_mask"),ye(r,"CATEGORY_MASK:category_mask"),Vi(this,"category_mask"),this.g.Z("category_mask",(i,a)=>{this.categoryMask=Gi(this,i,!1,!this.j),Q(this,a)}),this.g.attachEmptyPacketListener("category_mask",i=>{this.categoryMask=void 0,Q(this,i)})),Se(e,"quality_scores"),ye(r,"QUALITY_SCORES:quality_scores"),this.g.attachFloatVectorListener("quality_scores",(i,a)=>{this.qualityScores=i,Q(this,a)}),this.g.attachEmptyPacketListener("quality_scores",i=>{this.categoryMask=void 0,Q(this,i)}),e=e.g(),this.setGraph(new Uint8Array(e),!0)}};nr.prototype.segment=nr.prototype.segment,nr.prototype.setOptions=nr.prototype.o,nr.createFromModelPath=function(e,t){return we(nr,e,{baseOptions:{modelAssetPath:t}})},nr.createFromModelBuffer=function(e,t){return we(nr,e,{baseOptions:{modelAssetBuffer:t}})},nr.createFromOptions=function(e,t){return we(nr,e,t)};var Nt=class extends Ct{constructor(e,t){super(new Yt(e,t),"input_frame_gpu","norm_rect",!1),this.j={detections:[]},oe(e=this.h=new C2,0,1,t=new Ge)}get baseOptions(){return $e(this.h,Ge,1)}set baseOptions(e){oe(this.h,0,1,e)}o(e){return e.displayNamesLocale!==void 0?Ae(this.h,2,Vn(e.displayNamesLocale)):"displayNamesLocale"in e&&Ae(this.h,2),e.maxResults!==void 0?Er(this.h,3,e.maxResults):"maxResults"in e&&Ae(this.h,3),e.scoreThreshold!==void 0?ae(this.h,4,e.scoreThreshold):"scoreThreshold"in e&&Ae(this.h,4),e.categoryAllowlist!==void 0?Ia(this.h,5,e.categoryAllowlist):"categoryAllowlist"in e&&Ae(this.h,5),e.categoryDenylist!==void 0?Ia(this.h,6,e.categoryDenylist):"categoryDenylist"in e&&Ae(this.h,6),this.l(e)}F(e,t){return this.j={detections:[]},Qt(this,e,t),this.j}G(e,t,r){return this.j={detections:[]},gr(this,e,r,t),this.j}m(){var e=new zt;Fe(e,"input_frame_gpu"),Fe(e,"norm_rect"),Se(e,"detections");const t=new Ot;fr(t,Aw,this.h);const r=new yt;At(r,2,"mediapipe.tasks.vision.ObjectDetectorGraph"),Pe(r,"IMAGE:input_frame_gpu"),Pe(r,"NORM_RECT:norm_rect"),ye(r,"DETECTIONS:detections"),r.o(t),Ut(e,r),this.g.attachProtoVectorListener("detections",(i,a)=>{for(const n of i)i=o2(n),this.j.detections.push(R2(i));Q(this,a)}),this.g.attachEmptyPacketListener("detections",i=>{Q(this,i)}),e=e.g(),this.setGraph(new Uint8Array(e),!0)}};Nt.prototype.detectForVideo=Nt.prototype.G,Nt.prototype.detect=Nt.prototype.F,Nt.prototype.setOptions=Nt.prototype.o,Nt.createFromModelPath=async function(e,t){return we(Nt,e,{baseOptions:{modelAssetPath:t}})},Nt.createFromModelBuffer=function(e,t){return we(Nt,e,{baseOptions:{modelAssetBuffer:t}})},Nt.createFromOptions=function(e,t){return we(Nt,e,t)};var su=class{constructor(e,t,r){this.landmarks=e,this.worldLandmarks=t,this.segmentationMasks=r}close(){var e;(e=this.segmentationMasks)==null||e.forEach(t=>{t.close()})}};function dp(e){e.landmarks=[],e.worldLandmarks=[],e.segmentationMasks=void 0}function cp(e){try{const t=new su(e.landmarks,e.worldLandmarks,e.segmentationMasks);if(!e.u)return t;e.u(t)}finally{ls(e)}}su.prototype.close=su.prototype.close;var _t=class extends Ct{constructor(e,t){super(new Yt(e,t),"image_in","norm_rect",!1),this.landmarks=[],this.worldLandmarks=[],this.outputSegmentationMasks=!1,oe(e=this.h=new O2,0,1,t=new Ge),this.A=new v2,oe(this.h,0,3,this.A),this.j=new $2,oe(this.h,0,2,this.j),Er(this.j,4,1),ae(this.j,2,.5),ae(this.A,2,.5),ae(this.h,4,.5)}get baseOptions(){return $e(this.h,Ge,1)}set baseOptions(e){oe(this.h,0,1,e)}o(e){return"numPoses"in e&&Er(this.j,4,e.numPoses??1),"minPoseDetectionConfidence"in e&&ae(this.j,2,e.minPoseDetectionConfidence??.5),"minTrackingConfidence"in e&&ae(this.h,4,e.minTrackingConfidence??.5),"minPosePresenceConfidence"in e&&ae(this.A,2,e.minPosePresenceConfidence??.5),"outputSegmentationMasks"in e&&(this.outputSegmentationMasks=e.outputSegmentationMasks??!1),this.l(e)}F(e,t,r){const i=typeof t!="function"?t:{};return this.u=typeof t=="function"?t:r,dp(this),Qt(this,e,i),cp(this)}G(e,t,r,i){const a=typeof r!="function"?r:{};return this.u=typeof r=="function"?r:i,dp(this),gr(this,e,a,t),cp(this)}m(){var e=new zt;Fe(e,"image_in"),Fe(e,"norm_rect"),Se(e,"normalized_landmarks"),Se(e,"world_landmarks"),Se(e,"segmentation_masks");const t=new Ot;fr(t,Cw,this.h);const r=new yt;At(r,2,"mediapipe.tasks.vision.pose_landmarker.PoseLandmarkerGraph"),Pe(r,"IMAGE:image_in"),Pe(r,"NORM_RECT:norm_rect"),ye(r,"NORM_LANDMARKS:normalized_landmarks"),ye(r,"WORLD_LANDMARKS:world_landmarks"),r.o(t),Ut(e,r),us(this,e),this.g.attachProtoVectorListener("normalized_landmarks",(i,a)=>{this.landmarks=[];for(const n of i)i=qn(n),this.landmarks.push(os(i));Q(this,a)}),this.g.attachEmptyPacketListener("normalized_landmarks",i=>{this.landmarks=[],Q(this,i)}),this.g.attachProtoVectorListener("world_landmarks",(i,a)=>{this.worldLandmarks=[];for(const n of i)i=Ri(n),this.worldLandmarks.push(Cn(i));Q(this,a)}),this.g.attachEmptyPacketListener("world_landmarks",i=>{this.worldLandmarks=[],Q(this,i)}),this.outputSegmentationMasks&&(ye(r,"SEGMENTATION_MASK:segmentation_masks"),Vi(this,"segmentation_masks"),this.g.aa("segmentation_masks",(i,a)=>{this.segmentationMasks=i.map(n=>Gi(this,n,!0,!this.u)),Q(this,a)}),this.g.attachEmptyPacketListener("segmentation_masks",i=>{this.segmentationMasks=[],Q(this,i)})),e=e.g(),this.setGraph(new Uint8Array(e),!0)}};_t.prototype.detectForVideo=_t.prototype.G,_t.prototype.detect=_t.prototype.F,_t.prototype.setOptions=_t.prototype.o,_t.createFromModelPath=function(e,t){return we(_t,e,{baseOptions:{modelAssetPath:t}})},_t.createFromModelBuffer=function(e,t){return we(_t,e,{baseOptions:{modelAssetBuffer:t}})},_t.createFromOptions=function(e,t){return we(_t,e,t)},_t.POSE_CONNECTIONS=K2;/*!
 * ONNX Runtime Web v1.22.0
 * Copyright (c) Microsoft Corporation. All rights reserved.
 * Licensed under the MIT License.
 */var yl=Object.defineProperty,Lw=Object.getOwnPropertyDescriptor,Uw=Object.getOwnPropertyNames,Fw=Object.prototype.hasOwnProperty,Vw=(e=>typeof require<"u"?require:typeof Proxy<"u"?new Proxy(e,{get:(t,r)=>(typeof require<"u"?require:t)[r]}):e)(function(e){if(typeof require<"u")return require.apply(this,arguments);throw Error('Dynamic require of "'+e+'" is not supported')}),L=(e,t)=>()=>(e&&(t=e(e=0)),t),sn=(e,t)=>{for(var r in t)yl(e,r,{get:t[r],enumerable:!0})},Ww=(e,t,r,i)=>{if(t&&typeof t=="object"||typeof t=="function")for(let a of Uw(t))!Fw.call(e,a)&&a!==r&&yl(e,a,{get:()=>t[a],enumerable:!(i=Lw(t,a))||i.enumerable});return e},Nn=e=>Ww(yl({},"__esModule",{value:!0}),e),cn,Nr,Ci,pp,X2,Z2=L(()=>{cn=new Map,Nr=[],Ci=(e,t,r)=>{if(t&&typeof t.init=="function"&&typeof t.createInferenceSessionHandler=="function"){let i=cn.get(e);if(i===void 0)cn.set(e,{backend:t,priority:r});else{if(i.priority>r)return;if(i.priority===r&&i.backend!==t)throw new Error(`cannot register backend "${e}" using priority ${r}`)}if(r>=0){let a=Nr.indexOf(e);a!==-1&&Nr.splice(a,1);for(let n=0;n<Nr.length;n++)if(cn.get(Nr[n]).priority<=r){Nr.splice(n,0,e);return}Nr.push(e)}return}throw new TypeError("not a valid backend")},pp=async e=>{let t=cn.get(e);if(!t)return"backend not found.";if(t.initialized)return t.backend;if(t.aborted)return t.error;{let r=!!t.initPromise;try{return r||(t.initPromise=t.backend.init(e)),await t.initPromise,t.initialized=!0,t.backend}catch(i){return r||(t.error=`${i}`,t.aborted=!0),t.error}finally{delete t.initPromise}}},X2=async e=>{let t=e.executionProviders||[],r=t.map(l=>typeof l=="string"?l:l.name),i=r.length===0?Nr:r,a,n=[],s=new Set;for(let l of i){let d=await pp(l);typeof d=="string"?n.push({name:l,err:d}):(a||(a=d),a===d&&s.add(l))}if(!a)throw new Error(`no available backend found. ERR: ${n.map(l=>`[${l.name}] ${l.err}`).join(", ")}`);for(let{name:l,err:d}of n)r.includes(l)&&console.warn(`removing requested execution provider "${l}" from session options because it is not available: ${d}`);let o=t.filter(l=>s.has(typeof l=="string"?l:l.name));return[a,new Proxy(e,{get:(l,d)=>d==="executionProviders"?o:Reflect.get(l,d)})]}}),Gw=L(()=>{Z2()}),Y2,qw=L(()=>{Y2="1.22.0"}),Fs,Pt,Q2=L(()=>{qw(),Fs="warning",Pt={wasm:{},webgl:{},webgpu:{},versions:{common:Y2},set logLevel(e){if(e!==void 0){if(typeof e!="string"||["verbose","info","warning","error","fatal"].indexOf(e)===-1)throw new Error(`Unsupported logging level: ${e}`);Fs=e}},get logLevel(){return Fs}},Object.defineProperty(Pt,"logLevel",{enumerable:!0})}),Ee,Hw=L(()=>{Q2(),Ee=Pt}),J2,eg,jw=L(()=>{J2=(e,t)=>{let r=typeof document<"u"?document.createElement("canvas"):new OffscreenCanvas(1,1);r.width=e.dims[3],r.height=e.dims[2];let i=r.getContext("2d");if(i!=null){let a,n;(t==null?void 0:t.tensorLayout)!==void 0&&t.tensorLayout==="NHWC"?(a=e.dims[2],n=e.dims[3]):(a=e.dims[3],n=e.dims[2]);let s=(t==null?void 0:t.format)!==void 0?t.format:"RGB",o=t==null?void 0:t.norm,l,d;o===void 0||o.mean===void 0?l=[255,255,255,255]:typeof o.mean=="number"?l=[o.mean,o.mean,o.mean,o.mean]:(l=[o.mean[0],o.mean[1],o.mean[2],0],o.mean[3]!==void 0&&(l[3]=o.mean[3])),o===void 0||o.bias===void 0?d=[0,0,0,0]:typeof o.bias=="number"?d=[o.bias,o.bias,o.bias,o.bias]:(d=[o.bias[0],o.bias[1],o.bias[2],0],o.bias[3]!==void 0&&(d[3]=o.bias[3]));let p=n*a,h=0,f=p,g=p*2,_=-1;s==="RGBA"?(h=0,f=p,g=p*2,_=p*3):s==="RGB"?(h=0,f=p,g=p*2):s==="RBG"&&(h=0,g=p,f=p*2);for(let b=0;b<n;b++)for(let x=0;x<a;x++){let $=(e.data[h++]-d[0])*l[0],w=(e.data[f++]-d[1])*l[1],S=(e.data[g++]-d[2])*l[2],k=_===-1?255:(e.data[_++]-d[3])*l[3];i.fillStyle="rgba("+$+","+w+","+S+","+k+")",i.fillRect(x,b,1,1)}if("toDataURL"in r)return r.toDataURL();throw new Error("toDataURL is not supported")}else throw new Error("Can not access image data")},eg=(e,t)=>{let r=typeof document<"u"?document.createElement("canvas").getContext("2d"):new OffscreenCanvas(1,1).getContext("2d"),i;if(r!=null){let a,n,s;(t==null?void 0:t.tensorLayout)!==void 0&&t.tensorLayout==="NHWC"?(a=e.dims[2],n=e.dims[1],s=e.dims[3]):(a=e.dims[3],n=e.dims[2],s=e.dims[1]);let o=t!==void 0&&t.format!==void 0?t.format:"RGB",l=t==null?void 0:t.norm,d,p;l===void 0||l.mean===void 0?d=[255,255,255,255]:typeof l.mean=="number"?d=[l.mean,l.mean,l.mean,l.mean]:(d=[l.mean[0],l.mean[1],l.mean[2],255],l.mean[3]!==void 0&&(d[3]=l.mean[3])),l===void 0||l.bias===void 0?p=[0,0,0,0]:typeof l.bias=="number"?p=[l.bias,l.bias,l.bias,l.bias]:(p=[l.bias[0],l.bias[1],l.bias[2],0],l.bias[3]!==void 0&&(p[3]=l.bias[3]));let h=n*a;if(t!==void 0&&(t.format!==void 0&&s===4&&t.format!=="RGBA"||s===3&&t.format!=="RGB"&&t.format!=="BGR"))throw new Error("Tensor format doesn't match input tensor dims");let f=4,g=0,_=1,b=2,x=3,$=0,w=h,S=h*2,k=-1;o==="RGBA"?($=0,w=h,S=h*2,k=h*3):o==="RGB"?($=0,w=h,S=h*2):o==="RBG"&&($=0,S=h,w=h*2),i=r.createImageData(a,n);for(let E=0;E<n*a;g+=f,_+=f,b+=f,x+=f,E++)i.data[g]=(e.data[$++]-p[0])*d[0],i.data[_]=(e.data[w++]-p[1])*d[1],i.data[b]=(e.data[S++]-p[2])*d[2],i.data[x]=k===-1?255:(e.data[k++]-p[3])*d[3]}else throw new Error("Can not access image data");return i}}),la,tg,rg,ig,ng,ag,Kw=L(()=>{bl(),la=(e,t)=>{if(e===void 0)throw new Error("Image buffer must be defined");if(t.height===void 0||t.width===void 0)throw new Error("Image height and width must be defined");if(t.tensorLayout==="NHWC")throw new Error("NHWC Tensor layout is not supported yet");let{height:r,width:i}=t,a=t.norm??{mean:255,bias:0},n,s;typeof a.mean=="number"?n=[a.mean,a.mean,a.mean,a.mean]:n=[a.mean[0],a.mean[1],a.mean[2],a.mean[3]??255],typeof a.bias=="number"?s=[a.bias,a.bias,a.bias,a.bias]:s=[a.bias[0],a.bias[1],a.bias[2],a.bias[3]??0];let o=t.format!==void 0?t.format:"RGBA",l=t.tensorFormat!==void 0&&t.tensorFormat!==void 0?t.tensorFormat:"RGB",d=r*i,p=l==="RGBA"?new Float32Array(d*4):new Float32Array(d*3),h=4,f=0,g=1,_=2,b=3,x=0,$=d,w=d*2,S=-1;o==="RGB"&&(h=3,f=0,g=1,_=2,b=-1),l==="RGBA"?S=d*3:l==="RBG"?(x=0,w=d,$=d*2):l==="BGR"&&(w=0,$=d,x=d*2);for(let k=0;k<d;k++,f+=h,_+=h,g+=h,b+=h)p[x++]=(e[f]+s[0])/n[0],p[$++]=(e[g]+s[1])/n[1],p[w++]=(e[_]+s[2])/n[2],S!==-1&&b!==-1&&(p[S++]=(e[b]+s[3])/n[3]);return l==="RGBA"?new xt("float32",p,[1,4,r,i]):new xt("float32",p,[1,3,r,i])},tg=async(e,t)=>{let r=typeof HTMLImageElement<"u"&&e instanceof HTMLImageElement,i=typeof ImageData<"u"&&e instanceof ImageData,a=typeof ImageBitmap<"u"&&e instanceof ImageBitmap,n=typeof e=="string",s,o=t??{},l=()=>{if(typeof document<"u")return document.createElement("canvas");if(typeof OffscreenCanvas<"u")return new OffscreenCanvas(1,1);throw new Error("Canvas is not supported")},d=p=>typeof HTMLCanvasElement<"u"&&p instanceof HTMLCanvasElement||p instanceof OffscreenCanvas?p.getContext("2d"):null;if(r){let p=l();p.width=e.width,p.height=e.height;let h=d(p);if(h!=null){let f=e.height,g=e.width;if(t!==void 0&&t.resizedHeight!==void 0&&t.resizedWidth!==void 0&&(f=t.resizedHeight,g=t.resizedWidth),t!==void 0){if(o=t,t.tensorFormat!==void 0)throw new Error("Image input config format must be RGBA for HTMLImageElement");o.tensorFormat="RGBA",o.height=f,o.width=g}else o.tensorFormat="RGBA",o.height=f,o.width=g;h.drawImage(e,0,0),s=h.getImageData(0,0,g,f).data}else throw new Error("Can not access image data")}else if(i){let p,h;if(t!==void 0&&t.resizedWidth!==void 0&&t.resizedHeight!==void 0?(p=t.resizedHeight,h=t.resizedWidth):(p=e.height,h=e.width),t!==void 0&&(o=t),o.format="RGBA",o.height=p,o.width=h,t!==void 0){let f=l();f.width=h,f.height=p;let g=d(f);if(g!=null)g.putImageData(e,0,0),s=g.getImageData(0,0,h,p).data;else throw new Error("Can not access image data")}else s=e.data}else if(a){if(t===void 0)throw new Error("Please provide image config with format for Imagebitmap");let p=l();p.width=e.width,p.height=e.height;let h=d(p);if(h!=null){let f=e.height,g=e.width;return h.drawImage(e,0,0,g,f),s=h.getImageData(0,0,g,f).data,o.height=f,o.width=g,la(s,o)}else throw new Error("Can not access image data")}else{if(n)return new Promise((p,h)=>{let f=l(),g=d(f);if(!e||!g)return h();let _=new Image;_.crossOrigin="Anonymous",_.src=e,_.onload=()=>{f.width=_.width,f.height=_.height,g.drawImage(_,0,0,f.width,f.height);let b=g.getImageData(0,0,f.width,f.height);o.height=f.height,o.width=f.width,p(la(b.data,o))}});throw new Error("Input data provided is not supported - aborted tensor creation")}if(s!==void 0)return la(s,o);throw new Error("Input data provided is not supported - aborted tensor creation")},rg=(e,t)=>{let{width:r,height:i,download:a,dispose:n}=t,s=[1,i,r,4];return new xt({location:"texture",type:"float32",texture:e,dims:s,download:a,dispose:n})},ig=(e,t)=>{let{dataType:r,dims:i,download:a,dispose:n}=t;return new xt({location:"gpu-buffer",type:r??"float32",gpuBuffer:e,dims:i,download:a,dispose:n})},ng=(e,t)=>{let{dataType:r,dims:i,download:a,dispose:n}=t;return new xt({location:"ml-tensor",type:r??"float32",mlTensor:e,dims:i,download:a,dispose:n})},ag=(e,t,r)=>new xt({location:"cpu-pinned",type:e,data:t,dims:r??[t.length]})}),ti,kn,Vs,sg,Xw=L(()=>{ti=new Map([["float32",Float32Array],["uint8",Uint8Array],["int8",Int8Array],["uint16",Uint16Array],["int16",Int16Array],["int32",Int32Array],["bool",Uint8Array],["float64",Float64Array],["uint32",Uint32Array],["int4",Uint8Array],["uint4",Uint8Array]]),kn=new Map([[Float32Array,"float32"],[Uint8Array,"uint8"],[Int8Array,"int8"],[Uint16Array,"uint16"],[Int16Array,"int16"],[Int32Array,"int32"],[Float64Array,"float64"],[Uint32Array,"uint32"]]),Vs=!1,sg=()=>{if(!Vs){Vs=!0;let e=typeof BigInt64Array<"u"&&BigInt64Array.from,t=typeof BigUint64Array<"u"&&BigUint64Array.from,r=globalThis.Float16Array,i=typeof r<"u"&&r.from;e&&(ti.set("int64",BigInt64Array),kn.set(BigInt64Array,"int64")),t&&(ti.set("uint64",BigUint64Array),kn.set(BigUint64Array,"uint64")),i?(ti.set("float16",r),kn.set(r,"float16")):ti.set("float16",Uint16Array)}}}),og,ug,Zw=L(()=>{bl(),og=e=>{let t=1;for(let r=0;r<e.length;r++){let i=e[r];if(typeof i!="number"||!Number.isSafeInteger(i))throw new TypeError(`dims[${r}] must be an integer, got: ${i}`);if(i<0)throw new RangeError(`dims[${r}] must be a non-negative integer, got: ${i}`);t*=i}return t},ug=(e,t)=>{switch(e.location){case"cpu":return new xt(e.type,e.data,t);case"cpu-pinned":return new xt({location:"cpu-pinned",data:e.data,type:e.type,dims:t});case"texture":return new xt({location:"texture",texture:e.texture,type:e.type,dims:t});case"gpu-buffer":return new xt({location:"gpu-buffer",gpuBuffer:e.gpuBuffer,type:e.type,dims:t});case"ml-tensor":return new xt({location:"ml-tensor",mlTensor:e.mlTensor,type:e.type,dims:t});default:throw new Error(`tensorReshape: tensor location ${e.location} is not supported`)}}}),xt,bl=L(()=>{jw(),Kw(),Xw(),Zw(),xt=class{constructor(e,t,r){sg();let i,a;if(typeof e=="object"&&"location"in e)switch(this.dataLocation=e.location,i=e.type,a=e.dims,e.location){case"cpu-pinned":{let s=ti.get(i);if(!s)throw new TypeError(`unsupported type "${i}" to create tensor from pinned buffer`);if(!(e.data instanceof s))throw new TypeError(`buffer should be of type ${s.name}`);this.cpuData=e.data;break}case"texture":{if(i!=="float32")throw new TypeError(`unsupported type "${i}" to create tensor from texture`);this.gpuTextureData=e.texture,this.downloader=e.download,this.disposer=e.dispose;break}case"gpu-buffer":{if(i!=="float32"&&i!=="float16"&&i!=="int32"&&i!=="int64"&&i!=="uint32"&&i!=="uint8"&&i!=="bool"&&i!=="uint4"&&i!=="int4")throw new TypeError(`unsupported type "${i}" to create tensor from gpu buffer`);this.gpuBufferData=e.gpuBuffer,this.downloader=e.download,this.disposer=e.dispose;break}case"ml-tensor":{if(i!=="float32"&&i!=="float16"&&i!=="int32"&&i!=="int64"&&i!=="uint32"&&i!=="uint64"&&i!=="int8"&&i!=="uint8"&&i!=="bool"&&i!=="uint4"&&i!=="int4")throw new TypeError(`unsupported type "${i}" to create tensor from MLTensor`);this.mlTensorData=e.mlTensor,this.downloader=e.download,this.disposer=e.dispose;break}default:throw new Error(`Tensor constructor: unsupported location '${this.dataLocation}'`)}else{let s,o;if(typeof e=="string")if(i=e,o=r,e==="string"){if(!Array.isArray(t))throw new TypeError("A string tensor's data must be a string array.");s=t}else{let l=ti.get(e);if(l===void 0)throw new TypeError(`Unsupported tensor type: ${e}.`);if(Array.isArray(t)){if(e==="float16"&&l===Uint16Array||e==="uint4"||e==="int4")throw new TypeError(`Creating a ${e} tensor from number array is not supported. Please use ${l.name} as data.`);e==="uint64"||e==="int64"?s=l.from(t,BigInt):s=l.from(t)}else if(t instanceof l)s=t;else if(t instanceof Uint8ClampedArray)if(e==="uint8")s=Uint8Array.from(t);else throw new TypeError("A Uint8ClampedArray tensor's data must be type of uint8");else if(e==="float16"&&t instanceof Uint16Array&&l!==Uint16Array)s=new globalThis.Float16Array(t.buffer,t.byteOffset,t.length);else throw new TypeError(`A ${i} tensor's data must be type of ${l}`)}else if(o=t,Array.isArray(e)){if(e.length===0)throw new TypeError("Tensor type cannot be inferred from an empty array.");let l=typeof e[0];if(l==="string")i="string",s=e;else if(l==="boolean")i="bool",s=Uint8Array.from(e);else throw new TypeError(`Invalid element type of data array: ${l}.`)}else if(e instanceof Uint8ClampedArray)i="uint8",s=Uint8Array.from(e);else{let l=kn.get(e.constructor);if(l===void 0)throw new TypeError(`Unsupported type for tensor data: ${e.constructor}.`);i=l,s=e}if(o===void 0)o=[s.length];else if(!Array.isArray(o))throw new TypeError("A tensor's dims must be a number array");a=o,this.cpuData=s,this.dataLocation="cpu"}let n=og(a);if(this.cpuData&&n!==this.cpuData.length&&!((i==="uint4"||i==="int4")&&Math.ceil(n/2)===this.cpuData.length))throw new Error(`Tensor's size(${n}) does not match data length(${this.cpuData.length}).`);this.type=i,this.dims=a,this.size=n}static async fromImage(e,t){return tg(e,t)}static fromTexture(e,t){return rg(e,t)}static fromGpuBuffer(e,t){return ig(e,t)}static fromMLTensor(e,t){return ng(e,t)}static fromPinnedBuffer(e,t,r){return ag(e,t,r)}toDataURL(e){return J2(this,e)}toImageData(e){return eg(this,e)}get data(){if(this.ensureValid(),!this.cpuData)throw new Error("The data is not on CPU. Use `getData()` to download GPU data to CPU, or use `texture` or `gpuBuffer` property to access the GPU data directly.");return this.cpuData}get location(){return this.dataLocation}get texture(){if(this.ensureValid(),!this.gpuTextureData)throw new Error("The data is not stored as a WebGL texture.");return this.gpuTextureData}get gpuBuffer(){if(this.ensureValid(),!this.gpuBufferData)throw new Error("The data is not stored as a WebGPU buffer.");return this.gpuBufferData}get mlTensor(){if(this.ensureValid(),!this.mlTensorData)throw new Error("The data is not stored as a WebNN MLTensor.");return this.mlTensorData}async getData(e){switch(this.ensureValid(),this.dataLocation){case"cpu":case"cpu-pinned":return this.data;case"texture":case"gpu-buffer":case"ml-tensor":{if(!this.downloader)throw new Error("The current tensor is not created with a specified data downloader.");if(this.isDownloading)throw new Error("The current tensor is being downloaded.");try{this.isDownloading=!0;let t=await this.downloader();return this.downloader=void 0,this.dataLocation="cpu",this.cpuData=t,e&&this.disposer&&(this.disposer(),this.disposer=void 0),t}finally{this.isDownloading=!1}}default:throw new Error(`cannot get data from location: ${this.dataLocation}`)}}dispose(){if(this.isDownloading)throw new Error("The current tensor is being downloaded.");this.disposer&&(this.disposer(),this.disposer=void 0),this.cpuData=void 0,this.gpuTextureData=void 0,this.gpuBufferData=void 0,this.mlTensorData=void 0,this.downloader=void 0,this.isDownloading=void 0,this.dataLocation="none"}ensureValid(){if(this.dataLocation==="none")throw new Error("The tensor is disposed.")}reshape(e){if(this.ensureValid(),this.downloader||this.disposer)throw new Error("Cannot reshape a tensor that owns GPU resource.");return ug(this,e)}}}),kt,lg=L(()=>{bl(),kt=xt}),Ra,Ws,cr,Xt,dg=L(()=>{Q2(),Ra=(e,t)=>{(typeof Pt.trace>"u"?!Pt.wasm.trace:!Pt.trace)||console.timeStamp(`${e}::ORT::${t}`)},Ws=(e,t)=>{var a;let r=((a=new Error().stack)==null?void 0:a.split(/\r\n|\r|\n/g))||[],i=!1;for(let n=0;n<r.length;n++){if(i&&!r[n].includes("TRACE_FUNC")){let s=`FUNC_${e}::${r[n].trim().split(" ")[1]}`;t&&(s+=`::${t}`),Ra("CPU",s);return}r[n].includes("TRACE_FUNC")&&(i=!0)}},cr=e=>{(typeof Pt.trace>"u"?!Pt.wasm.trace:!Pt.trace)||Ws("BEGIN",e)},Xt=e=>{(typeof Pt.trace>"u"?!Pt.wasm.trace:!Pt.trace)||Ws("END",e)}}),cg,Yw=L(()=>{Z2(),lg(),dg(),cg=class pg{constructor(t){this.handler=t}async run(t,r,i){cr();let a={},n={};if(typeof t!="object"||t===null||t instanceof kt||Array.isArray(t))throw new TypeError("'feeds' must be an object that use input names as keys and OnnxValue as corresponding values.");let s=!0;if(typeof r=="object"){if(r===null)throw new TypeError("Unexpected argument[1]: cannot be null.");if(r instanceof kt)throw new TypeError("'fetches' cannot be a Tensor");if(Array.isArray(r)){if(r.length===0)throw new TypeError("'fetches' cannot be an empty array.");s=!1;for(let d of r){if(typeof d!="string")throw new TypeError("'fetches' must be a string array or an object.");if(this.outputNames.indexOf(d)===-1)throw new RangeError(`'fetches' contains invalid output name: ${d}.`);a[d]=null}if(typeof i=="object"&&i!==null)n=i;else if(typeof i<"u")throw new TypeError("'options' must be an object.")}else{let d=!1,p=Object.getOwnPropertyNames(r);for(let h of this.outputNames)if(p.indexOf(h)!==-1){let f=r[h];(f===null||f instanceof kt)&&(d=!0,s=!1,a[h]=f)}if(d){if(typeof i=="object"&&i!==null)n=i;else if(typeof i<"u")throw new TypeError("'options' must be an object.")}else n=r}}else if(typeof r<"u")throw new TypeError("Unexpected argument[1]: must be 'fetches' or 'options'.");for(let d of this.inputNames)if(typeof t[d]>"u")throw new Error(`input '${d}' is missing in 'feeds'.`);if(s)for(let d of this.outputNames)a[d]=null;let o=await this.handler.run(t,a,n),l={};for(let d in o)if(Object.hasOwnProperty.call(o,d)){let p=o[d];p instanceof kt?l[d]=p:l[d]=new kt(p.type,p.data,p.dims)}return Xt(),l}async release(){return this.handler.dispose()}static async create(t,r,i,a){cr();let n,s={};if(typeof t=="string"){if(n=t,typeof r=="object"&&r!==null)s=r;else if(typeof r<"u")throw new TypeError("'options' must be an object.")}else if(t instanceof Uint8Array){if(n=t,typeof r=="object"&&r!==null)s=r;else if(typeof r<"u")throw new TypeError("'options' must be an object.")}else if(t instanceof ArrayBuffer||typeof SharedArrayBuffer<"u"&&t instanceof SharedArrayBuffer){let p=t,h=0,f=t.byteLength;if(typeof r=="object"&&r!==null)s=r;else if(typeof r=="number"){if(h=r,!Number.isSafeInteger(h))throw new RangeError("'byteOffset' must be an integer.");if(h<0||h>=p.byteLength)throw new RangeError(`'byteOffset' is out of range [0, ${p.byteLength}).`);if(f=t.byteLength-h,typeof i=="number"){if(f=i,!Number.isSafeInteger(f))throw new RangeError("'byteLength' must be an integer.");if(f<=0||h+f>p.byteLength)throw new RangeError(`'byteLength' is out of range (0, ${p.byteLength-h}].`);if(typeof a=="object"&&a!==null)s=a;else if(typeof a<"u")throw new TypeError("'options' must be an object.")}else if(typeof i<"u")throw new TypeError("'byteLength' must be a number.")}else if(typeof r<"u")throw new TypeError("'options' must be an object.");n=new Uint8Array(p,h,f)}else throw new TypeError("Unexpected argument[0]: must be 'path' or 'buffer'.");let[o,l]=await X2(s),d=await o.createInferenceSessionHandler(n,l);return Xt(),new pg(d)}startProfiling(){this.handler.startProfiling()}endProfiling(){this.handler.endProfiling()}get inputNames(){return this.handler.inputNames}get outputNames(){return this.handler.outputNames}get inputMetadata(){return this.handler.inputMetadata}get outputMetadata(){return this.handler.outputMetadata}}}),wl,Qw=L(()=>{Yw(),wl=cg}),Jw=L(()=>{}),e4=L(()=>{}),t4=L(()=>{}),r4=L(()=>{}),i4={};sn(i4,{InferenceSession:()=>wl,TRACE:()=>Ra,TRACE_FUNC_BEGIN:()=>cr,TRACE_FUNC_END:()=>Xt,Tensor:()=>kt,env:()=>Ee,registerBackend:()=>Ci});var Jt=L(()=>{Gw(),Hw(),Qw(),lg(),Jw(),e4(),dg(),t4(),r4()}),$l=L(()=>{}),hg={};sn(hg,{default:()=>fg});var Gs,qs,fg,n4=L(()=>{var e;b_(),wi(),vl(),Gs="ort-wasm-proxy-worker",qs=((e=globalThis.self)==null?void 0:e.name)===Gs,qs&&(self.onmessage=t=>{let{type:r,in:i}=t.data;try{switch(r){case"init-wasm":xl(i.wasm).then(()=>{Ul(i).then(()=>{postMessage({type:r})},a=>{postMessage({type:r,err:a})})},a=>{postMessage({type:r,err:a})});break;case"init-ep":{let{epName:a,env:n}=i;Fl(n,a).then(()=>{postMessage({type:r})},s=>{postMessage({type:r,err:s})});break}case"copy-from":{let{buffer:a}=i,n=Ua(a);postMessage({type:r,out:n});break}case"create":{let{model:a,options:n}=i;Vl(a,n).then(s=>{postMessage({type:r,out:s})},s=>{postMessage({type:r,err:s})});break}case"release":Wl(i),postMessage({type:r});break;case"run":{let{sessionId:a,inputIndices:n,inputs:s,outputIndices:o,options:l}=i;Gl(a,n,s,o,new Array(o.length).fill(null),l).then(d=>{d.some(p=>p[3]!=="cpu")?postMessage({type:r,err:"Proxy does not support non-cpu tensor location."}):postMessage({type:r,out:d},Hl([...s,...d]))},d=>{postMessage({type:r,err:d})});break}case"end-profiling":ql(i),postMessage({type:r});break;default:}}catch(a){postMessage({type:r,err:a})}}),fg=qs?null:t=>new Worker(t??vt,{type:"module",name:Gs})}),mg={};sn(mg,{default:()=>gg});var Hs,js,gg,hp,a4=L(()=>{var e,t;js=(Hs=import.meta.url,async function(r={}){var oc;var i,a,n=r,s=new Promise((u,c)=>{i=u,a=c}),o=typeof window=="object",l=typeof WorkerGlobalScope<"u",d=l&&((oc=self.name)==null?void 0:oc.startsWith("em-pthread"));n.mountExternalData=(u,c)=>{u.startsWith("./")&&(u=u.substring(2)),(n.Fb||(n.Fb=new Map)).set(u,c)},n.unmountExternalData=()=>{delete n.Fb};var p=globalThis.SharedArrayBuffer??new WebAssembly.Memory({initial:0,maximum:0,qc:!0}).buffer.constructor;let h=u=>async(...c)=>{var m;try{if(n.Gb)throw Error("Session already started");let y=n.Gb={ec:c[0],errors:[]},v=await u(...c);if(n.Gb!==y)throw Error("Session mismatch");(m=n.Kb)==null||m.flush();let T=y.errors;if(0<T.length){let B=await Promise.all(T);if(B=B.filter(P=>P),0<B.length)throw Error(B.join(`
`))}return v}finally{n.Gb=null}};n.jsepInit=(u,c)=>{if(u==="webgpu"){[n.Kb,n.Vb,n.Zb,n.Lb,n.Yb,n.kb,n.$b,n.bc,n.Wb,n.Xb,n.ac]=c;let m=n.Kb;n.jsepRegisterBuffer=(y,v,T,B)=>m.registerBuffer(y,v,T,B),n.jsepGetBuffer=y=>m.getBuffer(y),n.jsepCreateDownloader=(y,v,T)=>m.createDownloader(y,v,T),n.jsepOnCreateSession=y=>{m.onCreateSession(y)},n.jsepOnReleaseSession=y=>{m.onReleaseSession(y)},n.jsepOnRunStart=y=>m.onRunStart(y),n.cc=(y,v)=>{m.upload(y,v)}}else if(u==="webnn"){let m=c[0];[n.oc,n.Ob,n.webnnEnsureTensor,n.Pb,n.webnnDownloadTensor]=c.slice(1),n.webnnReleaseTensorId=n.Ob,n.webnnUploadTensor=n.Pb,n.webnnOnRunStart=y=>m.onRunStart(y),n.webnnOnRunEnd=m.onRunEnd.bind(m),n.webnnRegisterMLContext=(y,v)=>{m.registerMLContext(y,v)},n.webnnOnReleaseSession=y=>{m.onReleaseSession(y)},n.webnnCreateMLTensorDownloader=(y,v)=>m.createMLTensorDownloader(y,v),n.webnnRegisterMLTensor=(y,v,T,B)=>m.registerMLTensor(y,v,T,B),n.webnnCreateMLContext=y=>m.createMLContext(y),n.webnnRegisterMLConstant=(y,v,T,B,P,W)=>m.registerMLConstant(y,v,T,B,P,n.Fb,W),n.webnnRegisterGraphInput=m.registerGraphInput.bind(m),n.webnnIsGraphInput=m.isGraphInput.bind(m),n.webnnRegisterGraphOutput=m.registerGraphOutput.bind(m),n.webnnIsGraphOutput=m.isGraphOutput.bind(m),n.webnnCreateTemporaryTensor=m.createTemporaryTensor.bind(m),n.webnnIsGraphInputOutputTypeSupported=m.isGraphInputOutputTypeSupported.bind(m)}};let f=()=>{let u=(c,m,y)=>(...v)=>{let T=tr,B=m==null?void 0:m();v=c(...v);let P=m==null?void 0:m();return B!==P&&(c=P,y(B),m=y=null),tr!=T?new Promise((W,Y)=>{ks={resolve:W,reject:Y}}):v};(()=>{for(let c of["_OrtAppendExecutionProvider","_OrtCreateSession","_OrtRun","_OrtRunWithBinding","_OrtBindInput"])n[c]=u(n[c],()=>n[c],m=>n[c]=m)})(),h!==void 0&&(n._OrtRun=h(n._OrtRun),n._OrtRunWithBinding=h(n._OrtRunWithBinding)),f=void 0};n.asyncInit=()=>{f==null||f()};var g,_,b=Object.assign({},n),x=(u,c)=>{throw c},$="";(o||l)&&(l?$=self.location.href:typeof document<"u"&&document.currentScript&&($=document.currentScript.src),Hs&&($=Hs),$=$.startsWith("blob:")?"":$.slice(0,$.replace(/[?#].*/,"").lastIndexOf("/")+1),l&&(_=u=>{var c=new XMLHttpRequest;return c.open("GET",u,!1),c.responseType="arraybuffer",c.send(null),new Uint8Array(c.response)}),g=async u=>{if(R(u))return new Promise((m,y)=>{var v=new XMLHttpRequest;v.open("GET",u,!0),v.responseType="arraybuffer",v.onload=()=>{v.status==200||v.status==0&&v.response?m(v.response):y(v.status)},v.onerror=y,v.send(null)});var c=await fetch(u,{credentials:"same-origin"});if(c.ok)return c.arrayBuffer();throw Error(c.status+" : "+c.url)});var w=console.log.bind(console),S=console.error.bind(console),k=w,E=S;Object.assign(n,b),b=null;var I,A,C,z,U,X,q,H,pe,ue,G,le,j,F=n.wasmBinary,fe=!1,R=u=>u.startsWith("file://");function D(){return I.buffer!=z.buffer&&xe(),z}function V(){return I.buffer!=z.buffer&&xe(),U}function ne(){return I.buffer!=z.buffer&&xe(),X}function Re(){return I.buffer!=z.buffer&&xe(),q}function N(){return I.buffer!=z.buffer&&xe(),H}function ve(){return I.buffer!=z.buffer&&xe(),pe}function vi(){return I.buffer!=z.buffer&&xe(),ue}function ct(){return I.buffer!=z.buffer&&xe(),j}if(d){let u=function(c){try{var m=c.data,y=m.Cb;if(y==="load"){let v=[];self.onmessage=T=>v.push(T),self.startWorker=()=>{postMessage({Cb:"loaded"});for(let T of v)u(T);self.onmessage=u};for(let T of m.Sb)n[T]&&!n[T].proxy||(n[T]=(...B)=>{postMessage({Cb:"callHandler",Rb:T,args:B})},T=="print"&&(k=n[T]),T=="printErr"&&(E=n[T]));I=m.lc,xe(),Ft(m.mc)}else if(y==="run"){B_(m.Bb),Is(m.Bb,0,0,1,0,0),td(),vs(m.Bb),_r||(Xd(),_r=!0);try{M_(m.hc,m.Ib)}catch(v){if(v!="unwind")throw v}}else m.target!=="setimmediate"&&(y==="checkMailbox"?_r&&Hn():y&&(E(`worker: received unknown command ${y}`),E(m)))}catch(v){throw Zd(),v}};var Ft,_r=!1;E=function(...c){c=c.join(" "),console.error(c)},self.alert=function(...c){postMessage({Cb:"alert",text:c.join(" "),jc:ea()})},self.onunhandledrejection=c=>{throw c.reason||c},self.onmessage=u}function xe(){var u=I.buffer;n.HEAP8=z=new Int8Array(u),n.HEAP16=X=new Int16Array(u),n.HEAPU8=U=new Uint8Array(u),n.HEAPU16=q=new Uint16Array(u),n.HEAP32=H=new Int32Array(u),n.HEAPU32=pe=new Uint32Array(u),n.HEAPF32=ue=new Float32Array(u),n.HEAPF64=j=new Float64Array(u),n.HEAP64=G=new BigInt64Array(u),n.HEAPU64=le=new BigUint64Array(u)}function Be(){d?startWorker(n):ee.Da()}d||(I=new WebAssembly.Memory({initial:256,maximum:65536,shared:!0}),xe());var bt,jr=0,Kr=null;function Kl(){if(--jr==0&&Kr){var u=Kr;Kr=null,u()}}function Ir(u){throw E(u="Aborted("+u+")"),fe=!0,u=new WebAssembly.RuntimeError(u+". Build with -sASSERTIONS for more info."),a(u),u}function Xl(){return{a:{L:R_,Aa:z_,b:P_,$:ad,A:ud,pa:ld,X:cd,Z:pd,qa:hd,na:fd,ga:md,ma:gd,J:_d,Y:yd,V:bd,oa:wd,W:$d,va:D_,E:L_,Q:U_,O:V_,D:G_,v:q_,r:H_,P:j_,z:ey,R:ty,ja:ry,T:iy,aa:ny,M:ay,F:sy,ia:vs,sa:oy,t:uy,Ca:ly,w:py,o:hy,m:my,c:bs,Ba:gy,n:_y,j:wy,u:$y,p:vy,f:xy,s:ky,l:Sy,e:Ey,k:Ty,h:Iy,g:Ay,d:Cy,da:Oy,ea:zy,fa:Ry,ba:Md,ca:Nd,N:Pd,xa:My,ua:Py,i:Dy,C:Ly,G:Uy,ta:Ny,x:Fy,ra:Vy,U:Wy,q:By,y:Gy,K:qy,S:Hy,za:jy,ya:Ky,ka:Fd,la:Vd,_:ms,B:Wd,I:Gd,ha:qd,H:Hd,a:I,wa:fs}}}var cs={840156:(u,c,m,y,v)=>{if(n===void 0||!n.Fb)return 1;if((u=qe(Number(u>>>0))).startsWith("./")&&(u=u.substring(2)),!(u=n.Fb.get(u)))return 2;if(c=Number(c>>>0),m=Number(m>>>0),y=Number(y>>>0),c+m>u.byteLength)return 3;try{let T=u.subarray(c,c+m);switch(v){case 0:V().set(T,y>>>0);break;case 1:n.nc?n.nc(y,T):n.cc(y,T);break;default:return 4}return 0}catch{return 4}},840980:(u,c,m)=>{n.Pb(u,V().subarray(c>>>0,c+m>>>0))},841044:()=>n.oc(),841086:u=>{n.Ob(u)},841123:()=>{n.Wb()},841154:()=>{n.Xb()},841183:()=>{n.ac()},841208:u=>n.Vb(u),841241:u=>n.Zb(u),841273:(u,c,m)=>{n.Lb(Number(u),Number(c),Number(m),!0)},841336:(u,c,m)=>{n.Lb(Number(u),Number(c),Number(m))},841393:()=>typeof wasmOffsetConverter<"u",841450:u=>{n.kb("Abs",u,void 0)},841501:u=>{n.kb("Neg",u,void 0)},841552:u=>{n.kb("Floor",u,void 0)},841605:u=>{n.kb("Ceil",u,void 0)},841657:u=>{n.kb("Reciprocal",u,void 0)},841715:u=>{n.kb("Sqrt",u,void 0)},841767:u=>{n.kb("Exp",u,void 0)},841818:u=>{n.kb("Erf",u,void 0)},841869:u=>{n.kb("Sigmoid",u,void 0)},841924:(u,c,m)=>{n.kb("HardSigmoid",u,{alpha:c,beta:m})},842003:u=>{n.kb("Log",u,void 0)},842054:u=>{n.kb("Sin",u,void 0)},842105:u=>{n.kb("Cos",u,void 0)},842156:u=>{n.kb("Tan",u,void 0)},842207:u=>{n.kb("Asin",u,void 0)},842259:u=>{n.kb("Acos",u,void 0)},842311:u=>{n.kb("Atan",u,void 0)},842363:u=>{n.kb("Sinh",u,void 0)},842415:u=>{n.kb("Cosh",u,void 0)},842467:u=>{n.kb("Asinh",u,void 0)},842520:u=>{n.kb("Acosh",u,void 0)},842573:u=>{n.kb("Atanh",u,void 0)},842626:u=>{n.kb("Tanh",u,void 0)},842678:u=>{n.kb("Not",u,void 0)},842729:(u,c,m)=>{n.kb("Clip",u,{min:c,max:m})},842798:u=>{n.kb("Clip",u,void 0)},842850:(u,c)=>{n.kb("Elu",u,{alpha:c})},842908:u=>{n.kb("Gelu",u,void 0)},842960:u=>{n.kb("Relu",u,void 0)},843012:(u,c)=>{n.kb("LeakyRelu",u,{alpha:c})},843076:(u,c)=>{n.kb("ThresholdedRelu",u,{alpha:c})},843146:(u,c)=>{n.kb("Cast",u,{to:c})},843204:u=>{n.kb("Add",u,void 0)},843255:u=>{n.kb("Sub",u,void 0)},843306:u=>{n.kb("Mul",u,void 0)},843357:u=>{n.kb("Div",u,void 0)},843408:u=>{n.kb("Pow",u,void 0)},843459:u=>{n.kb("Equal",u,void 0)},843512:u=>{n.kb("Greater",u,void 0)},843567:u=>{n.kb("GreaterOrEqual",u,void 0)},843629:u=>{n.kb("Less",u,void 0)},843681:u=>{n.kb("LessOrEqual",u,void 0)},843740:(u,c,m,y,v)=>{n.kb("ReduceMean",u,{keepDims:!!c,noopWithEmptyAxes:!!m,axes:y?Array.from(N().subarray(Number(y)>>>0,Number(v)>>>0)):[]})},843915:(u,c,m,y,v)=>{n.kb("ReduceMax",u,{keepDims:!!c,noopWithEmptyAxes:!!m,axes:y?Array.from(N().subarray(Number(y)>>>0,Number(v)>>>0)):[]})},844089:(u,c,m,y,v)=>{n.kb("ReduceMin",u,{keepDims:!!c,noopWithEmptyAxes:!!m,axes:y?Array.from(N().subarray(Number(y)>>>0,Number(v)>>>0)):[]})},844263:(u,c,m,y,v)=>{n.kb("ReduceProd",u,{keepDims:!!c,noopWithEmptyAxes:!!m,axes:y?Array.from(N().subarray(Number(y)>>>0,Number(v)>>>0)):[]})},844438:(u,c,m,y,v)=>{n.kb("ReduceSum",u,{keepDims:!!c,noopWithEmptyAxes:!!m,axes:y?Array.from(N().subarray(Number(y)>>>0,Number(v)>>>0)):[]})},844612:(u,c,m,y,v)=>{n.kb("ReduceL1",u,{keepDims:!!c,noopWithEmptyAxes:!!m,axes:y?Array.from(N().subarray(Number(y)>>>0,Number(v)>>>0)):[]})},844785:(u,c,m,y,v)=>{n.kb("ReduceL2",u,{keepDims:!!c,noopWithEmptyAxes:!!m,axes:y?Array.from(N().subarray(Number(y)>>>0,Number(v)>>>0)):[]})},844958:(u,c,m,y,v)=>{n.kb("ReduceLogSum",u,{keepDims:!!c,noopWithEmptyAxes:!!m,axes:y?Array.from(N().subarray(Number(y)>>>0,Number(v)>>>0)):[]})},845135:(u,c,m,y,v)=>{n.kb("ReduceSumSquare",u,{keepDims:!!c,noopWithEmptyAxes:!!m,axes:y?Array.from(N().subarray(Number(y)>>>0,Number(v)>>>0)):[]})},845315:(u,c,m,y,v)=>{n.kb("ReduceLogSumExp",u,{keepDims:!!c,noopWithEmptyAxes:!!m,axes:y?Array.from(N().subarray(Number(y)>>>0,Number(v)>>>0)):[]})},845495:u=>{n.kb("Where",u,void 0)},845548:(u,c,m)=>{n.kb("Transpose",u,{perm:c?Array.from(N().subarray(Number(c)>>>0,Number(m)>>>0)):[]})},845672:(u,c,m,y)=>{n.kb("DepthToSpace",u,{blocksize:c,mode:qe(m),format:y?"NHWC":"NCHW"})},845805:(u,c,m,y)=>{n.kb("DepthToSpace",u,{blocksize:c,mode:qe(m),format:y?"NHWC":"NCHW"})},845938:(u,c,m,y,v,T,B,P,W,Y,he,ge,Te,nt,ki)=>{n.kb("ConvTranspose",u,{format:W?"NHWC":"NCHW",autoPad:c,dilations:[m],group:y,kernelShape:[v],pads:[T,B],strides:[P],wIsConst:()=>!!D()[Y>>>0],outputPadding:he?Array.from(N().subarray(Number(he)>>>0,Number(ge)>>>0)):[],outputShape:Te?Array.from(N().subarray(Number(Te)>>>0,Number(nt)>>>0)):[],activation:qe(ki)})},846371:(u,c,m,y,v,T,B,P,W,Y,he,ge,Te,nt)=>{n.kb("ConvTranspose",u,{format:P?"NHWC":"NCHW",autoPad:c,dilations:Array.from(N().subarray(Number(m)>>>0,2+(Number(m)>>>0)>>>0)),group:y,kernelShape:Array.from(N().subarray(Number(v)>>>0,2+(Number(v)>>>0)>>>0)),pads:Array.from(N().subarray(Number(T)>>>0,4+(Number(T)>>>0)>>>0)),strides:Array.from(N().subarray(Number(B)>>>0,2+(Number(B)>>>0)>>>0)),wIsConst:()=>!!D()[W>>>0],outputPadding:Y?Array.from(N().subarray(Number(Y)>>>0,Number(he)>>>0)):[],outputShape:ge?Array.from(N().subarray(Number(ge)>>>0,Number(Te)>>>0)):[],activation:qe(nt)})},847032:(u,c,m,y,v,T,B,P,W,Y,he,ge,Te,nt,ki)=>{n.kb("ConvTranspose",u,{format:W?"NHWC":"NCHW",autoPad:c,dilations:[m],group:y,kernelShape:[v],pads:[T,B],strides:[P],wIsConst:()=>!!D()[Y>>>0],outputPadding:he?Array.from(N().subarray(Number(he)>>>0,Number(ge)>>>0)):[],outputShape:Te?Array.from(N().subarray(Number(Te)>>>0,Number(nt)>>>0)):[],activation:qe(ki)})},847465:(u,c,m,y,v,T,B,P,W,Y,he,ge,Te,nt)=>{n.kb("ConvTranspose",u,{format:P?"NHWC":"NCHW",autoPad:c,dilations:Array.from(N().subarray(Number(m)>>>0,2+(Number(m)>>>0)>>>0)),group:y,kernelShape:Array.from(N().subarray(Number(v)>>>0,2+(Number(v)>>>0)>>>0)),pads:Array.from(N().subarray(Number(T)>>>0,4+(Number(T)>>>0)>>>0)),strides:Array.from(N().subarray(Number(B)>>>0,2+(Number(B)>>>0)>>>0)),wIsConst:()=>!!D()[W>>>0],outputPadding:Y?Array.from(N().subarray(Number(Y)>>>0,Number(he)>>>0)):[],outputShape:ge?Array.from(N().subarray(Number(ge)>>>0,Number(Te)>>>0)):[],activation:qe(nt)})},848126:(u,c)=>{n.kb("GlobalAveragePool",u,{format:c?"NHWC":"NCHW"})},848217:(u,c,m,y,v,T,B,P,W,Y,he,ge,Te,nt)=>{n.kb("AveragePool",u,{format:nt?"NHWC":"NCHW",auto_pad:c,ceil_mode:m,count_include_pad:y,storage_order:v,dilations:T?Array.from(N().subarray(Number(T)>>>0,Number(B)>>>0)):[],kernel_shape:P?Array.from(N().subarray(Number(P)>>>0,Number(W)>>>0)):[],pads:Y?Array.from(N().subarray(Number(Y)>>>0,Number(he)>>>0)):[],strides:ge?Array.from(N().subarray(Number(ge)>>>0,Number(Te)>>>0)):[]})},848696:(u,c)=>{n.kb("GlobalAveragePool",u,{format:c?"NHWC":"NCHW"})},848787:(u,c,m,y,v,T,B,P,W,Y,he,ge,Te,nt)=>{n.kb("AveragePool",u,{format:nt?"NHWC":"NCHW",auto_pad:c,ceil_mode:m,count_include_pad:y,storage_order:v,dilations:T?Array.from(N().subarray(Number(T)>>>0,Number(B)>>>0)):[],kernel_shape:P?Array.from(N().subarray(Number(P)>>>0,Number(W)>>>0)):[],pads:Y?Array.from(N().subarray(Number(Y)>>>0,Number(he)>>>0)):[],strides:ge?Array.from(N().subarray(Number(ge)>>>0,Number(Te)>>>0)):[]})},849266:(u,c)=>{n.kb("GlobalMaxPool",u,{format:c?"NHWC":"NCHW"})},849353:(u,c,m,y,v,T,B,P,W,Y,he,ge,Te,nt)=>{n.kb("MaxPool",u,{format:nt?"NHWC":"NCHW",auto_pad:c,ceil_mode:m,count_include_pad:y,storage_order:v,dilations:T?Array.from(N().subarray(Number(T)>>>0,Number(B)>>>0)):[],kernel_shape:P?Array.from(N().subarray(Number(P)>>>0,Number(W)>>>0)):[],pads:Y?Array.from(N().subarray(Number(Y)>>>0,Number(he)>>>0)):[],strides:ge?Array.from(N().subarray(Number(ge)>>>0,Number(Te)>>>0)):[]})},849828:(u,c)=>{n.kb("GlobalMaxPool",u,{format:c?"NHWC":"NCHW"})},849915:(u,c,m,y,v,T,B,P,W,Y,he,ge,Te,nt)=>{n.kb("MaxPool",u,{format:nt?"NHWC":"NCHW",auto_pad:c,ceil_mode:m,count_include_pad:y,storage_order:v,dilations:T?Array.from(N().subarray(Number(T)>>>0,Number(B)>>>0)):[],kernel_shape:P?Array.from(N().subarray(Number(P)>>>0,Number(W)>>>0)):[],pads:Y?Array.from(N().subarray(Number(Y)>>>0,Number(he)>>>0)):[],strides:ge?Array.from(N().subarray(Number(ge)>>>0,Number(Te)>>>0)):[]})},850390:(u,c,m,y,v)=>{n.kb("Gemm",u,{alpha:c,beta:m,transA:y,transB:v})},850494:u=>{n.kb("MatMul",u,void 0)},850548:(u,c,m,y)=>{n.kb("ArgMax",u,{keepDims:!!c,selectLastIndex:!!m,axis:y})},850656:(u,c,m,y)=>{n.kb("ArgMin",u,{keepDims:!!c,selectLastIndex:!!m,axis:y})},850764:(u,c)=>{n.kb("Softmax",u,{axis:c})},850827:(u,c)=>{n.kb("Concat",u,{axis:c})},850887:(u,c,m,y,v)=>{n.kb("Split",u,{axis:c,numOutputs:m,splitSizes:y?Array.from(N().subarray(Number(y)>>>0,Number(v)>>>0)):[]})},851043:u=>{n.kb("Expand",u,void 0)},851097:(u,c)=>{n.kb("Gather",u,{axis:Number(c)})},851168:(u,c)=>{n.kb("GatherElements",u,{axis:Number(c)})},851247:(u,c)=>{n.kb("GatherND",u,{batch_dims:Number(c)})},851326:(u,c,m,y,v,T,B,P,W,Y,he)=>{n.kb("Resize",u,{antialias:c,axes:m?Array.from(N().subarray(Number(m)>>>0,Number(y)>>>0)):[],coordinateTransformMode:qe(v),cubicCoeffA:T,excludeOutside:B,extrapolationValue:P,keepAspectRatioPolicy:qe(W),mode:qe(Y),nearestMode:qe(he)})},851688:(u,c,m,y,v,T,B)=>{n.kb("Slice",u,{starts:c?Array.from(N().subarray(Number(c)>>>0,Number(m)>>>0)):[],ends:y?Array.from(N().subarray(Number(y)>>>0,Number(v)>>>0)):[],axes:T?Array.from(N().subarray(Number(T)>>>0,Number(B)>>>0)):[]})},851952:u=>{n.kb("Tile",u,void 0)},852004:(u,c,m)=>{n.kb("InstanceNormalization",u,{epsilon:c,format:m?"NHWC":"NCHW"})},852118:(u,c,m)=>{n.kb("InstanceNormalization",u,{epsilon:c,format:m?"NHWC":"NCHW"})},852232:u=>{n.kb("Range",u,void 0)},852285:(u,c)=>{n.kb("Einsum",u,{equation:qe(c)})},852366:(u,c,m,y,v)=>{n.kb("Pad",u,{mode:c,value:m,pads:y?Array.from(N().subarray(Number(y)>>>0,Number(v)>>>0)):[]})},852509:(u,c,m,y,v,T)=>{n.kb("BatchNormalization",u,{epsilon:c,momentum:m,spatial:!!v,trainingMode:!!y,format:T?"NHWC":"NCHW"})},852678:(u,c,m,y,v,T)=>{n.kb("BatchNormalization",u,{epsilon:c,momentum:m,spatial:!!v,trainingMode:!!y,format:T?"NHWC":"NCHW"})},852847:(u,c,m)=>{n.kb("CumSum",u,{exclusive:Number(c),reverse:Number(m)})},852944:(u,c,m)=>{n.kb("DequantizeLinear",u,{axis:c,blockSize:m})},853034:(u,c,m,y,v)=>{n.kb("GridSample",u,{align_corners:c,mode:qe(m),padding_mode:qe(y),format:v?"NHWC":"NCHW"})},853204:(u,c,m,y,v)=>{n.kb("GridSample",u,{align_corners:c,mode:qe(m),padding_mode:qe(y),format:v?"NHWC":"NCHW"})},853374:(u,c)=>{n.kb("ScatterND",u,{reduction:qe(c)})},853459:(u,c,m,y,v,T,B,P,W)=>{n.kb("Attention",u,{numHeads:c,isUnidirectional:m,maskFilterValue:y,scale:v,doRotary:T,qkvHiddenSizes:B?Array.from(N().subarray(Number(P)>>>0,Number(P)+B>>>0)):[],pastPresentShareBuffer:!!W})},853731:u=>{n.kb("BiasAdd",u,void 0)},853786:u=>{n.kb("BiasSplitGelu",u,void 0)},853847:u=>{n.kb("FastGelu",u,void 0)},853903:(u,c,m,y,v,T,B,P,W,Y,he,ge,Te,nt,ki,Yy)=>{n.kb("Conv",u,{format:ge?"NHWC":"NCHW",auto_pad:c,dilations:m?Array.from(N().subarray(Number(m)>>>0,Number(y)>>>0)):[],group:v,kernel_shape:T?Array.from(N().subarray(Number(T)>>>0,Number(B)>>>0)):[],pads:P?Array.from(N().subarray(Number(P)>>>0,Number(W)>>>0)):[],strides:Y?Array.from(N().subarray(Number(Y)>>>0,Number(he)>>>0)):[],w_is_const:()=>!!D()[Number(Te)>>>0],activation:qe(nt),activation_params:ki?Array.from(vi().subarray(Number(ki)>>>0,Number(Yy)>>>0)):[]})},854487:u=>{n.kb("Gelu",u,void 0)},854539:(u,c,m,y,v,T,B,P,W)=>{n.kb("GroupQueryAttention",u,{numHeads:c,kvNumHeads:m,scale:y,softcap:v,doRotary:T,rotaryInterleaved:B,smoothSoftmax:P,localWindowSize:W})},854756:(u,c,m,y)=>{n.kb("LayerNormalization",u,{axis:c,epsilon:m,simplified:!!y})},854867:(u,c,m,y)=>{n.kb("LayerNormalization",u,{axis:c,epsilon:m,simplified:!!y})},854978:(u,c,m,y,v,T)=>{n.kb("MatMulNBits",u,{k:c,n:m,accuracyLevel:y,bits:v,blockSize:T})},855105:(u,c,m,y,v,T)=>{n.kb("MultiHeadAttention",u,{numHeads:c,isUnidirectional:m,maskFilterValue:y,scale:v,doRotary:T})},855264:(u,c)=>{n.kb("QuickGelu",u,{alpha:c})},855328:(u,c,m,y,v)=>{n.kb("RotaryEmbedding",u,{interleaved:!!c,numHeads:m,rotaryEmbeddingDim:y,scale:v})},855467:(u,c,m)=>{n.kb("SkipLayerNormalization",u,{epsilon:c,simplified:!!m})},855569:(u,c,m)=>{n.kb("SkipLayerNormalization",u,{epsilon:c,simplified:!!m})},855671:(u,c,m,y)=>{n.kb("GatherBlockQuantized",u,{gatherAxis:c,quantizeAxis:m,blockSize:y})},855792:u=>{n.$b(u)},855826:(u,c)=>n.bc(Number(u),Number(c),n.Gb.ec,n.Gb.errors)};function z_(u,c,m){return Ad(async()=>{await n.Yb(Number(u),Number(c),Number(m))})}function R_(){return typeof wasmOffsetConverter<"u"}class ps{constructor(c){uc(this,"name","ExitStatus");this.message=`Program terminated with exit(${c})`,this.status=c}}var Zl=u=>{u.terminate(),u.onmessage=()=>{}},hs=[],Yl=u=>{Cr.length==0&&(id(),rd(Cr[0]));var c=Cr.pop();if(!c)return 6;on.push(c),Xr[u.Bb]=c,c.Bb=u.Bb;var m={Cb:"run",hc:u.fc,Ib:u.Ib,Bb:u.Bb};return c.postMessage(m,u.Nb),0},Ar=0,Oe=(u,c,...m)=>{for(var y=2*m.length,v=Os(),T=Cs(8*y),B=T>>>3,P=0;P<m.length;P++){var W=m[P];typeof W=="bigint"?(G[B+2*P]=1n,G[B+2*P+1]=W):(G[B+2*P]=0n,ct()[B+2*P+1>>>0]=W)}return u=Yd(u,0,y,T,c),ra(v),u};function fs(u){if(d)return Oe(0,1,u);if(C=u,!(0<Ar)){for(var c of on)Zl(c);for(c of Cr)Zl(c);Cr=[],on=[],Xr={},fe=!0}x(0,new ps(u))}function Ql(u){if(d)return Oe(1,0,u);ms(u)}var ms=u=>{if(C=u,d)throw Ql(u),"unwind";fs(u)},Cr=[],on=[],Jl=[],Xr={},ed=u=>{var c=u.Bb;delete Xr[c],Cr.push(u),on.splice(on.indexOf(u),1),u.Bb=0,Qd(c)};function td(){Jl.forEach(u=>u())}var rd=u=>new Promise(c=>{u.onmessage=v=>{var T=(v=v.data).Cb;if(v.Hb&&v.Hb!=ea()){var B=Xr[v.Hb];B?B.postMessage(v,v.Nb):E(`Internal error! Worker sent a message "${T}" to target pthread ${v.Hb}, but that thread no longer exists!`)}else T==="checkMailbox"?Hn():T==="spawnThread"?Yl(v):T==="cleanupThread"?ed(Xr[v.ic]):T==="loaded"?(u.loaded=!0,c(u)):T==="alert"?alert(`Thread ${v.jc}: ${v.text}`):v.target==="setimmediate"?u.postMessage(v):T==="callHandler"?n[v.Rb](...v.args):T&&E(`worker sent an unknown command ${T}`)},u.onerror=v=>{throw E(`worker sent an error! ${v.filename}:${v.lineno}: ${v.message}`),v};var m,y=[];for(m of[])n.propertyIsEnumerable(m)&&y.push(m);u.postMessage({Cb:"load",Sb:y,lc:I,mc:A})});function id(){var u=new Worker((()=>{let c=URL;return import.meta.url>"file:"&&import.meta.url<"file;"?new c("ort.bundle.min.mjs",import.meta.url):new URL(import.meta.url)})(),{type:"module",workerData:"em-pthread",name:"em-pthread"});Cr.push(u)}var B_=u=>{xe();var c=ve()[u+52>>>2>>>0];u=ve()[u+56>>>2>>>0],tc(c,c-u),ra(c)},M_=(u,c)=>{Ar=0,u=rc(u,c),0<Ar?C=u:As(u)};class N_{constructor(c){this.Jb=c-24}}function P_(u,c,m){var y=new N_(u>>>=0);throw c>>>=0,m>>>=0,ve()[y.Jb+16>>>2>>>0]=0,ve()[y.Jb+4>>>2>>>0]=c,ve()[y.Jb+8>>>2>>>0]=m,u}function nd(u,c,m,y){return d?Oe(2,1,u,c,m,y):ad(u,c,m,y)}function ad(u,c,m,y){if(u>>>=0,m>>>=0,y>>>=0,p===void 0)return 6;var v=[];return d&&v.length===0?nd(u,c>>>=0,m,y):(u={fc:m,Bb:u,Ib:y,Nb:v},d?(u.Cb="spawnThread",postMessage(u,v),0):Yl(u))}var sd=typeof TextDecoder<"u"?new TextDecoder:void 0,od=(u,c=0,m=NaN)=>{var y=(c>>>=0)+m;for(m=c;u[m]&&!(m>=y);)++m;if(16<m-c&&u.buffer&&sd)return sd.decode(u.buffer instanceof ArrayBuffer?u.subarray(c,m):u.slice(c,m));for(y="";c<m;){var v=u[c++];if(128&v){var T=63&u[c++];if((224&v)==192)y+=String.fromCharCode((31&v)<<6|T);else{var B=63&u[c++];65536>(v=(240&v)==224?(15&v)<<12|T<<6|B:(7&v)<<18|T<<12|B<<6|63&u[c++])?y+=String.fromCharCode(v):(v-=65536,y+=String.fromCharCode(55296|v>>10,56320|1023&v))}}else y+=String.fromCharCode(v)}return y},qe=(u,c)=>(u>>>=0)?od(V(),u,c):"";function ud(u,c,m){return d?Oe(3,1,u,c,m):0}function ld(u,c){if(d)return Oe(4,1,u,c)}var dd=u=>{for(var c=0,m=0;m<u.length;++m){var y=u.charCodeAt(m);127>=y?c++:2047>=y?c+=2:55296<=y&&57343>=y?(c+=4,++m):c+=3}return c},xi=(u,c,m)=>{var y=V();if(c>>>=0,0<m){var v=c;m=c+m-1;for(var T=0;T<u.length;++T){var B=u.charCodeAt(T);if(55296<=B&&57343>=B&&(B=65536+((1023&B)<<10)|1023&u.charCodeAt(++T)),127>=B){if(c>=m)break;y[c++>>>0]=B}else{if(2047>=B){if(c+1>=m)break;y[c++>>>0]=192|B>>6}else{if(65535>=B){if(c+2>=m)break;y[c++>>>0]=224|B>>12}else{if(c+3>=m)break;y[c++>>>0]=240|B>>18,y[c++>>>0]=128|B>>12&63}y[c++>>>0]=128|B>>6&63}y[c++>>>0]=128|63&B}}y[c>>>0]=0,u=c-v}else u=0;return u};function cd(u,c){if(d)return Oe(5,1,u,c)}function pd(u,c,m){if(d)return Oe(6,1,u,c,m)}function hd(u,c,m){return d?Oe(7,1,u,c,m):0}function fd(u,c){if(d)return Oe(8,1,u,c)}function md(u,c,m){if(d)return Oe(9,1,u,c,m)}function gd(u,c,m,y){if(d)return Oe(10,1,u,c,m,y)}function _d(u,c,m,y){if(d)return Oe(11,1,u,c,m,y)}function yd(u,c,m,y){if(d)return Oe(12,1,u,c,m,y)}function bd(u){if(d)return Oe(13,1,u)}function wd(u,c){if(d)return Oe(14,1,u,c)}function $d(u,c,m){if(d)return Oe(15,1,u,c,m)}var vd,Or,D_=()=>Ir(""),er=u=>{for(var c="";V()[u>>>0];)c+=vd[V()[u++>>>0]];return c},gs={},_s={};function yr(u,c,m={}){return function(y,v,T={}){var B=v.name;if(!y)throw new Or(`type "${B}" must have a positive integer typeid pointer`);if(_s.hasOwnProperty(y)){if(T.Tb)return;throw new Or(`Cannot register type '${B}' twice`)}_s[y]=v,gs.hasOwnProperty(y)&&(v=gs[y],delete gs[y],v.forEach(P=>P()))}(u,c,m)}var xd=(u,c,m)=>{switch(c){case 1:return m?y=>D()[y>>>0]:y=>V()[y>>>0];case 2:return m?y=>ne()[y>>>1>>>0]:y=>Re()[y>>>1>>>0];case 4:return m?y=>N()[y>>>2>>>0]:y=>ve()[y>>>2>>>0];case 8:return m?y=>G[y>>>3]:y=>le[y>>>3];default:throw new TypeError(`invalid integer width (${c}): ${u}`)}};function L_(u,c,m){m>>>=0,yr(u>>>=0,{name:c=er(c>>>0),fromWireType:y=>y,toWireType:function(y,v){if(typeof v!="bigint"&&typeof v!="number")throw v=v===null?"null":(y=typeof v)=="object"||y==="array"||y==="function"?v.toString():""+v,new TypeError(`Cannot convert "${v}" to ${this.name}`);return typeof v=="number"&&(v=BigInt(v)),v},Db:zr,readValueFromPointer:xd(c,m,c.indexOf("u")==-1),Eb:null})}var zr=8;function U_(u,c,m,y){yr(u>>>=0,{name:c=er(c>>>0),fromWireType:function(v){return!!v},toWireType:function(v,T){return T?m:y},Db:zr,readValueFromPointer:function(v){return this.fromWireType(V()[v>>>0])},Eb:null})}var ys=[],br=[];function bs(u){9<(u>>>=0)&&--br[u+1]==0&&(br[u]=void 0,ys.push(u))}var pt=u=>{if(!u)throw new Or("Cannot use deleted val. handle = "+u);return br[u]},Rt=u=>{switch(u){case void 0:return 2;case null:return 4;case!0:return 6;case!1:return 8;default:let c=ys.pop()||br.length;return br[c]=u,br[c+1]=1,c}};function ws(u){return this.fromWireType(ve()[u>>>2>>>0])}var F_={name:"emscripten::val",fromWireType:u=>{var c=pt(u);return bs(u),c},toWireType:(u,c)=>Rt(c),Db:zr,readValueFromPointer:ws,Eb:null};function V_(u){return yr(u>>>0,F_)}var W_=(u,c)=>{switch(c){case 4:return function(m){return this.fromWireType(vi()[m>>>2>>>0])};case 8:return function(m){return this.fromWireType(ct()[m>>>3>>>0])};default:throw new TypeError(`invalid float width (${c}): ${u}`)}};function G_(u,c,m){m>>>=0,yr(u>>>=0,{name:c=er(c>>>0),fromWireType:y=>y,toWireType:(y,v)=>v,Db:zr,readValueFromPointer:W_(c,m),Eb:null})}function q_(u,c,m,y,v){if(u>>>=0,m>>>=0,c=er(c>>>0),v===-1&&(v=4294967295),v=P=>P,y===0){var T=32-8*m;v=P=>P<<T>>>T}var B=c.includes("unsigned")?function(P,W){return W>>>0}:function(P,W){return W};yr(u,{name:c,fromWireType:v,toWireType:B,Db:zr,readValueFromPointer:xd(c,m,y!==0),Eb:null})}function H_(u,c,m){function y(T){var B=ve()[T>>>2>>>0];return T=ve()[T+4>>>2>>>0],new v(D().buffer,T,B)}var v=[Int8Array,Uint8Array,Int16Array,Uint16Array,Int32Array,Uint32Array,Float32Array,Float64Array,BigInt64Array,BigUint64Array][c];yr(u>>>=0,{name:m=er(m>>>0),fromWireType:y,Db:zr,readValueFromPointer:y},{Tb:!0})}function j_(u,c){yr(u>>>=0,{name:c=er(c>>>0),fromWireType:function(m){for(var y,v=ve()[m>>>2>>>0],T=m+4,B=T,P=0;P<=v;++P){var W=T+P;P!=v&&V()[W>>>0]!=0||(B=qe(B,W-B),y===void 0?y=B:(y+="\0",y+=B),B=W+1)}return rr(m),y},toWireType:function(m,y){y instanceof ArrayBuffer&&(y=new Uint8Array(y));var v=typeof y=="string";if(!(v||y instanceof Uint8Array||y instanceof Uint8ClampedArray||y instanceof Int8Array))throw new Or("Cannot pass non-string to std::string");var T=v?dd(y):y.length,B=ta(4+T+1),P=B+4;if(ve()[B>>>2>>>0]=T,v)xi(y,P,T+1);else if(v)for(v=0;v<T;++v){var W=y.charCodeAt(v);if(255<W)throw rr(B),new Or("String has UTF-16 code units that do not fit in 8 bits");V()[P+v>>>0]=W}else for(v=0;v<T;++v)V()[P+v>>>0]=y[v];return m!==null&&m.push(rr,B),B},Db:zr,readValueFromPointer:ws,Eb(m){rr(m)}})}var kd=typeof TextDecoder<"u"?new TextDecoder("utf-16le"):void 0,K_=(u,c)=>{for(var m=u>>1,y=m+c/2;!(m>=y)&&Re()[m>>>0];)++m;if(32<(m<<=1)-u&&kd)return kd.decode(V().slice(u,m));for(m="",y=0;!(y>=c/2);++y){var v=ne()[u+2*y>>>1>>>0];if(v==0)break;m+=String.fromCharCode(v)}return m},X_=(u,c,m)=>{if(m??(m=2147483647),2>m)return 0;var y=c;m=(m-=2)<2*u.length?m/2:u.length;for(var v=0;v<m;++v){var T=u.charCodeAt(v);ne()[c>>>1>>>0]=T,c+=2}return ne()[c>>>1>>>0]=0,c-y},Z_=u=>2*u.length,Y_=(u,c)=>{for(var m=0,y="";!(m>=c/4);){var v=N()[u+4*m>>>2>>>0];if(v==0)break;++m,65536<=v?(v-=65536,y+=String.fromCharCode(55296|v>>10,56320|1023&v)):y+=String.fromCharCode(v)}return y},Q_=(u,c,m)=>{if(c>>>=0,m??(m=2147483647),4>m)return 0;var y=c;m=y+m-4;for(var v=0;v<u.length;++v){var T=u.charCodeAt(v);if(55296<=T&&57343>=T&&(T=65536+((1023&T)<<10)|1023&u.charCodeAt(++v)),N()[c>>>2>>>0]=T,(c+=4)+4>m)break}return N()[c>>>2>>>0]=0,c-y},J_=u=>{for(var c=0,m=0;m<u.length;++m){var y=u.charCodeAt(m);55296<=y&&57343>=y&&++m,c+=4}return c};function ey(u,c,m){if(u>>>=0,c>>>=0,m=er(m>>>=0),c===2)var y=K_,v=X_,T=Z_,B=P=>Re()[P>>>1>>>0];else c===4&&(y=Y_,v=Q_,T=J_,B=P=>ve()[P>>>2>>>0]);yr(u,{name:m,fromWireType:P=>{for(var W,Y=ve()[P>>>2>>>0],he=P+4,ge=0;ge<=Y;++ge){var Te=P+4+ge*c;ge!=Y&&B(Te)!=0||(he=y(he,Te-he),W===void 0?W=he:(W+="\0",W+=he),he=Te+c)}return rr(P),W},toWireType:(P,W)=>{if(typeof W!="string")throw new Or(`Cannot pass non-string to C++ string type ${m}`);var Y=T(W),he=ta(4+Y+c);return ve()[he>>>2>>>0]=Y/c,v(W,he+4,Y+c),P!==null&&P.push(rr,he),he},Db:zr,readValueFromPointer:ws,Eb(P){rr(P)}})}function ty(u,c){yr(u>>>=0,{Ub:!0,name:c=er(c>>>0),Db:0,fromWireType:()=>{},toWireType:()=>{}})}function ry(u){Is(u>>>0,!l,1,!o,131072,!1),td()}var $s=u=>{if(!fe)try{if(u(),!(0<Ar))try{d?As(C):ms(C)}catch(c){c instanceof ps||c=="unwind"||x(0,c)}}catch(c){c instanceof ps||c=="unwind"||x(0,c)}};function vs(u){u>>>=0,typeof Atomics.kc=="function"&&(Atomics.kc(N(),u>>>2,u).value.then(Hn),u+=128,Atomics.store(N(),u>>>2,1))}var Hn=()=>{var u=ea();u&&(vs(u),$s(ec))};function iy(u,c){(u>>>=0)==c>>>0?setTimeout(Hn):d?postMessage({Hb:u,Cb:"checkMailbox"}):(u=Xr[u])&&u.postMessage({Cb:"checkMailbox"})}var xs=[];function ny(u,c,m,y,v){for(c>>>=0,y/=2,xs.length=y,m=v>>>0>>>3,v=0;v<y;v++)xs[v]=G[m+2*v]?G[m+2*v+1]:ct()[m+2*v+1>>>0];return(c?cs[c]:Zy[u])(...xs)}var ay=()=>{Ar=0};function sy(u){u>>>=0,d?postMessage({Cb:"cleanupThread",ic:u}):ed(Xr[u])}function oy(u){}var jn=(u,c)=>{var m=_s[u];if(m===void 0)throw u=Kd(u),m=er(u),rr(u),new Or(`${c} has unknown type ${m}`);return m},Sd=(u,c,m)=>{var y=[];return u=u.toWireType(y,m),y.length&&(ve()[c>>>2>>>0]=Rt(y)),u};function uy(u,c,m){return c>>>=0,m>>>=0,u=pt(u>>>0),c=jn(c,"emval::as"),Sd(c,m,u)}function ly(u,c){return c>>>=0,u=pt(u>>>0),(c=jn(c,"emval::as")).toWireType(null,u)}var Kn=u=>{try{u()}catch(c){Ir(c)}},Rr=0,tr=null,Ed=0,Xn=[],Td={},Id={},dy=0,ks=null,cy=[];function Ad(u){return function(c){if(!fe){if(Rr===0){var m=!1,y=!1;c((v=0)=>{if(!fe&&(Ed=v,m=!0,y)){Rr=2,Kn(()=>ac(tr)),typeof MainLoop<"u"&&MainLoop.Qb&&MainLoop.resume(),v=!1;try{var T=function(){var W=N()[tr+8>>>2>>>0];return W=ee[Id[W]],--Ar,W()}()}catch(W){T=W,v=!0}var B=!1;if(!tr){var P=ks;P&&(ks=null,(v?P.reject:P.resolve)(T),B=!0)}if(v&&!B)throw T}}),y=!0,m||(Rr=1,tr=function(){var v=ta(65548),T=v+12;ve()[v>>>2>>>0]=T,ve()[v+4>>>2>>>0]=T+65536,T=Xn[0];var B=Td[T];return B===void 0&&(B=dy++,Td[T]=B,Id[B]=T),T=B,N()[v+8>>>2>>>0]=T,v}(),typeof MainLoop<"u"&&MainLoop.Qb&&MainLoop.pause(),Kn(()=>ic(tr)))}else Rr===2?(Rr=0,Kn(sc),rr(tr),tr=null,cy.forEach($s)):Ir(`invalid state: ${Rr}`);return Ed}}(c=>{u().then(c)})}function py(u){return u>>>=0,Ad(async()=>{var c=await pt(u);return Rt(c)})}var Zn=[];function hy(u,c,m,y){return m>>>=0,y>>>=0,(u=Zn[u>>>0])(null,c=pt(c>>>0),m,y)}var fy={},Yn=u=>{var c=fy[u];return c===void 0?er(u):c};function my(u,c,m,y,v){return m>>>=0,y>>>=0,v>>>=0,(u=Zn[u>>>0])(c=pt(c>>>0),c[m=Yn(m)],y,v)}function gy(u,c){return c>>>=0,(u=pt(u>>>0))==pt(c)}var Cd=()=>typeof globalThis=="object"?globalThis:Function("return this")();function _y(u){return(u>>>=0)==0?Rt(Cd()):(u=Yn(u),Rt(Cd()[u]))}var yy=u=>{var c=Zn.length;return Zn.push(u),c},by=(u,c)=>{for(var m=Array(u),y=0;y<u;++y)m[y]=jn(ve()[c+4*y>>>2>>>0],"parameter "+y);return m},Od=(u,c)=>Object.defineProperty(c,"name",{value:u});function wy(u,c,m){var y=(c=by(u,c>>>0)).shift();u--;var v=`return function (obj, func, destructorsRef, args) {
`,T=0,B=[];m===0&&B.push("obj");for(var P=["retType"],W=[y],Y=0;Y<u;++Y)B.push("arg"+Y),P.push("argType"+Y),W.push(c[Y]),v+=`  var arg${Y} = argType${Y}.readValueFromPointer(args${T?"+"+T:""});
`,T+=c[Y].Db;return v+=`  var rv = ${m===1?"new func":"func.call"}(${B.join(", ")});
`,y.Ub||(P.push("emval_returnValue"),W.push(Sd),v+=`  return emval_returnValue(retType, destructorsRef, rv);
`),P.push(v+`};
`),u=function(he){var ge=Function;if(!(ge instanceof Function))throw new TypeError(`new_ called with constructor type ${typeof ge} which is not a function`);var Te=Od(ge.name||"unknownFunctionName",function(){});return Te.prototype=ge.prototype,Te=new Te,(he=ge.apply(Te,he))instanceof Object?he:Te}(P)(...W),m=`methodCaller<(${c.map(he=>he.name).join(", ")}) => ${y.name}>`,yy(Od(m,u))}function $y(u){return u=Yn(u>>>0),Rt(n[u])}function vy(u,c){return c>>>=0,u=pt(u>>>0),c=pt(c),Rt(u[c])}function xy(u){9<(u>>>=0)&&(br[u+1]+=1)}function ky(){return Rt([])}function Sy(u){u=pt(u>>>0);for(var c=Array(u.length),m=0;m<u.length;m++)c[m]=u[m];return Rt(c)}function Ey(u){return Rt(Yn(u>>>0))}function Ty(){return Rt({})}function Iy(u){for(var c=pt(u>>>=0);c.length;){var m=c.pop();c.pop()(m)}bs(u)}function Ay(u,c,m){c>>>=0,m>>>=0,u=pt(u>>>0),c=pt(c),m=pt(m),u[c]=m}function Cy(u,c){return c>>>=0,u=(u=jn(u>>>0,"_emval_take_value")).readValueFromPointer(c),Rt(u)}function Oy(u,c){u=-9007199254740992>u||9007199254740992<u?NaN:Number(u),c>>>=0,u=new Date(1e3*u),N()[c>>>2>>>0]=u.getUTCSeconds(),N()[c+4>>>2>>>0]=u.getUTCMinutes(),N()[c+8>>>2>>>0]=u.getUTCHours(),N()[c+12>>>2>>>0]=u.getUTCDate(),N()[c+16>>>2>>>0]=u.getUTCMonth(),N()[c+20>>>2>>>0]=u.getUTCFullYear()-1900,N()[c+24>>>2>>>0]=u.getUTCDay(),u=(u.getTime()-Date.UTC(u.getUTCFullYear(),0,1,0,0,0,0))/864e5|0,N()[c+28>>>2>>>0]=u}var zd=u=>u%4==0&&(u%100!=0||u%400==0),Rd=[0,31,60,91,121,152,182,213,244,274,305,335],Bd=[0,31,59,90,120,151,181,212,243,273,304,334];function zy(u,c){u=-9007199254740992>u||9007199254740992<u?NaN:Number(u),c>>>=0,u=new Date(1e3*u),N()[c>>>2>>>0]=u.getSeconds(),N()[c+4>>>2>>>0]=u.getMinutes(),N()[c+8>>>2>>>0]=u.getHours(),N()[c+12>>>2>>>0]=u.getDate(),N()[c+16>>>2>>>0]=u.getMonth(),N()[c+20>>>2>>>0]=u.getFullYear()-1900,N()[c+24>>>2>>>0]=u.getDay();var m=(zd(u.getFullYear())?Rd:Bd)[u.getMonth()]+u.getDate()-1|0;N()[c+28>>>2>>>0]=m,N()[c+36>>>2>>>0]=-60*u.getTimezoneOffset(),m=new Date(u.getFullYear(),6,1).getTimezoneOffset();var y=new Date(u.getFullYear(),0,1).getTimezoneOffset();u=0|(m!=y&&u.getTimezoneOffset()==Math.min(y,m)),N()[c+32>>>2>>>0]=u}function Ry(u){u>>>=0;var c=new Date(N()[u+20>>>2>>>0]+1900,N()[u+16>>>2>>>0],N()[u+12>>>2>>>0],N()[u+8>>>2>>>0],N()[u+4>>>2>>>0],N()[u>>>2>>>0],0),m=N()[u+32>>>2>>>0],y=c.getTimezoneOffset(),v=new Date(c.getFullYear(),6,1).getTimezoneOffset(),T=new Date(c.getFullYear(),0,1).getTimezoneOffset(),B=Math.min(T,v);return 0>m?N()[u+32>>>2>>>0]=+(v!=T&&B==y):0<m!=(B==y)&&(v=Math.max(T,v),c.setTime(c.getTime()+6e4*((0<m?B:v)-y))),N()[u+24>>>2>>>0]=c.getDay(),m=(zd(c.getFullYear())?Rd:Bd)[c.getMonth()]+c.getDate()-1|0,N()[u+28>>>2>>>0]=m,N()[u>>>2>>>0]=c.getSeconds(),N()[u+4>>>2>>>0]=c.getMinutes(),N()[u+8>>>2>>>0]=c.getHours(),N()[u+12>>>2>>>0]=c.getDate(),N()[u+16>>>2>>>0]=c.getMonth(),N()[u+20>>>2>>>0]=c.getYear(),u=c.getTime(),BigInt(isNaN(u)?-1:u/1e3)}function Md(u,c,m,y,v,T,B){return d?Oe(16,1,u,c,m,y,v,T,B):-52}function Nd(u,c,m,y,v,T){if(d)return Oe(17,1,u,c,m,y,v,T)}var un={},By=()=>performance.timeOrigin+performance.now();function Pd(u,c){if(d)return Oe(18,1,u,c);if(un[u]&&(clearTimeout(un[u].id),delete un[u]),!c)return 0;var m=setTimeout(()=>{delete un[u],$s(()=>Jd(u,performance.timeOrigin+performance.now()))},c);return un[u]={id:m,rc:c},0}function My(u,c,m,y){u>>>=0,c>>>=0,m>>>=0,y>>>=0;var v=new Date().getFullYear(),T=new Date(v,0,1).getTimezoneOffset();v=new Date(v,6,1).getTimezoneOffset();var B=Math.max(T,v);ve()[u>>>2>>>0]=60*B,N()[c>>>2>>>0]=+(T!=v),u=(c=P=>{var W=Math.abs(P);return`UTC${0<=P?"-":"+"}${String(Math.floor(W/60)).padStart(2,"0")}${String(W%60).padStart(2,"0")}`})(T),c=c(v),v<T?(xi(u,m,17),xi(c,y,17)):(xi(u,y,17),xi(c,m,17))}var Ny=()=>Date.now();function Py(u,c,m){return 0<=u&&3>=u?(u===0?u=Date.now():u=performance.timeOrigin+performance.now(),G[m>>>0>>>3]=BigInt(Math.round(1e6*u)),0):28}var Ss=[],Dd=(u,c)=>{Ss.length=0;for(var m;m=V()[u++>>>0];){var y=m!=105;c+=(y&=m!=112)&&c%8?4:0,Ss.push(m==112?ve()[c>>>2>>>0]:m==106?G[c>>>3]:m==105?N()[c>>>2>>>0]:ct()[c>>>3>>>0]),c+=y?8:4}return Ss};function Dy(u,c,m){return u>>>=0,c=Dd(c>>>0,m>>>0),cs[u](...c)}function Ly(u,c,m){return u>>>=0,c=Dd(c>>>0,m>>>0),cs[u](...c)}var Uy=()=>{};function Fy(u,c){return E(qe(u>>>0,c>>>0))}var Vy=()=>{throw Ar+=1,"unwind"};function Wy(){return 4294901760}var Gy=()=>navigator.hardwareConcurrency;function qy(){return Ir("Cannot use emscripten_pc_get_function without -sUSE_OFFSET_CONVERTER"),0}function Hy(u){u>>>=0;var c=V().length;if(u<=c||4294901760<u)return!1;for(var m=1;4>=m;m*=2){var y=c*(1+.2/m);y=Math.min(y,u+100663296);e:{y=(Math.min(4294901760,65536*Math.ceil(Math.max(u,y)/65536))-I.buffer.byteLength+65535)/65536|0;try{I.grow(y),xe();var v=1;break e}catch{}v=void 0}if(v)return!0}return!1}var Qn=()=>(Ir("Cannot use convertFrameToPC (needed by __builtin_return_address) without -sUSE_OFFSET_CONVERTER"),0),ln={},Ld=u=>{u.forEach(c=>{Qn()})};function jy(){var u=Error().stack.toString().split(`
`);return u[0]=="Error"&&u.shift(),Ld(u),ln.Mb=Qn(),ln.dc=u,ln.Mb}function Ky(u,c,m){if(u>>>=0,c>>>=0,ln.Mb==u)var y=ln.dc;else(y=Error().stack.toString().split(`
`))[0]=="Error"&&y.shift(),Ld(y);for(var v=3;y[v]&&Qn()!=u;)++v;for(u=0;u<m&&y[u+v];++u)N()[c+4*u>>>2>>>0]=Qn();return u}var Es,Ts={},Ud=()=>{if(!Es){var u,c={USER:"web_user",LOGNAME:"web_user",PATH:"/",PWD:"/",HOME:"/home/web_user",LANG:(typeof navigator=="object"&&navigator.languages&&navigator.languages[0]||"C").replace("-","_")+".UTF-8",_:"./this.program"};for(u in Ts)Ts[u]===void 0?delete c[u]:c[u]=Ts[u];var m=[];for(u in c)m.push(`${u}=${c[u]}`);Es=m}return Es};function Fd(u,c){if(d)return Oe(19,1,u,c);u>>>=0,c>>>=0;var m=0;return Ud().forEach((y,v)=>{var T=c+m;for(v=ve()[u+4*v>>>2>>>0]=T,T=0;T<y.length;++T)D()[v++>>>0]=y.charCodeAt(T);D()[v>>>0]=0,m+=y.length+1}),0}function Vd(u,c){if(d)return Oe(20,1,u,c);u>>>=0,c>>>=0;var m=Ud();ve()[u>>>2>>>0]=m.length;var y=0;return m.forEach(v=>y+=v.length+1),ve()[c>>>2>>>0]=y,0}function Wd(u){return d?Oe(21,1,u):52}function Gd(u,c,m,y){return d?Oe(22,1,u,c,m,y):52}function qd(u,c,m,y){return d?Oe(23,1,u,c,m,y):70}var Xy=[null,[],[]];function Hd(u,c,m,y){if(d)return Oe(24,1,u,c,m,y);c>>>=0,m>>>=0,y>>>=0;for(var v=0,T=0;T<m;T++){var B=ve()[c>>>2>>>0],P=ve()[c+4>>>2>>>0];c+=8;for(var W=0;W<P;W++){var Y=V()[B+W>>>0],he=Xy[u];Y===0||Y===10?((u===1?k:E)(od(he)),he.length=0):he.push(Y)}v+=P}return ve()[y>>>2>>>0]=v,0}d||function(){for(var u=n.numThreads-1;u--;)id();hs.unshift(()=>{jr++,function(c){d?c():Promise.all(Cr.map(rd)).then(c)}(()=>Kl())})}();for(var jd=Array(256),Jn=0;256>Jn;++Jn)jd[Jn]=String.fromCharCode(Jn);vd=jd,Or=n.BindingError=class extends Error{constructor(u){super(u),this.name="BindingError"}},n.InternalError=class extends Error{constructor(u){super(u),this.name="InternalError"}},br.push(0,1,void 0,1,null,1,!0,1,!1,1),n.count_emval_handles=()=>br.length/2-5-ys.length;var ee,Zy=[fs,Ql,nd,ud,ld,cd,pd,hd,fd,md,gd,_d,yd,bd,wd,$d,Md,Nd,Pd,Fd,Vd,Wd,Gd,qd,Hd];(async function(){function u(y,v){return ee=y.exports,ee=function(){var T=ee,B={};for(let[P,W]of Object.entries(T))B[P]=typeof W=="function"?(...Y)=>{Xn.push(P);try{return W(...Y)}finally{fe||(Xn.pop(),tr&&Rr===1&&Xn.length===0&&(Rr=0,Ar+=1,Kn(nc),typeof Fibers<"u"&&Fibers.sc()))}}:W;return B}(),ee=function(){var T=ee,B=W=>Y=>W(Y)>>>0,P=W=>()=>W()>>>0;return(T=Object.assign({},T)).Ea=B(T.Ea),T.gb=P(T.gb),T.ib=B(T.ib),T.ub=B(T.ub),T.vb=P(T.vb),T.__cxa_get_exception_ptr=B(T.__cxa_get_exception_ptr),T}(),Jl.push(ee.jb),A=v,Kl(),ee}jr++;var c=Xl();if(n.instantiateWasm)return new Promise(y=>{n.instantiateWasm(c,(v,T)=>{u(v,T),y(v.exports)})});if(d)return new Promise(y=>{Ft=v=>{var T=new WebAssembly.Instance(v,Xl());y(u(T,v))}});bt??(bt=n.locateFile?n.locateFile?n.locateFile("ort-wasm-simd-threaded.jsep.wasm",$):$+"ort-wasm-simd-threaded.jsep.wasm":new URL("/assets/ort-wasm-simd-threaded.jsep-CLPRrI3A.wasm",import.meta.url).href);try{var m=await async function(y){var v=bt;if(!F&&typeof WebAssembly.instantiateStreaming=="function"&&!R(v))try{var T=fetch(v,{credentials:"same-origin"});return await WebAssembly.instantiateStreaming(T,y)}catch(B){E(`wasm streaming compile failed: ${B}`),E("falling back to ArrayBuffer instantiation")}return async function(B,P){try{var W=await async function(Y){if(!F)try{var he=await g(Y);return new Uint8Array(he)}catch{}if(Y==bt&&F)Y=new Uint8Array(F);else{if(!_)throw"both async and sync fetching of the wasm failed";Y=_(Y)}return Y}(B);return await WebAssembly.instantiate(W,P)}catch(Y){E(`failed to asynchronously prepare wasm: ${Y}`),Ir(Y)}}(v,y)}(c);return u(m.instance,m.module)}catch(y){return a(y),Promise.reject(y)}})();var Kd=u=>(Kd=ee.Ea)(u),Xd=()=>(Xd=ee.Fa)();n._OrtInit=(u,c)=>(n._OrtInit=ee.Ga)(u,c),n._OrtGetLastError=(u,c)=>(n._OrtGetLastError=ee.Ha)(u,c),n._OrtCreateSessionOptions=(u,c,m,y,v,T,B,P,W,Y)=>(n._OrtCreateSessionOptions=ee.Ia)(u,c,m,y,v,T,B,P,W,Y),n._OrtAppendExecutionProvider=(u,c,m,y,v)=>(n._OrtAppendExecutionProvider=ee.Ja)(u,c,m,y,v),n._OrtAddFreeDimensionOverride=(u,c,m)=>(n._OrtAddFreeDimensionOverride=ee.Ka)(u,c,m),n._OrtAddSessionConfigEntry=(u,c,m)=>(n._OrtAddSessionConfigEntry=ee.La)(u,c,m),n._OrtReleaseSessionOptions=u=>(n._OrtReleaseSessionOptions=ee.Ma)(u),n._OrtCreateSession=(u,c,m)=>(n._OrtCreateSession=ee.Na)(u,c,m),n._OrtReleaseSession=u=>(n._OrtReleaseSession=ee.Oa)(u),n._OrtGetInputOutputCount=(u,c,m)=>(n._OrtGetInputOutputCount=ee.Pa)(u,c,m),n._OrtGetInputOutputMetadata=(u,c,m,y)=>(n._OrtGetInputOutputMetadata=ee.Qa)(u,c,m,y),n._OrtFree=u=>(n._OrtFree=ee.Ra)(u),n._OrtCreateTensor=(u,c,m,y,v,T)=>(n._OrtCreateTensor=ee.Sa)(u,c,m,y,v,T),n._OrtGetTensorData=(u,c,m,y,v)=>(n._OrtGetTensorData=ee.Ta)(u,c,m,y,v),n._OrtReleaseTensor=u=>(n._OrtReleaseTensor=ee.Ua)(u),n._OrtCreateRunOptions=(u,c,m,y)=>(n._OrtCreateRunOptions=ee.Va)(u,c,m,y),n._OrtAddRunConfigEntry=(u,c,m)=>(n._OrtAddRunConfigEntry=ee.Wa)(u,c,m),n._OrtReleaseRunOptions=u=>(n._OrtReleaseRunOptions=ee.Xa)(u),n._OrtCreateBinding=u=>(n._OrtCreateBinding=ee.Ya)(u),n._OrtBindInput=(u,c,m)=>(n._OrtBindInput=ee.Za)(u,c,m),n._OrtBindOutput=(u,c,m,y)=>(n._OrtBindOutput=ee._a)(u,c,m,y),n._OrtClearBoundOutputs=u=>(n._OrtClearBoundOutputs=ee.$a)(u),n._OrtReleaseBinding=u=>(n._OrtReleaseBinding=ee.ab)(u),n._OrtRunWithBinding=(u,c,m,y,v)=>(n._OrtRunWithBinding=ee.bb)(u,c,m,y,v),n._OrtRun=(u,c,m,y,v,T,B,P)=>(n._OrtRun=ee.cb)(u,c,m,y,v,T,B,P),n._OrtEndProfiling=u=>(n._OrtEndProfiling=ee.db)(u),n._JsepOutput=(u,c,m)=>(n._JsepOutput=ee.eb)(u,c,m),n._JsepGetNodeName=u=>(n._JsepGetNodeName=ee.fb)(u);var ea=()=>(ea=ee.gb)(),rr=n._free=u=>(rr=n._free=ee.hb)(u),ta=n._malloc=u=>(ta=n._malloc=ee.ib)(u),Is=(u,c,m,y,v,T)=>(Is=ee.lb)(u,c,m,y,v,T),Zd=()=>(Zd=ee.mb)(),Yd=(u,c,m,y,v)=>(Yd=ee.nb)(u,c,m,y,v),Qd=u=>(Qd=ee.ob)(u),As=u=>(As=ee.pb)(u),Jd=(u,c)=>(Jd=ee.qb)(u,c),ec=()=>(ec=ee.rb)(),tc=(u,c)=>(tc=ee.sb)(u,c),ra=u=>(ra=ee.tb)(u),Cs=u=>(Cs=ee.ub)(u),Os=()=>(Os=ee.vb)(),rc=n.dynCall_ii=(u,c)=>(rc=n.dynCall_ii=ee.wb)(u,c),ic=u=>(ic=ee.xb)(u),nc=()=>(nc=ee.yb)(),ac=u=>(ac=ee.zb)(u),sc=()=>(sc=ee.Ab)();return n.stackSave=()=>Os(),n.stackRestore=u=>ra(u),n.stackAlloc=u=>Cs(u),n.setValue=function(u,c,m="i8"){switch(m.endsWith("*")&&(m="*"),m){case"i1":case"i8":D()[u>>>0]=c;break;case"i16":ne()[u>>>1>>>0]=c;break;case"i32":N()[u>>>2>>>0]=c;break;case"i64":G[u>>>3]=BigInt(c);break;case"float":vi()[u>>>2>>>0]=c;break;case"double":ct()[u>>>3>>>0]=c;break;case"*":ve()[u>>>2>>>0]=c;break;default:Ir(`invalid type for setValue: ${m}`)}},n.getValue=function(u,c="i8"){switch(c.endsWith("*")&&(c="*"),c){case"i1":case"i8":return D()[u>>>0];case"i16":return ne()[u>>>1>>>0];case"i32":return N()[u>>>2>>>0];case"i64":return G[u>>>3];case"float":return vi()[u>>>2>>>0];case"double":return ct()[u>>>3>>>0];case"*":return ve()[u>>>2>>>0];default:Ir(`invalid type for getValue: ${c}`)}},n.UTF8ToString=qe,n.stringToUTF8=xi,n.lengthBytesUTF8=dd,function u(){if(0<jr)Kr=u;else if(d)i(n),Be();else{for(;0<hs.length;)hs.shift()(n);0<jr?Kr=u:(n.calledRun=!0,fe||(Be(),i(n)))}}(),n.PTR_SIZE=4,s}),gg=js,hp=(t=(e=globalThis.self)==null?void 0:e.name)==null?void 0:t.startsWith("em-pthread"),hp&&js()}),Ks,ou,fp,vt,_g,da,mp,gp,Xs,_p,Zs,yg,Ys,bg,vl=L(()=>{$l(),Ks=typeof location>"u"?void 0:location.origin,ou=import.meta.url>"file:"&&import.meta.url<"file;",fp=()=>{{if(ou){let e=URL;return new URL(new e("ort.bundle.min.mjs",import.meta.url).href,Ks).href}return import.meta.url}},vt=fp(),_g=()=>{if(vt&&!vt.startsWith("blob:"))return vt.substring(0,vt.lastIndexOf("/")+1)},da=(e,t)=>{try{let r=t??vt;return(r?new URL(e,r):new URL(e)).origin===Ks}catch{return!1}},mp=(e,t)=>{let r=t??vt;try{return(r?new URL(e,r):new URL(e)).href}catch{return}},gp=(e,t)=>`${t??"./"}${e}`,Xs=async e=>{let t=await(await fetch(e,{credentials:"same-origin"})).blob();return URL.createObjectURL(t)},_p=async e=>(await import(e)).default,Zs=(n4(),Nn(hg)).default,yg=async()=>{if(!vt)throw new Error("Failed to load proxy worker: cannot determine the script source URL.");if(da(vt))return[void 0,Zs()];let e=await Xs(vt);return[e,Zs(e)]},Ys=(a4(),Nn(mg)).default,bg=async(e,t,r)=>{if(!e&&!t&&Ys&&vt&&da(vt))return[void 0,Ys];{let i="ort-wasm-simd-threaded.jsep.mjs",a=e??mp(i,t),n=r&&a&&!da(a,t),s=n?await Xs(a):a??gp(i,t);return[n?s:void 0,await _p(s)]}}}),Qs,ca,pn,Js,yp,bp,wp,xl,Ie,wi=L(()=>{vl(),ca=!1,pn=!1,Js=!1,yp=()=>{if(typeof SharedArrayBuffer>"u")return!1;try{return typeof MessageChannel<"u"&&new MessageChannel().port1.postMessage(new SharedArrayBuffer(1)),WebAssembly.validate(new Uint8Array([0,97,115,109,1,0,0,0,1,4,1,96,0,0,3,2,1,0,5,4,1,3,1,1,10,11,1,9,0,65,0,254,16,2,0,26,11]))}catch{return!1}},bp=()=>{try{return WebAssembly.validate(new Uint8Array([0,97,115,109,1,0,0,0,1,4,1,96,0,0,3,2,1,0,10,30,1,28,0,65,0,253,15,253,12,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,253,186,1,26,11]))}catch{return!1}},wp=()=>{try{return WebAssembly.validate(new Uint8Array([0,97,115,109,1,0,0,0,1,5,1,96,0,1,123,3,2,1,0,10,19,1,17,0,65,1,253,15,65,2,253,15,65,3,253,15,253,147,2,11]))}catch{return!1}},xl=async e=>{if(ca)return Promise.resolve();if(pn)throw new Error("multiple calls to 'initializeWebAssembly()' detected.");if(Js)throw new Error("previous call to 'initializeWebAssembly()' failed.");pn=!0;let t=e.initTimeout,r=e.numThreads;if(e.simd!==!1){if(e.simd==="relaxed"){if(!wp())throw new Error("Relaxed WebAssembly SIMD is not supported in the current environment.")}else if(!bp())throw new Error("WebAssembly SIMD is not supported in the current environment.")}let i=yp();r>1&&!i&&(typeof self<"u"&&!self.crossOriginIsolated&&console.warn("env.wasm.numThreads is set to "+r+", but this will not work unless you enable crossOriginIsolated mode. See https://web.dev/cross-origin-isolation-guide/ for more info."),console.warn("WebAssembly multi-threading is not supported in the current environment. Falling back to single-threading."),e.numThreads=r=1);let a=e.wasmPaths,n=typeof a=="string"?a:void 0,s=a==null?void 0:a.mjs,o=(s==null?void 0:s.href)??s,l=a==null?void 0:a.wasm,d=(l==null?void 0:l.href)??l,p=e.wasmBinary,[h,f]=await bg(o,n,r>1),g=!1,_=[];if(t>0&&_.push(new Promise(b=>{setTimeout(()=>{g=!0,b()},t)})),_.push(new Promise((b,x)=>{let $={numThreads:r};if(p)$.wasmBinary=p;else if(d||n)$.locateFile=w=>d??n+w;else if(o&&o.indexOf("blob:")!==0)$.locateFile=w=>new URL(w,o).href;else if(h){let w=_g();w&&($.locateFile=S=>w+S)}f($).then(w=>{pn=!1,ca=!0,Qs=w,b(),h&&URL.revokeObjectURL(h)},w=>{pn=!1,Js=!0,x(w)})})),await Promise.race(_),g)throw new Error(`WebAssembly backend initializing failed due to timeout: ${t}ms`)},Ie=()=>{if(ca&&Qs)return Qs;throw new Error("WebAssembly is not initialized yet.")}}),jt,Ba,ke,kl=L(()=>{wi(),jt=(e,t)=>{let r=Ie(),i=r.lengthBytesUTF8(e)+1,a=r._malloc(i);return r.stringToUTF8(e,a,i),t.push(a),a},Ba=(e,t,r,i)=>{if(typeof e=="object"&&e!==null){if(r.has(e))throw new Error("Circular reference in options");r.add(e)}Object.entries(e).forEach(([a,n])=>{let s=t?t+a:a;if(typeof n=="object")Ba(n,s+".",r,i);else if(typeof n=="string"||typeof n=="number")i(s,n.toString());else if(typeof n=="boolean")i(s,n?"1":"0");else throw new Error(`Can't handle extra config type: ${typeof n}`)})},ke=e=>{let t=Ie(),r=t.stackSave();try{let i=t.PTR_SIZE,a=t.stackAlloc(2*i);t._OrtGetLastError(a,a+i);let n=Number(t.getValue(a,i===4?"i32":"i64")),s=t.getValue(a+i,"*"),o=s?t.UTF8ToString(s):"";throw new Error(`${e} ERROR_CODE: ${n}, ERROR_MESSAGE: ${o}`)}finally{t.stackRestore(r)}}}),wg,s4=L(()=>{wi(),kl(),wg=e=>{let t=Ie(),r=0,i=[],a=e||{};try{if((e==null?void 0:e.logSeverityLevel)===void 0)a.logSeverityLevel=2;else if(typeof e.logSeverityLevel!="number"||!Number.isInteger(e.logSeverityLevel)||e.logSeverityLevel<0||e.logSeverityLevel>4)throw new Error(`log serverity level is not valid: ${e.logSeverityLevel}`);if((e==null?void 0:e.logVerbosityLevel)===void 0)a.logVerbosityLevel=0;else if(typeof e.logVerbosityLevel!="number"||!Number.isInteger(e.logVerbosityLevel))throw new Error(`log verbosity level is not valid: ${e.logVerbosityLevel}`);(e==null?void 0:e.terminate)===void 0&&(a.terminate=!1);let n=0;return(e==null?void 0:e.tag)!==void 0&&(n=jt(e.tag,i)),r=t._OrtCreateRunOptions(a.logSeverityLevel,a.logVerbosityLevel,!!a.terminate,n),r===0&&ke("Can't create run options."),(e==null?void 0:e.extra)!==void 0&&Ba(e.extra,"",new WeakSet,(s,o)=>{let l=jt(s,i),d=jt(o,i);t._OrtAddRunConfigEntry(r,l,d)!==0&&ke(`Can't set a run config entry: ${s} - ${o}.`)}),[r,i]}catch(n){throw r!==0&&t._OrtReleaseRunOptions(r),i.forEach(s=>t._free(s)),n}}}),$p,vp,xp,hn,kp,$g,o4=L(()=>{wi(),kl(),$p=e=>{switch(e){case"disabled":return 0;case"basic":return 1;case"extended":return 2;case"all":return 99;default:throw new Error(`unsupported graph optimization level: ${e}`)}},vp=e=>{switch(e){case"sequential":return 0;case"parallel":return 1;default:throw new Error(`unsupported execution mode: ${e}`)}},xp=e=>{e.extra||(e.extra={}),e.extra.session||(e.extra.session={});let t=e.extra.session;t.use_ort_model_bytes_directly||(t.use_ort_model_bytes_directly="1"),e.executionProviders&&e.executionProviders.some(r=>(typeof r=="string"?r:r.name)==="webgpu")&&(e.enableMemPattern=!1)},hn=(e,t,r,i)=>{let a=jt(t,i),n=jt(r,i);Ie()._OrtAddSessionConfigEntry(e,a,n)!==0&&ke(`Can't set a session config entry: ${t} - ${r}.`)},kp=async(e,t,r)=>{for(let i of t){let a=typeof i=="string"?i:i.name,n=[];switch(a){case"webnn":if(a="WEBNN",typeof i!="string"){let p=i==null?void 0:i.deviceType;p&&hn(e,"deviceType",p,r)}break;case"webgpu":if(a="JS",typeof i!="string"){let p=i;if(p!=null&&p.preferredLayout){if(p.preferredLayout!=="NCHW"&&p.preferredLayout!=="NHWC")throw new Error(`preferredLayout must be either 'NCHW' or 'NHWC': ${p.preferredLayout}`);hn(e,"preferredLayout",p.preferredLayout,r)}}break;case"wasm":case"cpu":continue;default:throw new Error(`not supported execution provider: ${a}`)}let s=jt(a,r),o=n.length,l=0,d=0;if(o>0){l=Ie()._malloc(o*Ie().PTR_SIZE),r.push(l),d=Ie()._malloc(o*Ie().PTR_SIZE),r.push(d);for(let p=0;p<o;p++)Ie().setValue(l+p*Ie().PTR_SIZE,n[p][0],"*"),Ie().setValue(d+p*Ie().PTR_SIZE,n[p][1],"*")}await Ie()._OrtAppendExecutionProvider(e,s,l,d,o)!==0&&ke(`Can't append execution provider: ${a}.`)}},$g=async e=>{let t=Ie(),r=0,i=[],a=e||{};xp(a);try{let n=$p(a.graphOptimizationLevel??"all"),s=vp(a.executionMode??"sequential"),o=typeof a.logId=="string"?jt(a.logId,i):0,l=a.logSeverityLevel??2;if(!Number.isInteger(l)||l<0||l>4)throw new Error(`log serverity level is not valid: ${l}`);let d=a.logVerbosityLevel??0;if(!Number.isInteger(d)||d<0||d>4)throw new Error(`log verbosity level is not valid: ${d}`);let p=typeof a.optimizedModelFilePath=="string"?jt(a.optimizedModelFilePath,i):0;if(r=t._OrtCreateSessionOptions(n,!!a.enableCpuMemArena,!!a.enableMemPattern,s,!!a.enableProfiling,0,o,l,d,p),r===0&&ke("Can't create session options."),a.executionProviders&&await kp(r,a.executionProviders,i),a.enableGraphCapture!==void 0){if(typeof a.enableGraphCapture!="boolean")throw new Error(`enableGraphCapture must be a boolean value: ${a.enableGraphCapture}`);hn(r,"enableGraphCapture",a.enableGraphCapture.toString(),i)}if(a.freeDimensionOverrides)for(let[h,f]of Object.entries(a.freeDimensionOverrides)){if(typeof h!="string")throw new Error(`free dimension override name must be a string: ${h}`);if(typeof f!="number"||!Number.isInteger(f)||f<0)throw new Error(`free dimension override value must be a non-negative integer: ${f}`);let g=jt(h,i);t._OrtAddFreeDimensionOverride(r,g,f)!==0&&ke(`Can't set a free dimension override: ${h} - ${f}.`)}return a.extra!==void 0&&Ba(a.extra,"",new WeakSet,(h,f)=>{hn(r,h,f,i)}),[r,i]}catch(n){throw r!==0&&t._OrtReleaseSessionOptions(r)!==0&&ke("Can't release session options."),i.forEach(s=>t._free(s)),n}}}),ri,vr,ii,ds,Ma,Sl,El,uu,se=L(()=>{ri=e=>{switch(e){case"int8":return 3;case"uint8":return 2;case"bool":return 9;case"int16":return 5;case"uint16":return 4;case"int32":return 6;case"uint32":return 12;case"float16":return 10;case"float32":return 1;case"float64":return 11;case"string":return 8;case"int64":return 7;case"uint64":return 13;case"int4":return 22;case"uint4":return 21;default:throw new Error(`unsupported data type: ${e}`)}},vr=e=>{switch(e){case 3:return"int8";case 2:return"uint8";case 9:return"bool";case 5:return"int16";case 4:return"uint16";case 6:return"int32";case 12:return"uint32";case 10:return"float16";case 1:return"float32";case 11:return"float64";case 8:return"string";case 7:return"int64";case 13:return"uint64";case 22:return"int4";case 21:return"uint4";default:throw new Error(`unsupported data type: ${e}`)}},ii=(e,t)=>{let r=[-1,4,1,1,2,2,4,8,-1,1,2,8,4,8,-1,-1,-1,-1,-1,-1,-1,.5,.5][e],i=typeof t=="number"?t:t.reduce((a,n)=>a*n,1);return r>0?Math.ceil(i*r):void 0},ds=e=>{switch(e){case"float16":return typeof Float16Array<"u"&&Float16Array.from?Float16Array:Uint16Array;case"float32":return Float32Array;case"uint8":return Uint8Array;case"int8":return Int8Array;case"uint16":return Uint16Array;case"int16":return Int16Array;case"int32":return Int32Array;case"bool":return Uint8Array;case"float64":return Float64Array;case"uint32":return Uint32Array;case"int64":return BigInt64Array;case"uint64":return BigUint64Array;default:throw new Error(`unsupported type: ${e}`)}},Ma=e=>{switch(e){case"verbose":return 0;case"info":return 1;case"warning":return 2;case"error":return 3;case"fatal":return 4;default:throw new Error(`unsupported logging level: ${e}`)}},Sl=e=>e==="float32"||e==="float16"||e==="int32"||e==="int64"||e==="uint32"||e==="uint8"||e==="bool"||e==="uint4"||e==="int4",El=e=>e==="float32"||e==="float16"||e==="int32"||e==="int64"||e==="uint32"||e==="uint64"||e==="int8"||e==="uint8"||e==="bool"||e==="uint4"||e==="int4",uu=e=>{switch(e){case"none":return 0;case"cpu":return 1;case"cpu-pinned":return 2;case"texture":return 3;case"gpu-buffer":return 4;case"ml-tensor":return 5;default:throw new Error(`unsupported data location: ${e}`)}}}),Tl,vg=L(()=>{$l(),Tl=async e=>{if(typeof e=="string"){let t=await fetch(e);if(!t.ok)throw new Error(`failed to load external data file: ${e}`);let r=t.headers.get("Content-Length"),i=r?parseInt(r,10):0;if(i<1073741824)return new Uint8Array(await t.arrayBuffer());{if(!t.body)throw new Error(`failed to load external data file: ${e}, no response body.`);let a=t.body.getReader(),n;try{n=new ArrayBuffer(i)}catch(o){if(o instanceof RangeError){let l=Math.ceil(i/65536);n=new WebAssembly.Memory({initial:l,maximum:l}).buffer}else throw o}let s=0;for(;;){let{done:o,value:l}=await a.read();if(o)break;let d=l.byteLength;new Uint8Array(n,s,d).set(l),s+=d}return new Uint8Array(n,0,i)}}else return e instanceof Blob?new Uint8Array(await e.arrayBuffer()):e instanceof Uint8Array?e:new Uint8Array(e)}}),Sp,Ep,Tp,Ip,Il,Ap,me,Tr=L(()=>{se(),Sp=["V","I","W","E","F"],Ep=(e,t)=>{console.log(`[${Sp[e]},${new Date().toISOString()}]${t}`)},Il=(e,t)=>{Tp=e,Ip=t},Ap=(e,t)=>{let r=Ma(e),i=Ma(Tp);r>=i&&Ep(r,typeof t=="function"?t():t)},me=(...e)=>{Ip&&Ap(...e)}}),Cp,qi,O,Na,xg,kg,Sg,de=L(()=>{Cp=class{static calcMatMulShape(e,t){return e[1]!==t[0]?void 0:[e[0],t[1]]}},qi=class{static calcShape(e,t,r=!1){let i=e.length,a=t.length;if(i===0)return t;if(a===0)return e;let n=Math.max(e.length,t.length),s=new Array(n);if(r){if(i<2||a<2)return;let o=Cp.calcMatMulShape([e[i-2],e[i-1]],[t[a-2],t[a-1]]);if(o===void 0)return;[s[n-2],s[n-1]]=o}for(let o=r?3:1;o<=n;o++){let l=i-o<0?1:e[i-o],d=a-o<0?1:t[a-o];if(l!==d&&l>1&&d>1)return;let p=Math.max(l,d);if(l&&d)s[n-o]=Math.max(l,d);else{if(p>1)return;s[n-o]=0}}return s}static isValidBroadcast(e,t){let r=e.length,i=t.length;if(r>i)return!1;for(let a=1;a<=r;a++)if(e[r-a]!==1&&e[r-a]!==t[i-a])return!1;return!0}},O=class ka{static size(t){return ka.getSizeFromDimensionRange(t,0,t.length)}static convertShape(t,r=4){let i=t.length;if(i===0)return[];let a=new Array(i),n=i-1;for(;n>=0;){if(t[n]%r===0){a[n]=t[n]/r;break}if(r%t[n]!==0)throw new Error("cannot convert shape");a[n]=1,r/=t[n],n--}for(n--;n>=0;n--)a[n]=t[n];return a}static sizeFromDimension(t,r){if(r<0||r>t.length)throw new Error(`invalid dimension of ${r} for sizeFromDimension as Tensor has ${t.length} dimensions.`);return ka.getSizeFromDimensionRange(t,r,t.length)}static sizeToDimension(t,r){if(r<0||r>t.length)throw new Error(`invalid dimension of ${r} for sizeToDimension as Tensor has ${t.length} dimensions.`);return ka.getSizeFromDimensionRange(t,0,r)}static getSizeFromDimensionRange(t,r,i){let a=1;for(let n=r;n<i;n++){if(t[n]<0)throw new Error("cannot get valid size from specified dimension range. Most likely the range contains negative values in them.");a*=Number(t[n])}return a}static computeStrides(t){let r=t.length;if(r===0)return[];if(r===1)return[1];let i=new Array(r);i[r-1]=1,i[r-2]=t[r-1];for(let a=r-3;a>=0;--a)i[a]=i[a+1]*t[a+1];return i}static normalizeAxis(t,r){if(t<-r&&t>=r)throw new Error("unsupported axis for this operation.");return t<0?t+r:t}static normalizeAxes(t,r){return t.map(i=>this.normalizeAxis(i,r??t.length))}static sortBasedOnPerm(t,r){return r?r.map(i=>t[i]):t.slice().reverse()}static padShape(t,r){let i=t.length;return t.map((a,n)=>a+r[n]+r[n+i])}static areEqual(t,r){return t.length!==r.length?!1:t.every((i,a)=>i===r[a])}},Na=class Sn{static adjustPoolAttributes(t,r,i,a,n,s){if(!t&&i.length!==r.length-2)throw new Error("length of specified kernel shapes should be 2 less than length of input dimensions");if(t)for(let o=0;o<r.length-2;o++)o>=i.length?i.push(r[o+2]):i[o]=r[o+2];for(let o=0;o<i.length;o++)if(o<a.length){if(a[o]<0)throw new Error("strides should be greater than or equal to 1")}else a.push(1);for(let o=0;o<i.length;o++)if(o<n.length){if(n[o]<0)throw new Error("dilations should be greater than or equal to 1")}else n.push(1);for(let o=0;o<i.length*2;o++)if(o<s.length){if(s[o]<0)throw new Error("pad should be greater than or equal to 1")}else s.push(0);for(let o=0;o<i.length;o++){if(i[o]<=0)throw new Error("kernel shapes need to be greater than 0");if(s[o]>=i[o]||s[o+i.length]>=i[o])throw new Error("pads should be smaller than kernel")}}static adjustPadsBasedOnAutoPad(t,r,i,a,n,s,o){if(o){if(n.length!==2*(t.length-2))throw new Error("length of pads should be twice the length of data dimensions");if(r.length!==t.length-2)throw new Error("length of strides should be the length of data dimensions");if(a.length!==t.length-2)throw new Error("length of kernel shapes should be the length of data dimensions");for(let l=0;l<t.length-2;l++)Sn.adjustPadAndReturnShape(t[l+(s?1:2)],r[l],i[l],a[l],n,l,l+t.length-2,o)}}static computePoolOutputShape(t,r,i,a,n,s,o){if(r.length<=0)throw new Error("input shape must be of size greater than 0");let l=[r[0],r[1]];return Sn.computeShapeHelper(t,r,l,i,a,n,s,o),l}static computeConvOutputShape(t,r,i,a,n,s,o){if(t.length<=0||r.length<=0)throw new Error("invalid input tensor dims or invalid filter tensor dims");let l=[t[0],r[0]];return Sn.computeShapeHelper(!1,t,l,i,a,n,s,o),l}static computeShapeHelper(t,r,i,a,n,s,o,l){if(t)for(let d=0;d<r.length-2;d++)i.push(1);else for(let d=0;d<r.length-2;d++)i.push(Sn.adjustPadAndReturnShape(r[d+2],a[d],n[d],s[d],o,d,d+r.length-2,l))}static adjustPadAndReturnShape(t,r,i,a,n,s,o,l){let d=i*(a-1)+1;if(l&&l!=="NOTSET")switch(l){case"VALID":return n[s]=0,n[o]=0,Math.floor((t-d)/r+1);case"SAME_LOWER":case"SAME_UPPER":if(i!==1)throw new Error("Dilation not supported for SAME_UPPER or SAME_LOWER");{let p=((t+r-1)/r-1)*r+a-t;return n[s]=Math.floor(l==="SAME_LOWER"?(p+1)/2:p/2),n[o]=p-n[s],Math.floor((t+p-a)/r+1)}default:throw new Error("Unsupported AutoPad type")}else return Math.floor((t+n[s]+n[o]-d)/r+1)}},xg=class{static getShapeOfGemmResult(e,t,r,i,a){if(e.length!==2||r.length!==2)throw new Error("shape need to be of size 2");let n,s,o;t?(n=e[1],s=e[0]):(n=e[0],s=e[1]);let l=-1;if(i?(o=r[0],l=1):(o=r[1],l=0),r[l]!==s)throw new Error("dimension mismatch");if(n<=0||o<=0||s<=0)throw new Error("invalid shape specified");if(a&&!qi.isValidBroadcast(a,[n,o]))throw new Error("gemm: invalid bias shape for broadcast");return[n,o,s]}},kg=-34028234663852886e22,Sg=34028234663852886e22}),Al,Eg=L(()=>{se(),Al=(e,t)=>new(ds(t))(e)}),eo,lu,to,Op,ro,zp,io,no,ao,Rp,Tg,u4=L(()=>{se(),Tr(),eo=new Map([["float32",32],["float16",16],["int32",32],["uint32",32],["int64",64],["uint64",64],["int8",8],["uint8",8],["int4",4],["uint4",4]]),lu=(e,t)=>{if(t==="int32")return e;let r=eo.get(t);if(!r)throw new Error(`WebNN backend does not support data type: ${t}`);let i=r/8;if(e.byteLength%i!==0)throw new Error(`Invalid Uint8Array length - must be a multiple of ${i}.`);let a=e.byteLength/i,n=new(ds(t))(e.buffer,e.byteOffset,a);switch(t){case"int64":case"uint64":{let s=new Int32Array(a);for(let o=0;o<a;o++){let l=n[o];if(l>2147483647n||l<-2147483648n)throw new Error("Can not convert int64 data to int32 - value out of range.");s[o]=Number(l)}return new Uint8Array(s.buffer)}case"int8":case"uint8":case"uint32":{if(t==="uint32"&&n.some(o=>o>2147483647))throw new Error("Can not convert uint32 data to int32 - value out of range.");let s=Int32Array.from(n,Number);return new Uint8Array(s.buffer)}default:throw new Error(`Unsupported data conversion from ${t} to 'int32'`)}},to=(e,t)=>{if(t==="int32")return e;if(e.byteLength%4!==0)throw new Error("Invalid Uint8Array length - must be a multiple of 4 (int32).");let r=e.byteLength/4,i=new Int32Array(e.buffer,e.byteOffset,r);switch(t){case"int64":{let a=BigInt64Array.from(i,BigInt);return new Uint8Array(a.buffer)}case"uint64":{if(i.some(n=>n<0))throw new Error("Can not convert int32 data to uin64 - negative value found.");let a=BigUint64Array.from(i,BigInt);return new Uint8Array(a.buffer)}case"int8":{if(i.some(n=>n<-128||n>127))throw new Error("Can not convert int32 data to int8 - value out of range.");let a=Int8Array.from(i,Number);return new Uint8Array(a.buffer)}case"uint8":{if(i.some(a=>a<0||a>255))throw new Error("Can not convert int32 data to uint8 - value out of range.");return Uint8Array.from(i,Number)}case"uint32":{if(i.some(n=>n<0))throw new Error("Can not convert int32 data to uint32 - negative value found.");let a=Uint32Array.from(i,Number);return new Uint8Array(a.buffer)}default:throw new Error(`Unsupported data conversion from 'int32' to ${t}`)}},Op=1,ro=()=>Op++,zp=new Map([["int8","int32"],["uint8","int32"],["uint32","int32"],["int64","int32"]]),io=(e,t)=>{let r=eo.get(e);if(!r)throw new Error(`WebNN backend does not support data type: ${e}`);return t.length>0?Math.ceil(t.reduce((i,a)=>i*a)*r/8):0},no=class{constructor(e){this.isDataConverted=!1;let{sessionId:t,context:r,tensor:i,dataType:a,shape:n,fallbackDataType:s}=e;this.sessionId=t,this.mlContext=r,this.mlTensor=i,this.dataType=a,this.tensorShape=n,this.fallbackDataType=s}get tensor(){return this.mlTensor}get type(){return this.dataType}get fallbackType(){return this.fallbackDataType}get shape(){return this.tensorShape}get byteLength(){return io(this.dataType,this.tensorShape)}destroy(){me("verbose",()=>"[WebNN] TensorWrapper.destroy"),this.mlTensor.destroy()}write(e){this.mlContext.writeTensor(this.mlTensor,e)}async read(e){if(this.fallbackDataType){let t=await this.mlContext.readTensor(this.mlTensor),r=to(new Uint8Array(t),this.dataType);if(e){(e instanceof ArrayBuffer?new Uint8Array(e):new Uint8Array(e.buffer,e.byteOffset,e.byteLength)).set(r);return}else return r.buffer}else return e?this.mlContext.readTensor(this.mlTensor,e):this.mlContext.readTensor(this.mlTensor)}canReuseTensor(e,t,r){return this.mlContext===e&&this.dataType===t&&this.tensorShape.length===r.length&&this.tensorShape.every((i,a)=>i===r[a])}setIsDataConverted(e){this.isDataConverted=e}},ao=class{constructor(e,t){this.tensorManager=e,this.wrapper=t}get tensorWrapper(){return this.wrapper}releaseTensor(){this.tensorWrapper&&(this.tensorManager.releaseTensor(this.tensorWrapper),this.wrapper=void 0)}async ensureTensor(e,t,r,i){let a=this.tensorManager.getMLContext(e),n;if(!a.opSupportLimits().input.dataTypes.includes(t)){if(n=zp.get(t),!n||!a.opSupportLimits().input.dataTypes.includes(n))throw new Error(`WebNN backend does not support data type: ${t}`);me("verbose",()=>`[WebNN] TensorIdTracker.ensureTensor: fallback dataType from ${t} to ${n}`)}if(this.wrapper){if(this.wrapper.canReuseTensor(a,t,r))return this.wrapper.tensor;if(i){if(this.wrapper.byteLength!==io(t,r))throw new Error("Unable to copy data to tensor with different size.");this.activeUpload=new Uint8Array(await this.wrapper.read())}this.tensorManager.releaseTensor(this.wrapper)}let s=typeof MLTensorUsage>"u"?void 0:MLTensorUsage.READ|MLTensorUsage.WRITE;return this.wrapper=await this.tensorManager.getCachedTensor(e,t,r,s,!0,!0,n),i&&this.activeUpload&&(this.wrapper.write(this.activeUpload),this.activeUpload=void 0),this.wrapper.tensor}upload(e){let t=e;if(this.wrapper){if(this.wrapper.fallbackType)if(this.wrapper.fallbackType==="int32")t=lu(e,this.wrapper.type),this.wrapper.setIsDataConverted(!0);else throw new Error(`Unsupported fallback data type: ${this.wrapper.fallbackType}`);if(e.byteLength===this.wrapper.byteLength){this.wrapper.write(t);return}else me("verbose",()=>"Data size does not match tensor size. Releasing tensor."),this.releaseTensor()}this.activeUpload?this.activeUpload.set(t):this.activeUpload=new Uint8Array(t)}async download(e){var t,r;if(this.activeUpload){let i=(t=this.wrapper)!=null&&t.isDataConverted?to(this.activeUpload,(r=this.wrapper)==null?void 0:r.type):this.activeUpload;if(e){e instanceof ArrayBuffer?new Uint8Array(e).set(i):new Uint8Array(e.buffer,e.byteOffset,e.byteLength).set(i);return}else return i.buffer}if(!this.wrapper)throw new Error("Tensor has not been created.");return e?this.wrapper.read(e):this.wrapper.read()}},Rp=class{constructor(e){this.backend=e,this.tensorTrackersById=new Map,this.freeTensors=[],this.externalTensors=new Set}getMLContext(e){let t=this.backend.getMLContext(e);if(!t)throw new Error("MLContext not found for session.");return t}reserveTensorId(){let e=ro();return this.tensorTrackersById.set(e,new ao(this)),e}releaseTensorId(e){let t=this.tensorTrackersById.get(e);t&&(this.tensorTrackersById.delete(e),t.tensorWrapper&&this.releaseTensor(t.tensorWrapper))}async ensureTensor(e,t,r,i,a){me("verbose",()=>`[WebNN] TensorManager.ensureTensor {tensorId: ${t}, dataType: ${r}, shape: ${i}, copyOld: ${a}}`);let n=this.tensorTrackersById.get(t);if(!n)throw new Error("Tensor not found.");return n.ensureTensor(e,r,i,a)}upload(e,t){let r=this.tensorTrackersById.get(e);if(!r)throw new Error("Tensor not found.");r.upload(t)}async download(e,t){me("verbose",()=>`[WebNN] TensorManager.download {tensorId: ${e}, dstBuffer: ${t==null?void 0:t.byteLength}}`);let r=this.tensorTrackersById.get(e);if(!r)throw new Error("Tensor not found.");return r.download(t)}releaseTensorsForSession(e){for(let t of this.freeTensors)t.sessionId===e&&t.destroy();this.freeTensors=this.freeTensors.filter(t=>t.sessionId!==e)}registerTensor(e,t,r,i){let a=this.getMLContext(e),n=ro(),s=new no({sessionId:e,context:a,tensor:t,dataType:r,shape:i});return this.tensorTrackersById.set(n,new ao(this,s)),this.externalTensors.add(s),n}async getCachedTensor(e,t,r,i,a,n,s){let o=this.getMLContext(e);for(let[d,p]of this.freeTensors.entries())if(p.canReuseTensor(o,t,r)){me("verbose",()=>`[WebNN] Reusing tensor {dataType: ${t}, ${s?`fallbackDataType: ${s},`:""} shape: ${r}`);let h=this.freeTensors.splice(d,1)[0];return h.sessionId=e,h}me("verbose",()=>`[WebNN] MLContext.createTensor {dataType: ${t}, ${s?`fallbackDataType: ${s},`:""} shape: ${r}}`);let l=await o.createTensor({dataType:s??t,shape:r,dimensions:r,usage:i,writable:a,readable:n});return new no({sessionId:e,context:o,tensor:l,dataType:t,shape:r,fallbackDataType:s})}releaseTensor(e){this.externalTensors.has(e)&&this.externalTensors.delete(e),this.freeTensors.push(e)}},Tg=(...e)=>new Rp(...e)}),fn,Bp,Ig,l4=L(()=>{se(),wi(),Eg(),u4(),Tr(),fn=new Map([[1,"float32"],[10,"float16"],[6,"int32"],[12,"uint32"],[7,"int64"],[13,"uint64"],[22,"int4"],[21,"uint4"],[3,"int8"],[2,"uint8"],[9,"uint8"]]),Bp=(e,t)=>{if(e===t)return!0;if(e===void 0||t===void 0)return!1;let r=Object.keys(e).sort(),i=Object.keys(t).sort();return r.length===i.length&&r.every((a,n)=>a===i[n]&&e[a]===t[a])},Ig=class{constructor(e){this.tensorManager=Tg(this),this.mlContextBySessionId=new Map,this.sessionIdsByMLContext=new Map,this.mlContextCache=[],this.sessionGraphInputs=new Map,this.sessionGraphOutputs=new Map,this.temporaryGraphInputs=[],this.temporaryGraphOutputs=[],this.temporarySessionTensorIds=new Map,Il(e.logLevel,!!e.debug)}get currentSessionId(){if(this.activeSessionId===void 0)throw new Error("No active session");return this.activeSessionId}onRunStart(e){me("verbose",()=>`[WebNN] onRunStart {sessionId: ${e}}`),this.activeSessionId=e}onRunEnd(e){me("verbose",()=>`[WebNN] onRunEnd {sessionId: ${e}}`);let t=this.temporarySessionTensorIds.get(e);if(t){for(let r of t)me("verbose",()=>`[WebNN] releasing temporary tensor {tensorId: ${r}}`),this.tensorManager.releaseTensorId(r);this.temporarySessionTensorIds.delete(e),this.activeSessionId=void 0}}async createMLContext(e){if(e instanceof GPUDevice){let r=this.mlContextCache.findIndex(i=>i.gpuDevice===e);if(r!==-1)return this.mlContextCache[r].mlContext;{let i=await navigator.ml.createContext(e);return this.mlContextCache.push({gpuDevice:e,mlContext:i}),i}}else if(e===void 0){let r=this.mlContextCache.findIndex(i=>i.options===void 0&&i.gpuDevice===void 0);if(r!==-1)return this.mlContextCache[r].mlContext;{let i=await navigator.ml.createContext();return this.mlContextCache.push({mlContext:i}),i}}let t=this.mlContextCache.findIndex(r=>Bp(r.options,e));if(t!==-1)return this.mlContextCache[t].mlContext;{let r=await navigator.ml.createContext(e);return this.mlContextCache.push({options:e,mlContext:r}),r}}registerMLContext(e,t){this.mlContextBySessionId.set(e,t);let r=this.sessionIdsByMLContext.get(t);r||(r=new Set,this.sessionIdsByMLContext.set(t,r)),r.add(e),this.temporaryGraphInputs.length>0&&(this.sessionGraphInputs.set(e,this.temporaryGraphInputs),this.temporaryGraphInputs=[]),this.temporaryGraphOutputs.length>0&&(this.sessionGraphOutputs.set(e,this.temporaryGraphOutputs),this.temporaryGraphOutputs=[])}onReleaseSession(e){this.sessionGraphInputs.delete(e),this.sessionGraphOutputs.delete(e);let t=this.mlContextBySessionId.get(e);if(!t)return;this.tensorManager.releaseTensorsForSession(e),this.mlContextBySessionId.delete(e);let r=this.sessionIdsByMLContext.get(t);if(r.delete(e),r.size===0){this.sessionIdsByMLContext.delete(t);let i=this.mlContextCache.findIndex(a=>a.mlContext===t);i!==-1&&this.mlContextCache.splice(i,1)}}getMLContext(e){return this.mlContextBySessionId.get(e)}reserveTensorId(){return this.tensorManager.reserveTensorId()}releaseTensorId(e){me("verbose",()=>`[WebNN] releaseTensorId {tensorId: ${e}}`),this.tensorManager.releaseTensorId(e)}async ensureTensor(e,t,r,i,a){let n=fn.get(r);if(!n)throw new Error(`Unsupported ONNX data type: ${r}`);return this.tensorManager.ensureTensor(e??this.currentSessionId,t,n,i,a)}async createTemporaryTensor(e,t,r){me("verbose",()=>`[WebNN] createTemporaryTensor {onnxDataType: ${t}, shape: ${r}}`);let i=fn.get(t);if(!i)throw new Error(`Unsupported ONNX data type: ${t}`);let a=this.tensorManager.reserveTensorId();await this.tensorManager.ensureTensor(e,a,i,r,!1);let n=this.temporarySessionTensorIds.get(e);return n?n.push(a):this.temporarySessionTensorIds.set(e,[a]),a}uploadTensor(e,t){if(!Ie().shouldTransferToMLTensor)throw new Error("Trying to upload to a MLTensor while shouldTransferToMLTensor is false");me("verbose",()=>`[WebNN] uploadTensor {tensorId: ${e}, data: ${t.byteLength}}`),this.tensorManager.upload(e,t)}async downloadTensor(e,t){return this.tensorManager.download(e,t)}createMLTensorDownloader(e,t){return async()=>{let r=await this.tensorManager.download(e);return Al(r,t)}}registerMLTensor(e,t,r,i){let a=fn.get(r);if(!a)throw new Error(`Unsupported ONNX data type: ${r}`);let n=this.tensorManager.registerTensor(e,t,a,i);return me("verbose",()=>`[WebNN] registerMLTensor {tensor: ${t}, dataType: ${a}, dimensions: ${i}} -> {tensorId: ${n}}`),n}registerMLConstant(e,t,r,i,a,n,s=!1){if(!n)throw new Error("External mounted files are not available.");let o=e;e.startsWith("./")&&(o=e.substring(2));let l=n.get(o);if(!l)throw new Error(`File with name ${o} not found in preloaded files.`);if(t+r>l.byteLength)throw new Error("Out of bounds: data offset and length exceed the external file data size.");let d=l.slice(t,t+r).buffer,p;switch(a.dataType){case"float32":p=new Float32Array(d);break;case"float16":p=typeof Float16Array<"u"&&Float16Array.from?new Float16Array(d):new Uint16Array(d);break;case"int32":p=new Int32Array(d);break;case"uint32":p=new Uint32Array(d);break;case"int64":if(s){let h=lu(new Uint8Array(d),"int64");p=new Int32Array(h.buffer),a.dataType="int32"}else p=new BigInt64Array(d);break;case"uint64":p=new BigUint64Array(d);break;case"int8":p=new Int8Array(d);break;case"int4":case"uint4":case"uint8":p=new Uint8Array(d);break;default:throw new Error(`Unsupported data type: ${a.dataType} in creating WebNN Constant from external data.`)}return me("verbose",()=>`[WebNN] registerMLConstant {dataType: ${a.dataType}, shape: ${a.shape}}} ${s?"(Note: it was int64 data type and registered to int32 as workaround)":""}`),i.constant(a,p)}registerGraphInput(e){this.temporaryGraphInputs.push(e)}registerGraphOutput(e){this.temporaryGraphOutputs.push(e)}isGraphInput(e,t){let r=this.sessionGraphInputs.get(e);return r?r.includes(t):!1}isGraphOutput(e,t){let r=this.sessionGraphOutputs.get(e);return r?r.includes(t):!1}isGraphInputOutputTypeSupported(e,t,r=!0){let i=this.mlContextBySessionId.get(e),a=fn.get(ri(t));return typeof a>"u"?!1:r?!!(i!=null&&i.opSupportLimits().input.dataTypes.includes(a)):!!(i!=null&&i.opSupportLimits().output.dataTypes.includes(a))}flush(){}}}),Cl=L(()=>{}),so,pa,ha,Mp,Np,oo,du,Pp,Ag,d4=L(()=>{Tr(),Cl(),so=new Map([[64,250],[128,200],[256,200],[512,200],[2048,230],[4096,200],[8192,50],[16384,50],[32768,50],[65536,50],[131072,50],[262144,50],[524288,50],[1048576,50],[2097152,30],[4194304,20],[8388608,10],[12582912,10],[16777216,10],[26214400,15],[33554432,22],[44236800,2],[58982400,6],[67108864,6],[134217728,6],[167772160,6]]),pa=[],ha=e=>Math.ceil(Number(e)/16)*16,Mp=e=>{for(let t=0;t<pa.length;t++){let r=pa[t];if(e<=r)return r}return Math.ceil(e/16)*16},Np=1,oo=()=>Np++,du=async(e,t,r,i)=>{let a=ha(r),n=e.device.createBuffer({size:a,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ});try{let s=e.getCommandEncoder();e.endComputePass(),s.copyBufferToBuffer(t,0,n,0,a),e.flush(),await n.mapAsync(GPUMapMode.READ);let o=n.getMappedRange();if(i){let l=i();return l.set(new Uint8Array(o,0,r)),l}else return new Uint8Array(o.slice(0,r))}finally{n.destroy()}},Pp=class{constructor(e){this.backend=e,this.storageCache=new Map,this.freeBuffers=new Map,this.freeUniformBuffers=new Map,this.buffersPending=[],this.capturedPendingBuffers=new Map;for(let[t]of so)pa.push(t),this.freeBuffers.set(t,[]),this.freeUniformBuffers.set(t,[]);this.sessionCount=0}upload(e,t){let r=t.buffer,i=t.byteOffset,a=t.byteLength,n=ha(a),s=this.storageCache.get(e);if(!s)throw new Error("gpu data for uploading does not exist");if(Number(s.originalSize)!==a)throw new Error(`inconsistent data size. gpu data size=${s.originalSize}, data size=${a}`);let o=this.backend.device.createBuffer({mappedAtCreation:!0,size:n,usage:GPUBufferUsage.MAP_WRITE|GPUBufferUsage.COPY_SRC}),l=o.getMappedRange();new Uint8Array(l).set(new Uint8Array(r,i,a)),o.unmap();let d=this.backend.device.createCommandEncoder();d.copyBufferToBuffer(o,0,s.gpuData.buffer,0,n),this.backend.device.queue.submit([d.finish()]),o.destroy(),me("verbose",()=>`[WebGPU] GpuDataManager.upload(id=${e})`)}memcpy(e,t){let r=this.storageCache.get(e);if(!r)throw new Error("source gpu data for memcpy does not exist");let i=this.storageCache.get(t);if(!i)throw new Error("destination gpu data for memcpy does not exist");if(r.originalSize!==i.originalSize)throw new Error("inconsistent source and destination gpu data size");let a=ha(r.originalSize),n=this.backend.getCommandEncoder();this.backend.endComputePass(),n.copyBufferToBuffer(r.gpuData.buffer,0,i.gpuData.buffer,0,a)}registerExternalBuffer(e,t,r){let i;if(r){if(i=r[0],e===r[1])return me("verbose",()=>`[WebGPU] GpuDataManager.registerExternalBuffer(size=${t}) => id=${i}, buffer is the same, skip.`),i;if(this.backend.capturedCommandList.has(this.backend.currentSessionId))throw new Error(`Registering a different external buffer under graph capture mode is not supported yet.
             Please use the previous external buffer!`)}else i=oo();return this.storageCache.set(i,{gpuData:{id:i,type:0,buffer:e},originalSize:t}),me("verbose",()=>`[WebGPU] GpuDataManager.registerExternalBuffer(size=${t}) => id=${i}, registered.`),i}unregisterExternalBuffer(e){e!==void 0&&(this.storageCache.delete(e),me("verbose",()=>`[WebGPU] GpuDataManager.unregisterExternalBuffer() => id=${e}`))}create(e,t=GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC|GPUBufferUsage.COPY_DST){let r=Mp(e),i,a=(t&GPUBufferUsage.STORAGE)===GPUBufferUsage.STORAGE,n=(t&GPUBufferUsage.UNIFORM)===GPUBufferUsage.UNIFORM;if(a||n){let o=(a?this.freeBuffers:this.freeUniformBuffers).get(r);o?o.length>0?i=o.pop():i=this.backend.device.createBuffer({size:r,usage:t}):i=this.backend.device.createBuffer({size:r,usage:t})}else i=this.backend.device.createBuffer({size:r,usage:t});let s={id:oo(),type:0,buffer:i};return this.storageCache.set(s.id,{gpuData:s,originalSize:Number(e)}),me("verbose",()=>`[WebGPU] GpuDataManager.create(size=${e}) => id=${s.id}`),s}get(e){var t;return(t=this.storageCache.get(e))==null?void 0:t.gpuData}release(e){let t=typeof e=="bigint"?Number(e):e,r=this.storageCache.get(t);if(!r){if(this.storageCache.size===0)return 0;throw new Error("releasing data does not exist")}return me("verbose",()=>`[WebGPU] GpuDataManager.release(id=${t}), gpuDataId=${r.gpuData.id}`),this.storageCache.delete(t),this.buffersPending.push(r.gpuData.buffer),r.originalSize}async download(e,t){let r=this.storageCache.get(Number(e));if(!r)throw new Error("data does not exist");await du(this.backend,r.gpuData.buffer,r.originalSize,t)}refreshPendingBuffers(){if(this.buffersPending.length!==0)if(this.backend.sessionStatus==="default"){for(let e of this.buffersPending){let t=so.get(e.size);if((e.usage&GPUBufferUsage.STORAGE)===GPUBufferUsage.STORAGE){let r=this.freeBuffers.get(e.size)||[];t===void 0||r.length>=t?e.destroy():r.push(e)}else if((e.usage&GPUBufferUsage.UNIFORM)===GPUBufferUsage.UNIFORM){let r=this.freeUniformBuffers.get(e.size)||[];t===void 0||r.length>=t?e.destroy():r.push(e)}else e.destroy()}this.buffersPending=[]}else{let e=this.capturedPendingBuffers.get(this.backend.currentSessionId);e||(e=[],this.capturedPendingBuffers.set(this.backend.currentSessionId,e));for(let t of this.buffersPending)e.push(t);this.buffersPending=[]}}dispose(){this.freeBuffers.forEach(e=>{e.forEach(t=>{t.destroy()})}),this.freeUniformBuffers.forEach(e=>{e.forEach(t=>{t.destroy()})}),this.storageCache.forEach(e=>{e.gpuData.buffer.destroy()}),this.capturedPendingBuffers.forEach(e=>{e.forEach(t=>{t.destroy()})}),this.storageCache=new Map,this.freeBuffers=new Map,this.freeUniformBuffers=new Map,this.capturedPendingBuffers=new Map}onCreateSession(){this.sessionCount+=1}onReleaseSession(e){let t=this.capturedPendingBuffers.get(e);t&&(t.forEach(r=>{r.destroy()}),this.capturedPendingBuffers.delete(e)),this.sessionCount-=1,this.sessionCount===0&&(me("warning",()=>"[WebGPU] Clearing webgpu buffer cache"),this.storageCache.forEach(r=>{r.gpuData.buffer.destroy()}),this.storageCache=new Map)}},Ag=(...e)=>new Pp(...e)}),Dp,be,Ve=L(()=>{Dp=class{constructor(e){Object.assign(this,e)}get cacheKey(){return this.key||(this.key=Object.getOwnPropertyNames(this).sort().map(e=>`${this[e]}`).join(";")),this.key}},be=e=>new Dp(e)}),Hi,fa,Je,st,J,Ne,cu,Oi,Gr,Z,mn,M,K,Cg,Ol,Lp,Og,ce=L(()=>{se(),de(),Hi=64,fa=(e,t)=>{if(t===3)throw new Error("vec3 has same alignment as vec4, use vec4 instead");switch(Number(e)){case 10:return t>1?`vec${t}<f16>`:"f16";case 1:return t>1?`vec${t}<f32>`:"f32";case 6:return t>1?`vec${t}<i32>`:"i32";case 12:return t>1?`vec${t}<u32>`:"u32";case 7:if(t>1)throw new Error("currently not supported vecX of uint64 yet");return["vec2<u32>","i32"];case 13:if(t>1)throw new Error("currently not supported vecX of uint64 yet");return["vec2<u32>","u32"];case 9:if(t!==4)throw new Error("bool must be vec4");return["u32","vec4<bool>"];case 22:return"i32";case 21:return"u32";default:throw new Error(`Unknown data type: ${e}`)}},Je=(e,t=1)=>{let r=fa(e,t);return typeof r=="string"?r:r[0]},st=(e,t=1)=>{let r=fa(e,t);return typeof r=="string"?r:r[1]},J=(...e)=>{let t=[];return e.forEach(r=>{r.length!==0&&t.push({type:12,data:r},{type:12,data:O.computeStrides(r)})}),t},Ne=e=>e%4===0?4:e%2===0?2:1,cu=(e="f32",t,r="0")=>!t||t===1?`${e}(${r})`:`vec${t}<${e}>(${r})`,Oi=(e,t,r)=>e==="f32"?r:t===1?`f32(${r})`:`vec${t}<f32>(${r})`,Gr=(e,t)=>t===4?`(${e}.x + ${e}.y + ${e}.z + ${e}.w)`:t===2?`(${e}.x + ${e}.y)`:t===3?`(${e}.x + ${e}.y + ${e}.z)`:e,Z=(e,t,r,i)=>e.startsWith("uniforms.")&&r>4?typeof t=="string"?i==="f16"?`${e}[(${t}) / 8][(${t}) % 8 / 4][(${t}) % 8 % 4]`:`${e}[(${t}) / 4][(${t}) % 4]`:i==="f16"?`${e}[${Math.floor(t/8)}][${Math.floor(t%8/4)}][${t%8%4}]`:`${e}[${Math.floor(t/4)}][${t%4}]`:r>1?`${e}[${t}]`:e,mn=(e,t,r,i,a)=>{let n=typeof r=="number",s=n?r:r.length,o=[...new Array(s).keys()],l=s<2?"u32":s<=4?`vec${s}<u32>`:`array<u32, ${s}>`,d=fa(t,a),p=typeof d=="string"?d:d[1],h=typeof d=="string"?d:d[0],f={indices:l,value:p,storage:h,tensor:t},g=R=>typeof R=="string"?R:`${R}u`,_={offsetToIndices:!1,indicesToOffset:!1,broadcastedIndicesToOffset:!1,set:!1,setByIndices:!1,get:!1,getByIndices:!1},b=n?"uniforms.":"",x=`${b}${e}_shape`,$=`${b}${e}_strides`,w="";for(let R=0;R<s-1;R++)w+=`
    let dim${R} = current / ${Z($,R,s)};
    let rest${R} = current % ${Z($,R,s)};
    indices[${R}] = dim${R};
    current = rest${R};
    `;w+=`indices[${s-1}] = current;`;let S=s<2?"":`
  fn o2i_${e}(offset: u32) -> ${f.indices} {
    var indices: ${f.indices};
    var current = offset;
    ${w}
    return indices;
  }`,k=R=>(_.offsetToIndices=!0,s<2?R:`o2i_${e}(${R})`),E=[];if(s>=2)for(let R=s-1;R>=0;R--)E.push(`${Z($,R,s)} * (indices[${R}])`);let I=s<2?"":`
  fn i2o_${e}(indices: ${f.indices}) -> u32 {
    return ${E.join("+")};
  }`,A=R=>(_.indicesToOffset=!0,s<2?R:`i2o_${e}(${R})`),C=(...R)=>s===0?"0u":`${f.indices}(${R.map(g).join(",")})`,z=(R,D)=>s<2?`${R}`:`${Z(R,D,s)}`,U=(R,D,V)=>s<2?`${R}=${V};`:`${Z(R,D,s)}=${V};`,X={},q=(R,D)=>{_.broadcastedIndicesToOffset=!0;let V=`${D.name}broadcastedIndicesTo${e}Offset`;if(V in X)return`${V}(${R})`;let ne=[];for(let Re=s-1;Re>=0;Re--){let N=D.indicesGet("outputIndices",Re+D.rank-s);ne.push(`${z($,Re)} * (${N} % ${z(x,Re)})`)}return X[V]=`fn ${V}(outputIndices: ${D.type.indices}) -> u32 {
             return ${ne.length>0?ne.join("+"):"0u"};
           }`,`${V}(${R})`},H=(R,D)=>(()=>{if(f.storage===f.value)return`${e}[${R}]=${D};`;if(f.storage==="vec2<u32>"&&f.value==="i32")return`${e}[${R}]=vec2<u32>(u32(${D}), select(0u, 0xFFFFFFFFu, ${D} < 0));`;if(f.storage==="vec2<u32>"&&f.value==="u32")return`${e}[${R}]=vec2<u32>(u32(${D}), 0u);`;if(f.storage==="u32"&&f.value==="vec4<bool>")return`${e}[${R}]=dot(vec4<u32>(0x1, 0x100, 0x10000, 0x1000000), vec4<u32>(${D}));`;throw new Error(`not supported combination of storage type ${f.storage} and value type ${f.value} yet`)})(),pe=R=>(()=>{if(f.storage===f.value)return`${e}[${R}]`;if(f.storage==="vec2<u32>"&&f.value==="i32")return`i32(${e}[${R}].x)`;if(f.storage==="vec2<u32>"&&f.value==="u32")return`u32(${e}[${R}].x)`;if(f.storage==="u32"&&f.value==="vec4<bool>")return`vec4<bool>(bool(${e}[${R}] & 0xFFu), bool(${e}[${R}] & 0xFF00u), bool(${e}[${R}] & 0xFF0000u), bool(${e}[${R}] & 0xFF000000u))`;throw new Error(`not supported combination of storage type ${f.storage} and value type ${f.value} yet`)})(),ue=s<2?"":`
  fn get_${e}ByIndices(indices: ${f.indices}) -> ${p} {
    return ${pe(`i2o_${e}(indices)`)};
  }`,G=s<2?"":(()=>{let R=o.map(V=>`d${V}: u32`).join(", "),D=o.map(V=>`d${V}`).join(", ");return`
  fn get_${e}(${R}) -> ${p} {
    return get_${e}ByIndices(${C(D)});
  }`})(),le=(...R)=>{if(R.length!==s)throw new Error(`indices length must be ${s}`);let D=R.map(g).join(",");return s===0?pe("0u"):s===1?pe(D[0]):(_.get=!0,_.getByIndices=!0,_.indicesToOffset=!0,`get_${e}(${D})`)},j=R=>s<2?pe(R):(_.getByIndices=!0,_.indicesToOffset=!0,`get_${e}ByIndices(${R})`),F=s<2?"":`
  fn set_${e}ByIndices(indices: ${f.indices}, value: ${p}) {
    ${H(`i2o_${e}(indices)`,"value")}
  }`,fe=s<2?"":(()=>{let R=o.map(V=>`d${V}: u32`).join(", "),D=o.map(V=>`d${V}`).join(", ");return`
  fn set_${e}(${R}, value: ${p}) {
    set_${e}ByIndices(${C(D)}, value);
  }`})();return{impl:()=>{let R=[],D=!1;return _.offsetToIndices&&(R.push(S),D=!0),_.indicesToOffset&&(R.push(I),D=!0),_.broadcastedIndicesToOffset&&(Object.values(X).forEach(V=>R.push(V)),D=!0),_.set&&(R.push(fe),D=!0),_.setByIndices&&(R.push(F),D=!0),_.get&&(R.push(G),D=!0),_.getByIndices&&(R.push(ue),D=!0),!n&&D&&R.unshift(`const ${x} = ${f.indices}(${r.join(",")});`,`const ${$} = ${f.indices}(${O.computeStrides(r).join(",")});`),R.join(`
`)},type:f,offsetToIndices:k,indicesToOffset:A,broadcastedIndicesToOffset:q,indices:C,indicesGet:z,indicesSet:U,set:(...R)=>{if(R.length!==s+1)throw new Error(`indices length must be ${s}`);let D=R[s];if(typeof D!="string")throw new Error("value must be string");let V=R.slice(0,s).map(g).join(",");return s===0?H("0u",D):s===1?H(V[0],D):(_.set=!0,_.setByIndices=!0,_.indicesToOffset=!0,`set_${e}(${V}, ${D})`)},setByOffset:H,setByIndices:(R,D)=>s<2?H(R,D):(_.setByIndices=!0,_.indicesToOffset=!0,`set_${e}ByIndices(${R}, ${D});`),get:le,getByOffset:pe,getByIndices:j,usage:i,name:e,strides:$,shape:x,rank:s}},M=(e,t,r,i=1)=>mn(e,t,r,"input",i),K=(e,t,r,i=1)=>mn(e,t,r,"output",i),Cg=(e,t,r)=>mn(e,t,r,"atomicOutput",1),Ol=(e,t,r,i=1)=>mn(e,t,r,"internal",i),Lp=class{constructor(e,t){this.normalizedDispatchGroup=e,this.limits=t,this.internalVariables=[],this.variables=[],this.uniforms=[],this.variableIndex=0}guardAgainstOutOfBoundsWorkgroupSizes(e){return`if (global_idx >= ${typeof e=="number"?`${e}u`:e}) { return; }`}mainStart(e=Hi){let t=typeof e=="number"?e:e[0],r=typeof e=="number"?1:e[1],i=typeof e=="number"?1:e[2];if(t>this.limits.maxComputeWorkgroupSizeX||r>this.limits.maxComputeWorkgroupSizeY||i>this.limits.maxComputeWorkgroupSizeZ)throw new Error(`workgroup size [${t}, ${r}, ${i}] exceeds the maximum workgroup size [${this.limits.maxComputeWorkgroupSizeX}, ${this.limits.maxComputeWorkgroupSizeY}, ${this.limits.maxComputeWorkgroupSizeZ}].`);if(t*r*i>this.limits.maxComputeInvocationsPerWorkgroup)throw new Error(`workgroup size [${t}, ${r}, ${i}] exceeds the maximum workgroup invocations ${this.limits.maxComputeInvocationsPerWorkgroup}.`);let a=this.normalizedDispatchGroup[1]===1&&this.normalizedDispatchGroup[2]===1,n=a?`@builtin(global_invocation_id) global_id : vec3<u32>,
    @builtin(workgroup_id) workgroup_id : vec3<u32>,
    @builtin(local_invocation_index) local_idx : u32,
    @builtin(local_invocation_id) local_id : vec3<u32>`:`@builtin(global_invocation_id) global_id : vec3<u32>,
                                             @builtin(local_invocation_id) local_id : vec3<u32>,
    @builtin(local_invocation_index) local_idx : u32,
    @builtin(workgroup_id) workgroup_id : vec3<u32>,
    @builtin(num_workgroups) num_workgroups : vec3<u32>`,s=a?`let global_idx = global_id.x;
         let workgroup_index = workgroup_id.x;`:`let workgroup_index = workgroup_id.z * num_workgroups[0] * num_workgroups[1] +
             workgroup_id.y * num_workgroups[0] + workgroup_id.x;
         let global_idx = workgroup_index * ${t*r*i}u + local_idx;`;return`@compute @workgroup_size(${t}, ${r}, ${i})
  fn main(${n}) {
    ${s}
  `}appendVariableUniforms(e){e.rank!==0&&(e.shape.startsWith("uniforms.")&&this.uniforms.push({name:e.shape.replace("uniforms.",""),type:"u32",length:e.rank}),e.strides.startsWith("uniforms.")&&this.uniforms.push({name:e.strides.replace("uniforms.",""),type:"u32",length:e.rank}))}declareVariable(e,t){if(e.usage==="internal")throw new Error("cannot use internal variable with declareVariable(). use registerInternalVariables() instead.");this.variables.push(e),this.appendVariableUniforms(e);let r=e.usage==="input"?"read":"read_write",i=e.usage==="atomicOutput"?"atomic<i32>":e.type.storage;return`@group(0) @binding(${t}) var<storage, ${r}> ${e.name}: array<${i}>;`}declareVariables(...e){return e.map(t=>this.declareVariable(t,this.variableIndex++)).join(`
`)}registerInternalVariable(e){if(e.usage!=="internal")throw new Error("cannot use input or output variable with registerInternalVariable(). use declareVariables() instead.");this.internalVariables.push(e),this.appendVariableUniforms(e)}registerInternalVariables(...e){return e.forEach(t=>this.registerInternalVariable(t)),this}registerUniform(e,t,r=1){return this.uniforms.push({name:e,type:t,length:r}),this}registerUniforms(e){return this.uniforms=this.uniforms.concat(e),this}uniformDeclaration(){if(this.uniforms.length===0)return"";let e=[];for(let{name:t,type:r,length:i}of this.uniforms)if(i&&i>4)r==="f16"?e.push(`@align(16) ${t}:array<mat2x4<${r}>, ${Math.ceil(i/8)}>`):e.push(`${t}:array<vec4<${r}>, ${Math.ceil(i/4)}>`);else{let a=i==null||i===1?r:`vec${i}<${r}>`;e.push(`${t}:${a}`)}return`
      struct Uniforms { ${e.join(", ")} };
      @group(0) @binding(${this.variableIndex}) var<uniform> uniforms: Uniforms;`}get additionalImplementations(){return this.uniformDeclaration()+this.variables.map(e=>e.impl()).join(`
`)+this.internalVariables.map(e=>e.impl()).join(`
`)}get variablesInfo(){if(this.uniforms.length===0)return;let e=t=>[12,10,1,6][["u32","f16","f32","i32"].indexOf(t)];return this.uniforms.map(t=>[e(t.type),t.length??1])}},Og=(e,t)=>new Lp(e,t)}),Up,uo,Fp,Vp,Wp,Gp,Tt,zg,Rg,Hr=L(()=>{se(),de(),Ve(),ce(),Up=(e,t)=>{if(!e||e.length!==1)throw new Error("Transpose requires 1 input.");if(t.length!==0&&t.length!==e[0].dims.length)throw new Error(`perm size ${t.length} does not match input rank ${e[0].dims.length}`)},uo=(e,t)=>t.length!==0?t:[...new Array(e).keys()].reverse(),Fp=(e,t)=>O.sortBasedOnPerm(e,uo(e.length,t)),Vp=(e,t,r,i)=>{let a=`fn perm(i: ${i.type.indices}) -> ${r.type.indices} {
    var a: ${r.type.indices};`;for(let n=0;n<t;++n)a+=`a[${e[n]}]=i[${n}];`;return a+="return a;}"},Wp=(e,t)=>{let r=[],i=[];for(let a=0;a<e.length;++a)e[a]!==1&&r.push(e[a]),e[t[a]]!==1&&i.push(t[a]);return{newShape:r,newPerm:i}},Gp=(e,t)=>{let r=0;for(let i=0;i<e.length;++i)if(t[e[i]]!==1){if(e[i]<r)return!1;r=e[i]}return!0},Tt=(e,t)=>{let r=e.dataType,i=e.dims.length,a=uo(i,t),n=Fp(e.dims,a),s=e.dims,o=n,l=i<2||Gp(a,e.dims),d;if(l)return d=_=>{let b=M("input",r,s,4),x=K("output",r,o,4);return`
  ${_.registerUniform("output_size","u32").declareVariables(b,x)}
  ${_.mainStart()}
    ${_.guardAgainstOutOfBoundsWorkgroupSizes("uniforms.output_size")}
    output[global_idx] = input[global_idx];
  }`},{name:"TransposeCopy",shaderCache:{inputDependencies:["type"]},getRunData:()=>{let _=O.size(n);return{outputs:[{dims:n,dataType:e.dataType}],dispatchGroup:{x:Math.ceil(_/64/4)},programUniforms:[{type:12,data:Math.ceil(_/4)}]}},getShaderSource:d};let{newShape:p,newPerm:h}=Wp(e.dims,a),f=O.areEqual(h,[2,3,1]),g=O.areEqual(h,[3,1,2]);if(p.length===2||f||g){s=f?[p[0],p[1]*p[2]]:g?[p[0]*p[1],p[2]]:p,o=[s[1],s[0]];let _=16;return d=b=>{let x=M("a",r,s.length),$=K("output",r,o.length);return`
  ${b.registerUniform("output_size","u32").declareVariables(x,$)}
  var<workgroup> tile : array<array<${$.type.value}, ${_+1}>, ${_}>;
  ${b.mainStart([_,_,1])}
    let stride = (uniforms.output_shape[1] - 1) / ${_} + 1;
    let workgroup_id_x = workgroup_index % stride;
    let workgroup_id_y = workgroup_index / stride;
    let input_col = workgroup_id_y * ${_}u + local_id.x;
    let input_row = workgroup_id_x * ${_}u + local_id.y;
    if (input_row < uniforms.a_shape[0] && input_col < uniforms.a_shape[1]) {
      tile[local_id.y][local_id.x] = ${x.getByIndices(`${x.type.indices}(input_row, input_col)`)};
    }
    workgroupBarrier();

    let output_col = workgroup_id_x * ${_}u + local_id.x;
    let output_row = workgroup_id_y * ${_}u + local_id.y;
    if (output_row < uniforms.output_shape[0] && output_col < uniforms.output_shape[1]) {
      ${$.setByIndices(`${$.type.indices}(output_row, output_col)`,"tile[local_id.x][local_id.y]")}
    }
  }`},{name:"TransposeShared",shaderCache:{inputDependencies:["type"]},getRunData:()=>{let b=O.size(n);return{outputs:[{dims:n,dataType:e.dataType}],dispatchGroup:{x:Math.ceil(o[1]/_),y:Math.ceil(o[0]/_)},programUniforms:[{type:12,data:b},...J(s,o)]}},getShaderSource:d}}return d=_=>{let b=M("a",r,s.length),x=K("output",r,o.length);return`
  ${_.registerUniform("output_size","u32").declareVariables(b,x)}

  ${Vp(a,i,b,x)}

  ${_.mainStart()}
    ${_.guardAgainstOutOfBoundsWorkgroupSizes("uniforms.output_size")}

    let indices = ${x.offsetToIndices("global_idx")};
    let aIndices = perm(indices);

    ${x.setByOffset("global_idx",b.getByIndices("aIndices"))}
  }`},{name:"Transpose",shaderCache:{hint:`${t}`,inputDependencies:["rank"]},getRunData:()=>{let _=O.size(n);return{outputs:[{dims:n,dataType:e.dataType}],dispatchGroup:{x:Math.ceil(_/64)},programUniforms:[{type:12,data:_},...J(s,o)]}},getShaderSource:d}},zg=(e,t)=>{Up(e.inputs,t.perm),e.compute(Tt(e.inputs[0],t.perm))},Rg=e=>be({perm:e.perm})}),qp,Hp,jp,Kp,Xp,Zp,Yp,Qp,Jp,eh,Vt,Bg,Mg,Ng,Pg,Dg,Lg,Ug,Fg,Vg,Wg,c4=L(()=>{se(),de(),ce(),zl(),Hr(),qp={max:"select(bestValue, candidate, candidate > bestValue)",min:"select(bestValue, candidate, candidate < bestValue)",mean:"bestValue + candidate",sum:"bestValue + candidate",prod:"bestValue * candidate",sumSquare:"bestValue + candidate * candidate",logSumExp:"bestValue + exp(candidate)",l1:"bestValue + abs(candidate)",l2:"bestValue + candidate * candidate",logSum:"bestValue + candidate"},Hp={max:"select(bestValue, candidate, candidate > bestValue)",min:"select(bestValue, candidate, candidate < bestValue)",mean:"bestValue + candidate",sum:"bestValue + candidate",prod:"bestValue * candidate",sumSquare:"bestValue + candidate",logSumExp:"bestValue + candidate",l1:"bestValue + candidate",l2:"bestValue + candidate",logSum:"bestValue + candidate"},jp={max:"_A[offset]",min:"_A[offset]",mean:"0",sum:"0",prod:"1",sumSquare:"0",logSumExp:"0",l1:"0",l2:"0",logSum:"0"},Kp={max:"bestValue",min:"bestValue",sum:"bestValue",prod:"bestValue",sumSquare:"bestValue",logSumExp:"log(bestValue)",l1:"bestValue",l2:"sqrt(bestValue)",logSum:"log(bestValue)"},Xp=(e,t)=>{let r=[];for(let i=t-e;i<t;++i)r.push(i);return r},Zp=(e,t)=>{let r=[],i=e.length;for(let n=0;n<i;n++)t.indexOf(n)===-1&&r.push(e[n]);let a=t.map(n=>e[n]);return[r,a]},Yp=(e,t)=>{let r=e.length+t.length,i=[],a=0;for(let n=0;n<r;n++)t.indexOf(n)===-1?i.push(e[a++]):i.push(1);return i},Qp=(e,t)=>{for(let r=0;r<e.length;++r)if(e[e.length-r-1]!==t-1-r)return!1;return!0},Jp=(e,t)=>{let r=[];if(!Qp(e,t)){for(let i=0;i<t;++i)e.indexOf(i)===-1&&r.push(i);e.forEach(i=>r.push(i))}return r},eh=(e,t,r,i,a,n,s)=>{let o=r[0].dims,l=O.size(n),d=O.size(s),p=M("_A",r[0].dataType,o),h=K("output",a,n),f=64;l===1&&(f=256);let g=`
          var<workgroup> aBestValues : array<f32, ${f}>;
       `,_=b=>`
        ${b.registerUniform("reduceSize","u32").declareVariables(p,h)}
        ${g}
        fn DIV_CEIL(a : u32, b : u32) -> u32 {
          return ((a - 1u) / b + 1u);
         }
         ${b.mainStart(f)}

          let outputIndex = global_idx / ${f};
          let offset = outputIndex * uniforms.reduceSize;

          var bestValue = f32(${jp[i]});
          let Length = uniforms.reduceSize;
          for (var k = local_idx; k < Length; k = k + ${f}) {
           let candidate = f32(${p.getByOffset("offset + k")});
           bestValue = ${qp[i]};
          }
          aBestValues[local_idx] = bestValue;
          workgroupBarrier();

         var reduceSize = min(Length, ${f}u);
         for (var currentSize = reduceSize / 2u; reduceSize > 1u;
             currentSize = reduceSize / 2u) {
           let interval = DIV_CEIL(reduceSize, 2u);
           if (local_idx < currentSize) {
            let candidate = aBestValues[local_idx + interval];
            bestValue = ${Hp[i]};
            aBestValues[local_idx] = bestValue;
           }
           reduceSize = interval;
           workgroupBarrier();
         }

         if (local_idx == 0u) {
          ${h.setByOffset("outputIndex",`${i==="mean"?`${h.type.storage}(bestValue / f32(uniforms.reduceSize))`:`${h.type.storage}(${Kp[i]})`}`)};
         }
        }`;return{name:e,shaderCache:{hint:`${t};${f}`,inputDependencies:["type"]},getShaderSource:_,getRunData:()=>({outputs:[{dims:n,dataType:a}],dispatchGroup:{x:l},programUniforms:[{type:12,data:d}]})}},Vt=(e,t,r,i)=>{let a=e.inputs.length===1?r:pu(e.inputs,r),n=a.axes;n.length===0&&!a.noopWithEmptyAxes&&(n=e.inputs[0].dims.map((g,_)=>_));let s=O.normalizeAxes(n,e.inputs[0].dims.length),o=s,l=e.inputs[0],d=Jp(o,e.inputs[0].dims.length);d.length>0&&(l=e.compute(Tt(e.inputs[0],d),{inputs:[0],outputs:[-1]})[0],o=Xp(o.length,l.dims.length));let[p,h]=Zp(l.dims,o),f=p;a.keepDims&&(f=Yp(p,s)),e.compute(eh(t,a.cacheKey,[l],i,e.inputs[0].dataType,f,h),{inputs:[l]})},Bg=(e,t)=>{Vt(e,"ReduceMeanShared",t,"mean")},Mg=(e,t)=>{Vt(e,"ReduceL1Shared",t,"l1")},Ng=(e,t)=>{Vt(e,"ReduceL2Shared",t,"l2")},Pg=(e,t)=>{Vt(e,"ReduceLogSumExpShared",t,"logSumExp")},Dg=(e,t)=>{Vt(e,"ReduceMaxShared",t,"max")},Lg=(e,t)=>{Vt(e,"ReduceMinShared",t,"min")},Ug=(e,t)=>{Vt(e,"ReduceProdShared",t,"prod")},Fg=(e,t)=>{Vt(e,"ReduceSumShared",t,"sum")},Vg=(e,t)=>{Vt(e,"ReduceSumSquareShared",t,"sumSquare")},Wg=(e,t)=>{Vt(e,"ReduceLogSumShared",t,"logSum")}}),Wt,th,Pa,pu,Gt,rh,ih,nh,ah,sh,oh,uh,lh,dh,ch,qt,Gg,qg,Hg,jg,Kg,Xg,Zg,Yg,Qg,Jg,zl=L(()=>{se(),de(),Ve(),ce(),c4(),Wt=e=>{if(!e||e.length===0||e.length>2)throw new Error("Reduce op requires 1 or 2 inputs.");if(e.length===2&&e[1].dims.length!==1)throw new Error("Invalid axes input dims.")},th=e=>["","",`var value = ${e.getByIndices("input_indices")};`,""],Pa=(e,t,r,i,a,n,s=!1,o=!1)=>{let l=[],d=r[0].dims,p=d.length,h=O.normalizeAxes(a,p),f=!o&&h.length===0;d.forEach((b,x)=>{f||h.indexOf(x)>=0?s&&l.push(1):l.push(b)});let g=l.length,_=O.size(l);return{name:e,shaderCache:t,getShaderSource:b=>{let x=[],$=M("_A",r[0].dataType,p),w=K("output",n,g),S=i($,w,h),k=S[2];for(let E=0,I=0;E<p;E++)f||h.indexOf(E)>=0?(s&&I++,k=`for(var j${E}: u32 = 0; j${E} < ${d[E]}; j${E}++) {
                  ${S[2].includes("last_index")?`let last_index = j${E};`:""}
                  ${$.indicesSet("input_indices",E,`j${E}`)}
                  ${k}
                }`):(x.push(`${$.indicesSet("input_indices",E,w.indicesGet("output_indices",I))};`),I++);return`

        ${b.registerUniform("output_size","u32").declareVariables($,w)}

        ${b.mainStart()}
          ${b.guardAgainstOutOfBoundsWorkgroupSizes("uniforms.output_size")}
          var input_indices: ${$.type.indices};
          let output_indices = ${w.offsetToIndices("global_idx")};

          ${x.join(`
`)}
          ${S[0]}       // init ops for reduce max/min
          ${S[1]}
          ${k}
          ${S[3]}
          ${S.length===4?w.setByOffset("global_idx","value"):S.slice(4).join(`
`)}
        }`},getRunData:()=>({outputs:[{dims:l,dataType:n}],dispatchGroup:{x:Math.ceil(_/64)},programUniforms:[{type:12,data:_},...J(d,l)]})}},pu=(e,t)=>{let r=[];return e[1].dims[0]>0&&e[1].getBigInt64Array().forEach(i=>r.push(Number(i))),be({axes:r,keepDims:t.keepDims,noopWithEmptyAxes:t.noopWithEmptyAxes})},Gt=(e,t,r,i)=>{let a=e.inputs,n=a.length===1?r:pu(a,r);e.compute(Pa(t,{hint:n.cacheKey,inputDependencies:["rank"]},[a[0]],n.noopWithEmptyAxes&&n.axes.length===0?th:i,n.axes,a[0].dataType,n.keepDims,n.noopWithEmptyAxes),{inputs:[0]})},rh=(e,t)=>{Wt(e.inputs),Gt(e,"ReduceLogSum",t,(r,i)=>[`var value = ${i.type.storage}(0);`,"",`value += ${r.getByIndices("input_indices")};`,"value = log(value);"])},ih=(e,t)=>{Wt(e.inputs),Gt(e,"ReduceL1",t,(r,i)=>[`var value = ${i.type.storage}(0);`,"",`value += abs(${r.getByIndices("input_indices")});`,""])},nh=(e,t)=>{Wt(e.inputs),Gt(e,"ReduceL2",t,(r,i)=>[`var t = ${i.type.value}(0); var value = ${i.type.value}(0);`,"",`t = ${r.getByIndices("input_indices")}; value += (t * t);`,"value = sqrt(value);"])},ah=(e,t)=>{Wt(e.inputs),Gt(e,"ReduceLogSumExp",t,(r,i)=>[`var value = ${i.type.storage}(0);`,"",`value += exp(${r.getByIndices("input_indices")});`,"value = log(value);"])},sh=(e,t)=>{Wt(e.inputs),Gt(e,"ReduceMax",t,(r,i,a)=>{let n=[];for(let s=0;s<r.rank;s++)(a.indexOf(s)>=0||a.length===0)&&n.push(r.indicesSet("input_indices",s,0));return[`${n.join(`
`)}`,`var value = ${r.getByIndices("input_indices")};`,`value = max(value, ${r.getByIndices("input_indices")});`,""]})},oh=(e,t)=>{Wt(e.inputs),Gt(e,"ReduceMean",t,(r,i,a)=>{let n=1;for(let s=0;s<r.rank;s++)(a.indexOf(s)>=0||a.length===0)&&(n*=e.inputs[0].dims[s]);return["var sum = f32(0);","",`sum += f32(${r.getByIndices("input_indices")});`,`let value = ${i.type.value}(sum / ${n});`]})},uh=(e,t)=>{Wt(e.inputs),Gt(e,"ReduceMin",t,(r,i,a)=>{let n=[];for(let s=0;s<r.rank;s++)(a.indexOf(s)>=0||a.length===0)&&n.push(`input_indices[${s}] = 0;`);return[`${n.join(`
`)}`,`var value = ${r.getByIndices("input_indices")};`,`value = min(value, ${r.getByIndices("input_indices")});`,""]})},lh=(e,t)=>{Wt(e.inputs),Gt(e,"ReduceProd",t,(r,i)=>[`var value = ${i.type.storage}(1);`,"",`value *= ${r.getByIndices("input_indices")};`,""])},dh=(e,t)=>{Wt(e.inputs),Gt(e,"ReduceSum",t,(r,i)=>[`var value = ${i.type.storage}(0);`,"",`value += ${r.getByIndices("input_indices")};`,""])},ch=(e,t)=>{Wt(e.inputs),Gt(e,"ReduceSumSquare",t,(r,i)=>[`var t = ${i.type.value}(0); var value = ${i.type.value}(0);`,"",`t = ${r.getByIndices("input_indices")}; value += t * t;`,""])},qt=(e,t,r)=>{if(t.length===0)return r;let i=1,a=1;for(let n=0;n<t.length;n++)t.indexOf(n)===-1?i*=e[n]:a*=e[n];return a<32&&i>1024},Gg=(e,t)=>{qt(e.inputs[0].dims,t.axes,t.noopWithEmptyAxes)?oh(e,t):Bg(e,t)},qg=(e,t)=>{qt(e.inputs[0].dims,t.axes,t.noopWithEmptyAxes)?ih(e,t):Mg(e,t)},Hg=(e,t)=>{qt(e.inputs[0].dims,t.axes,t.noopWithEmptyAxes)?nh(e,t):Ng(e,t)},jg=(e,t)=>{qt(e.inputs[0].dims,t.axes,t.noopWithEmptyAxes)?ah(e,t):Pg(e,t)},Kg=(e,t)=>{qt(e.inputs[0].dims,t.axes,t.noopWithEmptyAxes)?sh(e,t):Dg(e,t)},Xg=(e,t)=>{qt(e.inputs[0].dims,t.axes,t.noopWithEmptyAxes)?uh(e,t):Lg(e,t)},Zg=(e,t)=>{qt(e.inputs[0].dims,t.axes,t.noopWithEmptyAxes)?lh(e,t):Ug(e,t)},Yg=(e,t)=>{qt(e.inputs[0].dims,t.axes,t.noopWithEmptyAxes)?dh(e,t):Fg(e,t)},Qg=(e,t)=>{qt(e.inputs[0].dims,t.axes,t.noopWithEmptyAxes)?ch(e,t):Vg(e,t)},Jg=(e,t)=>{qt(e.inputs[0].dims,t.axes,t.noopWithEmptyAxes)?rh(e,t):Wg(e,t)}}),lo,e0,t0,hu,p4=L(()=>{se(),Ve(),zl(),lo=e=>{if(!e||e.length===0||e.length>2)throw new Error("ArgMinMaxOp op requires 1 or 2 inputs.");if(e[0].dataType!==1)throw new Error("Invalid input type.")},e0=(e,t)=>{lo(e.inputs);let r=(i,a,n)=>{let s=[];for(let o=0;o<i.rank;o++)(n.indexOf(o)>=0||n.length===0)&&s.push(`input_indices[${o}] = 0;`);return[`${s.join(`
`)}`,`var value = ${i.getByIndices("input_indices")};
var best_index : i32 = 0;`,`if (${i.getByIndices("input_indices")} ${t.selectLastIndex>0?"<=":"<"} value) {
         value = ${i.getByIndices("input_indices")};
         best_index = i32(last_index);
       }`,"",a.setByOffset("global_idx","best_index")]};e.compute(Pa("ArgMin",{hint:t.cacheKey,inputDependencies:["rank"]},[e.inputs[0]],r,[t.axis],7,t.keepDims),{inputs:[0]})},t0=(e,t)=>{lo(e.inputs);let r=(i,a,n)=>{let s=[];for(let o=0;o<i.rank;o++)(n.indexOf(o)>=0||n.length===0)&&s.push(`input_indices[${o}] = 0;`);return[`${s.join(`
`)}`,`var value = ${i.getByIndices("input_indices")};
var best_index : i32 = 0;`,`if (${i.getByIndices("input_indices")} ${t.selectLastIndex>0?">=":">"} value) {
         value = ${i.getByIndices("input_indices")};
         best_index = i32(last_index);
       }`,"",a.setByOffset("global_idx","best_index")]};e.compute(Pa("argMax",{hint:t.cacheKey,inputDependencies:["rank"]},[e.inputs[0]],r,[t.axis],7,t.keepDims),{inputs:[0]})},hu=e=>be(e)}),ph,ma,hh,fh,mh,Pn,gh,r0,Rl=L(()=>{se(),de(),Cl(),ce(),ph=(e,t)=>{let r=e[0],i=e[1],a=e[2],n=e[3],s=e[4],o=e[5];if(s&&o)throw new Error("Attention cannot have both past and attention_bias");if(r.dims.length!==3)throw new Error('Input "input" must have 3 dimensions');let l=r.dims[0],d=r.dims[1],p=r.dims[2];if(a.dims.length!==1)throw new Error('Input "bias" is expected to have 1 dimensions');if(i.dims.length!==2)throw new Error('Input "weights" is expected to have 2 dimensions');if(i.dims[0]!==p)throw new Error("Input 1 dimension 0 should have same length as dimension 2 of input 0");if(a.dims[0]!==i.dims[1])throw new Error('Input "bias" dimension 0 should have same length as dimension 1 of input "weights"');let h=a.dims[0]/3,f=h,g=f;if(t.qkvHiddenSizes.length>0){if(t.qkvHiddenSizes.length!==3)throw new Error("qkv_hidden_sizes attribute should have 3 elements");for(let S of t.qkvHiddenSizes)if(S%t.numHeads!==0)throw new Error("qkv_hidden_sizes should be divisible by num_heads");h=t.qkvHiddenSizes[0],f=t.qkvHiddenSizes[1],g=t.qkvHiddenSizes[2]}let _=d;if(h!==f)throw new Error("qkv_hidden_sizes first element should be same as the second");if(a.dims[0]!==h+f+g)throw new Error('Input "bias" dimension 0 should have same length as sum of Q/K/V hidden sizes');let b=0;if(s){if(f!==g)throw new Error('Input "past" expect k_hidden_size == v_hidden_size');if(s.dims.length!==5)throw new Error('Input "past" must have 5 dimensions');if(s.dims[0]!==2)throw new Error('Input "past" first dimension must be 2');if(s.dims[1]!==l)throw new Error('Input "past" second dimension must be batch_size');if(s.dims[2]!==t.numHeads)throw new Error('Input "past" third dimension must be num_heads');if(s.dims[4]!==f/t.numHeads)throw new Error('Input "past" fifth dimension must be k_hidden_size / num_heads');t.pastPresentShareBuffer||(b=s.dims[3])}let x=_+b,$=-1,w=0;if(n)throw new Error("Mask not supported");if(s)throw new Error("past is not supported");if(o){if(o.dims.length!==4)throw new Error('Input "attention_bias" must have 4 dimensions');if(o.dims[0]!==l||o.dims[1]!==t.numHeads||o.dims[2]!==d||o.dims[3]!==x)throw new Error('Expect "attention_bias" shape (batch_size, num_heads, sequence_length, total_sequence_length)')}return{batchSize:l,sequenceLength:d,pastSequenceLength:b,kvSequenceLength:_,totalSequenceLength:x,maxSequenceLength:$,inputHiddenSize:p,hiddenSize:h,vHiddenSize:g,headSize:Math.floor(h/t.numHeads),vHeadSize:Math.floor(g/t.numHeads),numHeads:t.numHeads,isUnidirectional:!1,pastPresentShareBuffer:!1,maskFilterValue:t.maskFilterValue,maskType:w,scale:t.scale,broadcastResPosBias:!1,passPastInKv:!1,qkvFormat:1}},ma=(e,t,r)=>t&&e?`
      let total_sequence_length_input = u32(${t.getByOffset("0")});
      let present_sequence_length = max(total_sequence_length_input, uniforms.past_sequence_length);
      let is_subsequent_prompt: bool = sequence_length > 1 && sequence_length != total_sequence_length_input;
      let is_first_prompt: bool = is_subsequent_prompt == false && sequence_length == total_sequence_length_input;
      total_sequence_length = u32(${e==null?void 0:e.getByOffset("batchIdx")}) + 1;
      var past_sequence_length: u32 = 0;
      if (is_first_prompt == false) {
        past_sequence_length = total_sequence_length - sequence_length;
      }
       `:`
    ${r?"let past_sequence_length = uniforms.past_sequence_length":""};
    let present_sequence_length = total_sequence_length;
    `,hh=(e,t,r,i,a,n,s,o)=>{let l=Ne(s?1:n),d=64,p=n/l;p<d&&(d=32);let h=Math.ceil(n/l/d),f=[{type:12,data:t},{type:12,data:r},{type:12,data:i},{type:12,data:a},{type:12,data:p},{type:12,data:h}],g=Je(e.dataType,l),_=st(1,l),b=["type"];s&&b.push("type"),o&&b.push("type");let x=$=>{let w=K("x",e.dataType,e.dims,l),S=[w],k=s?M("seq_lens",s.dataType,s.dims):void 0;k&&S.push(k);let E=o?M("total_sequence_length_input",o.dataType,o.dims):void 0;E&&S.push(E);let I=st(e.dataType),A=[{name:"batch_size",type:"u32"},{name:"num_heads",type:"u32"},{name:"past_sequence_length",type:"u32"},{name:"sequence_length",type:"u32"},{name:"total_sequence_length",type:"u32"},{name:"elements_per_thread",type:"u32"}];return`
  var<workgroup> thread_max: array<f32, ${d}>;
  var<workgroup> thread_sum: array<f32, ${d}>;
  ${$.registerUniforms(A).declareVariables(...S)}
  ${$.mainStart([d,1,1])}
    let batchIdx = workgroup_id.z / uniforms.num_heads;
    let headIdx = workgroup_id.z % uniforms.num_heads;
    let sequence_length = uniforms.sequence_length;
    var total_sequence_length = uniforms.total_sequence_length;
    ${ma(k,E,!1)}
    let local_offset = local_idx * uniforms.elements_per_thread;
    let offset = (global_idx / ${d}) * uniforms.total_sequence_length + local_offset;
    let seq_causal_length = ${s?"u32(past_sequence_length + workgroup_id.y + 1)":"total_sequence_length"};
    var thread_max_vector = ${_}(-3.402823e+38f);
    for (var i: u32 = 0; i < uniforms.elements_per_thread && i + local_offset < seq_causal_length; i++) {
      thread_max_vector = max(${_}(x[offset + i]), thread_max_vector);
    }
    thread_max[local_idx] = ${(()=>{switch(l){case 1:return"thread_max_vector";case 2:return"max(thread_max_vector.x, thread_max_vector.y)";case 4:return"max(max(thread_max_vector.x, thread_max_vector.y), max(thread_max_vector.z, thread_max_vector.w))";default:throw new Error(`Unsupported components: ${l}`)}})()};
    workgroupBarrier();

    var max_value =  f32(-3.402823e+38f);
    for (var i = 0u; i < ${d}; i++) {
      max_value = max(thread_max[i], max_value);
    }

    var sum_vector = ${_}(0);
    for (var i: u32 = 0; i < uniforms.elements_per_thread && i + local_offset < seq_causal_length; i++) {
      sum_vector += exp(${_}(x[offset + i]) - max_value);
    }
    thread_sum[local_idx] = ${(()=>{switch(l){case 1:return"sum_vector";case 2:return"sum_vector.x + sum_vector.y";case 4:return"sum_vector.x + sum_vector.y + sum_vector.z + sum_vector.w";default:throw new Error(`Unsupported components: ${l}`)}})()};
    workgroupBarrier();

    var sum: f32 = 0;
    for (var i = 0u; i < ${d}; i++) {
      sum += thread_sum[i];
    }

    if (sum == 0) {
      for (var i: u32 = 0; i < uniforms.elements_per_thread && i + local_offset < seq_causal_length; i++) {
        x[offset + i] = ${w.type.value}(${I}(1.0) / ${I}(seq_causal_length));
      }
    } else {
      for (var i: u32 = 0; i < uniforms.elements_per_thread && i + local_offset < seq_causal_length; i++) {
        var f32input = ${_}(x[offset + i]);
        x[offset + i] = ${w.type.value}(exp(f32input - max_value) / sum);
      }
    }
      ${s?`
        for (var total_seq_id: u32 = seq_causal_length; total_seq_id + local_offset < uniforms.total_sequence_length; total_seq_id++) {
          x[offset + total_seq_id] = ${w.type.value}(${I}(0));
        }`:""};
  }`};return{name:"AttentionProbsSoftmax",shaderCache:{hint:`${d};${g};${l}`,inputDependencies:b},getShaderSource:x,getRunData:()=>({outputs:[],dispatchGroup:{x:1,y:a,z:t*r},programUniforms:f})}},fh=(e,t,r,i,a,n,s,o,l)=>{let d=s+n.kvSequenceLength,p=[n.batchSize,n.numHeads,n.sequenceLength,d],h=e>1&&i,f=n.kvNumHeads?n.kvNumHeads:n.numHeads,g=h?[n.batchSize,f,d,n.headSize]:void 0,_=n.nReps?n.nReps:1,b=n.scale===0?1/Math.sqrt(n.headSize):n.scale,x=Ne(n.headSize),$=n.headSize/x,w=12,S={x:Math.ceil(d/w),y:Math.ceil(n.sequenceLength/w),z:n.batchSize*n.numHeads},k=[{type:12,data:n.sequenceLength},{type:12,data:$},{type:12,data:d},{type:12,data:n.numHeads},{type:12,data:n.headSize},{type:1,data:b},{type:12,data:s},{type:12,data:n.kvSequenceLength},{type:12,data:_}],E=h&&i&&O.size(i.dims)>0,I=["type","type"];E&&I.push("type"),a&&I.push("type"),o&&I.push("type"),l&&I.push("type");let A=[{dims:p,dataType:t.dataType,gpuDataType:0}];h&&A.push({dims:g,dataType:t.dataType,gpuDataType:0});let C=z=>{let U=M("q",t.dataType,t.dims,x),X=M("key",r.dataType,r.dims,x),q=[U,X];if(E){let F=M("past_key",i.dataType,i.dims,x);q.push(F)}a&&q.push(M("attention_bias",a.dataType,a.dims));let H=o?M("seq_lens",o.dataType,o.dims):void 0;H&&q.push(H);let pe=l?M("total_sequence_length_input",l.dataType,l.dims):void 0;pe&&q.push(pe);let ue=K("output",t.dataType,p),G=[ue];h&&G.push(K("present_key",t.dataType,g,x));let le=st(1,x),j=[{name:"M",type:"u32"},{name:"K",type:"u32"},{name:"N",type:"u32"},{name:"num_heads",type:"u32"},{name:"head_size",type:"u32"},{name:"alpha",type:"f32"},{name:"past_sequence_length",type:"u32"},{name:"kv_sequence_length",type:"u32"},{name:"n_reps",type:"u32"}];return`
  const TILE_SIZE = ${w}u;

  var<workgroup> tileQ: array<${U.type.storage}, ${w*w}>;
  var<workgroup> tileK: array<${U.type.storage}, ${w*w}>;
  ${z.registerUniforms(j).declareVariables(...q,...G)}
  ${z.mainStart([w,w,1])}
    // x holds the N and y holds the M
    let headIdx = workgroup_id.z % uniforms.num_heads;
    let kvHeadIdx = ${_===1?"headIdx":"headIdx / uniforms.n_reps"};
    let kv_num_heads = ${_===1?"uniforms.num_heads":"uniforms.num_heads / uniforms.n_reps"};
    let batchIdx = workgroup_id.z / uniforms.num_heads;
    let m = workgroup_id.y * TILE_SIZE;
    let n = workgroup_id.x * TILE_SIZE;
    let sequence_length = uniforms.M;
    var total_sequence_length = uniforms.N;
    ${ma(H,pe,!0)}
    let absKvHeadIdx = batchIdx * kv_num_heads + kvHeadIdx;
    let qOffset = workgroup_id.z * uniforms.M * uniforms.K + m * uniforms.K;
    ${E&&h?"let pastKeyOffset = absKvHeadIdx * uniforms.past_sequence_length * uniforms.K;":""};
    let kOffset = absKvHeadIdx * uniforms.kv_sequence_length * uniforms.K;
    ${h?"let presentKeyOffset = absKvHeadIdx * uniforms.N * uniforms.K;":""}
    var value = ${le}(0);
    for (var w: u32 = 0u; w < uniforms.K; w += TILE_SIZE) {
      if (global_id.y < uniforms.M && w + local_id.x < uniforms.K) {
        tileQ[TILE_SIZE * local_id.y + local_id.x] = q[qOffset + local_id.y * uniforms.K + w + local_id.x];
      }
      if (n + local_id.y < uniforms.N && w + local_id.x < uniforms.K) {
        var idx = TILE_SIZE * local_id.y + local_id.x;
      ${E&&h?`
              if (n + local_id.y < past_sequence_length) {
                tileK[idx] = past_key[pastKeyOffset + (n + local_id.y) * uniforms.K + w + local_id.x];
              } else if (n + local_id.y - past_sequence_length < uniforms.kv_sequence_length) {
                tileK[idx] = key[kOffset + (n + local_id.y - past_sequence_length) * uniforms.K + w + local_id.x];
              }`:`
          if (n + local_id.y < uniforms.kv_sequence_length) {
            tileK[idx] = key[kOffset + (n + local_id.y) * uniforms.K + w + local_id.x];
          }`}
      ${h?`if (n + local_id.y < present_sequence_length) {
        present_key[presentKeyOffset + (n + local_id.y) * uniforms.K + w + local_id.x] = tileK[idx];
      }`:""}
      }
      workgroupBarrier();

      for (var k: u32 = 0u; k < TILE_SIZE && w+k < uniforms.K; k++) {
          value += ${le}(tileQ[TILE_SIZE * local_id.y + k] * tileK[TILE_SIZE * local_id.x + k]);
      }

      workgroupBarrier();
    }

    if (global_id.y < uniforms.M && global_id.x < total_sequence_length) {
      let headOffset = workgroup_id.z * uniforms.M * uniforms.N;
      let outputIdx = headOffset + global_id.y * uniforms.N + global_id.x;
      var sum: f32 = ${(()=>{switch(x){case 1:return"value";case 2:return"value.x + value.y";case 4:return"value.x + value.y + value.z + value.w";default:throw new Error(`Unsupported components: ${x}`)}})()};
        output[outputIdx] = ${ue.type.value} (sum * uniforms.alpha) + ${a?"attention_bias[outputIdx]":"0.0"};
    }
  }`};return{name:"AttentionProbs",shaderCache:{hint:`${x};${a!==void 0};${i!==void 0};${e}`,inputDependencies:I},getRunData:()=>({outputs:A,dispatchGroup:S,programUniforms:k}),getShaderSource:C}},mh=(e,t,r,i,a,n,s=void 0,o=void 0)=>{let l=n+a.kvSequenceLength,d=a.nReps?a.nReps:1,p=a.vHiddenSize*d,h=e>1&&i,f=a.kvNumHeads?a.kvNumHeads:a.numHeads,g=h?[a.batchSize,f,l,a.headSize]:void 0,_=[a.batchSize,a.sequenceLength,p],b=12,x={x:Math.ceil(a.vHeadSize/b),y:Math.ceil(a.sequenceLength/b),z:a.batchSize*a.numHeads},$=[{type:12,data:a.sequenceLength},{type:12,data:l},{type:12,data:a.vHeadSize},{type:12,data:a.numHeads},{type:12,data:a.headSize},{type:12,data:p},{type:12,data:n},{type:12,data:a.kvSequenceLength},{type:12,data:d}],w=h&&i&&O.size(i.dims)>0,S=["type","type"];w&&S.push("type"),s&&S.push("type"),o&&S.push("type");let k=[{dims:_,dataType:t.dataType,gpuDataType:0}];h&&k.push({dims:g,dataType:t.dataType,gpuDataType:0});let E=I=>{let A=M("probs",t.dataType,t.dims),C=M("v",r.dataType,r.dims),z=[A,C];w&&z.push(M("past_value",i.dataType,i.dims));let U=s?M("seq_lens",s.dataType,s.dims):void 0;s&&z.push(U);let X=o?M("total_sequence_length_input",o.dataType,o.dims):void 0;o&&z.push(X);let q=[K("output",t.dataType,_)];h&&q.push(K("present_value",t.dataType,g));let H=[{name:"M",type:"u32"},{name:"K",type:"u32"},{name:"N",type:"u32"},{name:"num_heads",type:"u32"},{name:"head_size",type:"u32"},{name:"v_hidden_size",type:"u32"},{name:"past_sequence_length",type:"u32"},{name:"kv_sequence_length",type:"u32"},{name:"n_reps",type:"u32"}];return`
  const TILE_SIZE = ${b}u;
  var<workgroup> tileQ: array<${A.type.value}, ${b*b}>;
  var<workgroup> tileV: array<${A.type.value}, ${b*b}>;
  ${I.registerUniforms(H).declareVariables(...z,...q)}
  ${I.mainStart([b,b,1])}
   let headIdx = workgroup_id.z % uniforms.num_heads;
   let batchIdx = workgroup_id.z / uniforms.num_heads;
   let kvHeadIdx = ${d===1?"headIdx":"headIdx / uniforms.n_reps"};
   let kv_num_heads = ${d===1?"uniforms.num_heads":"uniforms.num_heads / uniforms.n_reps"};
   let m = global_id.y;
   let n = global_id.x;
   let sequence_length = uniforms.M;
   var total_sequence_length = uniforms.K;
   ${ma(U,X,!0)}
   let offsetA = workgroup_id.z * uniforms.M * uniforms.K + m * uniforms.K;
   let absKvHeadIdx = batchIdx * kv_num_heads + kvHeadIdx; // kvHeadIdx is relative to the batch
   ${w&&h?"let pastValueOffset = absKvHeadIdx * uniforms.N * uniforms.past_sequence_length + n;":""};
   let vOffset = absKvHeadIdx * uniforms.N * uniforms.kv_sequence_length + n;
   ${h?"let presentValueOffset = absKvHeadIdx * uniforms.N * uniforms.K + n;":""}
   var value = ${A.type.storage}(0);
   for (var w: u32 = 0u; w < uniforms.K; w += TILE_SIZE) {
      if (m < uniforms.M && w + local_id.x < uniforms.K) {
        tileQ[TILE_SIZE * local_id.y + local_id.x] = probs[offsetA + w + local_id.x];
      }
      if (n < uniforms.N && w + local_id.y < uniforms.K) {
        var idx = TILE_SIZE * local_id.y + local_id.x;
        ${w&&h?`
        if (w + local_id.y < past_sequence_length) {
          tileV[idx] = past_value[pastValueOffset + (w + local_id.y) * uniforms.N];
        } else if (w + local_id.y - past_sequence_length < uniforms.kv_sequence_length) {
          tileV[idx] = v[vOffset + (w + local_id.y - past_sequence_length) * uniforms.N];
        }
      `:`
            if (w + local_id.y < uniforms.kv_sequence_length) {
              tileV[idx] = v[vOffset + (w + local_id.y) * uniforms.N];
            }`}
        ${h?`
            if (w + local_id.y < present_sequence_length) {
          present_value[presentValueOffset + (w + local_id.y) * uniforms.N] = tileV[idx];
        }`:""}
      }
     workgroupBarrier();
     for (var k: u32 = 0u; k < TILE_SIZE && w+k < total_sequence_length; k++) {
       value += tileQ[TILE_SIZE * local_id.y + k] * tileV[TILE_SIZE * k + local_id.x];
     }
     workgroupBarrier();
   }

   // we need to transpose output from BNSH_v to BSND_v
   if (m < uniforms.M && n < uniforms.N) {
     let outputIdx = batchIdx * uniforms.M * uniforms.v_hidden_size + m * uniforms.v_hidden_size
       + headIdx * uniforms.N + n;
     output[outputIdx] = value;
   }
  }`};return{name:"AttentionScore",shaderCache:{hint:`${i!==void 0};${e}`,inputDependencies:S},getRunData:()=>({outputs:k,dispatchGroup:x,programUniforms:$}),getShaderSource:E}},Pn=(e,t,r,i,a,n,s,o,l,d,p=void 0,h=void 0)=>{let f=Math.min(e.outputCount,1+(s?1:0)+(o?1:0)),g=f>1?d.pastSequenceLength:0,_=g+d.kvSequenceLength,b=l&&O.size(l.dims)>0?l:void 0,x=[t,r];f>1&&s&&O.size(s.dims)>0&&x.push(s),b&&x.push(b),p&&x.push(p),h&&x.push(h);let $=e.compute(fh(f,t,r,s,b,d,g,p,h),{inputs:x,outputs:f>1?[-1,1]:[-1]})[0];e.compute(hh($,d.batchSize,d.numHeads,g,d.sequenceLength,_,p,h),{inputs:p&&h?[$,p,h]:[$],outputs:[]});let w=[$,i];f>1&&o&&O.size(o.dims)>0&&w.push(o),p&&w.push(p),h&&w.push(h),e.compute(mh(f,$,i,o,d,g,p,h),{inputs:w,outputs:f>1?[0,2]:[0]})},gh=(e,t)=>{let r=[t.batchSize,t.numHeads,t.sequenceLength,t.headSize],i=t.sequenceLength,a=t.inputHiddenSize,n=t.headSize,s=12,o={x:Math.ceil(t.headSize/s),y:Math.ceil(t.sequenceLength/s),z:t.batchSize*t.numHeads},l=[e.inputs[0],e.inputs[1],e.inputs[2]],d=[{type:12,data:i},{type:12,data:a},{type:12,data:n},{type:12,data:t.numHeads},{type:12,data:t.headSize},{type:12,data:t.hiddenSize},{type:12,data:t.hiddenSize+t.hiddenSize+t.vHiddenSize}],p=h=>{let f=K("output_q",l[0].dataType,r),g=K("output_k",l[0].dataType,r),_=K("output_v",l[0].dataType,r),b=M("input",l[0].dataType,l[0].dims),x=M("weight",l[1].dataType,l[1].dims),$=M("bias",l[2].dataType,l[2].dims),w=b.type.storage,S=[{name:"M",type:"u32"},{name:"K",type:"u32"},{name:"N",type:"u32"},{name:"num_heads",type:"u32"},{name:"head_size",type:"u32"},{name:"hidden_size",type:"u32"},{name:"ldb",type:"u32"}];return`
  const TILE_SIZE = ${s}u;
  var<workgroup> tileInput: array<${w}, ${s*s}>;
  var<workgroup> tileWeightQ: array<${w}, ${s*s}>;
  var<workgroup> tileWeightK: array<${w}, ${s*s}>;
  var<workgroup> tileWeightV: array<${w}, ${s*s}>;
  ${h.registerUniforms(S).declareVariables(b,x,$,f,g,_)}
  ${h.mainStart([s,s,1])}
    let batchIndex = workgroup_id.z / uniforms.num_heads;
    let headNumber = workgroup_id.z % uniforms.num_heads;
    let m = global_id.y;
    let n = global_id.x;

    let inputOffset = batchIndex * (uniforms.M * uniforms.K) + m * uniforms.K;
    let biasOffsetQ = headNumber * uniforms.head_size;
    let biasOffsetK = uniforms.hidden_size + biasOffsetQ;
    let biasOffsetV = uniforms.hidden_size + biasOffsetK;

    var valueQ = ${w}(0);
    var valueK = ${w}(0);
    var valueV = ${w}(0);
    for (var w: u32 = 0u; w < uniforms.K; w += TILE_SIZE) {
      if (m < uniforms.M && w + local_id.x < uniforms.K) {
        tileInput[TILE_SIZE * local_id.y + local_id.x] = input[inputOffset + w + local_id.x];
      }
      if (n < uniforms.N && w + local_id.y < uniforms.K) {
        let offset = n + (w + local_id.y) * uniforms.ldb;
        tileWeightQ[TILE_SIZE * local_id.y + local_id.x] = weight[biasOffsetQ + offset];
        tileWeightK[TILE_SIZE * local_id.y + local_id.x] = weight[biasOffsetK + offset];
        tileWeightV[TILE_SIZE * local_id.y + local_id.x] = weight[biasOffsetV + offset];
      }
      workgroupBarrier();
      for (var k: u32 = 0u; k<TILE_SIZE && w+k < uniforms.K; k++) {
        let inputTileOffset = TILE_SIZE * local_id.y + k;
        let weightTileOffset = TILE_SIZE * k + local_id.x;
        valueQ += tileInput[inputTileOffset] * tileWeightQ[weightTileOffset];
        valueK += tileInput[inputTileOffset] * tileWeightK[weightTileOffset];
        valueV += tileInput[inputTileOffset] * tileWeightV[weightTileOffset];
      }

      workgroupBarrier();
    }

    let headOffset = (m * uniforms.N + n) % uniforms.head_size;
    valueQ += bias[headOffset + biasOffsetQ];
    valueK += bias[headOffset + biasOffsetK];
    valueV += bias[headOffset + biasOffsetV];

    let offset = workgroup_id.z * uniforms.M * uniforms.N;
    if (m < uniforms.M && n < uniforms.N) {
      let outputIdx = offset + m * uniforms.N + n;
      output_q[outputIdx] = valueQ;
      output_k[outputIdx] = valueK;
      output_v[outputIdx] = valueV;
    }
  }`};return e.compute({name:"AttentionPrepare",shaderCache:{inputDependencies:["type","type","type"]},getRunData:()=>({outputs:[{dims:r,dataType:e.inputs[0].dataType,gpuDataType:0},{dims:r,dataType:e.inputs[0].dataType,gpuDataType:0},{dims:r,dataType:e.inputs[0].dataType,gpuDataType:0}],dispatchGroup:o,programUniforms:d}),getShaderSource:p},{inputs:l,outputs:[-1,-1,-1]})},r0=(e,t)=>{let r=ph(e.inputs,t),[i,a,n]=gh(e,r);return Pn(e,i,a,n,e.inputs[4],void 0,void 0,void 0,e.inputs[5],r)}}),_h,yh,bh,i0,h4=L(()=>{Jt(),se(),de(),Ve(),ce(),_h=(e,t)=>{if(!e||e.length!==5)throw new Error("BatchNormalization requires 5 inputs");let r=(i,a,n)=>{let s=a.length;if(s!==i.length)throw new Error(`${n}: num dimensions != ${s}`);a.forEach((o,l)=>{if(o!==i[l])throw new Error(`${n}: dim[${l}] do not match`)})};if(e[0].dims.length>1){let i=t.format==="NHWC"?t.spatial?e[0].dims.slice(-1):e[0].dims.slice(-1).concat(e[0].dims.slice(1,e[0].dims.length-1)):e[0].dims.slice(1,t.spatial?2:void 0);r(e[1].dims,i,"Invalid input scale"),r(e[2].dims,i,"Invalid input B"),r(e[3].dims,i,"Invalid input mean"),r(e[4].dims,i,"Invalid input var")}else r(e[1].dims,[1],"Invalid input scale"),r(e[2].dims,[1],"Invalid input B"),r(e[3].dims,[1],"Invalid input mean"),r(e[4].dims,[1],"Invalid input var")},yh=(e,t)=>{let{epsilon:r,spatial:i,format:a}=t,n=e[0].dims,s=i?Ne(n[n.length-1]):1,o=a==="NHWC"&&n.length>1?s:1,l=O.size(n)/s,d=i,p=d?n.length:n,h=M("x",e[0].dataType,e[0].dims,s),f=M("scale",e[1].dataType,e[1].dims,o),g=M("bias",e[2].dataType,e[2].dims,o),_=M("inputMean",e[3].dataType,e[3].dims,o),b=M("inputVar",e[4].dataType,e[4].dims,o),x=K("y",e[0].dataType,p,s),$=()=>{let S="";if(i)S=`let cOffset = ${n.length===1?"0u":a==="NHWC"?`outputIndices[${n.length-1}] / ${s}`:"outputIndices[1]"};`;else if(a==="NCHW")S=`
            ${x.indicesSet("outputIndices","0","0")}
            let cOffset = ${x.indicesToOffset("outputIndices")};`;else{S=`var cIndices = ${f.type.indices}(0);
                       cIndices[0] = outputIndices[${n.length-1}];`;for(let k=1;k<f.rank;k++)S+=`cIndices[${k}] = outputIndices[${k}];`;S+=`let cOffset = ${f.indicesToOffset("cIndices")};`}return S},w=S=>`
  const epsilon = ${r};
  ${S.registerUniform("outputSize","u32").declareVariables(h,f,g,_,b,x)}
  ${S.mainStart()}
  ${S.guardAgainstOutOfBoundsWorkgroupSizes("uniforms.outputSize")}
    var outputIndices = ${x.offsetToIndices(`global_idx * ${s}`)};
    ${$()}
    let scale = ${f.getByOffset("cOffset")};
    let bias = ${g.getByOffset("cOffset")};
    let inputMean = ${_.getByOffset("cOffset")};
    let inputVar = ${b.getByOffset("cOffset")};
    let x = ${h.getByOffset("global_idx")};
    let value = (x - inputMean) * inverseSqrt(inputVar + epsilon) * scale + bias;
    ${x.setByOffset("global_idx","value")}
  }`;return{name:"BatchNormalization",shaderCache:{hint:`${t.epsilon}_${t.format}_${i}_${s}`,inputDependencies:d?["rank","type","type","type","type"]:void 0},getShaderSource:w,getRunData:()=>({outputs:[{dims:e[0].dims,dataType:e[0].dataType}],dispatchGroup:{x:Math.ceil(l/64)},programUniforms:d?[{type:12,data:l},...J(n)]:[{type:12,data:l}]})}},bh=e=>be(e),i0=(e,t)=>{let{inputs:r,outputCount:i}=e,a=bh({...t,outputCount:i});if(Ee.webgpu.validateInputContent&&_h(r,a),t.trainingMode)throw new Error("BatchNormalization trainingMode is not supported yet.");e.compute(yh(r,a))}}),wh,$h,n0,f4=L(()=>{de(),ce(),wh=e=>{if(e[0].dims.length!==3)throw new Error("input should have 3 dimensions");if(![320,640,1280].includes(e[0].dims[2]))throw new Error("number of channels should be 320, 640 or 1280");if(e[1].dims.length!==1)throw new Error("bias is expected to have 1 dimensions");if(e[0].dims[2]!==e[1].dims[0])throw new Error("last dimension of input and bias are not the same")},$h=e=>{let t=e[0].dims,r=e[0].dims[2],i=O.size(t)/4,a=e[0].dataType,n=M("input",a,t,4),s=M("bias",a,[r],4),o=M("residual",a,t,4),l=K("output",a,t,4);return{name:"BiasAdd",getRunData:()=>({outputs:[{dims:t,dataType:e[0].dataType}],dispatchGroup:{x:Math.ceil(i/64)}}),getShaderSource:d=>`
  const channels = ${r}u / 4;
  ${d.declareVariables(n,s,o,l)}

  ${d.mainStart()}
    ${d.guardAgainstOutOfBoundsWorkgroupSizes(i)}
    let value = ${n.getByOffset("global_idx")}
      + ${s.getByOffset("global_idx % channels")} + ${o.getByOffset("global_idx")};
    ${l.setByOffset("global_idx","value")}
  }`}},n0=e=>{wh(e.inputs),e.compute($h(e.inputs))}}),vh,_e,a0,s0,o0,u0,l0,d0,c0,p0,h0,xh,f0,m0,g0,_0,En,y0,Sa,b0,w0,$0,v0,x0,k0,S0,E0,T0,I0,A0,C0,O0,z0,R0,B0,co,M0,fu,mu,N0,P0,D0,kh,Sh,L0,Bl=L(()=>{se(),de(),Ve(),ce(),vh=(e,t,r,i,a,n,s)=>{let o=Math.ceil(t/4),l="";typeof a=="string"?l=`${a}(a)`:l=a("a");let d=M("inputData",r,[o],4),p=K("outputData",i,[o],4),h=[{name:"vec_size",type:"u32"}];return s&&h.push(...s),`
      ${e.registerUniforms(h).declareVariables(d,p)}

  ${n??""}

  ${e.mainStart()}
    ${e.guardAgainstOutOfBoundsWorkgroupSizes("uniforms.vec_size")}

    let a = ${d.getByOffset("global_idx")};
    ${p.setByOffset("global_idx",l)}
  }`},_e=(e,t,r,i,a,n=e.dataType,s,o)=>{let l=[{type:12,data:Math.ceil(O.size(e.dims)/4)}];return s&&l.push(...s),{name:t,shaderCache:{hint:a,inputDependencies:["type"]},getShaderSource:d=>vh(d,O.size(e.dims),e.dataType,n,r,i,o),getRunData:d=>({outputs:[{dims:e.dims,dataType:n}],dispatchGroup:{x:Math.ceil(O.size(d[0].dims)/64/4)},programUniforms:l})}},a0=e=>{e.compute(_e(e.inputs[0],"Abs","abs"))},s0=e=>{e.compute(_e(e.inputs[0],"Acos","acos"))},o0=e=>{e.compute(_e(e.inputs[0],"Acosh","acosh"))},u0=e=>{e.compute(_e(e.inputs[0],"Asin","asin"))},l0=e=>{e.compute(_e(e.inputs[0],"Asinh","asinh"))},d0=e=>{e.compute(_e(e.inputs[0],"Atan","atan"))},c0=e=>{e.compute(_e(e.inputs[0],"Atanh","atanh"))},p0=e=>be(e),h0=(e,t)=>{let r;switch(t.to){case 10:r="vec4<f16>";break;case 1:r="vec4<f32>";break;case 12:r="vec4<u32>";break;case 6:r="vec4<i32>";break;case 9:r="vec4<bool>";break;default:throw new RangeError(`not supported type (specified in attribute 'to' from 'Cast' operator): ${t.to}`)}e.compute(_e(e.inputs[0],"Cast",r,void 0,t.cacheKey,t.to))},xh=e=>{let t,r,i=e.length>=2&&e[1].data!==0,a=e.length>=3&&e[2].data!==0;switch(e[0].dataType){case 1:t=i?e[1].getFloat32Array()[0]:-34028234663852886e22,r=a?e[2].getFloat32Array()[0]:34028234663852886e22;break;case 10:t=i?e[1].getUint16Array()[0]:64511,r=a?e[2].getUint16Array()[0]:31743;break;default:throw new Error("Unsupport data type")}return be({min:t,max:r})},f0=(e,t)=>{let r=t||xh(e.inputs),i=st(e.inputs[0].dataType);e.compute(_e(e.inputs[0],"Clip",a=>`clamp(${a}, vec4<${i}>(uniforms.min), vec4<${i}>(uniforms.max))`,void 0,r.cacheKey,void 0,[{type:e.inputs[0].dataType,data:r.min},{type:e.inputs[0].dataType,data:r.max}],[{name:"min",type:i},{name:"max",type:i}]),{inputs:[0]})},m0=e=>{e.compute(_e(e.inputs[0],"Ceil","ceil"))},g0=e=>{e.compute(_e(e.inputs[0],"Cos","cos"))},_0=e=>{e.compute(_e(e.inputs[0],"Cosh","cosh"))},En=e=>be(e),y0=(e,t)=>{let r=st(e.inputs[0].dataType);e.compute(_e(e.inputs[0],"Elu",i=>`elu_vf32(${i})`,`
  const elu_alpha_ = ${r}(${t.alpha});

  fn elu_f32(a: ${r}) -> ${r} {
  return select((exp(a) - 1.0) * elu_alpha_, a, a >= 0.0);
  }

  fn elu_vf32(v: vec4<${r}>) -> vec4<${r}> {
  return vec4(elu_f32(v.x), elu_f32(v.y), elu_f32(v.z), elu_f32(v.w));
  }`,t.cacheKey))},Sa=(e="f32")=>`
const r0: ${e} = 0.3275911;
const r1: ${e} = 0.254829592;
const r2: ${e} = -0.284496736;
const r3: ${e} = 1.421413741;
const r4: ${e} = -1.453152027;
const r5: ${e} = 1.061405429;

fn erf_vf32(v: vec4<${e}>) -> vec4<${e}> {
  let absv = abs(v);
  let x = 1.0 / (1.0 + r0 * absv);
  return sign(v) * (1.0 - ((((r5 * x + r4) * x + r3) * x + r2) * x + r1) * x * exp(-absv * absv));
}`,b0=e=>{let t=st(e.inputs[0].dataType);e.compute(_e(e.inputs[0],"Erf",r=>`erf_vf32(${r})`,Sa(t)))},w0=e=>{e.compute(_e(e.inputs[0],"Exp","exp"))},$0=e=>{e.compute(_e(e.inputs[0],"Floor","floor"))},v0=e=>{let t=st(e.inputs[0].dataType);e.compute(_e(e.inputs[0],"Gelu",r=>`0.5 * ${r} * (1.0 + erf_vf32(${r} * 0.7071067811865475))`,Sa(t)))},x0=(e,t)=>{let r=st(e.inputs[0].dataType);e.compute(_e(e.inputs[0],"LeakyRelu",i=>`select(leaky_relu_alpha_ * ${i}, ${i}, ${i} >= vec4<${r}>(0.0))`,`const leaky_relu_alpha_ = ${r}(${t.alpha});`,t.cacheKey))},k0=e=>{e.compute(_e(e.inputs[0],"Not",t=>`!${t}`))},S0=e=>{e.compute(_e(e.inputs[0],"Neg",t=>`-${t}`))},E0=e=>{e.compute(_e(e.inputs[0],"Reciprocal",t=>`1.0/${t}`))},T0=e=>{let t=st(e.inputs[0].dataType);e.compute(_e(e.inputs[0],"Relu",r=>`select(vec4<${t}>(0.0), ${r}, ${r} > vec4<${t}>(0.0))`))},I0=e=>{e.compute(_e(e.inputs[0],"Sigmoid",t=>`(1.0 / (1.0 + exp(-${t})))`))},A0=e=>be(e),C0=(e,t)=>{let r=st(e.inputs[0].dataType);e.compute(_e(e.inputs[0],"HardSigmoid",i=>`max(vec4<${r}>(0.0), min(vec4<${r}>(1.0), ${t.alpha} * ${i} + vec4<${r}>(${t.beta})))`,void 0,t.cacheKey))},O0=e=>{e.compute(_e(e.inputs[0],"Sin","sin"))},z0=e=>{e.compute(_e(e.inputs[0],"Sinh","sinh"))},R0=e=>{e.compute(_e(e.inputs[0],"Sqrt","sqrt"))},B0=e=>{e.compute(_e(e.inputs[0],"Tan","tan"))},co=e=>`sign(${e}) * (1 - exp(-2 * abs(${e}))) / (1 + exp(-2 * abs(${e})))`,M0=e=>{e.compute(_e(e.inputs[0],"Tanh",co))},fu=(e="f32")=>`
const fast_gelu_a: ${e} = 0.5;
const fast_gelu_b: ${e} = 0.7978845608028654;
const fast_gelu_c: ${e} = 0.035677408136300125;

fn tanh_v(v: vec4<${e}>) -> vec4<${e}> {
  return ${co("v")};
}
`,mu=e=>`(fast_gelu_a + fast_gelu_a * tanh_v(${e} * (fast_gelu_c * ${e} * ${e} + fast_gelu_b))) * ${e}`,N0=e=>{let t=st(e.inputs[0].dataType);e.compute(_e(e.inputs[0],"FastGelu",mu,fu(t),void 0,e.inputs[0].dataType))},P0=(e,t)=>{let r=st(e.inputs[0].dataType);return e.compute(_e(e.inputs[0],"ThresholdedRelu",i=>`select(vec4<${r}>(0.0), ${i}, ${i} > thresholded_relu_alpha_)`,`const thresholded_relu_alpha_ = vec4<${r}>(${t.alpha});`,t.cacheKey)),0},D0=e=>{e.compute(_e(e.inputs[0],"Log","log"))},kh=(e,t)=>`
const alpha = vec4<${e}>(${t});
const one = ${e}(1.0);
const zero = ${e}(0.0);

fn quick_gelu_impl(x: vec4<${e}>) -> vec4<${e}> {
  let v = x *alpha;
  var x1 : vec4<${e}>;
  for (var i = 0; i < 4; i = i + 1) {
    if (v[i] >= zero) {
      x1[i] = one / (one + exp(-v[i]));
    } else {
      x1[i] = one - one / (one + exp(v[i]));
    }
  }
  return x * x1;
}
`,Sh=e=>`quick_gelu_impl(${e})`,L0=(e,t)=>{let r=st(e.inputs[0].dataType);e.compute(_e(e.inputs[0],"QuickGelu",Sh,kh(r,t.alpha),t.cacheKey,e.inputs[0].dataType))}}),Eh,Th,U0,m4=L(()=>{de(),ce(),Bl(),Eh=e=>{if(e[0].dims.length!==3)throw new Error("input should have 3 dimensions");if(![2560,5120,10240].includes(e[0].dims[2]))throw new Error("hidden state should be 2560, 5120 or 10240");if(e[1].dims.length!==1)throw new Error("bias is expected to have 1 dimensions");if(e[0].dims[2]!==e[1].dims[0])throw new Error("last dimension of input and bias are not the same")},Th=e=>{let t=e[0].dims.slice();t[2]=t[2]/2;let r=M("input",e[0].dataType,e[0].dims,4),i=M("bias",e[0].dataType,[e[0].dims[2]],4),a=K("output",e[0].dataType,t,4),n=O.size(t)/4,s=Je(e[0].dataType);return{name:"BiasSplitGelu",getRunData:()=>({outputs:[{dims:t,dataType:e[0].dataType}],dispatchGroup:{x:Math.ceil(n/64)}}),getShaderSource:o=>`
  const M_SQRT2 = sqrt(2.0);
  const halfChannels = ${e[0].dims[2]/4/2}u;

  ${o.declareVariables(r,i,a)}

  ${Sa(s)}

  ${o.mainStart()}
    ${o.guardAgainstOutOfBoundsWorkgroupSizes(n)}
    let biasIdx = global_idx % halfChannels;
    let batchIndex = global_idx / halfChannels;
    let inputOffset = biasIdx + batchIndex * halfChannels * 2;
    let valueLeft = input[inputOffset] + bias[biasIdx];
    let valueRight = input[inputOffset + halfChannels] + bias[biasIdx + halfChannels];
    let geluRight = valueRight * 0.5 * (erf_vf32(valueRight / M_SQRT2) + 1);

    ${a.setByOffset("global_idx","valueLeft * geluRight")}
  }`}},U0=e=>{Eh(e.inputs),e.compute(Th(e.inputs))}}),Ih,Ah,Ht,F0,V0,W0,G0,q0,H0,j0,K0,X0,Z0,g4=L(()=>{se(),de(),ce(),Ih=(e,t,r,i,a,n,s,o,l,d,p,h)=>{let f,g;typeof o=="string"?f=g=(w,S)=>`${o}((${w}),(${S}))`:typeof o=="function"?f=g=o:(f=o.scalar,g=o.vector);let _=K("outputData",p,i.length,4),b=M("aData",l,t.length,4),x=M("bData",d,r.length,4),$;if(a)if(n){let w=O.size(t)===1,S=O.size(r)===1,k=t.length>0&&t[t.length-1]%4===0,E=r.length>0&&r[r.length-1]%4===0;w||S?$=_.setByOffset("global_idx",g(w?`${b.type.value}(${b.getByOffset("0")}.x)`:b.getByOffset("global_idx"),S?`${x.type.value}(${x.getByOffset("0")}.x)`:x.getByOffset("global_idx"))):$=`
            let outputIndices = ${_.offsetToIndices("global_idx * 4u")};
            let offsetA = ${b.broadcastedIndicesToOffset("outputIndices",_)};
            let offsetB = ${x.broadcastedIndicesToOffset("outputIndices",_)};
            ${_.setByOffset("global_idx",g(s||k?b.getByOffset("offsetA / 4u"):`${b.type.value}(${b.getByOffset("offsetA / 4u")}[offsetA % 4u])`,s||E?x.getByOffset("offsetB / 4u"):`${x.type.value}(${x.getByOffset("offsetB / 4u")}[offsetB % 4u])`))}
          `}else $=_.setByOffset("global_idx",g(b.getByOffset("global_idx"),x.getByOffset("global_idx")));else{if(!n)throw new Error("no necessary to use scalar implementation for element-wise binary op implementation.");let w=(S,k,E="")=>{let I=`aData[indexA${k}][componentA${k}]`,A=`bData[indexB${k}][componentB${k}]`;return`
            let outputIndices${k} = ${_.offsetToIndices(`global_idx * 4u + ${k}u`)};
            let offsetA${k} = ${b.broadcastedIndicesToOffset(`outputIndices${k}`,_)};
            let offsetB${k} = ${x.broadcastedIndicesToOffset(`outputIndices${k}`,_)};
            let indexA${k} = offsetA${k} / 4u;
            let indexB${k} = offsetB${k} / 4u;
            let componentA${k} = offsetA${k} % 4u;
            let componentB${k} = offsetB${k} % 4u;
            ${S}[${k}] = ${E}(${f(I,A)});
          `};p===9?$=`
            var data = vec4<u32>(0);
            ${w("data",0,"u32")}
            ${w("data",1,"u32")}
            ${w("data",2,"u32")}
            ${w("data",3,"u32")}
            outputData[global_idx] = dot(vec4<u32>(0x1, 0x100, 0x10000, 0x1000000), vec4<u32>(data));`:$=`
            ${w("outputData[global_idx]",0)}
            ${w("outputData[global_idx]",1)}
            ${w("outputData[global_idx]",2)}
            ${w("outputData[global_idx]",3)}
          `}return`
        ${e.registerUniform("vec_size","u32").declareVariables(b,x,_)}

        ${h??""}

        ${e.mainStart()}
        ${e.guardAgainstOutOfBoundsWorkgroupSizes("uniforms.vec_size")}
        ${$}
      }`},Ah=(e,t,r,i,a,n,s=r.dataType)=>{let o=r.dims.map(b=>Number(b)??1),l=i.dims.map(b=>Number(b)??1),d=!O.areEqual(o,l),p=o,h=O.size(o),f=!1,g=!1,_=[d];if(d){let b=qi.calcShape(o,l,!1);if(!b)throw new Error("Can't perform binary op on the given tensors");p=b.slice(),h=O.size(p);let x=O.size(o)===1,$=O.size(l)===1,w=o.length>0&&o[o.length-1]%4===0,S=l.length>0&&l[l.length-1]%4===0;_.push(x),_.push($),_.push(w),_.push(S);let k=1;for(let E=1;E<p.length;E++){let I=o[o.length-E],A=l[l.length-E];if(I===A)k*=I;else break}k%4===0?(g=!0,f=!0):(x||$||w||S)&&(f=!0)}else f=!0;return _.push(f),{name:e,shaderCache:{hint:t+_.map(b=>b.toString()).join("_"),inputDependencies:["rank","rank"]},getShaderSource:b=>Ih(b,o,l,p,f,d,g,a,r.dataType,i.dataType,s,n),getRunData:()=>({outputs:[{dims:p,dataType:s}],dispatchGroup:{x:Math.ceil(h/64/4)},programUniforms:[{type:12,data:Math.ceil(O.size(p)/4)},...J(o,l,p)]})}},Ht=(e,t,r,i,a,n)=>{e.compute(Ah(t,a??"",e.inputs[0],e.inputs[1],r,i,n))},F0=e=>{Ht(e,"Add",(t,r)=>`${t}+${r}`)},V0=e=>{Ht(e,"Div",(t,r)=>`${t}/${r}`)},W0=e=>{Ht(e,"Equal",{scalar:(t,r)=>`u32(${t}==${r})`,vector:(t,r)=>`vec4<u32>(${t}==${r})`},void 0,void 0,9)},G0=e=>{Ht(e,"Mul",(t,r)=>`${t}*${r}`)},q0=e=>{let t=M("input",e.inputs[0].dataType,e.inputs[0].dims).type.value;Ht(e,"Pow",{scalar:(r,i)=>`pow_custom(${r},${i})`,vector:(r,i)=>`pow_vector_custom(${r},${i})`},`
    fn pow_custom(a : ${t}, b : ${t}) -> ${t} {
      if (b == ${t}(0.0)) {
        return ${t}(1.0);
      } else if (a < ${t}(0.0) && f32(b) != floor(f32(b))) {
        return ${t}(pow(f32(a), f32(b))); // NaN
      }
      return select(sign(a), ${t}(1.0), round(f32(abs(b) % ${t}(2.0))) != 1.0) * ${t}(${t==="i32"?"round":""}(pow(f32(abs(a)), f32(b))));
    }
    fn pow_vector_custom(a : vec4<${t}>, b : vec4<${t}>) -> vec4<${t}> {
      // TODO: implement vectorized pow
      return vec4<${t}>(pow_custom(a.x, b.x), pow_custom(a.y, b.y), pow_custom(a.z, b.z), pow_custom(a.w, b.w));
    }
      `)},H0=e=>{Ht(e,"Sub",(t,r)=>`${t}-${r}`)},j0=e=>{Ht(e,"Greater",{scalar:(t,r)=>`u32(${t}>${r})`,vector:(t,r)=>`vec4<u32>(${t}>${r})`},void 0,void 0,9)},K0=e=>{Ht(e,"Less",{scalar:(t,r)=>`u32(${t}<${r})`,vector:(t,r)=>`vec4<u32>(${t}<${r})`},void 0,void 0,9)},X0=e=>{Ht(e,"GreaterOrEqual",{scalar:(t,r)=>`u32(${t}>=${r})`,vector:(t,r)=>`vec4<u32>(${t}>=${r})`},void 0,void 0,9)},Z0=e=>{Ht(e,"LessOrEqual",{scalar:(t,r)=>`u32(${t}<=${r})`,vector:(t,r)=>`vec4<u32>(${t}<=${r})`},void 0,void 0,9)}}),Ch,Oh,zh,Rh,Y0,Q0,_4=L(()=>{se(),de(),Ve(),ce(),Ch=(e,t)=>{if(!e||e.length<1)throw new Error("too few inputs");let r=0,i=e[r],a=i.dataType,n=i.dims.length;e.forEach((s,o)=>{if(o!==r){if(s.dataType!==a)throw new Error("input tensors should be one type");if(s.dims.length!==n)throw new Error("input tensors should have the same shape");s.dims.forEach((l,d)=>{if(d!==t&&l!==i.dims[d])throw new Error("non concat dimensions must match")})}})},Oh=(e,t)=>`
  fn calculateInputIndex(index: u32) -> u32 {
    let sizeInConcatAxis = array<u32, ${e}u>(${t});
    for (var i: u32 = 0u; i < ${e}; i += 1u ) {
      if (index < sizeInConcatAxis[i]) {
        return i;
      }
    }
    return ${e}u;
  }`,zh=(e,t)=>{let r=e.length,i=[];for(let a=0;a<r;++a){let n=t.setByOffset("global_idx",e[a].getByIndices("indices"));r===1?i.push(n):a===0?i.push(`if (inputIndex == ${a}u) { ${n} }`):a===r-1?i.push(`else { ${n} }`):i.push(`else if (inputIndex == ${a}) { ${n} }`)}return i.join(`
`)},Rh=(e,t,r,i)=>{let a=O.size(r),n=new Array(e.length),s=new Array(e.length),o=0,l=[],d=[],p=[{type:12,data:a}];for(let b=0;b<e.length;++b)o+=e[b].dims[t],n[b]=o,d.push(e[b].dims.length),s[b]=M(`input${b}`,i,d[b]),l.push("rank"),p.push({type:12,data:n[b]});for(let b=0;b<e.length;++b)p.push(...J(e[b].dims));p.push(...J(r));let h=K("output",i,r.length),f=h.indicesGet("indices",t),g=Array.from(Array(n.length).keys()).map(b=>`uniforms.sizeInConcatAxis${b}`).join(","),_=b=>`

  ${(()=>{b.registerUniform("outputSize","u32");for(let x=0;x<e.length;x++)b.registerUniform(`sizeInConcatAxis${x}`,"u32");return b.declareVariables(...s,h)})()}

  ${Oh(n.length,g)}

  ${b.mainStart()}
    ${b.guardAgainstOutOfBoundsWorkgroupSizes("uniforms.outputSize")}

    var indices = ${h.offsetToIndices("global_idx")};

    let inputIndex = calculateInputIndex(${f});
    if (inputIndex != 0u) {
      let sizeInConcatAxis = array<u32, ${n.length}u>(${g});
      ${f} -= sizeInConcatAxis[inputIndex - 1u];
    }

    ${zh(s,h)}
  }`;return{name:"Concat",shaderCache:{hint:`${t}`,inputDependencies:l},getRunData:()=>({outputs:[{dims:r,dataType:i}],dispatchGroup:{x:Math.ceil(a/64)},programUniforms:p}),getShaderSource:_}},Y0=(e,t)=>{let r=e.inputs,i=r[0].dims,a=O.normalizeAxis(t.axis,i.length);Ch(r,a);let n=i.slice();n[a]=r.reduce((o,l)=>o+(l.dims.length>a?l.dims[a]:0),0);let s=r.filter(o=>O.size(o.dims)>0);e.compute(Rh(s,a,n,r[0].dataType),{inputs:s})},Q0=e=>be({axis:e.axis})}),fi,mi,gi,Ml,$i=L(()=>{se(),de(),fi=(e,t,r="f32")=>{switch(e.activation){case"Relu":return`value = max(value, ${t}(0.0));`;case"Sigmoid":return`value = (${t}(1.0) / (${t}(1.0) + exp(-value)));`;case"Clip":return`value = clamp(value, ${t}(${r}(uniforms.clip_min)), ${t}(${r}(uniforms.clip_max)));`;case"HardSigmoid":return`value = max(${t}(0.0), min(${t}(1.0), ${r}(uniforms.alpha) * value + ${r}(uniforms.beta)));`;case"LeakyRelu":return`value = select(${r}(uniforms.alpha) * value, value, value >= ${t}(0.0));`;case"Tanh":return`let e2x = exp(-2.0 * abs(value));
              value = sign(value) * (1.0 - e2x) / (1.0 + e2x);
        `;case"":return"";default:throw new Error(`Unsupported activation ${e.activation}`)}},mi=(e,t)=>{e.activation==="Clip"?t.push({type:1,data:e.clipMax},{type:1,data:e.clipMin}):e.activation==="HardSigmoid"?t.push({type:1,data:e.alpha},{type:1,data:e.beta}):e.activation==="LeakyRelu"&&t.push({type:1,data:e.alpha})},gi=(e,t)=>{e.activation==="Clip"?t.push({name:"clip_max",type:"f32"},{name:"clip_min",type:"f32"}):e.activation==="HardSigmoid"?t.push({name:"alpha",type:"f32"},{name:"beta",type:"f32"}):e.activation==="LeakyRelu"&&t.push({name:"alpha",type:"f32"})},Ml=e=>{let t=(e==null?void 0:e.activation)||"";if(t==="HardSigmoid"){let[r,i]=(e==null?void 0:e.activation_params)||[.2,.5];return{activation:t,alpha:r,beta:i}}else if(t==="Clip"){let[r,i]=(e==null?void 0:e.activation_params)||[kg,Sg];return{activation:t,clipMax:i,clipMin:r}}else if(t==="LeakyRelu"){let[r]=(e==null?void 0:e.activation_params)||[.01];return{activation:t,alpha:r}}return{activation:t}}}),rt,J0,Nl=L(()=>{rt=(e,t)=>{switch(e){case 1:return t;case 2:return`vec2<${t}>`;case 3:return`vec3<${t}>`;case 4:return`vec4<${t}>`;default:throw new Error(`${e}-component is not supported.`)}},J0=e=>`
      ${e?"value = value + getBiasByOutputCoords(coords);":""}
      `}),e3,y4=L(()=>{e3=e=>`
fn getIndexFromCoords4D(coords : vec4<i32>, shape : vec4<i32>) -> i32 {
  return dot(coords, vec4<i32>(
      shape.y * shape.z * shape.w, shape.z * shape.w, shape.w, 1));
}
fn getOutputIndexFromCoords(coords : vec4<i32>) -> i32 {
  return dot(coords, vec4<i32>(
    i32(${e}.x), i32(${e}.y), i32(${e}.z), 1));
}
`}),On,Pl,Dl=L(()=>{se(),de(),ce(),$i(),On=(e,t,r,i,a)=>{let n=i-r;return`
      ${Array.from({length:r}).map((s,o)=>`
      if (${Z(t.shape,o,t.rank)} != 1) {
        ${t.indicesSet(e,o,Z(a,o+n,i))}
      } else {
        ${t.indicesSet(e,o,0)}
      }`).join("")}
`},Pl=(e,t,r,i,a=!1,n)=>{let s=e[0].dims,o=e[1].dims,l=s[s.length-2],d=o[o.length-1],p=s[s.length-1],h=Ne(d),f=Ne(p),g=Ne(l),_=O.size(r)/h/g,b=e.length>2,x=i?i.slice(0,-2):r.slice(0,-2),$=[O.size(x),l,d],w=[{type:12,data:_},{type:12,data:l},{type:12,data:d},{type:12,data:p}];mi(t,w),w.push(...J(x,s,o)),b&&w.push(...J(e[2].dims)),w.push(...J($));let S=k=>{let E=Ol("batch_dims",e[0].dataType,x.length),I=M("a",e[0].dataType,s.length,f),A=M("b",e[1].dataType,o.length,h),C=K("output",e[0].dataType,$.length,h),z=Je(C.type.tensor),U=fi(t,C.type.value,z),X=[I,A],q="";if(b){let ue=a?h:1;X.push(M("bias",e[2].dataType,e[2].dims.length,ue)),q=`${a?`value += bias[col / ${ue}];`:`value += ${C.type.value}(bias[row + i]);`}`}let H=[{name:"output_size",type:"u32"},{name:"M",type:"u32"},{name:"N",type:"u32"},{name:"K",type:"u32"}];gi(t,H);let pe=()=>{let ue=`var a_data: ${I.type.value};`;for(let G=0;G<f;G++)ue+=`
              let b_data${G} = b[(b_offset + (k + ${G}) * uniforms.N + col) / ${h}];`;for(let G=0;G<g;G++){ue+=`a_data = a[(a_offset + (row + ${G}) * uniforms.K + k) / ${f}];`;for(let le=0;le<f;le++)ue+=`
            values[${G}] = fma(${A.type.value}(a_data${f===1?"":`[${le}]`}), b_data${le}, values[${G}]);
`}return ue};return`
  ${k.registerUniforms(H).registerInternalVariables(E).declareVariables(...X,C)}
  ${k.mainStart()}
    ${k.guardAgainstOutOfBoundsWorkgroupSizes("uniforms.output_size")}
    let col = (global_idx % (uniforms.N / ${h})) * ${h};
    var index1 = global_idx / (uniforms.N / ${h});
    let stride1 = uniforms.M / ${g};
    let row = (index1 % stride1) * ${g};
    let batch = index1 / stride1;

    ${r.length===2?"":`let batch_indices = ${E.offsetToIndices("batch")};`}

    var a_indices: ${I.type.indices};
    ${On("a_indices",I,I.rank-2,E.rank,"batch_indices")}
    ${I.indicesSet("a_indices",I.rank-2,0)}
    ${I.indicesSet("a_indices",I.rank-1,0)}
    let a_offset = ${I.indicesToOffset("a_indices")};

    var b_indices: ${A.type.indices};
    ${On("b_indices",A,A.rank-2,E.rank,"batch_indices")}
    ${A.indicesSet("b_indices",A.rank-2,0)}
    ${A.indicesSet("b_indices",A.rank-1,0)}
    let b_offset = ${A.indicesToOffset("b_indices")};
    var values: array<${C.type.value}, ${g}>;
    for (var k: u32 = 0u; k < uniforms.K; k = k + ${f}) {
      ${pe()}
    }
    for (var i = 0u; i < ${g}u; i++) {
      var value = values[i];
      ${q}
      ${U}
      let cur_indices = ${C.type.indices}(batch, row + i, col);
      let offset = ${C.indicesToOffset("cur_indices")};
      ${C.setByOffset(`offset / ${h}`,"value")};
    }
  }
  `};return{name:"MatMulNaive",shaderCache:{hint:`${t.activation};${h};${f};${g};${a}`,inputDependencies:b?["rank","rank","rank"]:["rank","rank"]},getRunData:()=>({outputs:[{dims:n?n(r):r,dataType:e[0].dataType}],dispatchGroup:{x:Math.ceil(_/64)},programUniforms:w}),getShaderSource:S}}}),Bh,Mh,gu,po,Nh,_u,Ph,Da,Ll=L(()=>{se(),de(),ce(),$i(),Dl(),Nl(),Bh=(e,t)=>e?`
        mm_Asub[inputRow][inputCol] = mm_readA(batch,
          kStart + inputRow,
          globalRowStart / innerElementSize + inputCol${t?", batchIndices":""});
        `:`
        mm_Asub[inputRow][inputCol] = mm_readA(batch,
          globalRow + innerRow,
          kStart / innerElementSize + inputCol${t?", batchIndices":""});
        `,Mh=(e,t)=>e?`
        let ACached0 = mm_Asub[k * innerElementSize][localRow];
        let ACached1 = mm_Asub[k * innerElementSize + 1][localRow];
        let ACached2 = mm_Asub[k * innerElementSize + 2][localRow];
        ${t===3?"":"let ACached3 = mm_Asub[k * innerElementSize + 3][localRow];"}
        for (var i = 0; i < rowPerThread; i = i + 1) {
          acc[i] = BCached0 * ACached0[i] + acc[i];
          acc[i] = BCached1 * ACached1[i] + acc[i];
          acc[i] = BCached2 * ACached2[i] + acc[i];
          ${t===3?"":"acc[i] = BCached3 * ACached3[i] + acc[i];"}
        }`:`
        for (var i = 0; i < rowPerThread; i = i + 1) {
          let ACached = mm_Asub[tileRow + i][k];
          acc[i] = BCached0 * ACached.x + acc[i];
          acc[i] = BCached1 * ACached.y + acc[i];
          acc[i] = BCached2 * ACached.z + acc[i];
          ${t===3?"":"acc[i] = BCached3 * ACached.w + acc[i];"}
        }`,gu=(e,t,r="f32",i,a=!1,n=32,s=!1,o=32)=>{let l=t[1]*e[1],d=t[0]*e[0],p=a?l:n,h=a?n:l,f=p/t[0],g=n/t[1];if(!((a&&f===4&&e[1]===4||!a&&(f===3||f===4))&&p%t[0]===0&&n%t[1]===0&&e[0]===4))throw new Error(`If transposeA ${a} is true, innerElementSize ${f} and workPerThread[1] ${e[1]} must be 4.
      Otherwise, innerElementSize ${f} must be 3 or 4.
  tileAWidth ${p} must be divisible by workgroupSize[0]${t[0]}. tileInner ${n} must be divisible by workgroupSize[1] ${t[1]}. colPerThread ${e[0]} must be 4.`);return`
var<workgroup> mm_Asub: array<array<vec${f}<${r}>, ${p/f}>, ${h}>;
var<workgroup> mm_Bsub: array<array<vec4<${r}>, ${d/e[0]}>, ${n}>;

const rowPerThread = ${e[1]};
const colPerThread = ${e[0]};
const innerElementSize = ${f};
const tileInner = ${n};

@compute @workgroup_size(${t[0]}, ${t[1]}, ${t[2]})
fn main(@builtin(local_invocation_id) localId : vec3<u32>,
        @builtin(global_invocation_id) globalId : vec3<u32>,
        @builtin(workgroup_id) workgroupId : vec3<u32>) {
  let localRow = i32(localId.y);
  let tileRow = localRow * rowPerThread;
  let tileCol = i32(localId.x);

  let globalRow =i32(globalId.y) * rowPerThread;
  let globalCol = i32(globalId.x);
  let batch = ${s?"0":"i32(globalId.z)"};
  ${i?`let batchIndices = ${i.offsetToIndices("u32(batch)")};`:""}
  let globalRowStart = i32(workgroupId.y) * ${l};

  let num_tiles = ${s?`${Math.ceil(o/n)}`:"(uniforms.dim_inner - 1) / tileInner + 1"};
  var kStart = ${s?`i32(globalId.z) * ${o}`:"0"};

  var acc: array<vec4<${r}>, rowPerThread>;

  // Loop over shared dimension.
  let tileRowB = localRow * ${g};
  for (var t = 0; t < num_tiles; t = t + 1) {
      // Load one tile of A into local memory.
      for (var innerRow = 0; innerRow < rowPerThread; innerRow = innerRow + 1) {
          let inputRow = tileRow + innerRow;
          let inputCol = tileCol;
          ${Bh(a,i)}
      }

      // Load one tile of B into local memory.
      for (var innerRow = 0; innerRow < ${g}; innerRow = innerRow + 1) {
          let inputRow = tileRowB + innerRow;
          let inputCol = tileCol;
          mm_Bsub[inputRow][inputCol] = mm_readB(batch, kStart + inputRow, globalCol${i?", batchIndices":""});
      }
      kStart = kStart + tileInner;
      workgroupBarrier();

      // Compute acc values for a single thread.
      for (var k = 0; k < tileInner / innerElementSize; k = k + 1) {
          let BCached0 = mm_Bsub[k * innerElementSize][tileCol];
          let BCached1 = mm_Bsub[k * innerElementSize + 1][tileCol];
          let BCached2 = mm_Bsub[k * innerElementSize + 2][tileCol];
          ${f===3?"":"let BCached3 = mm_Bsub[k * innerElementSize + 3][tileCol];"}

          ${Mh(a,f)}
      }

      workgroupBarrier();
  }

  for (var innerRow = 0; innerRow < rowPerThread; innerRow = innerRow + 1) {
      mm_write(batch, globalRow + innerRow, globalCol, acc[innerRow]);
  }
}`},po=(e,t)=>e?`
            mm_Asub[inputRow][inputCol] = mm_readA(batch,
              kStart + inputRow,
              globalRowStart + inputCol${t?", batchIndices":""});
            `:`
            mm_Asub[inputRow][inputCol] = mm_readA(batch,
              globalRowStart + inputRow,
              kStart + inputCol${t?", batchIndices":""});
            `,Nh=e=>e?"let ACached = mm_Asub[k][tileRow + innerRow];":"let ACached = mm_Asub[tileRow + innerRow][k];",_u=(e,t,r="f32",i,a=!1,n=32,s=!1,o=32,l=!1)=>{let d=e[1]*t[1],p=e[0]*t[0],h=a?d:n,f=a?n:d;if(!(f%t[1]===0&&h%t[0]===0&&n%t[1]===0))throw new Error(`tileAHight ${f} must be divisible by workgroupSize[1]${t[1]}, tileAWidth ${h} must be divisible by workgroupSize[0]${t[0]}, tileInner ${n} must be divisible by workgroupSize[1]${t[1]}`);let g=f/t[1],_=h/t[0],b=n/t[1],x=l?`
    let localRow = i32(localId.y);
    let localCol = i32(localId.x);
    let globalRowStart = i32(workgroupId.y) * ${d};
    let globalColStart = i32(workgroupId.x) * ${p};

    // Loop over shared dimension.
    for (var t = 0; t < num_tiles; t = t + 1) {
      // Load one tile of A into local memory.
      for (var inputRow = localRow; inputRow < ${f}; inputRow = inputRow + ${t[1]}) {
        for (var inputCol = localCol; inputCol < ${h}; inputCol = inputCol + ${t[0]}) {
          ${po(a,i)}
        }
      }
      // Load one tile of B into local memory.
      for (var inputRow = localRow; inputRow < ${n}; inputRow = inputRow + ${t[1]}) {
            for (var inputCol = localCol; inputCol < ${p}; inputCol = inputCol + ${t[0]}) {
          mm_Bsub[inputRow][inputCol] = mm_readB(batch,
            kStart + inputRow,
            globalColStart + inputCol${i?", batchIndices":""});
        }
      }
      kStart = kStart + tileInner;
      workgroupBarrier();

      // Compute acc values for a single thread.
      var BCached : array<${r}, colPerThread>;
      for (var k = 0; k < tileInner; k = k + 1) {
        for (var inner = 0; inner < colPerThread; inner = inner + 1) {
          BCached[inner] = mm_Bsub[k][localCol + inner * ${t[0]}];
        }
        for (var innerRow = 0; innerRow < rowPerThread; innerRow = innerRow + 1) {
          let ACached = ${a?`mm_Asub[k][localRow + innerRow * ${t[1]}];`:`mm_Asub[localRow + innerRow * ${t[1]}][k];`}
          for (var innerCol = 0; innerCol < colPerThread; innerCol = innerCol + 1) {
            acc[innerRow][innerCol] = acc[innerRow][innerCol] +
                ACached * BCached[innerCol];
          }
        }
      }
      workgroupBarrier();
    }
    for (var innerRow = 0; innerRow < rowPerThread; innerRow = innerRow + 1) {
      let gRow = globalRowStart + localRow + innerRow * ${t[1]};
      for (var innerCol = 0; innerCol < colPerThread; innerCol = innerCol + 1) {
        let gCol = globalColStart + localCol + innerCol * ${t[0]};
        mm_write(batch, gRow, gCol, acc[innerRow][innerCol]);
      }
    }
    `:`
let tileRow = i32(localId.y) * rowPerThread;
let tileCol = i32(localId.x) * colPerThread;

let globalRow = i32(globalId.y) * rowPerThread;
let globalCol = i32(globalId.x) * colPerThread;
let globalRowStart = i32(workgroupId.y) * ${d};

let tileRowA = i32(localId.y) * ${g};
let tileColA = i32(localId.x) * ${_};
let tileRowB = i32(localId.y) * ${b};
// Loop over shared dimension.
for (var t = 0; t < num_tiles; t = t + 1) {
  // Load one tile of A into local memory.
  for (var innerRow = 0; innerRow < ${g}; innerRow = innerRow + 1) {
    for (var innerCol = 0; innerCol < ${_}; innerCol = innerCol + 1) {
      let inputRow = tileRowA + innerRow;
      let inputCol = tileColA + innerCol;
      ${po(a,i)}
    }
  }

  // Load one tile of B into local memory.
  for (var innerRow = 0; innerRow < ${b}; innerRow = innerRow + 1) {
    for (var innerCol = 0; innerCol < colPerThread; innerCol = innerCol + 1) {
      let inputRow = tileRowB + innerRow;
      let inputCol = tileCol + innerCol;
      mm_Bsub[inputRow][inputCol] = mm_readB(batch,
        kStart + inputRow,
        globalCol + innerCol${i?", batchIndices":""});
    }
  }
  kStart = kStart + tileInner;
  workgroupBarrier();

  // Compute acc values for a single thread.
  var BCached : array<${r}, colPerThread>;
  for (var k = 0; k < tileInner; k = k + 1) {
    for (var inner = 0; inner < colPerThread; inner = inner + 1) {
      BCached[inner] = mm_Bsub[k][tileCol + inner];
    }

    for (var innerRow = 0; innerRow < rowPerThread; innerRow = innerRow + 1) {
      ${Nh(a)}
      for (var innerCol = 0; innerCol < colPerThread; innerCol = innerCol + 1) {
        acc[innerRow][innerCol] = acc[innerRow][innerCol] + ACached * BCached[innerCol];
      }
    }
  }

  workgroupBarrier();
}

for (var innerRow = 0; innerRow < rowPerThread; innerRow = innerRow + 1) {
  for (var innerCol = 0; innerCol < colPerThread; innerCol = innerCol + 1) {
    mm_write(batch, globalRow + innerRow, globalCol + innerCol,
        acc[innerRow][innerCol]);
  }
}
`;return`
  var<workgroup> mm_Asub : array<array<${r}, ${h}>, ${f}>;
  var<workgroup> mm_Bsub : array<array<${r}, ${p}>, ${n}>;
  const rowPerThread = ${e[1]};
  const colPerThread = ${e[0]};
  const tileInner = ${n};

@compute @workgroup_size(${t[0]}, ${t[1]}, ${t[2]})
fn main(@builtin(local_invocation_id) localId : vec3<u32>,
        @builtin(global_invocation_id) globalId : vec3<u32>,
        @builtin(workgroup_id) workgroupId : vec3<u32>) {
    let batch = ${s?"0":"i32(globalId.z)"};
    ${i?`let batchIndices = ${i.offsetToIndices("u32(batch)")};`:""}
    let num_tiles = ${s?`${Math.ceil(o/n)}`:"(uniforms.dim_inner - 1) / tileInner + 1"};
    var kStart = ${s?`i32(globalId.z) * ${o}`:"0"};

    var acc : array<array<${r}, colPerThread>, rowPerThread>;
    ${x}
  }
`},Ph=(e,t,r,i,a=!1)=>{let[n,s,o,l]=i,d=Je(i[0].type.tensor);return`
    fn mm_readA(batch: i32, row: i32, colIn: i32, batchIndices: ${n.type.indices}) -> ${rt(e,d)} {
      var value = ${rt(e,d)}(0.0);
      let col = colIn * ${e};
      if(row < uniforms.dim_a_outer && col < uniforms.dim_inner)
      {
        var aIndices: ${s.type.indices};
        ${On("aIndices",s,s.rank-2,n.rank,"batchIndices")}
        ${s.indicesSet("aIndices",s.rank-2,"u32(row)")}
        ${s.indicesSet("aIndices",s.rank-1,"u32(colIn)")}
        value = ${s.getByIndices("aIndices")};
      }
      return value;
    }

    fn mm_readB(batch: i32, row: i32, colIn: i32, batchIndices: ${n.type.indices}) -> ${rt(e,d)} {
      var value = ${rt(e,d)}(0.0);
      let col = colIn * ${e};
      if(row < uniforms.dim_inner && col < uniforms.dim_b_outer)
      {
        var bIndices: ${o.type.indices};
        ${On("bIndices",o,o.rank-2,n.rank,"batchIndices")}
        ${o.indicesSet("bIndices",o.rank-2,"u32(row)")}
        ${o.indicesSet("bIndices",o.rank-1,"u32(colIn)")}
        value = ${o.getByIndices("bIndices")};
      }
      return value;
    }

    fn mm_write(batch: i32, row: i32, colIn: i32, valueIn: ${rt(e,d)}) {
      let col = colIn * ${e};
      if (row < uniforms.dim_a_outer && col < uniforms.dim_b_outer) {
        var value = valueIn;
        let coords = vec3<i32>(batch, row, colIn);
        ${t?`value = value + ${a?"bias[colIn]":`${rt(e,d)}(bias[row])`};`:""}
        ${r}
        ${l.setByIndices("vec3<u32>(coords)","value")}
      }
    }
    `},Da=(e,t,r,i,a=!1,n)=>{let s=e[0].dims,o=e[1].dims,l=s.slice(0,-2),d=o.slice(0,-2),p=i?i.slice(0,-2):r.slice(0,-2),h=O.size(p),f=s[s.length-2],g=s[s.length-1],_=o[o.length-1],b=g%4===0&&_%4===0,x=f<=8?[4,1,1]:[4,4,1],$=[8,8,1],w=[Math.ceil(_/$[0]/x[0]),Math.ceil(f/$[1]/x[1]),Math.ceil(h/$[2]/x[2])],S=b?4:1,k=[...l,f,g/S],E=k.length,I=[...d,g,_/S],A=I.length,C=[h,f,_/S],z=[{type:6,data:f},{type:6,data:_},{type:6,data:g}];mi(t,z),z.push(...J(p,k,I));let U=["rank","rank"],X=e.length>2;X&&(z.push(...J(e[2].dims)),U.push("rank")),z.push(...J(C));let q=H=>{let pe=p.length,ue=Ol("batchDims",e[0].dataType,pe,1),G=Je(e[0].dataType),le=M("a",e[0].dataType,E,S),j=M("b",e[1].dataType,A,S),F=K("result",e[0].dataType,C.length,S),fe=[le,j];if(X){let Re=a?S:1;fe.push(M("bias",e[2].dataType,e[2].dims.length,Re))}let R=[{name:"dim_a_outer",type:"i32"},{name:"dim_b_outer",type:"i32"},{name:"dim_inner",type:"i32"}];gi(t,R);let D=Je(F.type.tensor),V=fi(t,F.type.value,D),ne=Ph(S,X,V,[ue,le,j,F],a);return`
  ${H.registerUniforms(R).registerInternalVariables(ue).declareVariables(...fe,F)}
  ${ne}
  ${b?gu(x,$,G,ue):_u(x,$,G,ue)}
                   `};return{name:"MatMul",shaderCache:{hint:`${x};${t.activation};${b};${a}`,inputDependencies:U},getRunData:()=>({outputs:[{dims:n?n(r):r,dataType:e[0].dataType}],dispatchGroup:{x:w[0],y:w[1],z:w[2]},programUniforms:z}),getShaderSource:q}}}),Dh,t3,b4=L(()=>{se(),Tr(),ce(),$i(),Nl(),y4(),Ll(),Dh=(e,t,r,i,a=!1,n,s=4,o=4,l=4,d="f32")=>{let p=z=>{switch(z){case 1:return"resData = x[xIndex];";case 3:return`resData = vec3<${d}>(x[xIndex], x[xIndex + 1], x[xIndex + 2]);`;case 4:return"resData = x[xIndex / 4];";default:throw new Error(`innerElementSize ${z} is not supported.`)}},h=z=>{switch(z){case 1:return"return w[row * i32(uniforms.w_shape[3]) + colIn];";case 4:return"return w[row * i32(uniforms.w_shape[3]) / 4 + colIn];";default:throw new Error(`innerElementSize ${z} is not supported.`)}},f=e?`
    let coord = vec4<i32>(batch, xRow, xCol, xCh);
    `:`
    let coord = vec4<i32>(batch, xCh, xRow, xCol);
    `,g=e?`
    let coords = vec4<i32>(
      batch,
      row / outWidth,
      row % outWidth,
      col);
    `:`
    let coords = vec4<i32>(
      batch,
      row,
      col / outWidth,
      col % outWidth);
    `,_=e?"i32(uniforms.x_shape[1])":"i32(uniforms.x_shape[2])",b=e?"i32(uniforms.x_shape[2])":"i32(uniforms.x_shape[3])",x=e?"row":"col",$=e?"col":"row",w=`
    let inChannels = i32(uniforms.w_shape[2]);
    let outWidth = ${e?"i32(uniforms.result_shape[2])":"i32(uniforms.result_shape[3])"};
    let outRow = ${x} / outWidth;
    let outCol = ${x} % outWidth;

    let WRow = ${$} / (i32(uniforms.w_shape[1]) * inChannels);
    let WCol = ${$} / inChannels % i32(uniforms.w_shape[1]);
    let xRow = outRow * uniforms.stride[0] + uniforms.dilation[0] * WRow - uniforms.pad[0];
    let xCol = outCol * uniforms.stride[1] + uniforms.dilation[1] * WCol - uniforms.pad[1];
    let xCh = ${$} % inChannels;
    var resData = ${rt(s,d)}(0.0);
    // The bounds checking is always needed since we use it to pad zero for
    // the 'same' padding type.
    if (xRow >= 0 && xRow < ${_} && xCol >= 0 && xCol < ${b}) {
      ${f}
      let xIndex = getIndexFromCoords4D(coord, vec4<i32>(uniforms.x_shape));
      ${p(s)}
    }
    return resData;`,S=e?t&&i?`
    let col = colIn * ${s};
    ${w}`:`
    let col = colIn * ${s};
    if (row < uniforms.dim_a_outer && col < uniforms.dim_inner) {
      ${w}
    }
    return ${rt(s,d)}(0.0);`:i&&r?`
    let col = colIn * ${s};
    ${w}`:`
    let col = colIn * ${s};
    if (row < uniforms.dim_inner && col < uniforms.dim_b_outer) {
      ${w}
    }
    return ${rt(s,d)}(0.0);`,k=e?i&&r?h(o):`
    let col = colIn * ${o};
    if (row < uniforms.dim_inner && col < uniforms.dim_b_outer) {
      ${h(o)}
    }
    return ${rt(o,d)}(0.0);`:`
    let col = colIn * ${o};
    if (row < uniforms.dim_inner && col < uniforms.dim_a_outer) {
      ${h(o)}
    }
    return ${rt(o,d)}(0.0);`,E=rt(l,d),I=rt(e?s:o,d),A=rt(e?o:s,d),C=fi(n,E,d);return`
    fn mm_readA(batch: i32, row : i32, colIn : i32) -> ${I} {
      ${e?S:k}
    }

    fn mm_readB(batch: i32, row : i32, colIn : i32) -> ${A} {
      ${e?k:S}
    }

    fn mm_write(batch: i32, row : i32, colIn : i32, valueIn : ${E}) {
      let col = colIn * ${l};
      if (row < uniforms.dim_a_outer && col < uniforms.dim_b_outer)
      {
      var value = valueIn;
      let outWidth = ${e?"i32(uniforms.result_shape[2])":"i32(uniforms.result_shape[3])"};
      ${g}
      ${J0(a)}
      ${C}
      setOutputAtCoords(coords[0], coords[1], coords[2], coords[3], value);
      }
    }`},t3=(e,t,r,i,a,n,s,o,l)=>{let d=t.format==="NHWC",p=d?e[0].dims[3]:e[0].dims[1],h=r[0],f=d?r[2]:r[3],g=d?r[1]:r[2],_=d?r[3]:r[1],b=d&&(p%4===0||p%3===0)&&_%4===0,x=d?_:f*g,$=d?f*g:_,w=[8,8,1],S=i<=8?[4,1,1]:[4,4,1],k=[Math.ceil(x/w[0]/S[0]),Math.ceil($/w[1]/S[1]),Math.ceil(h/w[2]/S[2])];me("verbose",()=>`[conv2d_mm_webgpu] dispatch = ${k}`);let E=b?d&&p%4!==0?3:4:1,I=w[1]*S[1],A=w[0]*S[0],C=Math.max(w[0]*E,w[1]),z=i%I===0,U=a%A===0,X=n%C===0,q=b?[E,4,4]:[1,1,1],H=[{type:6,data:i},{type:6,data:a},{type:6,data:n},{type:6,data:[t.pads[0],t.pads[1]]},{type:6,data:t.strides},{type:6,data:t.dilations}];mi(t,H),H.push(...J(e[0].dims,e[1].dims));let pe=["rank","rank"];s&&(H.push(...J(e[2].dims)),pe.push("rank")),H.push(...J(r));let ue=G=>{let le=[{name:"dim_a_outer",type:"i32"},{name:"dim_b_outer",type:"i32"},{name:"dim_inner",type:"i32"},{name:"pad",type:"i32",length:2},{name:"stride",type:"i32",length:2},{name:"dilation",type:"i32",length:2}];gi(t,le);let j=b?4:1,F=Je(e[0].dataType),fe=`
      fn setOutputAtIndex(flatIndex : i32, value : ${b?`vec4<${F}>`:F}) {
        result[flatIndex] = ${b?`vec4<${F}>`:F}(value);
      }
      fn setOutputAtCoords(d0 : i32, d1 : i32, d2 : i32, d3 : i32, value : ${b?`vec4<${F}>`:F}) {
        let flatIndex = getOutputIndexFromCoords(vec4<i32>(d0, d1, d2, d3));
        setOutputAtIndex(flatIndex ${b?"/ 4":""}, value);
      }`,R=M("x",e[0].dataType,e[0].dims.length,E===3?1:E),D=M("w",e[1].dataType,e[1].dims.length,j),V=[R,D],ne=K("result",e[0].dataType,r.length,j);if(s){let Re=M("bias",e[2].dataType,e[2].dims.length,j);V.push(Re),fe+=`
        fn getBiasByOutputCoords(coords : vec4<i32>) -> ${b?`vec4<${F}>`:F} {
          return bias[coords.${d?"w":"y"}${b?"/ 4":""}];
        }`}return`
        ${e3("uniforms.result_strides")}
        //struct Uniforms { xShape : vec4<i32>, wShape : vec4<i32>, outShape : vec4<i32>,
        //  outShapeStrides: vec3<i32>, filterDims : vec2<i32>, pad : vec2<i32>, stride : vec2<i32>,
        //  dilation : vec2<i32>, dimAOuter : i32, dimBOuter : i32, dimInner : i32 };
        ${G.registerUniforms(le).declareVariables(...V,ne)}
        ${fe}
        ${Dh(d,z,U,X,s,t,q[0],q[1],q[2],F)}
        ${b?gu(S,w,F,void 0,!d,C):_u(S,w,F,void 0,!d,C,!1,void 0,o)}`};return{name:"Conv2DMatMul",shaderCache:{hint:`${t.cacheKey};${E};${b};${z};${U};${X};${I};${A};${C}`,inputDependencies:pe},getRunData:()=>({outputs:[{dims:l?l(r):r,dataType:e[0].dataType}],dispatchGroup:{x:k[0],y:k[1],z:k[2]},programUniforms:H}),getShaderSource:ue}}}),Lh,ho,gn,Uh,fo,Fh,r3,i3,w4=L(()=>{se(),Tr(),de(),ce(),$i(),Nl(),Lh=e=>{let t=1;for(let r=0;r<e.length;r++)t*=e[r];return t},ho=e=>typeof e=="number"?[e,e,e]:e,gn=(e,t)=>t<=1?e:e+(e-1)*(t-1),Uh=(e,t,r,i=1)=>{let a=gn(t,i);return Math.floor((e[0]*(r-1)-r+a)/2)},fo=(e,t,r,i,a)=>{a==null&&(a=Uh(e,t[0],i[0]));let n=[0,0,0,r];for(let s=0;s<3;s++)e[s]+2*a>=t[s]&&(n[s]=Math.trunc((e[s]-t[s]+2*a)/i[s]+1));return n},Fh=(e,t,r,i,a,n,s,o,l,d)=>{let p,h,f,g;if(e==="VALID"&&(e=0),typeof e=="number"){p={top:e,bottom:e,left:e,right:e,front:e,back:e};let _=fo([t,r,i,1],[o,l,d],1,[a,n,s],e);h=_[0],f=_[1],g=_[2]}else if(Array.isArray(e)){if(!e.every((b,x,$)=>b===$[0]))throw Error(`Unsupported padding parameter: ${e}`);p={top:e[0],bottom:e[1],left:e[2],right:e[3],front:e[4],back:e[5]};let _=fo([t,r,i,1],[o,l,d],1,[a,n,s],e[0]);h=_[0],f=_[1],g=_[2]}else if(e==="SAME_UPPER"){h=Math.ceil(t/a),f=Math.ceil(r/n),g=Math.ceil(i/s);let _=(h-1)*a+o-t,b=(f-1)*n+l-r,x=(g-1)*s+d-i,$=Math.floor(_/2),w=_-$,S=Math.floor(b/2),k=b-S,E=Math.floor(x/2),I=x-E;p={top:S,bottom:k,left:E,right:I,front:$,back:w}}else throw Error(`Unknown padding parameter: ${e}`);return{padInfo:p,outDepth:h,outHeight:f,outWidth:g}},r3=(e,t,r,i,a,n=!1,s="channelsLast")=>{let o,l,d,p,h;if(s==="channelsLast")[o,l,d,p,h]=e;else if(s==="channelsFirst")[o,h,l,d,p]=e;else throw new Error(`Unknown dataFormat ${s}`);let[f,,g,_,b]=t,[x,$,w]=ho(r),[S,k,E]=ho(i),I=gn(g,S),A=gn(_,k),C=gn(b,E),{padInfo:z,outDepth:U,outHeight:X,outWidth:q}=Fh(a,l,d,p,x,$,w,I,A,C),H=n?f*h:f,pe=[0,0,0,0,0];return s==="channelsFirst"?pe=[o,H,U,X,q]:s==="channelsLast"&&(pe=[o,U,X,q,H]),{batchSize:o,dataFormat:s,inDepth:l,inHeight:d,inWidth:p,inChannels:h,outDepth:U,outHeight:X,outWidth:q,outChannels:H,padInfo:z,strideDepth:x,strideHeight:$,strideWidth:w,filterDepth:g,filterHeight:_,filterWidth:b,effectiveFilterDepth:I,effectiveFilterHeight:A,effectiveFilterWidth:C,dilationDepth:S,dilationHeight:k,dilationWidth:E,inShape:e,outShape:pe,filterShape:t}},i3=(e,t,r,i,a,n)=>{let s=n==="channelsLast";s?e[0].dims[3]:e[0].dims[1];let o=[64,1,1],l={x:r.map((x,$)=>$)},d=[Math.ceil(Lh(l.x.map(x=>r[x]))/o[0]),1,1];me("verbose",()=>`[conv3d_naive_webgpu] dispatch = ${d}`);let p=1,h=O.size(r),f=[{type:12,data:h},{type:12,data:i},{type:12,data:a},{type:12,data:t.strides},{type:12,data:t.dilations}];mi(t,f),f.push(...J(e[0].dims,e[1].dims));let g=["rank","rank"],_=e.length===3;_&&(f.push(...J(e[2].dims)),g.push("rank")),f.push(...J(r));let b=x=>{let $=[{name:"output_size",type:"u32"},{name:"filter_dims",type:"u32",length:i.length},{name:"pads",type:"u32",length:a.length},{name:"strides",type:"u32",length:t.strides.length},{name:"dilations",type:"u32",length:t.dilations.length}];gi(t,$);let w=1,S=Je(e[0].dataType),k=M("x",e[0].dataType,e[0].dims.length,p),E=M("W",e[1].dataType,e[1].dims.length,w),I=[k,E],A=K("result",e[0].dataType,r.length,w),C="";if(_){let X=M("bias",e[2].dataType,e[2].dims.length,w);I.push(X),C+=`
        fn getBiasByOutputCoords(coords : array<u32, 5>) -> ${S} {
          return bias[${s?Z("coords",4,5):Z("coords",1,5)}];
        }`}let z=rt(p,S),U=fi(t,z,S);return`
            ${C}
            fn getX(d0 : u32, d1 : u32, d2 : u32, d3 : u32, d4 : u32) -> f32 {
              let aIndices = array<u32, 5>(d0, d1, d2, d3, d4);
              return ${k.getByIndices("aIndices")};
            }
            fn getW(d0 : u32, d1 : u32, d2 : u32, d3 : u32, d4 : u32) -> f32 {
              let aIndices = array<u32, 5>(d0, d1, d2, d3, d4);
              return ${E.getByIndices("aIndices")};
            }
          ${x.registerUniforms($).declareVariables(...I,A)}
          ${x.mainStart()}
          ${x.guardAgainstOutOfBoundsWorkgroupSizes("uniforms.output_size")}
              let coords = ${A.offsetToIndices("global_idx")};
              let batch = ${Z("coords",0,k.rank)};
              let d2 = ${s?Z("coords",k.rank-1,k.rank):Z("coords",1,k.rank)};
              let xFRCCorner = vec3<u32>(${s?Z("coords",1,k.rank):Z("coords",2,k.rank)},
              ${s?Z("coords",2,k.rank):Z("coords",3,k.rank)},
              ${s?Z("coords",3,k.rank):Z("coords",4,k.rank)}) * uniforms.strides - uniforms.pads;
              let xFCorner = xFRCCorner.x;
              let xRCorner = xFRCCorner.y;
              let xCCorner = xFRCCorner.z;
              let xShapeY = ${s?Z("uniforms.x_shape",1,k.rank):Z("uniforms.x_shape",2,k.rank)};
              let xShapeZ = ${s?Z("uniforms.x_shape",2,k.rank):Z("uniforms.x_shape",3,k.rank)};
              let xShapeW = ${s?Z("uniforms.x_shape",3,k.rank):Z("uniforms.x_shape",4,k.rank)};
              let xShapeU = ${s?Z("uniforms.x_shape",4,k.rank):Z("uniforms.x_shape",1,k.rank)};
              let inputDepthNearestVec4 = (xShapeU / 4) * 4;
              let inputDepthVec4Remainder = xShapeU % 4;

              var value = 0.0;
              for (var wF = 0u; wF < uniforms.filter_dims[0]; wF++) {
                let xF = xFCorner + wF * uniforms.dilations[0];
                if (xF < 0 || xF >= xShapeY) {
                  continue;
                }

                for (var wR = 0u; wR < uniforms.filter_dims[1]; wR++) {
                  let xR = xRCorner + wR * uniforms.dilations[1];
                  if (xR < 0 || xR >= xShapeZ) {
                    continue;
                  }

                  for (var wC = 0u; wC < uniforms.filter_dims[2]; wC++) {
                    let xC = xCCorner + wC * uniforms.dilations[2];
                    if (xC < 0 || xC >= xShapeW) {
                      continue;
                    }

                    for (var d1 = 0u; d1 < inputDepthNearestVec4; d1 += 4) {
                      ${s?`let xValues = vec4<f32>(
                               getX(batch, xF, xR, xC, d1),
                               getX(batch, xF, xR, xC, d1 + 1),
                               getX(batch, xF, xR, xC, d1 + 2),
                               getX(batch, xF, xR, xC, d1 + 3));
                            `:`let xValues = vec4<f32>(
                               getX(batch, d1, xF, xR, xC),
                               getX(batch, d1 + 1, xF, xR, xC),
                               getX(batch, d1 + 2, xF, xR, xC),
                               getX(batch, d1 + 3, xF, xR, xC));
                            `}
                            let wValues = vec4<f32>(
                              getW(d2, d1, wF, wR, wC),
                              getW(d2, d1 + 1, wF, wR, wC),
                              getW(d2, d1 + 2, wF, wR, wC),
                              getW(d2, d1 + 3, wF, wR, wC));
                      value += dot(xValues, wValues);
                    }
                    if (inputDepthVec4Remainder == 1) {
                        ${s?`value += getX(batch, xF, xR, xC, inputDepthNearestVec4)
                          * getW(d2, inputDepthNearestVec4, wF, wR, wC);`:`value += getX(batch, inputDepthNearestVec4, xF, xR, xC)
                          * getW(d2, inputDepthNearestVec4, wF, wR, wC);`}
                    } else if (inputDepthVec4Remainder == 2) {
                      ${s?`let xValues = vec2<f32>(
                        getX(batch, xF, xR, xC, inputDepthNearestVec4),
                        getX(batch, xF, xR, xC, inputDepthNearestVec4 + 1));
                      `:`let xValues = vec2<f32>(
                        getX(batch, inputDepthNearestVec4, xF, xR, xC),
                        getX(batch, inputDepthNearestVec4 + 1, xF, xR, xC));
                    `}
                    let wValues = vec2<f32>(
                      getW(d2, inputDepthNearestVec4, wF, wR, wC),
                      getW(d2, inputDepthNearestVec4 + 1, wF, wR, wC));
                      value += dot(xValues, wValues);
                    } else if (inputDepthVec4Remainder == 3) {
                      ${s?`let xValues = vec3<f32>(
                        getX(batch, xF, xR, xC, inputDepthNearestVec4),
                        getX(batch, xF, xR, xC, inputDepthNearestVec4 + 1),
                        getX(batch, xF, xR, xC, inputDepthNearestVec4 + 2));
                      `:`let xValues = vec3<f32>(
                        getX(batch, inputDepthNearestVec4, xF, xR, xC),
                        getX(batch, inputDepthNearestVec4 + 1, xF, xR, xC),
                        getX(batch, inputDepthNearestVec4 + 2, xF, xR, xC));
                    `}
                    let wValues = vec3<f32>(
                      getW(d2, inputDepthNearestVec4, wF, wR, wC),
                      getW(d2, inputDepthNearestVec4 + 1, wF, wR, wC),
                      getW(d2, inputDepthNearestVec4 + 2, wF, wR, wC));
                      value += dot(xValues, wValues);
                    }
                  }
                }
              }
              ${_?"value = value + getBiasByOutputCoords(coords)":""};
              ${U}
              result[global_idx] = f32(value);
          }`};return{name:"Conv3DNaive",shaderCache:{hint:`${t.cacheKey};${s};${p};${_}`,inputDependencies:g},getRunData:()=>({outputs:[{dims:r,dataType:e[0].dataType}],dispatchGroup:{x:d[0],y:d[1],z:d[2]},programUniforms:f}),getShaderSource:b}}}),n3,a3,$4=L(()=>{se(),de(),ce(),$i(),n3=(e,t,r,i)=>{let a=e.length>2,n=a?"value += b[output_channel];":"",s=e[0].dims,o=e[1].dims,l=t.format==="NHWC",d=l?r[3]:r[1],p=d/t.group,h=l&&p>=4?Ne(d):1,f=O.size(r)/h,g=[{type:12,data:f},{type:12,data:t.dilations},{type:12,data:[t.strides[0],t.strides[1]]},{type:12,data:[t.pads[0],t.pads[1]]},{type:12,data:p}];mi(t,g),g.push(...J(s,[o[0],o[1],o[2],o[3]/h]));let _=a?["rank","rank","rank"]:["rank","rank"];g.push(...J([r[0],r[1],r[2],r[3]/h]));let b=x=>{let $=K("output",e[0].dataType,r.length,h),w=Je($.type.tensor),S=fi(t,$.type.value,w),k=M("x",e[0].dataType,s.length),E=M("w",e[1].dataType,o.length,h),I=[k,E];a&&I.push(M("b",e[2].dataType,e[2].dims,h));let A=[{name:"output_size",type:"u32"},{name:"dilations",type:"u32",length:t.dilations.length},{name:"strides",type:"u32",length:2},{name:"pads",type:"u32",length:2},{name:"output_channels_per_group",type:"u32"}];gi(t,A);let C=l?`
      for (var wHeight: u32 = 0u; wHeight < uniforms.w_shape[0]; wHeight++) {
        let xHeight = xRCCorner.x + wHeight * uniforms.dilations[0];

        if (xHeight < 0u || xHeight >= uniforms.x_shape[1]) {
          continue;
        }

        for (var wWidth: u32 = 0u; wWidth < uniforms.w_shape[1]; wWidth++) {
          let xWidth = xRCCorner.y + wWidth * uniforms.dilations[1];
          if (xWidth < 0u || xWidth >= uniforms.x_shape[2]) {
            continue;
          }

          for (var wInChannel: u32 = 0u; wInChannel < uniforms.w_shape[2]; wInChannel++) {
            let input_channel = in_channel_offset + wInChannel;
            let xVal = ${k.get("batch","xHeight","xWidth","input_channel")};
            let wVal = ${E.get("wHeight","wWidth","wInChannel","output_channel")};
            value += xVal * wVal;
          }
        }
      }
      `:`
      for (var wInChannel: u32 = 0u; wInChannel < uniforms.w_shape[1]; wInChannel++) {
        let input_channel = in_channel_offset + wInChannel;
        for (var wHeight: u32 = 0u; wHeight < uniforms.w_shape[2]; wHeight++) {
          let xHeight = xRCCorner.x + wHeight * uniforms.dilations[0];

          if (xHeight < 0u || xHeight >= uniforms.x_shape[2]) {
            continue;
          }

          for (var wWidth: u32 = 0u; wWidth < uniforms.w_shape[3]; wWidth++) {
            let xWidth = xRCCorner.y + wWidth * uniforms.dilations[1];
            if (xWidth < 0u || xWidth >= uniforms.x_shape[3]) {
              continue;
            }

            let xVal = ${k.get("batch","input_channel","xHeight","xWidth")};
            let wVal = ${E.get("output_channel","wInChannel","wHeight","wWidth")};
            value += xVal * wVal;
          }
        }
      }
      `;return`
  ${x.registerUniforms(A).declareVariables(...I,$)}

  ${x.mainStart()}
    ${x.guardAgainstOutOfBoundsWorkgroupSizes("uniforms.output_size")}

    let outputIndices = ${$.offsetToIndices("global_idx")};
    let batch: u32 = outputIndices[0];
    let output_channel: u32 = outputIndices[${l?3:1}];
    let xRCCorner: vec2<u32> = vec2<u32>(outputIndices[${l?1:2}], outputIndices[${l?2:3}]) * uniforms.strides - uniforms.pads;
    let group_id: u32 = output_channel * ${h} / uniforms.output_channels_per_group;
    var in_channel_offset = group_id * uniforms.w_shape[${l?2:1}];

    var value: ${$.type.value} = ${$.type.value}(0);
    ${C}
    ${n}
    ${S}
    ${$.setByOffset("global_idx","value")}
  }`};return{name:"GroupedConv",shaderCache:{hint:`${t.cacheKey}_${h}`,inputDependencies:_},getRunData:()=>({outputs:[{dims:i?i(r):r,dataType:e[0].dataType}],dispatchGroup:{x:Math.ceil(f/64)},programUniforms:g}),getShaderSource:b}},a3=(e,t,r,i)=>{let a=e.length>2,n=Ne(r[3]),s=Ne(r[2]),o=O.size(r)/n/s,l=[e[0].dims[0],e[0].dims[1],e[0].dims[2],e[0].dims[3]/n],d=[e[1].dims[0],e[1].dims[1],e[1].dims[2],e[1].dims[3]/n],p=[r[0],r[1],r[2],r[3]/n],h=[{type:12,data:o},{type:6,data:[t.strides[0],t.strides[1]]},{type:6,data:[t.pads[0],t.pads[1]]}];mi(t,h),h.push(...J(l,d,p));let f=(s-1)*t.strides[1]+d[1],g=_=>{let b=K("output",e[0].dataType,p.length,n),x=Je(b.type.tensor),$=fi(t,b.type.value,x),w=M("x",e[0].dataType,l.length,n),S=M("w",e[1].dataType,d.length,n),k=[w,S];a&&k.push(M("b",e[2].dataType,e[2].dims,n));let E=a?"value += b[output_channel];":"",I=[{name:"output_size",type:"u32"},{name:"strides",type:"i32",length:2},{name:"pads",type:"i32",length:2}];return gi(t,I),`
  ${_.registerUniforms(I).declareVariables(...k,b)}
  ${_.mainStart()}
    ${_.guardAgainstOutOfBoundsWorkgroupSizes("uniforms.output_size")}
    let width0 = uniforms.output_shape[3];
    let output_channel = global_idx % width0;
    var index1 = global_idx / width0;
    let width1 = uniforms.output_shape[2] / ${s}u;
    let col = (index1 % width1) * ${s}u;
    index1 = index1 / width1;
    let row = index1 % uniforms.output_shape[1];
    let batch = index1 / uniforms.output_shape[1];

    let x_corner = vec2<i32>(i32(row), i32(col)) * uniforms.strides - uniforms.pads;

    var x_vals: array<${w.type.value}, ${f}>;
    var values: array<${b.type.value}, ${s}>;
    let input_channel = output_channel;
    // Use constant instead of uniform can give better performance for w's height/width.
    for (var w_height: u32 = 0u; w_height < ${d[0]}; w_height++) {
      let x_height = x_corner.x + i32(w_height);
      if (x_height >= 0 && u32(x_height) < uniforms.x_shape[1]) {
        for (var i = 0; i < ${f}; i++) {
          let x_width = x_corner.y + i;
          if (x_width >= 0 && u32(x_width) < uniforms.x_shape[2]) {
            x_vals[i] = ${w.get("batch","u32(x_height)","u32(x_width)","input_channel")};
          } else {
            x_vals[i] = ${w.type.value}(0);
          }
        }
        for (var w_width: u32 = 0u; w_width < ${d[1]}; w_width++) {
          let w_val = ${S.get("w_height","w_width","0","output_channel")};
          for (var i = 0u; i < ${s}u; i++) {
            values[i] = fma(x_vals[i * u32(uniforms.strides[1]) + w_width], w_val, values[i]);
          }
        }
      }
    }

    for (var i = 0u; i < ${s}u; i++) {
      var value = values[i];
      ${E}
      ${$}
      ${b.set("batch","row","col + i","output_channel","value")};
    }
  }`};return{name:"GroupedConv-Vectorize",shaderCache:{hint:`${t.cacheKey};${n};${s};${f};${d[0]};${d[1]}`,inputDependencies:a?["rank","rank","type"]:["rank","rank"]},getRunData:()=>({outputs:[{dims:i?i(r):r,dataType:e[0].dataType}],dispatchGroup:{x:Math.ceil(o/64)},programUniforms:h}),getShaderSource:g}}}),Vh,ga,Wh,_a,yu,mo,Gh,qh,bu,v4=L(()=>{de(),b4(),w4(),Ll(),$4(),$i(),Dl(),Hr(),Vh=(e,t,r,i,a,n)=>{let s=e[0],o=e.slice(n?1:2,n?3:4),l=o.length,d=t[0],p=t.slice(2).map((f,g)=>f+(f-1)*(r[g]-1)),h=o.map((f,g)=>f+i[g]+i[g+l]).map((f,g)=>Math.floor((f-p[g]+a[g])/a[g]));return h.splice(0,0,s),h.splice(n?3:1,0,d),h},ga=[2,3,1,0],Wh=(e,t)=>{if(!e||e.length!==2&&e.length!==3)throw new Error("Conv requires 2 or 3 inputs");if(e[0].dims.length>5)throw new Error("greater than 5D is not supported");if(e[0].dims.length!==e[1].dims.length)throw new Error("filter does not have same dimension as input");let r=e[0].dims[t.format==="NHWC"?e[0].dims.length-1:1],i=e[1].dims[1]*t.group;if(r!==i)throw new Error("FILTER_IN_CHANNEL should be equal to DATA_CHANNEL");if(e.length===3&&(e[2].dims.length!==1||e[1].dims[0]!==e[2].dims[0]))throw new Error("invalid bias");let a=e[0].dims.length-2;if(t.dilations.length!==a)throw new Error(`dilations should be ${a}D`);if(t.strides.length!==a)throw new Error(`strides should be ${a}D`);if(t.pads.length!==a*2)throw new Error(`pads should be ${a*2}D`);if(t.kernelShape.length!==0&&t.kernelShape.length!==e[1].dims.length-2)throw new Error("invalid kernel shape")},_a=(e,t)=>{let r=e.kernelShape.slice();r.length<t[1].dims.length-2&&r.push(...Array(t[1].dims.length-2-r.length).fill(0));for(let n=2;n<t[1].dims.length;++n)r[n-2]===0&&(r[n-2]=t[1].dims[n]);let i=e.pads.slice();Na.adjustPadsBasedOnAutoPad(t[0].dims,e.strides,e.dilations,r,i,e.format==="NHWC",e.autoPad);let a=Object.assign({},e);return Object.assign(a,{kernelShape:r,pads:i}),a},yu=e=>{let t=Ml(e),r=e.format,i=["NOTSET","VALID","SAME_UPPER","SAME_LOWER"][e.auto_pad],a=e.dilations,n=e.group,s=e.kernel_shape,o=e.pads,l=e.strides,d=e.w_is_const();return{autoPad:i,format:r,dilations:a,group:n,kernelShape:s,pads:o,strides:l,wIsConst:d,...t,cacheKey:`${e.format};${t.activation};`}},mo=(e,t,r,i)=>{let a=r.format==="NHWC",n=Vh(t[0].dims,t[1].dims,r.dilations,r.pads,r.strides,a);if(r.group!==1){let I=[t[0]];if(a){let A=e.kernelCustomData.wT??e.compute(Tt(t[1],ga),{inputs:[1],outputs:[r.wIsConst?-2:-1]})[0];r.wIsConst&&!e.kernelCustomData.wT&&(e.kernelCustomData.wT=A),I.push(A)}else I.push(t[1]);t.length===3&&I.push(t[2]),!e.adapterInfo.isArchitecture("ampere")&&a&&t[1].dims[0]===r.group&&t[1].dims[1]===1&&r.dilations[0]===1&&r.dilations[1]===1?e.compute(a3(I,r,n,i),{inputs:I}):e.compute(n3(I,r,n,i),{inputs:I});return}let s=t.length===3,o=t[0].dims[a?1:2],l=t[0].dims[a?2:3],d=t[0].dims[a?3:1],p=t[1].dims[2],h=t[1].dims[3],f=n[a?1:2],g=n[a?2:3],_=n[a?3:1],b=a&&p===o&&h===l&&r.pads[0]===0&&r.pads[1]===0;if(b||p===1&&h===1&&r.dilations[0]===1&&r.dilations[1]===1&&r.strides[0]===1&&r.strides[1]===1&&r.pads[0]===0&&r.pads[1]===0){let I=n[0],A,C,z,U=[];if(a){let H=e.kernelCustomData.wT??e.compute(Tt(t[1],ga),{inputs:[1],outputs:[r.wIsConst?-2:-1]})[0];if(r.wIsConst&&!e.kernelCustomData.wT&&(e.kernelCustomData.wT=H),b){let pe=o*l*d;A=t[0].reshape([1,I,pe]),C=H.reshape([1,pe,_]),z=[1,I,_]}else A=t[0].reshape([I,o*l,d]),C=H.reshape([1,d,_]),z=[I,f*g,_];U.push(A),U.push(C)}else A=t[0].reshape([I,d,o*l]),C=t[1].reshape([1,_,d]),z=[I,_,f*g],U.push(C),U.push(A);s&&U.push(t[2]);let X=z[2],q=U[0].dims[U[0].dims.length-1];X<8&&q<8?e.compute(Pl(U,r,n,z,a,i),{inputs:U}):e.compute(Da(U,r,n,z,a,i),{inputs:U});return}let x=!0,$=e.kernelCustomData.wT??e.compute(Tt(t[1],ga),{inputs:[1],outputs:[r.wIsConst?-2:-1]})[0];r.wIsConst&&!e.kernelCustomData.wT&&(e.kernelCustomData.wT=$);let w=[t[0],$];s&&w.push(t[2]);let S=a?f*g:_,k=a?_:f*g,E=p*h*d;e.compute(t3(w,r,n,S,k,E,s,x,i),{inputs:w})},Gh=(e,t)=>{let r=t.format==="NHWC",i=[e.inputs[0].reshape(r?[e.inputs[0].dims[0],1,e.inputs[0].dims[1],e.inputs[0].dims[2]]:[e.inputs[0].dims[0],e.inputs[0].dims[1],1,e.inputs[0].dims[2]]),e.inputs[1].reshape([e.inputs[1].dims[0],e.inputs[1].dims[1],1,e.inputs[1].dims[2]])];e.inputs.length===3&&i.push(e.inputs[2]);let a=[0,t.pads[0],0,t.pads[1]],n=[1].concat(t.strides),s=[1].concat(t.dilations),o=[1].concat(t.kernelShape),l=_a({...t,pads:a,strides:n,dilations:s,kernelShape:o},i);mo(e,i,l,d=>r?[d[0],d[2],d[3]]:[d[0],d[1],d[3]])},qh=(e,t,r)=>{let i=r.format==="NHWC"?"channelsLast":"channelsFirst",a=_a(r,t),n=r.autoPad==="NOTSET"?r.pads:r.autoPad,s=r3(t[0].dims,t[1].dims,r.strides,r.dilations,n,!1,i);e.compute(i3(t,a,s.outShape,[s.filterDepth,s.filterHeight,s.filterWidth],[s.padInfo.front,s.padInfo.top,s.padInfo.left],i))},bu=(e,t)=>{if(Wh(e.inputs,t),e.inputs[0].dims.length===3)Gh(e,t);else if(e.inputs[0].dims.length===5)qh(e,e.inputs,t);else{let r=_a(t,e.inputs);mo(e,e.inputs,r)}}}),s3,x4=L(()=>{se(),Tr(),de(),ce(),s3=(e,t,r)=>{let i=e.length>2,a=t.outputShape,n=t.format==="NHWC",s=t.group,o=e[1].dims,l=o[2]/s,d=o[3],p=n?Ne(l):1,h=n&&d===1&&l>=4,f=h?Math.floor(l/4)*4:Math.floor(l/p)*p,g=l-f,_=n?Ne(d):1,b=n?d===1?p:_:1,x=O.size(a)/_,$=[Math.ceil(x/64),1,1];me("verbose",()=>`[conv2d_backprop_webgpu] dispatch = ${$}`);let w=["rank","rank"],S=[t.strides[0],t.strides[1]],k=[t.kernelShape[n?1:2],t.kernelShape[n?2:3]],E=[t.dilations[0],t.dilations[1]],I=[k[0]+(t.dilations[0]<=1?0:(t.kernelShape[n?1:2]-1)*(t.dilations[0]-1)),k[1]+(t.dilations[1]<=1?0:(t.kernelShape[n?2:3]-1)*(t.dilations[1]-1))],A=[I[0]-1-Math.floor((t.pads[0]+t.pads[2])/2),I[1]-1-Math.floor((t.pads[1]+t.pads[3])/2)],C=[{type:12,data:x},{type:12,data:S},{type:12,data:k},{type:12,data:E},{type:12,data:I},{type:6,data:A},{type:12,data:f},{type:12,data:l},{type:12,data:d},...J(e[0].dims,e[1].dims)];i&&(C.push(...J(e[2].dims)),w.push("rank")),C.push(...J(a));let z=U=>{let X=[{name:"output_size",type:"u32"},{name:"strides",type:"u32",length:S.length},{name:"filter_dims",type:"u32",length:k.length},{name:"dilations",type:"u32",length:k.length},{name:"effective_filter_dims",type:"u32",length:I.length},{name:"pads",type:"i32",length:A.length},{name:"input_channels_per_group_int",type:"u32"},{name:"input_channels_per_group",type:"u32"},{name:"output_channels_per_group",type:"u32"}],q=Je(e[0].dataType),H=n?1:2,pe=n?2:3,ue=n?3:1,G=M("W",e[1].dataType,e[1].dims.length,b),le=M("Dy",e[0].dataType,e[0].dims.length,p),j=[le,G];i&&j.push(M("bias",e[2].dataType,[a[ue]].length,_));let F=K("result",e[0].dataType,a.length,_),fe=()=>{let V="";if(h)p===4?V+=`
        let xValue = ${le.getByOffset("x_offset")};
        let wValue = ${G.getByOffset("w_offset")};
        dotProd = dotProd + dot(xValue, wValue);
        x_offset += 1u;
        w_offset += 1u;`:p===2?V+=`
          dotProd = dotProd + dot(vec4<${q}>(${le.getByOffset("x_offset")}, ${le.getByOffset("x_offset + 1u")}), vec4<${q}>(${G.getByOffset("w_offset")}, ${G.getByOffset("w_offset + 1u")}));
          x_offset += 2u;
          w_offset += 2u;`:p===1&&(V+=`
          dotProd = dotProd + dot(vec4<${q}>(${le.getByOffset("x_offset")}, ${le.getByOffset("x_offset + 1u")}, ${le.getByOffset("x_offset + 2u")}, ${le.getByOffset("x_offset + 3u")}), vec4<${q}>(${G.getByOffset("w_offset")}, ${G.getByOffset("w_offset + 1u")}, ${G.getByOffset("w_offset + 2u")}, ${G.getByOffset("w_offset + 3u")}));
          x_offset += 4u;
          w_offset += 4u;`);else if(V+=`
                  let xValue = ${n?le.getByOffset(`${le.indicesToOffset(`${le.type.indices}(batch, idyR, idyC, inputChannel)`)} / ${p}`):le.get("batch","inputChannel","idyR","idyC")};
        `,p===1)V+=`
          let w_offset = ${G.indicesToOffset(`${G.type.indices}(u32(wRPerm), u32(wCPerm), inputChannel, wOutChannel)`)};
          let wValue = ${G.getByOffset(`w_offset / ${b}`)};
          dotProd = dotProd + xValue * wValue;`;else for(let ne=0;ne<p;ne++)V+=`
            let wValue${ne} = ${G.getByOffset(`${G.indicesToOffset(`${G.type.indices}(u32(wRPerm), u32(wCPerm), inputChannel + ${ne}, wOutChannel)`)} / ${b}`)};
            dotProd = dotProd + xValue[${ne}] * wValue${ne};`;return V},R=()=>{if(g===0)return"";if(!h)throw new Error(`packInputAs4 ${h} is not true.`);let V="";if(p===1){V+="dotProd = dotProd";for(let ne=0;ne<g;ne++)V+=`
            + ${le.getByOffset(`x_offset + ${ne}`)} * ${G.getByOffset(`w_offset + ${ne}`)}`;V+=";"}else if(p===2){if(g!==2)throw new Error(`Invalid inputChannelsRemainder ${g}.`);V+=`
          let xValue = ${le.getByOffset("x_offset")};
          let wValue = ${G.getByOffset("w_offset")};
          dotProd = dotProd + dot(xValue, wValue);`}return V},D=`
            let outputIndices = ${F.offsetToIndices(`global_idx * ${_}`)};
            let batch = ${F.indicesGet("outputIndices",0)};
            let d1 = ${F.indicesGet("outputIndices",ue)};
            let r = ${F.indicesGet("outputIndices",H)};
            let c = ${F.indicesGet("outputIndices",pe)};
            let dyCorner = vec2<i32>(i32(r), i32(c)) - uniforms.pads;
            let dyRCorner = dyCorner.x;
            let dyCCorner = dyCorner.y;
            let groupId = d1 / uniforms.output_channels_per_group;
            let wOutChannel = d1 - groupId * uniforms.output_channels_per_group;
            // Convolve dy(?, ?, d2) with w(:, :, d1, d2) to compute dx(xR, xC, d1).
            // ? = to be determined. : = across all values in that axis.
            var dotProd = ${F.type.value}(0.0);
            var wR: u32 = 0;
            if (uniforms.dilations.x == 1) {
              // Minimum wR >= 0 that satisfies (dyRCorner + wR) % (uniforms.strides.x) == 0
              wR = u32(((dyRCorner + i32(uniforms.strides.x) - 1) / i32(uniforms.strides.x)) * i32(uniforms.strides.x) - dyRCorner);
            }
            for (; wR < uniforms.effective_filter_dims.x; wR = wR + 1) {
              if (wR % uniforms.dilations.x != 0) {
                continue;
              }
              let dyR = (${q}(dyRCorner) + ${q}(wR)) / ${q}(uniforms.strides[0]);
              let wRPerm = uniforms.filter_dims.x - 1 - wR / uniforms.dilations.x;
              if (dyR < 0.0 || dyR >= ${q}(uniforms.Dy_shape[${H}]) || fract(dyR) > 0.0 ||
                  wRPerm < 0) {
                continue;
              }
              let idyR: u32 = u32(dyR);
              var wC: u32 = 0;
              if (uniforms.dilations.y == 1) {
                // Minimum wC >= 0 that satisfies (dyCCorner + wC) % (uniforms.strides.y) == 0
                wC = u32(((dyCCorner + i32(uniforms.strides.y) - 1) / i32(uniforms.strides.y)) * i32(uniforms.strides.y) - dyCCorner);
              }
              for (; wC < uniforms.effective_filter_dims.y; wC = wC + 1) {
                if (wC % uniforms.dilations.y != 0) {
                  continue;
                }
                let dyC = (${q}(dyCCorner) + ${q}(wC)) / ${q}(uniforms.strides.y);
                let wCPerm = uniforms.filter_dims.y - 1 - wC / uniforms.dilations.y;
                if (dyC < 0.0 || dyC >= ${q}(uniforms.Dy_shape[${pe}]) ||
                    fract(dyC) > 0.0 || wCPerm < 0) {
                  continue;
                }
                let idyC: u32 = u32(dyC);
                var inputChannel = groupId * uniforms.input_channels_per_group;
                ${h?`
                var x_offset = ${le.indicesToOffset(`${le.type.indices}(batch, idyR, idyC, inputChannel)`)} / ${p};
                var w_offset = ${G.indicesToOffset(`${G.type.indices}(wRPerm, wCPerm, inputChannel, wOutChannel)`)} / ${b};
                  `:""}
                for (var d2: u32 = 0; d2 < uniforms.input_channels_per_group_int; d2 = d2 + ${h?4:p}) {
                  ${fe()}
                  inputChannel = inputChannel + ${h?4:p};
                }
                ${R()}
                wC = wC + uniforms.strides.y - 1;
              }
              wR = wR + uniforms.strides[0] - 1;
            }
            let value = dotProd${i?` + bias[d1 / ${_}]`:""};
            ${F.setByOffset("global_idx","value")};
          `;return`
    ${U.registerUniforms(X).declareVariables(...j,F)}
      ${U.mainStart()}
      ${U.guardAgainstOutOfBoundsWorkgroupSizes("uniforms.output_size")};
    ${D}}`};return{name:"ConvTranspose2D",shaderCache:{hint:`${t.cacheKey};${p}${b}${_}${h}${g}`,inputDependencies:w},getRunData:()=>({dispatchGroup:{x:$[0],y:$[1],z:$[2]},outputs:[{dims:r?r(a):a,dataType:e[0].dataType}],programUniforms:C}),getShaderSource:z}}}),Hh,jh,Kh,go,o3,Xh,_o,Zh,u3,k4=L(()=>{x4(),$i(),Hr(),Hh=(e,t,r,i,a,n)=>(e-1)*t+r+(i-1)*a+1-n,jh=(e,t,r,i,a)=>{let n=Math.floor(e/2);t==="SAME_UPPER"?(r[i]=n,r[a]=e-n):t==="SAME_LOWER"&&(r[i]=e-n,r[a]=n)},Kh=(e,t,r,i,a,n,s,o,l,d)=>{let p=e.length-2,h=d.length===0;l.length<p&&l.push(...Array(p-l.length).fill(0));let f=e[0],g=t[o?3:1]*a;for(let _=0,b=e.length-p-(o?1:0);_<p;++_,++b){let x=e[b],$=h?x*s[_]:d[_],w=Hh(x,s[_],n[_],t[b],r[_],$);jh(w,i,n,_,_+p),h&&d.push(s[_]*(x-1)+l[_]+(t[b]-1)*r[_]+1-n[_]-n[_+p])}d.splice(0,0,f),d.splice(o?3:1,0,g)},go=(e,t)=>{let r=e.kernelShape.slice();if(e.kernelShape.length===0||e.kernelShape.reduce((h,f)=>h*f,1)===0){r.length=0;for(let h=2;h<t[1].dims.length;++h)r.push(t[1].dims[h])}let i=e.format==="NHWC";r.splice(0,0,t[1].dims[0]),r.splice(i?3:1,0,t[1].dims[1]);let a=e.pads.slice(),n=e.outputShape.slice(),s=e.outputPadding.slice(),o=t[0].dims,l=e.dilations.slice();if(l.reduce((h,f)=>h+f,0)===0){let h=t[0].dims.length-2;l=new Array(h).fill(1)}let d=e.strides.slice();if(d.reduce((h,f)=>h+f,0)===0){let h=t[0].dims.length-2;d=new Array(h).fill(1)}Kh(o,r,l,e.autoPad,e.group,a,d,i,s,n);let p=Object.assign({},e);return Object.assign(p,{kernelShape:r,pads:a,outputPadding:s,outputShape:n,dilations:l,strides:d}),p},o3=e=>{let t=Ml(e),r=e.format,i=["NOTSET","VALID","SAME_UPPER","SAME_LOWER"][typeof e.autoPad>"u"?0:e.autoPad],a=e.dilations,n=e.group,s=e.kernelShape,o=e.pads,l=e.strides,d=e.wIsConst(),p=e.outputPadding,h=e.outputShape;return{autoPad:i,format:r,dilations:a,group:n,kernelShape:s,outputPadding:p,outputShape:h,pads:o,strides:l,wIsConst:d,...t,cacheKey:`${e.format};${t.activation};`}},Xh=(e,t)=>{if(!e||e.length!==2&&e.length!==3)throw new Error("Conv requires 2 or 3 inputs");if(e[0].dims.length!==4&&e[0].dims.length!==3)throw new Error("currently only support 2-dimensional conv");if(e[0].dims.length!==e[1].dims.length)throw new Error("filter does not have same dimension as input");let r=e[0].dims[t.format==="NHWC"?e[0].dims.length-1:1],i=e[1].dims[0];if(r!==i)throw new Error("FILTER_IN_CHANNEL should be equal to DATA_CHANNEL");let a=e[1].dims[1]*t.group;if(e.length===3&&(e[2].dims.length!==1||e[2].dims[0]!==a))throw new Error("invalid bias");let n=e[0].dims.length-2;if(t.dilations.reduce((s,o)=>s+o,0)>0&&t.dilations.length!==n)throw new Error(`dilations should be ${n}D`);if(t.strides.reduce((s,o)=>s+o,0)>0&&t.strides.length!==n)throw new Error(`strides should be ${n}D`);if(t.pads.reduce((s,o)=>s+o,0)>0&&t.pads.length!==n*2)throw new Error(`pads should be ${n*2}D`);if(t.outputPadding.length!==n&&t.outputPadding.length!==0)throw new Error(`output_padding should be ${n}D`);if(t.kernelShape.reduce((s,o)=>s+o,0)>0&&t.kernelShape.length!==0&&t.kernelShape.length!==e[1].dims.length-2)throw new Error("invalid kernel shape");if(t.outputShape.length!==0&&t.outputShape.length!==e[0].dims.length-2)throw new Error("invalid output shape")},_o=(e,t,r,i)=>{let a=e.kernelCustomData.wT??e.compute(Tt(t[1],[2,3,0,1]),{inputs:[1],outputs:[r.wIsConst?-2:-1]})[0];r.wIsConst&&!e.kernelCustomData.wT&&(e.kernelCustomData.wT=a);let n=[t[0],a];t.length===3&&n.push(t[2]),e.compute(s3(n,r,i),{inputs:n})},Zh=(e,t)=>{let r=t.format==="NHWC",i=[e.inputs[0].reshape(r?[e.inputs[0].dims[0],1,e.inputs[0].dims[1],e.inputs[0].dims[2]]:[e.inputs[0].dims[0],e.inputs[0].dims[1],1,e.inputs[0].dims[2]]),e.inputs[1].reshape([e.inputs[1].dims[0],e.inputs[1].dims[1],1,e.inputs[1].dims[2]])];e.inputs.length===3&&i.push(e.inputs[2]);let a=t.kernelShape;(a.length===0||a[0]===0)&&(a=[e.inputs[1].dims[2]]);let n=t.dilations;(n.length===0||n[0]===0)&&(n=[1]);let s=t.strides;(s.length===0||s[0]===0)&&(s=[1]);let o=t.pads;o.length===0&&(o=[0,0]),o=[0,o[0],0,o[1]],s=[1].concat(s),n=[1].concat(n),a=[1].concat(a);let l=t.outputPadding;l=[0].concat(l);let d=go({...t,pads:o,strides:s,dilations:n,kernelShape:a,outputPadding:l},i);_o(e,i,d,p=>r?[p[0],p[2],p[3]]:[p[0],p[1],p[3]])},u3=(e,t)=>{if(Xh(e.inputs,t),e.inputs[0].dims.length===3)Zh(e,t);else{let r=go(t,e.inputs);_o(e,e.inputs,r)}}}),Yh,l3,d3,S4=L(()=>{se(),de(),Ve(),ce(),Yh=(e,t,r,i)=>{let a=O.size(t),n=t.length,s=M("input",e,n),o=K("output",e,n),l=r.dataType===6?r.getInt32Array()[0]:Number(r.getBigInt64Array()[0]),d=O.normalizeAxis(l,n),p=h=>{let f=` i32(${s.indicesGet("inputIndices","uniforms.axis")}) `,g=Z("uniforms.input_shape","uniforms.axis",n),_=i.reverse?f+(i.exclusive?" + 1":""):"0",b=i.reverse?g:f+(i.exclusive?"":" + 1");return`
                ${h.registerUniform("outputSize","u32").registerUniform("axis","u32").declareVariables(s,o)}
                ${h.mainStart()}
                  ${h.guardAgainstOutOfBoundsWorkgroupSizes("uniforms.outputSize")}
                  var inputIndices = ${o.offsetToIndices("global_idx")};
                  var sum = ${o.type.value}(0);
                  let first : i32 = ${_};
                  let last : i32 = ${b};
                  for (var i : i32 = first; i < last; i++) {
                    ${s.indicesSet("inputIndices","uniforms.axis","u32(i)")};
                    sum = sum + ${s.getByIndices("inputIndices")};
                  }
                  ${o.setByOffset("global_idx","sum")};
                }`};return{name:"CumSum",shaderCache:{hint:i.cacheKey,inputDependencies:["rank"]},getRunData:()=>({outputs:[{dims:t,dataType:e}],dispatchGroup:{x:Math.ceil(a/64)},programUniforms:[{type:12,data:a},{type:12,data:d},...J(t,t)]}),getShaderSource:p}},l3=(e,t)=>{let r=e.inputs[0].dims,i=e.inputs[0].dataType,a=e.inputs[1];e.compute(Yh(i,r,a,t),{inputs:[0]})},d3=e=>{let t=e.exclusive===1,r=e.reverse===1;return be({exclusive:t,reverse:r})}}),Qh,Jh,ef,c3,p3,E4=L(()=>{se(),de(),Ve(),ce(),Qh=e=>{if(!e||e.length!==1)throw new Error("DepthToSpace requires 1 input.");if(e[0].dims.length!==4)throw new Error("DepthToSpace requires 4D input.")},Jh=(e,t,r,i)=>{let a=[];a.push(`fn perm(i: ${i.type.indices}) -> ${r.type.indices} {
    var a: ${r.type.indices};`);for(let n=0;n<t;++n)a.push(r.indicesSet("a",e[n],`i[${n}]`));return a.push("return a;}"),a.join(`
`)},ef=(e,t)=>{let r,i,a,n,s,o,l=t.format==="NHWC",d=t.blocksize,p=t.mode==="DCR";l?([r,i,a,n]=e.dims,s=p?[r,i,a,d,d,n/d**2]:[r,i,a,n/d**2,d,d],o=p?[0,1,3,2,4,5]:[0,1,4,2,5,3]):([r,i,a,n]=[e.dims[0],e.dims[2],e.dims[3],e.dims[1]],s=p?[r,d,d,n/d**2,i,a]:[r,n/d**2,d,d,i,a],o=p?[0,3,4,1,5,2]:[0,1,4,2,5,3]);let h=e.reshape(s),f=h.dims.length,g=e.dataType,_=M("a",g,f),b=K("output",g,f),x=$=>`
  ${$.registerUniform("output_size","u32").declareVariables(_,b)}

  ${Jh(o,f,_,b)}

  ${$.mainStart()}
    ${$.guardAgainstOutOfBoundsWorkgroupSizes("uniforms.output_size")}

    let indices = ${b.offsetToIndices("global_idx")};
    let aIndices = perm(indices);

    ${b.setByOffset("global_idx",_.getByIndices("aIndices"))}
  }`;return{name:"DepthToSpace",shaderCache:{hint:`${e.dims};${t.blocksize};${t.mode}`,inputDependencies:["rank"]},getRunData:$=>{let w=l?[r,i*d,a*d,n/d**2]:[r,n/d**2,i*d,a*d],S=O.size(w),k=h.dims,E=O.sortBasedOnPerm(k,o);return{outputs:[{dims:w,dataType:$[0].dataType}],dispatchGroup:{x:Math.ceil(S/64)},programUniforms:[{type:12,data:S},...J(k,E)]}},getShaderSource:x}},c3=(e,t)=>{Qh(e.inputs),e.compute(ef(e.inputs[0],t))},p3=e=>be({blocksize:e.blocksize,mode:e.mode,format:e.format})}),ya,_n,yo,tf,rf,nf,af,bo,sf,h3,f3,T4=L(()=>{se(),de(),Ve(),ce(),ya="[a-zA-Z]|\\.\\.\\.",_n="("+ya+")+",yo="^"+_n+"$",tf="("+_n+",)*"+_n,rf="^"+tf+"$",nf=class{constructor(e=-1){this.symbolToIndices=new Map,this.inputIndex=e}addSymbol(e,t){let r=this.symbolToIndices.get(e);r===void 0?r=[t]:r.push(t),this.symbolToIndices.set(e,r)}},af=class{constructor(e,t){var a;this.equation=t,this.hasEllipsis=!1,this.symbolToInfo=new Map,this.lhs=new Array,this.outputDims=[];let[r,i]=t.includes("->")?t.split("->",2):[t,""];if(!r.match(RegExp(rf)))throw new Error("Invalid LHS term");if(r.split(",").forEach((n,s)=>{let o=e[s].dims.slice();if(!n.match(RegExp(yo)))throw new Error("Invalid LHS term");let l=this.processTerm(n,!0,o,s);this.lhs.push(l)}),i==="")i+=[...this.symbolToInfo.entries()].filter(([n,s])=>s.count===1||n==="...").map(([n])=>n).join("");else if(!i.match(RegExp(_n)))throw new Error("Invalid RHS");(a=i.match(RegExp(ya,"g")))==null||a.forEach(n=>{if(n==="...")this.outputDims=this.outputDims.concat(this.ellipsisDims);else{let s=this.symbolToInfo.get(n);if(s===void 0)throw new Error("Invalid RHS symbol");this.outputDims.push(s.dimValue)}}),this.rhs=this.processTerm(i,!1,this.outputDims)}addSymbol(e,t,r){let i=this.symbolToInfo.get(e);if(i!==void 0){if(i.dimValue!==t&&i.count!==1)throw new Error("Dimension mismatch");i.count++,i.inputIndices.push(r)}else i={count:1,dimValue:t,inputIndices:[r]};this.symbolToInfo.set(e,i)}processTerm(e,t,r,i=-1){let a=r.length,n=!1,s=[],o=0;if(!e.match(RegExp(yo))&&!t&&e!=="")throw new Error("Invalid LHS term");let l=e.match(RegExp(ya,"g")),d=new nf(i);return l==null||l.forEach((p,h)=>{if(p==="..."){if(n)throw new Error("Only one ellipsis is allowed per input term");n=!0;let f=a-l.length+1;if(f<0)throw new Error("Ellipsis out of bounds");if(s=r.slice(o,o+f),this.hasEllipsis){if(this.ellipsisDims.length!==s.length||this.ellipsisDims.toString()!==s.toString())throw new Error("Ellipsis dimensions mismatch")}else if(t)this.hasEllipsis=!0,this.ellipsisDims=s;else throw new Error("Ellipsis must be specified in the LHS");for(let g=0;g<s.length;g++){let _=String.fromCharCode(48+g);d.addSymbol(_,h+g),this.addSymbol(_,r[o++],i)}}else d.addSymbol(p,h+(this.hasEllipsis?this.ellipsisDims.length-1:0)),this.addSymbol(p,r[o++],i)}),d}},bo=e=>e+"_max",sf=(e,t,r,i)=>{let a=e.map(d=>d.length).map((d,p)=>M(`input${p}`,t,d)),n=O.size(i),s=K("output",t,i.length),o=[...r.symbolToInfo.keys()].filter(d=>!r.rhs.symbolToIndices.has(d)),l=d=>{let p=[],h="var prod = 1.0;",f="var sum = 0.0;",g="sum += prod;",_=[],b=[],x=[],$=[],w=r.symbolToInfo.size===r.rhs.symbolToIndices.size;r.symbolToInfo.forEach((k,E)=>{var I;if(r.rhs.symbolToIndices.has(E)){let A=(I=r.rhs.symbolToIndices.get(E))==null?void 0:I[0];A!==void 0&&r.lhs.forEach((C,z)=>{if(k.inputIndices.includes(z)){let U=C.symbolToIndices.get(E);if(U===void 0)throw new Error("Invalid symbol error");U.forEach(X=>{p.push(`${a[z].indicesSet(`input${z}Indices`,X,s.indicesGet("outputIndices",A))}`)})}})}else r.lhs.forEach((A,C)=>{if(k.inputIndices.includes(C)){let z=A.symbolToIndices.get(E);if(z===void 0)throw new Error("Invalid symbol error");z.forEach(U=>{_.push(`${a[C].indicesSet(`input${C}Indices`,U,`${E}`)}`)}),$.push(`prod *= ${a[C].getByIndices(`input${C}Indices`)};`)}}),b.push(`for(var ${E}: u32 = 0; ${E} < uniforms.${bo(E)}; ${E}++) {`),x.push("}")});let S=w?[...p,`let sum = ${a.map((k,E)=>k.getByIndices(`input${E}Indices`)).join(" * ")};`]:[...p,f,...b,..._,h,...$,g,...x];return`
            ${d.registerUniforms(o.map(k=>({name:`${bo(k)}`,type:"u32"}))).registerUniform("outputSize","u32").declareVariables(...a,s)}

            ${d.mainStart()}
            ${d.guardAgainstOutOfBoundsWorkgroupSizes("uniforms.outputSize")}
            var outputIndices = ${s.offsetToIndices("global_idx")};
            ${a.map((k,E)=>`var input${E}Indices: ${a[E].type.indices};`).join(`
`)}
            ${S.join(`
`)};
            ${s.setByOffset("global_idx","sum")};
          }`};return{name:"Einsum",shaderCache:{hint:r.equation,inputDependencies:e.map(()=>"rank")},getRunData:()=>{let d=o.filter(h=>r.symbolToInfo.has(h)).map(h=>{var f;return{type:12,data:((f=r.symbolToInfo.get(h))==null?void 0:f.dimValue)||0}});d.push({type:12,data:n});let p=e.map((h,f)=>[...J(h)]).reduce((h,f)=>h.concat(f),d);return p.push(...J(i)),{outputs:[{dims:i,dataType:t}],dispatchGroup:{x:Math.ceil(n/64)},programUniforms:p}},getShaderSource:l}},h3=(e,t)=>{let r=new af(e.inputs,t.equation),i=r.outputDims,a=e.inputs.map((n,s)=>n.dims);e.compute(sf(a,e.inputs[0].dataType,r,i))},f3=e=>{let t=e.equation.replace(/\s+/g,"");return be({equation:t})}}),of,wo,uf,lf,m3,I4=L(()=>{se(),de(),ce(),of=e=>{if(!e||e.length!==2)throw new Error("Expand requires 2 input.");let t=e[0].dims,r=Array.from(e[1].getBigInt64Array(),Number),i=r.length<t.length?0:r.length-t.length,a=t.length<r.length?0:t.length-r.length;for(;i<r.length&&a<t.length;++i,++a)if(r[i]!==t[a]&&r[i]!==1&&t[a]!==1)throw new Error("Expand requires shape to be broadcastable to input")},wo=(e,t)=>{let r=e.length-t.length,i=[];for(let a=0;a<r;++a)i.push(e[a]);for(let a=0;a<t.length;++a)i.push(t[a]===1?e[a+r]:t[a]);return i},uf=(e,t)=>e.length>t.length?wo(e,t):wo(t,e),lf=e=>{let t=e[0].dims,r=Array.from(e[1].getBigInt64Array(),Number),i=uf(t,r),a=e[0].dataType,n=a===9||O.size(t)===1,s=a===9||t.length>0&&t[t.length-1]%4===0?4:1,o=n||i.length>0&&i[i.length-1]%4===0?4:1,l=Math.ceil(O.size(i)/o),d=h=>{let f=M("input",a,t.length,s),g=K("output",a,i.length,o),_;if(a===9){let b=(x,$,w="")=>`
          let outputIndices${$} = ${g.offsetToIndices(`outputOffset + ${$}u`)};
          let offset${$} = ${f.broadcastedIndicesToOffset(`outputIndices${$}`,g)};
          let index${$} = offset${$} / 4u;
          let component${$} = offset${$} % 4u;
          ${x}[${$}] = ${w}(${f.getByOffset(`index${$}`)}[component${$}]);
        `;_=`
        let outputOffset = global_idx * ${o};
        var data = vec4<u32>(0);
        ${b("data",0,"u32")}
        ${b("data",1,"u32")}
        ${b("data",2,"u32")}
        ${b("data",3,"u32")}
        ${g.setByOffset("global_idx","data")}
      }`}else _=`
        let outputIndices = ${g.offsetToIndices(`global_idx * ${o}`)};
        let inputOffset = ${f.broadcastedIndicesToOffset("outputIndices",g)};
        let data = ${g.type.value}(${f.getByOffset(`inputOffset / ${s}`)});
        ${g.setByOffset("global_idx","data")}
      }`;return`
    ${h.registerUniform("vec_size","u32").declareVariables(f,g)}
    ${h.mainStart()}
    ${h.guardAgainstOutOfBoundsWorkgroupSizes("uniforms.vec_size")}
    ${_}`},p=[{type:12,data:l},...J(t,i)];return{name:"Expand",shaderCache:{hint:`${i.length};${s}${o}`,inputDependencies:["rank"]},getShaderSource:d,getRunData:()=>({outputs:[{dims:i,dataType:e[0].dataType}],dispatchGroup:{x:Math.ceil(l/64)},programUniforms:p})}},m3=e=>{of(e.inputs),e.compute(lf(e.inputs),{inputs:[0]})}}),df,g3,A4=L(()=>{se(),de(),ce(),Bl(),df=e=>{let t=e[0].dataType,r=O.size(e[0].dims),i=O.size(e[1].dims),a=i%4===0,n=s=>{let o=M("x",t,[1],4),l=M("bias",t,[1],4),d=K("y",t,[1],4),p=[{name:"output_vec_size",type:"u32"},{name:"bias_size",type:"u32"}],h=g=>`
      let bias${g}_offset: u32 = (global_idx * 4 + ${g}) % uniforms.bias_size;
      let bias${g} = ${l.getByOffset(`bias${g}_offset / 4`)}[bias${g}_offset % 4];`,f=a?`
      let bias = ${l.getByOffset("global_idx % (uniforms.bias_size / 4)")};`:`${h(0)}${h(1)}${h(2)}${h(3)}
      let bias = ${o.type.value}(bias0, bias1, bias2, bias3);`;return`${s.registerUniforms(p).declareVariables(o,l,d)}

    ${fu(st(t))}

    ${s.mainStart(Hi)}
      ${s.guardAgainstOutOfBoundsWorkgroupSizes("uniforms.output_vec_size")}

      let x = ${o.getByOffset("global_idx")};
      ${f}
      let x_in = x + bias;
      ${d.setByOffset("global_idx",mu("x_in"))}
    }`};return{name:"FastGeluWithBias",shaderCache:{hint:`${a}`,inputDependencies:["type","type"]},getShaderSource:n,getRunData:s=>({outputs:[{dims:s[0].dims,dataType:s[0].dataType}],programUniforms:[{type:12,data:Math.ceil(r/4)},{type:12,data:i}],dispatchGroup:{x:Math.ceil(r/Hi/4)}})}},g3=e=>{e.inputs.length<2||O.size(e.inputs[1].dims)===0?N0(e):e.compute(df(e.inputs))}}),cf,pf,_3,y3,C4=L(()=>{se(),de(),Ve(),ce(),cf=e=>{if(!e||e.length!==2)throw new Error("Gather requires 2 inputs.")},pf=(e,t)=>{let r=e[0].dims,i=e[1].dims,a=r.length,n=O.normalizeAxis(t.axis,a),s=r.slice(0);s.splice(n,1,...i);let o=r[n],l=e[0].dataType===9?4:1,d=Math.ceil(O.size(s)/l),p=[{type:12,data:d},{type:6,data:o},{type:12,data:n},...J(e[0].dims,e[1].dims,s)],h=f=>{let g=M("data",e[0].dataType,e[0].dims.length,l),_=M("inputIndices",e[1].dataType,e[1].dims.length),b=K("output",e[0].dataType,s.length,l),x=w=>{let S=i.length,k=`var indicesIndices${w}  = ${_.type.indices}(0);`;for(let E=0;E<S;E++)k+=`${S>1?`indicesIndices${w}[${E}]`:`indicesIndices${w}`} = ${s.length>1?`outputIndices${w}[uniforms.axis + ${E}]`:`outputIndices${w}`};`;k+=`
          var idx${w} = ${_.getByIndices(`indicesIndices${w}`)};
          if (idx${w} < 0) {
            idx${w} = idx${w} + uniforms.axisDimLimit;
          }
          var dataIndices${w} : ${g.type.indices};
        `;for(let E=0,I=0;E<a;E++)E===n?(k+=`${a>1?`dataIndices${w}[${E}]`:`dataIndices${w}`} = u32(idx${w});`,I+=S):(k+=`${a>1?`dataIndices${w}[${E}]`:`dataIndices${w}`} = ${s.length>1?`outputIndices${w}[${I}]`:`outputIndices${w}`};`,I++);return k},$;if(e[0].dataType===9){let w=(S,k,E="")=>`
          let outputIndices${k} = ${b.offsetToIndices(`outputOffset + ${k}u`)};
          ${x(k)};
          let offset${k} = ${g.indicesToOffset(`dataIndices${k}`)};
          let index${k} = offset${k} / 4u;
          let component${k} = offset${k} % 4u;
          ${S}[${k}] = ${E}(${g.getByOffset(`index${k}`)}[component${k}]);
        `;$=`
        let outputOffset = global_idx * ${l};
        var value = vec4<u32>(0);
        ${w("value",0,"u32")}
        ${w("value",1,"u32")}
        ${w("value",2,"u32")}
        ${w("value",3,"u32")}
        ${b.setByOffset("global_idx","value")}
      `}else $=`
      let outputIndices = ${b.offsetToIndices("global_idx")};
      ${x("")};
      let value = ${g.getByIndices("dataIndices")};
      ${b.setByOffset("global_idx","value")};
      `;return`
      ${f.registerUniform("outputSize","u32").registerUniform("axisDimLimit","i32").registerUniform("axis","u32").declareVariables(g,_,b)}
      ${f.mainStart()}
        ${f.guardAgainstOutOfBoundsWorkgroupSizes("uniforms.outputSize")}
        ${$}
      }`};return{name:"Gather",shaderCache:{hint:t.cacheKey,inputDependencies:["rank","rank"]},getRunData:()=>({outputs:[{dims:s,dataType:e[0].dataType}],dispatchGroup:{x:Math.ceil(d/64)},programUniforms:p}),getShaderSource:h}},_3=e=>be({axis:e.axis}),y3=(e,t)=>{let r=e.inputs;cf(r),e.compute(pf(e.inputs,t))}}),hf,b3,w3,O4=L(()=>{se(),de(),ce(),hf=(e,t,r,i,a,n,s,o,l)=>{let d=[{type:12,data:n},{type:12,data:i},{type:12,data:a},{type:12,data:r},{type:12,data:s},{type:12,data:o},{type:12,data:l}],p=[n];d.push(...J(t.dims,p));let h=f=>{let g=M("indices_data",t.dataType,t.dims.length),_=K("input_slice_offsets_data",12,1,1),b=[g,_],x=[{name:"output_size",type:"u32"},{name:"batch_dims",type:"u32"},{name:"input_dims",type:"u32",length:a.length},{name:"sizes_from_slice_dims_data",type:"u32",length:r.length},{name:"num_slices_per_batch",type:"u32"},{name:"input_batch_stride",type:"u32"},{name:"num_slice_dims",type:"u32"}];return`
  ${f.registerUniforms(x).declareVariables(...b)}
  ${f.mainStart()}
    ${f.guardAgainstOutOfBoundsWorkgroupSizes("uniforms.output_size")}
    let batch_idx = global_idx / uniforms.num_slices_per_batch;
    let base_offset = batch_idx * uniforms.input_batch_stride;

    let slice_indices_base_offset = global_idx * uniforms.num_slice_dims;
    var relative_slice_offset = 0;
    for (var dim_idx = 0u; dim_idx < uniforms.num_slice_dims; dim_idx ++) {
      var index = i32(indices_data[dim_idx + slice_indices_base_offset].x);
      let input_dim_idx = uniforms.batch_dims + dim_idx;
      if (index < 0) {
        ${a.length===1?"index += i32(uniforms.input_dims);":"index += i32(uniforms.input_dims[input_dim_idx]);"}
      }
      ${r.length===1?"relative_slice_offset += index * i32(uniforms.sizes_from_slice_dims_data);":"relative_slice_offset += index * i32(uniforms.sizes_from_slice_dims_data[dim_idx]);"}
    }

    input_slice_offsets_data[global_idx] =  base_offset + u32(relative_slice_offset);
  }`};return e.compute({name:"computeSliceOffsets",shaderCache:{hint:`${a.length}_${r.length}`,inputDependencies:["rank"]},getRunData:()=>({outputs:[{dims:p,dataType:e.inputs[1].dataType}],dispatchGroup:{x:Math.ceil(n/64)},programUniforms:d}),getShaderSource:h},{inputs:[t],outputs:[-1]})[0]},b3=(e,t)=>{let r=e.inputs,i=r[0].dims,a=r[0].dataType,n=r[1].dims,s=n[n.length-1],o=O.sizeToDimension(n,n.length-1),l=O.sizeFromDimension(i,t.batchDims+s),d=O.sizeToDimension(i,t.batchDims),p=O.sizeFromDimension(i,t.batchDims),h=o/d,f=new Array(s),g=l;for(let k=0;k<s;++k)f[s-1-k]=g,g*=i[t.batchDims+s-1-k];let _=hf(e,r[1],f,t.batchDims,i,o,h,p,s),b=t.batchDims+s;if(b>i.length)throw new Error("last dimension of indices must not be larger than rank of input tensor");let x=n.slice(0,-1).concat(i.slice(b)),$=O.size(x),w=[{type:12,data:$},{type:12,data:l},...J(r[0].dims,_.dims,x)],S=k=>{let E=M("data",r[0].dataType,r[0].dims.length),I=M("slice_offsets",12,_.dims.length),A=K("output",r[0].dataType,x.length);return`
          ${k.registerUniform("output_size","u32").registerUniform("slice_size","u32").declareVariables(E,I,A)}
            ${k.mainStart()}
            ${k.guardAgainstOutOfBoundsWorkgroupSizes("uniforms.output_size")}
          let slice_offset = slice_offsets[global_idx / uniforms.slice_size];
          output[global_idx] = data[u32(slice_offset) + global_idx % uniforms.slice_size];
        }`};e.compute({name:"GatherND",shaderCache:{hint:t.cacheKey,inputDependencies:["rank","rank"]},getRunData:()=>({outputs:[{dims:x,dataType:a}],dispatchGroup:{x:Math.ceil($/64)},programUniforms:w}),getShaderSource:S},{inputs:[r[0],_]})},w3=e=>({batchDims:e.batch_dims,cacheKey:""})}),ff,mf,$3,v3,z4=L(()=>{se(),de(),Ve(),ce(),ff=(e,t)=>{if(e.length<3||e.length>4)throw new Error("GatherBlockQuantized requires 3 or 4 inputs.");let r=O.normalizeAxis(t.quantizeAxis,e[0].dims.length),i=t.blockSize,a=e[0],n=e[2],s=e.length===4?e[3]:void 0;if(n.dims.length!==a.dims.length||!a.dims.map((o,l)=>l===r?Math.ceil(o/i)===n.dims[l]:o===n.dims[l]).reduce((o,l)=>o&&l,!0))throw new Error("Scales must have the same rank as the input tensor and the dims should match except on gatherAxis.");if(s){if(s.dataType!==a.dataType)throw new Error("Zero point must have the same data type as the input tensor.");if(s.dims.length!==n.dims.length||!s.dims.map((o,l)=>o===n.dims[l]).reduce((o,l)=>o&&l,!0))throw new Error("Zero point must have the same rank as the input tensor and the dims should match except on quantizeAxis.")}},mf=(e,t)=>{let r=e[0].dims,i=e[1].dims,a=r.length,n=O.normalizeAxis(t.gatherAxis,a),s=O.normalizeAxis(t.quantizeAxis,a),o=r.slice(0);o.splice(n,1,...i);let l=O.size(o),d=e[2].dataType,p=e[0].dataType===22,h=[{type:12,data:l},{type:12,data:s},{type:12,data:n},{type:12,data:t.blockSize},...J(...e.map((g,_)=>g.dims),o)],f=g=>{let _=M("data",e[0].dataType,e[0].dims.length),b=M("inputIndices",e[1].dataType,e[1].dims.length),x=M("scales",e[2].dataType,e[2].dims.length),$=e.length>3?M("zeroPoint",e[3].dataType,e[3].dims.length):void 0,w=K("output",d,o.length),S=[_,b,x];$&&S.push($);let k=[{name:"output_size",type:"u32"},{name:"quantize_axis",type:"u32"},{name:"gather_axis",type:"u32"},{name:"block_size",type:"u32"}];return`
        ${g.registerUniforms(k).declareVariables(...S,w)}
        ${g.mainStart()}
        let output_indices = ${w.offsetToIndices("global_idx")};
        var indices_indices = ${b.type.indices}(0);
        ${i.length>1?`
          for (var i: u32 = 0; i < ${i.length}; i++) {
            let index = ${w.indicesGet("output_indices","uniforms.gather_axis + i")};
            ${b.indicesSet("indices_indices","i","index")};
          }`:`indices_indices = ${w.indicesGet("output_indices","uniforms.gather_axis")};`};
        var data_indices = ${_.type.indices}(0);
        for (var i: u32 = 0; i < uniforms.gather_axis; i++) {
          let index = ${w.indicesGet("output_indices","i")};
          ${_.indicesSet("data_indices","i","index")};
        }
        var index_from_indices = ${b.getByIndices("indices_indices")};
        if (index_from_indices < 0) {
          index_from_indices += ${r[n]};
        }
        ${_.indicesSet("data_indices","uniforms.gather_axis","u32(index_from_indices)")};
        for (var i = uniforms.gather_axis + 1; i < ${o.length}; i++) {
          let index = ${w.indicesGet("output_indices",`i + ${i.length} - 1`)};
          ${_.indicesSet("data_indices","i","index")};
        }
        let data_offset = ${_.indicesToOffset("data_indices")};
        let data_index = data_offset % 8;
        // Convert 4-bit packed data to 8-bit packed data.
        let packed_4bit_quantized_data = ${_.getByOffset("data_offset / 8")};
        let packed_8bit_quantized_data = (packed_4bit_quantized_data >> (4 * (data_index % 2))) & 0x0f0f0f0f;
        let quantized_data_vec = ${p?"unpack4xI8":"unpack4xU8"}(u32(packed_8bit_quantized_data));
        let quantized_data = quantized_data_vec[data_index / 2];
        var scale_indices = data_indices;
        let quantize_axis_index = ${x.indicesGet("data_indices","uniforms.quantize_axis")} / uniforms.block_size;
        ${x.indicesSet("scale_indices","uniforms.quantize_axis","quantize_axis_index")};
        var scale = ${x.getByIndices("scale_indices")};
        ${$?`
              let zero_point_indices = scale_indices;
              let zero_point_offset = ${$.indicesToOffset("zero_point_indices")};
              let zero_point_index = zero_point_offset % 8;
              let packed_4bit_zero_points = ${$.getByOffset("zero_point_offset / 8")};
              let packed_8bit_zero_points = (packed_4bit_zero_points >> (4 * (zero_point_index % 2))) & 0x0f0f0f0f;
              let zero_point_vec = ${p?"unpack4xI8":"unpack4xU8"}(u32(packed_8bit_zero_points));
              let zero_point = zero_point_vec[zero_point_index / 2];`:"var zero_point = 0"};
        let dequantized_data = ${st(d)}(quantized_data - zero_point) * scale;
        ${w.setByOffset("global_idx","dequantized_data")};
    }`};return{name:"GatherBlockQuantized",shaderCache:{hint:`${t.cacheKey};${e.filter((g,_)=>_!==1).map(g=>g.dims.join("_")).join(";")}`,inputDependencies:Array.from({length:e.length},(g,_)=>"rank")},getRunData:()=>({outputs:[{dims:o,dataType:d}],dispatchGroup:{x:Math.ceil(l/64)},programUniforms:h}),getShaderSource:f}},$3=(e,t)=>{let r=e.inputs;ff(r,t),e.compute(mf(e.inputs,t))},v3=e=>be({blockSize:e.blockSize,gatherAxis:e.gatherAxis,quantizeAxis:e.quantizeAxis})}),gf,_f,x3,k3,R4=L(()=>{se(),de(),Ve(),ce(),gf=e=>{if(!e||e.length!==2)throw new Error("GatherElements requires 2 inputs.");if(e[0].dims.length<1)throw new Error("GatherElements requires that the data input be rank >= 1.");if(e[0].dims.length!==e[1].dims.length)throw new Error(`GatherElements requires that the data input and
                     indices input tensors be of same rank.`)},_f=(e,t)=>{let r=e[0].dims,i=e[0].dataType,a=r.length,n=e[1].dims,s=e[1].dataType,o=O.normalizeAxis(t.axis,a),l=r[o],d=n.slice(0),p=O.size(d),h=M("input",i,a),f=M("indicesInput",s,n.length),g=K("output",i,d.length),_=[{type:12,data:p},{type:6,data:l},{type:12,data:o}];return _.push(...J(r,n,d)),{name:"GatherElements",shaderCache:{inputDependencies:["rank","rank"]},getRunData:()=>({outputs:[{dims:d,dataType:e[0].dataType}],dispatchGroup:{x:Math.ceil(p/64)},programUniforms:_}),getShaderSource:b=>`
      ${b.registerUniform("outputSize","u32").registerUniform("axisDimLimit","i32").registerUniform("axis","u32").declareVariables(h,f,g)}
      ${b.mainStart()}
      ${b.guardAgainstOutOfBoundsWorkgroupSizes("uniforms.outputSize")}

      let outputIndices = ${g.offsetToIndices("global_idx")};

      var idx = ${f.getByOffset("global_idx")};
      if (idx < 0) {
        idx = idx + uniforms.axisDimLimit;
      }
      var inputIndices = ${h.type.indices}(outputIndices);
      ${h.indicesSet("inputIndices","uniforms.axis","u32(idx)")};
      let value = ${h.getByIndices("inputIndices")};

      ${g.setByOffset("global_idx","value")};
  }`}},x3=e=>be({axis:e.axis}),k3=(e,t)=>{let r=e.inputs;gf(r),e.compute(_f(e.inputs,t))}}),yf,bf,S3,E3,B4=L(()=>{se(),de(),ce(),yf=e=>{if(!e)throw new Error("Input is missing");if(e.length<2||e.length>3)throw new Error("Invaid input number.");if(e.length===3&&e[2].dims.length>2)throw new Error("Invalid input shape of C");if(e[0].dataType!==e[1].dataType||e.length===3&&e[0].dataType!==e[2].dataType)throw new Error("Input types are mismatched")},bf=(e,t)=>{let r=e[0].dims.slice(),i=e[1].dims.slice(),[a,n,s]=xg.getShapeOfGemmResult(r,t.transA,i,t.transB,e.length===3?e[2].dims:void 0),o=[a,n];if(!o)throw new Error("Can't use gemm on the given tensors");let l=16,d=Math.ceil(n/l),p=Math.ceil(a/l),h=!0,f=O.size(o),g=[{type:12,data:h?d:f},{type:12,data:a},{type:12,data:n},{type:12,data:s},{type:1,data:t.alpha},{type:1,data:t.beta}],_=["type","type"];e.length===3&&(g.push(...J(e[2].dims)),_.push("rank")),g.push(...J(o));let b=$=>{let w="";t.transA&&t.transB?w="value += a[k * uniforms.M + m] * b[n * uniforms.K + k];":t.transA&&!t.transB?w="value += a[k * uniforms.M + m] * b[k * uniforms.N + n];":!t.transA&&t.transB?w="value += a[m * uniforms.K + k] * b[n * uniforms.K + k];":!t.transA&&!t.transB&&(w="value += a[m * uniforms.K + k] * b[k * uniforms.N + n];");let S=t.alpha===1?"":"value *= uniforms.alpha;",k=M("a",e[0].dataType,e[0].dims),E=M("b",e[1].dataType,e[1].dims),I=k.type.value,A=null,C=[k,E];e.length===3&&(A=M("c",e[2].dataType,e[2].dims.length),C.push(A));let z=K("output",e[0].dataType,o.length);C.push(z);let U=[{name:"output_size",type:"u32"},{name:"M",type:"u32"},{name:"N",type:"u32"},{name:"K",type:"u32"},{name:"alpha",type:"f32"},{name:"beta",type:"f32"}];return`
  ${$.registerUniforms(U).declareVariables(...C)}

  ${$.mainStart()}
    ${$.guardAgainstOutOfBoundsWorkgroupSizes("uniforms.output_size")}

    let m = global_idx / uniforms.N;
    let n = global_idx % uniforms.N;

    var value = ${I}(0);
    for (var k: u32 = 0u; k < uniforms.K; k++) {
      ${w}
    }

    ${S}
    ${A!=null?`let cOffset = ${A.broadcastedIndicesToOffset("vec2(m, n)",z)}; value += ${I}(uniforms.beta) * ${A.getByOffset("cOffset")};`:""}
    output[global_idx] = value;
  }`},x=$=>{let w=M("a",e[0].dataType,e[0].dims),S=M("b",e[1].dataType,e[1].dims),k=null,E=[w,S];e.length===3&&(k=M("c",e[2].dataType,e[2].dims.length),E.push(k));let I=K("output",e[0].dataType,o.length);E.push(I);let A=[{name:"num_tile_n",type:"u32"},{name:"M",type:"u32"},{name:"N",type:"u32"},{name:"K",type:"u32"},{name:"alpha",type:"f32"},{name:"beta",type:"f32"}],C="",z="";t.transA&&t.transB?(z=`
      var col = tile_row_start + local_id.x;
      var row = k_start + local_id.y;
      if (col < uniforms.M && row < uniforms.K) {
        tile_a[local_id.y][local_id.x] = a[row * uniforms.M + col];
      } else {
        tile_a[local_id.y][local_id.x] = ${w.type.value}(0);
      }

      col = k_start + local_id.x;
      row = tile_col_start + local_id.y;
      if (col < uniforms.K && row < uniforms.N) {
        tile_b[local_id.y][local_id.x] = b[row * uniforms.K + col];
      } else {
        tile_b[local_id.y][local_id.x] = ${S.type.value}(0);
      }
      `,C="value += tile_a[k][local_id.y] * tile_b[local_id.x][k];"):t.transA&&!t.transB?(z=`
      var col = tile_row_start + local_id.x;
      var row = k_start + local_id.y;
      if (col < uniforms.M && row < uniforms.K) {
        tile_a[local_id.y][local_id.x] = a[row * uniforms.M + col];
      } else {
        tile_a[local_id.y][local_id.x] = ${w.type.value}(0);
      }

      col = tile_col_start + local_id.x;
      row = k_start + local_id.y;
      if (col < uniforms.N && row < uniforms.K) {
        tile_b[local_id.y][local_id.x] = b[row * uniforms.N + col];
      } else {
        tile_b[local_id.y][local_id.x] = ${S.type.value}(0);
      }
      `,C="value += tile_a[k][local_id.y] * tile_b[k][local_id.x];"):!t.transA&&t.transB?(z=`
      var col = k_start + local_id.x;
      var row = tile_row_start + local_id.y;
      if (col < uniforms.K && row < uniforms.M) {
        tile_a[local_id.y][local_id.x] = a[row * uniforms.K + col];
      } else {
        tile_a[local_id.y][local_id.x] = ${w.type.value}(0);
      }

      col = k_start + local_id.x;
      row = tile_col_start + local_id.y;
      if (col < uniforms.K && row < uniforms.N) {
        tile_b[local_id.y][local_id.x] = b[row * uniforms.K + col];
      } else {
        tile_b[local_id.y][local_id.x] = ${S.type.value}(0);
      }
      `,C="value += tile_a[local_id.y][k] * tile_b[local_id.x][k];"):!t.transA&&!t.transB&&(z=`
      var col = k_start + local_id.x;
      var row = tile_row_start + local_id.y;
      if (col < uniforms.K && row < uniforms.M) {
        tile_a[local_id.y][local_id.x] = a[row * uniforms.K + col];
      } else {
        tile_a[local_id.y][local_id.x] = ${w.type.value}(0);
      }

      col = tile_col_start + local_id.x;
      row = k_start + local_id.y;
      if (col < uniforms.N && row < uniforms.K) {
        tile_b[local_id.y][local_id.x] = b[row * uniforms.N + col];
      } else {
        tile_b[local_id.y][local_id.x] = ${S.type.value}(0);
      }
      `,C="value += tile_a[local_id.y][k] * tile_b[k][local_id.x];");let U=t.alpha===1?"":"value *= uniforms.alpha;";return`
  ${$.registerUniforms(A).declareVariables(...E)}
  var<workgroup> tile_a: array<array<${w.type.storage}, ${l}>, ${l}>;
  var<workgroup> tile_b: array<array<${S.type.storage}, ${l}>, ${l}>;
  ${$.mainStart([l,l,1])}
    let tile_col_start = (workgroup_index % uniforms.num_tile_n) * ${l};
    let tile_row_start = (workgroup_index / uniforms.num_tile_n) * ${l};
    let num_tiles = (uniforms.K - 1) / ${l} + 1;
    var k_start = 0u;
    var value = ${I.type.value}(0);
    for (var t: u32 = 0u; t < num_tiles; t++) {
      ${z}
      k_start = k_start + ${l};
      workgroupBarrier();

      for (var k: u32 = 0u; k < ${l}; k++) {
        ${C}
      }
      workgroupBarrier();
    }

    ${U}
    let m = tile_row_start + local_id.y;
    let n = tile_col_start + local_id.x;
    ${k!=null?`let cOffset = ${k.broadcastedIndicesToOffset("vec2(m, n)",I)}; value += ${I.type.value}(uniforms.beta) * ${k.getByOffset("cOffset")};`:""}
    if (m < uniforms.M && n < uniforms.N) {
      output[m * uniforms.N + n] = value;
    }
  }`};return h?{name:"GemmShared",shaderCache:{hint:`${t.cacheKey}`,inputDependencies:_},getRunData:()=>({outputs:[{dims:o,dataType:e[0].dataType}],dispatchGroup:{x:d*p},programUniforms:g}),getShaderSource:x}:{name:"Gemm",shaderCache:{hint:`${t.cacheKey}`,inputDependencies:_},getRunData:()=>({outputs:[{dims:o,dataType:e[0].dataType}],dispatchGroup:{x:Math.ceil(f/64)},programUniforms:g}),getShaderSource:b}},S3=e=>{let t=e.transA,r=e.transB,i=e.alpha,a=e.beta;return{transA:t,transB:r,alpha:i,beta:a,cacheKey:`${e.transA};${e.transB};${e.alpha===1}`}},E3=(e,t)=>{yf(e.inputs),e.compute(bf(e.inputs,t))}}),ar,wr,Yr,Qr,wf,$f,vf,xf,kf,Sf,Ef,Tf,T3,I3,M4=L(()=>{se(),de(),Ve(),ce(),[ar,wr,Yr,Qr]=[0,1,2,3],wf=e=>{if(e[0].dims.length!==4)throw new Error("only 4-D tensor is supported.");if(e[0].dims.length!==e[1].dims.length)throw new Error("input dimensions must be equal to grid dimensions");if(e[0].dims.length-2!==e[1].dims[e[1].dims.length-1])throw new Error(`last dimension of grid must be equal to ${e[0].dims.length-2}`);if(e[0].dims[0]!==e[1].dims[0])throw new Error("grid batch size must match input batch size")},$f=`
  fn gs_get_cubic_coeffs(x: f32) -> vec4<f32> {
    let cubic_alpha = -0.75f;
    let x_abs = abs(x);
    var coeffs: vec4<f32>;
    coeffs[0] = (((cubic_alpha * (x_abs + 1) - 5 * cubic_alpha) * (x_abs + 1) + 8 * cubic_alpha) * (x_abs + 1) - 4 * cubic_alpha);
    coeffs[1] = (((cubic_alpha + 2) * x_abs - (cubic_alpha + 3)) * x_abs * x_abs + 1);
    coeffs[2] = (((cubic_alpha + 2) * (1 - x_abs) - (cubic_alpha + 3)) * (1 - x_abs) * (1 - x_abs) + 1);
    coeffs[3] = (((cubic_alpha * (2 - x_abs) - 5 * cubic_alpha) * (2 - x_abs) + 8 * cubic_alpha) * (2 - x_abs) - 4 * cubic_alpha);
    return coeffs;
  }
`,vf=e=>`
  fn gs_bicubic_interpolate(p: mat4x4<${e}>, x: f32, y: f32) -> ${e} {
    var v: vec4<f32>;
    var coeffs = gs_get_cubic_coeffs(x);
    for (var i = 0; i < 4; i++) {
      v[i] = coeffs[0] * p[i][0] + coeffs[1] * p[i][1] + coeffs[2] * p[i][2] + coeffs[3] * p[i][3];
    }
    coeffs = gs_get_cubic_coeffs(y);
    let pixel = ${e}(coeffs[0] * v[0] + coeffs[1] * v[1] + coeffs[2] * v[2] + coeffs[3] * v[3]);
    return pixel;
  }
`,xf=e=>`
  fn gs_denormalize(n: f32, length: i32) -> f32 {
    ${e.alignCorners===0?`
    // alignCorners: false => [-1, 1] to [-0.5, length - 0.5]
    return ((n + 1.0) * f32(length) - 1.0) / 2.0;
    `:`
    // alignCorners: true => [-1, 1] to [0, length - 1]
    return (n + 1.0) / 2.0 * (f32(length - 1));
    `}
  }
`,kf=e=>`
  ${e.paddingMode==="reflection"?`
      fn gs_reflect(x: i32, x_min: f32, x_max: f32) -> u32 {
        var dx = 0.0;
        var fx = f32(x);
        let range = x_max - x_min;
        if (fx < x_min) {
          dx = x_min - fx;
          let n = u32(dx / range);
          let r = dx - f32(n) * range;
          if (n % 2 == 0) {
            fx = x_min + r;
          } else {
            fx = x_max - r;
          }
        } else if (fx > x_max) {
          dx = fx - x_max;
          let n = u32(dx / range);
          let r = dx - f32(n) * range;
          if (n % 2 == 0) {
            fx = x_max - r;
          } else {
            fx = x_min + r;
          }
        }
        return u32(fx);
      }`:""}
`,Sf=(e,t,r)=>`
  fn pixel_at_grid(r: i32, c: i32, H: i32, W: i32, batch: u32, channel: u32, border: vec4<f32>) -> ${t} {
     var pixel = ${t}(0);
     var indices = vec4<u32>(0);
     indices[${ar}] = batch;
     indices[${wr}] = channel;`+(()=>{switch(r.paddingMode){case"zeros":return`
          if (r >= 0 && r < H && c >=0 && c < W) {
            indices[${Yr}] = u32(r);
            indices[${Qr}] = u32(c);
          } else {
            return ${t}(0);
          }
        `;case"border":return`
          indices[${Yr}] = u32(clamp(r, 0, H - 1));
          indices[${Qr}] = u32(clamp(c, 0, W - 1));
        `;case"reflection":return`
          indices[${Yr}] = gs_reflect(r, border[1], border[3]);
          indices[${Qr}] = gs_reflect(c, border[0], border[2]);
        `;default:throw new Error(`padding mode ${r.paddingMode} is not supported`)}})()+`
    return ${e.getByIndices("indices")};
  }
`,Ef=(e,t,r)=>(()=>{switch(r.mode){case"nearest":return`
          let result = pixel_at_grid(i32(round(y)), i32(round(x)), H_in, W_in, indices[${ar}], indices[${wr}], border);
        `;case"bilinear":return`
          let x1 = i32(floor(x));
          let y1 = i32(floor(y));
          let x2 = x1 + 1;
          let y2 = y1 + 1;

          let p11 = pixel_at_grid(y1, x1, H_in, W_in, indices[${ar}], indices[${wr}], border);
          let p12 = pixel_at_grid(y1, x2, H_in, W_in, indices[${ar}], indices[${wr}], border);
          let p21 = pixel_at_grid(y2, x1, H_in, W_in, indices[${ar}], indices[${wr}], border);
          let p22 = pixel_at_grid(y2, x2, H_in, W_in, indices[${ar}], indices[${wr}], border);

          let dx2 = ${t}(f32(x2) - x);
          let dx1 = ${t}(x - f32(x1));
          let dy2 = ${t}(f32(y2) - y);
          let dy1 = ${t}(y - f32(y1));
          let result = dy2 * (dx2 * p11 + dx1 * p12) + dy1 * (dx2 * p21 + dx1 * p22);
        `;case"bicubic":return`
          let x0 = i32(floor(x)) - 1;
          let y0 = i32(floor(y)) - 1;
          var p: mat4x4<${t}>;
          for (var h = 0; h < 4; h++) {
            for (var w = 0; w < 4; w++) {
              p[h][w] = pixel_at_grid(h + y0, w + x0, H_in, W_in, indices[${ar}], indices[${wr}], border);
            }
          }

          let dx = x - f32(x0 + 1);
          let dy = y - f32(y0 + 1);
          let result = gs_bicubic_interpolate(p, dx, dy);
        `;default:throw new Error(`mode ${r.mode} is not supported`)}})()+`${e.setByOffset("global_idx","result")}`,Tf=(e,t)=>{let r=M("x",e[0].dataType,e[0].dims.length),i=[e[1].dims[0],e[1].dims[1],e[1].dims[2]],a=M("grid",e[1].dataType,i.length,2),n=[e[0].dims[0],e[0].dims[1],e[1].dims[1],e[1].dims[2]];t.format==="NHWC"&&(n=[e[0].dims[0],e[1].dims[1],e[1].dims[2],e[0].dims[3]],[ar,wr,Yr,Qr]=[0,3,1,2]);let s=K("output",e[0].dataType,n.length),o=r.type.value,l=O.size(n),d=[{type:12,data:l},...J(e[0].dims,i,n)],p=h=>`
  ${h.registerUniform("output_size","u32").declareVariables(r,a,s)}
  ${$f}
  ${vf(o)}
  ${xf(t)}
  ${kf(t)}
  ${Sf(r,o,t)}

  ${h.mainStart()}
    ${h.guardAgainstOutOfBoundsWorkgroupSizes("uniforms.output_size")}
      let H_in = i32(uniforms.x_shape[${Yr}]);
      let W_in = i32(uniforms.x_shape[${Qr}]);

      ${t.alignCorners===0?`
      let x_min = -0.5;
      let x_max = f32(W_in) - 0.5;
      let y_min = -0.5;
      let y_max = f32(H_in) - 0.5;
      `:`
      let x_min = 0.0;
      let x_max = f32(W_in) - 1.0;
      let y_min = 0.0;
      let y_max = f32(H_in) - 1.0;
      `};
      let border = vec4<f32>(x_min, y_min, x_max, y_max);

      let indices = ${s.offsetToIndices("global_idx")};
      var grid_indices = vec3<u32>(indices[${ar}], indices[${Yr}], indices[${Qr}]);
      let nxy = ${a.getByIndices("grid_indices")};
      var x = gs_denormalize(f32(nxy[0]), W_in);
      var y = gs_denormalize(f32(nxy[1]), H_in);

      ${Ef(s,o,t)}
  }`;return{name:"GridSample",shaderCache:{hint:`${t.cacheKey}`,inputDependencies:["type","type"]},getRunData:h=>{let f=O.size(n);return{outputs:[{dims:n,dataType:h[0].dataType}],dispatchGroup:{x:Math.ceil(f/64)},programUniforms:d}},getShaderSource:p}},T3=(e,t)=>{wf(e.inputs),e.compute(Tf(e.inputs,t))},I3=e=>be({alignCorners:e.align_corners,mode:e.mode,paddingMode:e.padding_mode,format:e.format})}),ht,If,A3,$o,Af,Tn,C3,O3=L(()=>{se(),de(),Ve(),Cl(),Rl(),ce(),Hr(),ht=(e,t)=>e.length>t&&e[t].dims.length>0?e[t]:void 0,If=(e,t)=>{let r=e[0],i=ht(e,1),a=ht(e,2),n=ht(e,3),s=ht(e,4),o=ht(e,5),l=ht(e,6),d=ht(e,7);if(r.dims.length!==3&&r.dims.length!==5)throw new Error("Input query is expected to have 3 or 5 dimensions");let p=r.dims[0],h=r.dims[1],f=r.dims.length===3?r.dims[2]:t.numHeads*r.dims[4],g=h,_=0,b=0,x=Math.floor(f/t.numHeads);if(l&&d&&O.size(l.dims)&&O.size(d.dims)){if(l.dims.length!==4)throw new Error('Input "past_key" is expected to have 4 dimensions');if(l.dims[0]!==p||l.dims[1]!==t.numHeads||l.dims[3]!==x)throw new Error('Input "past_key" shape (batch_size, num_heads, past_sequence_length, head_size)');if(d.dims[0]!==p||d.dims[1]!==t.numHeads||d.dims[3]!==x)throw new Error('Input "past_value" shape (batch_size, num_heads, past_sequence_length, head_size)');if(l.dims[2]!==d.dims[2])throw new Error('Input "past_key" and "past_value" shall have same dim 2 (past_sequence_length)');if(d.dims.length!==4)throw new Error('Input "past_value" is expected to have 4 dimensions');_=l.dims[2],b=l.dims[2]}else if(l&&O.size(l.dims)||d&&O.size(d.dims))throw new Error('Input "past_key" and "past_value" shall be both present or both absent');let $;if(i&&O.size(i.dims)>0){if(r.dims.length!==3)throw new Error('Input "query" is expected to have 3 dimensions when key is given');if(i.dims.length<3||i.dims.length>5)throw new Error('Input "key" is expected to have 3, 4, or 5 dimensions');if(r.dims[0]!==i.dims[0])throw new Error('Input "query" and "key" shall have same dim 0 (batch size)');if(i.dims.length===3){if(i.dims[2]!==r.dims[2])throw new Error('Input "query" and "key" shall have same dim 2 (hidden_size)');$=2,g=i.dims[1]}else if(i.dims.length===5){if(i.dims[2]!==t.numHeads||i.dims[3]!==2||i.dims[4]!==x)throw new Error('Expect "key" shape (batch_size, kv_sequence_length, num_heads, 2, head_size) for packed kv');if(a)throw new Error('Expect "value" be none when "key" has packed kv format.');$=5,g=i.dims[1]}else{if(i.dims[1]!==t.numHeads||i.dims[3]!==x)throw new Error('Expect "key" shape (batch_size, num_heads, kv_sequence_length, head_size) for past_key');$=0,g=i.dims[2]}}else{if(r.dims.length!==5)throw new Error('Input "query" is expected to have 5 dimensions when key is empty');if(r.dims[2]!==t.numHeads||r.dims[3]!==3)throw new Error('Expect "query" shape (batch_size, kv_sequence_length, num_heads, 3, head_size) for packed kv');$=3}if(n&&O.size(n.dims)>0){if(n.dims.length!==1)throw new Error('Input "bias" is expected to have 1 dimension');if(i&&i.dims.length===5&&i.dims[3]===2)throw new Error("bias is not allowed for packed kv.")}let w=_+g,S=0;if(s&&O.size(s.dims)>0){S=8;let A=s.dims;throw A.length===1?A[0]===p?S=1:A[0]===3*p+2&&(S=3):A.length===2&&A[0]===p&&A[1]===w&&(S=5),S===8?new Error('Input "key_padding_mask" shape shall be (batch_size) or (batch_size, total_sequence_length)'):new Error("Mask not supported")}let k=!1,E=f;if(a&&O.size(a.dims)>0){if(a.dims.length!==3&&a.dims.length!==4)throw new Error('Input "value" is expected to have 3 or 4 dimensions');if(r.dims[0]!==a.dims[0])throw new Error('Input "query" and "value" shall have same dim 0 (batch_size)');if(a.dims.length===3){if(g!==a.dims[1])throw new Error('Input "key" and "value" shall have the same dim 1 (kv_sequence_length)');E=a.dims[2]}else{if(g!==a.dims[2])throw new Error('Input "key" and "value" shall have the same dim 2 (kv_sequence_length)');E=a.dims[1]*a.dims[3],k=!0}}let I=!1;if(s&&O.size(s.dims)>0)throw new Error("Key padding mask is not supported");if(o&&O.size(o.dims)>0){if(o.dims.length!==4)throw new Error('Input "attention_bias" is expected to have 4 dimensions');if(o.dims[0]!==p||o.dims[1]!==t.numHeads||o.dims[2]!==h||o.dims[3]!==w)throw new Error('Expect "attention_bias" shape (batch_size, num_heads, sequence_length, total_sequence_length)')}return{batchSize:p,sequenceLength:h,pastSequenceLength:_,kvSequenceLength:g,totalSequenceLength:w,maxSequenceLength:b,inputHiddenSize:0,hiddenSize:f,vHiddenSize:E,headSize:x,vHeadSize:Math.floor(E/t.numHeads),numHeads:t.numHeads,isUnidirectional:!1,pastPresentShareBuffer:!1,maskFilterValue:t.maskFilterValue,maskType:S,scale:t.scale,broadcastResPosBias:I,passPastInKv:k,qkvFormat:$}},A3=e=>be({...e}),$o=be({perm:[0,2,1,3]}),Af=(e,t,r,i,a,n,s)=>{let o=[i,a,n],l=O.size(o),d=[{type:12,data:l},{type:12,data:s},{type:12,data:n}],p=h=>{let f=K("qkv_with_bias",t.dataType,o),g=M("qkv",t.dataType,o),_=M("bias",r.dataType,o),b=[{name:"output_size",type:"u32"},{name:"bias_offset",type:"u32"},{name:"hidden_size",type:"u32"}];return`
  ${h.registerUniforms(b).declareVariables(g,_,f)}
  ${h.mainStart()}
    ${h.guardAgainstOutOfBoundsWorkgroupSizes("uniforms.output_size")}
    let bias_offset_idx = (global_idx % uniforms.hidden_size) + uniforms.bias_offset;

    qkv_with_bias[global_idx] = qkv[global_idx] + bias[bias_offset_idx];
  }`};return e.compute({name:"MultiHeadAttentionAddBias",shaderCache:{inputDependencies:["type","type"]},getRunData:()=>({outputs:[{dims:o,dataType:t.dataType,gpuDataType:0}],dispatchGroup:{x:Math.ceil(l/64)},programUniforms:d}),getShaderSource:p},{inputs:[t,r],outputs:[-1]})[0]},Tn=(e,t,r,i,a,n,s,o)=>{let l=n;if(s&&O.size(s.dims)>0){if(i===1)throw new Error("AddBiasReshape is not implemented. Please export your model with packed QKV or KV");return l=Af(e,n,s,t,i,r*a,o),l=l.reshape([t,i,r,a]),r===1||i===1?l:e.compute(Tt(l,$o.perm),{inputs:[l],outputs:[-1]})[0]}else return n.dims.length===3&&(l=n.reshape([t,i,r,a])),r===1||i===1?l:e.compute(Tt(l,$o.perm),{inputs:[l],outputs:[-1]})[0]},C3=(e,t)=>{let r=If(e.inputs,t),i=e.inputs[0],a=ht(e.inputs,1),n=ht(e.inputs,2),s=ht(e.inputs,3),o=ht(e.inputs,4),l=ht(e.inputs,5),d=ht(e.inputs,6),p=ht(e.inputs,7);if(i.dims.length===5)throw new Error("Packed QKV is not implemented");if((a==null?void 0:a.dims.length)===5)throw new Error("Packed KV is not implemented");let h=a&&n&&a.dims.length===4&&n.dims.length===4,f=Tn(e,r.batchSize,r.numHeads,r.sequenceLength,r.headSize,i,s,0);if(h)return Pn(e,f,a,n,o,void 0,d,p,l,r);if(!a||!n)throw new Error("key and value must be provided");let g=Tn(e,r.batchSize,r.numHeads,r.kvSequenceLength,r.headSize,a,s,r.hiddenSize),_=Tn(e,r.batchSize,r.numHeads,r.kvSequenceLength,r.vHeadSize,n,s,2*r.hiddenSize);Pn(e,f,g,_,o,void 0,d,p,l,r)}}),Cf,Of,zf,Rf,wu,z3,R3,B3=L(()=>{se(),de(),Ve(),ce(),Cf=e=>{if(!e||e.length<1)throw new Error("too few inputs")},Of=(e,t)=>{let r=[],i=t.numOutputs;return e[1].dims[0]>0&&(e[1].getBigInt64Array().forEach(a=>r.push(Number(a))),i=r.length),be({numOutputs:i,axis:t.axis,splitSizes:r})},zf=e=>`
fn calculateOutputIndex(index: u32) -> u32 {
    for (var i: u32 = 0u; i < ${e}u; i += 1u ) {
    if (index < ${Z("uniforms.size_in_split_axis","i",e)}) {
        return i;
    }
    }
    return ${e}u;
}`,Rf=e=>{let t=e.length,r=[];for(let i=0;i<t;++i){let a=e[i].setByIndices("indices","input[global_idx]");t===1?r.push(a):i===0?r.push(`if (output_number == ${i}u) { ${a} }`):i===t-1?r.push(`else { ${a} }`):r.push(`else if (output_number == ${i}) { ${a} }`)}return`
      fn writeBufferData(output_number: u32, indices: ${e[0].type.indices}, global_idx: u32) {
        ${r.join(`
`)}
      }`},wu=(e,t)=>{let r=e[0].dims,i=O.size(r),a=e[0].dataType,n=O.normalizeAxis(t.axis,r.length),s=new Array(t.numOutputs),o=M("input",a,r.length),l=new Array(t.numOutputs),d=[],p=[],h=0,f=[{type:12,data:i}];for(let _=0;_<t.numOutputs;_++){h+=t.splitSizes[_],l[_]=h;let b=r.slice();b[n]=t.splitSizes[_],p.push(b),s[_]=K(`output${_}`,a,b.length),d.push({dims:p[_],dataType:e[0].dataType})}f.push({type:12,data:l},...J(r,...p));let g=_=>`
  ${_.registerUniform("input_size","u32").registerUniform("size_in_split_axis","u32",l.length).declareVariables(o,...s)}
  ${zf(l.length)}
  ${Rf(s)}

  ${_.mainStart()}
    ${_.guardAgainstOutOfBoundsWorkgroupSizes("uniforms.input_size")}

    var indices = ${o.offsetToIndices("global_idx")};
    var index = ${o.indicesGet("indices",n)};
    let output_number = calculateOutputIndex(index);
    if (output_number != 0) {
      index -= ${Z("uniforms.size_in_split_axis","output_number - 1u",l.length)};
      ${o.indicesSet("indices",n,"index")};
    }
    writeBufferData(output_number, indices, global_idx);
  }`;return{name:"Split",shaderCache:{hint:t.cacheKey,inputDependencies:["rank"]},getShaderSource:g,getRunData:()=>({outputs:d,dispatchGroup:{x:Math.ceil(i/64)},programUniforms:f})}},z3=(e,t)=>{Cf(e.inputs);let r=e.inputs.length===1?t:Of(e.inputs,t);e.compute(wu(e.inputs,r),{inputs:[0]})},R3=e=>{let t=e.axis,r=e.splitSizes,i=e.numOutputs<0?r.length:e.numOutputs;if(i!==r.length)throw new Error("numOutputs and splitSizes lengh must be equal");return be({axis:t,numOutputs:i,splitSizes:r})}}),Bf,La,M3,N3=L(()=>{se(),de(),Ve(),ce(),Bf=(e,t)=>{let[r,i,a,n]=e,{numHeads:s,rotaryEmbeddingDim:o}=t;if(r.dims.length!==3&&r.dims.length!==4)throw new Error(`Input 'x' is expected to have 3 or 4 dimensions, got ${r.dims.length}`);if(!O.areEqual(i.dims,[])&&!O.areEqual(i.dims,[1])&&i.dims.length!==2)throw new Error(`Input 'position_ids' is expected to have 0, 1, or 2 dimensions, got ${i.dims.length}`);if(a.dims.length!==2)throw new Error(`Input 'cos_cache' is expected to have 2 dimensions, got ${a.dims.length}`);if(n.dims.length!==2)throw new Error(`Input 'sin_cache' is expected to have 2 dimensions, got ${n.dims.length}`);if(!O.areEqual(a.dims,n.dims))throw new Error("Inputs 'cos_cache' and 'sin_cache' are expected to have the same shape");if(o>0&&s===0)throw new Error("num_heads must be provided if rotary_embedding_dim is specified");let l=r.dims[0],d=r.dims[r.dims.length-2],p=a.dims[0],h=O.sizeFromDimension(r.dims,1)/d,f=o===0?a.dims[1]*2:h/s;if(o>f)throw new Error("rotary_embedding_dim must be less than or equal to head_size");if(i.dims.length===2){if(l!==i.dims[0])throw new Error(`Input 'position_ids' dimension 0 should be of size batch_size, got ${i.dims[0]}`);if(d!==i.dims[1])throw new Error(`Input 'position_ids' dimension 1 should be of size sequence_length, got ${i.dims[1]}`)}if(f/2!==a.dims[1]&&o/2!==a.dims[1])throw new Error(`Input 'cos_cache' dimension 1 should be same as head_size / 2 or rotary_embedding_dim / 2, got ${a.dims[1]}`);if(d>p)throw new Error("Updating cos_cache and sin_cache in RotaryEmbedding is not currently supported")},La=(e,t)=>{let{interleaved:r,numHeads:i,rotaryEmbeddingDim:a,scale:n}=t,s=e[0].dims[0],o=O.sizeFromDimension(e[0].dims,1),l=e[0].dims[e[0].dims.length-2],d=o/l,p=e[2].dims[1],h=a===0?p*2:d/i,f=new Array(s,l,d/h,h-p),g=O.computeStrides(f),_=[{type:1,data:n},{type:12,data:f},{type:12,data:g},...e[0].dims.length===3?new Array({type:12,data:[o,d,h,1]}):[],...e[0].dims.length===4?new Array({type:12,data:[o,h,l*h,1]}):[],...J(e[0].dims,e[1].dims,e[2].dims,e[3].dims,e[0].dims)],b=x=>{let $=M("input",e[0].dataType,e[0].dims.length),w=M("position_ids",e[1].dataType,e[1].dims.length),S=M("cos_cache",e[2].dataType,e[2].dims.length),k=M("sin_cache",e[3].dataType,e[3].dims.length),E=K("output",e[0].dataType,e[0].dims.length);return x.registerUniforms([{name:"scale",type:"f32"},{name:"global_shape",type:"u32",length:f.length},{name:"global_strides",type:"u32",length:g.length},{name:"input_output_strides",type:"u32",length:g.length}]),`
        ${x.declareVariables($,w,S,k,E)}

        ${x.mainStart(Hi)}
          let half_rotary_emb_dim = uniforms.${S.name}_shape[1];
          let bsnh = global_idx / uniforms.global_strides % uniforms.global_shape;
          let size = uniforms.global_shape[0] * uniforms.global_strides[0];
          ${x.guardAgainstOutOfBoundsWorkgroupSizes("size")}

          if (bsnh[3] < half_rotary_emb_dim) {
            let position_ids_idx =
                ${w.broadcastedIndicesToOffset("bsnh.xy",K("",w.type.tensor,2))};
            let position_id =
                u32(${w.getByOffset("position_ids_idx")}) + select(0, bsnh[1], position_ids_idx == 0);
            let i = dot(bsnh, uniforms.input_output_strides) + select(0, bsnh[3], ${r});
            let j = i + select(half_rotary_emb_dim, 1, ${r});
            let re = ${$.getByOffset("i")} * ${S.get("position_id","bsnh[3]")} -
                ${$.getByOffset("j")} * ${k.get("position_id","bsnh[3]")};
            ${E.setByOffset("i","re")}
            let im = ${$.getByOffset("i")} * ${k.get("position_id","bsnh[3]")} +
                ${$.getByOffset("j")} * ${S.get("position_id","bsnh[3]")};
            ${E.setByOffset("j","im")}
          } else {
            let k = dot(bsnh, uniforms.input_output_strides) + half_rotary_emb_dim;
            ${E.setByOffset("k",$.getByOffset("k"))}
          }
        }`};return{name:"RotaryEmbedding",shaderCache:{hint:be({interleaved:r}).cacheKey,inputDependencies:["rank","rank","rank","rank"]},getShaderSource:b,getRunData:()=>({outputs:[{dims:e[0].dims,dataType:e[0].dataType}],dispatchGroup:{x:Math.ceil(O.size(f)/Hi)},programUniforms:_})}},M3=(e,t)=>{Bf(e.inputs,t),e.compute(La(e.inputs,t))}}),Mf,Nf,vo,Pf,P3,N4=L(()=>{Ve(),se(),Rl(),O3(),B3(),Hr(),N3(),ce(),Mf=(e,t)=>{if(t.doRotary&&e.length<=7)throw new Error("cos_cache and sin_cache inputs are required if do_rotary is specified");let r=e[0],i=e[1],a=e[2],n=e[3],s=e[4];if(t.doRotary!==0&&e.length<=7)throw new Error("cos_cast and sin_cache are expected if do_rotary attribute is non-zero");if(t.localWindowSize!==-1)throw new Error("Local attention is not supported");if(t.softcap!==0)throw new Error("Softcap is not supported");if(t.rotaryInterleaved!==0)throw new Error("Rotary interleaved is not supported");if(t.smoothSoftmax)throw new Error("Smooth softmax is not supported");if(r.dims.length!==3&&r.dims.length!==5)throw new Error("Input query is expected to have 3 or 5 dimensions");let o=!1,l=r.dims[0],d=r.dims[1],p=r.dims.length===3?o?r.dims[2]/3:r.dims[2]:t.numHeads*r.dims[4],h=d,f=0,g=!i||i.dims.length===0,_=Math.floor(g?p/(t.numHeads+2*t.kvNumHeads):p/t.numHeads);g&&(p=_*t.numHeads);let b=n&&n.dims.length!==0,x=s&&s.dims.length!==0;if(b&&n.dims.length===4&&n.dims[0]===l&&n.dims[1]!==t.kvNumHeads&&n.dims[2]===t.kvNumHeads&&n.dims[3]===_)throw new Error("BSNH pastKey/pastValue is not supported");if(b&&x){if(n.dims.length!==4)throw new Error('Input "past_key" is expected to have 4 dimensions');if(s.dims.length!==4)throw new Error('Input "past_value" is expected to have 4 dimensions');f=n.dims[2]}else if(b||x)throw new Error('Input "past_key" and "past_value" shall be both present or both absent');let $=1;if(i&&i.dims.length>0){if(r.dims.length!==3)throw new Error('Input "query" is expected to have 3 dimensions when key is given');if(i.dims.length<3||i.dims.length>5)throw new Error('Input "key" is expected to have 3, 4, or 5 dimensions');if(r.dims[0]!==i.dims[0])throw new Error('Input "query" and "key" shall have same dim 0 (batch size)');if(i.dims.length===3){if(r.dims[2]%i.dims[2]!==0)throw new Error('Dimension 2 of "query" should be a multiple of "key"');h=i.dims[1]}else if(i.dims.length===5){if(i.dims[2]!==t.numHeads||i.dims[3]!==2||i.dims[4]!==_)throw new Error('Expect "key" shape (batch_size, kv_sequence_length, num_heads, 2, head_size) for packed kv');if(a)throw new Error('Expect "value" be none when "key" has packed kv format.');h=i.dims[1]}else{if(i.dims[1]!==t.numHeads||i.dims[3]!==_)throw new Error('Expect "key" shape (batch_size, num_heads, kv_sequence_length, head_size) for past_key');h=i.dims[2]}}else{if(r.dims.length!==3&&r.dims.length!==5)throw new Error('Input "query" is expected to have 3 or 5 dimensions when key is empty');if(r.dims.length===5&&(r.dims[2]!==t.numHeads||r.dims[3]!==3))throw new Error('Expect "query" shape (batch_size, kv_sequence_length, num_heads, 3, head_size) for packed kv');$=3}let w=0,S=!1,k=t.kvNumHeads?_*t.kvNumHeads:p;if(a&&a.dims.length>0){if(a.dims.length!==3&&a.dims.length!==4)throw new Error('Input "value" is expected to have 3 or 4 dimensions');if(r.dims[0]!==a.dims[0])throw new Error('Input "query" and "value" shall have same dim 0 (batch_size)');if(a.dims.length===3){if(h!==a.dims[1])throw new Error('Input "key" and "value" shall have the same dim 1 (kv_sequence_length)');k=a.dims[2]}else{if(h!==a.dims[2])throw new Error('Input "past_key" and "past_value" shall have the same dim 2 (kv_sequence_length)');k=a.dims[1]*a.dims[3],S=!0}}let E=e.length>4?e[5]:void 0;if(E&&E.dims.length!==1&&E.dims[0]!==l)throw new Error('Input "seqlens" is expected to have 1 dimension and the same dim 0 as batch_size');return{batchSize:l,sequenceLength:d,pastSequenceLength:f,kvSequenceLength:h,totalSequenceLength:-1,maxSequenceLength:-1,inputHiddenSize:0,hiddenSize:p,vHiddenSize:k,headSize:_,vHeadSize:Math.floor(k/t.kvNumHeads),numHeads:t.numHeads,kvNumHeads:t.kvNumHeads,nReps:t.numHeads/t.kvNumHeads,pastPresentShareBuffer:!1,maskType:w,scale:t.scale,broadcastResPosBias:!1,passPastInKv:S,qkvFormat:$}},Nf=be({perm:[0,2,1,3]}),vo=(e,t,r)=>{let i=t,a=r.kvNumHeads;return t.dims.length===3&&r.kvSequenceLength!==0&&(i=t.reshape([r.batchSize,r.kvSequenceLength,a,r.headSize]),i=e.compute(Tt(i,Nf.perm),{inputs:[i],outputs:[-1]})[0]),i},Pf=(e,t,r,i)=>{let a=7,n=["type","type"],s=[e*t],o=e*t,l=[{type:12,data:o},{type:12,data:t},{type:12,data:e}],d=p=>{let h=M("seq_lens",r.dataType,r.dims),f=M("total_seq_lens",i.dataType,i.dims),g=K("pos_ids",a,s),_=[{name:"output_size",type:"u32"},{name:"sequence_length",type:"u32"},{name:"batch_size",type:"u32"}];return`
  ${p.registerUniforms(_).declareVariables(h,f,g)}
  ${p.mainStart()}
    ${p.guardAgainstOutOfBoundsWorkgroupSizes("uniforms.output_size")}
    let total_sequence_length = u32(${f.getByOffset("0")});
    let is_subsequent_prompt = uniforms.sequence_length > 1 && uniforms.sequence_length != total_sequence_length;
    let is_first_prompt = !is_subsequent_prompt && uniforms.sequence_length == total_sequence_length;
    let batch_idx = global_idx / uniforms.sequence_length;
    let sequence_idx = i32(global_idx % uniforms.sequence_length);
    var pos_id: i32 = 0;
    let seqlen = ${h.getByOffset("batch_idx")};
    let total_seqlen = seqlen + 1;
    if (is_first_prompt) {
      if (sequence_idx < total_seqlen) {
        pos_id = sequence_idx;
      } else {
        pos_id = 1;
      }
      ${g.setByOffset("global_idx","pos_id")}
    } else if (is_subsequent_prompt) {
      let past_seqlen = total_seqlen - i32(uniforms.sequence_length);
      if (past_seqlen + sequence_idx < total_seqlen) {
        pos_id = past_seqlen + sequence_idx;
      } else {
        pos_id = 1;
      }
      ${g.setByOffset("global_idx","pos_id")}
    } else if (global_idx < uniforms.batch_size) {
      ${g.setByOffset("global_idx","seqlen")}
    };
  }
  `};return{name:"GeneratePositionIds",shaderCache:{hint:`${e};${t}`,inputDependencies:n},getRunData:()=>({outputs:[{dims:s,dataType:a}],dispatchGroup:{x:Math.ceil(o/64)},programUniforms:l}),getShaderSource:d}},P3=(e,t)=>{var k;let r=Mf(e.inputs,t);if(e.inputs[0].dims.length===5)throw new Error("Packed QKV is not implemented");if(((k=e.inputs[1])==null?void 0:k.dims.length)===5)throw new Error("Packed KV is not implemented");let i=e.inputs[0],a=e.inputs[1]&&e.inputs[1].dims.length>0?e.inputs[1]:void 0,n=e.inputs[2]&&e.inputs[2].dims.length>0?e.inputs[2]:void 0,s=e.inputs[3]&&e.inputs[3].dims.length!==0?e.inputs[3]:void 0,o=e.inputs[4]&&e.inputs[4].dims.length!==0?e.inputs[4]:void 0,l=e.inputs.length>4?e.inputs[5]:void 0,d=e.inputs.length>5?e.inputs[6]:void 0,p=r.kvNumHeads?r.kvNumHeads:r.numHeads,h=be({axis:2,numOutputs:3,splitSizes:[r.numHeads*r.headSize,p*r.headSize,p*r.headSize]}),[f,g,_]=!a&&!n?e.compute(wu([i],h),{inputs:[i],outputs:[-1,-1,-1]}):[i,a,n],b,x;if(t.doRotary){let E=e.compute(Pf(r.batchSize,r.sequenceLength,l,d),{inputs:[l,d],outputs:[-1]})[0],I=e.inputs[7],A=e.inputs[8],C=be({interleaved:t.rotaryInterleaved!==0,numHeads:r.numHeads,rotaryEmbeddingDim:0,scale:t.scale}),z=[f,E,I,A],U=[-1];b=e.compute(La(z,C),{inputs:z,outputs:U})[0],z.splice(0,1,g);let X=be({interleaved:t.rotaryInterleaved!==0,numHeads:r.kvNumHeads,rotaryEmbeddingDim:0,scale:t.scale});x=e.compute(La(z,X),{inputs:z,outputs:U})[0]}let $=Tn(e,r.batchSize,r.numHeads,r.sequenceLength,r.headSize,t.doRotary?b:f,void 0,0),w=vo(e,t.doRotary?x:g,r),S=vo(e,_,r);Pn(e,$,w,S,void 0,void 0,s,o,void 0,r,l,d)}}),xo,Df,Lf,D3,P4=L(()=>{se(),de(),Hr(),ce(),xo=(e,t,r,i,a,n,s,o)=>{let l=Ne(n),d=l===1?"f32":`vec${l}f`,p=l===1?"vec2f":`mat2x${l}f`,h=a*s,f=64;h===1&&(f=256);let g=[a,s,n/l],_=[a,s,2],b=["rank","type","type"],x=[];x.push(...J(g,_));let $=w=>{let S=M("x",t.dataType,3,l),k=M("scale",r.dataType,r.dims),E=M("bias",i.dataType,i.dims),I=K("output",1,3,2),A=[S,k,E,I];return`
  var<workgroup> workgroup_shared : array<${p}, ${f}>;
  const workgroup_size = ${f}u;
  ${w.declareVariables(...A)}
  ${w.mainStart(f)}
    let batch = workgroup_index / uniforms.x_shape[1];
    let channel = workgroup_index % uniforms.x_shape[1];
    let hight = uniforms.x_shape[2];
    // initialize workgroup memory
    var sum = ${d}(0);
    var squared_sum = ${d}(0);
    for (var h = local_idx; h < hight; h += workgroup_size) {
      let value = ${d}(${S.get("batch","channel","h")});
      sum += value;
      squared_sum += value * value;
    }
    workgroup_shared[local_idx] = ${p}(sum, squared_sum);
    workgroupBarrier();

    for (var currSize = workgroup_size >> 1;  currSize > 0; currSize = currSize >> 1) {
      if (local_idx < currSize) {
        workgroup_shared[local_idx] = workgroup_shared[local_idx] + workgroup_shared[local_idx + currSize];
      }
      workgroupBarrier();
    }
    if (local_idx == 0) {
      let sum_final = ${Gr("workgroup_shared[0][0]",l)} / f32(hight * ${l});
      let squared_sum_final = ${Gr("workgroup_shared[0][1]",l)} / f32(hight * ${l});

      let inv_std_dev = inverseSqrt(squared_sum_final - sum_final * sum_final + f32(${o}));
      let channel_scale = inv_std_dev * f32(scale[channel]);
      let channel_shift = f32(bias[channel]) - sum_final * channel_scale;
      output[workgroup_index] = vec2f(channel_scale, channel_shift);
    }
  }`};return e.compute({name:"InstanceNormComputeChannelScaleShift",shaderCache:{hint:`${l};${o};${f}`,inputDependencies:b},getRunData:()=>({outputs:[{dims:_,dataType:1}],dispatchGroup:{x:h},programUniforms:x}),getShaderSource:$},{inputs:[t,r,i],outputs:[-1]})[0]},Df=(e,t,r)=>{let i=t[0].dims,a=i,n=2,s=i[0],o=i[1],l=O.sizeFromDimension(i,n),d=Ne(l),p=O.size(a)/d,h=xo(e,t[0],t[1],t[2],s,l,o,r.epsilon),f=[s,o,l/d],g=[s,o],_=["type","none"],b=x=>{let $=M("x",t[0].dataType,f.length,d),w=M("scale_shift",1,g.length,2),S=K("output",t[0].dataType,f.length,d),k=[$,w,S];return`
  ${x.registerUniform("output_size","u32").declareVariables(...k)}
  ${x.mainStart()}
  ${x.guardAgainstOutOfBoundsWorkgroupSizes("uniforms.output_size")}
      let outputIndices = ${S.offsetToIndices("global_idx")};
      let batch = outputIndices[0];
      let channel = outputIndices[1];
      let scale_shift = ${w.getByIndices("vec2<u32>(batch, channel)")};
      let value = ${$.getByOffset("global_idx")} * ${S.type.value}(scale_shift.x) + ${S.type.value}(scale_shift.y);
      ${S.setByOffset("global_idx","value")};
  }`};e.compute({name:"InstanceNormalization",shaderCache:{hint:`${d}`,inputDependencies:_},getRunData:()=>({outputs:[{dims:a,dataType:t[0].dataType}],dispatchGroup:{x:Math.ceil(p/64)},programUniforms:[{type:12,data:p},...J(f,g,f)]}),getShaderSource:b},{inputs:[t[0],h]})},Lf=(e,t,r)=>{let i=t[0].dims,a=i,n=i[0],s=i[i.length-1],o=O.sizeFromDimension(i,1)/s,l=Ne(s),d=O.size(a)/l,p=[{type:12,data:o},{type:12,data:Math.floor(s/l)}],h=["type","type"],f=!1,g=[0,i.length-1];for(let $=0;$<i.length-2;$++)f=f||i[$+1]!==1,g.push($+1);f=f&&i[i.length-1]!==1;let _=f?e.compute(Tt(e.inputs[0],g),{inputs:[e.inputs[0]],outputs:[-1]})[0]:e.inputs[0].reshape(Array.from({length:i.length},($,w)=>i[g[w]])),b=xo(e,_,t[1],t[2],n,o,s,r.epsilon),x=$=>{let w=Je(t[0].dataType),S=l===1?"vec2f":`mat${l}x2f`,k=A=>{let C=A===0?"x":"y",z=l===1?"f32":`vec${l}f`;switch(l){case 1:return`${w}(${z}(scale.${C}))`;case 2:return`vec2<${w}>(${z}(scale[0].${C}, scale[1].${C}))`;case 4:return`vec4<${w}>(${z}(scale[0].${C}, scale[1].${C}, scale[2].${C}, scale[3].${C}))`;default:throw new Error(`Not supported compoents ${l}`)}},E=M("input",t[0].dataType,t[0].dims,l),I=K("output",t[0].dataType,a,l);return`
  @group(0) @binding(0) var<storage, read> input : array<${E.type.storage}>;
  @group(0) @binding(1) var<storage, read> scale_input : array<${S}>;
  @group(0) @binding(2) var<storage, read_write> output : array<${I.type.storage}>;
  struct Uniforms {H: u32, C : u32};
  @group(0) @binding(3) var<uniform> uniforms: Uniforms;

  ${$.mainStart()}
    let current_image_number = global_idx / (uniforms.C * uniforms.H);
    let current_channel_number = global_idx % uniforms.C;

    let scale_offset = current_image_number * uniforms.C + current_channel_number;
    let scale = scale_input[scale_offset];
    output[global_idx] = fma(input[global_idx], ${k(0)}, ${k(1)});
  }`};e.compute({name:"InstanceNormalizationNHWC",shaderCache:{hint:`${l}`,inputDependencies:h},getRunData:()=>({outputs:[{dims:a,dataType:t[0].dataType}],dispatchGroup:{x:Math.ceil(d/64)},programUniforms:p}),getShaderSource:x},{inputs:[t[0],b]})},D3=(e,t)=>{t.format==="NHWC"?Lf(e,e.inputs,t):Df(e,e.inputs,t)}}),Uf,Ff,L3,D4=L(()=>{se(),de(),ce(),Uf=e=>{if(!e||e.length<2)throw new Error("layerNorm requires at least 2 inputs.")},Ff=(e,t,r)=>{let i=t.simplified,a=e[0].dims,n=e[1],s=!i&&e[2],o=a,l=O.normalizeAxis(t.axis,a.length),d=O.sizeToDimension(a,l),p=O.sizeFromDimension(a,l),h=O.size(n.dims),f=s?O.size(s.dims):0;if(h!==p||s&&f!==p)throw new Error(`Size of X.shape()[axis:] == ${p}.
       Size of scale and bias (if provided) must match this.
       Got scale size of ${h} and bias size of ${f}`);let g=[];for(let E=0;E<a.length;++E)E<l?g.push(a[E]):g.push(1);let _=Ne(p),b=["type","type"],x=[{type:12,data:d},{type:1,data:p},{type:12,data:Math.floor(p/_)},{type:1,data:t.epsilon}];s&&b.push("type");let $=r>1,w=r>2,S=E=>{let I=Je(e[0].dataType),A=[M("x",e[0].dataType,e[0].dims,_),M("scale",n.dataType,n.dims,_)];s&&A.push(M("bias",s.dataType,s.dims,_)),A.push(K("output",e[0].dataType,o,_)),$&&A.push(K("mean_data_output",1,g)),w&&A.push(K("inv_std_output",1,g));let C=[{name:"norm_count",type:"u32"},{name:"norm_size",type:"f32"},{name:"norm_size_vectorized",type:"u32"},{name:"epsilon",type:"f32"}];return`
  ${E.registerUniforms(C).declareVariables(...A)}
  ${E.mainStart()}
    ${E.guardAgainstOutOfBoundsWorkgroupSizes("uniforms.norm_count")}
    let offset = global_idx * uniforms.norm_size_vectorized;
    var mean_vector = ${cu("f32",_)};
    var mean_square_vector = ${cu("f32",_)};

    for (var h: u32 = 0u; h < uniforms.norm_size_vectorized; h++) {
      let value = ${Oi(I,_,"x[h + offset]")};
      mean_vector += value;
      mean_square_vector += value * value;
    }
    let mean = ${Gr("mean_vector",_)} / uniforms.norm_size;
    let inv_std_dev = inverseSqrt(${Gr("mean_square_vector",_)} / uniforms.norm_size ${i?"":"- mean * mean"} + uniforms.epsilon);

    for (var j: u32 = 0; j < uniforms.norm_size_vectorized; j++) {
      let f32input = ${Oi(I,_,"x[j + offset]")};
      let f32scale = ${Oi(I,_,"scale[j]")};
      output[j + offset] = ${A[0].type.value}((f32input ${i?"":"- mean"}) * inv_std_dev * f32scale
        ${s?`+ ${Oi(I,_,"bias[j]")}`:""}
      );
    }

    ${$?"mean_data_output[global_idx] = mean":""};
    ${w?"inv_std_output[global_idx] = inv_std_dev":""};
  }`},k=[{dims:o,dataType:e[0].dataType}];return $&&k.push({dims:g,dataType:1}),w&&k.push({dims:g,dataType:1}),{name:"LayerNormalization",shaderCache:{hint:`${_};${r};${i}`,inputDependencies:b},getRunData:()=>({outputs:k,dispatchGroup:{x:Math.ceil(d/64)},programUniforms:x}),getShaderSource:S}},L3=(e,t)=>{Uf(e.inputs),e.compute(Ff(e.inputs,t,e.outputCount))}}),Vf,U3,L4=L(()=>{de(),Dl(),Ll(),Vf=e=>{if(!e||e.length!==2)throw new Error("MatMul requires 2 inputs.");if(e[0].dims[e[0].dims.length-1]!==e[1].dims[e[1].dims.length-2])throw new Error("shared dimension does not match.")},U3=e=>{Vf(e.inputs);let t=qi.calcShape(e.inputs[0].dims,e.inputs[1].dims,!0);if(!t)throw new Error("Can't use matmul on the given tensors");let r=t[t.length-1],i=e.inputs[0].dims[e.inputs[0].dims.length-1];if(r<8&&i<8)e.compute(Pl(e.inputs,{activation:""},t));else{let a=t[t.length-2],n=O.size(e.inputs[0].dims.slice(0,-2)),s=O.size(e.inputs[1].dims.slice(0,-2));if(n!==1&&a===1&&s===1){let o=e.inputs[0].reshape([1,n,i]),l=e.inputs[1].reshape([1,i,r]),d=[1,n,r],p=[o,l];e.compute(Da(p,{activation:""},t,d),{inputs:p})}else e.compute(Da(e.inputs,{activation:""},t))}}}),Wf,Gf,qf,F3,V3,U4=L(()=>{se(),de(),Ve(),ce(),Wf=(e,t)=>{if(e.length<3||e.length>4)throw new Error("MatMulNBits requires 3 or 4 inputs");let r=e[0],i=r.dims.length;if(r.dims[i-1]!==t.k)throw new Error("The last dim of input shape does not match the k value");let a=Math.floor((t.k+t.blockSize-1)/t.blockSize),n=t.blockSize/8*t.bits,s=e[1];if(!O.areEqual(s.dims,[t.n,a,n]))throw new Error("The second inputs must be 3D tensor with shape N X nBlocksPerCol X blobSize");let o=e[2].dims;if(O.size(o)!==t.n*a)throw new Error("scales input size error.");if(e.length===4){let l=e[3].dims,d=t.bits>4?t.n*a:t.n*Math.floor((a+1)/2);if(O.size(l)!==d)throw new Error("zeroPoints input size error.")}},Gf=(e,t)=>{let r=e[0].dims,i=r.length,a=r[i-2],n=t.k,s=t.n,o=r.slice(0,i-2),l=O.size(o),d=e[1].dims[2]/4,p=e[0].dataType,h=Ne(t.k),f=Ne(d),g=Ne(s),_=o.concat([a,s]),b=a>1&&s/g%2===0?2:1,x=O.size(_)/g/b,$=64,w=[],S=[l,a,n/h],k=O.convertShape(e[1].dims).slice();k.splice(-1,1,d/f),w.push(...J(S)),w.push(...J(k)),w.push(...J(e[2].dims)),e.length===4&&w.push(...J(O.convertShape(e[3].dims)));let E=[l,a,s/g];w.push(...J(E));let I=A=>{let C=S.length,z=M("a",e[0].dataType,C,h),U=M("b",12,k.length,f),X=M("scales",e[2].dataType,e[2].dims.length),q=[z,U,X],H=e.length===4?M("zero_points",12,e[3].dims.length):void 0;H&&q.push(H);let pe=E.length,ue=K("output",e[0].dataType,pe,g),G=Je(e[0].dataType),le=(()=>{switch(h){case 1:return`array<${G}, 8>`;case 2:return`mat4x2<${G}>`;case 4:return`mat2x4<${G}>`;default:throw new Error(`${h}-component is not supported.`)}})(),j=()=>{let R=`
          // reuse a data
            var input_offset = ${z.indicesToOffset(`${z.type.indices}(batch, row, word_offset)`)};
            var a_data: ${le};
            for (var j: u32 = 0; j < ${8/h}; j++) {
              a_data[j] = ${z.getByOffset("input_offset")};
              input_offset++;
            }
          `;for(let D=0;D<g*b;D++)R+=`
            b_value = ${f===1?`b${D}_data`:`b${D}_data[i]`};
            b_value_lower = unpack4xU8(b_value & b_mask);
            b_value_upper = unpack4xU8((b_value >> 4) & b_mask);
            b_quantized_values = ${le}(${Array.from({length:4},(V,ne)=>`${G}(b_value_lower[${ne}]), ${G}(b_value_upper[${ne}])`).join(", ")});
            b_dequantized_values = ${h===1?`${le}(${Array.from({length:8},(V,ne)=>`(b_quantized_values[${ne}] - ${H?`zero_point${D}`:"zero_point"}) * scale${D}`).join(", ")});`:`(b_quantized_values - ${le}(${Array(8).fill(`${H?`zero_point${D}`:"zero_point"}`).join(",")})) * scale${D};`};
            workgroup_shared[local_id.x * ${b} + ${Math.floor(D/g)}]${g>1?`[${D%g}]`:""} += ${Array.from({length:8/h},(V,ne)=>`${h===1?`a_data[${ne}] * b_dequantized_values[${ne}]`:`dot(a_data[${ne}], b_dequantized_values[${ne}])`}`).join(" + ")};
          `;return R},F=()=>{let R=`
            var col_index = col * ${g};
            ${H?`
            let zero_point_bytes_per_col = (nBlocksPerCol + 1) / 2;
            var zero_point_byte_count: u32;
            var zero_point_word_index: u32;
            var zero_point_byte_offset: u32;
            let zero_point_nibble_offset: u32 = block & 0x1u;
            var zero_point_bits_offset: u32;
            var zero_point_word: u32;`:`
            // The default zero point is 8 for unsigned 4-bit quantization.
            let zero_point = ${G}(8);`}
            `;for(let D=0;D<g*b;D++)R+=`
            let scale${D} = ${X.getByOffset("col_index * nBlocksPerCol + block")};
            ${H?`
            zero_point_byte_count = col_index * zero_point_bytes_per_col + (block >> 0x1u);
            zero_point_word_index = zero_point_byte_count >> 0x2u;
            zero_point_byte_offset = zero_point_byte_count & 0x3u;
            zero_point_bits_offset = (zero_point_byte_offset << 3) + (zero_point_nibble_offset << 2);
            zero_point_word = ${H.getByOffset("zero_point_word_index")} >> zero_point_bits_offset;
            let zero_point${D} = ${G}((zero_point_word) & 0xFu);`:""}
            col_index += 1;`;return R},fe=()=>{let R=`col_index = col * ${g};`;for(let D=0;D<g*b;D++)R+=`
            let b${D}_data = ${U.getByIndices(`${U.type.indices}(col_index, block, word)`)};
            col_index += 1;`;return R+=`
            var b_value: u32;
            let b_mask: u32 = 0x0F0F0F0Fu;
            var b_value_lower: vec4<u32>;
            var b_value_upper: vec4<u32>;
            var b_quantized_values: ${le};
            var b_dequantized_values: ${le};`,R};return`
        var<workgroup> workgroup_shared: array<${ue.type.value}, ${b*$}>;
        ${A.declareVariables(...q,ue)}
        ${A.mainStart([$,1,1])}
          let output_indices = ${ue.offsetToIndices(`(global_idx / ${$}) * ${b}`)};
          let col = output_indices[2];
          let row = output_indices[1];
          let batch = output_indices[0];
          let nBlocksPerCol = uniforms.b_shape[1];

          for (var block = local_id.x; block < nBlocksPerCol; block += ${$}) {
            //process one block
            var word_offset: u32 = block * ${t.blockSize/h};
            ${F()}
            for (var word: u32 = 0; word < ${d}; word += ${f}) {
              ${fe()}
              for (var i: u32 = 0; i < ${f}; i++) {
                ${j()}
                word_offset += ${8/h};
              }
            }
          }
          workgroupBarrier();

          if (local_id.x < ${b}) {
            var output_value: ${ue.type.value} = ${ue.type.value}(0);
            var workgroup_shared_offset: u32 = local_id.x;
            for (var b: u32 = 0u; b < ${$}u; b++) {
              output_value += workgroup_shared[workgroup_shared_offset];
              workgroup_shared_offset += ${b};
            }
            ${ue.setByIndices(`${ue.type.indices}(batch, row, col + local_id.x)`,"output_value")};
          }
        }`};return{name:"MatMulNBits",shaderCache:{hint:`${t.blockSize};${t.bits};${h};${f};${g};${b};${$}`,inputDependencies:Array(e.length).fill("rank")},getRunData:()=>({outputs:[{dims:_,dataType:p}],dispatchGroup:{x},programUniforms:w}),getShaderSource:I}},qf=(e,t)=>{let r=e[0].dims,i=r.length,a=r[i-2],n=t.k,s=t.n,o=r.slice(0,i-2),l=O.size(o),d=e[1].dims[2]/4,p=e[0].dataType,h=Ne(t.k),f=Ne(d),g=o.concat([a,s]),_=128,b=s%8===0?8:s%4===0?4:1,x=_/b,$=x*f*8,w=$/h,S=$/t.blockSize,k=O.size(g)/b,E=[],I=[l,a,n/h],A=O.convertShape(e[1].dims).slice();A.splice(-1,1,d/f),E.push(...J(I)),E.push(...J(A)),E.push(...J(e[2].dims)),e.length===4&&E.push(...J(O.convertShape(e[3].dims)));let C=[l,a,s];E.push(...J(C));let z=U=>{let X=I.length,q=M("a",e[0].dataType,X,h),H=M("b",12,A.length,f),pe=M("scales",e[2].dataType,e[2].dims.length),ue=[q,H,pe],G=e.length===4?M("zero_points",12,e[3].dims.length):void 0;G&&ue.push(G);let le=C.length,j=K("output",e[0].dataType,le),F=Je(e[0].dataType),fe=()=>{switch(h){case 1:return`
          let a_data0 = vec4<${F}>(sub_a[word_offset], sub_a[word_offset + 1], sub_a[word_offset + 2], sub_a[word_offset + 3]);
          let a_data1 = vec4<${F}>(sub_a[word_offset + 4], sub_a[word_offset + 5], sub_a[word_offset + 6], sub_a[word_offset + 7]);`;case 2:return`
          let a_data0 = vec4<${F}>(sub_a[word_offset], sub_a[word_offset + 1]);
          let a_data1 = vec4<${F}>(sub_a[word_offset + 2], sub_a[word_offset + 3]);`;case 4:return`
          let a_data0 = sub_a[word_offset];
          let a_data1 = sub_a[word_offset + 1];`;default:throw new Error(`${h}-component is not supported.`)}};return`
        var<workgroup> sub_a: array<${q.type.value}, ${w}>;
        var<workgroup> inter_results: array<array<${j.type.value}, ${x}>, ${b}>;
        ${U.declareVariables(...ue,j)}
        ${U.mainStart([x,b,1])}
          let output_indices = ${j.offsetToIndices(`workgroup_index * ${b}`)};
          let col = output_indices[2];
          let row = output_indices[1];
          let batch = output_indices[0];
          let n_blocks_per_col = uniforms.b_shape[1];
          let num_tiles =  (n_blocks_per_col - 1) / ${S} + 1;

          // Loop over shared dimension.
          for (var tile: u32 = 0; tile < num_tiles; tile += 1) {
            let a_col_start = tile * ${w};
            // load one tile A data into shared memory.
            for (var a_offset = local_idx; a_offset < ${w}; a_offset += ${_})
            {
              let a_col = a_col_start + a_offset;
              if (a_col < uniforms.a_shape[2])
              {
                sub_a[a_offset] = ${q.getByIndices(`${q.type.indices}(batch, row, a_col)`)};
              } else {
                sub_a[a_offset] = ${q.type.value}(0);
              }
            }
            workgroupBarrier();

            // each thread process one block
            let b_row = col + local_id.y;
            let block = tile * ${S} + local_id.x;
            ${G?`
            let zero_point_bytes_per_col = (n_blocks_per_col + 1) / 2;
            let zero_point_byte_count = b_row * zero_point_bytes_per_col + (block >> 0x1u);
            let zero_point_word_index = zero_point_byte_count >> 0x2u;
            let zero_point_byte_offset = zero_point_byte_count & 0x3u;
            let zero_point_nibble_offset: u32 = block & 0x1u;
            let zero_point_bits_offset = (zero_point_byte_offset << 3) + (zero_point_nibble_offset << 2);
            let zero_point_word = ${G.getByOffset("zero_point_word_index")} >> zero_point_bits_offset;
            let zero_point = ${F}((zero_point_word) & 0xFu);`:`
            // The default zero point is 8 for unsigned 4-bit quantization.
            let zero_point = ${F}(8);`}
            let scale = ${pe.getByOffset("b_row * n_blocks_per_col + block")};
            let b_data = ${H.getByIndices(`${H.type.indices}(b_row, block, 0)`)};
            var word_offset = local_id.x * ${t.blockSize/h};
            for (var i: u32 = 0; i < ${f}; i++) {
              ${fe()}
              let b_value = ${f===1?"b_data":"b_data[i]"};
              let b_value_lower = unpack4xU8(b_value & 0x0F0F0F0Fu);
              let b_value_upper = unpack4xU8((b_value >> 4) & 0x0F0F0F0Fu);
              let b_quantized_values = mat2x4<${F}>(${Array.from({length:4},(R,D)=>`${F}(b_value_lower[${D}]), ${F}(b_value_upper[${D}])`).join(", ")});
              let b_dequantized_values = (b_quantized_values - mat2x4<${F}>(${Array(8).fill("zero_point").join(",")})) * scale;
              inter_results[local_id.y][local_id.x] += ${Array.from({length:2},(R,D)=>`${`dot(a_data${D}, b_dequantized_values[${D}])`}`).join(" + ")};
              word_offset += ${8/h};
            }
            workgroupBarrier();
          }

          if (local_idx < ${b}) {
            var output_value: ${j.type.value} = ${j.type.value}(0);
            for (var b = 0u; b < ${x}; b++) {
              output_value += inter_results[local_idx][b];
            }
            if (col + local_idx < uniforms.output_shape[2])
            {
              ${j.setByIndices(`${j.type.indices}(batch, row, col + local_idx)`,"output_value")}
            }
          }
        }`};return{name:"BlockwiseMatMulNBits32",shaderCache:{hint:`${t.blockSize};${h};${f};${x};${b}`,inputDependencies:Array(e.length).fill("rank")},getRunData:()=>({outputs:[{dims:g,dataType:p}],dispatchGroup:{x:k},programUniforms:E}),getShaderSource:z}},F3=(e,t)=>{Wf(e.inputs,t),t.blockSize===32&&e.adapterInfo.isVendor("intel")&&e.adapterInfo.isArchitecture("gen-12lp")?e.compute(qf(e.inputs,t)):e.compute(Gf(e.inputs,t))},V3=e=>be(e)}),Hf,jf,Kf,Xf,Zf,Yf,Qf,Jf,W3,F4=L(()=>{se(),de(),ce(),Hf=e=>{if(!e||e.length<1)throw new Error("Too few inputs");if(e[0].dataType!==1&&e[0].dataType!==10)throw new Error("Input type must be float or float16.");if(e.length>=2){let t=e[0].dims.length*2===e[1].dims[0];if(e.length===4&&(t=e[3].dims[0]*2===e[1].dims[0]),!t)throw new Error("The pads should be a 1D tensor of shape [2 * input_rank] or [2 * num_axes].")}},jf=(e,t,r)=>{let i="";for(let a=t-1;a>=0;--a)i+=`
            k = i32(${e.indicesGet("indices",a)}) - ${Z("uniforms.pads",a,r)};
            if (k < 0) {
              break;
            }
            if (k >= i32(${Z("uniforms.x_shape",a,t)})) {
              break;
            }
            offset += k * i32(${Z("uniforms.x_strides",a,t)});
        `;return`
          value = ${e.type.value}(uniforms.constant_value);
          for (var i = 0; i < 1; i++) {
            var offset = 0;
            var k = 0;
            ${i}
            value = x[offset];
          }
      `},Kf=(e,t,r)=>{let i="";for(let a=t-1;a>=0;--a)i+=`
                k = i32(${e.indicesGet("indices",a)}) - ${Z("uniforms.pads",a,r)};
                if (k < 0) {
                  k = -k;
                }
                {
                  let _2n_1 = 2 * (i32(${Z("uniforms.x_shape",a,t)}) - 1);
                  k = k % _2n_1;
                  if(k >= i32(${Z("uniforms.x_shape",a,t)})) {
                    k = _2n_1 - k;
                  }
                }
                offset += k * i32(${Z("uniforms.x_strides",a,t)});
            `;return`
              var offset = 0;
              var k = 0;
              ${i}
              value = x[offset];
          `},Xf=(e,t,r)=>{let i="";for(let a=t-1;a>=0;--a)i+=`
                k = i32(${e.indicesGet("indices",a)}) - ${Z("uniforms.pads",a,r)};
                if (k < 0) {
                  k = 0;
                }
                if (k >= i32(${Z("uniforms.x_shape",a,t)})) {
                  k = i32(${Z("uniforms.x_shape",a,t)}) - 1;
                }
                offset += k * i32(${Z("uniforms.x_strides",a,t)});
            `;return`
              var offset = 0;
              var k = 0;
              ${i}
              value = x[offset];
          `},Zf=(e,t,r)=>{let i="";for(let a=t-1;a>=0;--a)i+=`
                k = i32(${e.indicesGet("indices",a)}) - ${Z("uniforms.pads",a,r)};
                if (k < 0)  {
                  k += i32(${Z("uniforms.x_shape",a,t)}]);
                }
                if (k >= i32(${Z("uniforms.x_shape",a,t)})) {
                  k -= i32(${Z("uniforms.x_shape",a,t)});
                }
                offset += k * i32(${Z("uniforms.x_strides",a,t)});
            `;return`
              var offset = 0;
              var k = 0;
              ${i}
              value = x[offset];
          `},Yf=(e,t,r)=>{switch(r.mode){case 0:return jf(e,t,r.pads.length);case 1:return Kf(e,t,r.pads.length);case 2:return Xf(e,t,r.pads.length);case 3:return Zf(e,t,r.pads.length);default:throw new Error("Invalid mode")}},Qf=(e,t)=>{let r=O.padShape(e[0].dims.slice(),t.pads),i=e[0].dims,a=O.size(r),n=[{type:12,data:a},{type:6,data:t.pads}],s=e.length>=3&&e[2].data;t.mode===0&&n.push({type:s?e[2].dataType:1,data:t.value}),n.push(...J(e[0].dims,r));let o=["rank"],l=d=>{let p=K("output",e[0].dataType,r.length),h=M("x",e[0].dataType,i.length),f=h.type.value,g=Yf(p,i.length,t),_=[{name:"output_size",type:"u32"},{name:"pads",type:"i32",length:t.pads.length}];return t.mode===0&&_.push({name:"constant_value",type:s?f:"f32"}),`
            ${d.registerUniforms(_).declareVariables(h,p)}
            ${d.mainStart()}
            ${d.guardAgainstOutOfBoundsWorkgroupSizes("uniforms.output_size")}

            let indices = ${p.offsetToIndices("global_idx")};

            var value = ${f}(0);
            ${g}
            output[global_idx] = value;
        }`};return{name:"Pad",shaderCache:{hint:`${t.mode}${s}`,inputDependencies:o},getRunData:()=>({outputs:[{dims:r,dataType:e[0].dataType}],dispatchGroup:{x:Math.ceil(O.size(r)/64)},programUniforms:n}),getShaderSource:l}},Jf=(e,t)=>{if(e.length>1){let r=e[1].getBigInt64Array(),i=e.length>=3&&e[2].data?e[2].dataType===10?e[2].getUint16Array()[0]:e[2].getFloat32Array()[0]:0,a=e[0].dims.length,n=new Int32Array(2*a).fill(0);if(e.length>=4){let o=e[3].getBigInt64Array();for(let l=0;l<o.length;l++)n[Number(o[l])]=Number(r[l]),n[Number(o[l])+a]=Number(r[l+o.length])}else r.forEach((o,l)=>n[Number(l)]=Number(o));let s=[];return n.forEach(o=>s.push(o)),{mode:t.mode,value:i,pads:s}}else return t},W3=(e,t)=>{Hf(e.inputs);let r=Jf(e.inputs,t);e.compute(Qf(e.inputs,r),{inputs:[0]})}}),yn,ko,So,Eo,To,em,tm,Io,Ao,G3,q3,Co,H3,j3,Oo,K3,X3,Z3,Y3,V4=L(()=>{Jt(),se(),de(),ce(),yn=e=>{if(Ee.webgpu.validateInputContent&&(!e||e.length!==1))throw new Error("Pool ops requires 1 input.")},ko=(e,t,r)=>{let i=t.format==="NHWC",a=e.dims.slice();i&&a.splice(1,0,a.pop());let n=Object.hasOwnProperty.call(t,"dilations"),s=t.kernelShape.slice(),o=t.strides.slice(),l=n?t.dilations.slice():[],d=t.pads.slice();Na.adjustPoolAttributes(r,a,s,o,l,d);let p=Na.computePoolOutputShape(r,a,o,l,s,d,t.autoPad),h=Object.assign({},t);n?Object.assign(h,{kernelShape:s,strides:o,pads:d,dilations:l,cacheKey:t.cacheKey}):Object.assign(h,{kernelShape:s,strides:o,pads:d,cacheKey:t.cacheKey});let f=p.slice();return f.push(f.splice(1,1)[0]),[h,i?f:p]},So=(e,t)=>{let r=t.format==="NHWC",i=O.size(e),a=O.size(t.kernelShape),n=[{type:12,data:i},{type:12,data:a}],s=[{name:"outputSize",type:"u32"},{name:"kernelSize",type:"u32"}];if(t.kernelShape.length<=2){let o=t.kernelShape[t.kernelShape.length-1],l=t.strides[t.strides.length-1],d=t.pads[t.pads.length/2-1],p=t.pads[t.pads.length-1],h=!!(d+p);n.push({type:12,data:o},{type:12,data:l},{type:12,data:d},{type:12,data:p}),s.push({name:"kw",type:"u32"},{name:"sw",type:"u32"},{name:"pwStart",type:"u32"},{name:"pwEnd",type:"u32"});let f=!1;if(t.kernelShape.length===2){let g=t.kernelShape[t.kernelShape.length-2],_=t.strides[t.strides.length-2],b=t.pads[t.pads.length/2-2],x=t.pads[t.pads.length-2];f=!!(b+x),n.push({type:12,data:g},{type:12,data:_},{type:12,data:b},{type:12,data:x}),s.push({name:"kh",type:"u32"},{name:"sh",type:"u32"},{name:"phStart",type:"u32"},{name:"phEnd",type:"u32"})}return[n,s,!0,h,f]}else{if(r)throw new Error("Pooling with kernelShape.length > 2 is not supported for NHWC format.");let o=O.computeStrides(t.kernelShape);n.push({type:12,data:o},{type:12,data:t.pads},{type:12,data:t.strides}),s.push({name:"kernelStrides",type:"u32",length:o.length},{name:"pads",type:"u32",length:t.pads.length},{name:"strides",type:"u32",length:t.strides.length});let l=t.pads.reduce((d,p)=>d+p);return[n,s,!!l,!1,!1]}},Eo=(e,t,r,i,a,n,s,o,l,d,p,h)=>{let f=a.format==="NHWC",g=t.type.value,_=K("output",t.type.tensor,i);if(a.kernelShape.length<=2){let b="",x="",$="",w=r-(f?2:1);if(p?b=`
                for (var i: u32 = 0u; i < uniforms.kw; i++) {
                  xIndices[${w}] = indices[${w}] * uniforms.sw - uniforms.pwStart + i;
                  if (xIndices[${w}] < 0 || xIndices[${w}]
                      >= uniforms.x_shape[${w}]) {
                    pad++;
                    continue;
                  }
                  let x_val = x[${t.indicesToOffset("xIndices")}];
                  ${n}
                }`:b=`
                for (var i: u32 = 0u; i < uniforms.kw; i++) {
                  xIndices[${w}] = indices[${w}] * uniforms.sw - uniforms.pwStart + i;
                  let x_val = x[${t.indicesToOffset("xIndices")}];
                  ${n}
                }`,a.kernelShape.length===2){let S=r-(f?3:2);h?x=`
                for (var j: u32 = 0u; j < uniforms.kh; j++) {
                  xIndices[${S}] = indices[${S}] * uniforms.sh - uniforms.phStart + j;
                  if (xIndices[${S}] < 0 || xIndices[${S}] >= uniforms.x_shape[${S}]) {
                    pad += i32(uniforms.kw);
                    continue;
                  }
              `:x=`
                for (var j: u32 = 0u; j < uniforms.kh; j++) {
                  xIndices[${S}] = indices[${S}] * uniforms.sh - uniforms.phStart + j;
                `,$=`
              }
            `}return`
            ${e.registerUniforms(l).declareVariables(t,_)}

            ${e.mainStart()}
              ${e.guardAgainstOutOfBoundsWorkgroupSizes("uniforms.outputSize")}

              let indices = ${_.offsetToIndices("global_idx")};
              var xIndices = ${_.offsetToIndices("global_idx")};

              var value = ${g}(${o});
              var pad = 0;
              ${x}
              ${b}
              ${$}
              ${s}

              output[global_idx] = value;
            }`}else{if(f)throw new Error("Pooling with kernelShape.length > 2 is not supported for NHWC format.");let b=a.kernelShape.length,x=a.pads.length,$="";return d?$=`
                if (xIndices[j] >= uniforms.x_shape[j]) {
                  pad++;
                  isPad = true;
                  break;
                }
              }
              if (!isPad) {
                let x_val = x[${t.indicesToOffset("xIndices")}];
                ${n}
              }`:$=`
              }
              let x_val = x[${t.indicesToOffset("xIndices")}];
              ${n}
            `,`
            ${e.registerUniforms(l).declareVariables(t,_)}

            ${e.mainStart()}
              ${e.guardAgainstOutOfBoundsWorkgroupSizes("uniforms.outputSize")}
              let indices = ${_.offsetToIndices("global_idx")};
              var xIndices = ${_.offsetToIndices("global_idx")};

              var offsets: array<u32, ${b}>;

              var value = ${g}(${o});
              var pad = 0;
              var isPad = false;

              for (var i: u32 = 0u; i < uniforms.kernelSize; i++) {
                var offset = i;
                for (var j = 0u; j < ${b-1}u; j++) {
                  offsets[j] = offset / ${Z("uniforms.kernelStrides","j",b)};
                  offset -= offsets[j] * ${Z("uniforms.kernelStrides","j",b)};
                }
                offsets[${b-1}] = offset;

                isPad = false;
                for (var j = ${r-b}u; j < ${r}u; j++) {
                  xIndices[j] = indices[j] * ${Z("uniforms.strides",`j - ${r-b}u`,b)}
                    + offsets[j - ${r-b}u] - ${Z("uniforms.pads","j - 2u",x)};
                  ${$}
              }
              ${s}

              output[global_idx] = value;
            }`}},To=e=>`${e.format};${e.ceilMode};${e.autoPad};${e.kernelShape.length}`,em=e=>`${To(e)};${e.countIncludePad}`,tm=e=>`${To(e)};${e.storageOrder};${e.dilations}`,Io=e=>({format:e.format,autoPad:["NOTSET","VALID","SAME_UPPER","SAME_LOWER"][e.auto_pad],ceilMode:e.ceil_mode,kernelShape:e.kernel_shape,strides:e.strides,pads:e.pads}),Ao=(e,t,r,i)=>{let[a,n]=ko(t,i,r),s=M("x",t.dataType,t.dims.length),o=s.type.value,l="value += x_val;",d="";a.countIncludePad?d+=`value /= ${o}(uniforms.kernelSize);`:d+=`value /= ${o}(i32(uniforms.kernelSize) - pad);`;let[p,h,f,g,_]=So(n,a);p.push(...J(t.dims,n));let b=["rank"];return{name:e,shaderCache:{hint:`${i.cacheKey};${f};${g};${_}`,inputDependencies:b},getRunData:()=>({outputs:[{dims:n,dataType:t.dataType}],dispatchGroup:{x:Math.ceil(O.size(n)/64)},programUniforms:p}),getShaderSource:x=>Eo(x,s,t.dims.length,n.length,a,l,d,0,h,f,g,_)}},G3=e=>{let t=e.count_include_pad!==0,r=Io(e);if(r.ceilMode!==0)throw new Error("using ceil() in shape computation is not yet supported for AveragePool");let i={countIncludePad:t,...r,cacheKey:""};return{...i,cacheKey:em(i)}},q3=(e,t)=>{yn(e.inputs),e.compute(Ao("AveragePool",e.inputs[0],!1,t))},Co={autoPad:"",ceilMode:0,countIncludePad:!1,kernelShape:[],strides:[],pads:[],storageOrder:0,dilations:[]},H3=e=>{let t=e.format;return{format:t,...Co,cacheKey:t}},j3=(e,t)=>{yn(e.inputs),e.compute(Ao("GlobalAveragePool",e.inputs[0],!0,t))},Oo=(e,t,r,i)=>{let[a,n]=ko(t,i,r),s=`
      value = max(x_val, value);
    `,o="",l=M("x",t.dataType,t.dims.length),d=["rank"],[p,h,f,g,_]=So(n,a);return p.push(...J(t.dims,n)),{name:e,shaderCache:{hint:`${i.cacheKey};${f};${g};${_}`,inputDependencies:d},getRunData:()=>({outputs:[{dims:n,dataType:t.dataType}],dispatchGroup:{x:Math.ceil(O.size(n)/64)},programUniforms:p}),getShaderSource:b=>Eo(b,l,t.dims.length,n.length,a,s,o,t.dataType===10?-65504:-1e5,h,f,g,_)}},K3=(e,t)=>{yn(e.inputs),e.compute(Oo("MaxPool",e.inputs[0],!1,t))},X3=e=>{let t=e.storage_order,r=e.dilations,i=Io(e);if(t!==0)throw new Error("column major storage order is not yet supported for MaxPool");if(i.ceilMode!==0)throw new Error("using ceil() in shape computation is not yet supported for MaxPool");let a={storageOrder:t,dilations:r,...i,cacheKey:""};return{...a,cacheKey:tm(a)}},Z3=e=>{let t=e.format;return{format:t,...Co,cacheKey:t}},Y3=(e,t)=>{yn(e.inputs),e.compute(Oo("GlobalMaxPool",e.inputs[0],!0,t))}}),rm,im,Q3,J3,W4=L(()=>{se(),de(),Ve(),ce(),rm=(e,t)=>{if(e.length<2||e.length>3)throw new Error("DequantizeLinear requires 2 or 3 inputs.");if(e.length===3&&e[1].dims===e[2].dims)throw new Error("x-scale and x-zero-point must have the same shape.");if(e.length===3&&e[0].dataType!==e[2].dataType)throw new Error("x and x-zero-point must have the same data type.");if(e[0].dataType===6&&e.length>2)throw new Error("In the case of dequantizing int32 there is no zero point.");if(e[1].dims.length!==0&&e[1].dims.length!==1&&e[1].dims.length!==e[0].dims.length)throw new Error("scale input must be a scalar, a 1D tensor, or have the same rank as the input tensor.");if(e.length>2){if(e[0].dataType!==e[2].dataType)throw new Error("x and x-zero-point must have the same data type.");if(e[1].dims.length!==e[2].dims.length)throw new Error("scale and zero-point inputs must have the same rank.");if(!e[1].dims.map((r,i)=>r===e[2].dims[i]).reduce((r,i)=>r&&i,!0))throw new Error("scale and zero-point inputs must have the same shape.")}if(t.blockSize>0){if(e[1].dims.length===0||e[1].dims.length===1&&e[1].dims[0]===1)throw new Error("blockSize must be set only for block quantization.");if(!e[1].dims.map((a,n)=>n===t.axis||a===e[0].dims[n]).reduce((a,n)=>a&&n,!0))throw new Error("For block qunatization, scale input shape to match the input shape except for the axis");if(e[1].dims.length!==e[0].dims.length)throw new Error("For block qunatization the scale input rank must be the same as the x rank.");let r=e[0].dims[t.axis],i=e[1].dims[t.axis];if(t.blockSize<Math.ceil(r/i)||t.blockSize>Math.ceil(r/(i-1)-1))throw new Error("blockSize must be with in the range [ceil(dI / Si), ceil(dI / (Si - 1) - 1)].")}},im=(e,t)=>{let r=O.normalizeAxis(t.axis,e[0].dims.length),i=e[0].dataType,a=i===3,n=e[0].dims,s=e[1].dataType,o=O.size(n),l=i===3||i===2,d=l?[Math.ceil(O.size(e[0].dims)/4)]:e[0].dims,p=e[1].dims,h=e.length>2?e[2]:void 0,f=h?l?[Math.ceil(O.size(h.dims)/4)]:h.dims:void 0,g=p.length===0||p.length===1&&p[0]===1,_=g===!1&&p.length===1,b=Ne(o),x=g&&(!l||b===4),$=x?b:1,w=x&&!l?b:1,S=M("input",l?12:i,d.length,w),k=M("scale",s,p.length),E=h?M("zero_point",l?12:i,f.length):void 0,I=K("output",s,n.length,$),A=[S,k];E&&A.push(E);let C=[d,p];h&&C.push(f);let z=[{type:12,data:o/$},{type:12,data:r},{type:12,data:t.blockSize},...J(...C,n)],U=X=>{let q=[{name:"output_size",type:"u32"},{name:"axis",type:"u32"},{name:"block_size",type:"u32"}];return`
      ${X.registerUniforms(q).declareVariables(...A,I)}
      ${X.mainStart()}
          ${X.guardAgainstOutOfBoundsWorkgroupSizes("uniforms.output_size")}
          let output_indices = ${I.offsetToIndices("global_idx")};

          // Set input x
          ${l?`
            let input = ${S.getByOffset("global_idx / 4")};
            let x_vec = ${a?"unpack4xI8(input)":"unpack4xU8(input)"};
            let x_value = ${$===1?"x_vec[global_idx % 4]":"x_vec"};`:`let x_value = ${S.getByOffset("global_idx")};`};

          // Set scale input
          ${g?`let scale_value= ${k.getByOffset("0")}`:_?`
            let scale_index = ${I.indicesGet("output_indices","uniforms.axis")};
            let scale_value= ${k.getByOffset("scale_index")};`:`
            var scale_indices: ${k.type.indices} = output_indices;
            let index = ${k.indicesGet("scale_indices","uniforms.axis")} / uniforms.block_size;
            ${k.indicesSet("scale_indices","uniforms.axis","index")};
            let scale_value= ${k.getByIndices("scale_indices")};`};

          // Set zero-point input
          ${E?g?l?`
                let zero_point_input = ${E.getByOffset("0")};
                let zero_point_vec =  ${a?"unpack4xI8(zero_point_input)":"unpack4xU8(zero_point_input)"};
                let zero_point_value= zero_point_vec[0]`:`let zero_point_value = ${E.getByOffset("0")}`:_?l?`
                let zero_point_index = ${I.indicesGet("output_indices","uniforms.axis")};
                let zero_point_input = ${E.getByOffset("zero_point_index / 4")};
                let zero_point_vec =  ${a?"unpack4xI8(zero_point_input)":"unpack4xU8(zero_point_input)"};
                let zero_point_value = zero_point_vec[zero_point_index % 4]`:`
                let zero_point_index = ${I.indicesGet("output_indices","uniforms.axis")};
                let zero_point_value = ${E.getByOffset("zero_point_index")};`:l?`
                let zero_point_offset = ${k.indicesToOffset("scale_indices")};
                let zero_point_input = ${E.getByOffset("zero_point_offset / 4")};
                let zero_point_vec = ${a?"unpack4xI8(zero_point_input)":"unpack4xU8(zero_point_input)"};
                let zero_point_value = zero_point_vec[zero_point_offset % 4];`:`let zero_point_value = ${E.getByIndices("scale_indices")};`:`let zero_point_value = ${l?a?"i32":"u32":S.type.value}(0);`};
      // Compute and write output
      ${I.setByOffset("global_idx",`${I.type.value}(x_value - zero_point_value) * scale_value`)};
      }`};return{name:"DequantizeLinear",shaderCache:{hint:t.cacheKey,inputDependencies:E?["rank","rank","rank"]:["rank","rank"]},getShaderSource:U,getRunData:()=>({outputs:[{dims:n,dataType:s}],dispatchGroup:{x:Math.ceil(o/$/64),y:1,z:1},programUniforms:z})}},Q3=(e,t)=>{rm(e.inputs,t),e.compute(im(e.inputs,t))},J3=e=>be({axis:e.axis,blockSize:e.blockSize})}),nm,am,e_,G4=L(()=>{Jt(),se(),ce(),nm=(e,t,r)=>{let i=e===t,a=e<t&&r<0,n=e>t&&r>0;if(i||a||n)throw new Error("Range these inputs' contents are invalid.")},am=(e,t,r,i)=>{let a=Math.abs(Math.ceil((t-e)/r)),n=[a],s=a,o=[{type:12,data:s},{type:i,data:e},{type:i,data:r},...J(n)],l=d=>{let p=K("output",i,n.length),h=p.type.value,f=[{name:"outputSize",type:"u32"},{name:"start",type:h},{name:"delta",type:h}];return`
        ${d.registerUniforms(f).declareVariables(p)}
        ${d.mainStart()}
        ${d.guardAgainstOutOfBoundsWorkgroupSizes("uniforms.outputSize")}
        output[global_idx] = uniforms.start + ${h}(global_idx) * uniforms.delta;
      }`};return{name:"Range",shaderCache:{hint:`${i}`},getShaderSource:l,getRunData:()=>({outputs:[{dims:n,dataType:i}],dispatchGroup:{x:Math.ceil(s/64)},programUniforms:o})}},e_=e=>{let t=0,r=0,i=0;e.inputs[0].dataType===6?(t=e.inputs[0].getInt32Array()[0],r=e.inputs[1].getInt32Array()[0],i=e.inputs[2].getInt32Array()[0]):e.inputs[0].dataType===1&&(t=e.inputs[0].getFloat32Array()[0],r=e.inputs[1].getFloat32Array()[0],i=e.inputs[2].getFloat32Array()[0]),Ee.webgpu.validateInputContent&&nm(t,r,i),e.compute(am(t,r,i,e.inputs[0].dataType),{inputs:[]})}}),sm,zo,Ro,om,t_,r_,q4=L(()=>{se(),de(),Ve(),ce(),sm=(e,t,r,i)=>{if(e!=="none"&&i!=="i32"&&i!=="u32"&&i!=="f32")throw new Error(`Input ${i} is not supported with reduction ${e}.`);let a=`{
                var oldValue = 0;
                loop {
                  let newValueF32 =`,n=`;
                  let newValue = bitcast<i32>(newValueF32);
                  let res = atomicCompareExchangeWeak(&${t}, oldValue, newValue);
                  if res.exchanged {
                    break;
                  }
                  oldValue = res.old_value;
                }
              }`;switch(e){case"none":return`${t}=${r};`;case"add":return i==="i32"||i==="u32"?`atomicAdd(&${t}, bitcast<${i}>(${r}));`:`
              ${a}bitcast<${i}>(oldValue) + (${r})${n}`;case"max":return i==="i32"||i==="u32"?`atomicMax(&${t}, bitcast<${i}>(${r}));`:`
                ${a}max(bitcast<f32>(oldValue), (${r}))${n}`;case"min":return i==="i32"||i==="u32"?`atomicMin(&${t}, bitcast<${i}>(${r}));`:`${a}min(bitcast<${i}>(oldValue), (${r}))${n}`;case"mul":return`${a}(bitcast<${i}>(oldValue) * (${r}))${n}`;default:throw new Error(`Reduction ${e} is not supported.`)}},zo=(e,t)=>`${e===1?`
    let element_count_dim = uniforms.output_strides;
    let dim_value = uniforms.output_shape;`:`
    let element_count_dim = uniforms.output_strides[${t?"i - indices_start":"i"}];
    let dim_value = uniforms.output_shape[${t?"i - indices_start":"i"} + uniforms.last_index_dimension];`}
    
    if (index >= 0) {
      if (index >= i32(dim_value)) {
        index = i32(dim_value - 1);
      }
    } else {
      if (index < -i32(dim_value)) {
        index = 0;
      } else {
        index += i32(dim_value);
      }
    }
    data_offset += u32((u32(index) * element_count_dim));`,Ro=(e,t,r)=>`for (var i = 0u; i < uniforms.num_updates_elements; i++) {
        let value = updates[uniforms.num_updates_elements * ${r?"global_idx":"idx"} + i];
        ${sm(e.reduction,"output[data_offset + i]","value",t)}
      }`,om=(e,t)=>{let r=e[0].dims,i=e[1].dims,a=r,n=1,s=Math.ceil(O.size(i)/n),o=i[i.length-1],l=O.sizeFromDimension(r,o),d=O.sizeFromDimension(i,0)/o,p=[{type:12,data:s},{type:12,data:o},{type:12,data:l},...J(e[1].dims,e[2].dims,a)],h=f=>{let g=M("indices",e[1].dataType,e[1].dims.length),_=M("updates",e[2].dataType,e[2].dims.length,n),b=t.reduction!=="none"&&t.reduction!==""?Cg("output",e[0].dataType,a.length):K("output",e[0].dataType,a.length,n);return`
      ${f.registerUniform("output_size","u32").registerUniform("last_index_dimension","u32").registerUniform("num_updates_elements","u32").declareVariables(g,_,b)}
      ${f.mainStart()}
        ${f.guardAgainstOutOfBoundsWorkgroupSizes("uniforms.output_size")}
  var hasDuplicates = false;
  if (${t.reduction==="none"}) {
    for (var i = 0; i < ${d}; i = i + 1) {
      for (var j = i + 1; j < ${d}; j = j + 1) {
        var index_i = i32(indices[i].x);
        var index_j = i32(indices[j].x);
        if (index_i == index_j) {
          hasDuplicates = true;
          break;
        }
      }
      if (hasDuplicates) {
        break;
      }
    }
  }

  if (${t.reduction==="none"} && hasDuplicates) {
    if (global_idx != 0u) {
      return;
    }
    // Process each index-update pair individually when duplicates exist
    for (var idx = 0u; idx < ${d}u; idx++) {
      var data_offset = 0u;
      for (var i = 0u; i < uniforms.last_index_dimension; i++) {
        var index = i32(indices[idx * uniforms.last_index_dimension + i].x);
        ${zo(r.length,!1)}
      }
      ${Ro(t,b.type.value,!1)}
    }
    return;
  }

  var data_offset = 0u;
  var indices_start = uniforms.last_index_dimension * global_idx;
  var indices_end = indices_start + uniforms.last_index_dimension;
  for (var i = indices_start; i < indices_end; i++) {
    var index = i32(indices[i].x);
    ${zo(r.length,!0)}
  }
  ${Ro(t,b.type.value,!0)}
  }`};return{name:"ScatterND",shaderCache:{hint:`${t.cacheKey}_${t.reduction}`,inputDependencies:["rank","rank"]},getRunData:()=>({outputs:[{dims:a,dataType:e[0].dataType}],dispatchGroup:{x:Math.ceil(s/64)},programUniforms:p}),getShaderSource:h}},t_=e=>be({reduction:e.reduction}),r_=(e,t)=>{e.compute(om(e.inputs,t),{inputs:[e.inputs[1],e.inputs[2]],outputs:[]})}}),um,lm,dm,Bo,cm,pm,hm,fm,mm,gm,_m,ym,Mo,bm,wm,$m,vm,xm,i_,n_,H4=L(()=>{se(),de(),Ve(),ce(),um=(e,t)=>{if(e.every(r=>r>0||(()=>{throw new Error("Resize requires scales input values to be positive")})),e.length>0){if(t.mode==="linear"){if(!(e.length===2||e.length===3||e.length===4&&e[0]===1&&e[1]===1||e.length===4&&e[0]===1&&e[3]===1||e.length===5&&e[0]===1&&e[1]===1))throw new Error(`For linear mode, Resize requires scales to be 2D, 3D, 4D with either two outermost or one innermost and
            one outermost scale values equal to 1, or 5D with two outermost scale values equal to 1`)}else if(t.mode==="cubic"&&!(e.length===2||e.length===4&&e[0]===1&&e[1]===1||e.length===4&&e[0]===1&&e[3]===1))throw new Error("Resize requires scales input size to be 2 or 4 for cubic mode")}},lm=(e,t,r)=>{t.every(a=>a>=0&&a<r||(()=>{throw new Error("Resize requires axes input values to be positive and less than rank")}));let i=new Array(r).fill(1);return t.forEach((a,n)=>i[a]=e[n]),i},dm=(e,t,r,i,a,n)=>{let[s,o,l]=r>10?[1,2,3]:[-1,e.length>1?1:-1,-1],d=e[0].dims.length;if(s>0&&e.length>s&&e[s].dims.length>0)e[s].getFloat32Array().forEach(p=>n.push(p));else if(t.coordinateTransformMode==="tf_crop_and_resize")throw new Error("Resize requires RoI input to be specified when coordinateTransformMode is tfCropAndResize");if(o>0&&e.length>o&&e[o].dims.length===1&&e[o].dims[0]>0){if(e[o].getFloat32Array().forEach(p=>i.push(p)),i.length!==0&&i.length!==d&&r>=18&&i.length!==t.axes.length)throw new Error("Resize requires scales input size to be same as input rank or axes size for opset 18 and up");um(i,t),t.axes.length>0&&lm(i,t.axes,d).forEach((p,h)=>i[h]=p)}if(l>0&&e.length>l&&e[l].dims.length===1&&e[l].dims[0]>0&&(e[l].getBigInt64Array().forEach(p=>a.push(Number(p))),a.length!==0&&a.length!==d&&r>=18&&a.length!==t.axes.length))throw new Error("Resize requires sizes input size to be same as input rank or axes size for opset 18 and up");if(t.axes.length>0){if(i.length!==0&&i.length!==t.axes.length)throw new Error('Resize requires "scales" input size to be of axes rank when axes attributes is specified');if(a.length!==0&&a.length!==t.axes.length)throw new Error('Resize requires "sizes" input size to be of rank axes rank when axes attributes is specified')}if(typeof i<"u"&&typeof a<"u"&&i.length>0&&a.length>d)throw new Error("Resize requires only of scales or sizes to be specified")},Bo=(e,t,r,i)=>`
  // The whole part and the fractional part are calculated separately due to inaccuracy of floating
  // point division. As an example, f32(21) / f32(7) may evaluate to 2.99... instead of 3, causing an
  // offset-by-one error later in floor().
  let big = (${e}) * (${t});
  let whole = ${i}(big / (${r}));
  let fract = ${i}(big % (${r})) / ${i}(${r});
  return whole + fract;
`,cm=(e,t)=>`fn getOriginalCoordinateFromResizedCoordinate(xResized: u32, xScale: f32, lengthResized: u32,
     lengthOriginal: u32, roiStart: f32, roiEnd: f32) -> ${t} { `+(()=>{switch(e){case"asymmetric":return`
          if (xScale < 1.0 || floor(xScale) != xScale) {
            return ${t}(xResized) / ${t}(xScale);
          } else {
            ${Bo("xResized","lengthOriginal","lengthResized",t)}
          }
        `;case"pytorch_half_pixel":return`if (lengthResized > 1) {
                    return (${t}(xResized) + 0.5) / ${t}(xScale) - 0.5;
                  } else {
                    return 0.0;
                  }`;case"tf_half_pixel_for_nn":return`return (${t}(xResized) + 0.5) / ${t}(xScale);`;case"align_corners":return`if (lengthResized == 1) {
                    return 0.0;
                  } else {
                    ${Bo("xResized","lengthOriginal - 1","lengthResized - 1",t)}
                  }`;case"tf_crop_and_resize":return`if (lengthResized > 1) {
                    return ${t}(roiStart) * ${t}(lengthOriginal - 1) +
                        (${t}(xResized) * ${t}(roiEnd - roiStart) * ${t}(lengthOriginal - 1)) /
                        ${t}(lengthResized - 1);
                  } else {
                    return 0.5 * ${t}(roiStart + roiEnd) * ${t}(lengthOriginal - 1);
                  }`;case"half_pixel_symmetric":return`const outputWidth = ${t}xScale * ${t}(lengthResized);
                  const adjustment = ${t}(lengthResized) / outputWidth;
                  const center = ${t}(lengthOriginal) / 2;
                  const offset = center * (1 - adjustment);
                  return offset + ((${t}(xResized) + 0.5) / ${t}(xScale)) - 0.5;`;case"half_pixel":return`return ((${t}(xResized) + 0.5) / ${t}(xScale)) - 0.5;`;default:throw new Error(`Coordinate transform mode ${e} is not supported`)}})()+"}",pm=(e,t,r)=>`fn getNearestPixelFromOriginal(xOriginal: ${r}, isDownSample: bool) -> ${r} {`+(()=>{switch(e){case"round_prefer_ceil":return"if (fract(xOriginal) == 0.5) {             return ceil(xOriginal);           } else {             return round(xOriginal);           }";case"floor":return"return floor(xOriginal);";case"ceil":return"return ceil(xOriginal);";case"round_prefer_floor":return"if (fract(xOriginal) == 0.5) {                     return floor(xOriginal);                   } else {                     return round(xOriginal);                   }";case"simple":default:if(t<11)return"if (isDownSample)                     {                       return ceil(xOriginal);                     } else {                       return xOriginal;                     }";throw new Error(`Nearest mode ${e} is not supported`)}})()+"}",hm=(e,t,r)=>{let i=new Array(r).fill(0).concat(new Array(r).fill(1)),a=e.length===0?i:e.slice();return t.length>0?(t.forEach((n,s)=>{i[n]=a[s],i[s+r]=a[t.length+s]}),i):a},fm=(e,t,r,i)=>{let a=[];if(r.length>0)if(i.length>0){if(e.forEach(n=>a.push(n)),Math.max(...i)>e.length)throw new Error("axes is out of bound");i.forEach((n,s)=>a[n]=r[s])}else r.forEach(n=>a.push(n));else{if(t.length===0)throw new Error("Resize requires either scales or sizes.");a=e.map((n,s)=>Math.round(n*t[s]))}return a},mm=(e,t,r)=>{let i=(()=>{switch(r.keepAspectRatioPolicy){case"not_larger":return r.axes.length>0?Math.min(...r.axes.map(n=>t[n]),Number.MAX_VALUE):Math.min(...t,Number.MAX_VALUE);case"not_smaller":return r.axes.length>0?Math.max(...r.axes.map(n=>t[n]),Number.MIN_VALUE):Math.max(...t,Number.MIN_VALUE);default:throw new Error(`Keep aspect ratio policy ${r.keepAspectRatioPolicy} is not supported`)}})();t.fill(1,0,t.length);let a=e.slice();return r.axes.length>0?(r.axes.forEach(n=>t[n]=i),r.axes.forEach(n=>a[n]=Math.round(e[n]*t[n]))):(t.fill(i,0,t.length),a.forEach((n,s)=>a[s]=Math.round(n*t[s]))),a},gm=(e,t,r,i,a)=>`
    fn calculateOriginalIndicesFromOutputIndices(output_indices: ${e.type.indices}) -> array<${e.type.value}, ${r.length}> {
      var original_indices: array<${e.type.value}, ${r.length}>;
      for (var i:u32 = 0; i < ${r.length}; i++) {
        var output_index = ${e.indicesGet("output_indices","i")};
        var scale = ${Z("uniforms.scales","i",i)};
        var roi_low = ${Z("uniforms.roi","i",a)};
        var roi_hi = ${Z("uniforms.roi",`i + ${t.length}`,a)};
        if (scale == 1.0) {
          original_indices[i] = ${e.type.value}(output_index);
        } else {
          var input_shape_i = ${Z("uniforms.input_shape","i",t.length)};
          var output_shape_i = ${Z("uniforms.output_shape","i",r.length)};
          original_indices[i] = getOriginalCoordinateFromResizedCoordinate(output_index, scale, output_shape_i,
                                                                           input_shape_i, roi_low, roi_hi);
        }
      }
      return original_indices;
    }`,_m=(e,t,r,i,a,n,s)=>`
    fn calculateInputIndicesFromOutputIndices(output_indices: ${t.type.indices}) -> ${e.type.indices} {
      var input_indices: ${e.type.indices};
      for (var i:u32 = 0; i < ${i.length}; i++) {
        var output_index = ${t.indicesGet("output_indices","i")};
        var input_index: u32;
        var scale = ${Z("uniforms.scales","i",a)};
        if (scale == 1.0) {
          input_index = output_index;
        } else {
          var roi_low = ${Z("uniforms.roi","i",n)};
          var roi_hi = ${Z("uniforms.roi",`i + ${r.length}`,n)};
          var input_shape_i = ${Z("uniforms.input_shape","i",r.length)};
          var output_shape_i = ${Z("uniforms.output_shape","i",i.length)};
          var original_idx = getOriginalCoordinateFromResizedCoordinate(output_index, scale, output_shape_i,
                                                                        input_shape_i, roi_low, roi_hi);
          if (!${s} || (original_idx >= 0 && original_idx < ${t.type.value}(input_shape_i))) {
            if (original_idx < 0) {
              input_index = 0;
            } else if (original_idx > ${t.type.value}(input_shape_i - 1)) {
              input_index = input_shape_i - 1;
            } else {
              input_index = u32(getNearestPixelFromOriginal(original_idx, scale < 1));
            }
          } else {
            input_index = u32(original_idx);
          }
        }
        ${e.indicesSet("input_indices","i","input_index")}
      }
      return input_indices;
    }`,ym=(e,t)=>`
    fn checkInputIndices(input_indices: ${e.type.indices}) -> bool {
      for (var i:u32 = 0; i < ${t.length}; i++) {
        var input_index = ${e.indicesGet("input_indices","i")};
        if (input_index < 0 || input_index >= ${Z("uniforms.input_shape","i",t.length)}) {
          return false;
        }
      }
      return true;
    }`,Mo=(e,t,r,i)=>e.rank>i?`
    ${e.indicesSet("input_indices",t,"channel")};
    ${e.indicesSet("input_indices",r,"batch")};
`:"",bm=(e,t,r,i,a)=>{let[n,s,o,l]=r.length===2?[-1,0,1,-1]:[0,2,3,1],d=e.type.value;return`
    fn getInputValue(batch: u32, channel: u32, row: u32, col: u32) -> ${d} {
      var input_indices: ${e.type.indices};
      ${e.indicesSet("input_indices",s,`max(0, min(row, ${r[s]} - 1))`)};
      ${e.indicesSet("input_indices",o,`max(0, min(col, ${r[o]} - 1))`)};
      ${Mo(e,l,n,2)}
      return ${e.getByIndices("input_indices")};
    }

    fn bilinearInterpolation(output_indices: ${t.type.indices}) -> ${d} {
      var originalIndices = calculateOriginalIndicesFromOutputIndices(output_indices);
      var row:${d} = originalIndices[${s}];
      var col:${d} = originalIndices[${o}];
      ${i?`if (row < 0 || row > (${r[s]} - 1) || col < 0 || col > (${r[o]} - 1)) {
        return ${a};
      }`:""};
      row = max(0, min(row, ${r[s]} - 1));
      col = max(0, min(col, ${r[o]} - 1));
      var row1: u32 = u32(row);
      var col1: u32 = u32(col);
      var row2: u32 = u32(row + 1);
      var col2: u32 = u32(col + 1);
      var channel: u32 = ${r.length>2?`u32(originalIndices[${l}])`:"0"};
      var batch: u32 =  ${r.length>2?`u32(originalIndices[${n}])`:"0"};
      var x11: ${d} = getInputValue(batch, channel, row1, col1);
      var x12: ${d} = getInputValue(batch, channel, row1, col2);
      var x21: ${d} = getInputValue(batch, channel, row2, col1);
      var x22: ${d} = getInputValue(batch, channel, row2, col2);
      var dx1: ${d} = abs(row - ${d}(row1));
      var dx2: ${d} = abs(${d}(row2) - row);
      var dy1: ${d} = abs(col - ${d}(col1));
      var dy2: ${d} = abs(${d}(col2) - col);
      if (row1 == row2) {
        dx1 = 0.5;
        dx2 = 0.5;
      }
      if (col1 == col2) {
        dy1 = 0.5;
        dy2 = 0.5;
      }
      return (x11 * dx2 * dy2 + x12 * dx2 * dy1 + x21 * dx1 * dy2 + x22 * dx1 * dy1);
    }`},wm=(e,t,r,i,a,n,s,o,l,d)=>{let p=r.length===2,[h,f]=p?[0,1]:[2,3],g=e.type.value,_=b=>{let x=b===h?"row":"col";return`
      fn ${x}CubicInterpolation(input_indices: ${e.type.indices}, output_indices: ${t.type.indices}) -> ${g} {
        var output_index = ${t.indicesGet("output_indices",b)};
        var originalIdx: ${g} = getOriginalCoordinateFromResizedCoordinate(output_index, ${a[b]},
        ${i[b]}, ${r[b]}, ${n[b]}, ${n[b]} + ${r.length});
        var fractOriginalIdx: ${g} = originalIdx - floor(originalIdx);
        var coefs = getCubicInterpolationCoefs(fractOriginalIdx);

        if (${o} && (originalIdx < 0 || originalIdx > (${r[b]} - 1))) {
          return ${l};
        }
        var data: array<${g}, 4> = array<${g}, 4>(0.0, 0.0, 0.0, 0.0);
        for (var i: i32 = -1; i < 3; i++) {
          var ${x}: ${g} = originalIdx + ${g}(i);
          if (${x} < 0 || ${x} >= ${r[b]}) {
            ${d?`coefs[i + 1] = 0.0;
                        continue;`:o?`return ${l};`:`${x} = max(0, min(${x}, ${r[b]} - 1));`};
          }
        var input_indices_copy: ${e.type.indices} = input_indices;
          ${e.indicesSet("input_indices_copy",b,`u32(${x})`)};
          data[i + 1] = ${b===h?e.getByIndices("input_indices_copy"):"rowCubicInterpolation(input_indices_copy, output_indices)"};
        }
        return cubicInterpolation1D(data, coefs);
      }`};return`
    ${_(h)};
    ${_(f)};
  fn getCubicInterpolationCoefs(s: ${g}) -> array<${g}, 4> {
    var absS = abs(s);
    var coeffs: array<${g}, 4> = array<${g}, 4>(0.0, 0.0, 0.0, 0.0);
    var oneMinusAbsS: ${g} = 1.0 - absS;
    var twoMinusAbsS: ${g} = 2.0 - absS;
    var onePlusAbsS: ${g} = 1.0 + absS;
    coeffs[0] = ((${s} * onePlusAbsS - 5 * ${s}) * onePlusAbsS + 8 * ${s}) * onePlusAbsS - 4 * ${s};
    coeffs[1] = ((${s} + 2) * absS - (${s} + 3)) * absS * absS + 1;
    coeffs[2] = ((${s} + 2) * oneMinusAbsS - (${s} + 3)) * oneMinusAbsS * oneMinusAbsS + 1;
    coeffs[3] = ((${s} * twoMinusAbsS - 5 * ${s}) * twoMinusAbsS + 8 * ${s}) * twoMinusAbsS - 4 * ${s};
    return coeffs;
  }

  fn cubicInterpolation1D(x: array<${g}, 4>, coefs: array<${g}, 4>) -> ${g} {
    var coefsSum: ${g} = coefs[0] + coefs[1] + coefs[2] + coefs[3];
    return (x[0] * coefs[0] + x[1] * coefs[1]+ x[2] * coefs[2]+ x[3] * coefs[3]) / coefsSum;
  }

  fn bicubicInterpolation(output_indices: ${t.type.indices}) -> ${g} {
    var input_indices: ${e.type.indices} = output_indices;
    return colCubicInterpolation(input_indices, output_indices);
  }
    `},$m=(e,t,r,i,a)=>{let[n,s,o,l,d]=r.length===3?[-1,0,1,2,-1]:[0,2,3,4,1],p=e.type.value;return`
    fn getInputValue(batch: u32, channel: u32, depth:u32, height: u32, width: u32) -> ${p} {
      var input_indices: ${e.type.indices};
      ${e.indicesSet("input_indices",s,`max(0, min(depth, ${r[s]} - 1))`)};
      ${e.indicesSet("input_indices",o,`max(0, min(height, ${r[o]} - 1))`)};
      ${e.indicesSet("input_indices",l,`max(0, min(width, ${r[l]} - 1))`)};
      ${Mo(e,d,n,3)}
      return ${e.getByIndices("input_indices")};
    }

    fn trilinearInterpolation(output_indices: ${t.type.indices}) -> ${p} {
      var originalIndices = calculateOriginalIndicesFromOutputIndices(output_indices);
      var depth:${p} = originalIndices[${s}];
      var height:${p} = originalIndices[${o}];
      var width:${p} = originalIndices[${l}];
      ${i?`if (depth < 0 || depth > (${r[s]} - 1) || height < 0 || height > (${r[o]} - 1) || width < 0 || (width > ${r[l]} - 1)) {
      return ${a};
        }`:""};

    depth = max(0, min(depth, ${r[s]} - 1));
      height = max(0, min(height, ${r[o]} - 1));
      width = max(0, min(width, ${r[l]} - 1));
      var depth1: u32 = u32(depth);
      var height1: u32 = u32(height);
      var width1: u32 = u32(width);
      var depth2: u32 = u32(depth + 1);
      var height2: u32 = u32(height + 1);
      var width2: u32 = u32(width + 1);
      var channel: u32 = ${r.length>3?`u32(originalIndices[${d}])`:"0"};
      var batch: u32 =  ${r.length>3?`u32(originalIndices[${n}])`:"0"};

      var x111: ${p} = getInputValue(batch, channel, depth1, height1, width1);
      var x112: ${p} = getInputValue(batch, channel, depth1, height1, width2);
      var x121: ${p} = getInputValue(batch, channel, depth1, height2, width1);
      var x122: ${p} = getInputValue(batch, channel, depth1, height2, width2);
      var x211: ${p} = getInputValue(batch, channel, depth2, height1, width1);
      var x212: ${p} = getInputValue(batch, channel, depth2, height1, width2);
      var x221: ${p} = getInputValue(batch, channel, depth2, height2, width1);
      var x222: ${p} = getInputValue(batch, channel, depth2, height2, width2);
      var dx1: ${p} = abs(depth - ${p}(depth1));
      var dx2: ${p} = abs(${p}(depth2) - depth);
      var dy1: ${p} = abs(height - ${p}(height1));
      var dy2: ${p} = abs(${p}(height2) - height);
      var dz1: ${p} = abs(width - ${p}(width1));
      var dz2: ${p} = abs(${p}(width2) - width);
      if (depth1 == depth2) {
        dx1 = 0.5;
        dx2 = 0.5;
      }
      if (height1 == height2) {
        dy1 = 0.5;
        dy2 = 0.5;
      }
      if (width1 == width2) {
        dz1 = 0.5;
        dz2 = 0.5;
      }
      return (x111 * dx2 * dy2 * dz2 + x112 * dx2 * dy2 * dz1 + x121 * dx2 * dy1 *dz2 + x122 * dx2 * dy1 * dz1 +
              x211 * dx1 * dy2 * dz2 + x212 * dx1 * dy2 * dz1 + x221 * dx1 * dy1 *dz2 + x222 * dx1 * dy1 * dz1);
    }`},vm=(e,t,r,i,a,n)=>{let s=e.dims,o=hm(n,t.axes,s.length),l=fm(s,i,a,t.axes),d=i.slice();i.length===0&&(d=s.map((w,S)=>w===0?1:l[S]/w),t.keepAspectRatioPolicy!=="stretch"&&(l=mm(s,d,t)));let p=K("output",e.dataType,l.length),h=M("input",e.dataType,s.length),f=O.size(l),g=s.length===l.length&&s.every((w,S)=>w===l[S]),_=t.coordinateTransformMode==="tf_crop_and_resize",b=t.extrapolationValue,x=h.type.value,$=w=>`
      ${g?"":`
      ${cm(t.coordinateTransformMode,x)};
      ${(()=>{switch(t.mode){case"nearest":return`
              ${ym(h,s)};
              ${pm(t.nearestMode,r,x)};
              ${_m(h,p,s,l,d.length,o.length,_)};
              `;case"linear":return`
              ${gm(p,s,l,d.length,o.length)};
              ${(()=>{if(s.length===2||s.length===4)return`${bm(h,p,s,_,b)}`;if(s.length===3||s.length===5)return`${$m(h,p,s,_,b)}`;throw Error("Linear mode only supports input dims 2, 3, 4 and 5 are supported in linear mode.")})()};
            `;case"cubic":return`
            ${(()=>{if(s.length===2||s.length===4)return`${wm(h,p,s,l,d,o,t.cubicCoeffA,_,t.extrapolationValue,t.excludeOutside)}`;throw Error("Cubic mode only supports input dims 2 and 4 are supported in linear mode.")})()};
            `;default:throw Error("Invalid resize mode")}})()};
      `}
      ${w.registerUniform("output_size","u32").registerUniform("scales","f32",d.length).registerUniform("roi","f32",o.length).declareVariables(h,p)}
      ${w.mainStart()}
        ${w.guardAgainstOutOfBoundsWorkgroupSizes("uniforms.output_size")}
        ${g?"output[global_idx] = input[global_idx];":`
        let output_indices = ${p.offsetToIndices("global_idx")};
        var input_indices: ${h.type.indices};
        ${(()=>{switch(t.mode){case"nearest":return`input_indices = calculateInputIndicesFromOutputIndices(output_indices);
                if (checkInputIndices(input_indices)) {
                  output[global_idx] = ${h.getByIndices("input_indices")};
                } else {
                  output[global_idx] = ${t.extrapolationValue};
                }`;case"linear":return`output[global_idx] = ${s.length===2||s.length===4?"bilinearInterpolation":"trilinearInterpolation"}(output_indices);`;case"cubic":return"output[global_idx] = bicubicInterpolation(output_indices);";default:throw Error(`Unsupported resize mode: ${t.mode}`)}})()};
`}
      }`;return{name:"Resize",shaderCache:{hint:`${t.cacheKey}|${r}|${d.length>0?t.mode==="cubic"?d:d.length:""}|${a.length>0?a:""}|${o.length>0?o:""}|${g}|${t.mode==="nearest"?s.length:s}`,inputDependencies:["rank"]},getShaderSource:$,getRunData:()=>({outputs:[{dims:l,dataType:e.dataType}],dispatchGroup:{x:Math.ceil(f/64)},programUniforms:[{type:12,data:f},{type:1,data:d},{type:1,data:o},...J(s,l)]})}},xm=e=>{let t=e.customDataBuffer;return new Uint32Array(t,t.byteOffset,1)[0]},i_=(e,t)=>{let r=[],i=[],a=[],n=xm(e);if(t.antialias!==0)throw Error("Only default value (0) for Antialias attribute is supported");dm(e.inputs,t,n,r,i,a),e.compute(vm(e.inputs[0],t,n,r,i,a),{inputs:[0]})},n_=e=>{let t=e.antialias,r=e.axes,i=e.coordinateTransformMode,a=e.cubicCoeffA,n=e.excludeOutside!==0,s=e.extrapolationValue,o=e.keepAspectRatioPolicy,l=e.mode,d=e.nearestMode===""?"simple":e.nearestMode;return be({antialias:t,axes:r,coordinateTransformMode:i,cubicCoeffA:a,excludeOutside:n,extrapolationValue:s,keepAspectRatioPolicy:o,mode:l,nearestMode:d})}}),km,Sm,a_,j4=L(()=>{se(),de(),ce(),km=e=>{if(!e||e.length<3)throw new Error("layerNorm requires at least 3 inputs.");let t=e[0],r=e[1],i=e[2];if(t.dataType!==r.dataType||t.dataType!==i.dataType)throw new Error("All inputs must have the same data type");if(t.dims.length!==3&&t.dims.length!==2)throw new Error("Input must be 2D or 3D");if(r.dims.length!==3&&r.dims.length!==2)throw new Error("Skip must be 2D or 3D");let a=t.dims[t.dims.length-1],n=t.dims[t.dims.length-2];if(r.dims[r.dims.length-1]!==a)throw new Error("Skip must have the same hidden size as input");if(r.dims[r.dims.length-2]!==n)throw new Error("Skip must have the same sequence length as input");if(i.dims.length!==1)throw new Error("Gamma must be 1D");if(i.dims[i.dims.length-1]!==a)throw new Error("Gamma must have the same hidden size as input");if(e.length>3){let s=e[3];if(s.dims.length!==1)throw new Error("Beta must be 1D");if(s.dims[s.dims.length-1]!==a)throw new Error("Beta must have the same hidden size as input")}if(e.length>4){let s=e[4];if(s.dims.length!==1)throw new Error("Bias must be 1D");if(s.dims[s.dims.length-1]!==a)throw new Error("Bias must have the same hidden size as input")}},Sm=(e,t,r,i)=>{let a=t.simplified,n=e[0].dims,s=O.size(n),o=n,l=s,d=n.slice(-1)[0],p=i?n.slice(0,-1).concat(1):[],h=!a&&e.length>3,f=e.length>4,g=i&&r>1,_=i&&r>2,b=r>3,x=64,$=Ne(d),w=[{type:12,data:l},{type:12,data:$},{type:12,data:d},{type:1,data:t.epsilon}],S=E=>{let I=[{name:"output_size",type:"u32"},{name:"components",type:"u32"},{name:"hidden_size",type:"u32"},{name:"epsilon",type:"f32"}],A=[M("x",e[0].dataType,e[0].dims,$),M("skip",e[1].dataType,e[1].dims,$),M("gamma",e[2].dataType,e[2].dims,$)];h&&A.push(M("beta",e[3].dataType,e[3].dims,$)),f&&A.push(M("bias",e[4].dataType,e[4].dims,$)),A.push(K("output",e[0].dataType,o,$)),g&&A.push(K("mean_output",1,p)),_&&A.push(K("inv_std_output",1,p)),b&&A.push(K("input_skip_bias_sum",e[0].dataType,o,$));let C=Je(e[0].dataType),z=Je(1,$);return`

      ${E.registerUniforms(I).declareVariables(...A)}
      var<workgroup> sum_shared : array<${z}, ${x}>;
      var<workgroup> sum_squared_shared : array<${z}, ${x}>;

      ${E.mainStart([x,1,1])}
        let ix = local_id.x;
        let iy = global_id.x / ${x};

        let hidden_size_vectorized: u32 = uniforms.hidden_size / uniforms.components;
        var stride = hidden_size_vectorized / ${x};
        let offset = ix * stride + iy * hidden_size_vectorized;
        let offset1d = stride * ix;
        if (ix == ${x-1}) {
          stride = hidden_size_vectorized - stride * ix;
        }
        for (var i: u32 = 0; i < stride; i++) {
          let skip_value = skip[offset + i];
          let bias_value = ${f?"bias[offset1d + i]":C+"(0.0)"};
          let input_value = x[offset + i];
          let value = input_value + skip_value + bias_value;
          ${b?"input_skip_bias_sum[offset + i] = value;":""}
          output[offset + i] = value;
          let f32_value = ${Oi(C,$,"value")};
          sum_shared[ix] += f32_value;
          sum_squared_shared[ix] += f32_value * f32_value;
        }
        workgroupBarrier();

        var reduce_size : u32 = ${x};
        for (var curr_size = reduce_size >> 1;  curr_size > 0; curr_size = reduce_size >> 1) {
          reduce_size = curr_size + (reduce_size & 1);
          if (ix < curr_size) {
            sum_shared[ix] += sum_shared[ix + reduce_size];
            sum_squared_shared[ix] += sum_squared_shared[ix + reduce_size];
          }
          workgroupBarrier();
        }

        let sum = sum_shared[0];
        let square_sum = sum_squared_shared[0];
        let mean = ${Gr("sum",$)} / f32(uniforms.hidden_size);
        let inv_std_dev = inverseSqrt(${Gr("square_sum",$)} / f32(uniforms.hidden_size) ${a?"":"- mean * mean"} + uniforms.epsilon);
        ${g?"mean_output[global_idx] = mean;":""}
        ${_?"inv_std_output[global_idx] = inv_std_dev;":""}

        for (var i: u32 = 0; i < stride; i++) {
          output[offset + i] = (output[offset + i] ${a?"":`- ${C}(mean)`}) *
            ${C}(inv_std_dev) * gamma[offset1d + i]
            ${h?"+ beta[offset1d + i]":""};
        }
      }`},k=[{dims:o,dataType:e[0].dataType}];return r>1&&k.push({dims:p,dataType:1}),r>2&&k.push({dims:p,dataType:1}),r>3&&k.push({dims:n,dataType:e[0].dataType}),{name:"SkipLayerNormalization",shaderCache:{hint:`${$};${g};${_};${b}`,inputDependencies:e.map((E,I)=>"type")},getShaderSource:S,getRunData:()=>({outputs:k,dispatchGroup:{x:Math.ceil(l/d)},programUniforms:w})}},a_=(e,t)=>{km(e.inputs);let r=[0];e.outputCount>1&&r.push(-3),e.outputCount>2&&r.push(-3),e.outputCount>3&&r.push(3),e.compute(Sm(e.inputs,t,e.outputCount,!1),{outputs:r})}}),Em,bn,Tm,No,Im,Am,s_,o_,K4=L(()=>{se(),de(),Ve(),ce(),Em=(e,t)=>{if(!e||e.length<1)throw new Error("too few inputs");if(t.axes.length!==0){if(t.axes.length!==t.starts.length||t.axes.length!==t.ends.length)throw new Error("axes, starts and ends must have the same length")}else if(t.starts.length!==t.ends.length)throw new Error("starts and ends must have the same length");e.slice(1).forEach((r,i)=>{if(e[i+1].dataType!==6&&e[i+1].dataType!==7)throw new Error(`Input ${i} must be an array of int32 or int64`)})},bn=(e,t)=>{let r=[];if(e.length>t)if(e[t].dataType===7)e[t].getBigInt64Array().forEach(i=>r.push(Number(i)));else if(e[t].dataType===6)e[t].getInt32Array().forEach(i=>r.push(Number(i)));else throw new Error(`Input ${t} must be an array of int32 or int64`);return r},Tm=(e,t)=>{if(e.length>1){let r=bn(e,1),i=bn(e,2),a=bn(e,3);return a.length===0&&(a=[...Array(e[0].dims.length).keys()]),be({starts:r,ends:i,axes:a})}else return t},No=(e,t,r,i,a)=>{let n=e;return e<0&&(n+=r[i[t]]),a[t]<0?Math.max(0,Math.min(n,r[i[t]]-1)):Math.max(0,Math.min(n,r[i[t]]))},Im=(e,t,r)=>`fn calculateInputIndices(output_indices: ${t.type.indices}) -> ${e.type.indices} {
          var input_indices: ${e.type.indices};
          var carry = 0u;
          for (var i = ${r.length}; i >= 0; i--) {
            let input_shape_i = ${Z("uniforms.input_shape","i",r.length)};
            let steps_i = ${Z("uniforms.steps","i",r.length)};
            let signs_i = ${Z("uniforms.signs","i",r.length)};
            let starts_i = ${Z("uniforms.starts","i",r.length)};
            var output_index = ${t.indicesGet("output_indices","i")};
            var input_index = output_index * steps_i + starts_i + carry;
            carry = input_index / input_shape_i;
            input_index = input_index % input_shape_i;
            if (signs_i < 0) {
              input_index = input_shape_i - input_index - 1u + starts_i;
            }
            ${e.indicesSet("input_indices","i","input_index")};
          }
          return input_indices;
      }`,Am=(e,t)=>{let r=e[0].dims,i=O.size(r),a=t.axes.length>0?O.normalizeAxes(t.axes,r.length):[...Array(r.length).keys()],n=bn(e,4);n.forEach($=>$!==0||(()=>{throw new Error("step cannot be 0")})),n.length===0&&(n=Array(a.length).fill(1));let s=t.starts.map(($,w)=>No($,w,r,a,n)),o=t.ends.map(($,w)=>No($,w,r,a,n));if(a.length!==s.length||a.length!==o.length)throw new Error("start, ends and axes should have the same number of elements");if(a.length!==r.length)for(let $=0;$<r.length;++$)a.includes($)||(s.splice($,0,0),o.splice($,0,r[$]),n.splice($,0,1));let l=n.map($=>Math.sign($));n.forEach(($,w,S)=>{if($<0){let k=(o[w]-s[w])/$,E=s[w],I=E+k*n[w];s[w]=I,o[w]=E,S[w]=-$}});let d=r.slice(0);a.forEach(($,w)=>{d[$]=Math.ceil((o[$]-s[$])/n[$])});let p={dims:d,dataType:e[0].dataType},h=K("output",e[0].dataType,d.length),f=M("input",e[0].dataType,e[0].dims.length),g=O.size(d),_=[{name:"outputSize",type:"u32"},{name:"starts",type:"u32",length:s.length},{name:"signs",type:"i32",length:l.length},{name:"steps",type:"u32",length:n.length}],b=[{type:12,data:g},{type:12,data:s},{type:6,data:l},{type:12,data:n},...J(e[0].dims,d)],x=$=>`
      ${$.registerUniforms(_).declareVariables(f,h)}
        ${Im(f,h,r)}
        ${$.mainStart()}
          ${$.guardAgainstOutOfBoundsWorkgroupSizes("uniforms.outputSize")}
          let output_indices = ${h.offsetToIndices("global_idx")};
          let input_indices = calculateInputIndices(output_indices);
          ${h.setByOffset("global_idx",f.getByIndices("input_indices"))}
      }`;return{name:"Slice",shaderCache:{hint:`${l.length}_${s.length}_${n.length}`,inputDependencies:["rank"]},getShaderSource:x,getRunData:()=>({outputs:[p],dispatchGroup:{x:Math.ceil(i/64)},programUniforms:b})}},s_=(e,t)=>{Em(e.inputs,t);let r=Tm(e.inputs,t);e.compute(Am(e.inputs,r),{inputs:[0]})},o_=e=>{let t=e.starts,r=e.ends,i=e.axes;return be({starts:t,ends:r,axes:i})}}),Cm,Om,u_,l_,X4=L(()=>{se(),de(),Ve(),Hr(),ce(),Cm=e=>{if(!e||e.length!==1)throw new Error("Softmax op requires 1 input.")},Om=(e,t)=>{let r=e.inputs[0],i=r.dims,a=O.size(i),n=i.length,s=O.normalizeAxis(t.axis,n),o=s<i.length-1,l,d=[];o?(d=Array.from({length:n},(A,C)=>C),d[s]=n-1,d[n-1]=s,l=e.compute(Tt(r,d),{inputs:[r],outputs:[-1]})[0]):l=r;let p=l.dims,h=p[n-1],f=a/h,g=Ne(h),_=h/g,b=64;f===1&&(b=256);let x=(A,C)=>C===4?`max(max(${A}.x, ${A}.y), max(${A}.z, ${A}.w))`:C===2?`max(${A}.x, ${A}.y)`:C===3?`max(max(${A}.x, ${A}.y), ${A}.z)`:A,$=M("x",l.dataType,l.dims,g),w=K("result",l.dataType,l.dims,g),S=$.type.value,k=Je(l.dataType)==="f32"?`var threadMax = ${S}(-3.402823e+38f);`:`var threadMax = ${S}(-65504.0h);`,E=A=>`
      var<workgroup> rowMaxShared : ${S};
      var<workgroup> rowSumShared : ${S};
      var<workgroup> threadShared : array<${S}, ${b}>;

      fn getValue(row: i32, col: i32, row_stride: i32) -> ${S} {
        let index = row * row_stride + col;
        return x[index];
      }

      fn setValue(row: i32, col: i32, row_stride: i32, value: ${S}) {
        let index = row * row_stride + col;
        result[index] = value;
      }
      ${A.registerUniform("packedCols","i32").declareVariables($,w)}
      ${A.mainStart(b)}
        let gindex = i32(global_idx);
        let lindex = i32(local_idx);
        const wg = ${b};
        let row = gindex / wg;
        let cols = uniforms.packedCols;
        let row_stride : i32 = uniforms.packedCols;

        // find the rows max
        ${k}
        for (var col = lindex; col < cols; col += wg) {
          let value = getValue(row, col, row_stride);
          threadMax = max(threadMax, value);
        }
        if (lindex < cols) {
          threadShared[lindex] = threadMax;
        }
        workgroupBarrier();

        var reduceSize = min(cols, wg);
        for (var currSize = reduceSize >> 1;  currSize > 0; currSize = reduceSize >> 1) {
          reduceSize = currSize + (reduceSize & 1);
          if (lindex < currSize) {
            threadShared[lindex] = max(threadShared[lindex], threadShared[lindex + reduceSize]);
          }
          workgroupBarrier();
        }
        if (lindex == 0) {
          rowMaxShared = ${S}(${x("threadShared[0]",g)});
        }
        workgroupBarrier();

        // find the rows sum
        var threadSum = ${S}(0.0);
        for (var col = lindex; col < cols; col += wg) {
          let subExp = exp(getValue(row, col, row_stride) - rowMaxShared);
          threadSum += subExp;
        }
        threadShared[lindex] = threadSum;
        workgroupBarrier();

        for (var currSize = wg >> 1;  currSize > 0; currSize = currSize >> 1) {
          if (lindex < currSize) {
            threadShared[lindex] = threadShared[lindex] + threadShared[lindex + currSize];
          }
          workgroupBarrier();
        }
        if (lindex == 0) {
          rowSumShared = ${S}(${Gr("threadShared[0]",g)});
        }
        workgroupBarrier();

        // calculate final value for each element in the row
        for (var col = lindex; col < cols; col += wg) {
          let value = exp(getValue(row, col, row_stride) - rowMaxShared) / rowSumShared;
          setValue(row, col, row_stride, value);
        }
      }`,I=e.compute({name:"Softmax",shaderCache:{hint:`${g};${b}`,inputDependencies:["type"]},getRunData:()=>({outputs:[{dims:p,dataType:l.dataType}],dispatchGroup:{x:f},programUniforms:[{type:6,data:_}]}),getShaderSource:E},{inputs:[l],outputs:[o?-1:0]})[0];o&&e.compute(Tt(I,d),{inputs:[I]})},u_=(e,t)=>{Cm(e.inputs),Om(e,t)},l_=e=>be({axis:e.axis})}),Po,zm,Rm,Bm,d_,Z4=L(()=>{se(),de(),ce(),Po=e=>Array.from(e.getBigInt64Array(),Number),zm=e=>{if(!e||e.length!==2)throw new Error("Tile requires 2 inputs.");if(e[0].dataType!==1&&e[0].dataType!==10&&e[0].dataType!==6&&e[0].dataType!==12)throw new Error("Tile only support float, float16, int32, and uint32 data types");if(e[1].dataType!==7)throw new Error("Tile `repeats` input should be of int64 data type");if(e[1].dims.length!==1)throw new Error("Tile `repeats` input should be 1-D");if(Po(e[1]).length!==e[0].dims.length)throw new Error("Tile `repeats` input should have same number of elements as rank of input data tensor")},Rm=(e,t)=>{let r=[];for(let i=0;i<e.length;++i)r.push(e[i]*t[i]);return r},Bm=(e,t)=>{let r=e[0].dims,i=t??Po(e[1]),a=Rm(r,i),n=O.size(a),s=e[0].dataType,o=M("input",s,r.length),l=K("output",s,a.length),d=p=>`
      const inputShape = ${o.indices(...r)};
      ${p.registerUniform("output_size","u32").declareVariables(o,l)}
      ${p.mainStart()}
      ${p.guardAgainstOutOfBoundsWorkgroupSizes("uniforms.output_size")}
      let output_indices = ${l.offsetToIndices("global_idx")};
      var input_indices: ${o.type.indices};
      for (var i = 0; i < ${r.length}; i++) {
        let input_dim_i = ${o.indicesGet("uniforms.input_shape","i")};
        let input_dim_value = ${l.indicesGet("output_indices","i")}  % input_dim_i;

        ${o.indicesSet("input_indices","i","input_dim_value")}
      }
      ${l.setByOffset("global_idx",o.getByIndices("input_indices"))}
    }`;return{name:"Tile",shaderCache:{hint:`${i}`,inputDependencies:["rank"]},getRunData:()=>({outputs:[{dims:a,dataType:e[0].dataType}],dispatchGroup:{x:Math.ceil(n/64)},programUniforms:[{type:12,data:n},...J(e[0].dims,a)]}),getShaderSource:d}},d_=e=>{zm(e.inputs),e.compute(Bm(e.inputs),{inputs:[0]})}}),Mm,Nm,c_,Y4=L(()=>{se(),de(),ce(),Mm=(e,t,r,i,a)=>{let n=K("output_data",a,r.length,4),s=M("a_data",t[1].dataType,t[1].dims.length,4),o=M("b_data",t[2].dataType,t[2].dims.length,4),l=M("c_data",t[0].dataType,t[0].dims.length,4),d,p=(h,f,g)=>`select(${f}, ${h}, ${g})`;if(!i)d=n.setByOffset("global_idx",p(s.getByOffset("global_idx"),o.getByOffset("global_idx"),l.getByOffset("global_idx")));else{let h=(f,g,_="")=>{let b=`a_data[index_a${g}][component_a${g}]`,x=`b_data[index_b${g}][component_b${g}]`,$=`bool(c_data[index_c${g}] & (0xffu << (component_c${g} * 8)))`;return`
            let output_indices${g} = ${n.offsetToIndices(`global_idx * 4u + ${g}u`)};
            let offset_a${g} = ${s.broadcastedIndicesToOffset(`output_indices${g}`,n)};
            let offset_b${g} = ${o.broadcastedIndicesToOffset(`output_indices${g}`,n)};
            let offset_c${g} = ${l.broadcastedIndicesToOffset(`output_indices${g}`,n)};
            let index_a${g} = offset_a${g} / 4u;
            let index_b${g} = offset_b${g} / 4u;
            let index_c${g} = offset_c${g} / 4u;
            let component_a${g} = offset_a${g} % 4u;
            let component_b${g} = offset_b${g} % 4u;
            let component_c${g} = offset_c${g} % 4u;
            ${f}[${g}] = ${_}(${p(b,x,$)});
          `};a===9?d=`
            var data = vec4<u32>(0);
            ${h("data",0,"u32")}
            ${h("data",1,"u32")}
            ${h("data",2,"u32")}
            ${h("data",3,"u32")}
            output_data[global_idx] = dot(vec4<u32>(0x1, 0x100, 0x10000, 0x1000000), vec4<u32>(data));`:d=`
            ${h("output_data[global_idx]",0)}
            ${h("output_data[global_idx]",1)}
            ${h("output_data[global_idx]",2)}
            ${h("output_data[global_idx]",3)}
          `}return`
        ${e.registerUniform("vec_size","u32").declareVariables(l,s,o,n)}
        ${e.mainStart()}
        ${e.guardAgainstOutOfBoundsWorkgroupSizes("uniforms.vec_size")}
        ${d}
      }`},Nm=e=>{let t=e[1].dims,r=e[2].dims,i=e[0].dims,a=e[1].dataType,n=!(O.areEqual(t,r)&&O.areEqual(r,i)),s=t,o=O.size(t);if(n){let d=qi.calcShape(qi.calcShape(t,r,!1),i,!1);if(!d)throw new Error("Can't perform where op on the given tensors");s=d,o=O.size(s)}let l=Math.ceil(o/4);return{name:"Where",shaderCache:{inputDependencies:["rank","rank","rank"]},getShaderSource:d=>Mm(d,e,s,n,a),getRunData:()=>({outputs:[{dims:s,dataType:a}],dispatchGroup:{x:Math.ceil(o/64/4)},programUniforms:[{type:12,data:l},...J(i,t,r,s)]})}},c_=e=>{e.compute(Nm(e.inputs))}}),p_,Q4=L(()=>{p4(),Rl(),h4(),f4(),m4(),g4(),_4(),v4(),k4(),S4(),E4(),T4(),I4(),A4(),C4(),O4(),z4(),R4(),B4(),M4(),N4(),P4(),D4(),L4(),U4(),O3(),F4(),V4(),W4(),G4(),q4(),zl(),H4(),N3(),j4(),K4(),X4(),B3(),Z4(),Hr(),Bl(),Y4(),p_=new Map([["Abs",[a0]],["Acos",[s0]],["Acosh",[o0]],["Add",[F0]],["ArgMax",[t0,hu]],["ArgMin",[e0,hu]],["Asin",[u0]],["Asinh",[l0]],["Atan",[d0]],["Atanh",[c0]],["Attention",[r0]],["AveragePool",[q3,G3]],["BatchNormalization",[i0]],["BiasAdd",[n0]],["BiasSplitGelu",[U0]],["Cast",[h0,p0]],["Ceil",[m0]],["Clip",[f0]],["Concat",[Y0,Q0]],["Conv",[bu,yu]],["ConvTranspose",[u3,o3]],["Cos",[g0]],["Cosh",[_0]],["CumSum",[l3,d3]],["DepthToSpace",[c3,p3]],["DequantizeLinear",[Q3,J3]],["Div",[V0]],["Einsum",[h3,f3]],["Elu",[y0,En]],["Equal",[W0]],["Erf",[b0]],["Exp",[w0]],["Expand",[m3]],["FastGelu",[g3]],["Floor",[$0]],["FusedConv",[bu,yu]],["Gather",[y3,_3]],["GatherElements",[k3,x3]],["GatherBlockQuantized",[$3,v3]],["GatherND",[b3,w3]],["Gelu",[v0]],["Gemm",[E3,S3]],["GlobalAveragePool",[j3,H3]],["GlobalMaxPool",[Y3,Z3]],["Greater",[j0]],["GreaterOrEqual",[X0]],["GridSample",[T3,I3]],["GroupQueryAttention",[P3]],["HardSigmoid",[C0,A0]],["InstanceNormalization",[D3]],["LayerNormalization",[L3]],["LeakyRelu",[x0,En]],["Less",[K0]],["LessOrEqual",[Z0]],["Log",[D0]],["MatMul",[U3]],["MatMulNBits",[F3,V3]],["MaxPool",[K3,X3]],["Mul",[G0]],["MultiHeadAttention",[C3,A3]],["Neg",[S0]],["Not",[k0]],["Pad",[W3]],["Pow",[q0]],["QuickGelu",[L0,En]],["Range",[e_]],["Reciprocal",[E0]],["ReduceMin",[Xg]],["ReduceMean",[Gg]],["ReduceMax",[Kg]],["ReduceSum",[Yg]],["ReduceProd",[Zg]],["ReduceL1",[qg]],["ReduceL2",[Hg]],["ReduceLogSum",[Jg]],["ReduceLogSumExp",[jg]],["ReduceSumSquare",[Qg]],["Relu",[T0]],["Resize",[i_,n_]],["RotaryEmbedding",[M3]],["ScatterND",[r_,t_]],["Sigmoid",[I0]],["Sin",[O0]],["Sinh",[z0]],["Slice",[s_,o_]],["SkipLayerNormalization",[a_]],["Split",[z3,R3]],["Sqrt",[R0]],["Softmax",[u_,l_]],["Sub",[H0]],["Tan",[B0]],["Tanh",[M0]],["ThresholdedRelu",[P0,En]],["Tile",[d_]],["Transpose",[zg,Rg]],["Where",[c_]]])}),h_,J4=L(()=>{Jt(),Tr(),ce(),h_=class{constructor(e){this.backend=e,this.repo=new Map,this.attributesBound=!1}getArtifact(e){return this.repo.get(e)}setArtifact(e,t){this.repo.set(e,t)}run(e,t,r,i,a){cr(e.programInfo.name);let n=this.backend.device,s=this.backend.getComputePassEncoder();this.backend.writeTimestamp(this.backend.pendingDispatchNumber*2);let o=[];for(let d of t)o.push({binding:o.length,resource:{buffer:d.buffer}});for(let d of r)o.push({binding:o.length,resource:{buffer:d.buffer}});a&&o.push({binding:o.length,resource:a});let l=n.createBindGroup({layout:e.computePipeline.getBindGroupLayout(0),entries:o,label:e.programInfo.name});if(this.backend.sessionStatus==="capturing"){let d={kernelId:this.backend.currentKernelId,computePipeline:e.computePipeline,bindGroup:l,dispatchGroup:i};this.backend.capturedCommandList.get(this.backend.currentSessionId).push(d)}s.setPipeline(e.computePipeline),s.setBindGroup(0,l),s.dispatchWorkgroups(...i),this.backend.writeTimestamp(this.backend.pendingDispatchNumber*2+1),this.backend.pendingDispatchNumber++,(this.backend.pendingDispatchNumber>=this.backend.maxDispatchNumber||this.backend.queryType==="at-passes")&&this.backend.endComputePass(),this.backend.pendingDispatchNumber>=this.backend.maxDispatchNumber&&this.backend.flush(),Xt(e.programInfo.name)}dispose(){}build(e,t){cr(e.name);let r=this.backend.device,i=[];[{feature:"shader-f16",extension:"f16"},{feature:"subgroups",extension:"subgroups"}].forEach(d=>{r.features.has(d.feature)&&i.push(`enable ${d.extension};`)});let a=Og(t,this.backend.device.limits),n=e.getShaderSource(a),s=`${i.join(`
`)}
${a.additionalImplementations}
${n}`,o=r.createShaderModule({code:s,label:e.name});me("verbose",()=>`[WebGPU] ${e.name} shader code: ${s}`);let l=r.createComputePipeline({compute:{module:o,entryPoint:"main"},layout:"auto",label:e.name});return Xt(e.name),{programInfo:e,computePipeline:l,uniformVariablesInfo:a.variablesInfo}}normalizeDispatchGroupSize(e){let t=typeof e=="number"?e:e.x,r=typeof e=="number"?1:e.y||1,i=typeof e=="number"?1:e.z||1,a=this.backend.device.limits.maxComputeWorkgroupsPerDimension;if(t<=a&&r<=a&&i<=a)return[t,r,i];let n=t*r*i,s=Math.ceil(Math.sqrt(n));if(s>a){if(s=Math.ceil(Math.cbrt(n)),s>a)throw new Error("Total dispatch size exceeds WebGPU maximum.");return[s,s,s]}else return[s,s,1]}}}),f_={};sn(f_,{WebGpuBackend:()=>m_});var Pm,Dm,Lm,m_,e$=L(()=>{Jt(),se(),Tr(),Eg(),d4(),Q4(),J4(),Pm=(e,t)=>{if(t.length!==e.length)throw new Error(`inputDependencies length ${t.length} is not equal to inputTensors length ${e.length}.`);let r=[];for(let i=0;i<e.length;++i){let a=e[i].dataType;switch(t[i]){case"none":{r.push("");break}case"type":{r.push(`${a}`);break}case"rank":{let n=e[i].dims.length;r.push(`${a};${n}`);break}case"dims":{let n=e[i].dims.join(",");r.push(`${a};${n}`);break}default:throw new Error(`unsupported input dependency: ${t[i]}`)}}return r.join("|")},Dm=(e,t,r)=>{var a,n;let i=e.name;return(a=e.shaderCache)!=null&&a.hint&&(i+="["+e.shaderCache.hint+"]"),i+=":"+r+`:${Pm(t,((n=e.shaderCache)==null?void 0:n.inputDependencies)??new Array(t.length).fill("dims"))}`,i},Lm=class{constructor(e){e&&(this.architecture=e.architecture,this.vendor=e.vendor)}isArchitecture(e){return this.architecture===e}isVendor(e){return this.vendor===e}},m_=class{constructor(){this.currentSessionId=null,this.currentKernelId=null,this.commandEncoder=null,this.computePassEncoder=null,this.maxDispatchNumber=16,this.pendingDispatchNumber=0,this.pendingKernels=[],this.pendingQueries=new Map,this.sessionStatus="default",this.capturedCommandList=new Map,this.capturedPendingKernels=new Map,this.sessionExternalDataMapping=new Map}get currentKernelCustomData(){if(this.currentKernelId===null)throw new Error("currentKernelCustomData(): currentKernelId is null. (should not happen)");let e=this.kernelCustomData.get(this.currentKernelId);return e||(e={},this.kernelCustomData.set(this.currentKernelId,e)),e}async initialize(e,t){this.env=e;let r=[],i={requiredLimits:{maxComputeWorkgroupStorageSize:t.limits.maxComputeWorkgroupStorageSize,maxComputeWorkgroupsPerDimension:t.limits.maxComputeWorkgroupsPerDimension,maxStorageBufferBindingSize:t.limits.maxStorageBufferBindingSize,maxBufferSize:t.limits.maxBufferSize,maxComputeInvocationsPerWorkgroup:t.limits.maxComputeInvocationsPerWorkgroup,maxComputeWorkgroupSizeX:t.limits.maxComputeWorkgroupSizeX,maxComputeWorkgroupSizeY:t.limits.maxComputeWorkgroupSizeY,maxComputeWorkgroupSizeZ:t.limits.maxComputeWorkgroupSizeZ},requiredFeatures:r},a=n=>t.features.has(n)&&r.push(n)&&!0;a("chromium-experimental-timestamp-query-inside-passes")||a("timestamp-query"),a("shader-f16"),a("subgroups"),this.device=await t.requestDevice(i),this.adapterInfo=new Lm(t.info||await t.requestAdapterInfo()),this.gpuDataManager=Ag(this),this.programManager=new h_(this),this.kernels=new Map,this.kernelPersistentData=new Map,this.kernelCustomData=new Map,Il(e.logLevel,!!e.debug),this.device.onuncapturederror=n=>{n.error instanceof GPUValidationError&&console.error(`An uncaught WebGPU validation error was raised: ${n.error.message}`)},Object.defineProperty(this.env.webgpu,"device",{value:this.device,writable:!1,enumerable:!0,configurable:!1}),Object.defineProperty(this.env.webgpu,"adapter",{value:t,writable:!1,enumerable:!0,configurable:!1}),this.setQueryType()}dispose(){typeof this.querySet<"u"&&this.querySet.destroy(),this.gpuDataManager.dispose()}getCommandEncoder(){return this.commandEncoder||(this.commandEncoder=this.device.createCommandEncoder()),this.commandEncoder}getComputePassEncoder(){if(!this.computePassEncoder){let e=this.getCommandEncoder(),t={};this.queryType==="at-passes"&&(t.timestampWrites={querySet:this.querySet,beginningOfPassWriteIndex:this.pendingDispatchNumber*2,endOfPassWriteIndex:this.pendingDispatchNumber*2+1}),this.computePassEncoder=e.beginComputePass(t)}return this.computePassEncoder}endComputePass(){this.computePassEncoder&&(this.computePassEncoder.end(),this.computePassEncoder=null)}flush(){if(!this.commandEncoder)return;cr(),this.endComputePass();let e;this.queryType!=="none"&&(this.commandEncoder.resolveQuerySet(this.querySet,0,this.pendingDispatchNumber*2,this.queryResolveBuffer,0),e=this.device.createBuffer({size:this.pendingDispatchNumber*2*8,usage:GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST}),this.pendingQueries.set(e,this.pendingKernels),this.pendingKernels=[],this.commandEncoder.copyBufferToBuffer(this.queryResolveBuffer,0,e,0,this.pendingDispatchNumber*2*8)),this.device.queue.submit([this.commandEncoder.finish()]),this.gpuDataManager.refreshPendingBuffers(),this.commandEncoder=null,this.pendingDispatchNumber=0,this.queryType!=="none"&&e.mapAsync(GPUMapMode.READ).then(()=>{var i;let t=new BigUint64Array(e.getMappedRange()),r=this.pendingQueries.get(e);for(let a=0;a<t.length/2;a++){let n=r[a],s=n.kernelId,o=this.kernels.get(s),l=o.kernelType,d=o.kernelName,p=n.programName,h=n.inputTensorViews,f=n.outputTensorViews,g=t[a*2],_=t[a*2+1];typeof this.queryTimeBase>"u"&&(this.queryTimeBase=g);let b=Number(g-this.queryTimeBase),x=Number(_-this.queryTimeBase);if(!Number.isSafeInteger(b)||!Number.isSafeInteger(x))throw new RangeError("incorrect timestamp range");if((i=this.env.webgpu.profiling)!=null&&i.ondata)this.env.webgpu.profiling.ondata({version:1,inputsMetadata:h.map($=>({dims:$.dims,dataType:vr($.dataType)})),outputsMetadata:f.map($=>({dims:$.dims,dataType:vr($.dataType)})),kernelId:s,kernelType:l,kernelName:d,programName:p,startTime:b,endTime:x});else{let $="";h.forEach((S,k)=>{$+=`input[${k}]: [${S.dims}] | ${vr(S.dataType)}, `});let w="";f.forEach((S,k)=>{w+=`output[${k}]: [${S.dims}] | ${vr(S.dataType)}, `}),console.log(`[profiling] kernel "${s}|${l}|${d}|${p}" ${$}${w}execution time: ${x-b} ns`)}Ra("GPU",`${p}::${g}::${_}`)}e.unmap(),this.pendingQueries.delete(e)}),Xt()}run(e,t,r,i,a,n){cr(e.name);let s=[];for(let w=0;w<t.length;++w){let S=t[w].data;if(S===0)continue;let k=this.gpuDataManager.get(S);if(!k)throw new Error(`no GPU data for input: ${S}`);s.push(k)}let{outputs:o,dispatchGroup:l,programUniforms:d}=e.getRunData(t),p=r.length===0?o.map((w,S)=>S):r;if(p.length!==o.length)throw new Error(`Output size ${p.length} must be equal to ${o.length}.`);let h=[],f=[];for(let w=0;w<o.length;++w){if(!Number.isInteger(p[w])||p[w]<-3||p[w]>=n)throw new Error(`Invalid output index: ${p[w]}`);if(p[w]===-3)continue;let S=p[w]===-1,k=p[w]===-2,E=S||k?a(o[w].dataType,o[w].dims):i(p[w],o[w].dataType,o[w].dims);if(h.push(E),E.data===0)continue;let I=this.gpuDataManager.get(E.data);if(!I)throw new Error(`no GPU data for output: ${E.data}`);if(S&&this.temporaryData.push(I),k){let A=this.kernelPersistentData.get(this.currentKernelId);A||(A=[],this.kernelPersistentData.set(this.currentKernelId,A)),A.push(I)}f.push(I)}if(s.length!==t.length||f.length!==h.length){if(f.length===0)return Xt(e.name),h;throw new Error(`Program ${e.name} has zero-sized tensor(s) in inputs or outputs. This is not supported now.`)}let g;if(d){let w=0,S=[];d.forEach(A=>{let C=typeof A.data=="number"?[A.data]:A.data;if(C.length===0)return;let z=A.type===10?2:4,U,X;A.type===10?(X=C.length>4?16:C.length>2?8:C.length*z,U=C.length>4?16:z*C.length):(X=C.length<=2?C.length*z:16,U=16),w=Math.ceil(w/X)*X,S.push(w);let q=A.type===10?8:4;w+=C.length>4?Math.ceil(C.length/q)*U:C.length*z});let k=16;w=Math.ceil(w/k)*k;let E=new ArrayBuffer(w);d.forEach((A,C)=>{let z=S[C],U=typeof A.data=="number"?[A.data]:A.data;if(A.type===6)new Int32Array(E,z,U.length).set(U);else if(A.type===12)new Uint32Array(E,z,U.length).set(U);else if(A.type===10)new Uint16Array(E,z,U.length).set(U);else if(A.type===1)new Float32Array(E,z,U.length).set(U);else throw new Error(`Unsupported uniform type: ${vr(A.type)}`)});let I=this.gpuDataManager.create(w,GPUBufferUsage.COPY_DST|GPUBufferUsage.UNIFORM);this.device.queue.writeBuffer(I.buffer,0,E,0,w),this.gpuDataManager.release(I.id),g={offset:0,size:w,buffer:I.buffer}}let _=this.programManager.normalizeDispatchGroupSize(l),b=_[1]===1&&_[2]===1,x=Dm(e,t,b),$=this.programManager.getArtifact(x);if($||($=this.programManager.build(e,_),this.programManager.setArtifact(x,$),me("info",()=>`[artifact] key: ${x}, programName: ${e.name}`)),d&&$.uniformVariablesInfo){if(d.length!==$.uniformVariablesInfo.length)throw new Error(`Uniform variables count mismatch: expect ${$.uniformVariablesInfo.length}, got ${d.length} in program "${$.programInfo.name}".`);for(let w=0;w<d.length;w++){let S=d[w],k=S.type,E=typeof S.data=="number"?1:S.data.length,[I,A]=$.uniformVariablesInfo[w];if(k!==I||E!==A)throw new Error(`Uniform variable ${w} mismatch: expect type ${I} with size ${A}, got type ${k} with size ${E} in program "${$.programInfo.name}".`)}}if(me("info",()=>`[ProgramManager] run "${e.name}" (key=${x}) with ${_[0]}x${_[1]}x${_[2]}`),this.queryType!=="none"||this.sessionStatus==="capturing"){let w={kernelId:this.currentKernelId,programName:$.programInfo.name,inputTensorViews:t,outputTensorViews:h};this.pendingKernels.push(w),this.sessionStatus==="capturing"&&this.capturedPendingKernels.get(this.currentSessionId).push(w)}return this.programManager.run($,s,f,_,g),Xt(e.name),h}upload(e,t){this.gpuDataManager.upload(e,t)}memcpy(e,t){this.gpuDataManager.memcpy(e,t)}async download(e,t){await this.gpuDataManager.download(e,t)}alloc(e){return this.gpuDataManager.create(e).id}free(e){return this.gpuDataManager.release(e)}createKernel(e,t,r,i){let a=p_.get(e);if(!a)throw new Error(`kernel not implemented: ${e}`);let n={kernelType:e,kernelName:i,kernelEntry:a[0],attributes:[a[1],r]};this.kernels.set(t,n)}releaseKernel(e){let t=this.kernelPersistentData.get(e);if(t){for(let r of t)this.gpuDataManager.release(r.id);this.kernelPersistentData.delete(e)}this.kernelCustomData.delete(e),this.kernels.delete(e)}computeKernel(e,t,r){let i=this.kernels.get(e);if(!i)throw new Error(`kernel not created: ${e}`);let a=i.kernelType,n=i.kernelName,s=i.kernelEntry,o=i.attributes;if(this.currentKernelId!==null)throw new Error(`kernel "[${a}] ${n}" is not allowed to be called recursively`);this.currentKernelId=e,o[0]&&(o[1]=o[0](o[1]),o[0]=void 0),me("info",()=>`[WebGPU] Start to run kernel "[${a}] ${n}"...`);let l=this.env.debug;this.temporaryData=[];try{return l&&this.device.pushErrorScope("validation"),s(t,o[1]),0}catch(d){return r.push(Promise.resolve(`[WebGPU] Kernel "[${a}] ${n}" failed. ${d}`)),1}finally{l&&r.push(this.device.popErrorScope().then(d=>d?`GPU validation error for kernel "[${a}] ${n}": ${d.message}`:null));for(let d of this.temporaryData)this.gpuDataManager.release(d.id);this.temporaryData=[],this.currentKernelId=null}}registerBuffer(e,t,r,i){let a=this.sessionExternalDataMapping.get(e);a||(a=new Map,this.sessionExternalDataMapping.set(e,a));let n=a.get(t),s=this.gpuDataManager.registerExternalBuffer(r,i,n);return a.set(t,[s,r]),s}unregisterBuffers(e){let t=this.sessionExternalDataMapping.get(e);t&&(t.forEach(r=>this.gpuDataManager.unregisterExternalBuffer(r[0])),this.sessionExternalDataMapping.delete(e))}getBuffer(e){let t=this.gpuDataManager.get(e);if(!t)throw new Error(`no GPU data for buffer: ${e}`);return t.buffer}createDownloader(e,t,r){return async()=>{let i=await du(this,e,t);return Al(i.buffer,r)}}writeTimestamp(e){this.queryType==="inside-passes"&&this.computePassEncoder.writeTimestamp(this.querySet,e)}setQueryType(){var e;this.queryType="none",(((e=this.env.webgpu.profiling)==null?void 0:e.mode)==="default"||(typeof this.env.trace>"u"?this.env.wasm.trace:this.env.trace))&&(this.device.features.has("chromium-experimental-timestamp-query-inside-passes")?this.queryType="inside-passes":this.device.features.has("timestamp-query")&&(this.queryType="at-passes"),this.queryType!=="none"&&typeof this.querySet>"u"&&(this.querySet=this.device.createQuerySet({type:"timestamp",count:this.maxDispatchNumber*2}),this.queryResolveBuffer=this.device.createBuffer({size:this.maxDispatchNumber*2*8,usage:GPUBufferUsage.COPY_SRC|GPUBufferUsage.QUERY_RESOLVE})))}captureBegin(){me("info","captureBegin"),this.capturedCommandList.get(this.currentSessionId)||this.capturedCommandList.set(this.currentSessionId,[]),this.capturedPendingKernels.get(this.currentSessionId)||this.capturedPendingKernels.set(this.currentSessionId,[]),this.flush(),this.sessionStatus="capturing"}captureEnd(){me("info","captureEnd"),this.flush(),this.sessionStatus="default"}replay(){me("info","replay"),this.sessionStatus="replaying";let e=this.capturedCommandList.get(this.currentSessionId),t=this.capturedPendingKernels.get(this.currentSessionId),r=e.length;this.pendingKernels=[];for(let i=0;i<r;i++){let a=this.getComputePassEncoder(),n=e[i];this.writeTimestamp(this.pendingDispatchNumber*2),a.setPipeline(n.computePipeline),a.setBindGroup(0,n.bindGroup),a.dispatchWorkgroups(...n.dispatchGroup),this.writeTimestamp(this.pendingDispatchNumber*2+1),this.pendingDispatchNumber++,this.queryType!=="none"&&this.pendingKernels.push(t[i]),(this.pendingDispatchNumber>=this.maxDispatchNumber||this.queryType==="at-passes")&&this.endComputePass(),this.pendingDispatchNumber>=this.maxDispatchNumber&&this.flush()}this.flush(),this.sessionStatus="default"}onCreateSession(){this.gpuDataManager.onCreateSession()}onReleaseSession(e){this.unregisterBuffers(e),this.capturedCommandList.has(e)&&this.capturedCommandList.delete(e),this.capturedPendingKernels.has(e)&&this.capturedPendingKernels.delete(e),this.gpuDataManager.onReleaseSession(e)}onRunStart(e){this.currentSessionId=e,this.setQueryType()}}}),g_={};sn(g_,{init:()=>__});var ba,Um,__,t$=L(()=>{se(),Tr(),de(),l4(),ba=class y_{constructor(t,r,i,a){this.module=t,this.dataType=r,this.data=i,this.dims=a}getFloat32Array(){if(this.dataType!==1)throw new Error("Invalid data type");let t=O.size(this.dims);return t===0?new Float32Array:new Float32Array(this.module.HEAP8.buffer,this.data,t)}getBigInt64Array(){if(this.dataType!==7)throw new Error("Invalid data type");let t=O.size(this.dims);return t===0?new BigInt64Array:new BigInt64Array(this.module.HEAP8.buffer,this.data,t)}getInt32Array(){if(this.dataType!==6)throw new Error("Invalid data type");let t=O.size(this.dims);return t===0?new Int32Array:new Int32Array(this.module.HEAP8.buffer,this.data,t)}getUint16Array(){if(this.dataType!==10&&this.dataType!==4)throw new Error("Invalid data type");let t=O.size(this.dims);return t===0?new Uint16Array:new Uint16Array(this.module.HEAP8.buffer,this.data,t)}reshape(t){if(O.size(t)!==O.size(this.dims))throw new Error("Invalid new shape");return new y_(this.module,this.dataType,this.data,t)}},Um=class{constructor(e,t,r){this.module=e,this.backend=t,this.customDataOffset=0,this.customDataSize=0,this.adapterInfo=t.adapterInfo;let i=e.PTR_SIZE,a=r/e.PTR_SIZE,n=i===4?"i32":"i64";this.opKernelContext=Number(e.getValue(i*a++,n));let s=Number(e.getValue(i*a++,n));this.outputCount=Number(e.getValue(i*a++,n)),this.customDataOffset=Number(e.getValue(i*a++,"*")),this.customDataSize=Number(e.getValue(i*a++,n));let o=[];for(let l=0;l<s;l++){let d=Number(e.getValue(i*a++,n)),p=Number(e.getValue(i*a++,"*")),h=Number(e.getValue(i*a++,n)),f=[];for(let g=0;g<h;g++)f.push(Number(e.getValue(i*a++,n)));o.push(new ba(e,d,p,f))}this.inputs=o}get kernelCustomData(){return this.backend.currentKernelCustomData}get customDataBuffer(){return this.module.HEAPU8.subarray(this.customDataOffset,this.customDataOffset+this.customDataSize)}compute(e,t){var s;let r=((s=t==null?void 0:t.inputs)==null?void 0:s.map(o=>typeof o=="number"?this.inputs[o]:o))??this.inputs,i=(t==null?void 0:t.outputs)??[],a=(o,l,d)=>new ba(this.module,l,this.output(o,d),d),n=(o,l)=>{let d=ii(o,l);if(!d)throw new Error(`Unsupported data type: ${o}`);let p=d>0?this.backend.gpuDataManager.create(d).id:0;return new ba(this.module,o,p,l)};return this.backend.run(e,r,i,a,n,this.outputCount)}output(e,t){let r=this.module.stackSave();try{let i=this.module.PTR_SIZE,a=i===4?"i32":"i64",n=this.module.stackAlloc((1+t.length)*i);this.module.setValue(n,t.length,a);for(let s=0;s<t.length;s++)this.module.setValue(n+i*(s+1),t[s],a);return this.module._JsepOutput(this.opKernelContext,e,n)}catch(i){throw new Error(`Failed to generate kernel's output[${e}] with dims [${t}]. If you are running with pre-allocated output, please make sure the output type/dims are correct. Error: ${i}`)}finally{this.module.stackRestore(r)}}},__=async(e,t,r,i)=>{let a=t.jsepInit;if(!a)throw new Error("Failed to initialize JSEP. The WebAssembly module is not built with JSEP support.");if(e==="webgpu"){let n=(e$(),Nn(f_)).WebGpuBackend,s=new n;await s.initialize(r,i),a("webgpu",[s,o=>s.alloc(Number(o)),o=>s.free(o),(o,l,d,p=!1)=>{if(p)me("verbose",()=>`[WebGPU] jsepCopyGpuToGpu: src=${Number(o)}, dst=${Number(l)}, size=${Number(d)}`),s.memcpy(Number(o),Number(l));else{me("verbose",()=>`[WebGPU] jsepCopyCpuToGpu: dataOffset=${Number(o)}, gpuDataId=${Number(l)}, size=${Number(d)}`);let h=t.HEAPU8.subarray(Number(o>>>0),Number(o>>>0)+Number(d));s.upload(Number(l),h)}},async(o,l,d)=>{me("verbose",()=>`[WebGPU] jsepCopyGpuToCpu: gpuDataId=${o}, dataOffset=${l}, size=${d}`),await s.download(Number(o),()=>t.HEAPU8.subarray(Number(l)>>>0,Number(l+d)>>>0))},(o,l,d)=>s.createKernel(o,Number(l),d,t.UTF8ToString(t._JsepGetNodeName(Number(l)))),o=>s.releaseKernel(o),(o,l,d,p)=>{me("verbose",()=>`[WebGPU] jsepRun: sessionHandle=${d}, kernel=${o}, contextDataOffset=${l}`);let h=new Um(t,s,Number(l));return s.computeKernel(Number(o),h,p)},()=>s.captureBegin(),()=>s.captureEnd(),()=>s.replay()])}else{let n=new Ig(r);a("webnn",[n,()=>n.reserveTensorId(),s=>n.releaseTensorId(s),async(s,o,l,d,p)=>n.ensureTensor(s,o,l,d,p),(s,o)=>{n.uploadTensor(s,o)},async(s,o)=>n.downloadTensor(s,o)])}}}),Fm,Ul,Fl,Pr,Vm,Do,Ua,Vl,Wl,Lo,Gl,ql,Hl,b_=L(()=>{s4(),o4(),se(),wi(),kl(),vg(),Fm=(e,t)=>{Ie()._OrtInit(e,t)!==0&&ke("Can't initialize onnxruntime.")},Ul=async e=>{Fm(e.wasm.numThreads,Ma(e.logLevel))},Fl=async(e,t)=>{var r,i;(i=(r=Ie()).asyncInit)==null||i.call(r);{let a=(t$(),Nn(g_)).init;if(t==="webgpu"){if(typeof navigator>"u"||!navigator.gpu)throw new Error("WebGPU is not supported in current environment");let n=e.webgpu.adapter;if(n){if(typeof n.limits!="object"||typeof n.features!="object"||typeof n.requestDevice!="function")throw new Error("Invalid GPU adapter set in `env.webgpu.adapter`. It must be a GPUAdapter object.")}else{let s=e.webgpu.powerPreference;if(s!==void 0&&s!=="low-power"&&s!=="high-performance")throw new Error(`Invalid powerPreference setting: "${s}"`);let o=e.webgpu.forceFallbackAdapter;if(o!==void 0&&typeof o!="boolean")throw new Error(`Invalid forceFallbackAdapter setting: "${o}"`);if(n=await navigator.gpu.requestAdapter({powerPreference:s,forceFallbackAdapter:o}),!n)throw new Error('Failed to get GPU adapter. You may need to enable flag "--enable-unsafe-webgpu" if you are using Chrome.')}await a("webgpu",Ie(),e,n)}if(t==="webnn"){if(typeof navigator>"u"||!navigator.ml)throw new Error("WebNN is not supported in current environment");await a("webnn",Ie(),e)}}},Pr=new Map,Vm=e=>{let t=Ie(),r=t.stackSave();try{let i=t.PTR_SIZE,a=t.stackAlloc(2*i);t._OrtGetInputOutputCount(e,a,a+i)!==0&&ke("Can't get session input/output count.");let n=i===4?"i32":"i64";return[Number(t.getValue(a,n)),Number(t.getValue(a+i,n))]}finally{t.stackRestore(r)}},Do=(e,t)=>{let r=Ie(),i=r.stackSave(),a=0;try{let n=r.PTR_SIZE,s=r.stackAlloc(2*n);r._OrtGetInputOutputMetadata(e,t,s,s+n)!==0&&ke("Can't get session input/output metadata.");let o=Number(r.getValue(s,"*"));a=Number(r.getValue(s+n,"*"));let l=r.HEAP32[a/4];if(l===0)return[o,0];let d=r.HEAPU32[a/4+1],p=[];for(let h=0;h<d;h++){let f=Number(r.getValue(a+8+h*n,"*"));p.push(f!==0?r.UTF8ToString(f):Number(r.getValue(a+8+(h+d)*n,"*")))}return[o,l,p]}finally{r.stackRestore(i),a!==0&&r._OrtFree(a)}},Ua=e=>{let t=Ie(),r=t._malloc(e.byteLength);if(r===0)throw new Error(`Can't create a session. failed to allocate a buffer of size ${e.byteLength}.`);return t.HEAPU8.set(e,r),[r,e.byteLength]},Vl=async(e,t)=>{var h,f,g,_;let r,i,a=Ie();Array.isArray(e)?[r,i]=e:e.buffer===a.HEAPU8.buffer?[r,i]=[e.byteOffset,e.byteLength]:[r,i]=Ua(e);let n=0,s=0,o=0,l=[],d=[],p=[];try{if([s,l]=await $g(t),(t==null?void 0:t.externalData)&&a.mountExternalData){let C=[];for(let z of t.externalData){let U=typeof z=="string"?z:z.path;C.push(Tl(typeof z=="string"?z:z.data).then(X=>{a.mountExternalData(U,X)}))}await Promise.all(C)}for(let C of(t==null?void 0:t.executionProviders)??[])if((typeof C=="string"?C:C.name)==="webnn"){if(a.shouldTransferToMLTensor=!1,typeof C!="string"){let z=C,U=z==null?void 0:z.context,X=z==null?void 0:z.gpuDevice,q=z==null?void 0:z.deviceType,H=z==null?void 0:z.powerPreference;U?a.currentContext=U:X?a.currentContext=await a.webnnCreateMLContext(X):a.currentContext=await a.webnnCreateMLContext({deviceType:q,powerPreference:H})}else a.currentContext=await a.webnnCreateMLContext();break}n=await a._OrtCreateSession(r,i,s),(h=a.webgpuOnCreateSession)==null||h.call(a,n),n===0&&ke("Can't create a session."),(f=a.jsepOnCreateSession)==null||f.call(a),a.currentContext&&(a.webnnRegisterMLContext(n,a.currentContext),a.currentContext=void 0,a.shouldTransferToMLTensor=!0);let[b,x]=Vm(n),$=!!(t!=null&&t.enableGraphCapture),w=[],S=[],k=[],E=[],I=[];for(let C=0;C<b;C++){let[z,U,X]=Do(n,C);z===0&&ke("Can't get an input name."),d.push(z);let q=a.UTF8ToString(z);w.push(q),k.push(U===0?{name:q,isTensor:!1}:{name:q,isTensor:!0,type:vr(U),shape:X})}for(let C=0;C<x;C++){let[z,U,X]=Do(n,C+b);z===0&&ke("Can't get an output name."),p.push(z);let q=a.UTF8ToString(z);S.push(q),E.push(U===0?{name:q,isTensor:!1}:{name:q,isTensor:!0,type:vr(U),shape:X});{if($&&(t==null?void 0:t.preferredOutputLocation)===void 0){I.push("gpu-buffer");continue}let H=typeof(t==null?void 0:t.preferredOutputLocation)=="string"?t.preferredOutputLocation:((g=t==null?void 0:t.preferredOutputLocation)==null?void 0:g[q])??"cpu",pe=a.webnnIsGraphOutput;if(H==="cpu"&&pe&&pe(n,q)){I.push("ml-tensor-cpu-output");continue}if(H!=="cpu"&&H!=="cpu-pinned"&&H!=="gpu-buffer"&&H!=="ml-tensor")throw new Error(`Not supported preferred output location: ${H}.`);if($&&H!=="gpu-buffer")throw new Error(`Not supported preferred output location: ${H}. Only 'gpu-buffer' location is supported when enableGraphCapture is true.`);I.push(H)}}let A=null;return I.some(C=>C==="gpu-buffer"||C==="ml-tensor"||C==="ml-tensor-cpu-output")&&(o=a._OrtCreateBinding(n),o===0&&ke("Can't create IO binding."),A={handle:o,outputPreferredLocations:I,outputPreferredLocationsEncoded:I.map(C=>C==="ml-tensor-cpu-output"?"ml-tensor":C).map(C=>uu(C))}),Pr.set(n,[n,d,p,A,$,!1]),[n,w,S,k,E]}catch(b){throw d.forEach(x=>a._OrtFree(x)),p.forEach(x=>a._OrtFree(x)),o!==0&&a._OrtReleaseBinding(o)!==0&&ke("Can't release IO binding."),n!==0&&a._OrtReleaseSession(n)!==0&&ke("Can't release session."),b}finally{a._free(r),s!==0&&a._OrtReleaseSessionOptions(s)!==0&&ke("Can't release session options."),l.forEach(b=>a._free(b)),(_=a.unmountExternalData)==null||_.call(a)}},Wl=e=>{var l,d,p;let t=Ie(),r=Pr.get(e);if(!r)throw new Error(`cannot release session. invalid session id: ${e}`);let[i,a,n,s,o]=r;s&&(o&&t._OrtClearBoundOutputs(s.handle)!==0&&ke("Can't clear bound outputs."),t._OrtReleaseBinding(s.handle)!==0&&ke("Can't release IO binding.")),(l=t.jsepOnReleaseSession)==null||l.call(t,e),(d=t.webnnOnReleaseSession)==null||d.call(t,e),(p=t.webgpuOnReleaseSession)==null||p.call(t,e),a.forEach(h=>t._OrtFree(h)),n.forEach(h=>t._OrtFree(h)),t._OrtReleaseSession(i)!==0&&ke("Can't release session."),Pr.delete(e)},Lo=async(e,t,r,i,a,n,s=!1)=>{if(!e){t.push(0);return}let o=Ie(),l=o.PTR_SIZE,d=e[0],p=e[1],h=e[3],f=h,g,_;if(d==="string"&&(h==="gpu-buffer"||h==="ml-tensor"))throw new Error("String tensor is not supported on GPU.");if(s&&h!=="gpu-buffer")throw new Error(`External buffer must be provided for input/output index ${n} when enableGraphCapture is true.`);if(h==="gpu-buffer"){let $=e[2].gpuBuffer;_=ii(ri(d),p);{let w=o.jsepRegisterBuffer;if(!w)throw new Error('Tensor location "gpu-buffer" is not supported without using WebGPU.');g=w(i,n,$,_)}}else if(h==="ml-tensor"){let $=e[2].mlTensor;_=ii(ri(d),p);let w=o.webnnRegisterMLTensor;if(!w)throw new Error('Tensor location "ml-tensor" is not supported without using WebNN.');g=w(i,$,ri(d),p)}else{let $=e[2];if(Array.isArray($)){_=l*$.length,g=o._malloc(_),r.push(g);for(let w=0;w<$.length;w++){if(typeof $[w]!="string")throw new TypeError(`tensor data at index ${w} is not a string`);o.setValue(g+w*l,jt($[w],r),"*")}}else{let w=o.webnnIsGraphInput,S=o.webnnIsGraphOutput;if(d!=="string"&&w&&S){let k=o.UTF8ToString(a);if(w(i,k)||S(i,k)){let E=ri(d);_=ii(E,p),f="ml-tensor";let I=o.webnnCreateTemporaryTensor,A=o.webnnUploadTensor;if(!I||!A)throw new Error('Tensor location "ml-tensor" is not supported without using WebNN.');let C=await I(i,E,p);A(C,new Uint8Array($.buffer,$.byteOffset,$.byteLength)),g=C}else _=$.byteLength,g=o._malloc(_),r.push(g),o.HEAPU8.set(new Uint8Array($.buffer,$.byteOffset,_),g)}else _=$.byteLength,g=o._malloc(_),r.push(g),o.HEAPU8.set(new Uint8Array($.buffer,$.byteOffset,_),g)}}let b=o.stackSave(),x=o.stackAlloc(4*p.length);try{p.forEach((w,S)=>o.setValue(x+S*l,w,l===4?"i32":"i64"));let $=o._OrtCreateTensor(ri(d),g,_,x,p.length,uu(f));$===0&&ke(`Can't create tensor for input/output. session=${i}, index=${n}.`),t.push($)}finally{o.stackRestore(b)}},Gl=async(e,t,r,i,a,n)=>{var X,q,H,pe;let s=Ie(),o=s.PTR_SIZE,l=Pr.get(e);if(!l)throw new Error(`cannot run inference. invalid session id: ${e}`);let d=l[0],p=l[1],h=l[2],f=l[3],g=l[4],_=l[5],b=t.length,x=i.length,$=0,w=[],S=[],k=[],E=[],I=s.stackSave(),A=s.stackAlloc(b*o),C=s.stackAlloc(b*o),z=s.stackAlloc(x*o),U=s.stackAlloc(x*o);try{[$,w]=wg(n);for(let j=0;j<b;j++)await Lo(r[j],S,E,e,p[t[j]],t[j],g);for(let j=0;j<x;j++)await Lo(a[j],k,E,e,h[i[j]],b+i[j],g);for(let j=0;j<b;j++)s.setValue(A+j*o,S[j],"*"),s.setValue(C+j*o,p[t[j]],"*");for(let j=0;j<x;j++)s.setValue(z+j*o,k[j],"*"),s.setValue(U+j*o,h[i[j]],"*");if(f&&!_){let{handle:j,outputPreferredLocations:F,outputPreferredLocationsEncoded:fe}=f;if(p.length!==b)throw new Error(`input count from feeds (${b}) is expected to be always equal to model's input count (${p.length}).`);for(let R=0;R<b;R++){let D=t[R];await s._OrtBindInput(j,p[D],S[R])!==0&&ke(`Can't bind input[${R}] for session=${e}.`)}for(let R=0;R<x;R++){let D=i[R];(X=a[R])!=null&&X[3]?s._OrtBindOutput(j,h[D],k[R],0)!==0&&ke(`Can't bind pre-allocated output[${R}] for session=${e}.`):s._OrtBindOutput(j,h[D],0,fe[D])!==0&&ke(`Can't bind output[${R}] to ${F[R]} for session=${e}.`)}Pr.set(e,[d,p,h,f,g,!0])}(q=s.jsepOnRunStart)==null||q.call(s,d),(H=s.webnnOnRunStart)==null||H.call(s,d);let ue;f?ue=await s._OrtRunWithBinding(d,f.handle,x,z,$):ue=await s._OrtRun(d,C,A,b,U,x,z,$),ue!==0&&ke("failed to call OrtRun().");let G=[],le=[];for(let j=0;j<x;j++){let F=Number(s.getValue(z+j*o,"*"));if(F===k[j]){G.push(a[j]);continue}let fe=s.stackSave(),R=s.stackAlloc(4*o),D=!1,V,ne=0;try{s._OrtGetTensorData(F,R,R+o,R+2*o,R+3*o)!==0&&ke(`Can't access output tensor data on index ${j}.`);let Re=o===4?"i32":"i64",N=Number(s.getValue(R,Re));ne=s.getValue(R+o,"*");let ve=s.getValue(R+o*2,"*"),vi=Number(s.getValue(R+o*3,Re)),ct=[];for(let xe=0;xe<vi;xe++)ct.push(Number(s.getValue(ve+xe*o,Re)));s._OrtFree(ve)!==0&&ke("Can't free memory for tensor dims.");let Ft=ct.reduce((xe,Be)=>xe*Be,1);V=vr(N);let _r=f==null?void 0:f.outputPreferredLocations[i[j]];if(V==="string"){if(_r==="gpu-buffer"||_r==="ml-tensor")throw new Error("String tensor is not supported on GPU.");let xe=[];for(let Be=0;Be<Ft;Be++){let bt=s.getValue(ne+Be*o,"*"),jr=s.getValue(ne+(Be+1)*o,"*"),Kr=Be===Ft-1?void 0:jr-bt;xe.push(s.UTF8ToString(bt,Kr))}G.push([V,ct,xe,"cpu"])}else if(_r==="gpu-buffer"&&Ft>0){let xe=s.jsepGetBuffer;if(!xe)throw new Error('preferredLocation "gpu-buffer" is not supported without using WebGPU.');let Be=xe(ne),bt=ii(N,Ft);if(bt===void 0||!Sl(V))throw new Error(`Unsupported data type: ${V}`);D=!0,G.push([V,ct,{gpuBuffer:Be,download:s.jsepCreateDownloader(Be,bt,V),dispose:()=>{s._OrtReleaseTensor(F)!==0&&ke("Can't release tensor.")}},"gpu-buffer"])}else if(_r==="ml-tensor"&&Ft>0){let xe=s.webnnEnsureTensor,Be=s.webnnIsGraphInputOutputTypeSupported;if(!xe||!Be)throw new Error('preferredLocation "ml-tensor" is not supported without using WebNN.');if(ii(N,Ft)===void 0||!El(V))throw new Error(`Unsupported data type: ${V}`);if(!Be(e,V,!1))throw new Error(`preferredLocation "ml-tensor" for ${V} output is not supported by current WebNN Context.`);let bt=await xe(e,ne,N,ct,!1);D=!0,G.push([V,ct,{mlTensor:bt,download:s.webnnCreateMLTensorDownloader(ne,V),dispose:()=>{s.webnnReleaseTensorId(ne),s._OrtReleaseTensor(F)}},"ml-tensor"])}else if(_r==="ml-tensor-cpu-output"&&Ft>0){let xe=s.webnnCreateMLTensorDownloader(ne,V)(),Be=G.length;D=!0,le.push((async()=>{let bt=[Be,await xe];return s.webnnReleaseTensorId(ne),s._OrtReleaseTensor(F),bt})()),G.push([V,ct,[],"cpu"])}else{let xe=ds(V),Be=new xe(Ft);new Uint8Array(Be.buffer,Be.byteOffset,Be.byteLength).set(s.HEAPU8.subarray(ne,ne+Be.byteLength)),G.push([V,ct,Be,"cpu"])}}finally{s.stackRestore(fe),V==="string"&&ne&&s._free(ne),D||s._OrtReleaseTensor(F)}}f&&!g&&(s._OrtClearBoundOutputs(f.handle)!==0&&ke("Can't clear bound outputs."),Pr.set(e,[d,p,h,f,g,!1]));for(let[j,F]of await Promise.all(le))G[j][2]=F;return G}finally{(pe=s.webnnOnRunEnd)==null||pe.call(s,d),s.stackRestore(I),S.forEach(ue=>s._OrtReleaseTensor(ue)),k.forEach(ue=>s._OrtReleaseTensor(ue)),E.forEach(ue=>s._free(ue)),$!==0&&s._OrtReleaseRunOptions($),w.forEach(ue=>s._free(ue))}},ql=e=>{let t=Ie(),r=Pr.get(e);if(!r)throw new Error("invalid session id");let i=r[0],a=t._OrtEndProfiling(i);a===0&&ke("Can't get an profile file name."),t._OrtFree(a)},Hl=e=>{let t=[];for(let r of e){let i=r[2];!Array.isArray(i)&&"buffer"in i&&t.push(i.buffer)}return t}}),Dr,mt,Ti,wn,$n,wa,Uo,$a,Jr,ei,Wm,w_,$_,v_,x_,k_,S_,E_,T_=L(()=>{Jt(),b_(),wi(),vl(),Dr=()=>!!Ee.wasm.proxy&&typeof document<"u",Ti=!1,wn=!1,$n=!1,$a=new Map,Jr=(e,t)=>{let r=$a.get(e);r?r.push(t):$a.set(e,[t])},ei=()=>{if(Ti||!wn||$n||!mt)throw new Error("worker not ready")},Wm=e=>{switch(e.data.type){case"init-wasm":Ti=!1,e.data.err?($n=!0,Uo[1](e.data.err)):(wn=!0,Uo[0]()),wa&&(URL.revokeObjectURL(wa),wa=void 0);break;case"init-ep":case"copy-from":case"create":case"release":case"run":case"end-profiling":{let t=$a.get(e.data.type);e.data.err?t.shift()[1](e.data.err):t.shift()[0](e.data.out);break}}},w_=async()=>{if(!wn){if(Ti)throw new Error("multiple calls to 'initWasm()' detected.");if($n)throw new Error("previous call to 'initWasm()' failed.");if(Ti=!0,Dr())return new Promise((e,t)=>{mt==null||mt.terminate(),yg().then(([r,i])=>{try{mt=i,mt.onerror=n=>t(n),mt.onmessage=Wm,Uo=[e,t];let a={type:"init-wasm",in:Ee};!a.in.wasm.wasmPaths&&(r||ou)&&(a.in.wasm.wasmPaths={wasm:new URL("/assets/ort-wasm-simd-threaded.jsep-CLPRrI3A.wasm",import.meta.url).href}),mt.postMessage(a),wa=r}catch(a){t(a)}},t)});try{await xl(Ee.wasm),await Ul(Ee),wn=!0}catch(e){throw $n=!0,e}finally{Ti=!1}}},$_=async e=>{if(Dr())return ei(),new Promise((t,r)=>{Jr("init-ep",[t,r]);let i={type:"init-ep",in:{epName:e,env:Ee}};mt.postMessage(i)});await Fl(Ee,e)},v_=async e=>Dr()?(ei(),new Promise((t,r)=>{Jr("copy-from",[t,r]);let i={type:"copy-from",in:{buffer:e}};mt.postMessage(i,[e.buffer])})):Ua(e),x_=async(e,t)=>{if(Dr()){if(t!=null&&t.preferredOutputLocation)throw new Error('session option "preferredOutputLocation" is not supported for proxy.');return ei(),new Promise((r,i)=>{Jr("create",[r,i]);let a={type:"create",in:{model:e,options:{...t}}},n=[];e instanceof Uint8Array&&n.push(e.buffer),mt.postMessage(a,n)})}else return Vl(e,t)},k_=async e=>{if(Dr())return ei(),new Promise((t,r)=>{Jr("release",[t,r]);let i={type:"release",in:e};mt.postMessage(i)});Wl(e)},S_=async(e,t,r,i,a,n)=>{if(Dr()){if(r.some(s=>s[3]!=="cpu"))throw new Error("input tensor on GPU is not supported for proxy.");if(a.some(s=>s))throw new Error("pre-allocated output tensor is not supported for proxy.");return ei(),new Promise((s,o)=>{Jr("run",[s,o]);let l=r,d={type:"run",in:{sessionId:e,inputIndices:t,inputs:l,outputIndices:i,options:n}};mt.postMessage(d,Hl(l))})}else return Gl(e,t,r,i,a,n)},E_=async e=>{if(Dr())return ei(),new Promise((t,r)=>{Jr("end-profiling",[t,r]);let i={type:"end-profiling",in:e};mt.postMessage(i)});ql(e)}}),Fo,Gm,I_,r$=L(()=>{Jt(),T_(),se(),$l(),vg(),Fo=(e,t)=>{switch(e.location){case"cpu":return[e.type,e.dims,e.data,"cpu"];case"gpu-buffer":return[e.type,e.dims,{gpuBuffer:e.gpuBuffer},"gpu-buffer"];case"ml-tensor":return[e.type,e.dims,{mlTensor:e.mlTensor},"ml-tensor"];default:throw new Error(`invalid data location: ${e.location} for ${t()}`)}},Gm=e=>{switch(e[3]){case"cpu":return new kt(e[0],e[2],e[1]);case"gpu-buffer":{let t=e[0];if(!Sl(t))throw new Error(`not supported data type: ${t} for deserializing GPU tensor`);let{gpuBuffer:r,download:i,dispose:a}=e[2];return kt.fromGpuBuffer(r,{dataType:t,dims:e[1],download:i,dispose:a})}case"ml-tensor":{let t=e[0];if(!El(t))throw new Error(`not supported data type: ${t} for deserializing MLTensor tensor`);let{mlTensor:r,download:i,dispose:a}=e[2];return kt.fromMLTensor(r,{dataType:t,dims:e[1],download:i,dispose:a})}default:throw new Error(`invalid data location: ${e[3]}`)}},I_=class{async fetchModelAndCopyToWasmMemory(e){return v_(await Tl(e))}async loadModel(e,t){cr();let r;typeof e=="string"?r=await this.fetchModelAndCopyToWasmMemory(e):r=e,[this.sessionId,this.inputNames,this.outputNames,this.inputMetadata,this.outputMetadata]=await x_(r,t),Xt()}async dispose(){return k_(this.sessionId)}async run(e,t,r){cr();let i=[],a=[];Object.entries(e).forEach(h=>{let f=h[0],g=h[1],_=this.inputNames.indexOf(f);if(_===-1)throw new Error(`invalid input '${f}'`);i.push(g),a.push(_)});let n=[],s=[];Object.entries(t).forEach(h=>{let f=h[0],g=h[1],_=this.outputNames.indexOf(f);if(_===-1)throw new Error(`invalid output '${f}'`);n.push(g),s.push(_)});let o=i.map((h,f)=>Fo(h,()=>`input "${this.inputNames[a[f]]}"`)),l=n.map((h,f)=>h?Fo(h,()=>`output "${this.outputNames[s[f]]}"`):null),d=await S_(this.sessionId,a,o,s,l,r),p={};for(let h=0;h<d.length;h++)p[this.outputNames[s[h]]]=n[h]??Gm(d[h]);return Xt(),p}startProfiling(){}endProfiling(){E_(this.sessionId)}}}),A_={};sn(A_,{OnnxruntimeWebAssemblyBackend:()=>vu,initializeFlags:()=>$u,wasmBackend:()=>C_});var $u,vu,C_,i$=L(()=>{Jt(),T_(),r$(),$u=()=>{(typeof Ee.wasm.initTimeout!="number"||Ee.wasm.initTimeout<0)&&(Ee.wasm.initTimeout=0);let e=Ee.wasm.simd;if(typeof e!="boolean"&&e!==void 0&&e!=="fixed"&&e!=="relaxed"&&(console.warn(`Property "env.wasm.simd" is set to unknown value "${e}". Reset it to \`false\` and ignore SIMD feature checking.`),Ee.wasm.simd=!1),typeof Ee.wasm.proxy!="boolean"&&(Ee.wasm.proxy=!1),typeof Ee.wasm.trace!="boolean"&&(Ee.wasm.trace=!1),typeof Ee.wasm.numThreads!="number"||!Number.isInteger(Ee.wasm.numThreads)||Ee.wasm.numThreads<=0)if(typeof self<"u"&&!self.crossOriginIsolated)Ee.wasm.numThreads=1;else{let t=typeof navigator>"u"?Vw("node:os").cpus().length:navigator.hardwareConcurrency;Ee.wasm.numThreads=Math.min(4,Math.ceil((t||1)/2))}},vu=class{async init(e){$u(),await w_(),await $_(e)}async createInferenceSessionHandler(e,t){let r=new I_;return await r.loadModel(e,t),r}},C_=new vu});Jt();Jt();Jt();var n$="1.22.0";{let e=(i$(),Nn(A_)).wasmBackend;Ci("webgpu",e,5),Ci("webnn",e,5),Ci("cpu",e,10),Ci("wasm",e,10)}Object.defineProperty(Ee.versions,"web",{value:n$,enumerable:!0});/**
* @license
* Copyright 2021 Google LLC. All Rights Reserved.
* Licensed under the Apache License, Version 2.0 (the "License");
* you may not use this file except in compliance with the License.
* You may obtain a copy of the License at
*
* http://www.apache.org/licenses/LICENSE-2.0
*
* Unless required by applicable law or agreed to in writing, software
* distributed under the License is distributed on an "AS IS" BASIS,
* WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
* See the License for the specific language governing permissions and
* limitations under the License.
* =============================================================================
*//**
 * @license
 * Copyright 2020 Google LLC. All Rights Reserved.
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 * http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 * =============================================================================
 *//**
 * @license
 * Copyright 2019 Google LLC. All Rights Reserved.
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 * http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 * =============================================================================
 */const sr="/",or={wasm:`${sr}mediapipe/wasm`,holistic:`${sr}mediapipe/holistic_landmarker.task`,pose:`${sr}mediapipe/pose_landmarker.task`,hand:`${sr}mediapipe/hand_landmarker.task`,bim:`${sr}models/bim.onnx`,asl:`${sr}models/asl.onnx`,spell:`${sr}models/spell.onnx`,bimLabels:`${sr}models/bim_labels.json`,aslLabels:`${sr}models/asl_labels.json`,spellLabels:`${sr}models/spell_labels.json`},a$=256,s$=192,jl="isyaratku.lm.engine.v2",o$=60,u$=90;async function Vo(e){const t=await fetch(e);if(!t.ok)throw new Error(`failed to load ${e}`);return t.json()}class l${constructor(t,r){this.session=t,this.name=`holistic-${r}`,this.delegate=r}detect(t,r){return this.session.detectForVideo(t,r)}close(){try{this.session.close()}catch{}}}class d${constructor(t,r){this.pose=t,this.hand=r,this.name="pose+hand-cpu",this.delegate="CPU"}detect(t,r){const i=this.pose.detectForVideo(t,r),a=this.hand.detectForVideo(t,r);return{landmarks:i.landmarks,leftHandLandmarks:[],rightHandLandmarks:[],_poseHands:a.landmarks}}close(){try{this.pose.close()}catch{}try{this.hand.close()}catch{}}}async function c$(e,t,r,i=10,a=3){const n=new OffscreenCanvas(t,r),s=n.getContext("2d",{alpha:!1});s.fillStyle="#444",s.fillRect(0,0,t,r),s.fillStyle="#999",s.beginPath(),s.arc(t/2,r*.35,r*.32,0,Math.PI*2),s.fill(),s.fillRect(t*.1,r*.65,t*.8,r*.3),s.fillStyle="#ddd",s.beginPath(),s.arc(t*.72,r*.6,r*.2,0,Math.PI*2),s.fill();try{const o=await e();let l=n;try{l=new VideoFrame(n,{timestamp:1})}catch{}let d=1;try{for(let h=0;h<a;h++)d+=33,o.detect(l,d);const p=[];for(let h=0;h<i;h++){d+=33;const f=performance.now();o.detect(l,d),p.push(performance.now()-f)}return p.sort((h,f)=>h-f),l!==n&&l.close(),{engine:o,msPerRun:p[Math.floor(p.length/2)]}}finally{if(l!==n)try{l.close()}catch{}}}catch(o){return{error:String(o&&o.message||o)}}}function p$(e){try{const t=localStorage.getItem(jl);if(!t)return null;const r=JSON.parse(t);return r.renderer!==(e||"unknown")?null:r}catch{return null}}function h$(e,t){try{localStorage.setItem(jl,JSON.stringify({...t,renderer:e||"unknown",at:Date.now()}))}catch{}}function wv(){try{localStorage.removeItem(jl)}catch{}}async function $v(e=()=>{},t=!1){e("wasm");const r=(()=>{if(typeof importScripts!="function")return!1;try{return importScripts(""),!1}catch(F){return F instanceof TypeError}})();let i=0;const a=()=>Ii.forVisionTasks(`${or.wasm}${++i}`,r);await a();const n=tb(),s=[],o=async(F,fe)=>{const R=await c$(fe,a$,s$);return R.engine?s.push({name:R.engine.name,engine:R.engine,msPerRun:R.msPerRun}):t&&console.warn(`on-device: engine ${F} failed: ${R.error}`),R},l=p$(n.renderer),d=l&&l.name&&typeof l.msPerRun=="number"?l.name.includes("gpu")?"GPU":"CPU":"GPU",p=n.software===!0,h=F=>({baseOptions:{modelAssetPath:or.holistic,delegate:F},runningMode:"VIDEO"}),f=async F=>new l$(await ze.createFromOptions(await a(),h(F)),F);if(p||await o("holistic-gpu",()=>f("GPU")),await o("holistic-cpu",()=>f("CPU")),await o("pose+hand",async()=>{const F=await _t.createFromOptions(await a(),{baseOptions:{modelAssetPath:or.pose,delegate:"CPU"},runningMode:"VIDEO",numPoses:1}),fe=await gt.createFromOptions(await a(),{baseOptions:{modelAssetPath:or.hand,delegate:"CPU"},runningMode:"VIDEO",numHands:2});return new d$(F,fe)}),s.length===0)throw new Error("no landmark engine available (holistic GPU+CPU failed)");e("engines-done");let g=s.filter(F=>F.msPerRun<=o$);g.length===0&&(g=s),g.sort((F,fe)=>F.msPerRun-fe.msPerRun);const _=g[0],b=g.length>1?g[1]:null,x=_.engine,$=_.engine.delegate,w=s.map(F=>({engine:F.name,delegate:F.engine.delegate,msPerRun:+F.msPerRun.toFixed(1)}));h$(n.renderer,{name:_.name,msPerRun:+_.msPerRun.toFixed(1)});const S={};for(const F of[_,b])F&&(S[F.engine.name]=F.engine);if(e("onnx"),Ee.wasm.numThreads=typeof crossOriginIsolated<"u"&&crossOriginIsolated?Math.min(navigator.hardwareConcurrency||4,4):1,Ee.wasm.simd=!0,Ee.logLevel=t?"verbose":"error",t)try{Ee.logging={severity:!0}}catch{}const k=!!(navigator.gpu&&await(async()=>{try{return await navigator.gpu.requestAdapter()}catch{return null}})()),E={executionProviders:["wasm"]},I={executionProviders:["webgpu","wasm"]},[A,C,z]=await Promise.all([Vo(or.bimLabels),Vo(or.aslLabels),Vo(or.spellLabels)]),U={};async function X(F,fe,R){const D=[],V=[];if(k){const Re=await qm(F,I,fe,R);Re.session?D.push({name:"webgpu",...Re}):Re.error&&V.push(`webgpu: ${Re.error}`)}const ne=await qm(F,E,fe,R);if(ne.session?D.push({name:"wasm",...ne}):ne.error&&V.push(`wasm: ${ne.error}`),D.length===0)throw new Error(`no working ONNX EP (${V.join(" | ")})`);return D.sort((Re,N)=>Re.msPerRun-N.msPerRun),D}const q=await X(or.bim,"keypoints",[1,A.fixed_len||64,351]),H=await X(or.asl,"keypoints",[1,C.fixed_len||30,351]),pe=await X(or.spell,"hand63",[1,63]);for(const[F,fe]of[["bim",q],["asl",H],["spell",pe]])U[F]=fe.map(R=>({provider:R.name,msPerRun:+R.msPerRun.toFixed(2)}));const ue=new Hm(q[0].session,A.labels,A.fixed_len||64,A.conf_min??.5,q[0].name),G=new Hm(H[0].session,C.labels,C.fixed_len||30,C.conf_min??.3435,H[0].name),le=new f$(pe[0].session,z.labels,z.conf_min??.6,pe[0].name);for(const F of[q,H,pe])for(const fe of F.slice(1))try{await fe.session.release()}catch{}const j=q[0].name==="webgpu"?"webgpu":"wasm";return e("ready"),{landmarker:x,landmarkerDelegate:$,landmarkerRequested:d,landmarkerByDelegate:S,landmarkerReport:w,holistic:!0,bim:ue,asl:G,spell:le,backend:j,epReport:U,gl:n,engineName:_.name,engineMs:+_.msPerRun.toFixed(1),switchAvgMs:u$}}async function qm(e,t,r,i,a=12){let n=null;try{n=await wl.create(e,t);const s=new Float32Array(i.reduce((d,p)=>d*p,1)),o={[r]:new kt("float32",s,i)};for(let d=0;d<3;d++)await n.run(o);const l=[];for(let d=0;d<a;d++){const p=performance.now();await n.run(o),l.push(performance.now()-p)}return l.sort((d,p)=>d-p),{session:n,msPerRun:l[Math.floor(l.length/2)]}}catch(s){try{n&&await n.release()}catch{}return{error:String(s&&s.message||s)}}}class Hm{constructor(t,r,i,a,n){this.session=t,this.labels=r,this.fixedLen=i,this.confMin=a,this.providerLabel=n,this._inputData=new Float32Array(i*351),this._input=new kt("float32",this._inputData,[1,i,351]),this._probs=new Float32Array(r.length)}async top3(t){const{data:r}=eb(t,this.fixedLen);this._inputData.set(r);const a=(await this.session.run({keypoints:this._input})).logits.data,n=O_(a,this._probs),s=m$(n,3);return{labels:s.map(o=>this.labels[o]),probs:s.map(o=>n[o])}}}class f${constructor(t,r,i,a){this.session=t,this.letters=r,this.confMin=i,this.providerLabel=a,this._inputData=new Float32Array(63),this._input=new kt("float32",this._inputData,[1,63]),this._probs=new Float32Array(r.length)}async predict(t){this._inputData.set(t);const r=await this.session.run({hand63:this._input}),i=O_(r.logits.data,this._probs);let a=0;for(let n=1;n<i.length;n++)i[n]>i[a]&&(a=n);return{letter:this.letters[a],conf:i[a]}}}function O_(e,t){let r=-1/0;for(let a=0;a<e.length;a++)e[a]>r&&(r=e[a]);let i=0;for(let a=0;a<e.length;a++)t[a]=Math.exp(e[a]-r),i+=t[a];for(let a=0;a<e.length;a++)t[a]/=i;return t}function m$(e,t){const r=Array.from(e.keys());return r.sort((i,a)=>e[a]-e[i]),r.slice(0,t)}export{or as ASSETS,s$ as INFER_H,a$ as INFER_W,Hm as SignModel,f$ as SpellModel,wv as clearEngineCache,$v as loadOnDeviceModels,p$ as readEngineCache,h$ as writeEngineCache};
