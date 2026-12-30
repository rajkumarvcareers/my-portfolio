attribute vec3 p; attribute vec4 info;
 uniform float t,scroll,dpr,light; uniform mediump float line;uniform vec2 mouse;
 varying vec4 tint;
 mat2 rot(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
 void main(){
 vec3 q=p;q.xy*=1.+.035*sin(5.*info.y+t*.65+q.z*6.);
 q.xy=rot(t*.074+scroll*.52)*q.xy;
 q.yz=rot(.66+.16*sin(t*.27)+mouse.y*.32)*q.yz;
 q.xz=rot(.24+mouse.x*.38)*q.xz;
 q.xy=rot(.43)*q.xy;
 vec2 pos=q.xy*(.744+.09*scroll)/(1.-.22*q.z);
 vec2 delta=mouse-pos;
 pos+=delta*exp(-8.*dot(delta,delta))*(.17+.12*sin(t*1.3)-.55*exp(-65.*dot(delta,delta)));
 gl_Position=vec4(pos,0.,1.);
 float pulse=pow(max(0.,cos(info.y*3.-t*1.6+q.z*3.)),18.);
 float nearZ=clamp(.58+.56*q.z,.17,1.);
 gl_PointSize=max(1.,info.z*dpr*(.68+.59*nearZ+.35*pulse));
 if (light > .5) {
   // Depth and the existing traveling pulse describe the lighting.
   float depth = smoothstep(.12, 1., nearZ);
   vec3 flow = vec3(.015, .50, .64);
   if (line > .5) {
     tint = vec4(mix(vec3(.33,.34,.88), flow, pulse),
                 .12 + .19 * depth + .23 * pulse);
   } else {
     float hub = step(.99, info.w);
     float strand = clamp(.44 - pos.x*.58 + pos.y*.38 + .18*(info.x-.5), 0., 1.);
     vec3 ink = mix(vec3(.10,.32,.88), vec3(.45,.16,.86), strand);
     ink = mix(ink, vec3(.22,.15,.70), .52 * hub);
     ink = mix(ink, flow, smoothstep(.08,.90,pulse));
     float alpha = info.w * (.39 + .71*depth) + .21*hub + .24*pulse*info.w;
     gl_PointSize = max(1.35, info.z*dpr*(.97 + .46*depth + .31*pulse));
     tint = vec4(ink, min(.98, alpha));
   }
   return;
 }
 vec3 color=mix(vec3(.24,.48,1.),vec3(.71,.33,1.),clamp(.46-pos.x*.61+pos.y*.47,0.,1.));
 color=mix(color,vec3(.61,.96,1.),.51*info.x*info.x);
 color+=.38*pulse+max(info.z-1.6,0.)*.46;
 tint=vec4(mix(color,color*.62,light),info.w*nearZ*(.76+.57*pulse));
 }
