const vs =
  'attribute vec3 aPos; attribute vec3 aNormal; uniform mat4 uVP; uniform vec3 uScale,uTranslate; uniform float uAngle; varying vec3 vN; varying vec3 vP; void main(){float c=cos(uAngle),s=sin(uAngle); mat3 rot=mat3(c,0.,-s,0.,1.,0.,s,0.,c); vec3 p=rot*(aPos*uScale)+uTranslate; vN=normalize(rot*(aNormal/uScale)); vP=p; gl_Position=uVP*vec4(p,1.);}';
const fs =
  'precision mediump float; varying vec3 vN; varying vec3 vP; uniform vec3 uColor; uniform float uGlow; void main(){float d=max(dot(normalize(vN),normalize(vec3(-.5,1.,.7))),0.); vec3 color=uColor*(.46+.54*d)+uColor*uGlow; gl_FragColor=vec4(color,1.);}';
export { vs, fs };
