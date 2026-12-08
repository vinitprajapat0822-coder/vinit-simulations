/* VSH 2D Vector Model — component algebra and geometric diagnostics. */
(function(root,factory){
 "use strict";
 const api=factory();
 if(typeof module==="object"&&module.exports)module.exports=api;
 if(root)root.VSHVector2DModel=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
 "use strict";
 const EPS=1e-10,DEG=180/Math.PI;
 function finite(v,name){const n=Number(v);if(!Number.isFinite(n))throw new TypeError(name+" must be a finite number.");return n;}
 function add(a,b){return{x:a.x+b.x,y:a.y+b.y};}
 function subtract(a,b){return{x:a.x-b.x,y:a.y-b.y};}
 function scale(a,k){return{x:a.x*k,y:a.y*k};}
 function dot(a,b){return a.x*b.x+a.y*b.y;}
 function cross(a,b){return a.x*b.y-a.y*b.x;}
 function magnitude(a){return Math.hypot(a.x,a.y);}
 function direction(a){if(magnitude(a)<=EPS)return null;return(Math.atan2(a.y,a.x)*DEG+360)%360;}
 function projection(from,onto){const d=dot(onto,onto);return d<=EPS?null:scale(onto,dot(from,onto)/d);}
 function angleBetween(a,b,ma,mb,product){if(ma<=EPS||mb<=EPS)return null;return Math.acos(Math.max(-1,Math.min(1,product/(ma*mb))))*DEG;}
 function analyze(input){
  const p=input||{};
  const A={x:finite(p.ax??8,"A.x"),y:finite(p.ay??0,"A.y")};
  const B={x:finite(p.bx??3,"B.x"),y:finite(p.by??4,"B.y")};
  const sum=add(A,B),difference=subtract(A,B);
  const magA=magnitude(A),magB=magnitude(B),magSum=magnitude(sum),magDifference=magnitude(difference);
  const product=dot(A,B),determinant=cross(A,B),tolerance=Math.max(1,magA*magB);
  const relation=magA<=EPS||magB<=EPS?"zero-vector":
   Math.abs(determinant)<=EPS*tolerance?(product>=0?"parallel":"antiparallel"):
   Math.abs(product)<=EPS*tolerance?"perpendicular":"oblique";
  const projectionAonB=projection(A,B),projectionBonA=projection(B,A);
  const selected=p.operation==="difference"?difference:sum;
  const identity=magA*magA+magB*magB+2*product;
  return{
   A,B,sum,difference,selected,
   magnitudeA:magA,magnitudeB:magB,magnitudeSum:magSum,magnitudeDifference:magDifference,
   selectedMagnitude:magnitude(selected),selectedDirection:direction(selected),
   directionA:direction(A),directionB:direction(B),
   angleBetween:angleBetween(A,B,magA,magB,product),
   dot:product,cross:determinant,parallelogramArea:Math.abs(determinant),triangleArea:Math.abs(determinant)/2,
   orientation:Math.abs(determinant)<=EPS*tolerance?"collinear":determinant>0?"counter-clockwise":"clockwise",
   relation,projectionAonB,projectionBonA,
   perpendicularAtoB:projectionAonB?subtract(A,projectionAonB):null,
   scalarProjectionAonB:magB>EPS?product/magB:null,
   identityMagnitudeSquared:identity,identityResidual:magSum*magSum-identity
  };
 }
 return Object.freeze({analyze,add,subtract,scale,dot,cross,magnitude,direction,projection});
});
