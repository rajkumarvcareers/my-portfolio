precision mediump float;varying vec4 tint;uniform float line;
 void main(){float a=line>.5?1.:1.-smoothstep(.26,.5,length(gl_PointCoord-.5));gl_FragColor=vec4(tint.rgb,tint.a*a);}
