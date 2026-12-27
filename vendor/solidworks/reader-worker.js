(function(e,t){typeof exports==`object`&&typeof module<`u`?t(exports):typeof define==`function`&&define.amd?define([`exports`],t):(e=typeof globalThis<`u`?globalThis:e||self,t(e.pako={}))})(this,function(e){Object.defineProperty(e,Symbol.toStringTag,{value:`Module`});var t=4,n=0,r=1,i=2;function a(e){let t=e.length;for(;--t>=0;)e[t]=0}var o=0,s=1,c=2,l=29,u=256,d=286,f=30,p=19,m=573,h=15,g=16,_=7,v=256,y=16,b=17,x=18,S=new Uint8Array([0,0,0,0,0,0,0,0,1,1,1,1,2,2,2,2,3,3,3,3,4,4,4,4,5,5,5,5,0]),C=new Uint8Array([0,0,0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7,8,8,9,9,10,10,11,11,12,12,13,13]),w=new Uint8Array([0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,3,7]),T=new Uint8Array([16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15]),E=512,D=Array(288*2);a(D);var O=Array(f*2);a(O);var k=Array(E);a(k);var A=Array(256);a(A);var j=Array(l);a(j);var ee=Array(f);a(ee);var te=class{constructor(e,t,n,r,i){this.static_tree=e,this.extra_bits=t,this.extra_base=n,this.elems=r,this.max_length=i,this.has_stree=e&&e.length}},ne,re,ie,ae=class{constructor(e,t){this.dyn_tree=e,this.max_code=0,this.stat_desc=t}},oe=e=>e<256?k[e]:k[256+(e>>>7)],se=(e,t)=>{e.pending_buf[e.pending++]=t&255,e.pending_buf[e.pending++]=t>>>8&255},M=(e,t,n)=>{e.bi_valid>g-n?(e.bi_buf|=t<<e.bi_valid&65535,se(e,e.bi_buf),e.bi_buf=t>>g-e.bi_valid,e.bi_valid+=n-g):(e.bi_buf|=t<<e.bi_valid&65535,e.bi_valid+=n)},N=(e,t,n)=>{M(e,n[t*2],n[t*2+1])},ce=(e,t)=>{let n=0;do n|=e&1,e>>>=1,n<<=1;while(--t>0);return n>>>1},le=e=>{e.bi_valid===16?(se(e,e.bi_buf),e.bi_buf=0,e.bi_valid=0):e.bi_valid>=8&&(e.pending_buf[e.pending++]=e.bi_buf&255,e.bi_buf>>=8,e.bi_valid-=8)},ue=(e,t)=>{let n=t.dyn_tree,r=t.max_code,i=t.stat_desc.static_tree,a=t.stat_desc.has_stree,o=t.stat_desc.extra_bits,s=t.stat_desc.extra_base,c=t.stat_desc.max_length,l,u,d,f,p,g,_=0;for(f=0;f<=h;f++)e.bl_count[f]=0;for(n[e.heap[e.heap_max]*2+1]=0,l=e.heap_max+1;l<m;l++)u=e.heap[l],f=n[n[u*2+1]*2+1]+1,f>c&&(f=c,_++),n[u*2+1]=f,!(u>r)&&(e.bl_count[f]++,p=0,u>=s&&(p=o[u-s]),g=n[u*2],e.opt_len+=g*(f+p),a&&(e.static_len+=g*(i[u*2+1]+p)));if(_!==0){do{for(f=c-1;e.bl_count[f]===0;)f--;e.bl_count[f]--,e.bl_count[f+1]+=2,e.bl_count[c]--,_-=2}while(_>0);for(f=c;f!==0;f--)for(u=e.bl_count[f];u!==0;)d=e.heap[--l],!(d>r)&&(n[d*2+1]!==f&&(e.opt_len+=(f-n[d*2+1])*n[d*2],n[d*2+1]=f),u--)}},de=(e,t,n)=>{let r=Array(16),i=0,a,o;for(a=1;a<=h;a++)i=i+n[a-1]<<1,r[a]=i;for(o=0;o<=t;o++){let t=e[o*2+1];t!==0&&(e[o*2]=ce(r[t]++,t))}},fe=()=>{let e,t,n,r,i,a=Array(16);for(n=0,r=0;r<l-1;r++)for(j[r]=n,e=0;e<1<<S[r];e++)A[n++]=r;for(A[n-1]=r,i=0,r=0;r<16;r++)for(ee[r]=i,e=0;e<1<<C[r];e++)k[i++]=r;for(i>>=7;r<f;r++)for(ee[r]=i<<7,e=0;e<1<<C[r]-7;e++)k[256+i++]=r;for(t=0;t<=h;t++)a[t]=0;for(e=0;e<=143;)D[e*2+1]=8,e++,a[8]++;for(;e<=255;)D[e*2+1]=9,e++,a[9]++;for(;e<=279;)D[e*2+1]=7,e++,a[7]++;for(;e<=287;)D[e*2+1]=8,e++,a[8]++;for(de(D,287,a),e=0;e<f;e++)O[e*2+1]=5,O[e*2]=ce(e,5);ne=new te(D,S,257,d,h),re=new te(O,C,0,f,h),ie=new te([],w,0,p,_)},pe=e=>{let t;for(t=0;t<d;t++)e.dyn_ltree[t*2]=0;for(t=0;t<f;t++)e.dyn_dtree[t*2]=0;for(t=0;t<p;t++)e.bl_tree[t*2]=0;e.dyn_ltree[v*2]=1,e.opt_len=e.static_len=0,e.sym_next=e.matches=0},me=e=>{e.bi_valid>8?se(e,e.bi_buf):e.bi_valid>0&&(e.pending_buf[e.pending++]=e.bi_buf),e.bi_buf=0,e.bi_valid=0},he=(e,t,n,r)=>{let i=t*2,a=n*2;return e[i]<e[a]||e[i]===e[a]&&r[t]<=r[n]},ge=(e,t,n)=>{let r=e.heap[n],i=n<<1;for(;i<=e.heap_len&&(i<e.heap_len&&he(t,e.heap[i+1],e.heap[i],e.depth)&&i++,!he(t,r,e.heap[i],e.depth));)e.heap[n]=e.heap[i],n=i,i<<=1;e.heap[n]=r},_e=(e,t,n)=>{let r,i,a=0,o,s;if(e.sym_next!==0)do r=e.pending_buf[e.sym_buf+a++]&255,r+=(e.pending_buf[e.sym_buf+a++]&255)<<8,i=e.pending_buf[e.sym_buf+a++],r===0?N(e,i,t):(o=A[i],N(e,o+u+1,t),s=S[o],s!==0&&(i-=j[o],M(e,i,s)),r--,o=oe(r),N(e,o,n),s=C[o],s!==0&&(r-=ee[o],M(e,r,s)));while(a<e.sym_next);N(e,v,t)},ve=(e,t)=>{let n=t.dyn_tree,r=t.stat_desc.static_tree,i=t.stat_desc.has_stree,a=t.stat_desc.elems,o,s,c=-1,l;for(e.heap_len=0,e.heap_max=m,o=0;o<a;o++)n[o*2]===0?n[o*2+1]=0:(e.heap[++e.heap_len]=c=o,e.depth[o]=0);for(;e.heap_len<2;)l=e.heap[++e.heap_len]=c<2?++c:0,n[l*2]=1,e.depth[l]=0,e.opt_len--,i&&(e.static_len-=r[l*2+1]);for(t.max_code=c,o=e.heap_len>>1;o>=1;o--)ge(e,n,o);l=a;do o=e.heap[1],e.heap[1]=e.heap[e.heap_len--],ge(e,n,1),s=e.heap[1],e.heap[--e.heap_max]=o,e.heap[--e.heap_max]=s,n[l*2]=n[o*2]+n[s*2],e.depth[l]=(e.depth[o]>=e.depth[s]?e.depth[o]:e.depth[s])+1,n[o*2+1]=n[s*2+1]=l,e.heap[1]=l++,ge(e,n,1);while(e.heap_len>=2);e.heap[--e.heap_max]=e.heap[1],ue(e,t),de(n,c,e.bl_count)},ye=(e,t,n)=>{let r,i=-1,a,o=t[1],s=0,c=7,l=4;for(o===0&&(c=138,l=3),t[(n+1)*2+1]=65535,r=0;r<=n;r++)a=o,o=t[(r+1)*2+1],!(++s<c&&a===o)&&(s<l?e.bl_tree[a*2]+=s:a===0?s<=10?e.bl_tree[b*2]++:e.bl_tree[x*2]++:(a!==i&&e.bl_tree[a*2]++,e.bl_tree[y*2]++),s=0,i=a,o===0?(c=138,l=3):a===o?(c=6,l=3):(c=7,l=4))},be=(e,t,n)=>{let r,i=-1,a,o=t[1],s=0,c=7,l=4;for(o===0&&(c=138,l=3),r=0;r<=n;r++)if(a=o,o=t[(r+1)*2+1],!(++s<c&&a===o)){if(s<l)do N(e,a,e.bl_tree);while(--s!==0);else a===0?s<=10?(N(e,b,e.bl_tree),M(e,s-3,3)):(N(e,x,e.bl_tree),M(e,s-11,7)):(a!==i&&(N(e,a,e.bl_tree),s--),N(e,y,e.bl_tree),M(e,s-3,2));s=0,i=a,o===0?(c=138,l=3):a===o?(c=6,l=3):(c=7,l=4)}},xe=e=>{let t;for(ye(e,e.dyn_ltree,e.l_desc.max_code),ye(e,e.dyn_dtree,e.d_desc.max_code),ve(e,e.bl_desc),t=p-1;t>=3&&e.bl_tree[T[t]*2+1]===0;t--);return e.opt_len+=3*(t+1)+5+5+4,t},Se=(e,t,n,r)=>{let i;for(M(e,t-257,5),M(e,n-1,5),M(e,r-4,4),i=0;i<r;i++)M(e,e.bl_tree[T[i]*2+1],3);be(e,e.dyn_ltree,t-1),be(e,e.dyn_dtree,n-1)},Ce=e=>{let t=4093624447,i;for(i=0;i<=31;i++,t>>>=1)if(t&1&&e.dyn_ltree[i*2]!==0)return n;if(e.dyn_ltree[18]!==0||e.dyn_ltree[20]!==0||e.dyn_ltree[26]!==0)return r;for(i=32;i<u;i++)if(e.dyn_ltree[i*2]!==0)return r;return n},we=!1,Te=e=>{we||(fe(),we=!0),e.l_desc=new ae(e.dyn_ltree,ne),e.d_desc=new ae(e.dyn_dtree,re),e.bl_desc=new ae(e.bl_tree,ie),e.bi_buf=0,e.bi_valid=0,pe(e)},Ee=(e,t,n,r)=>{M(e,(o<<1)+ +!!r,3),me(e),se(e,n),se(e,~n),n&&e.pending_buf.set(e.window.subarray(t,t+n),e.pending),e.pending+=n},De=e=>{M(e,s<<1,3),N(e,v,D),le(e)},Oe=(e,n,r,a)=>{let o,l,u=0;e.level>0?(e.strm.data_type===i&&(e.strm.data_type=Ce(e)),ve(e,e.l_desc),ve(e,e.d_desc),u=xe(e),o=e.opt_len+3+7>>>3,l=e.static_len+3+7>>>3,l<=o&&(o=l)):o=l=r+5,r+4<=o&&n!==-1?Ee(e,n,r,a):e.strategy===t||l===o?(M(e,(s<<1)+ +!!a,3),_e(e,D,O)):(M(e,(c<<1)+ +!!a,3),Se(e,e.l_desc.max_code+1,e.d_desc.max_code+1,u+1),_e(e,e.dyn_ltree,e.dyn_dtree)),pe(e),a&&me(e)},P=(e,t,n)=>(e.pending_buf[e.sym_buf+e.sym_next++]=t,e.pending_buf[e.sym_buf+e.sym_next++]=t>>8,e.pending_buf[e.sym_buf+e.sym_next++]=n,t===0?e.dyn_ltree[n*2]++:(e.matches++,t--,e.dyn_ltree[(A[n]+u+1)*2]++,e.dyn_dtree[oe(t)*2]++),e.sym_next===e.sym_end),ke=(e,t,n,r)=>{let i=e&65535|0,a=e>>>16&65535|0,o=0;for(;n!==0;){o=n>2e3?2e3:n,n-=o;do i=i+t[r++]|0,a=a+i|0;while(--o);i%=65521,a%=65521}return i|a<<16|0},Ae=new Uint32Array((()=>{let e,t=[];for(var n=0;n<256;n++){e=n;for(var r=0;r<8;r++)e=e&1?3988292384^e>>>1:e>>>1;t[n]=e}return t})()),F=(e,t,n,r)=>{let i=Ae,a=r+n;e^=-1;for(let n=r;n<a;n++)e=e>>>8^i[(e^t[n])&255];return e^-1},I={2:`need dictionary`,1:`stream end`,0:``,"-1":`file error`,"-2":`stream error`,"-3":`data error`,"-4":`insufficient memory`,"-5":`buffer error`,"-6":`incompatible version`},je=0,Me=1,Ne=2,Pe=3,Fe=4,Ie=5,Le=6,Re=0,ze=1,Be=2,Ve=-1,He=-2,Ue=-3,We=-4,Ge=-5,Ke=9,qe=15,Je=8,Ye=573,L=3,R=258,z=262,Xe=32,Ze=42,Qe=57,$e=69,et=73,tt=91,nt=103,B=113,rt=666,V=1,it=2,H=3,at=4,ot=3,U=(e,t)=>(e.msg=I[t],t),st=e=>e*2-(e>4?9:0),W=e=>{let t=e.length;for(;--t>=0;)e[t]=0},ct=e=>{let t,n,r,i=e.w_size;t=e.hash_size,r=t;do n=e.head[--r],e.head[r]=n>=i?n-i:0;while(--t);t=i,r=t;do n=e.prev[--r],e.prev[r]=n>=i?n-i:0;while(--t)},lt=(e,t,n)=>(t<<e.hash_shift^n)&e.hash_mask,G=(e,t)=>{let n;if(e.legacy_hash)n=e.ins_h=lt(e,e.ins_h,e.window[t+L-1]);else{let r=e.window,i=r[t]|r[t+1]<<8|r[t+2]<<16|r[t+3]<<24;n=e.ins_h=Math.imul(i,66521)+66521>>>16&e.hash_mask}let r=e.prev[t&e.w_mask]=e.head[n];return e.head[n]=t,r},K=e=>{let t=e.state,n=t.pending;n>e.avail_out&&(n=e.avail_out),n!==0&&(e.output.set(t.pending_buf.subarray(t.pending_out,t.pending_out+n),e.next_out),e.next_out+=n,t.pending_out+=n,e.total_out+=n,e.avail_out-=n,t.pending-=n,t.pending===0&&(t.pending_out=0))},q=(e,t)=>{Oe(e,e.block_start>=0?e.block_start:-1,e.strstart-e.block_start,t),e.block_start=e.strstart,K(e.strm)},J=(e,t)=>{e.pending_buf[e.pending++]=t},ut=(e,t)=>{e.pending_buf[e.pending++]=t>>>8&255,e.pending_buf[e.pending++]=t&255},dt=(e,t,n,r)=>{let i=e.avail_in;return i>r&&(i=r),i===0?0:(e.avail_in-=i,t.set(e.input.subarray(e.next_in,e.next_in+i),n),e.state.wrap===1?e.adler=ke(e.adler,t,i,n):e.state.wrap===2&&(e.adler=F(e.adler,t,i,n)),e.next_in+=i,e.total_in+=i,i)},ft=(e,t)=>{let n=e.max_chain_length,r=e.strstart,i,a,o=e.prev_length,s=e.nice_match,c=e.strstart>e.w_size-z?e.strstart-(e.w_size-z):0,l=e.window,u=e.w_mask,d=e.prev,f=e.strstart+R,p=l[r+o-1],m=l[r+o];e.prev_length>=e.good_match&&(n>>=2),s>e.lookahead&&(s=e.lookahead);do{if(i=t,l[i+o]!==m||l[i+o-1]!==p||l[i]!==l[r]||l[++i]!==l[r+1])continue;r+=2,i++;do;while(l[++r]===l[++i]&&l[++r]===l[++i]&&l[++r]===l[++i]&&l[++r]===l[++i]&&l[++r]===l[++i]&&l[++r]===l[++i]&&l[++r]===l[++i]&&l[++r]===l[++i]&&r<f);if(a=R-(f-r),r=f-R,a>o){if(e.match_start=t,o=a,a>=s)break;p=l[r+o-1],m=l[r+o]}}while((t=d[t&u])>c&&--n!==0);return o<=e.lookahead?o:e.lookahead},pt=e=>{let t=e.w_size,n,r,i;do{if(r=e.window_size-e.lookahead-e.strstart,e.strstart>=t+(t-z)&&(e.window.set(e.window.subarray(t,t+t-r),0),e.match_start-=t,e.strstart-=t,e.block_start-=t,e.insert>e.strstart&&(e.insert=e.strstart),ct(e),r+=t),e.strm.avail_in===0)break;if(n=dt(e.strm,e.window,e.strstart+e.lookahead,r),e.lookahead+=n,!e.legacy_hash){if(e.lookahead+e.insert>L)for(i=e.strstart-e.insert;e.insert&&(G(e,i),i++,e.insert--,!(e.lookahead+e.insert<=L)););}else if(e.lookahead+e.insert>=L)for(i=e.strstart-e.insert,e.ins_h=e.window[i],e.ins_h=lt(e,e.ins_h,e.window[i+1]);e.insert&&(G(e,i),i++,e.insert--,!(e.lookahead+e.insert<L)););}while(e.lookahead<z&&e.strm.avail_in!==0)},mt=(e,t)=>{let n=e.pending_buf_size-5>e.w_size?e.w_size:e.pending_buf_size-5,r,i,a,o=0,s=e.strm.avail_in;do{if(r=65535,a=e.bi_valid+42>>3,e.strm.avail_out<a||(a=e.strm.avail_out-a,i=e.strstart-e.block_start,r>i+e.strm.avail_in&&(r=i+e.strm.avail_in),r>a&&(r=a),r<n&&(r===0&&t!==4||t===0||r!==i+e.strm.avail_in)))break;o=+(t===4&&r===i+e.strm.avail_in),Ee(e,0,0,o),e.pending_buf[e.pending-4]=r,e.pending_buf[e.pending-3]=r>>8,e.pending_buf[e.pending-2]=~r,e.pending_buf[e.pending-1]=~r>>8,K(e.strm),i&&(i>r&&(i=r),e.strm.output.set(e.window.subarray(e.block_start,e.block_start+i),e.strm.next_out),e.strm.next_out+=i,e.strm.avail_out-=i,e.strm.total_out+=i,e.block_start+=i,r-=i),r&&(dt(e.strm,e.strm.output,e.strm.next_out,r),e.strm.next_out+=r,e.strm.avail_out-=r,e.strm.total_out+=r)}while(o===0);return s-=e.strm.avail_in,s&&(s>=e.w_size?(e.matches=2,e.window.set(e.strm.input.subarray(e.strm.next_in-e.w_size,e.strm.next_in),0),e.strstart=e.w_size,e.insert=e.strstart):(e.window_size-e.strstart<=s&&(e.strstart-=e.w_size,e.window.set(e.window.subarray(e.w_size,e.w_size+e.strstart),0),e.matches<2&&e.matches++,e.insert>e.strstart&&(e.insert=e.strstart)),e.window.set(e.strm.input.subarray(e.strm.next_in-s,e.strm.next_in),e.strstart),e.strstart+=s,e.insert+=s>e.w_size-e.insert?e.w_size-e.insert:s),e.block_start=e.strstart),e.high_water<e.strstart&&(e.high_water=e.strstart),o?at:t!==0&&t!==4&&e.strm.avail_in===0&&e.strstart===e.block_start?it:(a=e.window_size-e.strstart,e.strm.avail_in>a&&e.block_start>=e.w_size&&(e.block_start-=e.w_size,e.strstart-=e.w_size,e.window.set(e.window.subarray(e.w_size,e.w_size+e.strstart),0),e.matches<2&&e.matches++,a+=e.w_size,e.insert>e.strstart&&(e.insert=e.strstart)),a>e.strm.avail_in&&(a=e.strm.avail_in),a&&(dt(e.strm,e.window,e.strstart,a),e.strstart+=a,e.insert+=a>e.w_size-e.insert?e.w_size-e.insert:a),e.high_water<e.strstart&&(e.high_water=e.strstart),a=e.bi_valid+42>>3,a=e.pending_buf_size-a>65535?65535:e.pending_buf_size-a,n=a>e.w_size?e.w_size:a,i=e.strstart-e.block_start,(i>=n||(i||t===4)&&t!==0&&e.strm.avail_in===0&&i<=a)&&(r=i>a?a:i,o=+(t===4&&e.strm.avail_in===0&&r===i),Ee(e,e.block_start,r,o),e.block_start+=r,K(e.strm)),o?H:V)},ht=(e,t)=>{let n,r;for(;;){if(e.lookahead<z){if(pt(e),e.lookahead<z&&t===0)return V;if(e.lookahead===0)break}if(n=0,e.lookahead>=L&&(n=G(e,e.strstart)),n!==0&&e.strstart-n<=e.w_size-z&&(e.match_length=ft(e,n)),e.match_length>=L)if(r=P(e,e.strstart-e.match_start,e.match_length-L),e.lookahead-=e.match_length,e.match_length<=e.max_lazy_match&&e.lookahead>=L){e.match_length--;do e.strstart++,n=G(e,e.strstart);while(--e.match_length!==0);e.strstart++}else e.strstart+=e.match_length,e.match_length=0,e.legacy_hash&&(e.ins_h=e.window[e.strstart],e.ins_h=lt(e,e.ins_h,e.window[e.strstart+1]));else r=P(e,0,e.window[e.strstart]),e.lookahead--,e.strstart++;if(r&&(q(e,!1),e.strm.avail_out===0))return V}return e.insert=e.strstart<L-1?e.strstart:L-1,t===4?(q(e,!0),e.strm.avail_out===0?H:at):e.sym_next&&(q(e,!1),e.strm.avail_out===0)?V:it},gt=(e,t)=>{let n,r,i;for(;;){if(e.lookahead<z){if(pt(e),e.lookahead<z&&t===0)return V;if(e.lookahead===0)break}if(n=0,e.lookahead>=L&&(n=G(e,e.strstart)),e.prev_length=e.match_length,e.prev_match=e.match_start,e.match_length=L-1,n!==0&&e.prev_length<e.max_lazy_match&&e.strstart-n<=e.w_size-z&&(e.match_length=ft(e,n),e.match_length<=5&&(e.strategy===1||e.match_length===L&&e.strstart-e.match_start>4096)&&(e.match_length=L-1)),e.prev_length>=L&&e.match_length<=e.prev_length){i=e.strstart+e.lookahead-L,r=P(e,e.strstart-1-e.prev_match,e.prev_length-L),e.lookahead-=e.prev_length-1,e.prev_length-=2;do++e.strstart<=i&&(n=G(e,e.strstart));while(--e.prev_length!==0);if(e.match_available=0,e.match_length=L-1,e.strstart++,r&&(q(e,!1),e.strm.avail_out===0))return V}else if(e.match_available){if(r=P(e,0,e.window[e.strstart-1]),r&&q(e,!1),e.strstart++,e.lookahead--,e.strm.avail_out===0)return V}else e.match_available=1,e.strstart++,e.lookahead--}return e.match_available&&(r=P(e,0,e.window[e.strstart-1]),e.match_available=0),e.insert=e.strstart<L-1?e.strstart:L-1,t===4?(q(e,!0),e.strm.avail_out===0?H:at):e.sym_next&&(q(e,!1),e.strm.avail_out===0)?V:it},_t=(e,t)=>{let n,r,i,a,o=e.window;for(;;){if(e.lookahead<=R){if(pt(e),e.lookahead<=R&&t===0)return V;if(e.lookahead===0)break}if(e.match_length=0,e.lookahead>=L&&e.strstart>0&&(i=e.strstart-1,r=o[i],r===o[++i]&&r===o[++i]&&r===o[++i])){a=e.strstart+R;do;while(r===o[++i]&&r===o[++i]&&r===o[++i]&&r===o[++i]&&r===o[++i]&&r===o[++i]&&r===o[++i]&&r===o[++i]&&i<a);e.match_length=R-(a-i),e.match_length>e.lookahead&&(e.match_length=e.lookahead)}if(e.match_length>=L?(n=P(e,1,e.match_length-L),e.lookahead-=e.match_length,e.strstart+=e.match_length,e.match_length=0):(n=P(e,0,e.window[e.strstart]),e.lookahead--,e.strstart++),n&&(q(e,!1),e.strm.avail_out===0))return V}return e.insert=0,t===4?(q(e,!0),e.strm.avail_out===0?H:at):e.sym_next&&(q(e,!1),e.strm.avail_out===0)?V:it},vt=(e,t)=>{let n;for(;;){if(e.lookahead===0&&(pt(e),e.lookahead===0)){if(t===0)return V;break}if(e.match_length=0,n=P(e,0,e.window[e.strstart]),e.lookahead--,e.strstart++,n&&(q(e,!1),e.strm.avail_out===0))return V}return e.insert=0,t===4?(q(e,!0),e.strm.avail_out===0?H:at):e.sym_next&&(q(e,!1),e.strm.avail_out===0)?V:it},Y=class{constructor(e,t,n,r,i){this.good_length=e,this.max_lazy=t,this.nice_length=n,this.max_chain=r,this.func=i}},yt=[new Y(0,0,0,0,mt),new Y(4,4,8,4,ht),new Y(4,5,16,8,ht),new Y(4,6,32,32,ht),new Y(4,4,16,16,gt),new Y(8,16,32,32,gt),new Y(8,16,128,128,gt),new Y(8,32,128,256,gt),new Y(32,128,258,1024,gt),new Y(32,258,258,4096,gt)],bt=e=>{e.window_size=2*e.w_size,W(e.head),e.max_lazy_match=yt[e.level].max_lazy,e.good_match=yt[e.level].good_length,e.nice_match=yt[e.level].nice_length,e.max_chain_length=yt[e.level].max_chain,e.strstart=0,e.block_start=0,e.lookahead=0,e.insert=0,e.match_length=e.prev_length=L-1,e.match_available=0,e.ins_h=0},xt=class{constructor(){this.strm=null,this.status=0,this.pending_buf=null,this.pending_buf_size=0,this.pending_out=0,this.pending=0,this.wrap=0,this.gzhead=null,this.gzindex=0,this.method=8,this.last_flush=-1,this.w_size=0,this.w_bits=0,this.w_mask=0,this.window=null,this.window_size=0,this.prev=null,this.head=null,this.ins_h=0,this.legacy_hash=0,this.hash_size=0,this.hash_bits=0,this.hash_mask=0,this.hash_shift=0,this.block_start=0,this.match_length=0,this.prev_match=0,this.match_available=0,this.strstart=0,this.match_start=0,this.lookahead=0,this.prev_length=0,this.max_chain_length=0,this.max_lazy_match=0,this.level=0,this.strategy=0,this.good_match=0,this.nice_match=0,this.dyn_ltree=new Uint16Array(Ye*2),this.dyn_dtree=new Uint16Array(122),this.bl_tree=new Uint16Array(78),W(this.dyn_ltree),W(this.dyn_dtree),W(this.bl_tree),this.l_desc=null,this.d_desc=null,this.bl_desc=null,this.bl_count=new Uint16Array(16),this.heap=new Uint16Array(573),W(this.heap),this.heap_len=0,this.heap_max=0,this.depth=new Uint16Array(573),W(this.depth),this.sym_buf=0,this.lit_bufsize=0,this.sym_next=0,this.sym_end=0,this.opt_len=0,this.static_len=0,this.matches=0,this.insert=0,this.bi_buf=0,this.bi_valid=0}},St=e=>{if(!e)return 1;let t=e.state;return+(!t||t.strm!==e||t.status!==Ze&&t.status!==Qe&&t.status!==$e&&t.status!==et&&t.status!==tt&&t.status!==nt&&t.status!==B&&t.status!==rt)},Ct=e=>{if(St(e))return U(e,-2);e.total_in=e.total_out=0,e.data_type=2;let t=e.state;return t.pending=0,t.pending_out=0,t.wrap<0&&(t.wrap=-t.wrap),t.status=t.wrap===2?Qe:t.wrap?Ze:B,e.adler=t.wrap===2?0:1,t.last_flush=-2,Te(t),0},wt=e=>{let t=Ct(e);return t===0&&bt(e.state),t},Tt=(e,t)=>St(e)||e.state.wrap!==2?-2:(e.state.gzhead=t,0),Et=(e,t,n,r,i,a,o)=>{if(!e)return-2;let s=1;if(t===-1&&(t=6),r<0?(s=0,r=-r):r>15&&(s=2,r-=16),i<1||i>Ke||n!==8||r<8||r>15||t<0||t>9||a<0||a>4||r===8&&s!==1)return U(e,-2);r===8&&(r=9);let c=new xt;return e.state=c,c.strm=e,c.status=Ze,c.wrap=s,c.gzhead=null,c.w_bits=r,c.w_size=1<<c.w_bits,c.w_mask=c.w_size-1,c.legacy_hash=+!!o,c.hash_bits=i+7,!c.legacy_hash&&c.hash_bits<15&&(c.hash_bits=15),c.hash_size=1<<c.hash_bits,c.hash_mask=c.hash_size-1,c.hash_shift=~~((c.hash_bits+L-1)/L),c.window=new Uint8Array(c.w_size*2),c.head=new Uint16Array(c.hash_size),c.prev=new Uint16Array(c.w_size),c.lit_bufsize=1<<i+6,c.pending_buf_size=c.lit_bufsize*4,c.pending_buf=new Uint8Array(c.pending_buf_size),c.sym_buf=c.lit_bufsize,c.sym_end=(c.lit_bufsize-1)*3,c.level=t,c.strategy=a,c.method=n,wt(e)},Dt=(e,t)=>Et(e,t,8,qe,Je,0),Ot=(e,t)=>{if(St(e)||t>5||t<0)return e?U(e,-2):-2;let n=e.state;if(!e.output||e.avail_in!==0&&!e.input||n.status===rt&&t!==4)return U(e,e.avail_out===0?-5:-2);let r=n.last_flush;if(n.last_flush=t,n.pending!==0){if(K(e),e.avail_out===0)return n.last_flush=-1,0}else if(e.avail_in===0&&st(t)<=st(r)&&t!==4)return U(e,-5);if(n.status===rt&&e.avail_in!==0)return U(e,-5);if(n.status===Ze&&n.wrap===0&&(n.status=B),n.status===Ze){let t=8+(n.w_bits-8<<4)<<8,r=-1;if(r=n.strategy>=2||n.level<2?0:n.level<6?1:n.level===6?2:3,t|=r<<6,n.strstart!==0&&(t|=Xe),t+=31-t%31,ut(n,t),n.strstart!==0&&(ut(n,e.adler>>>16),ut(n,e.adler&65535)),e.adler=1,n.status=B,K(e),n.pending!==0)return n.last_flush=-1,0}if(n.status===Qe){if(e.adler=0,J(n,31),J(n,139),J(n,8),n.gzhead)J(n,+!!n.gzhead.text+(n.gzhead.hcrc?2:0)+(n.gzhead.extra?4:0)+(n.gzhead.name?8:0)+(n.gzhead.comment?16:0)),J(n,n.gzhead.time&255),J(n,n.gzhead.time>>8&255),J(n,n.gzhead.time>>16&255),J(n,n.gzhead.time>>24&255),J(n,n.level===9?2:n.strategy>=2||n.level<2?4:0),J(n,n.gzhead.os&255),n.gzhead.extra&&n.gzhead.extra.length&&(J(n,n.gzhead.extra.length&255),J(n,n.gzhead.extra.length>>8&255)),n.gzhead.hcrc&&(e.adler=F(e.adler,n.pending_buf,n.pending,0)),n.gzindex=0,n.status=$e;else if(J(n,0),J(n,0),J(n,0),J(n,0),J(n,0),J(n,n.level===9?2:n.strategy>=2||n.level<2?4:0),J(n,ot),n.status=B,K(e),n.pending!==0)return n.last_flush=-1,0}if(n.status===$e){if(n.gzhead.extra){let t=n.pending,r=(n.gzhead.extra.length&65535)-n.gzindex;for(;n.pending+r>n.pending_buf_size;){let i=n.pending_buf_size-n.pending;if(n.pending_buf.set(n.gzhead.extra.subarray(n.gzindex,n.gzindex+i),n.pending),n.pending=n.pending_buf_size,n.gzhead.hcrc&&n.pending>t&&(e.adler=F(e.adler,n.pending_buf,n.pending-t,t)),n.gzindex+=i,K(e),n.pending!==0)return n.last_flush=-1,0;t=0,r-=i}let i=new Uint8Array(n.gzhead.extra);n.pending_buf.set(i.subarray(n.gzindex,n.gzindex+r),n.pending),n.pending+=r,n.gzhead.hcrc&&n.pending>t&&(e.adler=F(e.adler,n.pending_buf,n.pending-t,t)),n.gzindex=0}n.status=et}if(n.status===et){if(n.gzhead.name){let t=n.pending,r;do{if(n.pending===n.pending_buf_size){if(n.gzhead.hcrc&&n.pending>t&&(e.adler=F(e.adler,n.pending_buf,n.pending-t,t)),K(e),n.pending!==0)return n.last_flush=-1,0;t=0}r=n.gzindex<n.gzhead.name.length?n.gzhead.name.charCodeAt(n.gzindex++)&255:0,J(n,r)}while(r!==0);n.gzhead.hcrc&&n.pending>t&&(e.adler=F(e.adler,n.pending_buf,n.pending-t,t)),n.gzindex=0}n.status=tt}if(n.status===tt){if(n.gzhead.comment){let t=n.pending,r;do{if(n.pending===n.pending_buf_size){if(n.gzhead.hcrc&&n.pending>t&&(e.adler=F(e.adler,n.pending_buf,n.pending-t,t)),K(e),n.pending!==0)return n.last_flush=-1,0;t=0}r=n.gzindex<n.gzhead.comment.length?n.gzhead.comment.charCodeAt(n.gzindex++)&255:0,J(n,r)}while(r!==0);n.gzhead.hcrc&&n.pending>t&&(e.adler=F(e.adler,n.pending_buf,n.pending-t,t))}n.status=nt}if(n.status===nt){if(n.gzhead.hcrc){if(n.pending+2>n.pending_buf_size&&(K(e),n.pending!==0))return n.last_flush=-1,0;J(n,e.adler&255),J(n,e.adler>>8&255),e.adler=0}if(n.status=B,K(e),n.pending!==0)return n.last_flush=-1,0}if(e.avail_in!==0||n.lookahead!==0||t!==0&&n.status!==rt){let r=n.level===0?mt(n,t):n.strategy===2?vt(n,t):n.strategy===3?_t(n,t):yt[n.level].func(n,t);if((r===H||r===at)&&(n.status=rt),r===V||r===H)return e.avail_out===0&&(n.last_flush=-1),0;if(r===it&&(t===1?De(n):t!==5&&(Ee(n,0,0,!1),t===3&&(W(n.head),n.lookahead===0&&(n.strstart=0,n.block_start=0,n.insert=0))),K(e),e.avail_out===0))return n.last_flush=-1,0}return t===4?n.wrap<=0?1:(n.wrap===2?(J(n,e.adler&255),J(n,e.adler>>8&255),J(n,e.adler>>16&255),J(n,e.adler>>24&255),J(n,e.total_in&255),J(n,e.total_in>>8&255),J(n,e.total_in>>16&255),J(n,e.total_in>>24&255)):(ut(n,e.adler>>>16),ut(n,e.adler&65535)),K(e),n.wrap>0&&(n.wrap=-n.wrap),+(n.pending===0)):0},kt=e=>{if(St(e))return-2;let t=e.state.status;return e.state=null,t===B?U(e,-3):0},At=(e,t)=>{let n=t.length;if(St(e))return-2;let r=e.state,i=r.wrap;if(i===2||i===1&&r.status!==Ze||r.lookahead)return-2;if(i===1&&(e.adler=ke(e.adler,t,n,0)),r.wrap=0,n>=r.w_size){i===0&&(W(r.head),r.strstart=0,r.block_start=0,r.insert=0);let e=new Uint8Array(r.w_size);e.set(t.subarray(n-r.w_size,n),0),t=e,n=r.w_size}let a=e.avail_in,o=e.next_in,s=e.input;for(e.avail_in=n,e.next_in=0,e.input=t,pt(r);r.lookahead>=L;){let e=r.strstart,t=r.lookahead-(L-1);do G(r,e),e++;while(--t);r.strstart=e,r.lookahead=L-1,pt(r)}return r.strstart+=r.lookahead,r.block_start=r.strstart,r.insert=r.lookahead,r.lookahead=0,r.match_length=r.prev_length=L-1,r.match_available=0,e.next_in=o,e.input=s,e.avail_in=a,r.wrap=i,0},jt=16209,Mt=16191;function Nt(e,t){let n,r,i,a,o,s,c,l,u,d,f,p,m,h,g,_,v,y,b,x,S,C,w,T,E=e.state;n=e.next_in,w=e.input,r=n+(e.avail_in-5),i=e.next_out,T=e.output,a=i-(t-e.avail_out),o=i+(e.avail_out-257),s=E.dmax,c=E.wsize,l=E.whave,u=E.wnext,d=E.window,f=E.hold,p=E.bits,m=E.lencode,h=E.distcode,g=(1<<E.lenbits)-1,_=(1<<E.distbits)-1;top:do{p<15&&(f+=w[n++]<<p,p+=8,f+=w[n++]<<p,p+=8),v=m[f&g];dolen:for(;;){if(y=v>>>24,f>>>=y,p-=y,y=v>>>16&255,y===0)T[i++]=v&65535;else if(y&16){b=v&65535,y&=15,y&&(p<y&&(f+=w[n++]<<p,p+=8),b+=f&(1<<y)-1,f>>>=y,p-=y),p<15&&(f+=w[n++]<<p,p+=8,f+=w[n++]<<p,p+=8),v=h[f&_];dodist:for(;;){if(y=v>>>24,f>>>=y,p-=y,y=v>>>16&255,y&16){if(x=v&65535,y&=15,p<y&&(f+=w[n++]<<p,p+=8,p<y&&(f+=w[n++]<<p,p+=8)),x+=f&(1<<y)-1,x>s){e.msg=`invalid distance too far back`,E.mode=jt;break top}if(f>>>=y,p-=y,y=i-a,x>y){if(y=x-y,y>l&&E.sane){e.msg=`invalid distance too far back`,E.mode=jt;break top}if(S=0,C=d,u===0){if(S+=c-y,y<b){b-=y;do T[i++]=d[S++];while(--y);S=i-x,C=T}}else if(u<y){if(S+=c+u-y,y-=u,y<b){b-=y;do T[i++]=d[S++];while(--y);if(S=0,u<b){y=u,b-=y;do T[i++]=d[S++];while(--y);S=i-x,C=T}}}else if(S+=u-y,y<b){b-=y;do T[i++]=d[S++];while(--y);S=i-x,C=T}for(;b>2;)T[i++]=C[S++],T[i++]=C[S++],T[i++]=C[S++],b-=3;b&&(T[i++]=C[S++],b>1&&(T[i++]=C[S++]))}else{S=i-x;do T[i++]=T[S++],T[i++]=T[S++],T[i++]=T[S++],b-=3;while(b>2);b&&(T[i++]=T[S++],b>1&&(T[i++]=T[S++]))}}else if(y&64){e.msg=`invalid distance code`,E.mode=jt;break top}else{v=h[(v&65535)+(f&(1<<y)-1)];continue dodist}break}}else if(!(y&64)){v=m[(v&65535)+(f&(1<<y)-1)];continue dolen}else if(y&32){E.mode=Mt;break top}else{e.msg=`invalid literal/length code`,E.mode=jt;break top}break}}while(n<r&&i<o);b=p>>3,n-=b,p-=b<<3,f&=(1<<p)-1,e.next_in=n,e.next_out=i,e.avail_in=n<r?5+(r-n):5-(n-r),e.avail_out=i<o?257+(o-i):257-(i-o),E.hold=f,E.bits=p}var Pt=15,Ft=852,It=592,Lt=0,Rt=1,zt=2,Bt=new Uint16Array([3,4,5,6,7,8,9,10,11,13,15,17,19,23,27,31,35,43,51,59,67,83,99,115,131,163,195,227,258,0,0]),Vt=new Uint8Array([16,16,16,16,16,16,16,16,17,17,17,17,18,18,18,18,19,19,19,19,20,20,20,20,21,21,21,21,16,199,75]),Ht=new Uint16Array([1,2,3,4,5,7,9,13,17,25,33,49,65,97,129,193,257,385,513,769,1025,1537,2049,3073,4097,6145,8193,12289,16385,24577,0,0]),Ut=new Uint8Array([16,16,16,16,17,17,18,18,19,19,20,20,21,21,22,22,23,23,24,24,25,25,26,26,27,27,28,28,29,29,64,64]),Wt=(e,t,n,r,i,a,o,s)=>{let c=s.bits,l=0,u=0,d=0,f=0,p=0,m=0,h=0,g=0,_=0,v=0,y,b,x,S,C,w=null,T,E=new Uint16Array(16),D=new Uint16Array(16),O=null,k,A,j;for(l=0;l<=Pt;l++)E[l]=0;for(u=0;u<r;u++)E[t[n+u]]++;for(p=c,f=Pt;f>=1&&E[f]===0;f--);if(p>f&&(p=f),f===0)return i[a++]=20971520,i[a++]=20971520,s.bits=1,0;for(d=1;d<f&&E[d]===0;d++);for(p<d&&(p=d),g=1,l=1;l<=Pt;l++)if(g<<=1,g-=E[l],g<0)return-1;if(g>0&&(e===Lt||f!==1))return-1;for(D[1]=0,l=1;l<Pt;l++)D[l+1]=D[l]+E[l];for(u=0;u<r;u++)t[n+u]!==0&&(o[D[t[n+u]]++]=u);if(e===Lt?(w=O=o,T=20):e===Rt?(w=Bt,O=Vt,T=257):(w=Ht,O=Ut,T=0),v=0,u=0,l=d,C=a,m=p,h=0,x=-1,_=1<<p,S=_-1,e===Rt&&_>Ft||e===zt&&_>It)return 1;for(;;){k=l-h,o[u]+1<T?(A=0,j=o[u]):o[u]>=T?(A=O[o[u]-T],j=w[o[u]-T]):(A=96,j=0),y=1<<l-h,b=1<<m,d=b;do b-=y,i[C+(v>>h)+b]=k<<24|A<<16|j|0;while(b!==0);for(y=1<<l-1;v&y;)y>>=1;if(y===0?v=0:(v&=y-1,v+=y),u++,--E[l]===0){if(l===f)break;l=t[n+o[u]]}if(l>p&&(v&S)!==x){for(h===0&&(h=p),C+=d,m=l-h,g=1<<m;m+h<f&&(g-=E[m+h],!(g<=0));)m++,g<<=1;if(_+=1<<m,e===Rt&&_>Ft||e===zt&&_>It)return 1;x=v&S,i[x]=p<<24|m<<16|C-a|0}}return v!==0&&(i[C+v]=l-h<<24|4194304),s.bits=p,0},Gt=0,Kt=1,qt=2,Jt=16180,Yt=16181,Xt=16182,Zt=16183,Qt=16184,$t=16185,en=16186,tn=16187,nn=16188,rn=16189,an=16190,X=16191,on=16192,sn=16193,cn=16194,ln=16195,un=16196,dn=16197,fn=16198,pn=16199,mn=16200,hn=16201,gn=16202,_n=16203,vn=16204,yn=16205,bn=16206,xn=16207,Sn=16208,Z=16209,Cn=16210,wn=16211,Tn=852,En=592,Dn=15,On=e=>(e>>>24&255)+(e>>>8&65280)+((e&65280)<<8)+((e&255)<<24),kn=class{constructor(){this.strm=null,this.mode=0,this.last=!1,this.wrap=0,this.havedict=!1,this.flags=0,this.dmax=0,this.check=0,this.total=0,this.head=null,this.wbits=0,this.wsize=0,this.whave=0,this.wnext=0,this.window=null,this.hold=0,this.bits=0,this.length=0,this.offset=0,this.extra=0,this.lencode=null,this.distcode=null,this.lenbits=0,this.distbits=0,this.ncode=0,this.nlen=0,this.ndist=0,this.have=0,this.next=null,this.lens=new Uint16Array(320),this.work=new Uint16Array(288),this.lendyn=null,this.distdyn=null,this.sane=0,this.back=0,this.was=0}},Q=e=>{if(!e)return 1;let t=e.state;return+(!t||t.strm!==e||t.mode<Jt||t.mode>wn)},An=e=>{if(Q(e))return-2;let t=e.state;return e.total_in=e.total_out=t.total=0,e.msg=``,t.wrap&&(e.adler=t.wrap&1),t.mode=Jt,t.last=0,t.havedict=0,t.flags=-1,t.dmax=32768,t.head=null,t.hold=0,t.bits=0,t.lencode=t.lendyn=new Int32Array(Tn),t.distcode=t.distdyn=new Int32Array(En),t.sane=1,t.back=-1,0},jn=e=>{if(Q(e))return-2;let t=e.state;return t.wsize=0,t.whave=0,t.wnext=0,An(e)},Mn=(e,t)=>{let n;if(Q(e))return-2;let r=e.state;return t<0?(n=0,t=-t):(n=(t>>4)+5,t<48&&(t&=15)),t&&(t<8||t>15)?-2:(r.window!==null&&r.wbits!==t&&(r.window=null),r.wrap=n,r.wbits=t,jn(e))},Nn=(e,t)=>{if(!e)return-2;let n=new kn;e.state=n,n.strm=e,n.window=null,n.mode=Jt;let r=Mn(e,t);return r!==0&&(e.state=null),r},Pn=e=>Nn(e,Dn),Fn=!0,In,Ln,Rn=e=>{if(Fn){In=new Int32Array(512),Ln=new Int32Array(32);let t=0;for(;t<144;)e.lens[t++]=8;for(;t<256;)e.lens[t++]=9;for(;t<280;)e.lens[t++]=7;for(;t<288;)e.lens[t++]=8;for(Wt(Kt,e.lens,0,288,In,0,e.work,{bits:9}),t=0;t<32;)e.lens[t++]=5;Wt(qt,e.lens,0,32,Ln,0,e.work,{bits:5}),Fn=!1}e.lencode=In,e.lenbits=9,e.distcode=Ln,e.distbits=5},zn=(e,t,n,r)=>{let i,a=e.state;return a.window===null&&(a.window=new Uint8Array(1<<a.wbits)),a.wsize===0&&(a.wsize=1<<a.wbits,a.wnext=0,a.whave=0),r>=a.wsize?(a.window.set(t.subarray(n-a.wsize,n),0),a.wnext=0,a.whave=a.wsize):(i=a.wsize-a.wnext,i>r&&(i=r),a.window.set(t.subarray(n-r,n-r+i),a.wnext),r-=i,r?(a.window.set(t.subarray(n-r,n),0),a.wnext=r,a.whave=a.wsize):(a.wnext+=i,a.wnext===a.wsize&&(a.wnext=0),a.whave<a.wsize&&(a.whave+=i))),0},Bn=(e,t)=>{let n,r,i,a,o,s,c,l,u,d,f,p,m,h,g=0,_,v,y,b,x,S,C,w,T=new Uint8Array(4),E,D,O=new Uint8Array([16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15]);if(Q(e)||!e.output||!e.input&&e.avail_in!==0)return-2;n=e.state,n.mode===X&&(n.mode=on),o=e.next_out,i=e.output,c=e.avail_out,a=e.next_in,r=e.input,s=e.avail_in,l=n.hold,u=n.bits,d=s,f=c,w=0;inf_leave:for(;;)switch(n.mode){case Jt:if(n.wrap===0){n.mode=on;break}for(;u<16;){if(s===0)break inf_leave;s--,l+=r[a++]<<u,u+=8}if(n.wrap&2&&l===35615){n.wbits===0&&(n.wbits=15),n.check=0,T[0]=l&255,T[1]=l>>>8&255,n.check=F(n.check,T,2,0),l=0,u=0,n.mode=Yt;break}if(n.head&&(n.head.done=!1),!(n.wrap&1)||(((l&255)<<8)+(l>>8))%31){e.msg=`incorrect header check`,n.mode=Z;break}if((l&15)!=8){e.msg=`unknown compression method`,n.mode=Z;break}if(l>>>=4,u-=4,C=(l&15)+8,n.wbits===0&&(n.wbits=C),C>15||C>n.wbits){e.msg=`invalid window size`,n.mode=Z;break}n.dmax=1<<n.wbits,n.flags=0,e.adler=n.check=1,n.mode=l&512?rn:X,l=0,u=0;break;case Yt:for(;u<16;){if(s===0)break inf_leave;s--,l+=r[a++]<<u,u+=8}if(n.flags=l,(n.flags&255)!=8){e.msg=`unknown compression method`,n.mode=Z;break}if(n.flags&57344){e.msg=`unknown header flags set`,n.mode=Z;break}n.head&&(n.head.text=l>>8&1),n.flags&512&&n.wrap&4&&(T[0]=l&255,T[1]=l>>>8&255,n.check=F(n.check,T,2,0)),l=0,u=0,n.mode=Xt;case Xt:for(;u<32;){if(s===0)break inf_leave;s--,l+=r[a++]<<u,u+=8}n.head&&(n.head.time=l),n.flags&512&&n.wrap&4&&(T[0]=l&255,T[1]=l>>>8&255,T[2]=l>>>16&255,T[3]=l>>>24&255,n.check=F(n.check,T,4,0)),l=0,u=0,n.mode=Zt;case Zt:for(;u<16;){if(s===0)break inf_leave;s--,l+=r[a++]<<u,u+=8}n.head&&(n.head.xflags=l&255,n.head.os=l>>8),n.flags&512&&n.wrap&4&&(T[0]=l&255,T[1]=l>>>8&255,n.check=F(n.check,T,2,0)),l=0,u=0,n.mode=Qt;case Qt:if(n.flags&1024){for(;u<16;){if(s===0)break inf_leave;s--,l+=r[a++]<<u,u+=8}n.length=l,n.head&&(n.head.extra_len=l),n.flags&512&&n.wrap&4&&(T[0]=l&255,T[1]=l>>>8&255,n.check=F(n.check,T,2,0)),l=0,u=0}else n.head&&(n.head.extra=null);n.mode=$t;case $t:if(n.flags&1024&&(p=n.length,p>s&&(p=s),p&&(n.head&&(C=n.head.extra_len-n.length,n.head.extra||(n.head.extra=new Uint8Array(n.head.extra_len)),n.head.extra.set(r.subarray(a,a+p),C)),n.flags&512&&n.wrap&4&&(n.check=F(n.check,r,p,a)),s-=p,a+=p,n.length-=p),n.length))break inf_leave;n.length=0,n.mode=en;case en:if(n.flags&2048){if(s===0)break inf_leave;p=0;do C=r[a+p++],n.head&&C&&n.length<65536&&(n.head.name+=String.fromCharCode(C));while(C&&p<s);if(n.flags&512&&n.wrap&4&&(n.check=F(n.check,r,p,a)),s-=p,a+=p,C)break inf_leave}else n.head&&(n.head.name=null);n.length=0,n.mode=tn;case tn:if(n.flags&4096){if(s===0)break inf_leave;p=0;do C=r[a+p++],n.head&&C&&n.length<65536&&(n.head.comment+=String.fromCharCode(C));while(C&&p<s);if(n.flags&512&&n.wrap&4&&(n.check=F(n.check,r,p,a)),s-=p,a+=p,C)break inf_leave}else n.head&&(n.head.comment=null);n.mode=nn;case nn:if(n.flags&512){for(;u<16;){if(s===0)break inf_leave;s--,l+=r[a++]<<u,u+=8}if(n.wrap&4&&l!==(n.check&65535)){e.msg=`header crc mismatch`,n.mode=Z;break}l=0,u=0}n.head&&(n.head.hcrc=n.flags>>9&1,n.head.done=!0),e.adler=n.check=0,n.mode=X;break;case rn:for(;u<32;){if(s===0)break inf_leave;s--,l+=r[a++]<<u,u+=8}e.adler=n.check=On(l),l=0,u=0,n.mode=an;case an:if(n.havedict===0)return e.next_out=o,e.avail_out=c,e.next_in=a,e.avail_in=s,n.hold=l,n.bits=u,2;e.adler=n.check=1,n.mode=X;case X:if(t===5||t===6)break inf_leave;case on:if(n.last){l>>>=u&7,u-=u&7,n.mode=bn;break}for(;u<3;){if(s===0)break inf_leave;s--,l+=r[a++]<<u,u+=8}switch(n.last=l&1,l>>>=1,--u,l&3){case 0:n.mode=sn;break;case 1:if(Rn(n),n.mode=pn,t===6){l>>>=2,u-=2;break inf_leave}break;case 2:n.mode=un;break;case 3:e.msg=`invalid block type`,n.mode=Z}l>>>=2,u-=2;break;case sn:for(l>>>=u&7,u-=u&7;u<32;){if(s===0)break inf_leave;s--,l+=r[a++]<<u,u+=8}if((l&65535)!=(l>>>16^65535)){e.msg=`invalid stored block lengths`,n.mode=Z;break}if(n.length=l&65535,l=0,u=0,n.mode=cn,t===6)break inf_leave;case cn:n.mode=ln;case ln:if(p=n.length,p){if(p>s&&(p=s),p>c&&(p=c),p===0)break inf_leave;i.set(r.subarray(a,a+p),o),s-=p,a+=p,c-=p,o+=p,n.length-=p;break}n.mode=X;break;case un:for(;u<14;){if(s===0)break inf_leave;s--,l+=r[a++]<<u,u+=8}if(n.nlen=(l&31)+257,l>>>=5,u-=5,n.ndist=(l&31)+1,l>>>=5,u-=5,n.ncode=(l&15)+4,l>>>=4,u-=4,n.nlen>286||n.ndist>30){e.msg=`too many length or distance symbols`,n.mode=Z;break}n.have=0,n.mode=dn;case dn:for(;n.have<n.ncode;){for(;u<3;){if(s===0)break inf_leave;s--,l+=r[a++]<<u,u+=8}n.lens[O[n.have++]]=l&7,l>>>=3,u-=3}for(;n.have<19;)n.lens[O[n.have++]]=0;if(n.lencode=n.lendyn,n.lenbits=7,E={bits:n.lenbits},w=Wt(Gt,n.lens,0,19,n.lencode,0,n.work,E),n.lenbits=E.bits,w){e.msg=`invalid code lengths set`,n.mode=Z;break}n.have=0,n.mode=fn;case fn:for(;n.have<n.nlen+n.ndist;){for(;g=n.lencode[l&(1<<n.lenbits)-1],_=g>>>24,v=g>>>16&255,y=g&65535,!(_<=u);){if(s===0)break inf_leave;s--,l+=r[a++]<<u,u+=8}if(y<16)l>>>=_,u-=_,n.lens[n.have++]=y;else{if(y===16){for(D=_+2;u<D;){if(s===0)break inf_leave;s--,l+=r[a++]<<u,u+=8}if(l>>>=_,u-=_,n.have===0){e.msg=`invalid bit length repeat`,n.mode=Z;break}C=n.lens[n.have-1],p=3+(l&3),l>>>=2,u-=2}else if(y===17){for(D=_+3;u<D;){if(s===0)break inf_leave;s--,l+=r[a++]<<u,u+=8}l>>>=_,u-=_,C=0,p=3+(l&7),l>>>=3,u-=3}else{for(D=_+7;u<D;){if(s===0)break inf_leave;s--,l+=r[a++]<<u,u+=8}l>>>=_,u-=_,C=0,p=11+(l&127),l>>>=7,u-=7}if(n.have+p>n.nlen+n.ndist){e.msg=`invalid bit length repeat`,n.mode=Z;break}for(;p--;)n.lens[n.have++]=C}}if(n.mode===Z)break;if(n.lens[256]===0){e.msg=`invalid code -- missing end-of-block`,n.mode=Z;break}if(n.lenbits=9,E={bits:n.lenbits},w=Wt(Kt,n.lens,0,n.nlen,n.lencode,0,n.work,E),n.lenbits=E.bits,w){e.msg=`invalid literal/lengths set`,n.mode=Z;break}if(n.distbits=6,n.distcode=n.distdyn,E={bits:n.distbits},w=Wt(qt,n.lens,n.nlen,n.ndist,n.distcode,0,n.work,E),n.distbits=E.bits,w){e.msg=`invalid distances set`,n.mode=Z;break}if(n.mode=pn,t===6)break inf_leave;case pn:n.mode=mn;case mn:if(s>=6&&c>=258){e.next_out=o,e.avail_out=c,e.next_in=a,e.avail_in=s,n.hold=l,n.bits=u,Nt(e,f),o=e.next_out,i=e.output,c=e.avail_out,a=e.next_in,r=e.input,s=e.avail_in,l=n.hold,u=n.bits,n.mode===X&&(n.back=-1);break}for(n.back=0;g=n.lencode[l&(1<<n.lenbits)-1],_=g>>>24,v=g>>>16&255,y=g&65535,!(_<=u);){if(s===0)break inf_leave;s--,l+=r[a++]<<u,u+=8}if(v&&!(v&240)){for(b=_,x=v,S=y;g=n.lencode[S+((l&(1<<b+x)-1)>>b)],_=g>>>24,v=g>>>16&255,y=g&65535,!(b+_<=u);){if(s===0)break inf_leave;s--,l+=r[a++]<<u,u+=8}l>>>=b,u-=b,n.back+=b}if(l>>>=_,u-=_,n.back+=_,n.length=y,v===0){n.mode=yn;break}if(v&32){n.back=-1,n.mode=X;break}if(v&64){e.msg=`invalid literal/length code`,n.mode=Z;break}n.extra=v&15,n.mode=hn;case hn:if(n.extra){for(D=n.extra;u<D;){if(s===0)break inf_leave;s--,l+=r[a++]<<u,u+=8}n.length+=l&(1<<n.extra)-1,l>>>=n.extra,u-=n.extra,n.back+=n.extra}n.was=n.length,n.mode=gn;case gn:for(;g=n.distcode[l&(1<<n.distbits)-1],_=g>>>24,v=g>>>16&255,y=g&65535,!(_<=u);){if(s===0)break inf_leave;s--,l+=r[a++]<<u,u+=8}if(!(v&240)){for(b=_,x=v,S=y;g=n.distcode[S+((l&(1<<b+x)-1)>>b)],_=g>>>24,v=g>>>16&255,y=g&65535,!(b+_<=u);){if(s===0)break inf_leave;s--,l+=r[a++]<<u,u+=8}l>>>=b,u-=b,n.back+=b}if(l>>>=_,u-=_,n.back+=_,v&64){e.msg=`invalid distance code`,n.mode=Z;break}n.offset=y,n.extra=v&15,n.mode=_n;case _n:if(n.extra){for(D=n.extra;u<D;){if(s===0)break inf_leave;s--,l+=r[a++]<<u,u+=8}n.offset+=l&(1<<n.extra)-1,l>>>=n.extra,u-=n.extra,n.back+=n.extra}if(n.offset>n.dmax){e.msg=`invalid distance too far back`,n.mode=Z;break}n.mode=vn;case vn:if(c===0)break inf_leave;if(p=f-c,n.offset>p){if(p=n.offset-p,p>n.whave&&n.sane){e.msg=`invalid distance too far back`,n.mode=Z;break}p>n.wnext?(p-=n.wnext,m=n.wsize-p):m=n.wnext-p,p>n.length&&(p=n.length),h=n.window}else h=i,m=o-n.offset,p=n.length;p>c&&(p=c),c-=p,n.length-=p;do i[o++]=h[m++];while(--p);n.length===0&&(n.mode=mn);break;case yn:if(c===0)break inf_leave;i[o++]=n.length,c--,n.mode=mn;break;case bn:if(n.wrap){for(;u<32;){if(s===0)break inf_leave;s--,l|=r[a++]<<u,u+=8}if(f-=c,e.total_out+=f,n.total+=f,n.wrap&4&&f&&(e.adler=n.check=n.flags?F(n.check,i,f,o-f):ke(n.check,i,f,o-f)),f=c,n.wrap&4&&(n.flags?l:On(l))!==n.check){e.msg=`incorrect data check`,n.mode=Z;break}l=0,u=0}n.mode=xn;case xn:if(n.wrap&&n.flags){for(;u<32;){if(s===0)break inf_leave;s--,l+=r[a++]<<u,u+=8}if(n.wrap&4&&l!==(n.total&4294967295)){e.msg=`incorrect length check`,n.mode=Z;break}l=0,u=0}n.mode=Sn;case Sn:w=1;break inf_leave;case Z:w=-3;break inf_leave;case Cn:return-4;case wn:default:return-2}return e.next_out=o,e.avail_out=c,e.next_in=a,e.avail_in=s,n.hold=l,n.bits=u,(n.wsize||f!==e.avail_out&&n.mode<Z&&(n.mode<bn||t!==4))&&zn(e,e.output,e.next_out,f-e.avail_out)?(n.mode=Cn,-4):(d-=e.avail_in,f-=e.avail_out,e.total_in+=d,e.total_out+=f,n.total+=f,n.wrap&4&&f&&(e.adler=n.check=n.flags?F(n.check,i,f,e.next_out-f):ke(n.check,i,f,e.next_out-f)),e.data_type=n.bits+(n.last?64:0)+(n.mode===X?128:0)+(n.mode===pn||n.mode===cn?256:0),(d===0&&f===0||t===4)&&w===0&&(w=-5),w)},Vn=e=>{if(Q(e))return-2;let t=e.state;return t.window&&(t.window=null),e.state=null,0},Hn=(e,t)=>{if(Q(e))return-2;let n=e.state;return n.wrap&2?(n.head=t,t.done=!1,0):-2},Un=(e,t)=>{let n=t.length,r,i,a;return Q(e)||(r=e.state,r.wrap!==0&&r.mode!==an)?-2:r.mode===an&&(i=1,i=ke(i,t,n,0),i!==r.check)?-3:(a=zn(e,t,n,n),a?(r.mode=Cn,-4):(r.havedict=1,0))},Wn=class{constructor(){this.input=null,this.next_in=0,this.avail_in=0,this.total_in=0,this.output=null,this.next_out=0,this.avail_out=0,this.total_out=0,this.msg=``,this.state=null,this.data_type=2,this.adler=0}},Gn=class{constructor(){this.text=0,this.time=0,this.xflags=0,this.os=0,this.extra=null,this.extra_len=0,this.name=``,this.comment=``,this.hcrc=0,this.done=!1}},Kn=e=>{let t=new Uint8Array(e.reduce((e,t)=>e+t.length,0)),n=0;for(let r of e)t.set(r,n),n+=r.length;return t};function qn(e){"@babel/helpers - typeof";return qn=typeof Symbol==`function`&&typeof Symbol.iterator==`symbol`?function(e){return typeof e}:function(e){return e&&typeof Symbol==`function`&&e.constructor===Symbol&&e!==Symbol.prototype?`symbol`:typeof e},qn(e)}function Jn(e,t){if(qn(e)!=`object`||!e)return e;var n=e[Symbol.toPrimitive];if(n!==void 0){var r=n.call(e,t||`default`);if(qn(r)!=`object`)return r;throw TypeError(`@@toPrimitive must return a primitive value.`)}return(t===`string`?String:Number)(e)}function Yn(e){var t=Jn(e,`string`);return qn(t)==`symbol`?t:t+``}function $(e,t,n){return(t=Yn(t))in e?Object.defineProperty(e,t,{value:n,enumerable:!0,configurable:!0,writable:!0}):e[t]=n,e}var Xn=Object.prototype.toString,Zn={level:-1,chunkSize:16384,windowBits:15,memLevel:8,strategy:0,raw:!1,gzip:!1,legacyHash:!1,dictionary:new Uint8Array},Qn=class{constructor(e={}){$(this,`options`,void 0),$(this,`err`,void 0),$(this,`msg`,void 0),$(this,`ended`,void 0),$(this,`started`,void 0),$(this,`chunks`,void 0),$(this,`strm`,void 0),$(this,`result`,void 0),this.options=Object.assign({},Zn,e);let t=this.options;t.raw&&t.windowBits>0?t.windowBits=-t.windowBits:t.gzip&&t.windowBits>0&&t.windowBits<16&&(t.windowBits+=16),this.err=0,this.msg=``,this.ended=!1,this.started=!1,this.chunks=[],this.result=new Uint8Array,this.strm=new Wn,this.strm.avail_out=0;let n=Et(this.strm,t.level,8,t.windowBits,t.memLevel,t.strategy,t.legacyHash);if(n!==0)throw Error(I[n]);Xn.call(t.dictionary)===`[object ArrayBuffer]`&&(t.dictionary=new Uint8Array(t.dictionary));let r=t.dictionary;if(r.length){if(t.gzip)throw Error(`dictionary is not supported with gzip`);if(n=At(this.strm,r),n!==0)throw Error(I[n])}}push(e,t=!1){let n=this.strm,r=this.options.chunkSize,i,a;if(this.ended)return!1;for(a=typeof t==`number`?t:t===!0?4:0,typeof e==`string`?n.input=new TextEncoder().encode(e):Xn.call(e)===`[object ArrayBuffer]`?n.input=new Uint8Array(e):n.input=e,n.next_in=0,n.avail_in=n.input.length,this.started||(this.started=!0,this.onStart(n));;){if(n.avail_out===0&&(n.output=new Uint8Array(r),n.next_out=0,n.avail_out=r),(a===2||a===3)&&n.avail_out<=6){this.onData(n.output.subarray(0,n.next_out)),n.avail_out=0;continue}if(i=Ot(n,a),i===-2)break;if(i===1){n.next_out>0&&this.onData(n.output.subarray(0,n.next_out)),i=kt(this.strm);break}if(n.avail_out===0){this.onData(n.output);continue}if(a>0&&n.next_out>0){this.onData(n.output.subarray(0,n.next_out)),n.avail_out=0;continue}if(n.avail_in===0)return!0}return this.err=i,this.msg=n.msg||I[i],this.ended=!0,this.onEnd(i),i===0}onStart(e){}onData(e){this.chunks.push(e)}onEnd(e){e===0&&(this.result=Kn(this.chunks)),this.chunks=[]}};function $n(e,t={}){let n=new Qn(t);if(n.push(e,!0),n.err)throw Error(n.msg);return n.result}function er(e,t={}){return $n(e,Object.assign({},t,{raw:!0}))}function tr(e,t={}){return $n(e,Object.assign({},t,{gzip:!0}))}function nr(e,t){var n=Object.keys(e);if(Object.getOwnPropertySymbols){var r=Object.getOwnPropertySymbols(e);t&&(r=r.filter(function(t){return Object.getOwnPropertyDescriptor(e,t).enumerable})),n.push.apply(n,r)}return n}function rr(e){for(var t=1;t<arguments.length;t++){var n=arguments[t]==null?{}:arguments[t];t%2?nr(Object(n),!0).forEach(function(t){$(e,t,n[t])}):Object.getOwnPropertyDescriptors?Object.defineProperties(e,Object.getOwnPropertyDescriptors(n)):nr(Object(n)).forEach(function(t){Object.defineProperty(e,t,Object.getOwnPropertyDescriptor(n,t))})}return e}var ir=Object.prototype.toString,ar={chunkSize:1024*64,windowBits:15,raw:!1,dictionary:new Uint8Array},or=class{constructor(e={}){$(this,`options`,void 0),$(this,`err`,void 0),$(this,`msg`,void 0),$(this,`ended`,void 0),$(this,`started`,void 0),$(this,`chunks`,void 0),$(this,`strm`,void 0),$(this,`result`,void 0),this.options=Object.assign({},ar,e);let t=this.options;t.raw&&t.windowBits>=0&&t.windowBits<16&&(t.windowBits=-t.windowBits,t.windowBits===0&&(t.windowBits=-15)),t.windowBits>=0&&t.windowBits<16&&!e.windowBits&&(t.windowBits+=32),t.windowBits>15&&t.windowBits<48&&(t.windowBits&15||(t.windowBits|=15)),this.err=0,this.msg=``,this.ended=!1,this.started=!1,this.chunks=[],this.result=new Uint8Array,this.strm=new Wn,this.strm.avail_out=0;let n=Nn(this.strm,t.windowBits);if(n!==0)throw Error(I[n]);ir.call(t.dictionary)===`[object ArrayBuffer]`&&(t.dictionary=new Uint8Array(t.dictionary));let r=t.dictionary;if(t.raw&&r.length&&(n=Un(this.strm,r),n!==0))throw Error(I[n])}push(e,t=!1){let n=this.strm,r=this.options.chunkSize,i,a,o;if(this.ended)return this.err===0;for(a=typeof t==`number`?t:t===!0?4:0,ir.call(e)===`[object ArrayBuffer]`?n.input=new Uint8Array(e):n.input=e,n.next_in=0,n.avail_in=n.input.length,this.started||(this.started=!0,this.onStart(n));;){if(n.avail_out===0&&(n.output=new Uint8Array(r),n.next_out=0,n.avail_out=r),i=Bn(n,a),i===2){let e=this.options.dictionary;e.length&&(i=Un(n,e),i===0?i=Bn(n,a):i===-3&&(i=2))}for(;n.avail_in>0&&i===1&&n.state.wrap&2&&n.state.flags!==0&&n.input[n.next_in]!==0;)jn(n),i=Bn(n,a);if(i===-2||i===-3||i===2||i===-4)break;if(o=n.avail_out,n.next_out&&(n.avail_out===0||i===1||a>0)&&(this.onData(n.output.length===n.next_out?n.output:n.output.subarray(0,n.next_out)),n.avail_out=0,n.next_out=0),!((i===0||i===-5)&&o===0)){if(i===1){i=Vn(this.strm);break}if(n.avail_in===0){if(a===4){i=Vn(this.strm),i===0&&(i=-5);break}return!0}}}return this.err=i,this.msg=n.msg||I[i],this.ended=!0,this.onEnd(i),i===0}onStart(e){}onData(e){this.chunks.push(e)}onEnd(e){e===0&&(this.result=Kn(this.chunks)),this.chunks=[]}};function sr(e,t={}){let n=new or(t);if(n.push(e,!0),n.err)throw Error(n.msg);let r=n.result;return t.toText?new TextDecoder().decode(r):r}function cr(e,t={}){return sr(e,rr(rr({},t),{},{raw:!0}))}e.Deflate=Qn,e.GZheader=Gn,e.Inflate=or,e.ZStream=Wn,e.Z_BLOCK=Ie,e.Z_BUF_ERROR=Ge,e.Z_DATA_ERROR=Ue,e.Z_ERRNO=Ve,e.Z_FINISH=Fe,e.Z_FULL_FLUSH=Pe,e.Z_MEM_ERROR=We,e.Z_NEED_DICT=Be,e.Z_NO_FLUSH=je,e.Z_OK=Re,e.Z_PARTIAL_FLUSH=Me,e.Z_STREAM_END=ze,e.Z_STREAM_ERROR=He,e.Z_SYNC_FLUSH=Ne,e.Z_TREES=Le,e.deflate=$n,e.deflateRaw=er,e.gzip=tr,e.inflate=sr,e.ungzip=sr,e.inflateRaw=cr,e.zlibDeflate=Ot,e.zlibDeflateEnd=kt,e.zlibDeflateInit=Dt,e.zlibDeflateInit2=Et,e.zlibDeflateReset=wt,e.zlibDeflateResetKeep=Ct,e.zlibDeflateSetDictionary=At,e.zlibDeflateSetHeader=Tt,e.zlibInflate=Bn,e.zlibInflateEnd=Vn,e.zlibInflateGetHeader=Hn,e.zlibInflateInit=Pn,e.zlibInflateInit2=Nn,e.zlibInflateReset=jn,e.zlibInflateReset2=Mn,e.zlibInflateResetKeep=An,e.zlibInflateSetDictionary=Un});
//# sourceMappingURL=pako.umd.min.js.map
;(function(){
const {Inflate,Z_OK}=self.pako;
const {extractModernContainerChunks}=(()=>{
/**
 * Reads a modern (2015-onward) SolidWorks file's real container structure —
 * WAYFINDER.md's D12/D13/D14: the format `SolidWorksDecodeEngine.ts` used to
 * find only by brute force (trying a decompression at every byte offset) is
 * not OLE2/CFBF and has no published spec, but it does have a documented,
 * working open-source reader: `openswx`'s `ParseModernFormat`
 * (`libopenswx/src/internal/modern_parser.cc`, MIT,
 * github.com/schwitters/openswx). This is a from-scratch TypeScript port of
 * that function's chunk layout and scan algorithm — read directly from its
 * source via `gh api`, not taken secondhand from its README — validated
 * against all 11 NIST SLDPRT fixtures this repo already ships plus several
 * real customer SLDPRT/SLDDRW files (DECISIONS.md's D14 entry, gitignored):
 * every one parses in 2-95 milliseconds and lands its tessellation cache in
 * exactly one chunk, versus 45-60 seconds (SLDPRT) to several minutes or an
 * outright hang (SLDDRW) for the byte-by-byte scan it replaces.
 *
 * Record layout, one chunk (chunk starts 4 bytes before the marker):
 *
 *   byte 0x00   4 bytes   file-specific, not used here
 *   byte 0x04   6 bytes   the marker: 14 00 06 00 08 00
 *   byte 0x0a   1 byte    section type (unused here — content, not this
 *                         byte, is how this project already tells a
 *                         tessellation-bearing chunk apart from any other)
 *   byte 0x0b   3 bytes   file-specific, not used here
 *   byte 0x0e   u32 LE    f1 — >= 65536 means this chunk carries inline data
 *   byte 0x12   u32 LE    compressed size
 *   byte 0x16   u32 LE    uncompressed size
 *   byte 0x1a   u32 LE    stream name length, in bytes
 *   byte 0x1e   variable  the name, ciphered — see {@link rolDecodeByte}
 *   ...         variable  raw-deflate compressed data (inline chunks only)
 *
 * A chunk with no inline data (`f1 < 65536`) is a reference with nothing to
 * extract here, so it's skipped rather than returned.
 */
const CHUNK_MARKER = [0x14, 0x00, 0x06, 0x00, 0x08, 0x00];
const MARKER_OFFSET_IN_CHUNK = 4;
const CHUNK_HEADER_SIZE = 0x1e;
const F1_OFFSET = 0x0e;
const COMPRESSED_SIZE_OFFSET = 0x12;
const UNCOMPRESSED_SIZE_OFFSET = 0x16;
const NAME_LENGTH_OFFSET = 0x1a;
const INLINE_DATA_THRESHOLD = 65_536;
const ROL_KEY_BYTE_OFFSET = 7;
const MAX_NAME_BYTES = 512;
// Generous, not tight — this only bounds one already-located real chunk's
// declared uncompressed size against corruption/coincidence, not a blind
// per-offset attempt the way SolidWorksDecodeEngine.ts's old scan needed to.
// A real SLDDRW sample's tessellation chunk alone decompresses to 46.6 MiB
// (DECISIONS.md's D14 entry), so this stays well above that with headroom.
const MAX_UNCOMPRESSED_BYTES = 512 << 20;
// A per-chunk cap alone doesn't bound total memory across one call: a
// crafted file could embed many small, cheaply-compressed chunks that each
// individually stay under MAX_UNCOMPRESSED_BYTES but still add up. Mirrors
// the old `collect`/`inflateAll` machinery's own `MAX_TOTAL_INFLATED_BYTES`
// aggregate guard, which this file's algorithm otherwise has no equivalent
// of — a real file's total decompressed content across every chunk (TessData
// included) has stayed under 50 MiB in everything measured so far, so this
// leaves generous headroom while still bounding a pathological file.
const MAX_TOTAL_UNCOMPRESSED_BYTES = 1024 << 20;
const PRINTABLE_ASCII_MIN = 0x20;
const PRINTABLE_ASCII_MAX_EXCLUSIVE = 0x80;
/**
 * Finds every inline-data chunk in a modern SolidWorks container and
 * decompresses each one. Returns an empty array for bytes that don't
 * contain the marker at all (an older, OLE2-era file, or not a SolidWorks
 * file), never throws.
 */
function extractModernContainerChunks(fileBytes) {
    const key = fileBytes[ROL_KEY_BYTE_OFFSET];
    if (key === undefined) {
        return [];
    }
    const chunks = [];
    let searchPos = 0;
    let totalUncompressedBytes = 0;
    while (true) {
        const markerPos = indexOfMarker(fileBytes, searchPos);
        if (markerPos === -1) {
            break;
        }
        if (markerPos < MARKER_OFFSET_IN_CHUNK) {
            searchPos = markerPos + 1;
            continue;
        }
        const chunkStart = markerPos - MARKER_OFFSET_IN_CHUNK;
        if (chunkStart + CHUNK_HEADER_SIZE > fileBytes.length) {
            searchPos = markerPos + 1;
            continue;
        }
        const f1 = readU32(fileBytes, chunkStart + F1_OFFSET);
        const compressedSize = readU32(fileBytes, chunkStart + COMPRESSED_SIZE_OFFSET);
        const uncompressedSize = readU32(fileBytes, chunkStart + UNCOMPRESSED_SIZE_OFFSET);
        const nameLength = readU32(fileBytes, chunkStart + NAME_LENGTH_OFFSET);
        if (nameLength > MAX_NAME_BYTES ||
            uncompressedSize > MAX_UNCOMPRESSED_BYTES) {
            searchPos = markerPos + 1;
            continue;
        }
        const nameStart = chunkStart + CHUNK_HEADER_SIZE;
        const nameEnd = nameStart + nameLength;
        if (nameEnd > fileBytes.length) {
            searchPos = markerPos + 1;
            continue;
        }
        const name = rolDecodeName(fileBytes, nameStart, nameLength, key);
        if (name === undefined) {
            searchPos = markerPos + 1;
            continue;
        }
        const isInline = f1 >= INLINE_DATA_THRESHOLD;
        if (!isInline || compressedSize === 0) {
            searchPos = markerPos + CHUNK_MARKER.length;
            continue;
        }
        const dataStart = nameEnd;
        const dataEnd = dataStart + compressedSize;
        if (dataEnd > fileBytes.length) {
            searchPos = markerPos + 1;
            continue;
        }
        if (totalUncompressedBytes + uncompressedSize >
            MAX_TOTAL_UNCOMPRESSED_BYTES) {
            // Budget exhausted — stop rather than keep spending on whatever real
            // or forged chunks remain, matching the old scan's own aggregate-cap
            // behavior (return what's already found rather than throw).
            break;
        }
        // The declared uncompressed size caps this decompression precisely,
        // rather than a generic guess — and doubles as a validity check: a
        // coincidental marker match in unrelated bytes essentially never
        // decompresses to exactly its own declared length.
        const data = inflateRawUpTo(fileBytes.subarray(dataStart, dataEnd), uncompressedSize);
        if (data === undefined || data.length !== uncompressedSize) {
            // A real chunk's own bytes are corrupt (rare), or this was a
            // coincidental marker match that passed every earlier guard but still
            // isn't a real chunk (rarer still, given the marker plus a valid
            // printable-ASCII name plus matching declared/actual length already
            // ruled almost everything else out). Either way, retreat by one byte
            // rather than jumping to `dataEnd` — `compressedSize` came from the
            // same unverified header, so trusting it to skip forward here could
            // skip past a real chunk that follows.
            searchPos = markerPos + 1;
            continue;
        }
        totalUncompressedBytes += data.length;
        chunks.push({ name, data });
        searchPos = dataEnd;
    }
    return chunks;
}
function indexOfMarker(bytes, fromIndex) {
    const limit = bytes.length - CHUNK_MARKER.length;
    for (let i = Math.max(fromIndex, 0); i <= limit; i++) {
        if (matchesMarkerAt(bytes, i)) {
            return i;
        }
    }
    return -1;
}
function matchesMarkerAt(bytes, offset) {
    return CHUNK_MARKER.every((expected, i) => bytes[offset + i] === expected);
}
function readU32(bytes, offset) {
    // Little-endian, matching the rest of this codebase's own u32 readers
    // (SolidWorksDecodeEngine.ts's readU32) — plain arithmetic rather than a
    // DataView here since every read in this file is 4-byte-aligned relative
    // to its own chunk start, with no cross-alignment scanning needed (unlike
    // that file's own tessellation-block reader).
    const b0 = bytes[offset];
    const b1 = bytes[offset + 1];
    const b2 = bytes[offset + 2];
    const b3 = bytes[offset + 3];
    if (b0 === undefined ||
        b1 === undefined ||
        b2 === undefined ||
        b3 === undefined) {
        return 0;
    }
    return (b0 | (b1 << 8) | (b2 << 16) | (b3 << 24)) >>> 0;
}
/**
 * Decodes a chunk's ROL-ciphered (rotate-left) name, or returns `undefined`
 * if the result isn't a plausible stream name — the same false-positive
 * guard `openswx`'s `IsValidStreamName` uses, load-bearing here too: without
 * it, a coincidental 6-byte marker match in unrelated binary data would
 * still "succeed" with a garbage name instead of being rejected.
 */
function rolDecodeName(bytes, start, length, key) {
    if (length === 0) {
        return undefined;
    }
    const decoded = new Uint8Array(length);
    for (let i = 0; i < length; i++) {
        const byte = bytes[start + i];
        if (byte === undefined) {
            return undefined;
        }
        const rolled = rolDecodeByte(byte, key);
        if (rolled < PRINTABLE_ASCII_MIN ||
            rolled >= PRINTABLE_ASCII_MAX_EXCLUSIVE) {
            return undefined;
        }
        decoded[i] = rolled;
    }
    // Every byte here already passed the printable-ASCII check above, so a
    // plain UTF-8 decode (this codebase's existing convention — see
    // DxfDecodeEngine.ts) reproduces it exactly: ASCII is UTF-8's own 7-bit
    // subset, byte for byte.
    return new TextDecoder().decode(decoded);
}
/**
 * Rotates one byte left by `key` bits (masked to 0-7) — SolidWorks's own
 * per-file cipher for chunk names, keyed by byte 7 of the file. Self-inverse
 * for a full-byte rotation, so encode and decode are the same operation;
 * `openswx`'s `rol_codec.h` notes this explicitly.
 */
function rolDecodeByte(byte, key) {
    const shift = key & 7;
    if (shift === 0) {
        return byte;
    }
    return ((byte << shift) | (byte >>> (8 - shift))) & 0xff;
}
/**
 * Signals that {@link Inflate.onData} saw more output than `maxOutputBytes`
 * allows — aborts decompression mid-stream, matching `InflateUtil.ts`'s own
 * `OutputTooLargeError`. Not imported from there: `.dependency-cruiser.js`'s
 * `no-utility-outbound` rule forbids a Utility calling another Utility (or
 * anything else) — Utility is a cross-cutting leaf every layer may call, so
 * it may not call sideways either. This small streaming-with-a-cap helper
 * is duplicated rather than shared for that reason, not an oversight.
 */
class OutputTooLargeError extends Error {
}
/**
 * Raw-deflate-decompresses `compressed` in full, aborting (returning
 * `undefined`) if the output would exceed `maxOutputBytes` — a zip-bomb
 * guard even though the caller already knows the declared uncompressed
 * size, since that declaration is itself unverified until decompression
 * actually confirms it.
 */
function inflateRawUpTo(compressed, maxOutputBytes) {
    const inflate = new Inflate({ raw: true });
    const chunks = [];
    let totalBytes = 0;
    inflate.onData = (chunk) => {
        totalBytes += chunk.length;
        if (totalBytes > maxOutputBytes) {
            throw new OutputTooLargeError();
        }
        chunks.push(chunk);
    };
    try {
        inflate.push(compressed, true);
    }
    catch (error) {
        if (error instanceof OutputTooLargeError) {
            return undefined;
        }
        throw error;
    }
    if (inflate.err !== Z_OK || totalBytes === 0) {
        return undefined;
    }
    return concatChunks(chunks, totalBytes);
}
function concatChunks(chunks, totalBytes) {
    const first = chunks[0];
    if (chunks.length === 1 && first !== undefined) {
        return first;
    }
    const out = new Uint8Array(totalBytes);
    let offset = 0;
    for (const chunk of chunks) {
        out.set(chunk, offset);
        offset += chunk.length;
    }
    return out;
}

return {extractModernContainerChunks};
})();
/**
 * A valid `DecodedModel` reporting that nothing could be decoded, carrying
 * exactly why — the same "never fail silently" shape `MeshDecodeEngine`
 * already needed, and every future decoder will too, so it lives here
 * rather than being rewritten in each one. The one exception to "Common:
 * types only, no runtime" (commit 5) is this factory: it holds no logic of
 * its own beyond constructing a value of the type right above it, the same
 * reasoning that colocates `fromBuffer` with `BufferSourceAccessor`. See
 * DECISIONS.md.
 */
function createEmptyDecodedModel(diagnostic) {
    return {
        units: "mm",
        meshes: [],
        tree: [],
        metadata: {},
        diagnostics: [diagnostic],
    };
}

const TESS_DATA_MAGIC = "TessData";
// An assembly's own `Contents/DisplayLists` chunk does carry the `TessData`
// substring (D14's content-sniff finds it), but only as part of unrelated
// display-state bookkeeping tags (`uoTempAssemblySHDData_c`, ...) -- it has
// no real "4, 8, 2, N" tessellation headers at all. A real assembly's
// per-component triangle data instead lives in one `FaceTessellations/<id>`
// chunk per component (DECISIONS.md D20), which carries no `TessData`
// substring of its own, so content-sniffing alone misses it entirely.
const FACE_TESSELLATIONS_PREFIX = "FaceTessellations/";
/**
 * Recovers every stream holding SolidWorks's cached tessellation, from a
 * SLDPRT/SLDASM file's raw bytes. WAYFINDER.md's D12/D13/D14: this used to
 * be a blind brute-force scan (trying a decompression at every byte offset,
 * recursively) — replaced once D14 found and validated the real container
 * structure `SolidWorksContainerUtil.ts` now reads directly. Real
 * measurement, not a guess: the brute-force version took 45-60 seconds per
 * NIST part and could run for several minutes or hang outright on a
 * SolidWorks drawing (DECISIONS.md); this version finds the same stream in
 * 2-95 milliseconds, across every real file checked so far — SLDPRT, SLDASM,
 * and SLDDRW alike, unmodified.
 *
 * Filtering by the literal `TessData` substring (rather than trusting a
 * specific chunk name like `Contents/DisplayLists` or `Contents/VBLists`)
 * is deliberate, not a leftover from the old scan: different SolidWorks
 * document types were found to use different chunk names for the same
 * cached-mesh content (D14), so content-sniffing is what actually
 * generalizes across them, not a name allowlist. That still isn't the whole
 * story for assemblies, though (D20): a real component's tessellation lives
 * under a `FaceTessellations/<id>` chunk name that carries no `TessData`
 * substring of its own, so those are matched by name prefix instead —
 * a chunk with no valid tessellation block inside it (like the sibling
 * `FaceTessellations/Directory` index) simply decodes to zero triangles
 * downstream, exactly like any other candidate stream that turns out empty.
 */
function extractTessDataStreams(fileBytes) {
    const matching = extractModernContainerChunks(fileBytes).filter((chunk) => containsAscii(chunk.data, TESS_DATA_MAGIC) ||
        chunk.name.startsWith(FACE_TESSELLATIONS_PREFIX));
    return dedupeByBytes(matching.map((chunk) => chunk.data));
}
function containsAscii(bytes, text) {
    for (let start = 0; start <= bytes.length - text.length; start++) {
        if (matchesAsciiAt(bytes, start, text)) {
            return true;
        }
    }
    return false;
}
function matchesAsciiAt(bytes, start, text) {
    for (let i = 0; i < text.length; i++) {
        if (bytes[start + i] !== text.charCodeAt(i)) {
            return false;
        }
    }
    return true;
}
function dedupeByBytes(streams) {
    const unique = [];
    for (const stream of streams) {
        if (!unique.some((seen) => bytesEqual(seen, stream))) {
            unique.push(stream);
        }
    }
    return unique;
}
function bytesEqual(a, b) {
    if (a.length !== b.length) {
        return false;
    }
    for (let i = 0; i < a.length; i++) {
        if (a[i] !== b[i]) {
            return false;
        }
    }
    return true;
}
// --- Tessellation block decode -------------------------------------------
//
// Ports `decode_stream`/`_scan` from research/d9-decode.py: given one stream
// already recovered by extractTessDataStreams above, finds every
// tessellation block inside it and assembles them into one mesh.
//
// Record layout (ARCHITECTURE.md section 6):
//   u32  4, 8, 2, N          marker, N = number of triangle strips
//   u32  size[0..N-1]        vertices per strip, summing to TOTAL
//   u32  a, b, 2, TOTAL      tail, ending with the vertex total
//   f32  TOTAL * 3           vertex positions, metres
//   f32  TOTAL * 3           per-vertex normals
const TESSELLATION_HEADER_MARKER = [4, 8, 2];
const MAX_LOOPS = 20_000;
const MIN_STRIP_SIZE = 3;
const MAX_STRIP_SIZE = 100_000;
const TAIL_SEARCH_WINDOW_WORDS = 8;
const BYTE_ALIGNMENTS_TO_SCAN = 4;
const BYTES_PER_WORD = 4;
const FLOATS_PER_VERTEX = 3;
const MAX_ABS_POSITION_METRES = 100.0;
const MIN_NORMAL_LENGTH = 1e-9;
const UNIT_NORMAL_TOLERANCE = 0.5;
const MIN_UNIT_NORMAL_RATIO = 0.8;
// sin(angle) between a triangle's two edge vectors, below which it counts
// as degenerate. Scale-relative (unlike a raw cross-product-magnitude
// check) so it classifies consistently whether positions are metres or
// millimetres, and so float32 rounding noise on an otherwise-collinear
// triple of points can't manufacture a spurious "real" direction out of
// pure noise.
const DEGENERATE_TRIANGLE_SIN_THRESHOLD = 1e-4;
// Vertices closer than this (metres) are treated as the same real point,
// so a shared edge between two strips reads as one edge, not two
// coincidentally-nearby ones -- roughly a micron, comfortably above
// float32 rounding noise and comfortably below any real, distinct feature.
const WELD_DECIMAL_PLACES = 6;
// The standard "smoothing angle" every 3D/CAD tool exposes for exactly
// this decision (Blender's Shade Auto Smooth, 3ds Max smoothing groups,
// MeshLab's normal estimation, ...): blend across an edge whose two faces
// differ by less than this (a fine tessellation of a real curve), keep a
// hard edge otherwise (a genuine part edge, like a sheet-metal bend).
// Chosen from measurement, not a round-number guess: a real customer
// part's actual shared-edge dihedral angles cluster tightly under 30
// degrees (fillets, hole walls) or over 90 (real bends), with zero edges
// measured anywhere in between (DECISIONS.md) -- 45 sits in the middle of
// that empty gap, so the exact value carries a wide safety margin.
const CREASE_ANGLE_DEGREES = 45;
const CREASE_ANGLE_MIN_COS = Math.cos((CREASE_ANGLE_DEGREES * Math.PI) / 180);
/**
 * Decodes every tessellation block found in one already-extracted TessData
 * stream into a single mesh. Headers are not always word-aligned within the
 * stream (ARCHITECTURE.md section 6, point 2), so every one of the 4 byte
 * alignments is scanned independently; the same block can then be found more
 * than once, at more than one alignment, so overlapping candidates are
 * resolved before assembly — preferring the larger block, matching
 * `research/d9-decode.py`'s own reasoning that a coincidental match is
 * usually small.
 */
function decodeTessDataStream(stream) {
    const candidates = [];
    for (let align = 0; align < BYTE_ALIGNMENTS_TO_SCAN; align++) {
        candidates.push(...scanAlignment(stream, align));
    }
    const kept = keepNonOverlapping(candidates);
    kept.sort((a, b) => a.start - b.start);
    return assembleMesh(kept);
}
function blockByteSize(block) {
    return block.end - block.start;
}
function keepNonOverlapping(candidates) {
    const bySizeDescending = [...candidates].sort((a, b) => blockByteSize(b) - blockByteSize(a));
    const kept = [];
    for (const candidate of bySizeDescending) {
        const overlapsKept = kept.some((k) => candidate.start < k.end && k.start < candidate.end);
        if (!overlapsKept) {
            kept.push(candidate);
        }
    }
    return kept;
}
/**
 * Builds triangle **strips**, not fans — ARCHITECTURE.md section 6's first
 * warning. Fanning a run from its first vertex collapses a cylindrical hole
 * wall onto a point; a strip alternates winding direction every other
 * triangle instead.
 */
function assembleMesh(kept) {
    const positionParts = [];
    const normalParts = [];
    const indices = [];
    let vertexBase = 0;
    for (const block of kept) {
        positionParts.push(block.positions);
        normalParts.push(synthesizeSmoothedNormals(block.positions, block.stripSizes));
        for (const [a, b, c] of buildStripTriangles(block.stripSizes)) {
            indices.push(vertexBase + a, vertexBase + b, vertexBase + c);
        }
        vertexBase += block.positions.length / FLOATS_PER_VERTEX;
    }
    return {
        positions: concatFloat32(positionParts),
        normals: concatFloat32(normalParts),
        indices: Uint32Array.from(indices),
    };
}
/** One triangle strip's triangles, as local (block-relative) vertex-index
 * triples — the shared winding rule every consumer of a strip needs
 * (ARCHITECTURE.md section 6's first warning: strips, not fans). */
function buildStripTriangles(stripSizes) {
    const triangles = [];
    let base = 0;
    for (const stripSize of stripSizes) {
        for (let k = 0; k < stripSize - 2; k++) {
            triangles.push(k % 2 === 0
                ? [base + k, base + k + 1, base + k + 2]
                : [base + k + 1, base + k, base + k + 2]);
        }
        base += stripSize;
    }
    return triangles;
}
/**
 * Recomputes every vertex normal for one tessellation block directly from
 * its own decoded triangle geometry — SolidWorks's own stored per-vertex
 * normals are never read here. Measured across a real customer part
 * (DECISIONS.md): those stored values carry at least two distinct,
 * unrelated defects (a strip's leading vertex stored as exactly zero-
 * length; other vertices carrying a real but *wrong* unit-length normal,
 * borrowed from a different, connected face) — trying to detect and patch
 * each defect in place kept finding a next one, and a narrow per-vertex
 * "is my own immediate neighbourhood flat" check even *introduced* a third
 * defect (flattening genuinely curved surfaces it had no way to tell apart
 * from a truly flat one, one vertex at a time). Discarding the stored
 * values entirely and regenerating them the way every mesh tool does —
 * real per-face geometry, blended across an edge only when the two faces
 * meeting there are close to continuous, kept crisp otherwise — sidesteps
 * the whole class of "is this specific stored value trustworthy" question,
 * because it never depends on the answer.
 *
 * Welds vertices by position **within this block only**, never across
 * two different blocks even where they meet at a real, continuous edge:
 * measured on the more complex NIST calibration parts (DECISIONS.md),
 * welding globally let an unrelated, non-adjacent block's vertex —
 * coincidentally sharing a welded position, or chained in transitively
 * through some other gentle edge — drag a genuinely flat block's own
 * vertex normal towards a completely different face. Scoping welding to
 * one block trades away smoothing across a curve SolidWorks happened to
 * split into two blocks, in exchange for never mixing unrelated
 * geometry — validated against the real customer part and the whole NIST
 * corpus (12 real files, 392 to 30,632 vertices): every block SolidWorks's
 * own tessellation is internally flat comes back perfectly consistent,
 * zero exceptions.
 */
function synthesizeSmoothedNormals(positions, stripSizes) {
    const vertexCount = positions.length / FLOATS_PER_VERTEX;
    const triangles = buildStripTriangles(stripSizes);
    const weldGroupOf = weldPositionsWithinBlock(positions);
    const faceNormals = triangles.map(([a, b, c]) => triangleNormal(positions, a, b, c));
    const smoothingGroupOfTriangle = groupTrianglesByCreaseAngle(triangles, faceNormals, weldGroupOf);
    return averageNormalsPerWeldedSmoothingGroup(vertexCount, triangles, faceNormals, weldGroupOf, smoothingGroupOfTriangle);
}
/** Assigns every vertex a group id shared with every other vertex in this
 * same block sitting at (nearly) the same real-world position. */
function weldPositionsWithinBlock(positions) {
    const vertexCount = positions.length / FLOATS_PER_VERTEX;
    const groupIdByKey = new Map();
    const groupOf = new Uint32Array(vertexCount);
    for (let v = 0; v < vertexCount; v++) {
        const x = (positions[v * 3] ?? 0).toFixed(WELD_DECIMAL_PLACES);
        const y = (positions[v * 3 + 1] ?? 0).toFixed(WELD_DECIMAL_PLACES);
        const z = (positions[v * 3 + 2] ?? 0).toFixed(WELD_DECIMAL_PLACES);
        const key = `${x},${y},${z}`;
        let group = groupIdByKey.get(key);
        if (group === undefined) {
            group = groupIdByKey.size;
            groupIdByKey.set(key, group);
        }
        groupOf[v] = group;
    }
    return groupOf;
}
/**
 * Union-find over triangles: two triangles sharing a welded edge join the
 * same smoothing group whenever the angle between their own real geometric
 * normals is gentle (`CREASE_ANGLE_DEGREES`) — a fine tessellation of a
 * real curve — and stay separate when it's sharp — a genuine part edge.
 * Returns each triangle's group as its union-find root.
 */
function groupTrianglesByCreaseAngle(triangles, faceNormals, weldGroupOf) {
    const parent = Uint32Array.from({ length: triangles.length }, (_, i) => i);
    const find = (start) => {
        let root = start;
        while (parent[root] !== root) {
            root = parent[root] ?? root;
        }
        let current = start;
        while (current !== root) {
            const next = parent[current] ?? root;
            parent[current] = root;
            current = next;
        }
        return root;
    };
    const union = (a, b) => {
        const rootA = find(a);
        const rootB = find(b);
        if (rootA !== rootB) {
            parent[rootA] = rootB;
        }
    };
    const trianglesByWeldedEdge = new Map();
    triangles.forEach(([a, b, c], triangleIndex) => {
        if (faceNormals[triangleIndex] === undefined) {
            return;
        }
        for (const [x, y] of [
            [a, b],
            [b, c],
            [c, a],
        ]) {
            const key = weldedEdgeKey(weldGroupOf[x] ?? 0, weldGroupOf[y] ?? 0);
            const sharing = trianglesByWeldedEdge.get(key);
            if (sharing) {
                sharing.push(triangleIndex);
            }
            else {
                trianglesByWeldedEdge.set(key, [triangleIndex]);
            }
        }
    });
    for (const sharingThisEdge of trianglesByWeldedEdge.values()) {
        for (let i = 0; i < sharingThisEdge.length; i++) {
            for (let j = i + 1; j < sharingThisEdge.length; j++) {
                const first = faceNormals[sharingThisEdge[i] ?? 0];
                const second = faceNormals[sharingThisEdge[j] ?? 0];
                if (first !== undefined &&
                    second !== undefined &&
                    dotProduct(normalize(first), normalize(second)) >=
                        CREASE_ANGLE_MIN_COS) {
                    union(sharingThisEdge[i] ?? 0, sharingThisEdge[j] ?? 0);
                }
            }
        }
    }
    return Uint32Array.from(triangles, (_, t) => find(t));
}
function weldedEdgeKey(groupA, groupB) {
    return groupA < groupB ? `${groupA}:${groupB}` : `${groupB}:${groupA}`;
}
/**
 * Each vertex's final normal is the area-weighted average of the face
 * normals of every triangle in its own smoothing group that touches its
 * exact (welded) position — so two different literal vertices at a real
 * shared edge, blended together, come out with exactly the same value,
 * while a vertex touched by no non-degenerate triangle at all is left at
 * (0,0,0) rather than guessing.
 */
function averageNormalsPerWeldedSmoothingGroup(vertexCount, triangles, faceNormals, weldGroupOf, smoothingGroupOfTriangle) {
    const sumByKey = new Map();
    const touchingTriangles = Array.from({ length: vertexCount }, () => []);
    triangles.forEach(([a, b, c], triangleIndex) => {
        const face = faceNormals[triangleIndex];
        if (face === undefined) {
            return;
        }
        const smoothingGroup = smoothingGroupOfTriangle[triangleIndex] ?? 0;
        for (const vertex of [a, b, c]) {
            touchingTriangles[vertex]?.push(triangleIndex);
            const key = `${weldGroupOf[vertex] ?? 0}:${smoothingGroup}`;
            const sum = sumByKey.get(key) ?? [0, 0, 0];
            sum[0] += face[0];
            sum[1] += face[1];
            sum[2] += face[2];
            sumByKey.set(key, sum);
        }
    });
    const normals = new Float32Array(vertexCount * FLOATS_PER_VERTEX);
    for (let vertex = 0; vertex < vertexCount; vertex++) {
        const touching = touchingTriangles[vertex];
        if (touching === undefined || touching.length === 0) {
            continue; // No non-degenerate triangle touches this vertex; leave it.
        }
        const smoothingGroup = mostCommonSmoothingGroup(touching, smoothingGroupOfTriangle);
        const sum = sumByKey.get(`${weldGroupOf[vertex] ?? 0}:${smoothingGroup}`);
        if (sum === undefined) {
            continue;
        }
        const length = Math.sqrt(sum[0] ** 2 + sum[1] ** 2 + sum[2] ** 2);
        if (length < MIN_NORMAL_LENGTH) {
            continue;
        }
        normals[vertex * 3] = sum[0] / length;
        normals[vertex * 3 + 1] = sum[1] / length;
        normals[vertex * 3 + 2] = sum[2] / length;
    }
    return normals;
}
/** Which smoothing group a vertex's own touching triangles belong to —
 * almost always unanimous; the rare disagreement (a genuine corner) breaks
 * by majority rather than crashing or picking arbitrarily. */
function mostCommonSmoothingGroup(triangleIndices, smoothingGroupOfTriangle) {
    const counts = new Map();
    let best = smoothingGroupOfTriangle[triangleIndices[0] ?? 0] ?? 0;
    let bestCount = 0;
    for (const triangleIndex of triangleIndices) {
        const group = smoothingGroupOfTriangle[triangleIndex] ?? 0;
        const count = (counts.get(group) ?? 0) + 1;
        counts.set(group, count);
        if (count > bestCount) {
            bestCount = count;
            best = group;
        }
    }
    return best;
}
function normalize(v) {
    const length = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]);
    return length < MIN_NORMAL_LENGTH
        ? v
        : [v[0] / length, v[1] / length, v[2] / length];
}
function dotProduct(a, b) {
    return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}
/**
 * The real, outward-consistent face normal for one triangle (unnormalized —
 * its own magnitude is proportional to twice the triangle's area, used as
 * an area weight when averaging several triangles together), using its
 * vertices in exactly the order callers already store them — that order
 * already encodes the correct winding (validated throughout this file's
 * own tests), so no separate sign correction is needed here, unlike a
 * boundary fan built from scratch.
 */
function triangleNormal(positions, a, b, c) {
    const ax = positions[a * 3] ?? 0;
    const ay = positions[a * 3 + 1] ?? 0;
    const az = positions[a * 3 + 2] ?? 0;
    const bx = positions[b * 3] ?? 0;
    const by = positions[b * 3 + 1] ?? 0;
    const bz = positions[b * 3 + 2] ?? 0;
    const cx = positions[c * 3] ?? 0;
    const cy = positions[c * 3 + 1] ?? 0;
    const cz = positions[c * 3 + 2] ?? 0;
    const ux = bx - ax;
    const uy = by - ay;
    const uz = bz - az;
    const vx = cx - ax;
    const vy = cy - ay;
    const vz = cz - az;
    const uLength = Math.sqrt(ux * ux + uy * uy + uz * uz);
    const vLength = Math.sqrt(vx * vx + vy * vy + vz * vz);
    if (uLength < MIN_NORMAL_LENGTH || vLength < MIN_NORMAL_LENGTH) {
        return undefined; // Duplicate points -- no edge to take a normal from.
    }
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    const crossLength = Math.sqrt(nx * nx + ny * ny + nz * nz);
    if (crossLength / (uLength * vLength) < DEGENERATE_TRIANGLE_SIN_THRESHOLD) {
        return undefined; // Degenerate: the two edges are collinear.
    }
    return [nx, ny, nz];
}
function concatFloat32(parts) {
    const totalLength = parts.reduce((sum, part) => sum + part.length, 0);
    const result = new Float32Array(totalLength);
    let offset = 0;
    for (const part of parts) {
        result.set(part, offset);
        offset += part.length;
    }
    return result;
}
function scanAlignment(stream, align) {
    // One view over the whole stream; every read below adds `align` to its
    // word offset, so word 0 here means byte `align`, not byte 0 — this is
    // what makes "scan at 4 alignments" mean anything: the same bytes get
    // reinterpreted as u32/f32 starting 0, 1, 2, or 3 bytes later.
    const view = new DataView(stream.buffer, stream.byteOffset, stream.byteLength);
    const wordCount = Math.floor((stream.byteLength - align) / BYTES_PER_WORD);
    if (wordCount < TAIL_SEARCH_WINDOW_WORDS * 2) {
        // Too short to hold even an empty header plus a tail search window —
        // nothing to find at this alignment.
        return [];
    }
    const blocks = [];
    let word = 0;
    while (word < wordCount - TAIL_SEARCH_WINDOW_WORDS) {
        // Step 1: does a header start here? The literal "4, 8, 2" marker is
        // load-bearing (ARCHITECTURE.md section 6) — matching on shape alone
        // (a count, then sizes, then their sum) fires on far more coincidental
        // data than real headers.
        const headerByte = align + word * BYTES_PER_WORD;
        if (!matchesHeaderMarker(view, headerByte)) {
            word += 1;
            continue;
        }
        // Step 2: read N (the strip count) and sanity-check it before trusting
        // it as a length — a bogus N here would make every later read run off
        // the end of the buffer or read garbage as if it were real strip sizes.
        const loopCount = readU32(view, headerByte + 3 * BYTES_PER_WORD);
        const sizesStartWord = word + 4;
        if (loopCount < 1 ||
            loopCount > MAX_LOOPS ||
            sizesStartWord + loopCount + 4 > wordCount) {
            word += 1;
            continue;
        }
        // Step 3: read the N strip sizes themselves, each bounds-checked
        // (3..100000 vertices — a real triangle strip can't be shorter than a
        // single triangle, and 100000 is already an implausibly long one).
        const stripSizes = readStripSizes(view, align, sizesStartWord, loopCount);
        if (stripSizes === undefined) {
            word += 1;
            continue;
        }
        const total = stripSizes.reduce((sum, size) => sum + size, 0);
        // Step 4: confirm this is a real header, not a coincidence, by finding
        // the vertex total (the sum just computed) restated a few words later
        // in the tail. `dataStartWord` is where the actual float data begins,
        // right after that confirming word.
        const tailStartWord = sizesStartWord + loopCount;
        const dataStartWord = findWordAfterTotalMarker(view, align, tailStartWord, wordCount, total);
        if (dataStartWord === undefined) {
            word += 1;
            continue;
        }
        // Step 5: there must be room left in the buffer for TOTAL vertices'
        // worth of positions *and* the same number of normals right after.
        const floatsNeeded = total * FLOATS_PER_VERTEX;
        if (dataStartWord + floatsNeeded * 2 > wordCount) {
            word += 1;
            continue;
        }
        // Step 6: read the positions and reject the block if they don't look
        // like real coordinates (NaN, or absurdly far from the origin) — a
        // false-positive header often decodes into exactly this kind of noise.
        const positions = readFloats(view, align, dataStartWord, floatsNeeded);
        if (!positionsLookValid(positions)) {
            word += 1;
            continue;
        }
        // Step 7: same idea for the normals, which sit right after the
        // positions — but the tell here is length, not range: a small integer
        // misread as float32 can look like a plausible position yet will
        // essentially never have unit length as a normal.
        const normals = readFloats(view, align, dataStartWord + floatsNeeded, floatsNeeded);
        if (!normalsLookValid(normals)) {
            word += 1;
            continue;
        }
        // Step 8: everything checked out — record this block's absolute byte
        // span (needed later to discard overlapping candidates found at other
        // alignments) and resume scanning right after it, rather than at the
        // very next word.
        const endWord = dataStartWord + floatsNeeded * 2;
        blocks.push({
            start: headerByte,
            end: align + endWord * BYTES_PER_WORD,
            positions,
            normals,
            stripSizes,
        });
        word = endWord;
    }
    return blocks;
}
function matchesHeaderMarker(view, headerByte) {
    return TESSELLATION_HEADER_MARKER.every((expected, i) => readU32(view, headerByte + i * BYTES_PER_WORD) === expected);
}
function readStripSizes(view, align, startWord, count) {
    const sizes = [];
    for (let k = 0; k < count; k++) {
        const size = readU32(view, align + (startWord + k) * BYTES_PER_WORD);
        if (size < MIN_STRIP_SIZE || size > MAX_STRIP_SIZE) {
            return undefined;
        }
        sizes.push(size);
    }
    return sizes;
}
/**
 * The tail ends with the vertex total, found within a few words of the
 * strip-size list rather than immediately after it. Returns the word index
 * right after the matching one — where the position floats begin.
 *
 * The literal `2` immediately before `total` is load-bearing, not optional
 * (the tail layout is `a, b, 2, TOTAL`) — matching on `total` alone finds
 * the wrong word whenever a block's own vertex count happens to equal `a`,
 * the tail's leading constant word (observed value `12`, on a real
 * customer part where three small blocks each tessellated to exactly 12
 * vertices). That silently shifted `dataStartWord` three words early, so
 * every position/normal float read for that block came from the wrong
 * bytes — still valid-looking on their own (real coordinates, near-unit
 * normals) but numerically wrong, corrupting that block's winding and
 * geometry without tripping any other check (DECISIONS.md).
 */
function findWordAfterTotalMarker(view, align, tailStartWord, wordCount, total) {
    const searchEnd = Math.min(tailStartWord + TAIL_SEARCH_WINDOW_WORDS, wordCount);
    for (let word = tailStartWord + 1; word < searchEnd; word++) {
        const precededByLiteralTwo = readU32(view, align + (word - 1) * BYTES_PER_WORD) === 2;
        if (precededByLiteralTwo &&
            readU32(view, align + word * BYTES_PER_WORD) === total) {
            return word + 1;
        }
    }
    return undefined;
}
function readFloats(view, align, startWord, count) {
    const floats = new Float32Array(count);
    for (let k = 0; k < count; k++) {
        floats[k] = readF32(view, align + (startWord + k) * BYTES_PER_WORD);
    }
    return floats;
}
/** No `NaN`, and no coordinate implausibly far from the origin. */
function positionsLookValid(positions) {
    for (const value of positions) {
        if (Number.isNaN(value) || Math.abs(value) > MAX_ABS_POSITION_METRES) {
            return false;
        }
    }
    return true;
}
/**
 * A small integer read as `float32` looks like a plausible position (7 is a
 * denormal near 1e-44, which the check above lets through) but never has
 * unit length as a normal — ARCHITECTURE.md section 6's third warning. Most,
 * not all, non-zero normals must be within `UNIT_NORMAL_TOLERANCE` of length
 * 1, matching `research/d9-decode.py`'s own tolerance.
 *
 * `UNIT_NORMAL_TOLERANCE` was originally 0.05, on the assumption that a
 * genuinely-non-unit normal is rare. Measured wrong, not just tight: a real
 * customer part's small tessellation strip along a filleted bend (radiused
 * per its drawing) had only 14 of 26 normals within 0.05 of unit length —
 * roughly half, not "occasional" — so the whole strip was silently dropped,
 * leaving a real gap in the decoded surface (DECISIONS.md). The bad-length
 * values themselves clustered tightly around 1 (0.66-1.21, from smoothly
 * blended/interpolated normals along the curve), nothing like the wildly
 * divergent or NaN lengths a coincidental byte-pattern match produces — so
 * 0.5 was chosen as comfortable margin around real measured data, not a
 * round number. Verified against the whole NIST corpus, not just this one
 * file: `MIN_UNIT_NORMAL_RATIO`'s 80% bar still does the real anti-garbage
 * work (unchanged), and every file that passed the STEP-bounding-box check
 * before this change still does — one more (`nist_ftc_11`) now does too.
 */
function normalsLookValid(normals) {
    let nonZeroCount = 0;
    let unitLengthCount = 0;
    // Streams three components at a time without indexing into `normals`
    // (`for...of` over a typed array yields plain `number`s, sidestepping
    // `noUncheckedIndexedAccess` entirely for a length that's always a
    // multiple of FLOATS_PER_VERTEX by construction — see readFloats).
    let component = 0;
    let x = 0;
    let y = 0;
    for (const value of normals) {
        if (component === 0) {
            x = value;
        }
        else if (component === 1) {
            y = value;
        }
        else {
            const z = value;
            const length = Math.sqrt(x * x + y * y + z * z);
            if (length > MIN_NORMAL_LENGTH) {
                nonZeroCount += 1;
                if (Math.abs(length - 1.0) < UNIT_NORMAL_TOLERANCE) {
                    unitLengthCount += 1;
                }
            }
        }
        component = (component + 1) % FLOATS_PER_VERTEX;
    }
    return (nonZeroCount > 0 && unitLengthCount / nonZeroCount >= MIN_UNIT_NORMAL_RATIO);
}
function readU32(view, byteOffset) {
    return view.getUint32(byteOffset, true);
}
function readF32(view, byteOffset) {
    return view.getFloat32(byteOffset, true);
}
// --- Assembly: transform() -------------------------------------------------
//
// Wires extractTessDataStreams and decodeTessDataStream together into the
// public Engine surface, ARCHITECTURE.md section 6. SolidWorks itself works
// in metres (FINDINGS.md section 5); DecodedModel.units is always 'mm', so
// positions are scaled on the way out — normals are directions, not
// distances, and stay as-is.
const METRES_TO_MILLIMETRES = 1000;
/**
 * Bytes to a {@link DecodedModel} for a SolidWorks part (SLDPRT). No wasm,
 * no Accessor, nothing to await — unlike `OcctDecodeEngine`, `transform` is
 * synchronous, the same shape `MeshDecodeEngine` already uses for the same
 * reason.
 *
 * `extractTessDataStreams` and `decodeTessDataStream` above stay exported in
 * their own right rather than becoming private helpers once this class
 * wraps them — unlike, say, `OcctDecodeEngine`'s small mapping functions,
 * each is a substantial, independently-verified port of one whole function
 * from `research/d9-decode.py`, with its own dedicated tests that would
 * otherwise lose precision (a failure would only say "transform() is wrong
 * somewhere," not which stage). See DECISIONS.md.
 *
 * SLDASM (assemblies) now decode too (WAYFINDER.md's D20), but far more
 * narrowly than parts: verified against exactly one real, single-component
 * assembly. Multi-component assemblies, nested sub-assemblies, and
 * suppressed components are all unverified — in particular, a real
 * assembly with two identical component instances (the same screw used
 * twice) could plausibly produce two byte-identical `FaceTessellations/*`
 * chunks that `dedupeByBytes` above would then collapse into one, silently
 * dropping one instance's geometry. Nothing currently distinguishes that
 * case from the legitimate two-different-names-one-real-stream case
 * content-based dedup exists for (see `extractTessDataStreams`'s own
 * comment) — resolving it needs a real multi-component file to check
 * against, not a guess.
 */
class SolidWorksDecodeEngine {
    transform(bytes) {
        const streams = extractTessDataStreams(bytes);
        if (streams.length === 0) {
            return createEmptyDecodedModel({
                severity: "error",
                code: "no-tessdata-found",
                message: "No SolidWorks tessellation cache found in this file — this may be an older (pre-2014) container generation, which this version doesn't support. See ARCHITECTURE.md section 6.",
            });
        }
        const combined = combineTessDataStreams(streams);
        if (combined.indices.length === 0) {
            // Measured to matter: REVIEW-BACKLOG.md's D9 follow-ups note real
            // NIST parts exist where the cache holds only PMI annotation geometry
            // or otherwise fails to decode a usable block — this must say so,
            // not return an empty model claiming success (ARCHITECTURE.md
            // section 7's own reasoning for OcctDecodeEngine's diagnostics).
            return createEmptyDecodedModel({
                severity: "error",
                code: "tessdata-decode-failed",
                message: "Found a SolidWorks tessellation stream, but no valid tessellation block decoded from it.",
            });
        }
        const mesh = {
            positions: combined.positions.map((v) => v * METRES_TO_MILLIMETRES),
            normals: combined.normals,
            indices: combined.indices,
            // No CAD face identity: the tessellation cache is a flat list of
            // triangle strips with no per-face structure recovered, unlike
            // OCCT's brep_faces — SPEC.md section 6.
            faces: [],
        };
        return {
            units: "mm",
            meshes: [mesh],
            tree: [{ meshIndices: [0], children: [] }],
            metadata: {},
            diagnostics: [],
        };
    }
}
/**
 * Decodes every stream and concatenates the results into one mesh, matching
 * `research/d9-decode.py`'s own driver (`V, N, T = [], [], []; for blob in
 * uniq: ...`) — real NIST parts have exactly one TessData stream each
 * (verified in this port's own tests), but the algorithm doesn't assume
 * that.
 */
function combineTessDataStreams(streams) {
    const meshes = streams.map(decodeTessDataStream);
    const indices = [];
    let vertexBase = 0;
    for (const mesh of meshes) {
        for (const index of mesh.indices) {
            indices.push(vertexBase + index);
        }
        vertexBase += mesh.positions.length / FLOATS_PER_VERTEX;
    }
    return {
        positions: concatFloat32(meshes.map((mesh) => mesh.positions)),
        normals: concatFloat32(meshes.map((mesh) => mesh.normals)),
        indices: Uint32Array.from(indices),
    };
}

self.onmessage = e => {
 try {
 const result = new SolidWorksDecodeEngine().transform(new Uint8Array(e.data));
 if (!result.meshes.length) { self.postMessage({error:result.diagnostics.map(d=>d.message).join(' ')}); return; }
 const meshes=result.meshes.map(m=>({positions:m.positions,normals:m.normals,indices:m.indices}));
 self.postMessage({meshes},meshes.flatMap(m=>[m.positions.buffer,m.normals.buffer,m.indices.buffer]));
 } catch(err) {self.postMessage({error:err.message||String(err)});}
};
})();
